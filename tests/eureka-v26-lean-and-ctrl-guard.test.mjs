import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';

import { atomicWriteJson } from '../plugin/hooks/lib-swarm-scope.mjs';
import {
  commitAcceptedWorkspaceState,
  isControlPlaneScannedPath,
  readAcceptedWorkspaceState,
  scanGuardedWorkspaceTree,
  verifyKernelControlPlanePostTurn,
  workspaceGuardHash,
} from '../plugin/hooks/lib-worktree-guard.mjs';
import { recordWorkspaceWriteAttribution } from '../plugin/hooks/lib-write-attribution.mjs';
import { consumeUnreadDiagnosticsForLiaison } from '../plugin/hooks/lib-swarm-diagnostics.mjs';
import {
  applyRetro,
  checkHumanDocs,
  checkWorkspaceLayout,
  ensureWisdomInitialized,
  harvestSessionSignals,
  initHumanDocs,
  initProjectWorkspace,
  kickoffApprove,
  memoryAddTopic,
  memoryConcludeTopic,
  memoryExportLineage,
  memoryLockBaselines,
  memoryRecordRound,
  proposeRetro,
  requestOrRecordDecision,
  approveDecision,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { runCleanupSweep } from '../plugin/hooks/resource-steward-cli.mjs';
import { evaluateStopContract, isInterimDialogueTurn } from '../plugin/hooks/stop-gate.mjs';
import {
  handlePostMessage,
  handleSwarmAction,
  handleSwarmWait,
  isLiaisonMilestoneMessage,
} from '../plugin/hooks/swarm-mcp-server.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const HOOKS_DIR = path.join(PLUGIN_DIR, 'hooks');
const LEDGER_CLI = path.join(HOOKS_DIR, 'research-ledger-cli.mjs');
const STOP_HOOK = path.join(HOOKS_DIR, 'stop-gate.mjs');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;

function makeSandbox(prefix) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const ws = path.join(base, 'ws');
  const stateDir = path.join(base, 'state');
  const diagHome = path.join(base, 'diag-home');
  const wisdomDir = path.join(base, 'wisdom');
  fs.mkdirSync(ws, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.mkdirSync(diagHome, { recursive: true });
  fs.mkdirSync(wisdomDir, { recursive: true });
  return {
    base,
    ws,
    stateDir,
    diagHome,
    wisdomDir,
    cleanup() {
      fs.rmSync(base, { recursive: true, force: true, maxRetries: 6, retryDelay: 80 });
    },
  };
}

async function withIsolatedEnv(overrides, fn) {
  const saved = new Map();
  for (const [k, v] of Object.entries(overrides)) {
    saved.set(k, process.env[k]);
    if (v === undefined || v === null) delete process.env[k];
    else process.env[k] = String(v);
  }
  try {
    return await fn();
  } finally {
    for (const [k, prev] of saved.entries()) {
      if (prev === undefined) delete process.env[k];
      else process.env[k] = prev;
    }
  }
}

function sha256File(absPath) {
  return crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
}

function runLedgerCli(args, extraEnv = {}) {
  return spawnSync(process.execPath, [LEDGER_CLI, ...args], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      PLUGIN_ROOT: PLUGIN_DIR,
      ...extraEnv,
    },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 20_000,
  });
}

function sampleRetroKbOp() {
  return {
    op: 'ADD',
    layer: 'knowledge-base',
    domain: 'systems',
    topicFamily: 'kv-cache-eviction',
    category: 'verified-insights',
    title: '偏斜请求流下优先隔离长尾大对象再做热区淘汰',
    summary: '按对象尺寸与重用间隔双桶隔离，避免单次大请求冲刷高频短块缓存，在长尾并发下显著降低尾延迟。',
    relationalSignature: '单次大对象涌入 -> 全局队列高频短块被冲刷 -> 双桶容量隔离稳定热区命中率',
    validWhen: '长上下文吞吐场景下请求体积呈幂律偏斜分布且尾延迟波动剧烈',
    invalidWhen: '全部请求等长且独立同分布时无需额外分桶隔离',
  };
}

function writeCleanPortfolioMd(ws, topicLabel = 'T9') {
  const portFile = path.join(ws, 'work', 'PORTFOLIO.md');
  fs.mkdirSync(path.dirname(portFile), { recursive: true });
  fs.writeFileSync(
    portFile,
    [
      `# ${topicLabel} 候选课题开题简报`,
      '',
      '## 1. 研究目标与公平基线',
      '在相同显存与训练步数预算下对比开源基线与分桶自适应淘汰策略的吞吐与尾延迟。',
      '',
      '## 2. 活路线约定',
      '若地基轮实测上限不足，由一线专家据实上报切换备选机制。',
      '',
    ].join('\n'),
    'utf8'
  );
}

