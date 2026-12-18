import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { readDecisionGovernanceSeal } from '../plugin/hooks/lib-decision-gate.mjs';
import {
  auditSwarmPostTurnInvariants,
  consumeUnreadDiagnosticsForLiaison,
  peekUnreadDiagnosticsSummary,
  recordSwarmDiagnosticIncident,
  recordUnexpectedCliException,
  redactDiagnosticText,
  resolveGlobalDiagnosticsDir,
} from '../plugin/hooks/lib-swarm-diagnostics.mjs';
import { checkSwarmOwnership, isSwarmClusterLeaseActive } from '../plugin/hooks/lib-swarm-scope.mjs';
import { evaluatePrePromptSticky } from '../plugin/hooks/lib-sticky-session.mjs';
import { capturePreTurnSnapshot, verifyAndRollbackPostTurn } from '../plugin/hooks/lib-worktree-guard.mjs';
import { evaluatePreBashGuard } from '../plugin/hooks/pre-tool-bash.mjs';
import { initProjectWorkspace } from '../plugin/hooks/research-ledger-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';
import {
  drainReactorPendingTurns,
  handlePostMessage,
  handleSwarmAction,
  handleSwarmWait,
  mergeWorktreeToMain,
  withBoardLock,
} from '../plugin/hooks/swarm-mcp-server.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const HOOKS_DIR = path.join(PLUGIN_DIR, 'hooks');
const MCP_SERVER_CLI = path.join(HOOKS_DIR, 'swarm-mcp-server.mjs');
const LEDGER_CLI = path.join(HOOKS_DIR, 'research-ledger-cli.mjs');
const PRE_WRITE_HOOK = path.join(HOOKS_DIR, 'pre-tool-write.mjs');
const PRE_PROMPT_HOOK = path.join(HOOKS_DIR, 'pre-prompt-sticky.mjs');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmrf(p) {
  if (!p) return;
  fs.rmSync(p, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
}

function withSandboxEnv(overrides, fn) {
  const saved = new Map();
  const keys = new Set([
    'SWARM_STATE_ROOT',
    'PLUGIN_ROOT',
    'PLUGIN_DATA',
    'EUREKA_DIAGNOSTICS_HOME',
    'EUREKA_RUNTIME_ROOT',
    'EUREKA_MOCK_RUNNERS_JSON',
    'EUREKA_DISABLE_DETACHED_REACTOR',
    'EUREKA_SELF_UPDATE_CHECK',
    'EUREKA_SWARM_ROLE',
    'EUREKA_SWARM_WORKER_MODE',
    'EUREKA_SWARM_ACTIVE',
    'EUREKA_SWARM_TURN_TOKEN',
    'EUREKA_SWARM_CWD',
    'EUREKA_SWARM_MAIN_ROOT',
    ...Object.keys(overrides || {}),
  ]);
  for (const k of keys) {
    saved.set(k, process.env[k]);
    delete process.env[k];
  }
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_DISABLE_DETACHED_REACTOR = '1';
  process.env.EUREKA_SELF_UPDATE_CHECK = '0';
  for (const [k, v] of Object.entries(overrides || {})) {
    if (v === undefined || v === null) delete process.env[k];
    else process.env[k] = String(v);
  }
  const restore = () => {
    for (const [k, v] of saved.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  let res;
  try {
    res = fn();
  } catch (err) {
    restore();
    throw err;
  }
  if (res && typeof res.then === 'function') {
    return res.finally(restore);
  }
  restore();
  return res;
}

function buildCleanSubprocessEnv(stateDir, diagHome, extra = {}) {
  const env = {
    ...process.env,
    PLUGIN_ROOT: PLUGIN_DIR,
    SWARM_STATE_ROOT: stateDir,
    EUREKA_DIAGNOSTICS_HOME: diagHome,
    EUREKA_DISABLE_DETACHED_REACTOR: '1',
    EUREKA_SELF_UPDATE_CHECK: '0',
    ...extra,
  };
  for (const k of [
    'EUREKA_SWARM_ROLE',
    'EUREKA_SWARM_WORKER_MODE',
    'EUREKA_SWARM_ACTIVE',
    'EUREKA_SWARM_TURN_TOKEN',
    'EUREKA_SWARM_CWD',
    'EUREKA_SWARM_MAIN_ROOT',
  ]) {
    if (!(k in extra)) delete env[k];
  }
  return env;
}

test('T213: Zero-noise guarantee — clean research flow, single normal gate reminder, and governance pauses produce 0 incidents and undefined swarmDiagnostics', async () => {
  const ws = makeTmpDir('ers-v25-t213-ws-');
  const unrelatedDir = makeTmpDir('ers-v25-t213-non-eureka-');
  const stateDir = makeTmpDir('ers-v25-t213-state-');
  const diagHome = makeTmpDir('ers-v25-t213-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'ai-ml',
          preset: 'lite',
          topic: 'T1',
          title: 'Zero Noise Clean Flow',
          requireKickoff: true,
          interactionMode: 'interactive',
        });

        // 1. Expected governance & validation errors NEVER record incidents
        for (const code of [
          'KICKOFF_APPROVAL_REQUIRED',
          'USER_DECISION_REQUIRED',
          'RETRO_APPROVAL_REQUIRED',
          'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL',
          'SELF_APPROVAL_SAME_TURN_BLOCKED',
          'INVALID_TOPIC_ID',
          'MISSING_BRIEF',
          'BUDGET_HARD_CEILING_EXCEEDED',
          'SMOKE_GATE_REQUIRED',
          'UNFAIR_GAIN_REJECTED',
          'TASK_SPECIFIC_DEMOTE_TO_KB',
        ]) {
          const e = new Error(`${code}: expected normal governance/validation gate`);
          e.code = code;
          assert.equal(recordUnexpectedCliException(ws, 'research-ledger-cli.mjs', e), null);
        }

        // Subprocess call hitting expected KICKOFF_APPROVAL_REQUIRED (trying to record-round before kickoff)
        const expectedBlock = spawnSync(
          process.execPath,
          [LEDGER_CLI, 'memory', 'lock-baselines', '--cwd', ws, '--topic', 'T1', '--baselines', '[]', '--json'],
          { env: buildCleanSubprocessEnv(stateDir, diagHome), encoding: 'utf8', windowsHide: true }
        );
        assert.notEqual(expectedBlock.status, 0);

        // 2. Clean outer-loop dispatch + share-worktree librarian + clean merge
        const disp = await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'Clean Swarm Run',
          message: 'Run Phase 0 survey',
        });
        assert.equal(disp.ok, true);
        assert.equal(disp.swarmDiagnostics, undefined);

        const added = handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-librarian',
          workspace: 'share',
          brief: 'Survey recent baselines',
        });
        const libWt = added.added[0].cwd;
        fs.mkdirSync(path.join(libWt, 'work', 'literature'), { recursive: true });
        fs.writeFileSync(path.join(libWt, 'work', 'literature', 'survey.md'), '# Clean Survey\n- SOTA A\n', 'utf8');

        // Single normal gate reminder (1st time missing status & missing artifact for another specialist) -> 0 incidents!
        handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-methodologist',
          workspace: 'inherit',
          brief: 'Draft method protocol',
        });
        assert.throws(
          () =>
            handlePostMessage({
              cwd: ws,
              as: 'res-methodologist',
              text: '@res-controller I am done without artifact or status token',
            }),
          /DELIVERY_CONTRACT_UNMET/
        );
        // Immediately fixes it on next post (normal single reminder workflow)
        fs.mkdirSync(path.join(ws, 'work', 'plan'), { recursive: true });
        fs.writeFileSync(path.join(ws, 'work', 'plan', 'method-protocol.md'), '# Method Protocol\nClean spec.\n', 'utf8');
        const fixedMeth = handlePostMessage({
          cwd: ws,
          as: 'res-methodologist',
          text: '@res-controller [done] METHOD_STATUS: READY',
        });
        assert.equal(fixedMeth.ok, true);

        // Librarian posts [done] AND controller properly merges worktree before returning to liaison
        handlePostMessage({
          cwd: libWt,
          as: 'res-librarian',
          text: '@res-controller [done] LIT_STATUS: READY',
        });
        const merged = mergeWorktreeToMain({ cwd: ws, name: 'res-librarian' });
        assert.equal(merged.ok, true);
        assert.deepEqual(merged.rejectedFiles, []);

        fs.writeFileSync(
          path.join(ws, 'work', 'PORTFOLIO.md'),
          '# 开题调研简报\n\n## 1. 目标\n验证零噪音自诊断契约。\n',
          'utf8'
        );
        handlePostMessage({
          cwd: ws,
          as: 'res-controller',
          text: '@user-liaison [clarify] KICKOFF_READY — CONTROLLER_STATUS: AWAITING_USER',
        });

        const statusRes = handleSwarmAction({ cwd: ws, action: 'status' });
        assert.equal(statusRes.swarmDiagnostics, undefined);

        const waitRes = await handleSwarmWait({
          cwd: ws,
          since: disp.seq,
          as: 'user-liaison',
          milestone_only: true,
          timeoutMs: 200,
        });
        assert.equal(waitRes.woke, true);
        assert.equal(waitRes.swarmDiagnostics, undefined);

        const talkRes = await handleSwarmAction({
          cwd: ws,
          action: 'talk',
          message: 'Acknowledge kickoff brief',
          wait: false,
        });
        assert.equal(talkRes.swarmDiagnostics, undefined);

        // Zero diagnostics clutter in project or global dir!
        assert.equal(fs.existsSync(path.join(ws, `.${SLUG}`, 'diagnostics', 'SWARM_BUG_REPORT.md')), false);
        assert.equal(fs.existsSync(path.join(diagHome, 'latest.md')), false);

        // Non-Eureka folder isolation: recording without `.eureka-research-swarm` never pollutes unrelatedDir
        recordSwarmDiagnosticIncident(unrelatedDir, {
          dimension: 'D2',
          severity: 'P1',
          code: 'HOOK_RUNTIME_ERROR',
          humanSummary: 'Hook error in non-Eureka dir',
        });
        assert.equal(fs.existsSync(path.join(unrelatedDir, `.${SLUG}`)), false);
      }
    );
  } finally {
    rmrf(ws);
    rmrf(unrelatedDir);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T214: D1 & D4 explicit incidents — recording, repeat deduplication (occurrences === 2), one-time surfacing on talk/wait, and post-surfacing/ack silence', async () => {
  const ws = makeTmpDir('ers-v25-t214-ws-');
  const stateDir = makeTmpDir('ers-v25-t214-state-');
  const diagHome = makeTmpDir('ers-v25-t214-diaghome-');
  const mockBinDir = makeTmpDir('ers-v25-t214-bin-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'systems-net',
          preset: 'lite',
          topic: 'T1',
          title: 'D1 and D4 Incident Lifecycle',
          requireKickoff: false,
        });

        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'D1/D4 Swarm',
          message: 'Start audit',
        });

        // 1. D1 `AMBIGUOUS_ATTRIBUTION_PRESERVED`: shared workspace ambiguous turn preserves conflict on disk
        const snap = capturePreTurnSnapshot({
          cwd: ws,
          role: 'res-reviewer',
          executionSource: 'subagent-post',
          concurrentSharedWritersAtStart: true,
          turnId: 'turn-ambig-1',
        });
        const conflictFile = path.join(ws, 'work', 'deliverables', 'concurrent-peer.md');
        fs.mkdirSync(path.dirname(conflictFile), { recursive: true });
        fs.writeFileSync(conflictFile, '# Peer Output\nMust not be deleted!\n', 'utf8');
        const guardRes = verifyAndRollbackPostTurn({
          snapshotId: snap.snapshotId,
          cwd: ws,
          role: 'res-reviewer',
          cleanupSnapshot: true,
          executionSource: 'subagent-post',
          ambiguousSharedTurn: true,
        });
        assert.equal(fs.existsSync(conflictFile), true);
        assert.equal(guardRes.preservedConflictFiles.includes('work/deliverables/concurrent-peer.md'), true);

        // 2. D1 `WORKTREE_MERGE_REJECTED` — trigger TWICE to verify deduplication (`occurrences === 2`)
        const addRev = handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-reviewer',
          workspace: 'share',
          brief: 'Audit round 1',
        });
        const revWt = addRev.added[0].cwd;
        const revInstId = addRev.added[0].instanceId;

        fs.mkdirSync(path.join(revWt, 'work', 'reviews'), { recursive: true });
        fs.writeFileSync(path.join(revWt, 'work', 'reviews', 'r01.md'), '# Review\nVERDICT: PASS\n', 'utf8');
        fs.mkdirSync(path.join(revWt, 'work', 'deliverables'), { recursive: true });
        fs.writeFileSync(path.join(revWt, 'work', 'deliverables', 'illegal1.md'), 'unauthorized 1', 'utf8');
        const m1 = mergeWorktreeToMain({ cwd: ws, name: 'res-reviewer' });
        assert.equal(m1.rejectedFiles.includes('work/deliverables/illegal1.md'), true);

        // Repeat same fingerprint (`D1:WORKTREE_MERGE_REJECTED:res-reviewer:...`)
        fs.writeFileSync(path.join(revWt, 'work', 'deliverables', 'illegal2.md'), 'unauthorized 2', 'utf8');
        const m2 = mergeWorktreeToMain({ cwd: ws, name: 'res-reviewer' });
        assert.equal(m2.rejectedFiles.includes('work/deliverables/illegal2.md'), true);

        // 3. D4 `LATE_POST_FROM_TERMINATED_WORKER` (`WORKER_TERMINATED` late post)
        handleSwarmAction({ cwd: ws, action: 'kill', name: 'res-reviewer' });
        assert.throws(
          () =>
            handlePostMessage({
              cwd: ws,
              as: 'res-reviewer',
              instanceId: revInstId,
              text: '@res-controller [done] VERDICT: PASS',
            }),
          /WORKER_TERMINATED/
        );

        // 4. D4 `WORKER_CLI_TURN_ERROR` via crashing mock CLI runner
        const crashRunnerJs = path.join(mockBinDir, 'crash-codex.cjs');
        fs.writeFileSync(
          crashRunnerJs,
          'process.stderr.write("fatal subprocess crash code 17\\n"); process.exit(17);\n',
          'utf8'
        );
        process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({ codex: crashRunnerJs });
        handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-librarian',
          runner: 'codex',
          executionMode: 'cli',
          brief: 'Trigger CLI turn crash',
        });
        await drainReactorPendingTurns({ cwd: ws });
        process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';

        // `status` previews unread diagnostics WITHOUT marking them surfaced (`markSurfaced: false`)
        const previewStatus = handleSwarmAction({ cwd: ws, action: 'status' });
        assert.equal(previewStatus.swarmDiagnostics?.hasUnread, true);
        const mergeInc = previewStatus.swarmDiagnostics.incidents.find((i) => i.code === 'WORKTREE_MERGE_REJECTED');
        assert.ok(mergeInc, 'Expected WORKTREE_MERGE_REJECTED in unread incidents');
        assert.equal(mergeInc.occurrences, 2, 'Repeated identical fingerprint must increment occurrences to 2');

        const codes = new Set(previewStatus.swarmDiagnostics.incidents.map((i) => i.code));
        assert.equal(codes.has('AMBIGUOUS_ATTRIBUTION_PRESERVED'), true);
        assert.equal(codes.has('WORKTREE_MERGE_REJECTED'), true);
        assert.equal(codes.has('LATE_POST_FROM_TERMINATED_WORKER'), true);
        assert.equal(codes.has('WORKER_CLI_TURN_ERROR'), true);
        assert.ok(previewStatus.swarmDiagnostics.briefCard.split(/\r?\n/).length <= 12);

        // `talk` surfaces `swarmDiagnostics` ONCE to `@user-liaison` and advances `lastSurfacedSeq`
        const talk1 = await handleSwarmAction({
          cwd: ws,
          action: 'talk',
          message: 'Check status after incidents',
          wait: false,
        });
        assert.equal(talk1.swarmDiagnostics?.hasUnread, true);
        assert.equal(talk1.swarmDiagnostics.highestSeverity, 'P1');

        // Subsequent `talk` and `swarm_wait` MUST be 100% silent (`swarmDiagnostics === undefined`)!
        const talk2 = await handleSwarmAction({
          cwd: ws,
          action: 'talk',
          message: 'Follow-up turn with no new bugs',
          wait: false,
        });
        assert.equal(talk2.swarmDiagnostics, undefined);

        const waitAfterSurface = await handleSwarmWait({
          cwd: ws,
          since: talk2.seq,
          as: 'user-liaison',
          timeoutMs: 30,
        });
        assert.equal(waitAfterSurface.swarmDiagnostics, undefined);

        // Even repeating an un-acked existing fingerprint does NOT spam again before `ack`!
        assert.throws(
          () =>
            handlePostMessage({
              cwd: ws,
              as: 'res-reviewer',
              instanceId: revInstId,
              text: '@res-controller another late post',
            }),
          /WORKER_TERMINATED/
        );
        const talkNoSpam = await handleSwarmAction({
          cwd: ws,
          action: 'talk',
          message: 'Should still not spam same un-acked fingerprint',
          wait: false,
        });
        assert.equal(talkNoSpam.swarmDiagnostics, undefined);

        // 5. D4 `SWARM_WAIT_STALL_DETECTED`: 3 consecutive timed-out waits without headSeq advancement while lease/members active
        const w1 = await handleSwarmWait({ cwd: ws, since: talkNoSpam.head, as: 'user-liaison', timeoutMs: 25 });
        const w2 = await handleSwarmWait({ cwd: ws, since: talkNoSpam.head, as: 'user-liaison', timeoutMs: 25 });
        assert.equal(w1.swarmDiagnostics, undefined);
        assert.equal(w2.swarmDiagnostics, undefined);
        const w3 = await handleSwarmWait({ cwd: ws, since: talkNoSpam.head, as: 'user-liaison', timeoutMs: 25 });
        assert.equal(w3.swarmDiagnostics?.hasUnread, true);
        assert.equal(w3.swarmDiagnostics.incidents.some((i) => i.code === 'SWARM_WAIT_STALL_DETECTED'), true);

        // 6. After `diagnose ack`, a NEW burst of an earlier fingerprint re-surfaces once!
        const ackRes = spawnSync(process.execPath, [MCP_SERVER_CLI, 'diagnose', 'ack', '--cwd', ws, '--json'], {
          cwd: ws,
          env: buildCleanSubprocessEnv(stateDir, diagHome),
          encoding: 'utf8',
          windowsHide: true,
        });
        assert.equal(ackRes.status, 0);
        assert.throws(
          () =>
            handlePostMessage({
              cwd: ws,
              as: 'res-reviewer',
              instanceId: revInstId,
              text: '@res-controller post-ack new burst',
            }),
          /WORKER_TERMINATED/
        );
        const talkPostAck = await handleSwarmAction({
          cwd: ws,
          action: 'talk',
          message: 'New burst after ack surfaces once',
          wait: false,
        });
        assert.equal(talkPostAck.swarmDiagnostics?.hasUnread, true);
        assert.equal(
          talkPostAck.swarmDiagnostics.incidents.some(
            (i) => i.code === 'LATE_POST_FROM_TERMINATED_WORKER' && i.occurrences >= 3
          ),
          true
        );
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
    rmrf(mockBinDir);
  }
});

