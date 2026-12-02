import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { atomicWriteJson, checkSwarmOwnership } from '../plugin/hooks/lib-swarm-scope.mjs';
import {
  BANNED_DOC_JARGON_PATTERNS,
  challengesFilePath,
  checkHumanDocs,
  checkNoveltyAudit,
  checkWorkspaceLayout,
  evolutionAuditChallenge,
  evolutionChallenge,
  evolutionFreezeMatrix,
  evolutionPropose,
  initHumanDocs,
  initProjectWorkspace,
  kickoffApprove,
  kickoffStatus,
  memoryAddTopic,
  memoryConcludeTopic,
  memoryLockBaselines,
  memoryQuery,
  memoryRecordRound,
  readLedgerEntries,
  summarizeLedger,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { allocateResources, probeHardware, pruneRound } from '../plugin/hooks/resource-steward-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;
const PRE_TOOL_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-write.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');
const STEWARD_CLI = path.join(PLUGIN_DIR, 'hooks', 'resource-steward-cli.mjs');

const MOCK_GPU_ENV = {
  EUREKA_MOCK_HARDWARE_JSON: JSON.stringify({
    logicalCores: 16,
    effectiveCores: 16,
    cpuBusyPct: 15,
    totalRamGb: 64,
    availableRamGb: 48,
    diskTotalGb: 500,
    diskFreeGb: 180,
    gpus: [{ index: 0, name: 'Mock A100', totalMb: 40960, freeMb: 36000, utilPct: 5 }],
  }),
};

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeWorkerTranscript(dir, filename, role, extraSteps = []) {
  const file = path.join(dir, filename);
  const lines = [
    JSON.stringify({
      type: 'USER_INPUT',
      content: `@${role} [swarm:${SLUG}] Execute assigned CS research task.`,
    }),
    ...extraSteps.map((s) => JSON.stringify(s)),
  ];
  fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
  return file;
}

function runHook(scriptPath, stdinObj, envExtra = {}) {
  const r = spawnSync(process.execPath, [scriptPath], {
    input: JSON.stringify(stdinObj),
    encoding: 'utf8',
    env: { ...process.env, PLUGIN_ROOT: PLUGIN_DIR, ...envExtra },
  });
  assert.equal(r.status, 0, `Hook exited ${r.status}: ${r.stderr}`);
  return JSON.parse((r.stdout || '{}').trim());
}

function runCli(scriptPath, args, envExtra = {}) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PLUGIN_ROOT: PLUGIN_DIR, ...envExtra },
  });
}