test('T241. [v2.6.0 D8 Root-Cause Regression · ctrl-only-epoch Cross-Topic Board Reuse] Preserves 100% of T1 retro/portal files across T9 dispatch, multi-post Mode B KICKOFF_READY, and stale accepted-trees while still rolling back tampering & symlinks', async () => {
  const sb = makeSandbox('eureka-t241-ctrl-epoch-');
  try {
    await withIsolatedEnv(
      {
        SWARM_STATE_ROOT: sb.stateDir,
        PLUGIN_DATA: sb.stateDir,
        PLUGIN_ROOT: PLUGIN_DIR,
        EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}', // Force Mode B (`subagent`)
      },
      async () => {
        // 1. Topic T1 completes full lifecycle including decision ledger, portal build, and retro harvest + propose + apply
        ensureWisdomInitialized({ wisdomDir: sb.wisdomDir, nowDate: '2026-12-17' });
        initProjectWorkspace({
          cwd: sb.ws,
          mode: 'greenfield',
          csDomain: 'systems',
          topic: 'T1',
          title: 'Skewed KV Cache Eviction',
          requireKickoff: true,
          interactionMode: 'interactive',
        });
        initHumanDocs({ cwd: sb.ws, topic: 'T1' });
        writeCleanPortfolioMd(sb.ws, 'T1');

        const dispT1 = await handleSwarmAction({
          cwd: sb.ws,
          action: 'dispatch',
          title: 'Cache Research Swarm',
          message: 'Run T1 Phase 0 kickoff',
        });
        assert.equal(dispT1.executionMode, 'subagent');

        handlePostMessage({
          cwd: sb.ws,
          as: 'res-controller',
          text: '@user-liaison KICKOFF_READY — CONTROLLER_STATUS: AWAITING_USER',
        });
        kickoffApprove({ cwd: sb.ws, note: 'Approve T1 kickoff' });

        // Record a T1 governance decision (`APPROVED` in `decisions.jsonl`)
        const decReq = requestOrRecordDecision({
          cwd: sb.ws,
          kind: 'CUSTOM_DEVIATION',
          topic: 'T1',
          round: 'R01',
          title: '补充长尾请求分桶评测切片',
          originalPlan: '仅报告全局平均吞吐',
          finding: '长尾分桶更能暴露高并发抖动',
        });
        // Simulate top-level Stop yield before `approveDecision`
        spawnSync(process.execPath, [STOP_HOOK, '--host', 'codex'], {
          cwd: sb.ws,
          input: JSON.stringify({
            cwd: sb.ws,
            hook_event_name: 'Stop',
            session_id: 'fg-liaison-t241-dec',
            turn_id: 'fg-turn-dec-1',
            last_assistant_message: '请确认评测切片补充方案',
          }),
          env: {
            ...process.env,
            SWARM_STATE_ROOT: sb.stateDir,
            PLUGIN_DATA: sb.stateDir,
            PLUGIN_ROOT: PLUGIN_DIR,
            EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
          },
          encoding: 'utf8',
        });
        approveDecision({ cwd: sb.ws, id: decReq.decisionId, choice: 'A', note: 'Approved tail slice' });

        // Write `work/topics/T1/TOPIC.md` and run T1 retro harvest + propose + apply (leaving all 3 retro files on disk!)
        const t1TopicMd = path.join(sb.ws, 'work', 'topics', 'T1', 'TOPIC.md');
        fs.mkdirSync(path.dirname(t1TopicMd), { recursive: true });
        fs.writeFileSync(
          t1TopicMd,
          [
            '# T1 课题总结：双桶隔离缓存在长尾负载下的收益',
            '',
            '- **支撑依据**：同算力对比下尾延迟降低 18.4%。',
            '- **适用条件**：请求大小呈幂律分布。',
            '- **未决问题**：跨节点协同淘汰尚待研究。',
            '',
          ].join('\n'),
          'utf8'
        );

        harvestSessionSignals({ cwd: sb.ws, topicId: 'T1' });
        proposeRetro({
          cwd: sb.ws,
          wisdomDir: sb.wisdomDir,
          nowDate: '2026-12-17',
          proposal: { ops: [sampleRetroKbOp()] },
        });
        spawnSync(process.execPath, [STOP_HOOK, '--host', 'codex'], {
          cwd: sb.ws,
          input: JSON.stringify({
            cwd: sb.ws,
            hook_event_name: 'Stop',
            session_id: 'fg-liaison-t241-retro',
            turn_id: 'fg-turn-retro-1',
            last_assistant_message: '请审阅 T1 经验复盘报告',
          }),
          env: {
            ...process.env,
            SWARM_STATE_ROOT: sb.stateDir,
            PLUGIN_DATA: sb.stateDir,
            PLUGIN_ROOT: PLUGIN_DIR,
            EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
          },
          encoding: 'utf8',
        });
        applyRetro({ cwd: sb.ws, wisdomDir: sb.wisdomDir, choice: 'A', nowDate: '2026-12-17' });

        const retroReportAbs = path.join(sb.ws, 'work', 'plan', 'RETRO_REPORT.md');
        const retroPropAbs = path.join(sb.ws, `.${SLUG}`, 'memory', 'retro-proposal.json');
        const retroHarvAbs = path.join(sb.ws, `.${SLUG}`, 'memory', 'retro-harvest.json');
        const portalIndexAbs = path.join(sb.ws, `.${SLUG}`, 'portal', 'index.html');
        for (const p of [retroReportAbs, retroPropAbs, retroHarvAbs, t1TopicMd, portalIndexAbs]) {
          assert.equal(fs.existsSync(p), true, `Expected T1 artifact to exist before T9: ${p}`);
        }
        const expectedShas = {
          retroReport: sha256File(retroReportAbs),
          retroProposal: sha256File(retroPropAbs),
          retroHarvest: sha256File(retroHarvAbs),
          t1Topic: sha256File(t1TopicMd),
        };

        // 2. New task T9 reuses the root board (re-opening kickoff gate for T9!)
        memoryAddTopic({ cwd: sb.ws, topic: 'T9', title: 'Cross-Node Cooperative Cache Routing' });
        const projPath = path.join(sb.ws, `.${SLUG}`, 'project.json');
        initProjectWorkspace({
          cwd: sb.ws,
          mode: 'greenfield',
          csDomain: 'systems',
          topic: 'T9',
          title: 'Cross-Node Cooperative Cache Routing',
          requireKickoff: true,
          interactionMode: 'interactive',
          force: true,
        });
        writeCleanPortfolioMd(sb.ws, 'T9');
        const portalShaAfterT9Init = sha256File(portalIndexAbs);

        // `swarm({ action: "dispatch" })` anchors 100% of pre-existing T1..T8 files into `accepted-trees`!
        const dispT9 = await handleSwarmAction({
          cwd: sb.ws,
          action: 'dispatch',
          message: 'Launch T9 kickoff and prepare PORTFOLIO.md for user review',
        });
        assert.equal(dispT9.ok, true);
        assert.equal(dispT9.swarmDiagnostics, undefined, 'Zero false D1/D3 diagnostics on T9 dispatch');
        const acceptedAfterDispatch = readAcceptedWorkspaceState(sb.ws);
        assert.ok(acceptedAfterDispatch?.files['work/plan/RETRO_REPORT.md']);
        assert.ok(acceptedAfterDispatch?.files[`.${SLUG}/memory/retro-proposal.json`]);
        assert.ok(acceptedAfterDispatch?.files[`.${SLUG}/memory/retro-harvest.json`]);

        // Mode B `@res-controller` multi-post turn:
        // Post 1: interim inner-loop message to `@res-lead` -> refreshes continuation snapshot instead of dropping to null!
        handleSwarmAction({
          cwd: sb.ws,
          action: 'add',
          name: 'res-lead',
          brief: 'Draft T9 kickoff section',
        });
        const postInterim = handlePostMessage({
          cwd: sb.ws,
          as: 'res-controller',
          text: '@res-lead [ask] Confirm T9 baseline memory budget alignment before kickoff submission.',
        });
        assert.equal(postInterim.ok, true);
        const rosterMidTurn = JSON.parse(
          fs.readFileSync(path.join(sb.ws, `.${SLUG}`, 'board', 'roster.json'), 'utf8')
        );
        assert.ok(
          rosterMidTurn.members['res-controller'].activeSnapshotId,
          'Interim Mode B post must refresh a continuation snapshot so subsequent same-turn post stays turn-bound'
        );

        // Post 2 (same Mode B turn!): `@user-liaison KICKOFF_READY`
        const postKickoff = handlePostMessage({
          cwd: sb.ws,
          as: 'res-controller',
          text: '@user-liaison KICKOFF_READY — T9 kickoff brief ready. CONTROLLER_STATUS: AWAITING_USER',
        });
        assert.equal(postKickoff.ok, true);
        assert.equal(postKickoff.conflictDetected, undefined);

        // 3. ALSO directly test `verifyKernelControlPlanePostTurn` (`ctrl-only-epoch-*`) EVEN WHEN `accepted-trees`
        //    was manually stripped of the 3 retro files, portal files, and decisions/retro-history ledgers!
        const accFile = path.join(sb.stateDir, 'guards', 'accepted-trees', `${workspaceGuardHash(sb.ws)}.json`);
        const strippedAcc = JSON.parse(fs.readFileSync(accFile, 'utf8'));
        delete strippedAcc.files['work/plan/RETRO_REPORT.md'];
        delete strippedAcc.files[`.${SLUG}/memory/retro-proposal.json`];
        delete strippedAcc.files[`.${SLUG}/memory/retro-harvest.json`];
        delete strippedAcc.files[`.${SLUG}/memory/decisions.jsonl`];
        delete strippedAcc.files[`.${SLUG}/memory/retro-history.jsonl`];
        for (const k of Object.keys(strippedAcc.files)) {
          if (k.startsWith(`.${SLUG}/portal/`)) delete strippedAcc.files[k];
        }
        // Also plant an unattributed pre-existing custom note inside `.eureka-research-swarm/memory/`
        const legacyNoteAbs = path.join(sb.ws, `.${SLUG}`, 'memory', 't1-curator-scratch.json');
        fs.writeFileSync(legacyNoteAbs, '{"note":"pre-existing unattributed T1 note"}\n', 'utf8');
        atomicWriteJson(accFile, strippedAcc);

        const directCtrlGuard = verifyKernelControlPlanePostTurn({
          cwd: sb.ws,
          role: 'res-controller',
        });
        assert.equal(directCtrlGuard.ok, true, JSON.stringify(directCtrlGuard.violations));
        assert.match(String(directCtrlGuard.snapshotId), /^ctrl-only-epoch-/);
        assert.deepEqual(directCtrlGuard.rolledBackFiles, []);
        assert.deepEqual(directCtrlGuard.preservedConflictFiles, []);

        // Verify ALL 3 T1 retro files + T1 TOPIC.md + portal + unattributed note remain 100% byte-for-byte intact!
        assert.equal(sha256File(retroReportAbs), expectedShas.retroReport);
        assert.equal(sha256File(retroPropAbs), expectedShas.retroProposal);
        assert.equal(sha256File(retroHarvAbs), expectedShas.retroHarvest);
        assert.equal(sha256File(t1TopicMd), expectedShas.t1Topic);
        assert.equal(sha256File(portalIndexAbs), portalShaAfterT9Init);
        assert.equal(fs.existsSync(legacyNoteAbs), true);

        // Verify ZERO false D1/D3 diagnostic incidents were emitted!
        const unreadDiag = consumeUnreadDiagnosticsForLiaison(sb.ws, { markSurfaced: false, slug: SLUG });
        assert.equal(unreadDiag, null, `Expected 0 diagnostic incidents, got: ${JSON.stringify(unreadDiag)}`);

        // 4. Security Regression: unauthorized tampering of `project.json` / `decisions.jsonl`, Ring-1 `'self'`-attributed
        //    unauthorized file creation, and symlinks are STILL rolled back fail-closed by `verifyKernelControlPlanePostTurn`!
        commitAcceptedWorkspaceState(sb.ws, { slug: SLUG });
        const cleanProjBytes = fs.readFileSync(projPath, 'utf8');
        const decJsonlAbs = path.join(sb.ws, `.${SLUG}`, 'memory', 'decisions.jsonl');
        const cleanDecBytes = fs.readFileSync(decJsonlAbs, 'utf8');

        // Tamper `project.json` (`kickoffApproved: true` self-approval) & `decisions.jsonl`, plant Ring-1 attributed rogue file, and plant symlink
        const rogueProj = JSON.parse(cleanProjBytes);
        rogueProj.kickoffApproved = true;
        rogueProj.interactionMode = 'autonomous';
        fs.writeFileSync(projPath, JSON.stringify(rogueProj, null, 2), 'utf8');
        fs.appendFileSync(decJsonlAbs, '{"decisionId":"FORGED","status":"APPROVED"}\n', 'utf8');

        const selfRogueOwn = path.join(sb.ws, `.${SLUG}`, 'custom-skills', 'rogue-skill.md');
        fs.mkdirSync(path.dirname(selfRogueOwn), { recursive: true });
        fs.writeFileSync(selfRogueOwn, '# Rogue forged skill\n', 'utf8');
        recordWorkspaceWriteAttribution(sb.ws, {
          actorRole: 'res-controller',
          isSubagent: true,
          filePaths: [`.${SLUG}/custom-skills/rogue-skill.md`],
          kind: 'write',
          allowed: false,
        });

        const outsideDir = path.join(sb.base, 'outside-target');
        fs.mkdirSync(outsideDir, { recursive: true });
        const plantedSym = path.join(sb.ws, `.${SLUG}`, 'rogue-junction');
        fs.symlinkSync(outsideDir, plantedSym, process.platform === 'win32' ? 'junction' : 'dir');

        const tamperGuard = verifyKernelControlPlanePostTurn({
          cwd: sb.ws,
          role: 'res-controller',
        });
        assert.equal(tamperGuard.ok, false);
        assert.ok(tamperGuard.rolledBackFiles.includes(`.${SLUG}/project.json`));
        assert.ok(tamperGuard.rolledBackFiles.includes(`.${SLUG}/memory/decisions.jsonl`));
        assert.ok(tamperGuard.rolledBackFiles.includes(`.${SLUG}/custom-skills/rogue-skill.md`));
        assert.ok(tamperGuard.rolledBackFiles.includes(`.${SLUG}/rogue-junction`));
        assert.equal(fs.readFileSync(projPath, 'utf8'), cleanProjBytes);
        assert.equal(fs.readFileSync(decJsonlAbs, 'utf8'), cleanDecBytes);
        assert.equal(fs.existsSync(selfRogueOwn), false);
        assert.equal(fs.existsSync(plantedSym), false);
        // And T1 retro files STILL remain untouched even during rollback of rogue edits!
        assert.equal(sha256File(retroReportAbs), expectedShas.retroReport);
        assert.equal(sha256File(retroPropAbs), expectedShas.retroProposal);
        assert.equal(sha256File(retroHarvAbs), expectedShas.retroHarvest);
      }
    );
  } finally {
    sb.cleanup();
  }
});

