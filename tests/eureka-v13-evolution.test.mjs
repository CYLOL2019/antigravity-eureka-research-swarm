import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { atomicWriteJson, checkSwarmOwnership } from '../plugin/hooks/lib-swarm-scope.mjs';
import { parseRationalBigInt, reduceRationalBigInt } from '../plugin/hooks/lib-evolution-core.mjs';
import {
  candidatesFilePath,
  checkHumanDocs,
  checkNoveltyAudit,
  checkWorkspaceLayout,
  donorsRootDirPath,
  eventsFilePath,
  evolutionFreezeMatrix,
  evolutionPropose,
  experienceBoardFilePath,
  initHumanDocs,
  initProjectWorkspace,
  memoryConcludeTopic,
  memoryExportLineage,
  memoryLockBaselines,
  memoryQuery,
  memoryRecordRound,
  memoryReplay,
} from '../plugin/hooks/research-ledger-cli.mjs';
import {
  allocateResources,
  pruneRound,
  recommendBranches,
} from '../plugin/hooks/resource-steward-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;
const PRE_TOOL_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-write.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');
const STEWARD_CLI = path.join(PLUGIN_DIR, 'hooks', 'resource-steward-cli.mjs');
const PLOT_SCRIPT = path.join(PLUGIN_DIR, 'skills', 'eureka-research-swarm', 'scripts', 'plot_evolution.py');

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

function detectPythonBin() {
  for (const bin of ['python3', 'python']) {
    const r = spawnSync(bin, ['--version'], { encoding: 'utf8' });
    if (r.status === 0) return bin;
  }
  throw new Error('Python 3 interpreter not found in PATH');
}