function writeCleanKickoffBrief(cwd, extraLine = '') {
  const lines = [
    '# 开题调研与 Swarm 作战简报（PORTFOLIO）',
    '',
    '## 1. 近两年核心论文与官方开源 SOTA 摸底',
    '- 已核验官方开源基线 `sota-open`（ICML 2025，含完整训练与评测脚本）与基础锚点 `m0-anchor`。',
    '',
    '## 2. 候选课题与首轮试探思路',
    '- **T1（主推）**：针对长尾子群特征坍塌，首轮试探无额外参数的归一化校准切口。',
    '- **T2（备选）**：共享同一评测底座，从开发集错例聚类切入重加权采样。',
    '',
    '## 3. 团队分工排期',
    '- 框架组先锁死测试集样本数与开源基线；实验组按空闲算力并行探索并在轮末净室清理。',
    '',
    '## 4. 风险预案与活路线声明',
    '- **活路线声明**：本简报仅锁定大目标与裁判指标，具体方法仅为初始猜想，后续一律以实测数据为准随时推翻或提前切题！',
  ];
  if (extraLine) lines.push(extraLine);
  const p = path.join(cwd, 'work', 'PORTFOLIO.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, lines.join('\n') + '\n', 'utf8');
  return p;
}

function writeValidNoveltyDoc(cwd, relPath = 'work/literature/novelty-T1.md') {
  const abs = path.join(cwd, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(
    abs,
    [
      '# T1 新颖性与相关工作五通道核验',
      '- 输入统计量（input statistic）：长尾切片梯度范数比值',
      '- 底层原语（primitive）：无参数分段方差重标定算子',
      '- 具体作用位点（intervention site）：编码器输出层归一化前挂载点',
      '- 退化边界（degeneration boundary）：样本分布完全均匀时自动退化为恒等映射',
      '- 通道 1 领域术语检索与通道 2 数学原语检索：对比 ICML 2024 与 arXiv:2405.12345',
      '- 正向施引图谱过滤（citing papers graph）：已检索目标基线后续全部被引文献，确认无同位点同原语重叠。',
    ].join('\n') + '\n',
    'utf8'
  );
  return relPath;
}

test('T94. Phase 0 kickoff hard gate (--require-kickoff / --kickoff-gate / --auto-approve-kickoff) blocks heavy compute & code/experiment writes while keeping Phase 0 scouting unblocked', () => {
  const tmp = makeTmpDir('eureka-t94-');
  const tmpAuto = makeTmpDir('eureka-t94-auto-');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = path.join(tmp, 'plugin-state');
  try {
    // 1. CLI `project-init --require-kickoff` sets kickoffRequired=true, kickoffApproved=false, livingHypothesisOnly=true, tacticsLocked=false
    const initRes = runCli(LEDGER_CLI, [
      'project-init',
      '--cwd',
      tmp,
      '--mode',
      'greenfield',
      '--topics',
      'T1,T2',
      '--require-kickoff',
      '--json',
    ]);
    assert.equal(initRes.status, 0, initRes.stderr);
    const initJson = JSON.parse(initRes.stdout);
    assert.equal(initJson.project.kickoffRequired, true);
    assert.equal(initJson.project.kickoffApproved, false);
    assert.equal(initJson.project.livingHypothesisOnly, true);
    assert.equal(initJson.project.tacticsLocked, false);

    // 2. `kickoff status` reports AWAITING_USER_APPROVAL
    const stCli = runCli(LEDGER_CLI, ['kickoff', 'status', '--cwd', tmp, '--json']);
    assert.equal(stCli.status, 0, stCli.stderr);
    const stJson = JSON.parse(stCli.stdout);
    assert.equal(stJson.kickoffRequired, true);
    assert.equal(stJson.kickoffApproved, false);
    assert.equal(stJson.livingHypothesisOnly, true);
    assert.equal(stJson.status, 'AWAITING_USER_APPROVAL');
    assert.equal(stJson.briefPath, 'work/PORTFOLIO.md');

    // 3. `--kickoff-gate require --auto-approve-kickoff` & programmatic default stay APPROVED
    const autoCli = runCli(LEDGER_CLI, [
      'project-init',
      '--cwd',
      tmpAuto,
      '--kickoff-gate',
      'require',
      '--auto-approve-kickoff',
      '--json',
    ]);
    assert.equal(autoCli.status, 0, autoCli.stderr);
    assert.equal(JSON.parse(autoCli.stdout).project.kickoffApproved, true);
    assert.equal(kickoffStatus({ cwd: tmpAuto }).status, 'APPROVED');

    // 4. All heavy / Phase 1-2 CLI operations hard-fail with exit=2 KICKOFF_APPROVAL_REQUIRED while unapproved
    for (const [script, args] of [
      [LEDGER_CLI, ['evolution', 'propose', '--cwd', tmp, '--topic', 'T1', '--round', '1', '--branch', 'b1', '--site', 's1', '--hypothesis', 'h1', '--json']],
      [LEDGER_CLI, ['evolution', 'freeze-matrix', '--cwd', tmp, '--topic', 'T1', '--round', '1', '--mode', 'evidence', '--json']],
      [
        LEDGER_CLI,
        [
          'memory',
          'lock-baselines',
          '--cwd',
          tmp,
          '--topic',
          'T1',
          '--baselines',
          JSON.stringify([{ slug: 'sota', repoUrl: 'https://github.com/org/sota', commit: 'abcdef1', primaryMetric: 0.8 }]),
          '--json',
        ],
      ],
      [LEDGER_CLI, ['memory', 'record-round', '--cwd', tmp, '--topic', 'T1', '--round', '1', '--site', 's1', '--beat-sota', 'false', '--metrics', '{"acc":0.7}', '--json']],
      [STEWARD_CLI, ['allocate', '--cwd', tmp, '--topic', 'T1', '--round', '1', '--json']],
      [STEWARD_CLI, ['run-managed', '--cwd', tmp, '--topic', 'T1', '--round', '1', '--json', '--', process.execPath, '-e', 'process.exit(0)']],
    ]) {
      const blocked = runCli(script, args, MOCK_GPU_ENV);
      assert.equal(blocked.status, 2, `Expected exit=2 for ${args.join(' ')}, got ${blocked.status}: ${blocked.stdout}`);
      const parsed = JSON.parse(blocked.stdout);
      assert.equal(parsed.code, 'KICKOFF_APPROVAL_REQUIRED');
    }

    // 5. `pre-tool-write.mjs` blocks writes to methods/**, experiments/**, baselines/**, framework/**, deliverables/** AND blocks worker self-approval of project.json
    const specTx = writeWorkerTranscript(tmp, 'spec94.jsonl', 'res-specialist');
    const leadTx = writeWorkerTranscript(tmp, 'lead94.jsonl', 'res-lead');
    const libTx = writeWorkerTranscript(tmp, 'lib94.jsonl', 'res-librarian');
    const methTx = writeWorkerTranscript(tmp, 'meth94.jsonl', 'res-methodologist');

    for (const blockedRel of [
      'work/topics/T1/methods/r01/b1/solver.py',
      'work/experiments/T1/r01/raw/metrics.json',
      'work/baselines/sota/run.py',
      'work/framework/evaluator/eval.py',
      'work/deliverables/paper-kit/MANIFEST.md',
    ]) {
      const hookOut = runHook(PRE_TOOL_HOOK, {
        conversationId: 't94-spec',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, blockedRel) } },
      });
      assert.equal(hookOut.decision, 'deny', `Expected deny for ${blockedRel}`);
      assert.match(hookOut.reason, /KICKOFF_APPROVAL_REQUIRED/);
    }

    // Worker `@res-lead` cannot directly edit project.json to flip kickoffApproved=true
    const selfApproveAttempt = checkSwarmOwnership({
      conversationId: 't94-lead',
      transcriptPath: leadTx,
      filePath: path.join(tmp, `.${SLUG}`, 'project.json'),
      cwd: tmp,
    });
    assert.equal(selfApproveAttempt.allowed, false);
    assert.equal(selfApproveAttempt.code, 'KICKOFF_APPROVAL_REQUIRED');

    // 6. Phase 0 light cavalry actions & scouting paths remain 100% open!
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't94-lead',
        transcriptPath: leadTx,
        filePath: path.join(tmp, 'work', 'PORTFOLIO.md'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't94-lead',
        transcriptPath: leadTx,
        filePath: path.join(tmp, 'work', 'topics', 'T1', 'TOPIC.md'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't94-lib',
        transcriptPath: libTx,
        filePath: path.join(tmp, 'work', 'literature', 'survey.md'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't94-meth',
        transcriptPath: methTx,
        filePath: path.join(tmp, 'work', 'plan', 'method-protocol.md'),
        cwd: tmp,
      }).allowed,
      true
    );

    const addRes = memoryAddTopic({ cwd: tmp, topic: 'T3', title: 'Backup Candidate T3' });
    assert.equal(addRes.ok, true);
    const novRel = writeValidNoveltyDoc(tmp);
    const novRes = checkNoveltyAudit({ cwd: tmp, topic: 'T1', stage: 'init', file: novRel, status: 'CLEAR' });
    assert.equal(novRes.ok, true);
    assert.equal(initHumanDocs({ cwd: tmp, topic: 'T1' }).ok, true);
    assert.equal(checkHumanDocs({ cwd: tmp, topic: 'T1' }).ok, true);
    assert.equal(probeHardware({ cwd: tmp, mockHardware: JSON.parse(MOCK_GPU_ENV.EUREKA_MOCK_HARDWARE_JSON) }).ok, true);
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(tmpAuto, { recursive: true, force: true });
  }
});