test('T242. [v2.6.0 Lean Exploration Exit · CONTROLLER_STATUS: MILESTONE_READY] Passes stop-gate & wakes milestone_only swarm_wait without paper-kit/, preserves cliSessionId, and blocks empty-workspace hallucinations', async () => {
  const sb = makeSandbox('eureka-t242-milestone-ready-');
  const rawEmptyWs = path.join(sb.base, 'raw-empty-ws');
  fs.mkdirSync(rawEmptyWs, { recursive: true });
  try {
    await withIsolatedEnv(
      {
        SWARM_STATE_ROOT: sb.stateDir,
        PLUGIN_DATA: sb.stateDir,
        PLUGIN_ROOT: PLUGIN_DIR,
        EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        // 1. Reject hallucinated `MILESTONE_READY` on a raw empty workspace
        const rawBlock = evaluateStopContract(
          { cwd: rawEmptyWs },
          {
            explicitRole: 'res-controller',
            cwd: rawEmptyWs,
            assistantText: '@user-liaison [done] Round 1 complete! CONTROLLER_STATUS: MILESTONE_READY',
            turnId: 't242-empty-1',
            stateless: true,
          }
        );
        assert.equal(rawBlock.decision, 'continue');
        assert.match(rawBlock.reason, /MILESTONE_READY/);

        // 2. Also reject hallucinated `MILESTONE_READY` when `work/` has only empty directories and no portal/artifacts exist
        const emptyWorkDirsWs = path.join(sb.base, 'empty-work-dirs-ws');
        fs.mkdirSync(path.join(emptyWorkDirsWs, 'work', 'topics', 'T9'), { recursive: true });
        fs.mkdirSync(path.join(emptyWorkDirsWs, 'work', 'experiments', 'T9'), { recursive: true });
        const emptyDirsBlock = evaluateStopContract(
          { cwd: emptyWorkDirsWs },
          {
            explicitRole: 'res-controller',
            cwd: emptyWorkDirsWs,
            assistantText: '@user-liaison [done] Nothing run yet. CONTROLLER_STATUS: MILESTONE_READY',
            turnId: 't242-empty-2',
            stateless: true,
          }
        );
        assert.equal(emptyDirsBlock.decision, 'continue');
        assert.match(emptyDirsBlock.reason, /MILESTONE_READY/);

        initProjectWorkspace({
          cwd: sb.ws,
          mode: 'greenfield',
          topic: 'T9',
          title: 'Lean Exploration Milestone Test',
          autoApproveKickoff: true,
        });

        // Ensure `[discuss] MILESTONE_READY` cannot abuse inner-loop interim dialogue exemption
        assert.equal(
          isInterimDialogueTurn('@user-liaison [discuss] CONTROLLER_STATUS: MILESTONE_READY', {
            role: 'res-controller',
          }),
          false
        );

        // 3. Populate exploration artifacts (`work/topics/T9/TOPIC.md` + `work/experiments/T9/r01/raw/metrics.json`) WITHOUT `work/deliverables/paper-kit/`
        const topicMd = path.join(sb.ws, 'work', 'topics', 'T9', 'TOPIC.md');
        const metricsJson = path.join(sb.ws, 'work', 'experiments', 'T9', 'r01', 'raw', 'metrics.json');
        fs.mkdirSync(path.dirname(topicMd), { recursive: true });
        fs.mkdirSync(path.dirname(metricsJson), { recursive: true });
        fs.writeFileSync(
          topicMd,
          [
            '# T9 探索阶段进展卡（R01）',
            '',
            '- **核心指标**：在验证集与锁定测试集（1,000 样本）上吞吐提升 +14.2%，无泄漏。',
            '- **支撑依据**：`work/experiments/T9/r01/raw/metrics.json` 原始评测记录。',
            '- **适用条件与未决问题**：批次 >=16 时成立；下一步待验证是否继续推进 R02 或结题打包。',
            '',
          ].join('\n'),
          'utf8'
        );
        fs.writeFileSync(metricsJson, '{"throughput_rps":148.4,"n_test":1000}\n', 'utf8');
        assert.equal(fs.existsSync(path.join(sb.ws, 'work', 'deliverables', 'paper-kit')), false);

        const passStop = evaluateStopContract(
          { cwd: sb.ws },
          {
            explicitRole: 'res-controller',
            cwd: sb.ws,
            assistantText:
              '@user-liaison [done] T9 R01 探索完成，请查看实时交互面板与 work/topics/T9/TOPIC.md。CONTROLLER_STATUS: MILESTONE_READY',
            turnId: 't242-pass-1',
            stateless: true,
          }
        );
        assert.equal(passStop.decision, undefined, `Expected MILESTONE_READY to pass stop-gate: ${JSON.stringify(passStop)}`);

        // 4. `isLiaisonMilestoneMessage` recognizes `MILESTONE_READY` even without `@user-liaison` or `[done]`,
        //    waking `swarm_wait({ milestone_only: true })` in 0ms and keeping `cliSessionId` intact!
        assert.equal(
          isLiaisonMilestoneMessage({
            agent: 'res-controller',
            text: 'CONTROLLER_STATUS: MILESTONE_READY (work/topics/T9/TOPIC.md updated)',
            mentions: [],
          }),
          true
        );

        const disp = await handleSwarmAction({
          cwd: sb.ws,
          action: 'dispatch',
          message: 'Run T9 R01 lean exploration only',
        });
        const rosterPath = path.join(sb.ws, `.${SLUG}`, 'board', 'roster.json');
        const rosterBefore = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
        rosterBefore.members['res-controller'].cliSessionId = 'sess-ctrl-t242-persist';
        fs.writeFileSync(rosterPath, JSON.stringify(rosterBefore, null, 2), 'utf8');

        const postMilestone = handlePostMessage({
          cwd: sb.ws,
          as: 'res-controller',
          text: '@user-liaison [done] T9 R01 exploration ready (no paper-kit bloat). CONTROLLER_STATUS: MILESTONE_READY',
        });
        assert.equal(postMilestone.ok, true);

        const waitRes = await handleSwarmWait({
          cwd: sb.ws,
          since: disp.seq,
          as: 'user-liaison',
          milestone_only: true,
          timeoutMs: 200,
        });
        assert.equal(waitRes.woke, true);
        assert.equal(waitRes.elapsedMs, 0);
        assert.equal(waitRes.messages.length, 1);
        assert.match(waitRes.messages[0].text, /CONTROLLER_STATUS:\s*MILESTONE_READY/);

        const rosterAfter = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
        assert.equal(
          rosterAfter.members['res-controller'].cliSessionId,
          'sess-ctrl-t242-persist',
          'cliSessionId must stay intact after MILESTONE_READY [done] for subsequent talk follow-ups'
        );
      }
    );
  } finally {
    sb.cleanup();
  }
});