test('T215: D5 silent post-turn invariant audit catches ZOMBIE_WORKING_PID (auto-healing to stopped), UNMERGED_DONE_WORKTREE, GOVERNANCE_SEAL_DESYNC, and STALE_BOARD_LOCK_BROKEN', async () => {
  const ws = makeTmpDir('ers-v25-t215-ws-');
  const stateDir = makeTmpDir('ers-v25-t215-state-');
  const diagHome = makeTmpDir('ers-v25-t215-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'ai-ml',
          preset: 'lite',
          topic: 'T1',
          title: 'D5 Invariant Audit',
          requireKickoff: false,
        });

        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'D5 Invariant Swarm',
          message: 'Run specialist in share worktree',
        });

        // 1. Spawn `share` specialist, write output in worktree, post `[done]`, and FORGET `swarm merge`!
        const addedSpec = handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-specialist-1',
          workspace: 'share',
          brief: 'Run round 1 experiment in isolated share worktree',
        });
        const specWt = addedSpec.added[0].cwd;
        const expOut = path.join(specWt, 'work', 'experiments', 'T1', 'r01', 'metrics.json');
        fs.mkdirSync(path.dirname(expOut), { recursive: true });
        fs.writeFileSync(expOut, '{"acc": 0.912}\n', 'utf8');

        const donePost = handlePostMessage({
          cwd: specWt,
          as: 'res-specialist-1',
          text: '@res-controller [done] EXPERIMENT_STATUS: READY_FOR_REVIEW (work/experiments/T1/r01/metrics.json)',
        });
        assert.equal(donePost.ok, true);

        // 2. Seed a zombie CLI worker (`state: "working"` with dead PID `999991`) in `roster.json`
        const boardDir = path.join(ws, `.${SLUG}`, 'board');
        const rosterPath = path.join(boardDir, 'roster.json');
        const rosterObj = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
        rosterObj.members['res-evolver'] = {
          name: 'res-evolver',
          instanceId: 'inst-zombie-1',
          runner: 'codex',
          model: 'gpt-5.4',
          executionMode: 'cli',
          state: 'working',
          workspace: 'inherit',
          cwd: ws,
          pid: 999991,
          lastReadSeq: 0,
        };
        fs.writeFileSync(rosterPath, JSON.stringify(rosterObj, null, 2), 'utf8');

        // 3. Seed a stale dead-PID `.lock` directory and verify `withBoardLock` auto-breaks & records `STALE_BOARD_LOCK_BROKEN`
        const lockDir = path.join(boardDir, '.lock');
        fs.mkdirSync(lockDir, { recursive: true });
        fs.writeFileSync(path.join(lockDir, 'owner.json'), JSON.stringify({ pid: 999992, ts: Date.now() - 120_000 }), 'utf8');
        withBoardLock(boardDir, () => true);

        // 4. Out-of-band direct governance tampering of `project.json` (`interactionMode` flipped outside governance CLI)
        const projPath = path.join(ws, `.${SLUG}`, 'project.json');
        const rawProj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
        rawProj.interactionMode = rawProj.interactionMode === 'interactive' ? 'autonomous' : 'interactive';
        fs.writeFileSync(projPath, JSON.stringify(rawProj, null, 2) + '\n', 'utf8');

        // Calling `status` runs `auditSwarmPostTurnInvariants`:
        //   - Auto-heals `res-evolver` from `working` -> `stopped` (`pid: null`)
        //   - Detects `UNMERGED_DONE_WORKTREE` for `res-specialist-1`
        //   - Detects `GOVERNANCE_SEAL_DESYNC` and `STALE_BOARD_LOCK_BROKEN`
        const st = handleSwarmAction({ cwd: ws, action: 'status' });
        const healedMember = st.members.find((m) => m.name === 'res-evolver');
        assert.ok(healedMember);
        assert.equal(healedMember.state, 'stopped', 'Zombie working CLI member must be auto-healed to stopped');
        assert.equal(healedMember.pid, null);

        assert.equal(st.swarmDiagnostics?.hasUnread, true);
        const foundCodes = new Set(st.swarmDiagnostics.incidents.map((i) => i.code));
        assert.equal(foundCodes.has('ZOMBIE_WORKING_PID'), true);
        assert.equal(foundCodes.has('UNMERGED_DONE_WORKTREE'), true);
        assert.equal(foundCodes.has('STALE_BOARD_LOCK_BROKEN'), true);
        assert.equal(foundCodes.has('GOVERNANCE_SEAL_DESYNC'), true);
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T216: D3 prompt/gate friction — ignores 1st-time normal reminder, catches >=2 consecutive DELIVERY_CONTRACT_UNMET retries AND artifactAlreadyOnDisk regex mismatch', async () => {
  const ws = makeTmpDir('ers-v25-t216-ws-');
  const stateDir = makeTmpDir('ers-v25-t216-state-');
  const diagHome = makeTmpDir('ers-v25-t216-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'ai-ml',
          preset: 'lite',
          topic: 'T1',
          title: 'D3 Friction Probe',
          requireKickoff: false,
        });

        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'D3 Friction Swarm',
          message: 'Test gate friction escalation rules',
        });

        handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-librarian',
          workspace: 'inherit',
          brief: 'Collect citations',
        });

        // 1. 1st-time single `DELIVERY_CONTRACT_UNMET` (no artifact on disk yet) -> 0 incidents!
        assert.throws(
          () =>
            handlePostMessage({
              cwd: ws,
              as: 'res-librarian',
              text: '@res-controller [done] Finished reading papers (forgot token and file)',
            }),
          /DELIVERY_CONTRACT_UNMET/
        );
        assert.equal(consumeUnreadDiagnosticsForLiaison(ws, { markSurfaced: false }), null);

        // 2. 2nd consecutive `DELIVERY_CONTRACT_UNMET` in the SAME turn window -> escalates to P2 `GATE_RETRY_FRICTION`!
        assert.throws(
          () =>
            handlePostMessage({
              cwd: ws,
              as: 'res-librarian',
              text: '@res-controller [done] Still missing exact LIT_STATUS token and file',
            }),
          /DELIVERY_CONTRACT_UNMET/
        );
        const afterSecondRetry = consumeUnreadDiagnosticsForLiaison(ws, { markSurfaced: true });
        assert.equal(afterSecondRetry?.hasUnread, true);
        assert.equal(afterSecondRetry.highestSeverity, 'P2');
        assert.equal(afterSecondRetry.incidents.some((i) => i.code === 'GATE_RETRY_FRICTION' && i.dimension === 'D3'), true);

        // 3. `artifactAlreadyOnDisk` regex mismatch: specialist ALREADY wrote non-empty artifact under `work/experiments/`,
        //    but its status string missed the exact `EXPERIMENT_STATUS: READY_FOR_REVIEW` regex -> escalates on 1st hit!
        const expFile = path.join(ws, 'work', 'experiments', 'T1', 'r01', 'summary.json');
        fs.mkdirSync(path.dirname(expFile), { recursive: true });
        fs.writeFileSync(expFile, '{"f1": 0.889}\n', 'utf8');

        const stopMismatch = evaluateStopContract(
          { cwd: ws, turn_id: 'turn-regex-mismatch-1' },
          {
            explicitRole: 'res-specialist-1',
            cwd: ws,
            assistantText: 'All experiments saved under work/experiments/T1/r01/summary.json; status=ready-for-review.',
            turnId: 'turn-regex-mismatch-1',
            stateless: true,
          }
        );
        assert.equal(stopMismatch.decision, 'continue');

        const mismatchDiag = consumeUnreadDiagnosticsForLiaison(ws, { markSurfaced: true });
        assert.equal(mismatchDiag?.hasUnread, true);
        assert.equal(
          mismatchDiag.incidents.some(
            (i) => i.code === 'CONTRACT_REGEX_ARTIFACT_MISMATCH' && i.dimension === 'D3' && i.severity === 'P2'
          ),
          true
        );
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T217: D6, D2 & D7 probes catch unexpected CLI CORRUPT_PROJECT_MANIFEST / GIT_WORKTREE_ERROR, zero-leakage write-hook schema drift, subagent lease misidentification, and runtime version drift', async () => {
  const ws = makeTmpDir('ers-v25-t217-ws-');
  const stateDir = makeTmpDir('ers-v25-t217-state-');
  const diagHome = makeTmpDir('ers-v25-t217-diaghome-');
  const fakeRuntimeDir = makeTmpDir('ers-v25-t217-runtime-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_RUNTIME_ROOT: fakeRuntimeDir,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'se-pl',
          preset: 'lite',
          topic: 'T1',
          title: 'D6 and D7 Drift Suite',
          requireKickoff: false,
        });

        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'D6/D7 Swarm',
          message: 'Activate cluster lease for hook probes',
        });

        // 1. D7 `HOST_WRITE_PAYLOAD_SCHEMA_DRIFT`: unrecognized write-tool schema records ONLY JSON key skeleton (zero code/prompt leak!)
        const secretUserCode = 'SUPER_CONFIDENTIAL_RESEARCH_ALGORITHM_SOURCE_CODE_998877';
        const driftedWritePayload = {
          hook_event_name: 'PreToolUse',
          tool_name: 'Write',
          cwd: ws,
          session_id: 'ses-drift-1',
          tool_input: {
            future_target_uri_v9: 'work/topics/T1/secret_impl.py',
            future_content_blob_v9: secretUserCode,
          },
        };
        const hookRun = spawnSync(process.execPath, [PRE_WRITE_HOOK, '--host', 'claude'], {
          input: JSON.stringify(driftedWritePayload),
          cwd: ws,
          env: buildCleanSubprocessEnv(stateDir, diagHome),
          encoding: 'utf8',
          windowsHide: true,
        });
        // Fails closed because active workspace guard is present (Claude PreToolUse wire format emits permissionDecision: "deny")
        assert.equal(hookRun.status, 0);
        assert.equal(JSON.parse(hookRun.stdout).hookSpecificOutput.permissionDecision, 'deny');

        // 2. D2 `SUBAGENT_LEASE_MISIDENTIFIED`: subagent-hinted payload (`subagent_type`, `parent_session_id`) hitting foreground Bash lease block
        const subBashRes = evaluatePreBashGuard(
          {
            hook_event_name: 'PreToolUse',
            tool_name: 'Bash',
            cwd: ws,
            parent_session_id: 'parent-ses-1',
            subagent_type: 'general-purpose',
            tool_input: { command: 'python work/train.py' },
          },
          { host: 'claude', cwd: ws }
        );
        assert.equal(subBashRes.allowed, false);
        assert.equal(subBashRes.code, 'SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED');

        // 3. D7 `RUNTIME_VERSION_DRIFT`: central runtime hub has stale `v2.0.0` vs current plugin.json
        fs.writeFileSync(
          path.join(fakeRuntimeDir, 'plugin.json'),
          JSON.stringify({ name: SLUG, version: '2.0.0' }, null, 2),
          'utf8'
        );
        auditSwarmPostTurnInvariants({ mainRoot: ws, slug: SLUG });

        // 4. D6 `GIT_WORKTREE_ERROR` & `TypeError` + live CLI `CORRUPT_PROJECT_MANIFEST`
        const gitErr = new Error('GIT_WORKTREE_ERROR: git worktree add failed: lock file exists');
        gitErr.code = 'GIT_WORKTREE_ERROR';
        recordUnexpectedCliException(ws, 'swarm-mcp-server.mjs', gitErr);
        recordUnexpectedCliException(ws, 'resource-steward-cli.mjs', new TypeError('Cannot read properties of null'));

        fs.writeFileSync(path.join(ws, `.${SLUG}`, 'project.json'), '{ broken_json_manifest !!!', 'utf8');
        const corruptCliRun = spawnSync(
          process.execPath,
          [LEDGER_CLI, 'kickoff', 'status', '--cwd', ws, '--json'],
          {
            cwd: ws,
            env: buildCleanSubprocessEnv(stateDir, diagHome),
            encoding: 'utf8',
            windowsHide: true,
          }
        );
        assert.notEqual(corruptCliRun.status, 0);

        const diag = consumeUnreadDiagnosticsForLiaison(ws, { markSurfaced: true });
        assert.equal(diag?.hasUnread, true);
        assert.equal(diag.highestSeverity, 'P0');
        const codes = new Set(diag.incidents.map((i) => i.code));
        assert.equal(codes.has('HOST_WRITE_PAYLOAD_SCHEMA_DRIFT'), true);
        assert.equal(codes.has('SUBAGENT_LEASE_MISIDENTIFIED'), true);
        assert.equal(codes.has('RUNTIME_VERSION_DRIFT'), true);
        assert.equal(codes.has('GIT_WORKTREE_ERROR'), true);
        assert.equal(codes.has('UNHANDLED_TYPEERROR'), true);
        assert.ok(
          [...codes].some((c) => c.startsWith('CORRUPT_')),
          `Expected CORRUPT_* incident code in [${[...codes].join(', ')}]`
        );

        // Verify ZERO prompt/code content leakage in D7 schema drift report & JSONL!
        const reportText = fs.readFileSync(diag.projectReportPath, 'utf8');
        const jsonlText = fs.readFileSync(path.join(ws, `.${SLUG}`, 'diagnostics', 'incidents.jsonl'), 'utf8');
        assert.match(reportText, /future_target_uri_v9/);
        assert.equal(reportText.includes(secretUserCode), false, 'User source code must NEVER appear in bug report');
        assert.equal(jsonlText.includes(secretUserCode), false, 'User source code must NEVER appear in incidents.jsonl');
        assert.equal(reportText.includes('secret_impl.py'), false, 'Target file path value must NEVER leak in D7 skeleton');
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
    rmrf(fakeRuntimeDir);
  }
});