test('T95. kickoff approve validates work/PORTFOLIO.md (non-empty, no symlink, <=80 lines, <=8-line code block, zero jargon) and logs approval to ledger.jsonl', () => {
  const tmp = makeTmpDir('eureka-t95-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1', requireKickoff: true });

    // 1. Missing work/PORTFOLIO.md -> exit=2 INVALID_KICKOFF_BRIEF
    const missCli = runCli(LEDGER_CLI, ['kickoff', 'approve', '--cwd', tmp, '--json']);
    assert.equal(missCli.status, 2);
    assert.equal(JSON.parse(missCli.stdout).code, 'INVALID_KICKOFF_BRIEF');

    // 2. Empty / whitespace-only work/PORTFOLIO.md -> INVALID_KICKOFF_BRIEF
    const portAbs = path.join(tmp, 'work', 'PORTFOLIO.md');
    fs.writeFileSync(portAbs, '   \n\n', 'utf8');
    assert.throws(() => kickoffApprove({ cwd: tmp }), (err) => err.code === 'INVALID_KICKOFF_BRIEF');

    // 3. >80 lines -> INVALID_KICKOFF_BRIEF
    fs.writeFileSync(portAbs, Array.from({ length: 81 }, (_, i) => `- Line ${i + 1}`).join('\n') + '\n', 'utf8');
    assert.throws(() => kickoffApprove({ cwd: tmp }), (err) => err.code === 'INVALID_KICKOFF_BRIEF');

    // 4. >8-line fenced code block -> INVALID_KICKOFF_BRIEF
    fs.writeFileSync(
      portAbs,
      ['# Brief', '```python', 'a=1', 'b=2', 'c=3', 'd=4', 'e=5', 'f=6', 'g=7', 'h=8', 'i=9', '```'].join('\n') + '\n',
      'utf8'
    );
    assert.throws(() => kickoffApprove({ cwd: tmp }), (err) => err.code === 'INVALID_KICKOFF_BRIEF');

    // 5. Internal machine jargon in PORTFOLIO.md -> INVALID_KICKOFF_BRIEF
    for (const bannedWord of ['kickoffApproved', 'challengeId', 'auditVerdict', 'sanityChecked', 'earlyStopAuthorized']) {
      writeCleanKickoffBrief(tmp, `- Jargon leak: ${bannedWord}`);
      assert.throws(
        () => kickoffApprove({ cwd: tmp }),
        (err) => err.code === 'INVALID_KICKOFF_BRIEF',
        `Expected ${bannedWord} to be rejected in PORTFOLIO.md`
      );
    }

    // 6. Symlink PORTFOLIO.md -> INVALID_KICKOFF_BRIEF
    fs.unlinkSync(portAbs);
    const realTarget = path.join(tmp, 'work', 'plan', 'real-brief.md');
    fs.writeFileSync(realTarget, '# Clean Title\n- Valid text.\n', 'utf8');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(realTarget, portAbs);
      symlinkCreated = true;
    } catch {
      symlinkCreated = false;
    }
    if (symlinkCreated) {
      assert.throws(() => kickoffApprove({ cwd: tmp }), (err) => err.code === 'INVALID_KICKOFF_BRIEF');
      fs.unlinkSync(portAbs);
    }

    // 7. Clean <=80-line brief passes `kickoff approve`, updates project.json, appends ledger.jsonl, and unlocks Phase 1-2!
    writeCleanKickoffBrief(tmp);
    const appCli = runCli(LEDGER_CLI, [
      'kickoff',
      'approve',
      '--cwd',
      tmp,
      '--note',
      'User approved T1 with focus on tail subgroups',
      '--json',
    ]);
    assert.equal(appCli.status, 0, appCli.stderr);
    const appJson = JSON.parse(appCli.stdout);
    assert.equal(appJson.ok, true);
    assert.equal(appJson.kickoffApproved, true);
    assert.equal(appJson.tacticsLocked, false);
    assert.equal(appJson.kickoffNote, 'User approved T1 with focus on tail subgroups');

    const ledgerEntries = readLedgerEntries({ cwd: tmp });
    assert.equal(ledgerEntries.length, 1);
    assert.equal(ledgerEntries[0].event, 'KICKOFF_APPROVED');
    assert.equal(summarizeLedger({ cwd: tmp }).shouldConclude, false);

    // Heavy operations now succeed
    const propRes = evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b1',
      site: 'encoder_norm',
      hypothesis: 'Test tail recalibration.',
    });
    assert.equal(propRes.ok, true);
    const allocRes = allocateResources({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      mockHardware: JSON.parse(MOCK_GPU_ENV.EUREKA_MOCK_HARDWARE_JSON),
    });
    assert.equal(allocRes.ok, true);
    assert.equal(allocRes.decision, 'SINGLE_GPU_PINNED');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T96. Stop Gate (@res-lead LEAD_STATUS: KICKOFF_READY) & doc check enforce non-empty clean work/PORTFOLIO.md and v1.4 jargon banlist', () => {
  const tmp = makeTmpDir('eureka-t96-');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = path.join(tmp, 'plugin-state');
  try {
    // Verify all 5 v1.4 terms are registered in BANNED_DOC_JARGON_PATTERNS
    const labels = new Set(BANNED_DOC_JARGON_PATTERNS.map((p) => p.label));
    for (const term of ['kickoffApproved', 'challengeId', 'auditVerdict', 'sanityChecked', 'earlyStopAuthorized']) {
      assert.equal(labels.has(term), true, `Missing ${term} in BANNED_DOC_JARGON_PATTERNS`);
    }

    const leadSkillPath = path.join(PLUGIN_DIR, 'skills', `${SLUG}-lead`, 'SKILL.md');
    const makeLeadTx = (convName) =>
      writeWorkerTranscript(tmp, `${convName}.jsonl`, 'res-lead', [
        {
          type: 'MODEL_TOOL_CALL',
          tool_calls: [{ name: 'read_file', args: { Path: leadSkillPath } }],
        },
        {
          type: 'PLANNER_RESPONSE',
          content: 'Phase 0 scouting complete.\nLEAD_STATUS: KICKOFF_READY',
        },
      ]);

    // 1. Missing work/PORTFOLIO.md -> Stop Gate blocks
    const blockMissing = evaluateStopContract({
      conversationId: 'conv-k1',
      transcriptPath: makeLeadTx('k1'),
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    });
    assert.equal(blockMissing.decision, 'continue');
    assert.match(blockMissing.reason, /PORTFOLIO\.md/);

    // 2. work/PORTFOLIO.md with banned v1.4 jargon (even without project.json!) -> Stop Gate blocks
    writeCleanKickoffBrief(tmp, '- Internal leak: earlyStopAuthorized = false');
    const blockJargon = evaluateStopContract({
      conversationId: 'conv-k2',
      transcriptPath: makeLeadTx('k2'),
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    });
    assert.equal(blockJargon.decision, 'continue');
    assert.match(blockJargon.reason, /MACHINE_JARGON_FORBIDDEN/);

    // 3. Clean work/PORTFOLIO.md -> Stop Gate passes (`{}`)
    writeCleanKickoffBrief(tmp);
    const passOut = evaluateStopContract({
      conversationId: 'conv-k3',
      transcriptPath: makeLeadTx('k3'),
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    });
    assert.deepEqual(passOut, {});
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T97. evolution challenge enforces real on-disk work/ evidenceRefs, explicit --sanity-checked true, role/kind validation, and openChallenges[] in memory query brief', () => {
  const tmp = makeTmpDir('eureka-t97-');
  const outsideDir = makeTmpDir('eureka-t97-out-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1' });
    const outsideFile = path.join(outsideDir, 'secret.txt');
    fs.writeFileSync(outsideFile, 'outside data\n', 'utf8');

    const evRel = 'work/experiments/T1/r01/raw/oracle_probe.json';
    const evAbs = path.join(tmp, evRel);
    fs.mkdirSync(path.dirname(evAbs), { recursive: true });
    fs.writeFileSync(evAbs, JSON.stringify({ oracleCeiling: 0.73, sota: 0.728 }) + '\n', 'utf8');

    // 1. --sanity-checked false or omitted -> SANITY_CHECK_REQUIRED
    const noSanityCli = runCli(LEDGER_CLI, [
      'evolution',
      'challenge',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--role',
      'res-specialist',
      '--kind',
      'CEILING_LOCKED',
      '--claim',
      'Label noise caps ceiling',
      '--evidence-refs',
      evRel,
      '--sanity-checked',
      'false',
      '--proposed-action',
      'Switch to clean subset',
      '--json',
    ]);
    assert.equal(noSanityCli.status, 2);
    assert.equal(JSON.parse(noSanityCli.stdout).code, 'SANITY_CHECK_REQUIRED');

    // 2. Missing or 0-byte evidence file -> MISSING_CHALLENGE_EVIDENCE
    const emptyRel = 'work/experiments/T1/r01/raw/empty.log';
    fs.writeFileSync(path.join(tmp, emptyRel), '', 'utf8');
    assert.throws(
      () =>
        evolutionChallenge({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          role: 'res-specialist',
          kind: 'BOTTLENECK_MISMATCH',
          claim: 'Claim without real evidence',
          evidenceRefs: [emptyRel],
          sanityChecked: true,
          proposedAction: 'Pivot site',
        }),
      (err) => err.code === 'MISSING_CHALLENGE_EVIDENCE'
    );
    assert.throws(
      () =>
        evolutionChallenge({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          role: 'res-specialist',
          kind: 'BOTTLENECK_MISMATCH',
          claim: 'Ghost file',
          evidenceRefs: ['work/experiments/T1/r01/raw/missing.json'],
          sanityChecked: true,
          proposedAction: 'Pivot site',
        }),
      (err) => err.code === 'MISSING_CHALLENGE_EVIDENCE'
    );

    // 3. Outside workspace or outside `work/` -> OUTSIDE_WORKSPACE_PATH
    for (const badPath of [outsideFile, '../outside.txt', `.${SLUG}/project.json`, 'PROJECT_STRUCTURE.md']) {
      assert.throws(
        () =>
          evolutionChallenge({
            cwd: tmp,
            topic: 'T1',
            round: 1,
            role: 'fw-integrator',
            kind: 'EVAL_FLAW',
            claim: 'Path escape test',
            evidenceRefs: [badPath],
            sanityChecked: true,
            proposedAction: 'Fix harness',
          }),
        (err) => err.code === 'OUTSIDE_WORKSPACE_PATH',
        `Expected OUTSIDE_WORKSPACE_PATH for ${badPath}`
      );
    }

    // 4. Valid challenges allocate CH-001, CH-002 and expose openChallenges[] in `memory query brief`
    const ch1Cli = runCli(LEDGER_CLI, [
      'evolution',
      'challenge',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--role',
      'res-specialist-2',
      '--kind',
      'BOTTLENECK_MISMATCH',
      '--claim',
      'Loss reweighting does not fix feature rank collapse measured in SVD spectrum.',
      '--evidence-refs',
      evRel,
      '--sanity-checked',
      'true',
      '--proposed-action',
      'Pivot from loss weighting to feature covariance regularization.',
      '--json',
    ]);
    assert.equal(ch1Cli.status, 0, ch1Cli.stderr);
    const ch1 = JSON.parse(ch1Cli.stdout);
    assert.equal(ch1.challengeId, 'CH-001');
    assert.equal(ch1.status, 'OPEN');

    const ch2 = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 0,
      role: 'fw-integrator',
      kind: 'SERENDIPITY',
      claim: 'Zero-cost cache prefetching cut tail latency by 28% during R0 smoke.',
      evidenceRefs: [evRel],
      sanityChecked: true,
      proposedAction: 'Promote prefetch scheduling to primary branch.',
    });
    assert.equal(ch2.challengeId, 'CH-002');
    assert.equal(ch2.roundId, 'R0');

    const brief = memoryQuery({ cwd: tmp, mode: 'brief', topic: 'T1' });
    assert.equal(brief.openChallenges.length, 2);
    assert.equal(brief.openChallenges[0].challengeId, 'CH-001');
    assert.equal(brief.openChallenges[1].challengeId, 'CH-002');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('T98. evolution audit-challenge (REJECT_SLOPPY_TRY & APPROVE_TACTICAL_PIVOT) rejects sloppy single-try excuses and enforces Q1+Q3 before tactical pivot', () => {
  const tmp = makeTmpDir('eureka-t98-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1' });
    const evRel = 'work/experiments/T1/r01/raw/diag.json';
    fs.mkdirSync(path.dirname(path.join(tmp, evRel)), { recursive: true });
    fs.writeFileSync(path.join(tmp, evRel), '{"gradNorm":0.0,"lr":10.0}\n', 'utf8');

    const ch1 = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      role: 'res-specialist',
      kind: 'BOTTLENECK_MISMATCH',
      claim: 'Contrastive branch diverged immediately; direction seems dead.',
      evidenceRefs: [evRel],
      sanityChecked: true,
      proposedAction: 'Abandon contrastive regularizer.',
    });
    const ch2 = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      role: 'res-evolver',
      kind: 'BOTTLENECK_MISMATCH',
      claim: 'Clean control confirms error is in stale feature cache rather than margin loss.',
      evidenceRefs: [evRel],
      sanityChecked: true,
      proposedAction: 'Switch intervention site from margin loss to online feature refresh.',
    });

    // 1. Unknown challenge ID & too-short rationale rejected
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: 'CH-999',
          verdict: 'REJECT_SLOPPY_TRY',
          rationale: 'Valid length rationale text',
        }),
      (err) => err.code === 'UNKNOWN_OR_CLOSED_CHALLENGE'
    );
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: ch1.challengeId,
          verdict: 'REJECT_SLOPPY_TRY',
          rationale: 'too short',
        }),
      (err) => err.code === 'INVALID_AUDIT_RATIONALE'
    );

    // 2. REJECT_SLOPPY_TRY allows q1ImplClean=false, closes CH-001 as REJECTED, requires clean retest
    const rejRes = runCli(LEDGER_CLI, [
      'evolution',
      'audit-challenge',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--challenge-id',
      'CH-001',
      '--verdict',
      'REJECT_SLOPPY_TRY',
      '--q1-impl-clean',
      'false',
      '--q2-fairness-checked',
      'true',
      '--q3-sunk-cost-checked',
      'true',
      '--rationale',
      'Learning rate was 1000x too high (lr=10.0) and normalization was omitted; rerun single-variable control.',
      '--json',
    ]);
    assert.equal(rejRes.status, 0, rejRes.stderr);
    const rejJson = JSON.parse(rejRes.stdout);
    assert.equal(rejJson.status, 'REJECTED');
    assert.equal(rejJson.audit.retestRequired, true);

    // Re-auditing closed CH-001 fails with UNKNOWN_OR_CLOSED_CHALLENGE
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: 'CH-001',
          verdict: 'REJECT_SLOPPY_TRY',
          rationale: 'Duplicate audit attempt on closed challenge.',
        }),
      (err) => err.code === 'UNKNOWN_OR_CLOSED_CHALLENGE'
    );

    // 3. APPROVE_TACTICAL_PIVOT without q1ImplClean=true && q3SunkCostChecked=true -> UNVERIFIED_CHALLENGE_ACCEPTANCE
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: ch2.challengeId,
          verdict: 'APPROVE_TACTICAL_PIVOT',
          q1ImplClean: false,
          q3SunkCostChecked: true,
          rationale: 'Blindly accepting pivot without verifying clean implementation.',
        }),
      (err) => err.code === 'UNVERIFIED_CHALLENGE_ACCEPTANCE'
    );
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: ch2.challengeId,
          verdict: 'APPROVE_TACTICAL_PIVOT',
          q1ImplClean: true,
          q3SunkCostChecked: false,
          rationale: 'Missing sunk-cost reflection check before tactical pivot.',
        }),
      (err) => err.code === 'UNVERIFIED_CHALLENGE_ACCEPTANCE'
    );

    // 4. Verified APPROVE_TACTICAL_PIVOT updates activeTacticalPivot & increments livingHypothesisRevision
    const pivRes = evolutionAuditChallenge({
      cwd: tmp,
      topic: 'T1',
      challengeId: ch2.challengeId,
      verdict: 'APPROVE_TACTICAL_PIVOT',
      q1ImplClean: true,
      q2FairnessChecked: true,
      q3SunkCostChecked: true,
      rationale: 'Toy check and SVD probe confirm stale feature cache is the true bottleneck; pivot internal tactics.',
    });
    assert.equal(pivRes.ok, true);
    assert.equal(pivRes.livingHypothesisRevision, 1);
    assert.equal(pivRes.activeTacticalPivot.challengeId, 'CH-002');

    const briefAfter = memoryQuery({ cwd: tmp, mode: 'brief', topic: 'T1' });
    assert.equal(briefAfter.openChallenges.length, 0);
    assert.equal(briefAfter.livingHypothesisRevision, 1);
    assert.equal(briefAfter.activeTacticalPivot.challengeId, 'CH-002');

    // 5. CLI shorthand aliases (--evidence, --action, --id, --q1, --q2, --q3, memory query challenges) work seamlessly
    const ch3Cli = runCli(LEDGER_CLI, [
      'evolution',
      'challenge',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '3',
      '--role',
      'res-reviewer',
      '--kind',
      'EVAL_FLAW',
      '--claim',
      'Metric wrapper rounded tail latency to integer seconds.',
      '--evidence',
      evRel,
      '--sanity-checked',
      '--action',
      'Switch to microsecond timer in correction round.',
      '--json',
    ]);
    assert.equal(ch3Cli.status, 0, ch3Cli.stderr);
    const ch3 = JSON.parse(ch3Cli.stdout);
    assert.equal(ch3.challengeId, 'CH-003');
    const aud3Cli = runCli(LEDGER_CLI, [
      'evolution',
      'audit-challenge',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--id',
      'CH-003',
      '--verdict',
      'APPROVE_TACTICAL_PIVOT',
      '--q1',
      '--q2',
      'true',
      '--q3',
      '--rationale',
      'Confirmed integer truncation in metric wrapper; authorize correction pivot.',
      '--json',
    ]);
    assert.equal(aud3Cli.status, 0, aud3Cli.stderr);
    assert.equal(JSON.parse(aud3Cli.stdout).livingHypothesisRevision, 2);
    const qCh = memoryQuery({ cwd: tmp, mode: 'challenges', topic: 'T1' });
    assert.equal(qCh.totalCount, 3);
    assert.equal(qCh.openCount, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T99. evolution audit-challenge (EARLY_STOP_SWITCH_TOPIC) & memory conclude-topic (--early-reason VERIFIED_DEAD_END) require @res-reviewer confirmation and cut losses <10 rounds to T2', () => {
  const tmp = makeTmpDir('eureka-t99-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topics: 'T1,T2', roundsPerTopic: 10 });
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [
        { slug: 'sota-open', name: 'Open SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '1234567', metrics: { acc: 0.85 } },
      ],
    });

    // Complete only 2 rounds (<10)
    for (const r of [1, 2]) {
      const rId = `r0${r}`;
      const rawDir = path.join(tmp, 'work', 'experiments', 'T1', rId, 'raw');
      fs.mkdirSync(rawDir, { recursive: true });
      fs.writeFileSync(path.join(rawDir, 'metrics.json'), JSON.stringify({ acc: 0.848 }) + '\n', 'utf8');
      memoryRecordRound({
        cwd: tmp,
        topic: 'T1',
        round: r,
        parent: r === 1 ? 'R0' : 'r01',
        site: `site_${r}`,
        modality: 'code-patch',
        beatSota: false,
        metrics: { acc: 0.848 },
        summary: `Round ${r} hit mathematical upper bound 0.85.`,
      });
    }

    // 1. Direct `conclude-topic --early-reason VERIFIED_DEAD_END` without audit-challenge is hard-blocked!
    const unauthCli = runCli(LEDGER_CLI, [
      'memory',
      'conclude-topic',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--early-reason',
      'VERIFIED_DEAD_END',
      '--json',
    ]);
    assert.equal(unauthCli.status, 2);
    assert.equal(JSON.parse(unauthCli.stdout).code, 'UNAUDITED_EARLY_STOP');

    // 2. Specialist files empirical CEILING_LOCKED challenge
    const ch = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      role: 'res-specialist',
      kind: 'CEILING_LOCKED',
      claim: 'Exact mutual-information bound proves T1 representation cannot exceed 0.850 on this split.',
      evidenceRefs: ['work/experiments/T1/r02/raw/metrics.json'],
      sanityChecked: true,
      proposedAction: 'Stop T1 early at Round 2 and switch to orthogonal candidate topic T2.',
    });

    // 3. EARLY_STOP_SWITCH_TOPIC without --reviewer-ref or pointing outside work/reviews/ -> REVIEWER_CONFIRMATION_REQUIRED
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: ch.challengeId,
          verdict: 'EARLY_STOP_SWITCH_TOPIC',
          q1ImplClean: true,
          q2FairnessChecked: true,
          q3SunkCostChecked: true,
          rationale: 'Attempt early stop without independent reviewer report.',
        }),
      (err) => err.code === 'REVIEWER_CONFIRMATION_REQUIRED'
    );
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: ch.challengeId,
          verdict: 'EARLY_STOP_SWITCH_TOPIC',
          q1ImplClean: true,
          q2FairnessChecked: true,
          q3SunkCostChecked: true,
          reviewerRef: 'work/topics/T1/TOPIC.md',
          rationale: 'Attempt early stop citing non-review document.',
        }),
      (err) => err.code === 'REVIEWER_CONFIRMATION_REQUIRED'
    );

    // 4. Independent @res-reviewer writes verification report under work/reviews/ -> audit-challenge authorizes early stop
    const revRel = 'work/reviews/T1-r02-ceiling-audit.md';
    fs.mkdirSync(path.join(tmp, 'work', 'reviews'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, revRel),
      '# Independent Dead-End Verification\nVerified clean implementation, matched E1 budget, and tight 0.850 MI ceiling.\nVERDICT: PASS\n',
      'utf8'
    );

    const auditRes = evolutionAuditChallenge({
      cwd: tmp,
      topic: 'T1',
      challengeId: ch.challengeId,
      verdict: 'EARLY_STOP_SWITCH_TOPIC',
      q1ImplClean: true,
      q2FairnessChecked: true,
      q3SunkCostChecked: true,
      reviewerRef: revRel,
      rationale: 'Independent reviewer confirmed mathematical ceiling at Round 2; authorize early stop to save 8 rounds of compute.',
    });
    assert.equal(auditRes.ok, true);
    assert.equal(auditRes.earlyStopAuthorized, true);

    // 5. `memory conclude-topic --early-reason VERIFIED_DEAD_END` succeeds at 2/10 rounds -> PIVOTED_EARLY_VERIFIED, seals T1, activates T2!
    const concCli = runCli(LEDGER_CLI, [
      'memory',
      'conclude-topic',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--early-reason',
      'VERIFIED_DEAD_END',
      '--json',
    ]);
    assert.equal(concCli.status, 0, concCli.stderr);
    const conc = JSON.parse(concCli.stdout);
    assert.equal(conc.verdict, 'PIVOTED_EARLY_VERIFIED');
    assert.equal(conc.completedRounds, 2);
    assert.equal(conc.nextActiveTopic, 'T2');
    assert.ok(conc.sealedPaths.includes('work/topics/T1'));

    // T1 is now permanently sealed against further proposals, challenges, or rounds
    assert.throws(
      () =>
        evolutionChallenge({
          cwd: tmp,
          topic: 'T1',
          round: 2,
          role: 'res-specialist',
          kind: 'EVAL_FLAW',
          claim: 'Post-conclusion challenge',
          evidenceRefs: ['work/experiments/T1/r02/raw/metrics.json'],
          sanityChecked: true,
          proposedAction: 'None',
        }),
      (err) => err.code === 'TOPIC_ALREADY_CONCLUDED'
    );
    // T2 inherited shared harness & locked baselines from T1
    const t2Brief = memoryQuery({ cwd: tmp, mode: 'brief', topic: 'T2' });
    assert.equal(t2Brief.status, 'ACTIVE');
    assert.equal(t2Brief.baselineLocked, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T100. evolution audit-challenge (ESCALATE_STRATEGIC_REFRAME --reopen-kickoff true) re-locks heavy compute until user re-approves updated PORTFOLIO.md', () => {
  const tmp = makeTmpDir('eureka-t100-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1', requireKickoff: true });
    writeCleanKickoffBrief(tmp);
    kickoffApprove({ cwd: tmp, note: 'Initial kickoff approval' });
    assert.equal(kickoffStatus({ cwd: tmp }).status, 'APPROVED');

    const evRel = 'work/data/corruption_audit.txt';
    fs.writeFileSync(path.join(tmp, evRel), '42% of benchmark test labels are leaked duplicates of train rows.\n', 'utf8');

    const ch = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 0,
      role: 'fw-integrator',
      kind: 'EVAL_FLAW',
      claim: 'Target benchmark has 42% train-test duplicate label leakage, invalidating the problem premise.',
      evidenceRefs: [evRel],
      sanityChecked: true,
      proposedAction: 'Escalate to user with 2 clean benchmark alternatives.',
    });

    // Requires q1ImplClean=true before escalating to user
    assert.throws(
      () =>
        evolutionAuditChallenge({
          cwd: tmp,
          topic: 'T1',
          challengeId: ch.challengeId,
          verdict: 'ESCALATE_STRATEGIC_REFRAME',
          q1ImplClean: false,
          rationale: 'Unverified escalation check.',
        }),
      (err) => err.code === 'UNVERIFIED_CHALLENGE_ACCEPTANCE'
    );

    const esc = evolutionAuditChallenge({
      cwd: tmp,
      topic: 'T1',
      challengeId: ch.challengeId,
      verdict: 'ESCALATE_STRATEGIC_REFRAME',
      q1ImplClean: true,
      q2FairnessChecked: true,
      q3SunkCostChecked: true,
      reopenKickoff: true,
      rationale: 'Verified hash collisions across train/test splits; pause heavy compute and ask user to pick clean benchmark.',
    });
    assert.equal(esc.strategicReframePending, true);
    assert.equal(esc.reopenKickoff, true);

    const kStatus = kickoffStatus({ cwd: tmp });
    assert.equal(kStatus.status, 'AWAITING_USER_APPROVAL');
    assert.equal(kStatus.kickoffApproved, false);
    assert.equal(kStatus.strategicReframePending, true);

    // Heavy compute is immediately re-locked!
    assert.throws(
      () =>
        allocateResources({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          mockHardware: JSON.parse(MOCK_GPU_ENV.EUREKA_MOCK_HARDWARE_JSON),
        }),
      (err) => err.code === 'KICKOFF_APPROVAL_REQUIRED'
    );

    // User reviews updated brief and re-approves -> unlocks again and records 2nd ledger approval entry
    writeCleanKickoffBrief(tmp, '- 更新确认：切换至去重后的无泄漏基准切分 v2。');
    const reApp = kickoffApprove({ cwd: tmp, note: 'Approved clean benchmark v2' });
    assert.equal(reApp.kickoffApproved, true);
    assert.equal(reApp.strategicReframePending, false);
    assert.equal(reApp.ledgerEntryId, 'kickoff-approve-2');
    assert.equal(kickoffStatus({ cwd: tmp }).status, 'APPROVED');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T101. Objective skepticism on positive claims: memory record-round rejects unfair SOTA gains (UNFAIR_GAIN_REJECTED) across CLI, raw/metrics.json, and branches-summary.json', () => {
  const tmp = makeTmpDir('eureka-t101-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1' });
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [
        { slug: 'sota-open', name: 'Open SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: 'abcdef1', metrics: { acc: 0.80 } },
      ],
    });

    // 1. CLI `--metrics` with `fairnessAuditFailed: true` or `uncontrolledComputeInflation: "true"` -> UNFAIR_GAIN_REJECTED
    const cliUnfair1 = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--site',
      'backbone',
      '--beat-sota',
      'true',
      '--metrics',
      '{"acc":0.88,"fairnessAuditFailed":true}',
      '--json',
    ]);
    assert.equal(cliUnfair1.status, 2);
    assert.equal(JSON.parse(cliUnfair1.stdout).code, 'UNFAIR_GAIN_REJECTED');

    const cliUnfair2 = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--site',
      'backbone',
      '--beat-sota',
      'true',
      '--metrics',
      '{"acc":0.88,"uncontrolledComputeInflation":"true"}',
      '--json',
    ]);
    assert.equal(cliUnfair2.status, 2);
    assert.equal(JSON.parse(cliUnfair2.stdout).code, 'UNFAIR_GAIN_REJECTED');

    // 2. On-disk `raw/metrics.json` cannot be masked by clean CLI `--metrics`!
    const r01Raw = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw');
    fs.mkdirSync(r01Raw, { recursive: true });
    fs.writeFileSync(
      path.join(r01Raw, 'metrics.json'),
      JSON.stringify({ acc: 0.87, uncontrolledComputeInflation: true }) + '\n',
      'utf8'
    );
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          site: 'backbone',
          beatSota: true,
          metrics: { acc: 0.87 },
        }),
      (err) => err.code === 'UNFAIR_GAIN_REJECTED'
    );

    // Recording honestly with `--beat-sota false` logs the round transparently WITHOUT crowning champion!
    const honestRec = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      site: 'backbone',
      beatSota: false,
      metrics: { acc: 0.87, uncontrolledComputeInflation: true },
      summary: '2x parameter inflation rejected by reviewer fairness check.',
    });
    assert.equal(honestRec.champion, null);

    // 3. Multi-branch `prune-round` -> `branches-summary.json` winning branch carrying `fairnessAuditFailed: true` -> UNFAIR_GAIN_REJECTED
    const r02b1Raw = path.join(tmp, 'work', 'experiments', 'T1', 'r02', 'raw', 'b1');
    const r02b2Raw = path.join(tmp, 'work', 'experiments', 'T1', 'r02', 'raw', 'b2');
    const r02b1Met = path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r02', 'b1');
    const r02b2Met = path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r02', 'b2');
    fs.mkdirSync(r02b1Raw, { recursive: true });
    fs.mkdirSync(r02b2Raw, { recursive: true });
    fs.mkdirSync(r02b1Met, { recursive: true });
    fs.mkdirSync(r02b2Met, { recursive: true });
    fs.writeFileSync(path.join(r02b1Met, 'solver.py'), 'x = 1\n', 'utf8');
    fs.writeFileSync(path.join(r02b2Met, 'solver.py'), 'x = 2\n', 'utf8');
    atomicWriteJson(path.join(r02b1Raw, 'metrics.json'), { acc: 0.83 });
    atomicWriteJson(path.join(r02b2Raw, 'metrics.json'), { acc: 0.89, fairnessAuditFailed: 'true' });

    pruneRound({ cwd: tmp, topic: 'T1', round: 2, winner: 'b2' });
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmp,
          topic: 'T1',
          round: 2,
          parent: 'r01',
          winner: 'b2',
          site: 'head',
          beatSota: true,
          metrics: { acc: 0.89 },
        }),
      (err) => err.code === 'UNFAIR_GAIN_REJECTED'
    );

    // 4. Clean compute-matched E1-beating round in R03 crowns champion cleanly
    const r03Raw = path.join(tmp, 'work', 'experiments', 'T1', 'r03', 'raw');
    fs.mkdirSync(r03Raw, { recursive: true });
    atomicWriteJson(path.join(r03Raw, 'metrics.json'), { acc: 0.84, fairnessAuditFailed: false });
    const cleanWin = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 3,
      parent: 'r01',
      site: 'norm_gate',
      beatSota: true,
      metrics: { acc: 0.84, fairnessAuditFailed: false },
      summary: 'Matched-compute E1 gain +4.0% verified across worst subgroup.',
    });
    assert.equal(cleanWin.champion?.roundId, 'r03');
    assert.equal(cleanWin.champion?.primaryMetric, 0.84);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T102. [Security · CSO Red-Team] Fail-closed project.json v1.4 boolean validation, anti-tamper UNAUDITED_EARLY_STOP check, and challenges.jsonl kernel protection', () => {
  const tmp = makeTmpDir('eureka-t102-');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = path.join(tmp, 'plugin-state');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1', requireKickoff: true });
    const projFile = path.join(tmp, `.${SLUG}`, 'project.json');
    const baseProj = JSON.parse(fs.readFileSync(projFile, 'utf8'));
    const specTx = writeWorkerTranscript(tmp, 'spec102.jsonl', 'res-specialist');

    // 1. Corrupting any v1.4 boolean field in project.json fails closed (T52 parity)
    for (const field of ['kickoffRequired', 'kickoffApproved', 'livingHypothesisOnly', 'tacticsLocked', 'strategicReframePending']) {
      atomicWriteJson(projFile, { ...baseProj, [field]: 'true' });
      const ownDec = checkSwarmOwnership({
        conversationId: 't102-spec',
        transcriptPath: specTx,
        filePath: path.join(tmp, 'work', 'literature', 'note.md'),
        cwd: tmp,
      });
      assert.equal(ownDec.allowed, false, `Expected corrupt "${field}" to fail closed`);
      assert.match(ownDec.reason, /must be a boolean \(fail closed\)/);
      assert.equal(checkWorkspaceLayout({ cwd: tmp }).ok, false);
      assert.throws(() => kickoffStatus({ cwd: tmp }), (err) => err.code === 'CORRUPT_PROJECT_MANIFEST');
    }
    atomicWriteJson(projFile, { ...baseProj, kickoffRequired: false, kickoffApproved: true });

    // 2. Forging `earlyStopAuthorized: true` in blackboard.json without a real audited challenge & on-disk work/reviews/ report is blocked!
    const bbPath = path.join(tmp, `.${SLUG}`, 'memory', 'topics', 'T1', 'blackboard.json');
    const bb = JSON.parse(fs.readFileSync(bbPath, 'utf8'));
    atomicWriteJson(bbPath, { ...bb, earlyStopAuthorized: true });
    assert.throws(
      () => memoryConcludeTopic({ cwd: tmp, topic: 'T1', earlyReason: 'VERIFIED_DEAD_END' }),
      (err) => err.code === 'UNAUDITED_EARLY_STOP'
    );

    // Even after a valid audit, if the referenced review file under work/reviews/ is deleted before conclude-topic -> UNAUDITED_EARLY_STOP!
    atomicWriteJson(bbPath, bb);
    const evRel = 'work/data/probe.json';
    fs.writeFileSync(path.join(tmp, evRel), '{"ok":true}\n', 'utf8');
    const ch = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 0,
      role: 'res-specialist',
      kind: 'CEILING_LOCKED',
      claim: 'Ceiling test',
      evidenceRefs: [evRel],
      sanityChecked: true,
      proposedAction: 'Switch topic',
    });
    const revRel = 'work/reviews/audit.md';
    fs.writeFileSync(path.join(tmp, revRel), '# Review\nVERDICT: PASS\n', 'utf8');
    evolutionAuditChallenge({
      cwd: tmp,
      topic: 'T1',
      challengeId: ch.challengeId,
      verdict: 'EARLY_STOP_SWITCH_TOPIC',
      q1ImplClean: true,
      q2FairnessChecked: true,
      q3SunkCostChecked: true,
      reviewerRef: revRel,
      rationale: 'Verified dead end by independent reviewer.',
    });
    fs.unlinkSync(path.join(tmp, revRel));
    assert.throws(
      () => memoryConcludeTopic({ cwd: tmp, topic: 'T1', earlyReason: 'VERIFIED_DEAD_END' }),
      (err) => err.code === 'UNAUDITED_EARLY_STOP'
    );

    // 3. Hard Kernel Invariant blocks @res-specialist from directly tampering with challenges.jsonl even without ownership.json
    fs.rmSync(path.join(tmp, `.${SLUG}`, 'ownership.json'), { force: true });
    const tamperChallenges = checkSwarmOwnership({
      conversationId: 't102-spec',
      transcriptPath: specTx,
      filePath: challengesFilePath(tmp, 'T1'),
      cwd: tmp,
    });
    assert.equal(tamperChallenges.allowed, false);
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T103. End-to-end v1.4.0 lifecycle: Phase 0 kickoff -> R0 lock -> R01 sloppy try rejected -> R02 verified early-stop T1 -> T2 tactical pivot & clean layout/doc check', () => {
  const tmp = makeTmpDir('eureka-t103-');
  try {
    // Phase 0: Initialize with `--require-kickoff`, write PORTFOLIO.md & novelty check, approve kickoff
    initProjectWorkspace({
      cwd: tmp,
      mode: 'greenfield',
      csDomain: 'systems',
      topics: 'T1,T2',
      roundsPerTopic: 10,
      requireKickoff: true,
    });
    writeCleanKickoffBrief(tmp);
    const novT1 = writeValidNoveltyDoc(tmp, 'work/literature/novelty-T1.md');
    assert.equal(checkNoveltyAudit({ cwd: tmp, topic: 'T1', stage: 'init', file: novT1, status: 'CLEAR' }).ok, true);
    assert.equal(kickoffApprove({ cwd: tmp, note: 'Proceed with T1 and fallback T2' }).ok, true);

    // Phase 1 (R0): Lock open-source SOTA baseline & canonicalTestCount
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'qps',
      higherIsBetter: true,
      canonicalTestCount: 500,
      baselines: [
        { slug: 'rocks-sota', name: 'RocksSOTA', role: 'open-sota', repoUrl: 'https://github.com/org/rocks-sota', commit: '9988776', metrics: { qps: 120000 } },
      ],
    });

    // Phase 2 on T1: R01 specialist submits sloppy challenge -> Lead rejects via REJECT_SLOPPY_TRY
    const r01Raw = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw');
    fs.mkdirSync(r01Raw, { recursive: true });
    atomicWriteJson(path.join(r01Raw, 'metrics.json'), { qps: 95000, n_test: 500 });
    const chSloppy = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      role: 'res-specialist',
      kind: 'BOTTLENECK_MISMATCH',
      claim: 'Lock-free ring throughput dropped below baseline.',
      evidenceRefs: ['work/experiments/T1/r01/raw/metrics.json'],
      sanityChecked: true,
      proposedAction: 'Abandon lock-free ring.',
    });
    const auditSloppy = evolutionAuditChallenge({
      cwd: tmp,
      topic: 'T1',
      challengeId: chSloppy.challengeId,
      verdict: 'REJECT_SLOPPY_TRY',
      q1ImplClean: false,
      q2FairnessChecked: true,
      q3SunkCostChecked: true,
      rationale: 'Debug build (-O0) was benchmarked against -O3 baseline; rebuild with -O3 and re-measure.',
    });
    assert.equal(auditSloppy.status, 'REJECTED');
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      site: 'ring_queue',
      modality: 'code-patch',
      beatSota: false,
      metrics: { qps: 95000, n_test: 500 },
      summary: 'Initial unaligned ring queue trial.',
    });

    // R02 clean retest hits hardware PCIe bandwidth ceiling -> verified by @res-reviewer -> early stop T1 -> switch to T2!
    const r02Raw = path.join(tmp, 'work', 'experiments', 'T1', 'r02', 'raw');
    fs.mkdirSync(r02Raw, { recursive: true });
    atomicWriteJson(path.join(r02Raw, 'metrics.json'), { qps: 119500, pcieUtilPct: 99.4, n_test: 500 });
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      parent: 'r01',
      site: 'ring_queue',
      modality: 'code-patch',
      beatSota: false,
      metrics: { qps: 119500, n_test: 500 },
      summary: 'Clean -O3 build saturated PCIe Gen4 bus at 99.4%; queue CPU overhead is no longer the bottleneck.',
    });
    const chDead = evolutionChallenge({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      role: 'res-specialist',
      kind: 'CEILING_LOCKED',
      claim: 'PCIe bus saturation at 99.4% caps host-queue optimizations below 120k QPS.',
      evidenceRefs: ['work/experiments/T1/r02/raw/metrics.json'],
      sanityChecked: true,
      proposedAction: 'Conclude T1 early and pivot to T2 (compact payload delta-encoding).',
    });
    const revPath = 'work/reviews/T1-pcie-ceiling-review.md';
    fs.writeFileSync(
      path.join(tmp, revPath),
      '# Reviewer Audit\nConfirmed -O3 flags, n_test=500 parity, and physical PCIe bus saturation.\nVERDICT: PASS\n',
      'utf8'
    );
    evolutionAuditChallenge({
      cwd: tmp,
      topic: 'T1',
      challengeId: chDead.challengeId,
      verdict: 'EARLY_STOP_SWITCH_TOPIC',
      q1ImplClean: true,
      q2FairnessChecked: true,
      q3SunkCostChecked: true,
      reviewerRef: revPath,
      rationale: 'Hardware PCIe ceiling independently verified by @res-reviewer; cut losses at Round 2 and activate T2.',
    });
    const concT1 = memoryConcludeTopic({ cwd: tmp, topic: 'T1', earlyReason: 'VERIFIED_DEAD_END' });
    assert.equal(concT1.verdict, 'PIVOTED_EARLY_VERIFIED');
    assert.equal(concT1.nextActiveTopic, 'T2');

    // T2 R01 beats SOTA cleanly after tactical pivot
    const t2r01Raw = path.join(tmp, 'work', 'experiments', 'T2', 'r01', 'raw');
    fs.mkdirSync(t2r01Raw, { recursive: true });
    atomicWriteJson(path.join(t2r01Raw, 'metrics.json'), { qps: 148000, p99LatencyMs: 1.4, n_test: 500 });
    const t2Win = memoryRecordRound({
      cwd: tmp,
      topic: 'T2',
      round: 1,
      contributionType: 'systems',
      site: 'payload_codec',
      modality: 'code-plugin',
      beatSota: true,
      metrics: { qps: 148000, p99LatencyMs: 1.4, n_test: 500 },
      summary: 'SIMD delta-encoding reduced PCIe transfer bytes by 38% and beat open-source SOTA (+23.3% QPS).',
    });
    assert.equal(t2Win.champion?.primaryMetric, 148000);

    // Workspace layout & human docs stay 100% clean
    const layoutRes = checkWorkspaceLayout({ cwd: tmp, strict: true });
    assert.equal(layoutRes.ok, true, JSON.stringify(layoutRes.violations));
    const docRes = checkHumanDocs({ cwd: tmp, requireTopicDoc: true });
    assert.equal(docRes.ok, true, JSON.stringify(docRes.violations));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