test('T243. [v2.6.0 Optional --with-paper-draft] Lean paper-kit without method_and_experiments_draft.md passes doc check --paper-kit & runCleanupSweep, fails --with-paper-draft, and still enforces 2-chapter purity when draft exists', () => {
  const sb = makeSandbox('eureka-t243-lean-paperkit-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      mode: 'greenfield',
      csDomain: 'systems',
      topic: 'T9',
      title: 'Zero-Draft Lean Paper-Kit Verification',
      roundsPerTopic: 1,
      autoApproveKickoff: true,
    });
    initHumanDocs({ cwd: sb.ws, topic: 'T9' });
    memoryLockBaselines({
      cwd: sb.ws,
      topic: 'T9',
      primaryMetricKey: 'throughput',
      higherIsBetter: true,
      canonicalTestCount: 500,
      canonicalTestIdsSha256: 'a1b2c3d4e5f60718',
      baselines: [
        {
          slug: 's3-fifo',
          name: 'S3-FIFO',
          role: 'open-sota',
          repoUrl: 'https://github.com/Thesys-lab/s3fifo',
          commit: '1234567890abcdef',
          metrics: { throughput: 120.5 },
        },
      ],
    });
    const r01Raw = path.join(sb.ws, 'work', 'experiments', 'T9', 'r01', 'raw', 'metrics.json');
    const r01Method = path.join(sb.ws, 'work', 'topics', 'T9', 'methods', 'r01', 'solver.py');
    fs.mkdirSync(path.dirname(r01Raw), { recursive: true });
    fs.mkdirSync(path.dirname(r01Method), { recursive: true });
    fs.writeFileSync(r01Raw, '{"throughput":141.2,"n_test":500,"test_ids_sha256":"a1b2c3d4e5f60718"}\n', 'utf8');
    fs.writeFileSync(r01Method, 'def route(x):\n    return x\n', 'utf8');
    memoryRecordRound({
      cwd: sb.ws,
      topic: 'T9',
      round: 1,
      parent: 'R0',
      site: 'cache/eviction-policy',
      beatSota: true,
      metrics: { throughput: 141.2, n_test: 500, test_ids_sha256: 'a1b2c3d4e5f60718' },
      summary: 'Dual-bucket cooperative cache routing lifted throughput to 141.2.',
    });
    memoryConcludeTopic({ cwd: sb.ws, topic: 'T9', reproPassed: true, noveltyClear: true });
    memoryExportLineage({ cwd: sb.ws, topic: 'T9' });

    // Assemble lean 4-component `paper-kit/` WITHOUT `method_and_experiments_draft.md`
    const pkDir = path.join(sb.ws, 'work', 'deliverables', 'paper-kit');
    fs.mkdirSync(path.join(pkDir, 'code'), { recursive: true });
    fs.writeFileSync(path.join(pkDir, 'code', 'reproduce.sh'), 'python solver.py\n', 'utf8');
    fs.writeFileSync(path.join(pkDir, 'results', 'main_comparison.csv'), 'method,throughput\ns3-fifo,120.5\nours,141.2\n', 'utf8');
    fs.writeFileSync(
      path.join(pkDir, 'MANIFEST.md'),
      '# 证据清单（MANIFEST）\n\n- 主结果对比表 -> `results/main_comparison.csv` 与 `results/explore.html`\n',
      'utf8'
    );
    fs.writeFileSync(path.join(pkDir, 'refs.bib'), '@inproceedings{yang2023s3fifo, title={S3-FIFO}, year={2023}}\n', 'utf8');
    const draftAbs = path.join(pkDir, 'method_and_experiments_draft.md');
    assert.equal(fs.existsSync(draftAbs), false);

    // 1. Default `doc check --paper-kit` PASSES without `method_and_experiments_draft.md`!
    const leanCli = runLedgerCli(['doc', 'check', '--cwd', sb.ws, '--topic', 'T9', '--paper-kit', '--json'], {
      SWARM_STATE_ROOT: sb.stateDir,
      PLUGIN_DATA: sb.stateDir,
      EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
    });
    assert.equal(leanCli.status, 0, leanCli.stdout + leanCli.stderr);
    assert.equal(JSON.parse(leanCli.stdout).ok, true);

    // `runCleanupSweep({ scope: 'final' })` also recognizes `paperKitReady === true` without the prose draft!
    const sweep = runCleanupSweep({
      cwd: sb.ws,
      scope: 'final',
      dryRun: true,
      mockHardware: {
        logicalCores: 8,
        cpuBusyPct: 10,
        totalRamGb: 32,
        availableRamGb: 16,
        diskTotalGb: 200,
        diskFreeGb: 80,
        gpus: [],
      },
    });
    assert.equal(sweep.paperKitReady, true);

    // 2. Explicit `doc check --paper-kit --with-paper-draft` FAILS with `MISSING_PAPER_KIT_COMPONENT` when draft is omitted!
    const strictDraftCli = runLedgerCli(
      ['doc', 'check', '--cwd', sb.ws, '--topic', 'T9', '--paper-kit', '--with-paper-draft', '--json'],
      {
        SWARM_STATE_ROOT: sb.stateDir,
        PLUGIN_DATA: sb.stateDir,
        EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
      }
    );
    assert.equal(strictDraftCli.status, 2);
    const strictParsed = JSON.parse(strictDraftCli.stdout);
    assert.equal(strictParsed.ok, false);
    assert.ok(
      strictParsed.violations.some(
        (v) => v.rule === 'MISSING_PAPER_KIT_COMPONENT' && v.file === 'work/deliverables/paper-kit/method_and_experiments_draft.md'
      )
    );

    // 3. Whenever `method_and_experiments_draft.md` IS present on disk (even WITHOUT `--with-paper-draft`!),
    //    `## Introduction` and `## Related Work` are STILL blocked by `FORBIDDEN_PAPER_KIT_SECTION`!
    fs.writeFileSync(
      draftAbs,
      [
        '# 核心方法与实验手稿',
        '## Introduction',
        '冗长背景铺垫。',
        '## Related Work',
        '文献罗列。',
        '## 1. 方法描述',
        '双桶路由定义。',
        '## 2. 实验与核心结论',
        '- 支撑依据：实测表；适用条件：偏斜流；未决问题：跨集群同步。',
        '',
      ].join('\n'),
      'utf8'
    );
    const pollutedRes = checkHumanDocs({ cwd: sb.ws, topic: 'T9', requirePaperKit: true });
    assert.equal(pollutedRes.ok, false);
    assert.equal(
      pollutedRes.violations.filter((v) => v.rule === 'FORBIDDEN_PAPER_KIT_SECTION').length,
      2,
      `Expected both Introduction and Related Work to be flagged: ${JSON.stringify(pollutedRes.violations)}`
    );

    // Clean 2-chapter draft passes `--with-paper-draft`
    fs.writeFileSync(
      draftAbs,
      [
        '# 双桶协同缓存核心方法与实验初稿',
        '## 1. 方法描述',
        '按请求体积与重用距离双阈值分流。',
        '## 2. 实验设置与核心结论',
        '- **支撑依据**：见 `results/main_comparison.csv` 锁定测试集对比。',
        '- **适用条件**：长尾分布显著的并发推理请求。',
        '- **未决问题**：动态权重迁移开销尚待优化。',
        '',
      ].join('\n'),
      'utf8'
    );
    const cleanWithDraft = checkHumanDocs({
      cwd: sb.ws,
      topic: 'T9',
      requirePaperKit: true,
      requirePaperDraft: true,
    });
    assert.equal(cleanWithDraft.ok, true, JSON.stringify(cleanWithDraft.violations));
  } finally {
    sb.cleanup();
  }
});