function seedTopicBaselines(cwd, topic = 'T1', extraOpts = {}) {
  initProjectWorkspace({ cwd, mode: 'greenfield', csDomain: 'ai-ml', preset: 'standard', topic });
  return memoryLockBaselines({
    cwd,
    topic,
    primaryMetricKey: 'acc',
    higherIsBetter: true,
    oracleHeadroom: 0.18,
    baselines: [
      { slug: 'm0-anchor', name: 'M0 Anchor', role: 'anchor', repoUrl: 'https://github.com/org/m0', commit: '1111111', metrics: { acc: 0.72 } },
      { slug: 'sota-open', name: 'Open SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '2222222', metrics: { acc: 0.80 } },
    ],
    ...extraOpts,
  });
}

function seedBranchArtifacts(cwd, { topic = 'T1', round = 1, branch = 'b1', codeText = 'def solve(x):\n    return x * 2\n', metricsObj = { acc: 0.81, std: 0.01 }, heavyFile = 'weights.safetensors', heavyBytes = 4096 }) {
  const rId = `r${String(round).padStart(2, '0')}`;
  const mDir = path.join(cwd, 'work', 'topics', topic, 'methods', rId, branch);
  const rawDir = path.join(cwd, 'work', 'experiments', topic, rId, 'raw', branch);
  const artDir = path.join(cwd, 'work', 'experiments', topic, rId, 'artifacts', branch);
  fs.mkdirSync(mDir, { recursive: true });
  fs.mkdirSync(rawDir, { recursive: true });
  fs.mkdirSync(artDir, { recursive: true });
  fs.writeFileSync(path.join(mDir, 'solver.py'), codeText, 'utf8');
  atomicWriteJson(path.join(mDir, 'config.json'), { branch, lr: 0.001 });
  atomicWriteJson(path.join(rawDir, 'metrics.json'), metricsObj);
  fs.writeFileSync(path.join(rawDir, 'eval_summary.txt'), `Branch ${branch} evaluated cleanly.\n`, 'utf8');
  if (heavyFile) {
    fs.writeFileSync(path.join(artDir, heavyFile), Buffer.alloc(heavyBytes, 0xab));
  }
}

test('T71. recommend-branches & allocate --shards auto compute hardware-adaptive k = 1..3 across GPU/CPU/preset/mode matrices', () => {
  const tmp = makeTmpDir('eureka-t71-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', preset: 'standard' });

    const fourGpus = {
      logicalCores: 32,
      cpuBusyPct: 20,
      totalRamGb: 128,
      availableRamGb: 96,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [
        { index: 0, totalGb: 24, freeGb: 22, utilPct: 5 },
        { index: 1, totalGb: 24, freeGb: 22, utilPct: 10 },
        { index: 2, totalGb: 24, freeGb: 20, utilPct: 0 },
        { index: 3, totalGb: 24, freeGb: 4, utilPct: 95 },
      ],
    };
    const twoGpus = {
      logicalCores: 16,
      cpuBusyPct: 30,
      totalRamGb: 64,
      availableRamGb: 40,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [
        { index: 0, totalGb: 24, freeGb: 16, utilPct: 5 },
        { index: 1, totalGb: 24, freeGb: 16, utilPct: 15 },
      ],
    };
    const singleGpu = {
      logicalCores: 16,
      cpuBusyPct: 25,
      totalRamGb: 64,
      availableRamGb: 32,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [{ index: 0, totalGb: 24, freeGb: 24, utilPct: 10 }],
    };
    const cpuOnlyIdle = {
      logicalCores: 16,
      cpuBusyPct: 30,
      totalRamGb: 32,
      availableRamGb: 16,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [],
    };
    const cpuOnlyBusy = {
      logicalCores: 8,
      cpuBusyPct: 85,
      totalRamGb: 16,
      availableRamGb: 4,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [],
    };

    // 1. Explicit override 1..3 wins
    assert.equal(recommendBranches({ cwd: tmp, branchesPerRound: 2, mockHardware: fourGpus }).recommendedBranches, 2);

    // 2. Lite preset & correction mode force k = 1 even on 4-GPU rig
    assert.equal(recommendBranches({ cwd: tmp, preset: 'lite', mockHardware: fourGpus }).recommendedBranches, 1);
    assert.equal(recommendBranches({ cwd: tmp, roundMode: 'correction', mockHardware: fourGpus }).recommendedBranches, 1);

    // 3. >= 3 eligible GPUs -> k = 3; == 2 -> k = 2
    assert.equal(recommendBranches({ cwd: tmp, minVramGb: 12, mockHardware: fourGpus }).recommendedBranches, 3);
    assert.equal(recommendBranches({ cwd: tmp, minVramGb: 12, mockHardware: twoGpus }).recommendedBranches, 2);

    // 4. Single GPU: heavy-train -> k = 1 (prevents 3x queue stall); light-train / fast-eval -> k = 2
    assert.equal(recommendBranches({ cwd: tmp, workloadType: 'heavy-train', minVramGb: 12, mockHardware: singleGpu }).recommendedBranches, 1);
    assert.equal(recommendBranches({ cwd: tmp, workloadType: 'light-train', minVramGb: 12, mockHardware: singleGpu }).recommendedBranches, 2);

    // 5. CPU-only: idle light task -> k = 3; overloaded or heavy-train -> k = 1
    assert.equal(recommendBranches({ cwd: tmp, workloadType: 'fast-eval', mockHardware: cpuOnlyIdle }).recommendedBranches, 3);
    assert.equal(recommendBranches({ cwd: tmp, workloadType: 'heavy-train', mockHardware: cpuOnlyIdle }).recommendedBranches, 1);
    assert.equal(recommendBranches({ cwd: tmp, workloadType: 'fast-eval', mockHardware: cpuOnlyBusy }).recommendedBranches, 1);

    // 6. allocateResources --shards auto reuses recommendBranchesCore & works via CLI subprocess
    const autoAlloc = allocateResources({
      cwd: tmp,
      round: 1,
      shards: 'auto',
      workloadType: 'light-train',
      minVramGb: 12,
      mockHardware: twoGpus,
    });
    assert.equal(autoAlloc.requestedShards, 2);
    assert.equal(autoAlloc.allocatedShards, 2);
    assert.equal(autoAlloc.recommendedBranches, 2);

    const cliRec = runCli(STEWARD_CLI, ['recommend-branches', '--cwd', tmp, '--round-mode', 'correction', '--json']);
    assert.equal(cliRec.status, 0, cliRec.stderr);
    const parsedCli = JSON.parse(cliRec.stdout);
    assert.equal(parsedCli.recommendedBranches, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T72. evolution propose & freeze-matrix enforce predictedMetrics: null, <=3 mechanisms, and 1-wave diverse (modality, site, operator) tuples', () => {
  const tmp = makeTmpDir('eureka-t72-');
  try {
    seedTopicBaselines(tmp, 'T1');

    // 1. Reject fabricated predictedMetrics (zero world-model hallucination invariant)
    assert.throws(
      () =>
        evolutionPropose({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          branch: 'b1',
          layer: 'L3',
          operator: 'local_mutation',
          modality: 'code-patch',
          site: 'attention-qk',
          parent: 'R0',
          hypothesis: 'Scale QK norm.',
          counterfactual: 'Fails if attention entropy is already saturated.',
          predictedMetrics: { acc: 0.99 },
        }),
      (err) => err.code === 'FABRICATED_PREDICTION_FORBIDDEN'
    );

    // 2. Reject > 3 stacked mechanisms
    assert.throws(
      () =>
        evolutionPropose({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          branch: 'b1',
          layer: 'L3',
          operator: 'local_mutation',
          modality: 'code-patch',
          site: 'attention-qk',
          parent: 'R0',
          hypothesis: 'Kitchen sink.',
          counterfactual: 'Confounded.',
          mechanisms: ['m1', 'm2', 'm3', 'm4'],
        }),
      (err) => err.code === 'MAX_INNOVATION_MODULES_EXCEEDED'
    );

    // 3. Valid b1 & duplicate b2 -> freeze-matrix blocks DUPLICATE_BRANCH_MECHANISM
    const cliB1 = runCli(LEDGER_CLI, [
      'evolution',
      'propose',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--branch',
      'b1',
      '--layer',
      'L3',
      '--operator',
      'local_mutation',
      '--modality',
      'code-patch',
      '--site',
      'attention-qk',
      '--parent',
      'R0',
      '--hypothesis',
      'Add RMS QK normalization.',
      '--counterfactual',
      'No gain when sequence length <= 512.',
      '--json',
    ]);
    assert.equal(cliB1.status, 0, cliB1.stderr);
    assert.equal(JSON.parse(cliB1.stdout).proposal.predictedMetrics, null);

    evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b2',
      layer: 'L3',
      operator: 'local_mutation',
      modality: 'code-patch',
      site: 'attention-qk',
      parent: 'R0',
      hypothesis: 'Duplicate tuple on b2.',
      counterfactual: 'Duplicate.',
    });

    assert.throws(
      () => evolutionFreezeMatrix({ cwd: tmp, topic: 'T1', round: 1, mode: 'search' }),
      (err) => err.code === 'DUPLICATE_BRANCH_MECHANISM'
    );

    // 4. Replace b2 with orthogonal operator/site and add b3 crossover -> freeze-matrix succeeds in 1 wave
    evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b2',
      layer: 'L2',
      operator: 'simplify_replace',
      modality: 'config-override',
      site: 'loss-margin',
      parent: 'R0',
      hypothesis: 'Replace 3-term auxiliary loss with hinge margin.',
      counterfactual: 'Collapses if class prior is uniform.',
    });
    evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b3',
      layer: 'L4',
      operator: 'novel_exploration',
      modality: 'data-pipeline',
      site: 'hard-negatives',
      parent: 'R0',
      hypothesis: 'Hard-negative curriculum sampling.',
      counterfactual: 'Hurts if label noise > 15%.',
    });

    assert.throws(
      () => evolutionFreezeMatrix({ cwd: tmp, topic: 'T1', round: 1, mode: 'search', waves: 2 }),
      (err) => err.code === 'INVALID_CRITIQUE_WAVES'
    );

    const cliFreeze = runCli(LEDGER_CLI, [
      'evolution',
      'freeze-matrix',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--mode',
      'search',
      '--feedback-summary',
      'Deduplicated attention-qk vs loss-margin vs hard-negatives.',
      '--json',
    ]);
    assert.equal(cliFreeze.status, 0, cliFreeze.stderr);
    const frozen = JSON.parse(cliFreeze.stdout);
    assert.equal(frozen.branchCount, 3);
    assert.equal(frozen.matrix.wavesUsed, 1);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'plan', 'evolution', 'r01-matrix.json')), true);

    // 5. Evidence mode requires 0 waves + CLI supports --data-parent & optional --counterfactual fallback
    const cliEvB1 = runCli(LEDGER_CLI, [
      'evolution',
      'propose',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '2',
      '--branch',
      'b1',
      '--layer',
      'L3',
      '--operator',
      'simplify_replace',
      '--modality',
      'config-override',
      '--site',
      'attention-qk',
      '--parent',
      'r01',
      '--data-parent',
      'R0',
      '--hypothesis',
      'Ablate QK temperature; drop < 0.1% implies redundant.',
      '--json',
    ]);
    assert.equal(cliEvB1.status, 0, cliEvB1.stderr);
    const evProp = JSON.parse(cliEvB1.stdout).proposal;
    assert.equal(evProp.dataParent, 'R0');
    assert.equal(evProp.counterfactual, 'Ablate QK temperature; drop < 0.1% implies redundant.');
    const evMatrix = evolutionFreezeMatrix({ cwd: tmp, topic: 'T1', round: 2, mode: 'evidence' });
    assert.equal(evMatrix.matrix.wavesUsed, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T73. lib-swarm-scope & pre-tool-write allow @res-specialist on unsealed b1..bk subtrees and lock full methods+experiments trees after Round-Seal', () => {
  const tmp = makeTmpDir('eureka-t73-');
  const stateDir = path.join(tmp, 'plugin-data');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = stateDir;
  try {
    seedTopicBaselines(tmp, 'T1');
    atomicWriteJson(path.join(tmp, `.${SLUG}`, 'ownership.json'), {
      'res-specialist': {
        allow: ['work/topics/T1/methods/**', 'work/experiments/**'],
      },
      'res-reviewer': { allow: ['work/reviews/**'] },
    });

    const spec1Tx = writeWorkerTranscript(tmp, 'spec1.jsonl', 'res-specialist-1');
    const revTx = writeWorkerTranscript(tmp, 'rev.jsonl', 'res-reviewer');

    // 1. Unsealed r01/b1..b3 writable by @res-specialist-1
    const allowMethodB1 = checkSwarmOwnership({
      conversationId: 't73-s1',
      transcriptPath: spec1Tx,
      filePath: path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'solver.py'),
      cwd: tmp,
    });
    assert.equal(allowMethodB1.allowed, true);

    const allowArtB1 = checkSwarmOwnership({
      conversationId: 't73-s1',
      transcriptPath: spec1Tx,
      filePath: path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts', 'b1', 'ckpt.pt'),
      cwd: tmp,
    });
    assert.equal(allowArtB1.allowed, true);

    // Create new raw/b1/metrics.json via pre-tool-write -> allow; overwrite existing raw/b1/metrics.json -> deny
    const rawMetricsB1 = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'metrics.json');
    const createRaw = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't73-s1',
        transcriptPath: spec1Tx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: rawMetricsB1 } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(createRaw.decision ?? 'allow', 'allow');

    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.82, std: 0.01 } });
    const overwriteRaw = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't73-s1',
        transcriptPath: spec1Tx,
        cwd: tmp,
        toolCall: { name: 'edit_file', args: { Path: rawMetricsB1 } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(overwriteRaw.decision, 'deny');

    // @res-reviewer denied on b1
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't73-rev',
        transcriptPath: revTx,
        filePath: path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'solver.py'),
        cwd: tmp,
      }).allowed,
      false
    );

    // 2. Seal r01 via memoryRecordRound -> BOTH methods/r01/** AND experiments/T1/r01/** become Round-Seal read-only!
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      winner: 'b1',
      site: 'attention-qk',
      modality: 'code-patch',
      operator: 'local_mutation',
      beatSota: true,
      summary: 'Beat SOTA in r01.',
    });

    const deniedSealedMethod = checkSwarmOwnership({
      conversationId: 't73-s1',
      transcriptPath: spec1Tx,
      filePath: path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'solver.py'),
      cwd: tmp,
    });
    assert.equal(deniedSealedMethod.allowed, false);
    assert.match(deniedSealedMethod.reason, /Round-Seal/i);

    const deniedSealedExp = checkSwarmOwnership({
      conversationId: 't73-s1',
      transcriptPath: spec1Tx,
      filePath: path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts', 'b1', 'late.pt'),
      cwd: tmp,
    });
    assert.equal(deniedSealedExp.allowed, false);
    assert.match(deniedSealedExp.reason, /Round-Seal/i);

    // Unsealed r02/b1 remains writable!
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't73-s1',
        transcriptPath: spec1Tx,
        filePath: path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r02', 'b1', 'solver.py'),
        cwd: tmp,
      }).allowed,
      true
    );
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T74. prune-round deletes eliminated b* folders and ALL heavy weights/caches while preserving plain-text branches-summary.json, winner source, and complementary donor code', () => {
  const tmp = makeTmpDir('eureka-t74-');
  try {
    seedTopicBaselines(tmp, 'T1');
    evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b1',
      layer: 'L3',
      operator: 'local_mutation',
      modality: 'code-patch',
      site: 'head-gate',
      parent: 'R0',
      hypothesis: 'Sigmoid head gate.',
      counterfactual: 'Underfits small heads.',
    });
    evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b2',
      layer: 'L3',
      operator: 'simplify_replace',
      modality: 'code-patch',
      site: 'qk-norm',
      parent: 'R0',
      hypothesis: 'RMS QK normalization.',
      counterfactual: 'Neutral at short context.',
    });
    evolutionPropose({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      branch: 'b3',
      layer: 'L4',
      operator: 'novel_exploration',
      modality: 'data-pipeline',
      site: 'curriculum',
      parent: 'R0',
      hypothesis: 'Length curriculum.',
      counterfactual: 'No gain on IID split.',
    });

    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', codeText: '# weak b1\n', metricsObj: { acc: 0.75, std: 0.02 }, heavyFile: 'b1.ckpt', heavyBytes: 8192 });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b2', codeText: '# winner b2\ndef qk_norm(x): return x\n', metricsObj: { acc: 0.84, std: 0.01 }, heavyFile: 'b2_best.safetensors', heavyBytes: 16384 });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b3', codeText: '# donor b3\ndef curriculum(ds): return ds\n', metricsObj: { acc: 0.805, std: 0.01 }, heavyFile: 'cache.npy', heavyBytes: 8192 });

    // Plant stray weight inside winner method dir and >512KB dump inside raw/
    fs.writeFileSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b2', 'stray.pth'), Buffer.alloc(2048, 1));
    fs.writeFileSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'huge_predictions.json'), 'x'.repeat(600 * 1024), 'utf8');

    const cliPrune = runCli(STEWARD_CLI, [
      'prune-round',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--winner',
      'b2',
      '--complementary',
      'b3',
      '--json',
    ]);
    assert.equal(cliPrune.status, 0, cliPrune.stderr);
    const res = JSON.parse(cliPrune.stdout);
    assert.equal(res.ok, true);
    assert.equal(res.winner, 'b2');
    assert.deepEqual(res.complementary, ['b3']);

    // 1. Plain-text branches-summary.json <= 64KB retains all 3 branches' ideas & scores
    const summaryPath = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'branches-summary.json');
    assert.equal(fs.existsSync(summaryPath), true);
    assert.ok(fs.statSync(summaryPath).size <= 64 * 1024);
    const summaryObj = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
    assert.equal(summaryObj.branches.length, 3);
    assert.equal(summaryObj.branches.find((b) => b.branchId === 'b1').disposition, 'PRUNED_ELIMINATED');
    assert.equal(summaryObj.branches.find((b) => b.branchId === 'b2').disposition, 'WINNER');
    assert.equal(summaryObj.branches.find((b) => b.branchId === 'b3').disposition, 'COMPLEMENTARY_DONOR');

    // 2. Winner b2 promoted flat to methods/r01/ and raw/metrics.json (without stray.pth!)
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'solver.py')), true);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'stray.pth')), false);
    const promotedMetrics = JSON.parse(fs.readFileSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'metrics.json'), 'utf8'));
    assert.equal(promotedMetrics.acc, 0.84);

    // 3. Complementary b3 pure code backed up to memory donors
    const donorB3 = path.join(donorsRootDirPath(tmp, 'T1'), 'T1-r01-b3', 'solver.py');
    assert.equal(fs.existsSync(donorB3), true);

    // 4. Temporary branch folders b1..b3 physically deleted from methods/r01/ and raw/
    for (const bId of ['b1', 'b2', 'b3']) {
      assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', bId)), false);
      assert.equal(fs.existsSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', bId)), false);
    }

    // 5. ALL artifacts/** wiped empty & >512KB raw dump deleted
    assert.deepEqual(fs.readdirSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts')), []);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'huge_predictions.json')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T75. [Security] prune-round blocks symlinks/junctions, sealed rounds, >2 complementary/round, >256KB/binary donors, and evicts donor pool at <=6', () => {
  const tmp = makeTmpDir('eureka-t75-');
  const outsideDir = makeTmpDir('eureka-t75-outside-');
  try {
    const sentinel = path.join(outsideDir, 'precious.txt');
    fs.writeFileSync(sentinel, 'DO_NOT_DELETE\n', 'utf8');

    const mountedInside = path.join(tmp, 'mounted-corpus');
    fs.mkdirSync(mountedInside, { recursive: true });
    fs.writeFileSync(path.join(mountedInside, 'corpus.txt'), 'MOUNTED_READONLY\n', 'utf8');

    initProjectWorkspace({
      cwd: tmp,
      mode: 'greenfield',
      topic: 'T1',
      mountData: 'mounted-corpus',
    });
    fs.mkdirSync(path.join(tmp, 'work', 'data'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'data', 'dataset.jsonl'), '{"id":1}\n', 'utf8');
    fs.mkdirSync(path.join(tmp, 'work', 'deliverables'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'deliverables', 'summary.md'), '# Summary\n', 'utf8');

    // 1. Symlink/junction inside artifacts -> SYMLINK_FORBIDDEN_IN_GC without deleting outside sentinel
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1' });
    const linkTarget = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts', 'linked-outside');
    fs.symlinkSync(outsideDir, linkTarget, process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1' }),
      (err) => err.code === 'SYMLINK_FORBIDDEN_IN_GC'
    );
    assert.equal(fs.existsSync(sentinel), true);
    fs.unlinkSync(linkTarget);

    // 2. > 2 complementary branches rejected; > 256KB complementary rejected; binary-only complementary rejected
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b2' });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b3' });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b4' });
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1', complementary: ['b2', 'b3', 'b4'] }),
      (err) => err.code === 'COMPLEMENTARY_LIMIT_EXCEEDED'
    );

    fs.writeFileSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b2', 'big.py'), '# ' + 'a'.repeat(270 * 1024), 'utf8');
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1', complementary: ['b2'] }),
      (err) => err.code === 'DONOR_SIZE_LIMIT_EXCEEDED'
    );
    fs.unlinkSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b2', 'big.py'));

    const b4MethodDir = path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b4');
    for (const f of fs.readdirSync(b4MethodDir)) fs.unlinkSync(path.join(b4MethodDir, f));
    fs.writeFileSync(path.join(b4MethodDir, 'only_weights.pt'), Buffer.alloc(512, 1));
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1', complementary: ['b4'] }),
      (err) => err.code === 'DONOR_BINARY_FORBIDDEN'
    );

    // 3. Pool cap <= 6 across rounds + mountedReadOnlyPaths / work/data / work/deliverables untouched
    for (let r = 1; r <= 4; r++) {
      seedBranchArtifacts(tmp, { topic: 'T1', round: r, branch: 'b1' });
      seedBranchArtifacts(tmp, { topic: 'T1', round: r, branch: 'b2' });
      seedBranchArtifacts(tmp, { topic: 'T1', round: r, branch: 'b3' });
      pruneRound({ cwd: tmp, topic: 'T1', round: r, winner: 'b1', complementary: ['b2', 'b3'] });
    }
    const donorDirs = fs.readdirSync(donorsRootDirPath(tmp, 'T1'));
    assert.equal(donorDirs.length, 6);
    assert.equal(fs.existsSync(sentinel), true);
    assert.equal(fs.existsSync(path.join(mountedInside, 'corpus.txt')), true);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'data', 'dataset.jsonl')), true);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'deliverables', 'summary.md')), true);

    // 4. Sealed round cannot be re-pruned (`ROUND_ALREADY_SEALED`)
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [{ slug: 'sota', name: 'SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '1234567', metrics: { acc: 0.80 } }],
    });
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      site: 'qk-norm',
      modality: 'code-patch',
      beatSota: true,
      summary: 'Seal r01.',
    });
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'none' }),
      (err) => err.code === 'ROUND_ALREADY_SEALED'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('T76. memory record-round enforces 3-mode state machine (search stagnation, evidence patience freeze, correction protocolRevision g1->g2) & BigInt rational events', () => {
  const tmp = makeTmpDir('eureka-t76-');
  try {
    seedTopicBaselines(tmp, 'T1');

    // R01 (search): b1 (0.76) vs b2 (0.83, winner) -> auto-prunes b* & artifacts, groupId = g1, stagnation = 0
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.76, std: 0.01 } });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b2', metricsObj: { acc: 0.83, std: 0.01 } });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b3', metricsObj: { acc: 0.81, std: 0.01 } });

    const r1 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      roundMode: 'search',
      winner: 'b2',
      complementary: ['b3'],
      operator: 'local_mutation',
      site: 'qk-norm',
      modality: 'code-patch',
      beatSota: true,
      cost: '150/100',
      summary: 'R01 search beat SOTA.',
    });
    assert.equal(r1.groupId, 'g1');
    assert.equal(r1.protocolRevision, 1);
    assert.equal(r1.stagnationCounter, 0);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b1')), false);
    assert.deepEqual(fs.readdirSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts')), []);

    // R02 (search, no improvement): acc 0.81 < 0.83 -> stagnationCounter = 1
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { acc: 0.81, std: 0.01 } });
    const r2 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      parent: 'r01',
      roundMode: 'search',
      winner: 'b1',
      operator: 'compatible_crossover',
      donors: ['T1-r01-b3'],
      site: 'qk-norm',
      modality: 'code-patch',
      beatSota: true,
      cost: '2',
      summary: 'R02 crossover did not beat R01.',
    });
    assert.equal(r2.stagnationCounter, 1);
    assert.equal(r2.groupId, 'g1');

    // R03 (evidence ablation): acc 0.79 < 0.83, MUST NOT increment stagnationCounter!
    seedBranchArtifacts(tmp, { topic: 'T1', round: 3, branch: 'b1', metricsObj: { acc: 0.79, std: 0.01 } });
    const r3 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 3,
      parent: 'r01',
      roundMode: 'evidence',
      kind: 'ablation',
      winner: 'b1',
      operator: 'simplify_replace',
      site: 'qk-norm',
      modality: 'config-override',
      beatSota: false,
      cost: '1/2',
      summary: 'R03 ablation confirmed QK norm necessity.',
    });
    assert.equal(r3.stagnationCounter, 1);
    assert.equal(r3.groupId, 'g1');

    // R04 (correction): fixes harness bug -> protocolRevision increments to 2, groupId = g2, stagnation resets to 0
    seedBranchArtifacts(tmp, { topic: 'T1', round: 4, branch: 'b1', metricsObj: { acc: 0.78, std: 0.01 } });
    const r4 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 4,
      parent: 'r01',
      roundMode: 'correction',
      winner: 'b1',
      operator: 'local_mutation',
      site: 'eval-harness',
      modality: 'code-patch',
      beatSota: false,
      cost: '3/4',
      summary: 'R04 corrected tokenizer padding in harness.',
    });
    assert.equal(r4.protocolRevision, 2);
    assert.equal(r4.groupId, 'g2');
    assert.equal(r4.stagnationCounter, 0);

    // Verify candidates.jsonl preserved all 6 evaluated branches (3 from R01 + 1 each from R02..R04)
    const candLines = fs.readFileSync(candidatesFilePath(tmp, 'T1'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(candLines.length, 6);

    // Verify events.jsonl reduced 150/100 -> costNum: "3", costDen: "2"
    const evLines = fs.readFileSync(eventsFilePath(tmp, 'T1'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(evLines[0].costNum, '3');
    assert.equal(evLines[0].costDen, '2');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T77. [Security] memory record-round blocks post-hoc per-sample envelope cheating (POST_HOC_ENVELOPE_FORBIDDEN) and branch test subsampling', () => {
  const tmp = makeTmpDir('eureka-t77-');
  try {
    seedTopicBaselines(tmp, 'T1', {
      canonicalTestCount: 500,
      canonicalTestIdsSha256: 'abcdef0123456789',
    });

    seedBranchArtifacts(tmp, {
      topic: 'T1',
      round: 1,
      branch: 'b1',
      metricsObj: { acc: 0.85, std: 0.01, n_test: 500, test_ids_sha256: 'abcdef0123456789' },
    });

    // 1. CLI --per-sample-envelope blocked
    const cliEnv = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--winner',
      'b1',
      '--site',
      'qk-norm',
      '--modality',
      'code-patch',
      '--beat-sota',
      'true',
      '--per-sample-envelope',
      '--json',
    ]);
    assert.equal(cliEnv.status, 2);
    assert.equal(JSON.parse(cliEnv.stdout).code, 'POST_HOC_ENVELOPE_FORBIDDEN');

    // 2. Metrics containing oracle_envelope blocked
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          winner: 'b1',
          site: 'qk-norm',
          modality: 'code-patch',
          beatSota: true,
          metrics: { acc: 0.85, oracle_envelope: true },
        }),
      (err) => err.code === 'POST_HOC_ENVELOPE_FORBIDDEN'
    );

    // 3. Branch b2 subsampling n_test: 450 != 500 blocked BEFORE pruning
    seedBranchArtifacts(tmp, {
      topic: 'T1',
      round: 1,
      branch: 'b2',
      metricsObj: { acc: 0.89, std: 0.01, n_test: 450, test_ids_sha256: 'abcdef0123456789' },
    });
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          winner: 'b2',
          site: 'qk-norm',
          modality: 'code-patch',
          beatSota: true,
        }),
      (err) => err.code === 'TEST_SAMPLE_COUNT_MISMATCH'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T78. Single-writer versioned experience-board.md enforces supported|challenged|unverified + factKind + scope + verified on-disk evidenceRefs', () => {
  const tmp = makeTmpDir('eureka-t78-');
  try {
    seedTopicBaselines(tmp, 'T1');
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.83, std: 0.01 } });

    // 1. Supported claim missing on-disk evidence file -> rejected
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmp,
          topic: 'T1',
          round: 1,
          winner: 'b1',
          site: 'qk-norm',
          modality: 'code-patch',
          beatSota: true,
          experienceItems: [
            {
              id: 'EXP-1',
              status: 'supported',
              factKind: 'empirical_observation',
              scope: 'seq_len >= 2048',
              claim: 'QK norm eliminates logit spike.',
              evidenceRefs: ['work/experiments/T1/r01/raw/nonexistent.json'],
            },
          ],
        }),
      (err) => err.code === 'MISSING_EXPERIENCE_EVIDENCE'
    );

    // 2. Valid supported + challenged + unverified items render versioned experience-board.md
    const rec = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      winner: 'b1',
      site: 'qk-norm',
      modality: 'code-patch',
      beatSota: true,
      experienceItems: [
        {
          id: 'EXP-1',
          status: 'supported',
          factKind: 'empirical_observation',
          scope: 'seq_len >= 2048',
          claim: 'RMS QK normalization stabilizes attention entropy (+3.0% acc).',
          evidenceRefs: ['work/experiments/T1/r01/raw/metrics.json'],
        },
        {
          id: 'EXP-2',
          status: 'unverified',
          factKind: 'mechanism_hypothesis',
          scope: 'multi-modal',
          claim: 'May also stabilize cross-attention gates.',
          evidenceRefs: [],
        },
      ],
    });
    assert.equal(rec.experienceBoard.experienceRevision, 1);
    assert.match(rec.experienceBoard.experienceSha256, /^[a-f0-9]{64}$/);
    const mdText = fs.readFileSync(experienceBoardFilePath(tmp, 'T1'), 'utf8');
    assert.match(mdText, /Supported Empirical Findings/);
    assert.match(mdText, /EXP-1/);

    // 3. Challenge EXP-1 in Round 2 -> moves status to challenged & increments revision to 2
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { acc: 0.79, std: 0.01 } });
    const rec2 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      parent: 'r01',
      roundMode: 'evidence',
      winner: 'b1',
      site: 'qk-norm',
      modality: 'config-override',
      beatSota: false,
      experienceItems: [
        {
          id: 'EXP-1',
          status: 'challenged',
          factKind: 'failure_pattern',
          scope: 'seq_len <= 256',
          claim: 'Gain disappears under short-context regime.',
          evidenceRefs: ['work/experiments/T1/r02/raw/metrics.json'],
        },
      ],
    });
    assert.equal(rec2.experienceBoard.experienceRevision, 2);

    const expQuery = memoryQuery({ cwd: tmp, topic: 'T1', mode: 'experience' });
    assert.equal(expQuery.experienceRevision, 2);
    assert.match(expQuery.markdown, /Challenged or Falsified/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T79. Adaptive 5-contribution-type checklist (theory, benchmark, data, systems, learning-method) & legacy compatibility', () => {
  const tmp = makeTmpDir('eureka-t79-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', csDomain: 'theory', preset: 'standard', topic: 'T1', roundsPerTopic: 1 });
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      higherIsBetter: true,
      oracleHeadroom: 0.18,
      baselines: [
        { slug: 'm0-anchor', name: 'M0 Anchor', role: 'anchor', repoUrl: 'https://github.com/org/m0', commit: '1111111', metrics: { acc: 0.72 } },
        { slug: 'sota-open', name: 'Open SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '2222222', metrics: { acc: 0.80 } },
      ],
    });
    fs.mkdirSync(path.join(tmp, 'work', 'literature'), { recursive: true });
    const novFile = 'work/literature/T1-novelty-final.md';
    fs.writeFileSync(
      path.join(tmp, novFile),
      [
        '# Final Novelty Audit',
        '| Work | ID | Overlap | Delta |',
        '| :--- | :--- | :--- | :--- |',
        '| Smith et al. | arXiv:2402.12345 | Bounds | Tighter omega lower bound |',
        '| Jones et al. | STOC 2024 | Construction | Explicit deterministic family |',
        '| Lee et al. | 10.1145/3618260.3649701 | Complexity | Removes log^2 factor |',
        'Non-overlap rationale: achieves tight Omega(n log n) constructive bound without randomized hashing.',
      ].join('\n'),
      'utf8'
    );
    checkNoveltyAudit({ cwd: tmp, topic: 'T1', stage: 'final', file: novFile, status: 'CLEAR' });

    // Legacy query (contributionType unset) preserves original 6-key checklist
    const legacyCl = memoryQuery({ cwd: tmp, topic: 'T1', mode: 'checklist' });
    assert.equal(legacyCl.contributionType, undefined);
    assert.equal(typeof legacyCl.evidenceChecklist.ablation, 'boolean');

    // Record a theory round satisfying formalProofOrCounterexample + assumptionTightness (NO neural ablation!)
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.85, std: 0.0 } });
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      contributionType: 'theory',
      winner: 'b1',
      site: 'lower-bound',
      modality: 'code-patch',
      beatSota: true,
      checklistItems: ['formalProofOrCounterexample', 'assumptionTightness'],
      summary: 'Constructive proof & counterexample verified.',
    });

    const cliTheory = runCli(LEDGER_CLI, [
      'memory',
      'query',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--type',
      'checklist',
      '--contribution-type',
      'theory',
      '--json',
    ]);
    assert.equal(cliTheory.status, 0, cliTheory.stderr);
    const theoryRes = JSON.parse(cliTheory.stdout);
    assert.equal(theoryRes.contributionType, 'theory');
    assert.equal(theoryRes.requiredChecks.some((c) => c.id === 'ablation' || c.id === 'competitiveAblation'), false);
    assert.equal(theoryRes.requiredChecks.find((c) => c.id === 'formalProofOrCounterexample').satisfied, true);

    // Preview systems, data, benchmark, learning-method checklists
    for (const [cType, expectedKey] of [
      ['systems', 'p99TailLatency'],
      ['data', 'rareSubgroupCollateral'],
      ['benchmark', 'shortcutProbeQ2'],
      ['learning-method', 'competitiveAblation'],
    ]) {
      const q = memoryQuery({ cwd: tmp, topic: 'T1', type: 'checklist', contributionType: cType });
      assert.equal(q.contributionType, cType);
      assert.equal(q.requiredChecks.some((c) => c.id === expectedKey), true);
    }

    // Conclude topic succeeds for `theory` without neural `ablation`/`multiseed` once reproPassed & noveltyClear are true!
    const conc = memoryConcludeTopic({ cwd: tmp, topic: 'T1', reproPassed: true, noveltyClear: true });
    assert.equal(conc.verdict, 'SUCCEEDED');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T80. Dream-RSI memory replay enforces COLD_START (<3 rounds), READY (R03+) with BigInt rational budget, zero future peek, and synthetic rejection', () => {
  const tmp = makeTmpDir('eureka-t80-');
  try {
    seedTopicBaselines(tmp, 'T1');

    // Cold-start at 0 and 2 rounds
    assert.equal(memoryReplay({ cwd: tmp, topic: 'T1' }).status, 'COLD_START');

    const roundSpecs = [
      { round: 1, acc: 0.78, op: 'local_mutation', layer: 'L3', mod: 'code-patch', cost: '3/2', beat: false },
      { round: 2, acc: 0.84, op: 'simplify_replace', layer: 'L2', mod: 'config-override', cost: '1/2', beat: true },
      { round: 3, acc: 0.87, op: 'simplify_replace', layer: 'L2', mod: 'config-override', cost: '3/4', beat: true },
      { round: 4, acc: 0.86, op: 'local_mutation', layer: 'L3', mod: 'code-patch', cost: '5/2', beat: true },
    ];
    for (const sp of roundSpecs.slice(0, 2)) {
      seedBranchArtifacts(tmp, { topic: 'T1', round: sp.round, branch: 'b1', metricsObj: { acc: sp.acc, std: 0.01 } });
      memoryRecordRound({
        cwd: tmp,
        topic: 'T1',
        round: sp.round,
        parent: sp.round === 1 ? 'R0' : `r0${sp.round - 1}`,
        winner: 'b1',
        layer: sp.layer,
        operator: sp.op,
        modality: sp.mod,
        site: 'core',
        beatSota: sp.beat,
        cost: sp.cost,
      });
    }
    assert.equal(memoryReplay({ cwd: tmp, topic: 'T1' }).status, 'COLD_START');

    for (const sp of roundSpecs.slice(2)) {
      seedBranchArtifacts(tmp, { topic: 'T1', round: sp.round, branch: 'b1', metricsObj: { acc: sp.acc, std: 0.01 } });
      memoryRecordRound({
        cwd: tmp,
        topic: 'T1',
        round: sp.round,
        parent: `r0${sp.round - 1}`,
        winner: 'b1',
        layer: sp.layer,
        operator: sp.op,
        modality: sp.mod,
        site: 'core',
        beatSota: sp.beat,
        cost: sp.cost,
      });
    }

    const cliReplay = runCli(LEDGER_CLI, [
      'memory',
      'replay',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--budget',
      '3/1',
      '--json',
    ]);
    assert.equal(cliReplay.status, 0, cliReplay.stderr);
    const rep = JSON.parse(cliReplay.stdout);
    assert.equal(rep.status, 'READY');
    assert.equal(rep.automaticPromotion, false);
    assert.equal(rep.temporalSplit.zeroFutureLeakageVerified, true);
    assert.ok(rep.rankedBuckets.length >= 2);
    // Low-cost high-gain simplify_replace bucket ranks #1
    assert.match(rep.rankedBuckets[0].bucketKey, /simplify_replace/);

    // Tamper events.jsonl with synthetic observation -> hard rejected!
    fs.appendFileSync(
      eventsFilePath(tmp, 'T1'),
      JSON.stringify({ round: 5, roundId: 'r05', source: 'predicted', status: 'completed', score: 0.99, costNum: '1', costDen: '1' }) + '\n',
      'utf8'
    );
    assert.throws(
      () => memoryReplay({ cwd: tmp, topic: 'T1' }),
      (err) => err.code === 'UNVERIFIED_REPLAY_OBSERVATION'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T81. memory export-lineage & plot_evolution.py (<=120 lines) render broken-line SVG across protocol groupId g1/g2 without matplotlib dependency', () => {
  const tmp = makeTmpDir('eureka-t81-');
  try {
    // Hard constraint: plot_evolution.py <= 120 lines
    const plotLines = fs.readFileSync(PLOT_SCRIPT, 'utf8').replace(/\r\n/g, '\n').trimEnd().split('\n');
    assert.ok(plotLines.length <= 120, `plot_evolution.py has ${plotLines.length} lines (must be <= 120)`);

    seedTopicBaselines(tmp, 'T1');
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.81, std: 0.01 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 1, roundMode: 'search', winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });

    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { acc: 0.84, std: 0.01 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 2, parent: 'r01', roundMode: 'search', winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });

    seedBranchArtifacts(tmp, { topic: 'T1', round: 3, branch: 'b1', metricsObj: { acc: 0.79, std: 0.02 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 3, parent: 'r02', roundMode: 'correction', winner: 'b1', site: 'harness', modality: 'code-patch', beatSota: false });

    seedBranchArtifacts(tmp, { topic: 'T1', round: 4, branch: 'b1', metricsObj: { acc: 0.86, std: 0.01 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 4, parent: 'r03', roundMode: 'search', winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });

    const cliExp = runCli(LEDGER_CLI, ['memory', 'export-lineage', '--cwd', tmp, '--topic', 'T1', '--json']);
    assert.equal(cliExp.status, 0, cliExp.stderr);
    const exp = JSON.parse(cliExp.stdout);
    assert.equal(exp.groupCount, 2);
    assert.equal(fs.existsSync(path.join(tmp, exp.csvPath)), true);
    assert.equal(fs.existsSync(path.join(tmp, exp.markdownPath)), true);

    // Exported Markdown table under work/deliverables/** passes `doc check` with zero machine jargon!
    const docPurity = checkHumanDocs({ cwd: tmp, requireTopicDoc: false, checkDeliverables: true });
    assert.equal(docPurity.ok, true, JSON.stringify(docPurity.violations));

    // Run plot_evolution.py WITHOUT matplotlib (forced via EUREKA_DISABLE_MATPLOTLIB=1) -> exits 0 & writes broken-line SVG
    const pyBin = detectPythonBin();
    const pyRes = spawnSync(pyBin, [PLOT_SCRIPT, '--cwd', tmp, '--topic', 'T1', '--json'], {
      encoding: 'utf8',
      env: { ...process.env, EUREKA_DISABLE_MATPLOTLIB: '1' },
    });
    assert.equal(pyRes.status, 0, pyRes.stderr);
    const pyOut = JSON.parse(pyRes.stdout);
    assert.equal(pyOut.ok, true);
    const svgPath = path.join(tmp, 'work', 'deliverables', 'paper-kit', 'results', 'figures', 'evolution_overview.svg');
    const svgText = fs.readFileSync(svgPath, 'utf8');
    assert.match(svgText, /<polyline data-group="g1"/);
    assert.match(svgText, /<polyline data-group="g2"/);
    assert.match(svgText, /data-divider="protocol-change"/);

    // Path escape in --out-dir is rejected, while --out alias works inside workspace
    const badPy = spawnSync(pyBin, [PLOT_SCRIPT, '--cwd', tmp, '--topic', 'T1', '--out-dir', '../escape-dir'], {
      encoding: 'utf8',
    });
    assert.notEqual(badPy.status, 0);
    const aliasExp = runCli(LEDGER_CLI, ['memory', 'export-lineage', '--cwd', tmp, '--topic', 'T1', '--out', 'work/experiments/T1/figures/lineage', '--json']);
    assert.equal(aliasExp.status, 0, aliasExp.stderr);
    const aliasPy = spawnSync(pyBin, [PLOT_SCRIPT, '--cwd', tmp, '--topic', 'T1', '--out', 'work/experiments/T1/figures', '--json'], {
      encoding: 'utf8',
      env: { ...process.env, EUREKA_DISABLE_MATPLOTLIB: '1' },
    });
    assert.equal(aliasPy.status, 0, aliasPy.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T82. layout-check & stop-gate (@res-evolver / @res-specialist) block UNPRUNED_BRANCH_DIR, UNPRUNED_HEAVY_ARTIFACT, and OVERSIZED_OR_BINARY_RAW_FILE', () => {
  const tmp = makeTmpDir('eureka-t82-');
  const stateDir = path.join(tmp, 'plugin-data');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = stateDir;
  try {
    seedTopicBaselines(tmp, 'T1');
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.82, std: 0.01 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });

    // Clean state passes layout-check
    assert.equal(checkWorkspaceLayout({ cwd: tmp, strict: true }).ok, true);

    // 1. Re-introduce unpruned branch dir `methods/r01/b2` -> UNPRUNED_BRANCH_DIR blocks layout-check & @res-evolver Stop gate
    fs.mkdirSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b2'), { recursive: true });
    const lc1 = checkWorkspaceLayout({ cwd: tmp });
    assert.equal(lc1.ok, false);
    assert.ok(lc1.violations.some((v) => v.rule === 'UNPRUNED_BRANCH_DIR'));

    const evolverSkill = `/plugins/${SLUG}/skills/${SLUG}-evolver/SKILL.md`;
    const evTx = writeWorkerTranscript(tmp, 'evolver.jsonl', 'res-evolver', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: evolverSkill } }] },
      { type: 'PLANNER_RESPONSE', content: 'EVOLVE_DECISION: KEEP — r01 recorded.' },
    ]);
    const stopEv1 = evaluateStopContract({
      conversationId: 't82-ev-1',
      transcriptPath: evTx,
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: false,
    });
    assert.equal(stopEv1.decision, 'continue');
    assert.match(stopEv1.reason, /UNPRUNED_BRANCH_DIR/);
    fs.rmSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b2'), { recursive: true, force: true });

    // 2. Leftover heavy file in sealed `experiments/T1/r01/artifacts/` -> UNPRUNED_HEAVY_ARTIFACT
    fs.writeFileSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts', 'leftover.safetensors'), Buffer.alloc(1024, 1));
    const lc2 = checkWorkspaceLayout({ cwd: tmp });
    assert.equal(lc2.ok, false);
    assert.ok(lc2.violations.some((v) => v.rule === 'UNPRUNED_HEAVY_ARTIFACT'));
    fs.unlinkSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'artifacts', 'leftover.safetensors'));

    // 3. Binary weight inside active round `experiments/T1/r02/raw/` -> OVERSIZED_OR_BINARY_RAW_FILE blocks @res-specialist Stop gate
    fs.mkdirSync(path.join(tmp, 'work', 'experiments', 'T1', 'r02', 'raw', 'b1'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'experiments', 'T1', 'r02', 'raw', 'b1', 'weights.pt'), Buffer.alloc(512, 1));

    const specSkill = `/plugins/${SLUG}/skills/${SLUG}-specialist/SKILL.md`;
    const spTx = writeWorkerTranscript(tmp, 'spec.jsonl', 'res-specialist-1', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: specSkill } }] },
      { type: 'PLANNER_RESPONSE', content: 'EXPERIMENT_STATUS: READY_FOR_REVIEW — finished b1.' },
    ]);
    const stopSp = evaluateStopContract({
      conversationId: 't82-sp-1',
      transcriptPath: spTx,
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: false,
    });
    assert.equal(stopSp.decision, 'continue');
    assert.match(stopSp.reason, /OVERSIZED_OR_BINARY_RAW_FILE/);
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T83. doc check & stop-gate block all 7 new v1.3 internal jargon terms in human-facing docs', () => {
  const tmp = makeTmpDir('eureka-t83-');
  const stateDir = path.join(tmp, 'plugin-data');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = stateDir;
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1' });
    initHumanDocs({ cwd: tmp, topic: 'T1' });

    const newBannedTerms = [
      'donorRefs',
      'complementaryArchive',
      'experienceRevision',
      'epistemicFocus',
      'protocolRevision',
      'predictedMetrics',
      'costTier',
    ];
    const reportPath = path.join(tmp, 'work', 'deliverables', 'executive-summary.md');

    for (const term of newBannedTerms) {
      fs.writeFileSync(reportPath, `# Executive Summary\n\nThis section leaks internal field ${term} to readers.\n`, 'utf8');
      const check = checkHumanDocs({ cwd: tmp, requireTopicDoc: false, checkDeliverables: true });
      assert.equal(check.ok, false, `Expected "${term}" to be blocked by checkHumanDocs`);
      assert.ok(check.violations.some((v) => v.rule === 'MACHINE_JARGON_FORBIDDEN'));
    }

    // Verify @res-synthesizer Stop gate catches leaked v1.3 jargon
    const synthSkill = `/plugins/${SLUG}/skills/${SLUG}-synthesizer/SKILL.md`;
    const synTx = writeWorkerTranscript(tmp, 'synth.jsonl', 'res-synthesizer', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: synthSkill } }] },
      { type: 'PLANNER_RESPONSE', content: 'SYNTHESIS_STATUS: READY_FOR_REVIEW — summary drafted.' },
    ]);
    const stopSyn = evaluateStopContract({
      conversationId: 't83-syn',
      transcriptPath: synTx,
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: false,
    });
    assert.equal(stopSyn.decision, 'continue');
    assert.match(stopSyn.reason, /MACHINE_JARGON_FORBIDDEN/);
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T84. End-to-end v1.3.0 multi-branch closed loop: recommend -> propose/freeze -> specialist runs -> auto-prune record-round -> replay -> lineage & plot -> strict cleanroom PASS', () => {
  const tmp = makeTmpDir('eureka-t84-');
  try {
    // 1. Initialize workspace + memory init alias + baselines
    assert.equal(runCli(LEDGER_CLI, ['project-init', '--cwd', tmp, '--mode', 'greenfield', '--domain', 'systems', '--topic', 'T1', '--json']).status, 0);
    assert.equal(runCli(LEDGER_CLI, ['memory', 'init', '--cwd', tmp, '--topic', 'T1', '--title', 'Tail-Latency Tailoring', '--json']).status, 0);
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'throughput_kops',
      higherIsBetter: true,
      oracleHeadroom: 45,
      baselines: [
        { slug: 'm0-fifo', name: 'M0 FIFO', role: 'anchor', repoUrl: 'https://github.com/org/fifo', commit: 'aaaa111', metrics: { throughput_kops: 120 } },
        { slug: 'sota-sched', name: 'Open SOTA Sched', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: 'bbbb222', metrics: { throughput_kops: 150 } },
      ],
    });
    initHumanDocs({ cwd: tmp, topic: 'T1' });

    // 2. Round 1: 3 diverse branches -> b2 wins, b3 archived as donor
    for (const [b, layer, op, mod, site, score] of [
      ['b1', 'L3', 'local_mutation', 'code-patch', 'batch-window', 145],
      ['b2', 'L2', 'simplify_replace', 'code-patch', 'lock-free-ring', 168],
      ['b3', 'L3', 'novel_exploration', 'config-override', 'numa-pinning', 155],
    ]) {
      evolutionPropose({
        cwd: tmp,
        topic: 'T1',
        round: 1,
        branch: b,
        layer,
        operator: op,
        modality: mod,
        site,
        parent: 'R0',
        hypothesis: `Test ${site}`,
        counterfactual: `No gain under single-thread load.`,
      });
      seedBranchArtifacts(tmp, {
        topic: 'T1',
        round: 1,
        branch: b,
        metricsObj: { throughput_kops: score, std: 2.0 },
        heavyFile: `${b}_trace.parquet`,
        heavyBytes: 16384,
      });
    }
    evolutionFreezeMatrix({ cwd: tmp, topic: 'T1', round: 1, mode: 'search', feedbackSummary: 'Orthogonal systems levers.' });

    const cliRec1 = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--round-mode',
      'search',
      '--contribution-type',
      'systems',
      '--winner',
      'b2',
      '--complementary',
      'b3',
      '--operator',
      'simplify_replace',
      '--site',
      'lock-free-ring',
      '--modality',
      'code-patch',
      '--beat-sota',
      'true',
      '--cost',
      '4/3',
      '--checklist-items',
      'p99TailLatency,throughputScaling',
      '--summary',
      'Lock-free ring beat SOTA throughput.',
      '--json',
    ]);
    assert.equal(cliRec1.status, 0, cliRec1.stderr);

    // 3. Round 2 (crossover with donor T1-r01-b3) & Round 3 (evidence inversion boundary)
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { throughput_kops: 176, std: 1.5 }, heavyFile: 'r2.bin' });
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      parent: 'r01',
      roundMode: 'search',
      contributionType: 'systems',
      winner: 'b1',
      operator: 'compatible_crossover',
      donors: ['T1-r01-b3'],
      site: 'lock-free-ring',
      modality: 'code-patch',
      beatSota: true,
      cost: '3/2',
      checklistItems: ['resourceOverhead'],
      summary: 'Combined lock-free ring with NUMA pinning.',
    });

    seedBranchArtifacts(tmp, { topic: 'T1', round: 3, branch: 'b1', metricsObj: { throughput_kops: 176, std: 1.2 }, heavyFile: 'r3.npz' });
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 3,
      parent: 'r02',
      roundMode: 'evidence',
      contributionType: 'systems',
      kind: 'stress',
      winner: 'b1',
      operator: 'local_mutation',
      site: 'lock-free-ring',
      modality: 'config-override',
      beatSota: true,
      cost: '1/1',
      checklistItems: ['inversionBoundary'],
      summary: 'Verified load-inversion boundary at 64 threads.',
    });

    // 4. Replay READY + export-lineage + plot_evolution.py + strict cleanroom & doc check
    const replay = memoryReplay({ cwd: tmp, topic: 'T1', budget: '5/1' });
    assert.equal(replay.status, 'READY');
    assert.equal(replay.automaticPromotion, false);

    const lineage = memoryExportLineage({ cwd: tmp, topic: 'T1' });
    assert.equal(lineage.candidatesCount, 5);

    const pyBin = detectPythonBin();
    const pyPlot = spawnSync(pyBin, [PLOT_SCRIPT, '--cwd', tmp, '--topic', 'T1', '--json'], {
      encoding: 'utf8',
      env: { ...process.env, EUREKA_DISABLE_MATPLOTLIB: '1' },
    });
    assert.equal(pyPlot.status, 0, pyPlot.stderr);

    const layout = checkWorkspaceLayout({ cwd: tmp, strict: true });
    assert.equal(layout.ok, true, JSON.stringify(layout.violations));

    const docs = checkHumanDocs({ cwd: tmp, topic: 'T1', checkDeliverables: true });
    assert.equal(docs.ok, true, JSON.stringify(docs.violations));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T85. [QA ISSUE-001] Non-numeric branch subdirectories (b_leftover, b_failed, b0, branch_x) blocked across lib-swarm-scope, prune-round, layout-check, and stop-gate', () => {
  const tmp = makeTmpDir('eureka-t85-');
  const stateDir = path.join(tmp, 'plugin-data');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = stateDir;
  try {
    seedTopicBaselines(tmp, 'T1');
    const specTx = writeWorkerTranscript(tmp, 'spec85.jsonl', 'res-specialist-1');

    // 1. lib-swarm-scope blocks non-canonical subdirs under methods/rXX/ and raw/, plus binary weights in methods/
    for (const badRel of [
      path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b_leftover', 'x.py'),
      path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b0', 'x.py'),
      path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'b_failed', 'metrics.json'),
      path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'model.pt'),
    ]) {
      const dec = checkSwarmOwnership({
        conversationId: 't85-spec',
        transcriptPath: specTx,
        filePath: badRel,
        cwd: tmp,
      });
      assert.equal(dec.allowed, false, `Expected "${badRel}" to be blocked`);
    }

    // 2. prune-round deletes b_leftover, b_failed, b0 alongside b1
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.84, std: 0.01 } });
    for (const stray of ['b_leftover', 'b_failed', 'b0']) {
      fs.mkdirSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', stray), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', stray, 'junk.py'), 'x = 1\n', 'utf8');
      fs.mkdirSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', stray), { recursive: true });
    }
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });
    for (const stray of ['b1', 'b_leftover', 'b_failed', 'b0']) {
      assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', stray)), false);
      assert.equal(fs.existsSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', stray)), false);
    }

    // 3. Re-planting `methods/r01/b_leftover` in sealed round fails BOTH layout-check AND stop-gate
    fs.mkdirSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b_leftover'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b_leftover', 'x.py'), 'x=1\n', 'utf8');
    const lc = checkWorkspaceLayout({ cwd: tmp });
    assert.equal(lc.ok, false);
    assert.ok(lc.violations.some((v) => v.rule === 'UNPRUNED_BRANCH_DIR' && v.path.endsWith('/b_leftover')));

    const evSkill = `/plugins/${SLUG}/skills/${SLUG}-evolver/SKILL.md`;
    const evTx = writeWorkerTranscript(tmp, 'ev85.jsonl', 'res-evolver', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: evSkill } }] },
      { type: 'PLANNER_RESPONSE', content: 'EVOLVE_DECISION: KEEP' },
    ]);
    const stopRes = evaluateStopContract({
      conversationId: 't85-ev',
      transcriptPath: evTx,
      cwd: tmp,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: false,
    });
    assert.equal(stopRes.decision, 'continue');
    assert.match(stopRes.reason, /UNPRUNED_BRANCH_DIR/);
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T86. [QA ISSUE-002] resource-steward-cli recommend-branches & allocate --shards auto natively support --workload light-eval', () => {
  const tmp = makeTmpDir('eureka-t86-');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', preset: 'standard' });
    const mockOneGpu = JSON.stringify({
      logicalCores: 16,
      cpuBusyPct: 20,
      totalRamGb: 64,
      availableRamGb: 32,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [{ index: 0, totalGb: 24, freeGb: 22, utilPct: 10 }],
    });
    const cliRec = runCli(
      STEWARD_CLI,
      ['recommend-branches', '--cwd', tmp, '--workload', 'light-eval', '--min-vram-gb', '12', '--json'],
      { EUREKA_MOCK_HARDWARE_JSON: mockOneGpu }
    );
    assert.equal(cliRec.status, 0, cliRec.stderr);
    assert.equal(JSON.parse(cliRec.stdout).recommendedBranches, 2);

    const alloc = allocateResources({
      cwd: tmp,
      round: 1,
      shards: 'auto',
      workload: 'light-eval',
      minVramGb: 12,
      mockHardware: JSON.parse(mockOneGpu),
    });
    assert.equal(alloc.ok, true);
    assert.equal(alloc.recommendedBranches, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T87. [QA ISSUE-003 & CSO-V13-03/04] plot_evolution.py (<=120 lines) supports custom topic IDs (sys-kv), multi-topic series isolation, and blocks mounted/sealed/protected --out-dir', () => {
  const tmp = makeTmpDir('eureka-t87-');
  try {
    const plotLines = fs.readFileSync(PLOT_SCRIPT, 'utf8').replace(/\r\n/g, '\n').trimEnd().split('\n');
    assert.ok(plotLines.length <= 120, `plot_evolution.py has ${plotLines.length} lines (must be <= 120)`);

    fs.mkdirSync(path.join(tmp, 'mounted-figs'), { recursive: true });
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1', mountData: 'mounted-figs' });
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [{ slug: 'sota', name: 'SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '1111111', metrics: { acc: 0.5 } }],
    });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.55, std: 0.01 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });
    memoryExportLineage({ cwd: tmp, topic: 'T1' }); // Writes evolution_series.json for T1!

    // Add second custom-slug topic `sys-kv` with distinct score 0.91
    assert.equal(runCli(LEDGER_CLI, ['memory', 'add-topic', '--cwd', tmp, '--topic', 'sys-kv', '--title', 'KV Cache Tail', '--json']).status, 0);
    memoryLockBaselines({
      cwd: tmp,
      topic: 'sys-kv',
      primaryMetricKey: 'hit_rate',
      baselines: [{ slug: 'sota-kv', name: 'SOTA KV', role: 'open-sota', repoUrl: 'https://github.com/org/kv', commit: '2222222', metrics: { hit_rate: 0.88 } }],
    });
    seedBranchArtifacts(tmp, { topic: 'sys-kv', round: 1, branch: 'b1', metricsObj: { hit_rate: 0.91, std: 0.01 } });
    memoryRecordRound({ cwd: tmp, topic: 'sys-kv', round: 1, winner: 'b1', site: 'ring', modality: 'code-patch', beatSota: true });

    const pyBin = detectPythonBin();
    const okPy = spawnSync(
      pyBin,
      [PLOT_SCRIPT, '--cwd', tmp, '--topic', 'sys-kv', '--out-dir', 'work/experiments/sys-kv/figures', '--json'],
      { encoding: 'utf8', env: { ...process.env, EUREKA_DISABLE_MATPLOTLIB: '1' } }
    );
    assert.equal(okPy.status, 0, okPy.stderr);
    const svg = fs.readFileSync(path.join(tmp, 'work', 'experiments', 'sys-kv', 'figures', 'evolution_overview.svg'), 'utf8');
    // Must render sys-kv's title & SOTA (0.88), NOT T1's stale evolution_series.json (0.5)!
    assert.match(svg, /KV Cache Tail/);
    assert.match(svg, /0\.88/);

    // Protected --out-dir targets MUST fail closed
    for (const forbiddenOut of [
      'mounted-figs/out',
      'work/data/figs',
      'work/topics/T1/methods/r01',
      'work/experiments/T1/r01/artifacts',
      'work/experiments/T1/r01/raw',
      '.eureka-research-swarm/figs',
    ]) {
      const bad = spawnSync(pyBin, [PLOT_SCRIPT, '--cwd', tmp, '--topic', 'sys-kv', '--out-dir', forbiddenOut], {
        encoding: 'utf8',
        env: { ...process.env, EUREKA_DISABLE_MATPLOTLIB: '1' },
      });
      assert.notEqual(bad.status, 0, `Expected --out-dir "${forbiddenOut}" to be rejected`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T88. [Security · CSO-V13-01] Omitting --winner auto-promotes sole branch b1, blocks >=2 branches with MISSING_WINNER_BRANCH, and winner=none never crowns empty directory as champion', () => {
  const tmp = makeTmpDir('eureka-t88-');
  try {
    seedTopicBaselines(tmp, 'T1');

    // 1. Single branch b1 WITHOUT --winner -> auto-promotes b1 source & metrics and crowns r01 as champion
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', codeText: 'def sole_winner(): return 42\n', metricsObj: { acc: 0.84, std: 0.01 } });
    const r1 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 1,
      site: 'sole-branch',
      modality: 'code-patch',
      beatSota: true,
      summary: 'Sole branch auto-selected.',
    });
    assert.equal(r1.champion.roundId, 'r01');
    assert.equal(r1.champion.primaryMetric, 0.84);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'solver.py')), true);

    // 2. Two branches b1 & b2 WITHOUT --winner -> throws MISSING_WINNER_BRANCH without deleting either branch!
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { acc: 0.82 } });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b2', metricsObj: { acc: 0.86 } });
    assert.throws(
      () => memoryRecordRound({ cwd: tmp, topic: 'T1', round: 2, parent: 'r01', site: 'multi', modality: 'code-patch', beatSota: true }),
      (err) => err.code === 'MISSING_WINNER_BRANCH'
    );
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 2 }),
      (err) => err.code === 'MISSING_WINNER_BRANCH'
    );
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r02', 'b2', 'solver.py')), true);

    // 3. Explicit winner: 'none' prunes branches cleanly and preserves r01 as champion
    const r2 = memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 2,
      parent: 'r01',
      winner: 'none',
      site: 'multi',
      modality: 'code-patch',
      beatSota: false,
      metrics: { acc: 0.79 },
      summary: 'All branches rejected.',
    });
    assert.equal(r2.champion.roundId, 'r01');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T89. [Security · CSO-V13-02] Anti-envelope guard blocks on-disk raw/metrics.json perSampleEnvelope (boolean & string) even when masked by CLI --metrics, in prune-round, and in layout-check', () => {
  const tmp = makeTmpDir('eureka-t89-');
  try {
    seedTopicBaselines(tmp, 'T1');

    // 1. prune-round blocks branch metrics containing string "true" envelope marker
    seedBranchArtifacts(tmp, {
      topic: 'T1',
      round: 1,
      branch: 'b1',
      metricsObj: { acc: 0.91, perSampleEnvelope: 'true' },
    });
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1' }),
      (err) => err.code === 'POST_HOC_ENVELOPE_FORBIDDEN'
    );
    fs.rmSync(path.join(tmp, 'work', 'experiments', 'T1', 'r01'), { recursive: true, force: true });
    fs.rmSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01'), { recursive: true, force: true });

    // 2. Top-level on-disk raw/metrics.json with perSampleEnvelope: true CANNOT be masked by clean CLI --metrics!
    const rawDir = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw');
    fs.mkdirSync(rawDir, { recursive: true });
    atomicWriteJson(path.join(rawDir, 'metrics.json'), { acc: 0.93, perSampleEnvelope: true });

    const maskedCli = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmp,
      '--topic',
      'T1',
      '--round',
      '1',
      '--site',
      'qk-norm',
      '--modality',
      'code-patch',
      '--beat-sota',
      'true',
      '--metrics',
      '{"acc":0.93}',
      '--json',
    ]);
    assert.equal(maskedCli.status, 2);
    assert.equal(JSON.parse(maskedCli.stdout).code, 'POST_HOC_ENVELOPE_FORBIDDEN');

    // 3. checkWorkspaceLayout catches tampered raw/metrics.json
    const lc = checkWorkspaceLayout({ cwd: tmp, strict: true });
    assert.equal(lc.ok, false);
    assert.ok(lc.violations.some((v) => v.rule === 'POST_HOC_ENVELOPE_FORBIDDEN'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T90. [Security · CSO-V13-03] Bidirectional segment-aware protected-path guard blocks ancestor mounts, avoids T10/T1 false positives, guards export-lineage --out-dir, and blocks external/symlink replay evidenceRefs', () => {
  const tmp = makeTmpDir('eureka-t90-');
  const outsideDir = makeTmpDir('eureka-t90-outside-');
  try {
    const extSecret = path.join(outsideDir, 'secret.json');
    fs.writeFileSync(extSecret, '{"ok":true}\n', 'utf8');

    // 1. mountedReadOnlyPaths = ["work/topics/T10"] MUST NOT false-positive block T1; ["work/topics"] MUST block T1!
    fs.mkdirSync(path.join(tmp, 'work', 'topics', 'T10'), { recursive: true });
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1' });
    const projFile = path.join(tmp, `.${SLUG}`, 'project.json');
    const proj = JSON.parse(fs.readFileSync(projFile, 'utf8'));
    proj.mountedReadOnlyPaths = ['work/topics/T10'];
    atomicWriteJson(projFile, proj);
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [{ slug: 'sota', name: 'SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '1111111', metrics: { acc: 0.8 } }],
    });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.83 } });
    const okPrune = pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'b1' });
    assert.equal(okPrune.ok, true);

    // Ancestor mount "work/topics" blocks pruneRound on r02
    proj.mountedReadOnlyPaths = ['work/topics'];
    atomicWriteJson(projFile, proj);
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { acc: 0.84 } });
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 2, winner: 'b1' }),
      (err) => err.code === 'NEVER_TOUCH_MOUNTED_READONLY'
    );
    proj.mountedReadOnlyPaths = ['work/topics/T10'];
    atomicWriteJson(projFile, proj);

    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 1, site: 's1', modality: 'code-patch', beatSota: true, metrics: { acc: 0.83 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 2, parent: 'r01', winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });
    seedBranchArtifacts(tmp, { topic: 'T1', round: 3, branch: 'b1', metricsObj: { acc: 0.85 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 3, parent: 'r02', winner: 'b1', site: 's1', modality: 'code-patch', beatSota: true });

    // 2. memoryExportLineage rejects mounted, sealed, data, raw, and hidden control --out-dir
    for (const [badOut, expectedCode] of [
      ['work/topics/T10/out', 'NEVER_TOUCH_MOUNTED_READONLY'],
      ['work/topics/T1/methods/r01', 'ROUND_ALREADY_SEALED'],
      ['work/experiments/T1/r01/artifacts', 'ROUND_ALREADY_SEALED'],
      ['work/data/out', 'PROTECTED_EXPORT_OUT_DIR'],
      ['work/experiments/T1/r01/raw', 'PROTECTED_EXPORT_OUT_DIR'],
      [`.${SLUG}/out`, 'PROTECTED_EXPORT_OUT_DIR'],
    ]) {
      assert.throws(
        () => memoryExportLineage({ cwd: tmp, topic: 'T1', outDir: badOut }),
        (err) => err.code === expectedCode,
        `Expected ${badOut} to throw ${expectedCode}`
      );
    }

    // 3. memoryReplay blocks host-outside evidenceRefs (`OUTSIDE_WORKSPACE_PATH`)
    fs.appendFileSync(
      eventsFilePath(tmp, 'T1'),
      JSON.stringify({
        eventId: 'T1-r04-b1',
        round: 4,
        roundId: 'r04',
        source: 'real',
        status: 'completed',
        score: 0.86,
        costNum: '1',
        costDen: '1',
        evidenceRefs: [extSecret],
      }) + '\n',
      'utf8'
    );
    assert.throws(
      () => memoryReplay({ cwd: tmp, topic: 'T1' }),
      (err) => err.code === 'OUTSIDE_WORKSPACE_PATH'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('T91. [Security · CSO-V13-04] Hard Kernel Invariants protect .eureka-research-swarm/{memory,ledger.jsonl,ownership.json,custom-skills,budget.json} even without ownership.json', () => {
  const tmp = makeTmpDir('eureka-t91-');
  const stateDir = path.join(tmp, 'plugin-data');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = stateDir;
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', topic: 'T1' });
    fs.rmSync(path.join(tmp, `.${SLUG}`, 'ownership.json'), { force: true });
    assert.equal(fs.existsSync(path.join(tmp, `.${SLUG}`, 'ownership.json')), false);

    const specTx = writeWorkerTranscript(tmp, 'spec91.jsonl', 'res-specialist-1');
    const evolverTx = writeWorkerTranscript(tmp, 'ev91.jsonl', 'res-evolver');
    const foundryTx = writeWorkerTranscript(tmp, 'fn91.jsonl', 'role-foundry');
    const schedTx = writeWorkerTranscript(tmp, 'sc91.jsonl', 'res-scheduler');

    for (const protectedRel of [
      `.${SLUG}/memory/topics/T1/donors/T1-r01-b2/solver.py`,
      `.${SLUG}/memory/topics/T1/experience-board.md`,
      `.${SLUG}/memory/topics/T1/events.jsonl`,
      `.${SLUG}/ledger.jsonl`,
      `.${SLUG}/ownership.json`,
      `.${SLUG}/custom-skills/ext-pwn/SKILL.md`,
      `.${SLUG}/budget.json`,
    ]) {
      const dec = checkSwarmOwnership({
        conversationId: 't91-spec',
        transcriptPath: specTx,
        filePath: path.join(tmp, protectedRel),
        cwd: tmp,
      });
      assert.equal(dec.allowed, false, `Expected @res-specialist-1 to be blocked from "${protectedRel}"`);
    }

    // Legitimate role owners remain allowed
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't91-ev',
        transcriptPath: evolverTx,
        filePath: path.join(tmp, `.${SLUG}`, 'memory', 'topics', 'T1', 'experience-board.md'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't91-fn',
        transcriptPath: foundryTx,
        filePath: path.join(tmp, `.${SLUG}`, 'ownership.json'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't91-sc',
        transcriptPath: schedTx,
        filePath: path.join(tmp, `.${SLUG}`, 'resource-state.json'),
        cwd: tmp,
      }).allowed,
      true
    );
    // @res-evolver cannot forge ownership.json
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't91-ev',
        transcriptPath: evolverTx,
        filePath: path.join(tmp, `.${SLUG}`, 'ownership.json'),
        cwd: tmp,
      }).allowed,
      false
    );
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T92. [Security & Rigor · ISSUE-004 & CSO-V13-05/06/07] Bounded 64-digit BigInt rationals, CSV formula-injection escaping, devRounds-only same-group replay attribution, and SUCCEEDED topic sealing', () => {
  const tmp = makeTmpDir('eureka-t92-');
  try {
    // 1. CSO-V13-05: >64-digit string rejected; >310-digit coprime BigInt ratio stays finite non-NaN
    assert.throws(
      () => parseRationalBigInt('9'.repeat(65) + '/1'),
      (err) => err.code === 'INVALID_COST_RATIONAL'
    );
    const hugeNum = 10n ** 320n * 3n;
    const hugeDen = 10n ** 320n * 2n + 1n;
    const reducedHuge = reduceRationalBigInt(hugeNum, hugeDen);
    assert.equal(Number.isFinite(reducedHuge.floatVal), true);
    assert.ok(Math.abs(reducedHuge.floatVal - 1.5) < 1e-6);

    // 2. ISSUE-004 & CSO-V13-06/07: Replay skips R03(correction) calibration jump & R05(val holdout), CSV neutralizes formulas, SUCCEEDED seals topic
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', csDomain: 'theory', topic: 'T1', roundsPerTopic: 5 });
    memoryLockBaselines({
      cwd: tmp,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [{ slug: 'sota', name: 'SOTA', role: 'open-sota', repoUrl: 'https://github.com/org/sota', commit: '1111111', metrics: { acc: 0.70 } }],
    });

    // R01 (g1, search): local_mutation +0.02 -> 0.72
    seedBranchArtifacts(tmp, { topic: 'T1', round: 1, branch: 'b1', metricsObj: { acc: 0.72 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 1, roundMode: 'search', winner: 'b1', operator: 'local_mutation', site: 's1', modality: 'code-patch', beatSota: false, summary: '=CMD|" /C calc"!A0' });

    // R02 (g1, search): simplify_replace +0.05 -> 0.77
    seedBranchArtifacts(tmp, { topic: 'T1', round: 2, branch: 'b1', metricsObj: { acc: 0.77 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 2, parent: 'r01', roundMode: 'search', winner: 'b1', operator: 'simplify_replace', site: 's1', modality: 'config-override', beatSota: false, summary: '+SUM(A1:A2)' });

    // R03 (g2, correction): protocol fix jumps raw metric to 0.95 (novel_exploration) — MUST NOT be credited as +0.18 operator gain!
    seedBranchArtifacts(tmp, { topic: 'T1', round: 3, branch: 'b1', metricsObj: { acc: 0.95 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 3, parent: 'r02', roundMode: 'correction', winner: 'b1', operator: 'novel_exploration', site: 'harness', modality: 'code-patch', beatSota: true });

    // R04 (g2, search, in devRounds): local_mutation 0.96 vs g2 anchor 0.95 -> true delta +0.01
    seedBranchArtifacts(tmp, { topic: 'T1', round: 4, branch: 'b1', metricsObj: { acc: 0.96 } });
    memoryRecordRound({ cwd: tmp, topic: 'T1', round: 4, parent: 'r03', roundMode: 'search', winner: 'b1', operator: 'local_mutation', site: 's2', modality: 'code-patch', beatSota: true });

    // R05 (g2, search, holdout valRound!): compatible_crossover 0.99 — MUST NOT leak into rankedBuckets!
    seedBranchArtifacts(tmp, { topic: 'T1', round: 5, branch: 'b1', metricsObj: { acc: 0.99 } });
    memoryRecordRound({
      cwd: tmp,
      topic: 'T1',
      round: 5,
      parent: 'r04',
      roundMode: 'search',
      contributionType: 'theory',
      winner: 'b1',
      operator: 'compatible_crossover',
      site: 's2',
      modality: 'code-patch',
      beatSota: true,
      checklistItems: ['formalProofOrCounterexample', 'assumptionTightness'],
    });

    const rep = memoryReplay({ cwd: tmp, topic: 'T1' });
    assert.equal(rep.status, 'READY');
    assert.deepEqual(rep.temporalSplit.developmentRounds, [1, 2, 3, 4]);
    assert.deepEqual(rep.temporalSplit.validationRounds, [5]);
    // Neither R03(novel_exploration correction) nor R05(compatible_crossover holdout) appears in rankedBuckets; R02(simplify_replace +0.05) wins!
    assert.equal(rep.rankedBuckets.some((b) => b.operator === 'novel_exploration'), false);
    assert.equal(rep.rankedBuckets.some((b) => b.operator === 'compatible_crossover'), false);
    assert.match(rep.rankedBuckets[0].bucketKey, /simplify_replace/);
    assert.equal(rep.validationHoldout.balanced_complement.bestScore, 0.99);

    // CSO-V13-06: CSV formula injection neutralized with leading apostrophe
    const exp = memoryExportLineage({ cwd: tmp, topic: 'T1' });
    const csvText = fs.readFileSync(path.join(tmp, exp.csvPath), 'utf8');
    assert.match(csvText, /"'=CMD\|"" \/C calc""!A0"/);
    assert.match(csvText, /"'\+SUM\(A1:A2\)"/);

    // CSO-V13-07: SUCCEEDED topic seals `work/topics/T1` & blocks further proposals/pruning
    fs.mkdirSync(path.join(tmp, 'work', 'literature'), { recursive: true });
    const novFile = 'work/literature/T1-nov.md';
    fs.writeFileSync(
      path.join(tmp, novFile),
      '# Novelty\n| A | B | C | D |\n|---|---|---|---|\n| X | arXiv:2401.00001 | p | d |\n| Y | STOC 2024 | p | d |\n| Z | 10.1145/1.2 | p | d |\nNon-overlap rationale: tight bound.\n',
      'utf8'
    );
    checkNoveltyAudit({ cwd: tmp, topic: 'T1', stage: 'final', file: novFile, status: 'CLEAR' });
    const conc = memoryConcludeTopic({ cwd: tmp, topic: 'T1', reproPassed: true, noveltyClear: true });
    assert.equal(conc.verdict, 'SUCCEEDED');
    assert.ok(conc.sealedPaths.includes('work/topics/T1'));

    assert.throws(
      () => evolutionPropose({ cwd: tmp, topic: 'T1', round: 1, branch: 'b1', site: 's1', hypothesis: 'late' }),
      (err) => err.code === 'TOPIC_ALREADY_CONCLUDED'
    );
    assert.throws(
      () => pruneRound({ cwd: tmp, topic: 'T1', round: 1, winner: 'none' }),
      (err) => err.code === 'TOPIC_ALREADY_CONCLUDED'
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T93. [QA ISSUE-005 & CSO Anti-Bypass] Idempotent 2-step prune-round -> memory record-round preserves winner, donors, and branch scores (with or without matrix) while blocking forged branches-summary.json', () => {
  const tmpA = makeTmpDir('eureka-t93-a-');
  const tmpB = makeTmpDir('eureka-t93-b-');
  const tmpC = makeTmpDir('eureka-t93-c-');
  try {
    // Scenario A: Matrix-less round (e.g. evidence/correction) -> prune-round first -> record-round succeeds idempotently!
    seedTopicBaselines(tmpA, 'T1');
    seedBranchArtifacts(tmpA, { topic: 'T1', round: 1, branch: 'b1', codeText: 'a = 1\n', metricsObj: { acc: 0.75 } });
    const cliPruneA = runCli(STEWARD_CLI, ['prune-round', '--cwd', tmpA, '--topic', 'T1', '--round', '1', '--winner', 'b1', '--json']);
    assert.equal(cliPruneA.status, 0, cliPruneA.stderr);
    const cliRecA = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmpA,
      '--topic',
      'T1',
      '--round',
      '1',
      '--round-mode',
      'evidence',
      '--winner',
      'b1',
      '--site',
      's1',
      '--beat-sota',
      'false',
      '--metrics',
      '{"acc":0.75}',
      '--json',
    ]);
    assert.equal(cliRecA.status, 0, cliRecA.stderr);
    assert.equal(fs.existsSync(path.join(tmpA, 'work', 'topics', 'T1', 'methods', 'r01', 'solver.py')), true);

    // Scenario B: Matrix search round -> prune-round (--winner b2 --complementary b3) -> record-round preserves donors/T1-r01-b3 AND non-winner primaryMetric!
    seedTopicBaselines(tmpB, 'T1');
    evolutionPropose({ cwd: tmpB, topic: 'T1', round: 1, branch: 'b1', operator: 'local_mutation', modality: 'code-plugin', site: 's1', hypothesis: 'h1' });
    evolutionPropose({ cwd: tmpB, topic: 'T1', round: 1, branch: 'b2', operator: 'simplify_replace', modality: 'code-plugin', site: 's2', hypothesis: 'h2' });
    evolutionPropose({ cwd: tmpB, topic: 'T1', round: 1, branch: 'b3', operator: 'compatible_crossover', modality: 'data-pipeline', site: 's3', hypothesis: 'h3' });
    evolutionFreezeMatrix({ cwd: tmpB, topic: 'T1', round: 1, mode: 'search', waves: 1 });
    seedBranchArtifacts(tmpB, { topic: 'T1', round: 1, branch: 'b1', codeText: 'x = 1\n', metricsObj: { acc: 0.74 } });
    seedBranchArtifacts(tmpB, { topic: 'T1', round: 1, branch: 'b2', codeText: 'x = 2\n', metricsObj: { acc: 0.84 } });
    seedBranchArtifacts(tmpB, { topic: 'T1', round: 1, branch: 'b3', codeText: 'x = 3\n', metricsObj: { acc: 0.79 } });

    const cliPruneB = runCli(STEWARD_CLI, [
      'prune-round',
      '--cwd',
      tmpB,
      '--topic',
      'T1',
      '--round',
      '1',
      '--winner',
      'b2',
      '--complementary',
      'b3',
      '--json',
    ]);
    assert.equal(cliPruneB.status, 0, cliPruneB.stderr);

    const cliRecB = runCli(LEDGER_CLI, [
      'memory',
      'record-round',
      '--cwd',
      tmpB,
      '--topic',
      'T1',
      '--round',
      '1',
      '--round-mode',
      'search',
      '--winner',
      'b2',
      '--complementary',
      'b3',
      '--site',
      's2',
      '--beat-sota',
      'true',
      '--metrics',
      '{"acc":0.84}',
      '--json',
    ]);
    assert.equal(cliRecB.status, 0, cliRecB.stderr);

    // Donor code `solver.py` ("x = 3\n") MUST remain intact inside donors/T1-r01-b3!
    const donorSolver = path.join(donorsRootDirPath(tmpB, 'T1'), 'T1-r01-b3', 'solver.py');
    assert.equal(fs.existsSync(donorSolver), true);
    assert.equal(fs.readFileSync(donorSolver, 'utf8'), 'x = 3\n');

    // candidates.jsonl MUST retain real primaryMetric for eliminated b1 (0.74), winner b2 (0.84), and complementary b3 (0.79)!
    const cands = fs.readFileSync(candidatesFilePath(tmpB, 'T1'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(cands.find((c) => c.branchId === 'b1').primaryMetric, 0.74);
    assert.equal(cands.find((c) => c.branchId === 'b2').primaryMetric, 0.84);
    assert.equal(cands.find((c) => c.branchId === 'b3').primaryMetric, 0.79);

    // Scenario C: Forged `branches-summary.json` smuggling `perSampleEnvelope` or subsampled `n_test` is hard-blocked!
    seedTopicBaselines(tmpC, 'T1', { canonicalTestCount: 200, canonicalTestIdsSha256: 'deadbeef12345678' });
    const rawC = path.join(tmpC, 'work', 'experiments', 'T1', 'r01', 'raw');
    fs.mkdirSync(rawC, { recursive: true });
    atomicWriteJson(path.join(rawC, 'branches-summary.json'), {
      schemaVersion: '1.3',
      topicId: 'T1',
      round: 1,
      roundId: 'r01',
      winner: 'b1',
      complementary: [],
      branches: [
        { branchId: 'b1', primaryMetric: 0.92, metrics: { acc: 0.92, n_test: 200, test_ids_sha256: 'deadbeef12345678', perSampleEnvelope: 'true' } },
      ],
    });
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmpC,
          topic: 'T1',
          round: 1,
          winner: 'b1',
          site: 's1',
          modality: 'code-patch',
          beatSota: true,
          metrics: { acc: 0.92, n_test: 200, test_ids_sha256: 'deadbeef12345678' },
        }),
      (err) => err.code === 'POST_HOC_ENVELOPE_FORBIDDEN'
    );
    assert.equal(checkWorkspaceLayout({ cwd: tmpC }).ok, false);

    // Subsampled `n_test: 150` inside `branches-summary.json` also blocked even if CLI `--metrics` passes `n_test: 200`!
    atomicWriteJson(path.join(rawC, 'branches-summary.json'), {
      schemaVersion: '1.3',
      topicId: 'T1',
      round: 1,
      roundId: 'r01',
      winner: 'b1',
      complementary: [],
      branches: [
        { branchId: 'b1', primaryMetric: 0.92, metrics: { acc: 0.92, n_test: 150, test_ids_sha256: 'deadbeef12345678' } },
      ],
    });
    assert.throws(
      () =>
        memoryRecordRound({
          cwd: tmpC,
          topic: 'T1',
          round: 1,
          winner: 'b1',
          site: 's1',
          modality: 'code-patch',
          beatSota: true,
          metrics: { acc: 0.92, n_test: 200, test_ids_sha256: 'deadbeef12345678' },
        }),
      (err) => err.code === 'TEST_SAMPLE_COUNT_MISMATCH'
    );
  } finally {
    fs.rmSync(tmpA, { recursive: true, force: true });
    fs.rmSync(tmpB, { recursive: true, force: true });
    fs.rmSync(tmpC, { recursive: true, force: true });
  }
});