test('T218: D8 [swarm-bug: ...] inline board tag extraction, swarm({ action: "report_bug" }), and diagnose status|latest|list|report|ack|clear --json CLI workflow', async () => {
  const ws = makeTmpDir('ers-v25-t218-ws-');
  const stateDir = makeTmpDir('ers-v25-t218-state-');
  const diagHome = makeTmpDir('ers-v25-t218-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'ai-ml',
          preset: 'lite',
          topic: 'T1',
          title: 'D8 Whistleblower and CLI Suite',
          requireKickoff: false,
        });

        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'D8 Swarm',
          message: 'Begin execution',
        });

        // 1. Inline `[swarm-bug: ...]` tag in `post_message` records D8 incident while delivering message normally!
        const postOut = handlePostMessage({
          cwd: ws,
          as: 'res-controller',
          text: '@user-liaison [clarify] Need scope check [swarm-bug: Stop-gate regex conflicted with custom topic summary] — CONTROLLER_STATUS: AWAITING_USER',
        });
        assert.equal(postOut.ok, true);
        assert.ok(postOut.seq >= 2);

        // 2. Explicit `swarm({ action: "report_bug" })` programmatic call
        const explicitBug = handleSwarmAction({
          cwd: ws,
          action: 'report_bug',
          name: 'res-controller',
          severity: 'P0',
          message: 'Worktree merge lock contended with background indexer',
        });
        assert.equal(explicitBug.ok, true);
        assert.equal(explicitBug.action, 'report_bug');
        assert.equal(explicitBug.incident.dimension, 'D8');
        assert.equal(explicitBug.incident.severity, 'P0');
        assert.equal(fs.existsSync(explicitBug.projectReportPath), true);
        assert.equal(fs.existsSync(explicitBug.globalReportPath), true);

        const runDiagCli = (args) => {
          const r = spawnSync(process.execPath, [MCP_SERVER_CLI, 'diagnose', ...args, '--cwd', ws, '--json'], {
            cwd: ws,
            env: buildCleanSubprocessEnv(stateDir, diagHome),
            encoding: 'utf8',
            windowsHide: true,
          });
          assert.equal(r.status, 0, r.stderr);
          return JSON.parse(r.stdout);
        };

        // 3. `diagnose report` CLI
        const cliRep = runDiagCli(['report', '--message', 'CLI reported P2 friction note', '--severity', 'P2']);
        assert.equal(cliRep.ok, true);
        assert.equal(cliRep.incident.severity, 'P2');

        // 4. `diagnose status` & `diagnose list` & `diagnose latest`
        const stBeforeAck = runDiagCli(['status']);
        assert.equal(stBeforeAck.ok, true);
        assert.equal(stBeforeAck.hasUnread, true);
        assert.equal(stBeforeAck.totalCount, 3);
        assert.equal(stBeforeAck.highestSeverity, 'P0');

        const listOut = runDiagCli(['list']);
        assert.equal(listOut.count, 3);

        const latestOut = runDiagCli(['latest']);
        assert.equal(latestOut.exists, true);
        assert.match(latestOut.markdown, /## 1\. 环境与版本指纹/);
        assert.match(latestOut.markdown, /## 2\. 去重异常清单/);
        assert.match(latestOut.markdown, /## 3\. 最小复现上下文/);
        assert.match(latestOut.markdown, /## 4\. 一键复制给 Eureka Research Swarm 源码仓库的修复提示词/);

        const globalLatest = runDiagCli(['latest', '--global']);
        assert.equal(globalLatest.scope, 'global');
        assert.equal(globalLatest.exists, true);

        // 5. `diagnose ack` -> unreadCount drops to 0 and `consumeUnreadDiagnosticsForLiaison` returns null!
        const ackOut = runDiagCli(['ack']);
        assert.equal(ackOut.ok, true);
        assert.ok(ackOut.ackedSeq >= 3);

        const stAfterAck = runDiagCli(['status']);
        assert.equal(stAfterAck.hasUnread, false);
        assert.equal(stAfterAck.unreadCount, 0);
        assert.equal(consumeUnreadDiagnosticsForLiaison(ws, { markSurfaced: true }), null);

        // 6. `diagnose clear` (project & global)
        const clearProj = runDiagCli(['clear']);
        assert.equal(clearProj.cleared, true);
        assert.equal(fs.existsSync(explicitBug.projectReportPath), false);

        const clearGlob = runDiagCli(['clear', '--global']);
        assert.equal(clearGlob.cleared, true);
        assert.equal(fs.existsSync(explicitBug.globalReportPath), false);
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T219: Strict secret & credential redaction (sk-*, ghp_*, github_pat_*, AKIA*, Bearer, API_KEY/password, xoxb-*, 32+ hex) across incidents.jsonl, SWARM_BUG_REPORT.md, and global latest.md', async () => {
  const ws = makeTmpDir('ers-v25-t219-ws-');
  const stateDir = makeTmpDir('ers-v25-t219-state-');
  const diagHome = makeTmpDir('ers-v25-t219-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'sec-privacy',
          preset: 'lite',
          topic: 'T1',
          title: 'Secret Redaction Verification',
          requireKickoff: false,
        });

        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'Redaction Swarm',
          message: 'Test credential scrubbing',
        });

        const rawSecrets = [
          ['sk', '-proj-SuperSecretOpenAiKey1234567890ABCD'].join(''),
          ['ghp', '_GitHubPersonalToken9876543210ZYXWVU'].join(''),
          ['github', '_pat_11AAABBB0123456789_FineGrainedSecretTokenXYZ'].join(''),
          ['AKIA', 'IOSFODNN7EXAMPLE'].join(''),
          ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', '.superSecretJwtPayload999'].join(''),
          ' RawApiKeyValue_9988776655 ',
          'MyUltraSecretPassword!2026',
          ['xox', 'b-9876543210-SlackBotSecretTokenAbCdEf'].join(''),
          'deadbeefcafebabe0123456789abcdefdeadbeefcafebabe0123456789abcdef',
        ];

        // Post a board message containing secrets (tests Section 3.1 board context redaction too!)
        handlePostMessage({
          cwd: ws,
          as: 'res-controller',
          text: `@user-liaison [clarify] Upstream auth failed with Bearer ${rawSecrets[4]} and token=${rawSecrets[8]} — CONTROLLER_STATUS: AWAITING_USER`,
        });

        const dirtyDetail = [
          `openai=${rawSecrets[0]}`,
          `gh=${rawSecrets[1]}`,
          `fg=${rawSecrets[2]}`,
          `aws=${rawSecrets[3]}`,
          `Authorization: Bearer ${rawSecrets[4]}`,
          `API_KEY=${rawSecrets[5].trim()}`,
          `{"password":"${rawSecrets[6]}"}`,
          `slack=${rawSecrets[7]}`,
          `turnToken=${rawSecrets[8]}`,
        ].join(' | ');

        // Direct unit check on `redactDiagnosticText`
        const scrubbedDirect = redactDiagnosticText(dirtyDetail, 1000);
        assert.match(scrubbedDirect, /\[REDACTED\]/);

        const rec = recordSwarmDiagnosticIncident(ws, {
          dimension: 'D6',
          severity: 'P1',
          code: 'UNHANDLED_INTERNAL_ERROR',
          role: 'res-specialist-1',
          module: 'plugin/hooks/swarm-mcp-server.mjs',
          humanSummary: `Crash with key ${rawSecrets[0]} and API_KEY=${rawSecrets[5].trim()}`,
          detail: dirtyDetail,
          forceCreateLocal: true,
        });
        assert.ok(rec?.projectReportPath);
        assert.ok(rec?.globalReportPath);

        const filesToVerify = [
          path.join(ws, `.${SLUG}`, 'diagnostics', 'incidents.jsonl'),
          path.join(ws, `.${SLUG}`, 'diagnostics', 'state.json'),
          rec.projectReportPath,
          rec.globalReportPath,
          path.join(diagHome, 'index.jsonl'),
        ];

        for (const file of filesToVerify) {
          assert.equal(fs.existsSync(file), true, `Expected diagnostics artifact "${file}" to exist`);
          const content = fs.readFileSync(file, 'utf8');
          for (const secret of rawSecrets) {
            const needle = secret.trim();
            assert.equal(
              content.includes(needle),
              false,
              `Secret "${needle.slice(0, 8)}..." leaked into "${path.basename(file)}"!`
            );
          }
        }
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T220: Dual project + global (EUREKA_DIAGNOSTICS_HOME) cross-project persistence, sandbox isolation, and pre-prompt-sticky unread P0/P1 reminder injection', () => {
  const wsA = makeTmpDir('ers-v25-t220-wsA-');
  const wsB = makeTmpDir('ers-v25-t220-wsB-');
  const stateDir = makeTmpDir('ers-v25-t220-state-');
  const diagHome = makeTmpDir('ers-v25-t220-diaghome-');
  try {
    withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      () => {
        // Verify `resolveGlobalDiagnosticsDir` sandbox fallback when `EUREKA_DIAGNOSTICS_HOME` is unset
        assert.equal(
          resolveGlobalDiagnosticsDir({ env: { SWARM_STATE_ROOT: stateDir }, slug: SLUG }),
          path.join(path.resolve(stateDir), 'global-diagnostics')
        );
        assert.equal(
          resolveGlobalDiagnosticsDir({ env: { EUREKA_DIAGNOSTICS_HOME: diagHome, SWARM_STATE_ROOT: stateDir }, slug: SLUG }),
          path.resolve(diagHome)
        );

        initProjectWorkspace({
          cwd: wsA,
          mode: 'greenfield',
          csDomain: 'ai-ml',
          preset: 'lite',
          topic: 'T1',
          title: 'Project Alpha',
          requireKickoff: false,
        });
        initProjectWorkspace({
          cwd: wsB,
          mode: 'greenfield',
          csDomain: 'systems-net',
          preset: 'lite',
          topic: 'T1',
          title: 'Project Beta',
          requireKickoff: false,
        });

        // Record P1 incident in wsA and P0 incident in wsB
        const recA = recordSwarmDiagnosticIncident(wsA, {
          dimension: 'D5',
          severity: 'P1',
          code: 'UNMERGED_DONE_WORKTREE',
          role: 'res-specialist-1',
          module: 'plugin/hooks/swarm-mcp-server.mjs',
          humanSummary: 'Alpha unmerged worktree',
        });
        const recB = recordSwarmDiagnosticIncident(wsB, {
          dimension: 'D1',
          severity: 'P0',
          code: 'ROLLBACK_RESTORE_FAILED',
          role: 'res-reviewer',
          module: 'plugin/hooks/lib-worktree-guard.mjs',
          humanSummary: 'Beta rollback failure',
        });

        // Both project-local reports exist independently AND global hub aggregates both!
        assert.equal(fs.existsSync(recA.projectReportPath), true);
        assert.equal(fs.existsSync(recB.projectReportPath), true);
        const indexLines = fs
          .readFileSync(path.join(diagHome, 'index.jsonl'), 'utf8')
          .trim()
          .split(/\r?\n/)
          .map((l) => JSON.parse(l));
        assert.equal(indexLines.length, 2);
        const reportFiles = fs.readdirSync(path.join(diagHome, 'reports')).filter((f) => f.endsWith('.md'));
        assert.equal(reportFiles.length, 2);
        assert.match(fs.readFileSync(path.join(diagHome, 'latest.md'), 'utf8'), /ROLLBACK_RESTORE_FAILED/);

        // `peekUnreadDiagnosticsSummary` reports unread P1 in wsA without mutating cursor
        const peekA = peekUnreadDiagnosticsSummary(wsA, { slug: SLUG });
        assert.equal(peekA?.hasUnread, true);
        assert.equal(peekA?.hasHighPriority, true);
        assert.equal(peekA?.highestSeverity, 'P1');

        // `pre-prompt-sticky.mjs` subprocess injects 1-line unread P0/P1 reminder (`SWARM_BUG_REPORT.md` + `diagnose ack`)
        const promptHookRun = spawnSync(
          process.execPath,
          [PRE_PROMPT_HOOK, '--host', 'codex'],
          {
            input: JSON.stringify({
              hook_event_name: 'UserPromptSubmit',
              thread_id: 'thr-t220-alpha',
              session_id: 'ses-t220-alpha',
              cwd: wsA,
              prompt: '继续分析刚才这轮实验结果',
            }),
            cwd: wsA,
            env: buildCleanSubprocessEnv(stateDir, diagHome),
            encoding: 'utf8',
            windowsHide: true,
          }
        );
        assert.equal(promptHookRun.status, 0);
        const hookOut = JSON.parse(promptHookRun.stdout);
        const injectedCtx = hookOut.hookSpecificOutput.additionalContext;
        assert.match(injectedCtx, /SWARM SELF-DIAGNOSTICS \[P1 x1\]/);
        assert.match(injectedCtx, /SWARM_BUG_REPORT\.md/);
        assert.match(injectedCtx, /diagnose ack/);

        // Acknowledge wsA diagnostics via `diagnose ack` -> subsequent `evaluatePrePromptSticky` omits diagnostics alert!
        const ackRun = spawnSync(
          process.execPath,
          [MCP_SERVER_CLI, 'diagnose', 'ack', '--cwd', wsA, '--json'],
          {
            cwd: wsA,
            env: buildCleanSubprocessEnv(stateDir, diagHome),
            encoding: 'utf8',
            windowsHide: true,
          }
        );
        assert.equal(ackRun.status, 0);

        // Activate sticky session on wsA and verify normal recall no longer mentions SWARM SELF-DIAGNOSTICS
        evaluatePrePromptSticky(
          {
            hook_event_name: 'UserPromptSubmit',
            thread_id: 'thr-t220-alpha',
            cwd: wsA,
            prompt: `$${SLUG} 开启下一轮探索`,
          },
          { host: 'codex', env: buildCleanSubprocessEnv(stateDir, diagHome), pluginDir: PLUGIN_DIR }
        );
        const postAckRecall = evaluatePrePromptSticky(
          {
            hook_event_name: 'UserPromptSubmit',
            thread_id: 'thr-t220-alpha',
            cwd: wsA,
            prompt: '看看当前进度',
          },
          { host: 'codex', env: buildCleanSubprocessEnv(stateDir, diagHome), pluginDir: PLUGIN_DIR }
        );
        assert.equal(postAckRecall.inject, true);
        assert.doesNotMatch(postAckRecall.context, /SWARM SELF-DIAGNOSTICS/);
      }
    );
  } finally {
    rmrf(wsA);
    rmrf(wsB);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T221: v2.5.1 clusterLeaseActive auto-releases on legacy all-killed boards, last-member kill, and mention-free closing [done], while preserving explicit handover(active:true)', async () => {
  const ws = makeTmpDir('ers-v251-t221-ws-');
  const stateDir = makeTmpDir('ers-v251-t221-state-');
  const diagHome = makeTmpDir('ers-v251-t221-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'ai-ml',
          preset: 'lite',
          topic: 'T1',
          title: 'Lease Auto-Release Verification',
          requireKickoff: false,
        });

        // (a) Simulate legacy board where `clusterLeaseActive: true` remained stuck after all members were killed
        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          title: 'R8 Finished Swarm',
          message: 'Run R8 task',
        });
        handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-librarian',
          brief: 'Check refs',
        });
        assert.equal(isSwarmClusterLeaseActive(ws), true);

        const boardDir = path.join(ws, `.${SLUG}`, 'board');
        const rosterPath = path.join(boardDir, 'roster.json');
        const metaPath = path.join(boardDir, 'meta.json');
        const legacyRoster = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
        for (const m of Object.values(legacyRoster.members)) {
          m.state = 'killed';
          m.pid = null;
        }
        fs.writeFileSync(rosterPath, JSON.stringify(legacyRoster, null, 2), 'utf8');
        assert.equal(JSON.parse(fs.readFileSync(metaPath, 'utf8')).clusterLeaseActive, true);

        // Even BEFORE any MCP call, Ring-1 write/bash guards immediately treat all-killed non-empty roster lease as inactive!
        assert.equal(isSwarmClusterLeaseActive(ws), false);
        assert.equal(
          checkSwarmOwnership({ filePath: 'work/PORTFOLIO.md', cwd: ws, toolName: 'write_file' }).allowed,
          true
        );
        assert.equal(
          evaluatePreBashGuard({ tool_name: 'Bash', tool_input: { command: 'echo ok > work/notes.txt' }, cwd: ws }).allowed,
          true
        );

        // First `status` call also persists `clusterLeaseActive: false` on disk in `board/meta.json`
        const st1 = handleSwarmAction({ cwd: ws, action: 'status' });
        assert.equal(st1.clusterLeaseActive, false);
        assert.equal(JSON.parse(fs.readFileSync(metaPath, 'utf8')).clusterLeaseActive, false);

        // Explicit `handover(active: true)` manual override stays active even when roster is all-killed
        const manualOn = handleSwarmAction({ cwd: ws, action: 'handover', active: true, note: 'manual lock' });
        assert.equal(manualOn.clusterLeaseActive, true);
        assert.equal(isSwarmClusterLeaseActive(ws), true);

        // (b) Re-dispatch spawns live `@res-controller` + worker; killing the last live member auto-releases lease!
        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          message: 'Start round 9',
        });
        assert.equal(isSwarmClusterLeaseActive(ws), true);
        const killCtrl = handleSwarmAction({ cwd: ws, action: 'kill', name: 'res-controller' });
        assert.equal(killCtrl.state, 'killed');
        assert.equal(killCtrl.clusterLeaseActive, false);
        assert.equal(isSwarmClusterLeaseActive(ws), false);
        assert.equal(handleSwarmAction({ cwd: ws, action: 'status' }).clusterLeaseActive, false);

        // (c) Mention-free closing `[done]` board post from coordinator/liaison auto-releases lease!
        await handleSwarmAction({
          cwd: ws,
          action: 'dispatch',
          message: 'Start round 10',
        });
        assert.equal(isSwarmClusterLeaseActive(ws), true);
        handlePostMessage({
          cwd: ws,
          as: 'user-liaison',
          text: '[done] Round 10 completed and paper-kit delivered at work/deliverables/paper-kit/',
        });
        assert.equal(isSwarmClusterLeaseActive(ws), false);
        assert.equal(handleSwarmAction({ cwd: ws, action: 'status' }).clusterLeaseActive, false);
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T222: v2.5.1 GOVERNANCE_SEAL_DESYNC auto-heals benign git-restore / CRLF project.json byte drift (and retires stale v2.5.0 incident), while catching true governance field tampering', async () => {
  const ws = makeTmpDir('ers-v251-t222-ws-');
  const stateDir = makeTmpDir('ers-v251-t222-state-');
  const diagHome = makeTmpDir('ers-v251-t222-diaghome-');
  try {
    await withSandboxEnv(
      {
        SWARM_STATE_ROOT: stateDir,
        EUREKA_DIAGNOSTICS_HOME: diagHome,
        EUREKA_MOCK_RUNNERS_JSON: '{}',
      },
      async () => {
        initProjectWorkspace({
          cwd: ws,
          mode: 'greenfield',
          csDomain: 'systems-net',
          preset: 'standard',
          topic: 'T1',
          title: 'Earthquake Waveform Inversion',
          requireKickoff: true,
          interactionMode: 'interactive',
        });

        const projPath = path.join(ws, `.${SLUG}`, 'project.json');
        const sealBefore = readDecisionGovernanceSeal(ws, SLUG);
        assert.ok(sealBefore?.projectSha256);

        // Seed a pre-existing v2.5.0 stale `GOVERNANCE_SEAL_DESYNC` incident on disk (simulating upgraded project)
        recordSwarmDiagnosticIncident(ws, {
          dimension: 'D5',
          severity: 'P1',
          code: 'GOVERNANCE_SEAL_DESYNC',
          role: 'system',
          module: 'plugin/hooks/lib-decision-gate.mjs:decisionSeal',
          humanSummary: 'Legacy v2.5.0 raw byte hash mismatch after git restore',
          detail: 'legacy restore mismatch',
          slug: SLUG,
        });
        const localReportPath = path.join(ws, `.${SLUG}`, 'diagnostics', 'SWARM_BUG_REPORT.md');
        const globalLatestPath = path.join(diagHome, 'latest.md');
        assert.equal(fs.existsSync(localReportPath), true);
        assert.equal(fs.existsSync(globalLatestPath), true);

        // (a) Simulate git checkout / backup restore of `project.json`: CRLF line endings + updated timestamp/title,
        //     while ALL governance fields (`interactionMode`, `kickoffRequired`, `kickoffApproved`, `pendingUserDecision`, `approvedDecisionTokens`) match 100%!
        const restoredObj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
        restoredObj.updatedAt = '2026-12-18T00:00:00.000Z';
        restoredObj.title = 'Earthquake Waveform Inversion (Restored)';
        const crlfBytes = JSON.stringify(restoredObj, null, 2).replace(/\n/g, '\r\n') + '\r\n';
        fs.writeFileSync(projPath, crlfBytes, 'utf8');

        const stClean = handleSwarmAction({ cwd: ws, action: 'status' });
        assert.equal(stClean.swarmDiagnostics, undefined, 'Benign restored project.json must auto-heal with 0 unread diagnostics');
        assert.equal(fs.existsSync(localReportPath), false, 'Stale GOVERNANCE_SEAL_DESYNC SWARM_BUG_REPORT.md must be retired');
        assert.equal(fs.existsSync(globalLatestPath), false, 'Stale global latest.md must be retired when no other incidents exist');

        const sealHealed = readDecisionGovernanceSeal(ws, SLUG);
        assert.notEqual(sealHealed.projectSha256, sealBefore.projectSha256, 'decisionSeal.projectSha256 must refresh to restored file hash');

        // (b) True out-of-band governance tampering (`kickoffApproved` flipped from false -> true outside `kickoff approve`) MUST fire P1 GOVERNANCE_SEAL_DESYNC!
        const tamperedObj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
        tamperedObj.kickoffApproved = true;
        fs.writeFileSync(projPath, JSON.stringify(tamperedObj, null, 2) + '\n', 'utf8');

        const stTampered = handleSwarmAction({ cwd: ws, action: 'status' });
        assert.equal(stTampered.swarmDiagnostics?.hasUnread, true);
        assert.equal(
          stTampered.swarmDiagnostics.incidents.some((i) => i.code === 'GOVERNANCE_SEAL_DESYNC'),
          true,
          'Genuine governance tampering must trigger P1 GOVERNANCE_SEAL_DESYNC'
        );
        const sealAfterTamper = readDecisionGovernanceSeal(ws, SLUG);
        assert.equal(
          sealAfterTamper.projectSha256,
          sealHealed.projectSha256,
          'decisionSeal must NEVER be laundered when governance fields were tampered'
        );
      }
    );
  } finally {
    rmrf(ws);
    rmrf(stateDir);
    rmrf(diagHome);
  }
});