test('T244. [v2.6.0 Anti-Bloat Cleanroom Layout Gate] layout-check --strict blocks unrequested .zip/.tar.gz archives and HANDOFF*.md sprawl while allowing work/data/ raw archives & mountedReadOnlyPaths', () => {
  const sb = makeSandbox('eureka-t244-anti-bloat-layout-');
  try {
    // Include a mounted read-only path containing legacy upstream archive & handoff doc to verify exemption
    const mountedLegacyDir = path.join(sb.ws, 'legacy_corpus');
    fs.mkdirSync(mountedLegacyDir, { recursive: true });
    fs.writeFileSync(path.join(mountedLegacyDir, 'HANDOFF-LEGACY.md'), '# Upstream Legacy Handoff\n', 'utf8');
    fs.writeFileSync(path.join(mountedLegacyDir, 'upstream_bundle.zip'), 'PK\x03\x04mock', 'utf8');

    initProjectWorkspace({
      cwd: sb.ws,
      mode: 'mount',
      mountPaths: ['legacy_corpus'],
      topic: 'T9',
      autoApproveKickoff: true,
    });
    initHumanDocs({ cwd: sb.ws, topic: 'T9' });

    // Raw dataset archive inside `work/data/` and normal summary markdown inside `work/deliverables/` MUST remain allowed!
    const allowedDataZip = path.join(sb.ws, 'work', 'data', 'raw_traces.zip');
    const allowedDataTgz = path.join(sb.ws, 'work', 'data', 'shards.tar.gz');
    const allowedSummaryMd = path.join(sb.ws, 'work', 'deliverables', 'summary.md');
    fs.mkdirSync(path.dirname(allowedDataZip), { recursive: true });
    fs.mkdirSync(path.dirname(allowedSummaryMd), { recursive: true });
    fs.writeFileSync(allowedDataZip, 'PK\x03\x04rawdata', 'utf8');
    fs.writeFileSync(allowedDataTgz, 'gzip-rawdata', 'utf8');
    fs.writeFileSync(allowedSummaryMd, '# Clean Deliverable Summary\n', 'utf8');

    const cleanBefore = checkWorkspaceLayout({ cwd: sb.ws, strict: true });
    assert.equal(cleanBefore.ok, true, `Expected clean baseline layout: ${JSON.stringify(cleanBefore.violations)}`);

    // Plant forbidden bloat artifacts:
    const badDelivZip = path.join(sb.ws, 'work', 'deliverables', 'T9-paper-kit.zip');
    const badTopicTgz = path.join(sb.ws, 'work', 'topics', 'T9', 'code-backup.tar.gz');
    const badDelivHandoff = path.join(sb.ws, 'work', 'deliverables', 'T9', 'HANDOFF-T9-20261218.md');
    const badRootHandoff = path.join(sb.ws, 'HANDOFF-T9.md');
    fs.mkdirSync(path.dirname(badTopicTgz), { recursive: true });
    fs.mkdirSync(path.dirname(badDelivHandoff), { recursive: true });
    fs.writeFileSync(badDelivZip, 'PK\x03\x04bloat', 'utf8');
    fs.writeFileSync(badTopicTgz, 'tgz-bloat', 'utf8');
    fs.writeFileSync(badDelivHandoff, '# Redundant Handoff\n', 'utf8');
    fs.writeFileSync(badRootHandoff, '# Root Redundant Handoff\n', 'utf8');

    const cliRes = runLedgerCli(['layout-check', '--cwd', sb.ws, '--strict', '--json'], {
      SWARM_STATE_ROOT: sb.stateDir,
      PLUGIN_DATA: sb.stateDir,
      EUREKA_DIAGNOSTICS_HOME: sb.diagHome,
    });
    assert.equal(cliRes.status, 2);
    const layoutRes = JSON.parse(cliRes.stdout);
    assert.equal(layoutRes.ok, false);

    const byRuleAndPath = new Set(layoutRes.violations.map((v) => `${v.rule}:${v.path}`));
    assert.equal(byRuleAndPath.has('UNREQUESTED_ARCHIVE_FILE:work/deliverables/T9-paper-kit.zip'), true);
    assert.equal(byRuleAndPath.has('UNREQUESTED_ARCHIVE_FILE:work/topics/T9/code-backup.tar.gz'), true);
    assert.equal(byRuleAndPath.has('REDUNDANT_HANDOFF_DOC:work/deliverables/T9/HANDOFF-T9-20261218.md'), true);
    assert.equal(byRuleAndPath.has('REDUNDANT_HANDOFF_DOC:HANDOFF-T9.md'), true);

    // Ensure `work/data/*` and `mountedReadOnlyPaths` were NOT flagged
    assert.equal(
      layoutRes.violations.some((v) => v.path.startsWith('work/data/') || v.path.startsWith('legacy_corpus')),
      false,
      `work/data/ and mountedReadOnlyPaths must not be flagged: ${JSON.stringify(layoutRes.violations)}`
    );
  } finally {
    sb.cleanup();
  }
});

test('T245. [v2.6.0 Control-Plane Predicate 1:1 Equivalence & Zero Circular Dependency Invariant] Verifies isControlPlaneScannedPath matches scanGuardedWorkspaceTree(onlyControlPlane:true) and CYCLES: [] across all 20 hooks modules', () => {
  const sb = makeSandbox('eureka-t245-arch-');
  try {
    // 1. Verify 1:1 equivalence between `scanGuardedWorkspaceTree(..., { onlyControlPlane: true })` and `isControlPlaneScannedPath`
    initProjectWorkspace({ cwd: sb.ws, mode: 'greenfield', topic: 'T1', autoApproveKickoff: true });
    fs.mkdirSync(path.join(sb.ws, 'work', 'plan'), { recursive: true });
    fs.mkdirSync(path.join(sb.ws, 'work', 'topics', 'T1'), { recursive: true });
    fs.writeFileSync(path.join(sb.ws, 'work', 'plan', 'DECISION_BRIEF.md'), '# Brief\n', 'utf8');
    fs.writeFileSync(path.join(sb.ws, 'work', 'plan', 'RETRO_REPORT.md'), '# Retro\n', 'utf8');
    fs.writeFileSync(path.join(sb.ws, 'work', 'plan', 'other-plan.md'), '# Other\n', 'utf8');
    fs.writeFileSync(path.join(sb.ws, 'work', 'topics', 'T1', 'TOPIC.md'), '# Topic\n', 'utf8');
    fs.writeFileSync(path.join(sb.ws, `.${SLUG}`, 'memory', 'retro-proposal.json'), '{}\n', 'utf8');
    fs.writeFileSync(path.join(sb.ws, `.${SLUG}`, 'memory', 'retro-harvest.json'), '{}\n', 'utf8');

    const fullScan = scanGuardedWorkspaceTree(sb.ws, SLUG, false, { onlyControlPlane: false });
    const ctrlScan = scanGuardedWorkspaceTree(sb.ws, SLUG, false, { onlyControlPlane: true });

    const filteredFilesFromFull = Object.keys(fullScan.files)
      .filter((k) => isControlPlaneScannedPath(k, SLUG))
      .sort();
    const filteredDirsFromFull = Object.keys(fullScan.dirs)
      .filter((k) => isControlPlaneScannedPath(k, SLUG))
      .sort();

    assert.deepEqual(Object.keys(ctrlScan.files).sort(), filteredFilesFromFull);
    assert.deepEqual(Object.keys(ctrlScan.dirs).sort(), filteredDirsFromFull);

    // 2. Verify `CYCLES: []` across all 20 `plugin/hooks/*.mjs` modules
    const hookFiles = fs
      .readdirSync(HOOKS_DIR)
      .filter((f) => f.endsWith('.mjs'))
      .sort();
    assert.equal(hookFiles.length, 20);
    const adj = new Map();
    for (const file of hookFiles) {
      const src = fs.readFileSync(path.join(HOOKS_DIR, file), 'utf8');
      const deps = [];
      for (const m of src.matchAll(/\bfrom\s+['"](\.\/[^'"]+\.mjs)['"]/g)) {
        deps.push(path.basename(m[1]));
      }
      adj.set(file, deps);
    }
    const cycles = [];
    const state = new Map();
    const stack = [];
    const dfs = (node) => {
      state.set(node, 1);
      stack.push(node);
      for (const nxt of adj.get(node) || []) {
        const st = state.get(nxt) || 0;
        if (st === 1) {
          cycles.push([...stack.slice(stack.indexOf(nxt)), nxt]);
        } else if (st === 0) {
          dfs(nxt);
        }
      }
      stack.pop();
      state.set(node, 2);
    };
    for (const f of hookFiles) {
      if (!state.get(f)) dfs(f);
    }
    assert.deepEqual(cycles, [], `Detected circular dependencies in plugin/hooks: ${JSON.stringify(cycles)}`);
  } finally {
    sb.cleanup();
  }
});