test('T223: v2.5.1 Windows built-in powershell.exe wrapper compatibility & quoted-secret-with-spaces redaction', () => {
  // 1. Quoted secret assignments containing spaces (`PASSWORD="correct horse battery"`, `secret='my secret 123'`)
  const sample = [
    'PASSWORD="correct horse battery"',
    "client_secret='spaces inside single quotes 999'",
    'api_key: "sk-quoted-with spaces-and-symbols!@#"',
  ].join(' | ');
  const scrubbed = redactDiagnosticText(sample, 500);
  assert.equal(scrubbed.includes('correct horse battery'), false, scrubbed);
  assert.equal(scrubbed.includes('spaces inside single quotes'), false, scrubbed);
  assert.equal(scrubbed.includes('sk-quoted-with spaces'), false, scrubbed);
  assert.match(scrubbed, /PASSWORD=\[REDACTED\]/);

  // 2. On Windows, explicitly verify built-in Windows PowerShell 5.1 (`powershell.exe`) runs install.ps1 & uninstall.ps1 cleanly
  if (process.platform === 'win32') {
    const winPsProbe = spawnSync('powershell.exe', ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], {
      encoding: 'utf8',
    });
    if (winPsProbe.status === 0) {
      const tmpHome = makeTmpDir('ers-v251-t223-home-');
      const tmpWs = makeTmpDir('ers-v251-t223-ws-');
      try {
        const inst = spawnSync(
          'powershell.exe',
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            path.join(REPO_ROOT, 'install.ps1'),
            '-Workspace',
            tmpWs,
            '--home',
            tmpHome,
            '--skip-tests',
            '--json',
          ],
          { encoding: 'utf8' }
        );
        assert.equal(inst.status, 0, inst.stderr || inst.stdout);
        assert.equal(fs.existsSync(path.join(tmpWs, '.agents', 'plugins', SLUG, 'plugin.json')), true);

        const uninst = spawnSync(
          'powershell.exe',
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            path.join(REPO_ROOT, 'uninstall.ps1'),
            '-Workspace',
            tmpWs,
            '--home',
            tmpHome,
            '--json',
          ],
          { encoding: 'utf8' }
        );
        assert.equal(uninst.status, 0, uninst.stderr || uninst.stdout);
        assert.equal(fs.existsSync(path.join(tmpWs, '.agents', 'plugins', SLUG)), false);
      } finally {
        rmrf(tmpHome);
        rmrf(tmpWs);
      }
    }
  }
});
