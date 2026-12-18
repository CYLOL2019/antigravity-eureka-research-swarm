import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';

import { verifySpecialistEmpiricalArtifacts } from '../plugin/hooks/lib-evidence-policy.mjs';
import { encodeStopDecision } from '../plugin/hooks/lib-hook-adapter.mjs';
import {
  SWARM_CLUSTER_ACTIVE_DIRECTIVE,
  appendBoardMessageUnlocked,
  boardDirPath,
  readAllMessages,
  readBoardMeta,
  readBoardRoster,
  withBoardLock,
  writeBoardRoster,
} from '../plugin/hooks/lib-board-store.mjs';
import {
  drainReactorPendingTurns,
  executeSingleWorkerTurnIfPending,
} from '../plugin/hooks/lib-swarm-reactor.mjs';
import {
  atomicWriteJson,
  checkSwarmOwnership,
  pluginSlug,
} from '../plugin/hooks/lib-swarm-scope.mjs';
import {
  commitCliAcceptedPathsSafe,
  normalizeCliAcceptedPaths,
} from '../plugin/hooks/lib-workspace-layout.mjs';
import {
  capturePreTurnSnapshot,
  commitAcceptedWorkspaceState,
  guardsDir,
  readAcceptedWorkspaceState,
  verifyAndRollbackPostTurn,
} from '../plugin/hooks/lib-worktree-guard.mjs';
import { evaluatePreBashGuard } from '../plugin/hooks/pre-tool-bash.mjs';
import {
  initHumanDocs,
  initProjectWorkspace,
  memoryExportLineage,
  memoryLockBaselines,
  memoryRecordRound,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';
import {
  handlePostMessage,
  handleSwarmAction,
  handleSwarmWait,
} from '../plugin/hooks/swarm-mcp-server.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = pluginSlug();
const PRE_WRITE_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-write.mjs');
const PRE_BASH_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-bash.mjs');
const STOP_GATE_HOOK = path.join(PLUGIN_DIR, 'hooks', 'stop-gate.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');

const SAVED_ENV_KEYS = [
  'SWARM_STATE_ROOT',
  'EUREKA_USER_HOME',
  'EUREKA_WISDOM_DIR',
  'EUREKA_DISABLE_DETACHED_REACTOR',
  'EUREKA_MOCK_RUNNERS_JSON',
  'EUREKA_MOCK_BIN_DIR',
  'EUREKA_SWARM_ROLE',
  'EUREKA_SWARM_WORKER_MODE',
  'EUREKA_SWARM_CWD',
  'EUREKA_SWARM_MAIN_ROOT',
  'EUREKA_SWARM_ACTIVE',
  'EUREKA_SWARM_TURN_TOKEN',
  'EUREKA_SWARM_SESSION_ID',
  'EUREKA_SWARM_BOARD_DIR',
  'EUREKA_SWARM_RUNNER',
  'PLUGIN_ROOT',
];

function makeSandbox(prefix) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const ws = path.join(root, 'ws');
  const state = path.join(root, 'state');
  const home = path.join(root, 'home');
  fs.mkdirSync(ws, { recursive: true });
  fs.mkdirSync(state, { recursive: true });
  fs.mkdirSync(home, { recursive: true });

  const prevEnv = {};
  for (const k of SAVED_ENV_KEYS) {
    prevEnv[k] = process.env[k];
    delete process.env[k];
  }

  process.env.SWARM_STATE_ROOT = state;
  process.env.EUREKA_USER_HOME = home;
  process.env.EUREKA_WISDOM_DIR = path.join(home, `.${SLUG}`, 'wisdom');
  process.env.EUREKA_DISABLE_DETACHED_REACTOR = '1';
  process.env.PLUGIN_ROOT = PLUGIN_DIR;

  const restoreEnv = () => {
    for (const k of SAVED_ENV_KEYS) {
      if (prevEnv[k] === undefined) delete process.env[k];
      else process.env[k] = prevEnv[k];
    }
  };

  const cleanup = () => {
    restoreEnv();
    try {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 80 });
    } catch {
      /* best-effort Windows cleanup */
    }
  };

  return { root, ws, state, home, cleanup, restoreEnv };
}

function runHookProcess(scriptPath, args, stdinObj, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv };
  for (const [k, v] of Object.entries(extraEnv)) {
    if (v === undefined || v === null) delete env[k];
  }
  return spawnSync(process.execPath, [scriptPath, ...args], {
    input: typeof stdinObj === 'string' ? stdinObj : JSON.stringify(stdinObj),
    env,
    encoding: 'utf8',
    windowsHide: true,
  });
}

function readLocalDiagIncidents(wsDir) {
  const stateFile = path.join(wsDir, `.${SLUG}`, 'diagnostics', 'state.json');
  if (!fs.existsSync(stateFile)) return [];
  const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  return Object.values(parsed.incidents || {});
}

function sha256Hex(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

// ============================================================================
// T271. T16 Kickoff Reproduction (Mode B Subagent & Mode A CLI)
// ============================================================================

test('T271. [v2.8.1 T16 Kickoff Repro] Mode B subagent & Mode A CLI @res-controller kickoff turns anchor project-init + doc init in accepted-trees with 0 preservedConflictFiles, 0 rolledBackFiles, and 0 AMBIGUOUS_ATTRIBUTION_PRESERVED incidents', async () => {
  const sb = makeSandbox('eureka-t271-kickoff-');
  try {
    // --- Sub-case 1: Mode B (`subagent`) @res-controller turn ---
    const wsB = path.join(sb.root, 'ws-mode-b');
    fs.mkdirSync(wsB, { recursive: true });
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';

    const dispB = handleSwarmAction({
      action: 'dispatch',
      cwd: wsB,
      message: 'Initialize T16 kickoff brief with requireKickoff=true and report KICKOFF_READY.',
      spawnReactorInProcess: false,
    });
    assert.equal(dispB.ok, true);

    const rosterBeforeB = readBoardRoster(boardDirPath(wsB, SLUG));
    const ctrlMemberB = rosterBeforeB.members['res-controller'];
    assert.equal(ctrlMemberB.executionMode, 'subagent');
    assert.ok(ctrlMemberB?.activeSnapshotId, 'Expected active pre-turn snapshot on Mode-B res-controller');

    initProjectWorkspace({
      cwd: wsB,
      mode: 'greenfield',
      domain: 'ai-ml',
      preset: 'standard',
      roundsPerTopic: 10,
      topic: 'T16',
      title: 'T16 Robust Calibration Benchmark',
      requireKickoff: true,
      interactionMode: 'interactive',
    });
    initHumanDocs({
      cwd: wsB,
      topic: 'T16',
    });
    fs.writeFileSync(
      path.join(wsB, 'work', 'PORTFOLIO.md'),
      '# Kickoff Portfolio (T16)\n\n## Active Route\n- Topic T16: Calibrated uncertainty under covariate shift.\n',
      'utf8'
    );

    const postB = handlePostMessage({
      cwd: wsB,
      as: 'res-controller',
      instanceId: ctrlMemberB.instanceId,
      turnId: ctrlMemberB.activeTurnId,
      text: '@user-liaison KICKOFF_READY — CONTROLLER_STATUS: AWAITING_USER (work/PORTFOLIO.md initialized for T16 approval).',
    });
    assert.equal(postB.ok, true, JSON.stringify(postB));
    assert.deepEqual(postB.preservedConflictFiles || [], []);
    assert.equal(fs.existsSync(path.join(wsB, 'work', 'PORTFOLIO.md')), true);
    assert.equal(fs.existsSync(path.join(wsB, 'work', 'data', 'DATA_PROFILE.md')), true);
    assert.equal(fs.existsSync(path.join(wsB, 'work', 'topics', 'T16', 'TOPIC.md')), true);

    const acceptedB = readAcceptedWorkspaceState(wsB, SLUG);
    assert.ok(Object.hasOwn(acceptedB.files, 'work/PORTFOLIO.md'));
    assert.ok(Object.hasOwn(acceptedB.files, 'work/data/DATA_PROFILE.md'));
    assert.ok(Object.hasOwn(acceptedB.files, 'work/topics/T16/TOPIC.md'));
    assert.ok(Object.hasOwn(acceptedB.files, `.${SLUG}/project.json`));

    const diagB = readLocalDiagIncidents(wsB).filter((inc) => inc.code === 'AMBIGUOUS_ATTRIBUTION_PRESERVED');
    assert.equal(diagB.length, 0, `Expected 0 AMBIGUOUS_ATTRIBUTION_PRESERVED in Mode B, got: ${JSON.stringify(diagB)}`);

    // --- Sub-case 2: Mode A (`cli`) @res-controller turn via CLI subprocesses ---
    const wsA = path.join(sb.root, 'ws-mode-a');
    fs.mkdirSync(wsA, { recursive: true });
    const mockCtrlScript = path.join(sb.root, 'mock-claude-ctrl.mjs');
    fs.writeFileSync(
      mockCtrlScript,
      [
        "import { execFileSync } from 'node:child_process';",
        "import * as fs from 'node:fs';",
        "import * as path from 'node:path';",
        'fs.readFileSync(0, "utf8");',
        'const ws = process.env.EUREKA_SWARM_CWD || process.cwd();',
        `const ledgerCli = ${JSON.stringify(LEDGER_CLI)};`,
        'execFileSync(process.execPath, [',
        '  ledgerCli, "project-init", "--cwd", ws, "--mode", "greenfield", "--domain", "ai-ml",',
        '  "--preset", "standard", "--topic", "T16", "--title", "T16 CLI Kickoff",',
        '  "--require-kickoff", "--interaction-mode", "interactive", "--json"',
        '], { stdio: "pipe" });',
        'execFileSync(process.execPath, [',
        '  ledgerCli, "doc", "init", "--cwd", ws, "--topic", "T16", "--json"',
        '], { stdio: "pipe" });',
        'fs.writeFileSync(path.join(ws, "work", "PORTFOLIO.md"), "# Kickoff Portfolio (T16 CLI)\\n\\n- Active route T16 ready.\\n", "utf8");',
        'process.stdout.write(JSON.stringify({',
        '  type: "result",',
        '  session_id: "claude-ctrl-t271",',
        '  result: "@user-liaison KICKOFF_READY — CONTROLLER_STATUS: AWAITING_USER (T16 CLI kickoff ready)."',
        '}));',
      ].join('\n'),
      'utf8'
    );
    process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({ claude: mockCtrlScript });

    const preSnapA = capturePreTurnSnapshot({
      cwd: wsA,
      role: 'res-controller',
      turnId: 'manual-verify-a',
      executionSource: 'cli-test',
    });
    const dispA = handleSwarmAction({
      action: 'dispatch',
      cwd: wsA,
      message: 'Initialize T16 kickoff brief in Mode A CLI.',
      spawnReactorInProcess: false,
    });
    assert.equal(dispA.ok, true);
    assert.equal(readBoardRoster(boardDirPath(wsA, SLUG)).members['res-controller'].executionMode, 'cli');

    await drainReactorPendingTurns({ cwd: wsA });

    const postVerifyA = verifyAndRollbackPostTurn({
      snapshotId: preSnapA.snapshotId,
      cwd: wsA,
      role: 'res-controller',
      cleanupSnapshot: true,
      ambiguousSharedTurn: true,
      expectedTurnId: 'manual-verify-a',
    });
    assert.deepEqual(postVerifyA.rolledBackFiles, []);
    assert.deepEqual(postVerifyA.preservedConflictFiles, []);

    const msgsA = readAllMessages(boardDirPath(wsA, SLUG));
    assert.ok(
      msgsA.some((m) => m.agent === 'res-controller' && /KICKOFF_READY/.test(m.text)),
      `Expected KICKOFF_READY in Mode A board messages, got: ${JSON.stringify(msgsA)}`
    );

    const diagA = readLocalDiagIncidents(wsA).filter((inc) => inc.code === 'AMBIGUOUS_ATTRIBUTION_PRESERVED');
    assert.equal(diagA.length, 0, `Expected 0 AMBIGUOUS_ATTRIBUTION_PRESERVED in Mode A, got: ${JSON.stringify(diagA)}`);
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T272. Official Deliverable CLI Anchoring (portal build --deliverables & memoryExportLineage)
// ============================================================================

test('T272. [v2.8.1 Deliverable CLI Anchoring] research-ledger-cli.mjs portal build --deliverables and memoryExportLineage anchor work/deliverables/** & .eureka-research-swarm/portal/** into accepted-trees with 0 conflicts and 0 rollbacks', () => {
  const sb = makeSandbox('eureka-t272-deliverables-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      mode: 'greenfield',
      domain: 'ai-ml',
      preset: 'standard',
      topic: 'T1',
      title: 'Deliverable Anchoring Verification',
      requireKickoff: false,
      interactionMode: 'autonomous',
    });
    initHumanDocs({
      cwd: sb.ws,
      topic: 'T1',
    });

    const testIdsSha = sha256Hex('id-001\nid-002\nid-003');
    memoryLockBaselines({
      cwd: sb.ws,
      topic: 'T1',
      primaryMetricKey: 'auroc',
      direction: 'maximize',
      canonicalTestCount: 120,
      canonicalTestIdsSha256: testIdsSha,
      baselines: [
        {
          slug: 'base-r0',
          name: 'Open SOTA R0',
          role: 'open-sota',
          repoUrl: 'https://github.com/example/open-sota',
          commit: 'abcdef1234567890',
          metrics: { auroc: 0.78, n_test: 120 },
        },
      ],
    });

    const rawMetricsRel = 'work/experiments/T1/r01/raw/b1/metrics.json';
    const rawMetricsAbs = path.join(sb.ws, ...rawMetricsRel.split('/'));
    fs.mkdirSync(path.dirname(rawMetricsAbs), { recursive: true });
    fs.writeFileSync(
      rawMetricsAbs,
      JSON.stringify(
        {
          auroc: 0.845,
          std: 0.004,
          n_test: 120,
          test_ids_sha256: testIdsSha,
          canonical_test_ids_sha256: testIdsSha,
          canonicalTestIdsSha256: testIdsSha,
        },
        null,
        2
      ),
      'utf8'
    );
    const propAbs = path.join(sb.ws, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'proposal.json');
    fs.mkdirSync(path.dirname(propAbs), { recursive: true });
    fs.writeFileSync(
      propAbs,
      JSON.stringify(
        {
          topic: 'T1',
          round: 1,
          branch: 'b1',
          layer: 'L2',
          site: 'margin-head',
          modality: 'code-patch',
          hypothesis: 'Calibrated margin regularizer improves tail AUROC',
          predictedMetrics: null,
        },
        null,
        2
      ),
      'utf8'
    );
    fs.mkdirSync(path.join(sb.ws, 'work', 'reviews', 'T1'), { recursive: true });
    fs.writeFileSync(
      path.join(sb.ws, 'work', 'reviews', 'T1', 'r01-review.md'),
      '# Round 01 Review\n- VERDICT: PASS\n- n_test verified 120 === 120.\n',
      'utf8'
    );

    memoryRecordRound({
      cwd: sb.ws,
      topic: 'T1',
      round: 1,
      winner: 'b1',
      site: 'margin-head',
      modality: 'code-patch',
      layer: 'L2',
      beatSota: true,
      summary: 'Calibrated margin regularizer improved AUROC from 0.780 to 0.845.',
    });

    // Capture a pre-turn snapshot for @res-controller (who forbids `work/deliverables/**` direct edits!)
    const snapPortal = capturePreTurnSnapshot({
      cwd: sb.ws,
      role: 'res-controller',
      turnId: 't272-portal-cli',
      executionSource: 'cli-test',
    });

    const cliOut = execFileSync(
      process.execPath,
      [LEDGER_CLI, 'portal', 'build', '--cwd', sb.ws, '--deliverables', '--json'],
      { env: process.env, encoding: 'utf8' }
    );
    const portalRes = JSON.parse(cliOut);
    assert.equal(portalRes.ok, true);
    assert.equal(fs.existsSync(path.join(sb.ws, 'work', 'deliverables', 'portal', 'index.html')), true);
    assert.equal(fs.existsSync(path.join(sb.ws, `.${SLUG}`, 'portal', 'index.html')), true);

    const guardPortal = verifyAndRollbackPostTurn({
      snapshotId: snapPortal.snapshotId,
      cwd: sb.ws,
      role: 'res-controller',
      cleanupSnapshot: true,
      ambiguousSharedTurn: true,
      expectedTurnId: 't272-portal-cli',
    });
    assert.deepEqual(guardPortal.rolledBackFiles, []);
    assert.deepEqual(guardPortal.preservedConflictFiles, []);

    // Now verify `memoryExportLineage` also anchors paper-kit lineage deliverables into `accepted-trees`
    const snapLineage = capturePreTurnSnapshot({
      cwd: sb.ws,
      role: 'res-controller',
      turnId: 't272-lineage',
      executionSource: 'cli-test',
    });
    const outDirRel = 'work/deliverables/paper-kit/results';
    const linRes = memoryExportLineage({
      cwd: sb.ws,
      topic: 'T1',
      outDir: outDirRel,
    });
    assert.equal(linRes.ok, true);
    assert.equal(fs.existsSync(path.join(sb.ws, outDirRel, 'explore.html')), true);

    const guardLineage = verifyAndRollbackPostTurn({
      snapshotId: snapLineage.snapshotId,
      cwd: sb.ws,
      role: 'res-controller',
      cleanupSnapshot: true,
      ambiguousSharedTurn: true,
      expectedTurnId: 't272-lineage',
    });
    assert.deepEqual(guardLineage.rolledBackFiles, []);
    assert.deepEqual(guardLineage.preservedConflictFiles, []);

    const accepted = readAcceptedWorkspaceState(sb.ws, SLUG);
    assert.ok(Object.hasOwn(accepted.files, 'work/deliverables/portal/index.html'));
    assert.ok(Object.hasOwn(accepted.files, `${outDirRel}/explore.html`));
    assert.ok(Object.hasOwn(accepted.files, `.${SLUG}/portal/index.html`));
    assert.equal(
      readLocalDiagIncidents(sb.ws).filter((inc) => inc.code === 'AMBIGUOUS_ATTRIBUTION_PRESERVED').length,
      0
    );
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T273. Control-Plane Anti-Nesting Guard
// ============================================================================

test('T273. [v2.8.1 Control-Plane Anti-Nesting Guard] initProjectWorkspace rejects nested .eureka-research-swarm/scopes/T16 with NESTED_CONTROL_PLANE_WORKSPACE_FORBIDDEN without creating work/, while normal workspaces and linked git worktrees succeed', () => {
  const sb = makeSandbox('eureka-t273-antinesting-');
  try {
    // 1. Normal workspace succeeds
    const resNormal = initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Canonical Root Project',
      domain: 'systems-net',
      preset: 'standard',
    });
    assert.equal(resNormal.ok, true);
    assert.equal(fs.existsSync(path.join(sb.ws, 'work')), true);

    // 2. Nested target `<projectRoot>/.eureka-research-swarm/scopes/T16` is blocked BEFORE creating `work/`
    const nestedTarget = path.join(sb.ws, `.${SLUG}`, 'scopes', 'T16');
    assert.throws(
      () =>
        initProjectWorkspace({
          cwd: nestedTarget,
          topic: 'T16',
          title: 'Accidental Nested Scope Init',
          domain: 'systems-net',
          preset: 'standard',
        }),
      (err) => err && err.code === 'NESTED_CONTROL_PLANE_WORKSPACE_FORBIDDEN'
    );
    assert.equal(fs.existsSync(path.join(nestedTarget, 'work')), false);

    // 3. Linked git worktree (`<ws>/.<slug>/worktrees/res-specialist-1`) succeeds at worktree root despite residing under `.eureka-research-swarm/worktrees/`
    const wtRoot = path.join(sb.ws, `.${SLUG}`, 'worktrees', 'res-specialist-1');
    fs.mkdirSync(path.join(wtRoot, `.${SLUG}`), { recursive: true });
    atomicWriteJson(path.join(wtRoot, `.${SLUG}`, 'worktree-link.json'), {
      schemaVersion: '2.0.0',
      isWorktree: true,
      worker: 'res-specialist-1',
      mainRoot: sb.ws,
      worktreeRoot: wtRoot,
    });
    const resWt = initProjectWorkspace({
      cwd: wtRoot,
      topic: 'T1',
      title: 'Linked Worktree Init',
      domain: 'systems-net',
      preset: 'standard',
    });
    assert.equal(resWt.ok, true);
    assert.equal(fs.existsSync(path.join(wtRoot, 'work')), true);

    // 4. Nesting inside `<worktreeRoot>/.eureka-research-swarm/scopes/T16` is ALSO blocked!
    const nestedInsideWt = path.join(wtRoot, `.${SLUG}`, 'scopes', 'T16');
    assert.throws(
      () =>
        initProjectWorkspace({
          cwd: nestedInsideWt,
          topic: 'T16',
          title: 'Nested Inside Worktree Control Plane',
          domain: 'systems-net',
        }),
      (err) => err && err.code === 'NESTED_CONTROL_PLANE_WORKSPACE_FORBIDDEN'
    );
    assert.equal(fs.existsSync(path.join(nestedInsideWt, 'work')), false);
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T274. raw/** Anti-Deadlock Guard (checkSwarmOwnership & pre-tool-write.mjs)
// ============================================================================

test('T274. [v2.8.1 raw/** Anti-Deadlock Guard] Blocks executable scripts (RAW_DIR_FORBIDS_EXECUTABLE_SCRIPTS) and STARTED/STAGED JSON placeholders (RAW_DIR_FORBIDS_STAGING_PLACEHOLDER) across Write & Codex apply_patch, allows real empirical JSON, and preserves append-only immutability', () => {
  const sb = makeSandbox('eureka-t274-raw-guard-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Raw Evidence Anti-Deadlock Test',
      domain: 'ai-ml',
      preset: 'standard',
      requireKickoff: false,
    });

    const workerEnv = {
      EUREKA_SWARM_ACTIVE: '1',
      EUREKA_SWARM_ROLE: 'res-specialist',
      EUREKA_SWARM_CWD: sb.ws,
      EUREKA_SWARM_MAIN_ROOT: sb.ws,
    };
    Object.assign(process.env, workerEnv);

    // 1. Direct `checkSwarmOwnership` blocks executable script under `raw/`
    const pyCheck = checkSwarmOwnership({
      cwd: sb.ws,
      filePath: 'work/experiments/T1/r00/raw/run_s0.py',
      toolName: 'write_file',
    });
    assert.equal(pyCheck.allowed, false);
    assert.equal(pyCheck.code, 'RAW_DIR_FORBIDS_EXECUTABLE_SCRIPTS');
    assert.match(pyCheck.reason, /RAW_DIR_FORBIDS_EXECUTABLE_SCRIPTS/);

    // Subprocess `pre-tool-write.mjs` blocks executable script under `raw/`
    const pyHook = runHookProcess(
      PRE_WRITE_HOOK,
      ['--host', 'claude'],
      {
        cwd: sb.ws,
        tool_name: 'Write',
        tool_input: {
          file_path: 'work/experiments/T1/r00/raw/run_s0.py',
          content: 'print("hello")\n',
        },
      },
      workerEnv
    );
    const pyHookOut = JSON.parse(pyHook.stdout);
    assert.equal(pyHookOut.hookSpecificOutput?.permissionDecision, 'deny');
    assert.match(pyHookOut.hookSpecificOutput?.permissionDecisionReason || '', /RAW_DIR_FORBIDS_EXECUTABLE_SCRIPTS/);

    // 2. Blocks `{"status":"STARTED"}` and `{"status":"STAGED"}` placeholders across single-file Write and Codex apply_patch
    for (const placeholder of ['{"status":"STARTED"}', '{"status":"STAGED","note":"runner ready"}']) {
      const ownCheck = checkSwarmOwnership({
        cwd: sb.ws,
        filePath: 'work/experiments/T1/r00/raw/smoke.json',
        toolName: 'write_file',
        proposedContent: placeholder,
      });
      assert.equal(ownCheck.allowed, false);
      assert.equal(ownCheck.code, 'RAW_DIR_FORBIDS_STAGING_PLACEHOLDER');

      const singleWriteHook = runHookProcess(
        PRE_WRITE_HOOK,
        ['--host', 'claude'],
        {
          cwd: sb.ws,
          tool_name: 'Write',
          tool_input: {
            file_path: 'work/experiments/T1/r00/raw/smoke.json',
            content: placeholder,
          },
        },
        workerEnv
      );
      const singleOut = JSON.parse(singleWriteHook.stdout);
      assert.equal(singleOut.hookSpecificOutput?.permissionDecision, 'deny');
      assert.match(singleOut.hookSpecificOutput?.permissionDecisionReason || '', /RAW_DIR_FORBIDS_STAGING_PLACEHOLDER/);

      const codexPatchText = [
        '*** Begin Patch',
        '*** Add File: work/experiments/T1/r00/raw/smoke.json',
        `+${placeholder}`,
        '*** End Patch',
      ].join('\n');
      const codexPatchHook = runHookProcess(
        PRE_WRITE_HOOK,
        ['--host', 'codex'],
        {
          cwd: sb.ws,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: { patch: codexPatchText },
        },
        workerEnv
      );
      const codexOut = JSON.parse(codexPatchHook.stdout);
      assert.equal(codexOut.hookSpecificOutput?.permissionDecision, 'deny');
      assert.match(codexOut.hookSpecificOutput?.permissionDecisionReason || '', /RAW_DIR_FORBIDS_STAGING_PLACEHOLDER/);
    }

    // 3. Allows genuine empirical output JSON `{"passed":true,"n_test":120,"auroc":0.842}`
    const realJson = '{"passed":true,"n_test":120,"auroc":0.842}\n';
    const allowCheck = checkSwarmOwnership({
      cwd: sb.ws,
      filePath: 'work/experiments/T1/r00/raw/smoke.json',
      toolName: 'write_file',
      proposedContent: realJson,
    });
    assert.equal(allowCheck.allowed, true);

    const allowCodexPatch = runHookProcess(
      PRE_WRITE_HOOK,
      ['--host', 'codex'],
      {
        cwd: sb.ws,
        hook_event_name: 'PreToolUse',
        tool_name: 'apply_patch',
        tool_input: {
          patch: [
            '*** Begin Patch',
            '*** Add File: work/experiments/T1/r00/raw/smoke.json',
            '+{"passed":true,"n_test":120,"auroc":0.842}',
            '*** End Patch',
          ].join('\n'),
        },
      },
      workerEnv
    );
    assert.equal(allowCodexPatch.status, 0);
    if (allowCodexPatch.stdout.trim()) {
      const parsedAllow = JSON.parse(allowCodexPatch.stdout);
      assert.notEqual(parsedAllow.hookSpecificOutput?.permissionDecision, 'deny');
    }

    // Persist file on disk and verify append-only immutability blocks subsequent overwrite / edit!
    const smokeAbs = path.join(sb.ws, 'work', 'experiments', 'T1', 'r00', 'raw', 'smoke.json');
    fs.mkdirSync(path.dirname(smokeAbs), { recursive: true });
    fs.writeFileSync(smokeAbs, realJson, 'utf8');

    const overwriteCheck = checkSwarmOwnership({
      cwd: sb.ws,
      filePath: 'work/experiments/T1/r00/raw/smoke.json',
      toolName: 'write_file',
      proposedContent: '{"passed":true,"n_test":120,"auroc":0.999}\n',
    });
    assert.equal(overwriteCheck.allowed, false);

    const editHook = runHookProcess(
      PRE_WRITE_HOOK,
      ['--host', 'claude'],
      {
        cwd: sb.ws,
        tool_name: 'Edit',
        tool_input: {
          file_path: 'work/experiments/T1/r00/raw/smoke.json',
          old_string: '0.842',
          new_string: '0.999',
        },
      },
      workerEnv
    );
    const editOut = JSON.parse(editHook.stdout);
    assert.equal(editOut.hookSpecificOutput?.permissionDecision, 'deny');
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T275. S0 Stage-and-Bail Specialist Contract (evaluateStopContract)
// ============================================================================

test('T275. [v2.8.1 S0 Stage-and-Bail Specialist Contract] Rejects skeleton baselines.json, script-only experiments, STARTED/STAGED JSON or bare text, and STATUS: STAGED turn text; passes real empirical outputs, locked baselines, DATA_PROFILE+UPSTREAM_LOCK, and Lite deliverables', () => {
  const sb = makeSandbox('eureka-t275-stop-contract-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Specialist Stop Gate Empirical Verification',
      domain: 'ai-ml',
      preset: 'standard',
      requireKickoff: false,
    });

    const evalSpec = (assistantText = 'EXPERIMENT_STATUS: READY_FOR_REVIEW — S0 baseline complete.') =>
      evaluateStopContract(
        { cwd: sb.ws },
        {
          explicitRole: 'res-specialist',
          cwd: sb.ws,
          assistantText,
          stateless: true,
        }
      );

    // 1. Pre-created `{ locked: false, baselines: [] }` from `initProjectWorkspace` MUST fail
    const baselinesPath = path.join(sb.ws, `.${SLUG}`, 'memory', 'topics', 'T1', 'baselines.json');
    assert.equal(fs.existsSync(baselinesPath), true);
    const rSkeleton = evalSpec();
    assert.equal(rSkeleton.decision, 'continue');

    // 2. Executable script alone (`work/experiments/T1/r00/raw/run_s0.py`) MUST fail
    const expRawDir = path.join(sb.ws, 'work', 'experiments', 'T1', 'r00', 'raw');
    fs.mkdirSync(expRawDir, { recursive: true });
    const scriptFile = path.join(expRawDir, 'run_s0.py');
    fs.writeFileSync(scriptFile, 'import json\nprint("not executed yet")\n', 'utf8');
    const rScriptOnly = evalSpec();
    assert.equal(rScriptOnly.decision, 'continue');
    assert.match(rScriptOnly.reason, /runner scripts|STARTED\/STAGED/i);
    fs.rmSync(scriptFile, { force: true });

    // 3. `{"status":"STARTED"}` and `{"status":"STAGED"}` JSON placeholders MUST fail
    const smokeFile = path.join(sb.ws, 'work', 'experiments', 'T1', 'r00', 'smoke.json');
    for (const badJson of ['{"status":"STARTED"}', '{"status":"STAGED"}']) {
      fs.writeFileSync(smokeFile, badJson, 'utf8');
      const rBadJson = evalSpec();
      assert.equal(rBadJson.decision, 'continue');
    }
    fs.rmSync(smokeFile, { force: true });

    // 4. Bare `"STARTED"` text placeholder MUST fail
    const bareTxt = path.join(sb.ws, 'work', 'experiments', 'T1', 'r00', 'status.txt');
    fs.writeFileSync(bareTxt, 'STARTED\n', 'utf8');
    const rBareTxt = evalSpec();
    assert.equal(rBareTxt.decision, 'continue');
    fs.rmSync(bareTxt, { force: true });

    // 5. Real empirical `metrics.json` / `smoke.json` passes cleanly — EXCEPT when turn text says `STATUS: STAGED`!
    fs.writeFileSync(smokeFile, JSON.stringify({ passed: true, n_test: 120, auroc: 0.842 }), 'utf8');
    const rStageTurnText = evalSpec('STATUS: STAGED — wrote runner and ready to execute next turn.');
    assert.equal(rStageTurnText.decision, 'continue');
    assert.match(rStageTurnText.reason, /STAGE_AND_BAIL_FORBIDDEN/);

    const rRealEmpirical = evalSpec('EXPERIMENT_STATUS: READY_FOR_REVIEW — smoke passed (n_test=120, auroc=0.842).');
    assert.equal(rRealEmpirical.decision, undefined);
    fs.rmSync(smokeFile, { force: true });

    // 6. Calibrated `baselines.json` (`locked: true`) passes cleanly
    atomicWriteJson(baselinesPath, {
      locked: true,
      primaryMetric: 'auroc',
      canonicalTestCount: 120,
      baselines: [{ id: 'sota_r0', primaryValue: 0.78 }],
    });
    assert.equal(evalSpec('EXPERIMENT_STATUS: READY_FOR_REVIEW — calibrated R0 baselines locked.').decision, undefined);
    atomicWriteJson(baselinesPath, { locked: false, baselines: [] });

    // 7. `work/data/DATA_PROFILE.md` + `work/baselines/sota/UPSTREAM_LOCK.json` passes cleanly
    const dataProfile = path.join(sb.ws, 'work', 'data', 'DATA_PROFILE.md');
    const upstreamLock = path.join(sb.ws, 'work', 'baselines', 'sota', 'UPSTREAM_LOCK.json');
    fs.mkdirSync(path.dirname(dataProfile), { recursive: true });
    fs.mkdirSync(path.dirname(upstreamLock), { recursive: true });
    fs.writeFileSync(dataProfile, '# Data Profile\n- n_test: 120\n', 'utf8');
    fs.writeFileSync(upstreamLock, JSON.stringify({ repo: 'https://github.com/example/sota', commit: '1234567' }), 'utf8');
    assert.equal(evalSpec('EXPERIMENT_STATUS: READY_FOR_REVIEW — DATA_PROFILE + UPSTREAM_LOCK verified.').decision, undefined);
    fs.rmSync(dataProfile, { force: true });
    fs.rmSync(upstreamLock, { force: true });

    // 8. `Lite` / fast-track deliverable under `work/deliverables/` passes cleanly
    const liteDeliv = path.join(sb.ws, 'work', 'deliverables', 'replication-report.md');
    fs.mkdirSync(path.dirname(liteDeliv), { recursive: true });
    fs.writeFileSync(liteDeliv, '# Replication Summary\n- Claim 1 verified on 120 canonical samples.\n', 'utf8');
    assert.equal(evalSpec('DELIVERABLE_STATUS: READY_FOR_REVIEW — Lite deliverable written.').decision, undefined);
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T276. Mode B handlePostMessage Pseudo-Status Gate
// ============================================================================

test('T276. [v2.8.1 Mode B handlePostMessage Pseudo-Status Gate] Rejects mention-less "STATUS: STAGED — S0 runner ready" with DELIVERY_CONTRACT_UNMET while allowing innocent progress notes and interim [ask] dialogue turns', () => {
  const sb = makeSandbox('eureka-t276-post-gate-');
  try {
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
    initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Mode B Post Gate Test',
      domain: 'ai-ml',
      preset: 'standard',
      requireKickoff: false,
    });

    const added = handleSwarmAction({
      action: 'add',
      cwd: sb.ws,
      name: 'res-specialist',
      brief: `[swarm:${SLUG}] Execute S0 smoke test and deliver empirical metrics.`,
      spawnReactorInProcess: false,
    });
    assert.equal(added.ok, true);
    assert.equal(readBoardRoster(boardDirPath(sb.ws, SLUG)).members['res-specialist'].executionMode, 'subagent');

    const getCreds = () => {
      const m = readBoardRoster(boardDirPath(sb.ws, SLUG)).members['res-specialist'];
      return { instanceId: m.instanceId, turnId: m.activeTurnId };
    };

    // 1. Mention-less `"STATUS: STAGED — S0 runner ready"` MUST be rejected with `DELIVERY_CONTRACT_UNMET`
    const c1 = getCreds();
    assert.throws(
      () =>
        handlePostMessage({
          cwd: sb.ws,
          as: 'res-specialist',
          instanceId: c1.instanceId,
          turnId: c1.turnId,
          text: 'STATUS: STAGED — S0 runner ready',
        }),
      (err) => err && err.code === 'DELIVERY_CONTRACT_UNMET' && /STAGE_AND_BAIL_FORBIDDEN/.test(err.message)
    );

    // 2. Innocent mention-less progress note succeeds
    const c2 = getCreds();
    const progressPost = handlePostMessage({
      cwd: sb.ws,
      as: 'res-specialist',
      instanceId: c2.instanceId,
      turnId: c2.turnId,
      text: 'inspecting split statistics',
    });
    assert.equal(progressPost.ok, true, JSON.stringify(progressPost));

    // 3. Interim `[ask]` dialogue turn succeeds
    const c3 = getCreds();
    const askPost = handlePostMessage({
      cwd: sb.ws,
      as: 'res-specialist',
      instanceId: c3.instanceId,
      turnId: c3.turnId,
      text: '@res-controller [ask] confirm split seed',
    });
    assert.equal(askPost.ok, true, JSON.stringify(askPost));
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T277. Codex Generic SubagentStop Active Mode-B Worker Binding
// ============================================================================

test('T277. [v2.8.1 Codex Generic SubagentStop Binding] Generic SubagentStop (agent_type="worker", fresh unbound session_id) binds to uniquely active Mode-B res-specialist and encodes {"decision":"block","reason":"..."}', () => {
  const sb = makeSandbox('eureka-t277-codex-substop-');
  try {
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
    initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Codex Generic SubagentStop Test',
      domain: 'ai-ml',
      preset: 'standard',
      requireKickoff: false,
    });

    const added = handleSwarmAction({
      action: 'add',
      cwd: sb.ws,
      name: 'res-specialist',
      brief: `[swarm:${SLUG}] Run S0 smoke and output real metrics.`,
      spawnReactorInProcess: false,
    });
    assert.equal(added.ok, true);
    const member = readBoardRoster(boardDirPath(sb.ws, SLUG)).members['res-specialist'];
    assert.equal(member.executionMode, 'subagent');
    assert.equal(member.snapshotActiveTurn, true);

    const subStopPayload = {
      hook_event_name: 'SubagentStop',
      agent_type: 'worker',
      session_id: 'codex-ephemeral-unbound-session-001',
      cwd: sb.ws,
      last_assistant_message: 'STARTED: wrote runner',
    };

    const stopDecision = evaluateStopContract(subStopPayload, {
      host: 'codex',
      argv: ['--host', 'codex'],
      stateless: true,
    });
    assert.equal(stopDecision.decision, 'continue');
    assert.match(stopDecision.reason, /eureka-research-swarm-specialist/);

    const encoded = encodeStopDecision('codex', stopDecision);
    assert.equal(encoded.exitCode, 0);
    const parsedOut = JSON.parse(encoded.stdout);
    assert.equal(parsedOut.decision, 'block');
    assert.match(parsedOut.reason, /DELIVERY_CONTRACT_UNMET/);

    // Verify end-to-end `stop-gate.mjs --host codex` subprocess also emits `{ "decision": "block", ... }`
    const proc = runHookProcess(STOP_GATE_HOOK, ['--host', 'codex'], {
      ...subStopPayload,
      session_id: 'codex-ephemeral-unbound-session-002',
    });
    assert.equal(proc.status, 0, proc.stderr);
    const procJson = JSON.parse(proc.stdout);
    assert.equal(procJson.decision, 'block');
    assert.match(procJson.reason, /DELIVERY_CONTRACT_UNMET/);
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T278. Mode A Reactor Post-Retry Surfacing
// ============================================================================

test('T278. [v2.8.1 Mode A Reactor Post-Retry Surfacing] executeSingleWorkerTurnIfPending posts @res-controller [DELIVERY_CONTRACT_UNMET] (kind="error") when CLI worker exits 0 across both attempts without satisfying evaluateStopContract', async () => {
  const sb = makeSandbox('eureka-t278-reactor-unmet-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Reactor Unmet Contract Surfacing Test',
      domain: 'ai-ml',
      preset: 'standard',
      requireKickoff: false,
    });

    const attemptsTrace = path.join(sb.root, 'attempts.jsonl');
    const mockBailSpecialist = path.join(sb.root, 'mock-bail-specialist.mjs');
    fs.writeFileSync(
      mockBailSpecialist,
      [
        "import * as fs from 'node:fs';",
        "import * as path from 'node:path';",
        'const prompt = fs.readFileSync(0, "utf8");',
        'const ws = process.env.EUREKA_SWARM_CWD || process.cwd();',
        `fs.appendFileSync(${JSON.stringify(attemptsTrace)}, JSON.stringify({ role: process.env.EUREKA_SWARM_ROLE, hasRetryFeedback: prompt.includes("DELIVERY_CONTRACT_UNMET") }) + "\\n", "utf8");`,
        'const runnerDir = path.join(ws, "work", "experiments", "T1", "r00");',
        'fs.mkdirSync(runnerDir, { recursive: true });',
        'fs.writeFileSync(path.join(runnerDir, "run_s0.py"), "print(123)\\n", "utf8");',
        'process.stdout.write(JSON.stringify({',
        '  type: "result",',
        '  session_id: "claude-spec-bail-278",',
        '  result: "EXPERIMENT_STATUS: STARTED — staged run_s0.py without running smoke."',
        '}));',
      ].join('\n'),
      'utf8'
    );
    process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({ claude: mockBailSpecialist });

    const added = handleSwarmAction({
      action: 'add',
      cwd: sb.ws,
      name: 'res-specialist',
      runner: 'claude',
      brief: `[swarm:${SLUG}] Run S0 smoke and produce empirical metrics.`,
      spawnReactorInProcess: false,
    });
    assert.equal(added.ok, true);
    assert.equal(readBoardRoster(boardDirPath(sb.ws, SLUG)).members['res-specialist'].executionMode, 'cli');

    // Allow the initial `add`-triggered wave to settle, then queue an explicit wakeup for direct `executeSingleWorkerTurnIfPending` testing
    await drainReactorPendingTurns({ cwd: sb.ws });
    fs.writeFileSync(attemptsTrace, '', 'utf8');

    const bDir = boardDirPath(sb.ws, SLUG);
    withBoardLock(bDir, () => {
      const meta = readBoardMeta(bDir);
      appendBoardMessageUnlocked(bDir, meta, {
        agent: 'res-controller',
        text: '@res-specialist Re-run S0 smoke now and write real empirical metrics.',
        kind: 'post',
      });
    });

    const executed = await executeSingleWorkerTurnIfPending(sb.ws, 'res-specialist');
    assert.equal(executed, true);

    const attempts = fs
      .readFileSync(attemptsTrace, 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((l) => JSON.parse(l));
    assert.equal(attempts.length, 2, 'Expected reactor to run initial attempt (0) + 1 contract retry (1)');
    assert.equal(attempts[1].hasRetryFeedback, true);

    const memberAfter = readBoardRoster(bDir).members['res-specialist'];
    assert.equal(memberAfter.state, 'waiting');

    const msgs = readAllMessages(bDir);
    const errMsgs = msgs.filter(
      (m) => m.agent === 'res-specialist' && /\[DELIVERY_CONTRACT_UNMET\]/.test(m.text)
    );
    assert.equal(errMsgs.length, 2, `Expected [DELIVERY_CONTRACT_UNMET] surfaced on both waves, got: ${JSON.stringify(msgs)}`);
    const errMsg = errMsgs[errMsgs.length - 1];
    assert.equal(errMsg.kind, 'error');
    assert.match(errMsg.text, /^@res-controller \[DELIVERY_CONTRACT_UNMET\] @res-specialist exited after retry/);
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T279. Silent Outer-Loop Heartbeat Directive
// ============================================================================

test('T279. [v2.8.1 Silent Outer-Loop Heartbeat Directive] handleSwarmWait timeout while clusterLeaseActive===true returns SWARM_CLUSTER_ACTIVE_DIRECTIVE instructing silent swarm_wait chaining with 0 "give a 1-line progress update" text', async () => {
  const sb = makeSandbox('eureka-t279-silent-wait-');
  try {
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
    const disp = handleSwarmAction({
      action: 'dispatch',
      cwd: sb.ws,
      message: 'Run multi-round exploration silently in background.',
      spawnReactorInProcess: false,
    });
    assert.equal(disp.ok, true);
    assert.equal(disp.clusterLeaseActive, true);

    const waitRes = await handleSwarmWait({
      cwd: sb.ws,
      since: disp.seq,
      milestone_only: true,
      timeoutMs: 40,
      spawnReactorInProcess: false,
    });
    assert.equal(waitRes.woke, false);
    assert.equal(waitRes.clusterLeaseActive, true);

    const serialized = JSON.stringify(waitRes);
    assert.equal(
      serialized.includes('give a 1-line progress update'),
      false,
      `Expected 0 "give a 1-line progress update" narration prompts in: ${serialized}`
    );
    assert.ok(
      SWARM_CLUSTER_ACTIVE_DIRECTIVE.includes('do NOT emit intermediate status narration to the user'),
      'Expected SWARM_CLUSTER_ACTIVE_DIRECTIVE to forbid intermediate status narration'
    );
    assert.ok(
      serialized.includes('SWARM_CLUSTER_ACTIVE_DO_NOT_DO_WORK_YOURSELF:'),
      'Expected wait response to carry SWARM_CLUSTER_ACTIVE_DIRECTIVE'
    );
    assert.ok(waitRes.next_call, 'Expected structured next_call chaining instruction on heartbeat timeout');
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T280. Codex Multi-Alias Shell Lease Guard
// ============================================================================

test('T280. [v2.8.1 Codex Multi-Alias Shell Lease Guard] evaluatePreBashGuard (--host codex) blocks foreground python smoke across Bash, exec_command, shell, shell_command, and local_shell while clusterLeaseActive===true (including post-compaction), while allowing background workers and governance read-only CLIs', () => {
  const sb = makeSandbox('eureka-t280-codex-bash-aliases-');
  try {
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
    initProjectWorkspace({
      cwd: sb.ws,
      topic: 'T1',
      title: 'Codex Shell Alias Lease Guard Test',
      domain: 'ai-ml',
      preset: 'standard',
      requireKickoff: true,
    });
    handleSwarmAction({
      action: 'dispatch',
      cwd: sb.ws,
      message: 'Delegate S0 and R1 experiments to background cluster.',
      spawnReactorInProcess: false,
    });

    const fgEnv = {
      SWARM_STATE_ROOT: sb.state,
      EUREKA_USER_HOME: sb.home,
      PLUGIN_ROOT: PLUGIN_DIR,
    };

    const aliasPayloads = [
      {
        alias: 'Bash',
        payload: {
          hook_event_name: 'PreToolUse',
          session_id: 'codex-fg-initial',
          cwd: sb.ws,
          tool_name: 'Bash',
          tool_input: { command: 'python work/experiments/T1/r00/run_s0.py --smoke' },
        },
      },
      {
        alias: 'exec_command',
        payload: {
          hook_event_name: 'PreToolUse',
          session_id: 'codex-fg-initial',
          cwd: sb.ws,
          tool_name: 'exec_command',
          tool_input: { cmd: 'python work/experiments/T1/r00/run_s0.py --smoke' },
        },
      },
      {
        alias: 'shell',
        payload: {
          hook_event_name: 'PreToolUse',
          session_id: 'codex-fg-post-compact-rotated-1',
          cwd: sb.ws,
          tool_name: 'shell',
          tool_input: { command: ['bash', '-lc', 'python work/experiments/T1/r00/run_s0.py --smoke'] },
        },
      },
      {
        alias: 'shell_command',
        payload: {
          hook_event_name: 'PreToolUse',
          session_id: 'codex-fg-post-compact-rotated-2',
          cwd: sb.ws,
          tool_name: 'shell_command',
          tool_input: { command: 'python work/experiments/T1/r00/run_s0.py --smoke' },
        },
      },
      {
        alias: 'local_shell',
        payload: {
          hook_event_name: 'PreToolUse',
          session_id: 'codex-fg-post-compact-rotated-3',
          cwd: sb.ws,
          tool_name: 'local_shell',
          tool_input: { command: ['python', 'work/experiments/T1/r00/run_s0.py', '--smoke'] },
        },
      },
    ];

    for (const { alias, payload } of aliasPayloads) {
      const unitRes = evaluatePreBashGuard(payload, {
        host: 'codex',
        argv: ['--host', 'codex'],
        env: fgEnv,
      });
      assert.equal(unitRes.allowed, false, `Expected unit guard to block Codex alias "${alias}"`);
      assert.equal(unitRes.code, 'SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED');

      const cliRes = runHookProcess(PRE_BASH_HOOK, ['--host', 'codex'], payload, {
        EUREKA_SWARM_ROLE: null,
        EUREKA_SWARM_ACTIVE: null,
        EUREKA_SWARM_MAIN_ROOT: null,
        EUREKA_SWARM_CWD: null,
      });
      const parsedCli = JSON.parse(cliRes.stdout);
      assert.equal(
        parsedCli.hookSpecificOutput?.permissionDecision,
        'deny',
        `Expected pre-tool-bash.mjs --host codex to deny alias "${alias}"`
      );
      assert.match(
        parsedCli.hookSpecificOutput?.permissionDecisionReason || '',
        /SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED/
      );
    }

    // Background worker (`EUREKA_SWARM_ROLE=res-specialist`) is ALLOWED across `exec_command`
    const bgRes = evaluatePreBashGuard(
      {
        hook_event_name: 'PreToolUse',
        session_id: 'codex-worker-spec',
        cwd: sb.ws,
        tool_name: 'exec_command',
        tool_input: { cmd: 'python work/experiments/T1/r00/run_s0.py --smoke' },
      },
      {
        host: 'codex',
        argv: ['--host', 'codex'],
        env: {
          ...fgEnv,
          EUREKA_SWARM_ACTIVE: '1',
          EUREKA_SWARM_ROLE: 'res-specialist',
          EUREKA_SWARM_CWD: sb.ws,
          EUREKA_SWARM_MAIN_ROOT: sb.ws,
        },
      }
    );
    assert.equal(bgRes.allowed, true);
    assert.equal(bgRes.worker, true);

    // Foreground read-only governance CLI (`research-ledger-cli.mjs kickoff status`) is ALLOWED across `exec_command`
    const govRes = evaluatePreBashGuard(
      {
        hook_event_name: 'PreToolUse',
        session_id: 'codex-fg-post-compact-rotated-3',
        cwd: sb.ws,
        tool_name: 'exec_command',
        tool_input: { cmd: `node "${LEDGER_CLI}" kickoff status --cwd "${sb.ws}" --json` },
      },
      {
        host: 'codex',
        argv: ['--host', 'codex'],
        env: fgEnv,
      }
    );
    assert.equal(govRes.allowed, true);
  } finally {
    sb.cleanup();
  }
});

// ============================================================================
// T281. Wave-3 Red-Team & Boundary Hardening (CSO #359 R1..R4 + QA #360 QA-B1)
// ============================================================================

test('T281. [v2.8.1 Wave-3 Red-Team & Boundary Hardening] Blocks R1 accepted-trees traversal & junction poisoning, R4 symlinked control-plane nesting, R2 mixed Mode-B SubagentStop mis-binding, R3/QA-B1 array/escaped/unified-diff apply_patch raw placeholders, and R3 symlinked/forged/malformed evidence bypasses', () => {
  const sb = makeSandbox('eureka-t281-wave3-redteam-');
  const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir';
  try {
    // --- 1. Vector R1 (R1.1..R1.3): accepted-trees traversal & ancestor junction/symlink poisoning ---
    const wsR1 = path.join(sb.root, 'ws-r1');
    const outsideR1 = path.join(sb.root, 'outside-r1');
    fs.mkdirSync(path.join(wsR1, 'work'), { recursive: true });
    fs.mkdirSync(path.join(outsideR1, 'sub'), { recursive: true });
    fs.writeFileSync(path.join(outsideR1, 'sub', 'secret.txt'), 'TOP_SECRET_OUTSIDE_BYTES\n', 'utf8');

    commitAcceptedWorkspaceState(wsR1, {
      onlyPaths: ['../outside-r1/sub/secret.txt', '..\\outside-r1\\sub\\secret.txt'],
      onlyDirs: ['../outside-r1/sub', '..\\outside-r1\\sub'],
    });
    assert.equal(readAcceptedWorkspaceState(wsR1, SLUG), null);
    const blobsDir = path.join(guardsDir(), 'blobs');
    const blobCountAfterTraversal = fs.existsSync(blobsDir) ? fs.readdirSync(blobsDir).length : 0;
    assert.equal(blobCountAfterTraversal, 0, 'External ../ traversal file must NEVER be backed up into guards/blobs/');

    const juncParent = path.join(wsR1, 'work', 'junc_parent');
    fs.symlinkSync(outsideR1, juncParent, dirLinkType);
    assert.deepEqual(normalizeCliAcceptedPaths(wsR1, ['work/junc_parent/sub/secret.txt']), []);
    commitCliAcceptedPathsSafe(wsR1, SLUG, ['work/junc_parent/sub/secret.txt'], ['work/junc_parent/sub']);
    commitAcceptedWorkspaceState(wsR1, {
      onlyPaths: ['work/junc_parent/sub/secret.txt'],
      onlyDirs: ['work/junc_parent/sub'],
      deletedPaths: ['work/junc_parent/sub/deleted.txt'],
    });
    assert.equal(readAcceptedWorkspaceState(wsR1, SLUG), null);

    // --- 2. Vector R4 (R4.2): realpath ancestor check blocks symlink/junction alias into control plane ---
    const wsR4 = path.join(sb.root, 'ws-r4');
    initProjectWorkspace({ cwd: wsR4, topic: 'T1', title: 'R4 Canonical Project', domain: 'systems-net' });
    const realScopesDir = path.join(wsR4, `.${SLUG}`, 'scopes');
    fs.mkdirSync(realScopesDir, { recursive: true });
    const aliasLink = path.join(sb.root, 'outside-scopes-alias');
    fs.symlinkSync(realScopesDir, aliasLink, dirLinkType);

    assert.throws(
      () =>
        initProjectWorkspace({
          cwd: path.join(aliasLink, 'T16'),
          topic: 'T16',
          title: 'Symlinked Nested Control Plane Bypass Attempt',
          domain: 'systems-net',
        }),
      (err) => err && err.code === 'NESTED_CONTROL_PLANE_WORKSPACE_FORBIDDEN'
    );
    assert.equal(fs.existsSync(path.join(realScopesDir, 'T16', 'work')), false);

    // --- 3. Vector R2 (R2.3): mixed working + waiting concurrent Mode-B subagents never cross-bind ---
    const wsR2 = path.join(sb.root, 'ws-r2');
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
    initProjectWorkspace({ cwd: wsR2, topic: 'T1', title: 'R2 Concurrent Mode B', domain: 'ai-ml', requireKickoff: false });
    handleSwarmAction({
      action: 'add',
      cwd: wsR2,
      name: 'res-specialist-1',
      brief: `[swarm:${SLUG}] Run S0 smoke.`,
      spawnReactorInProcess: false,
    });
    handleSwarmAction({
      action: 'add',
      cwd: wsR2,
      name: 'res-librarian',
      brief: `[swarm:${SLUG}] Survey open SOTA baselines.`,
      spawnReactorInProcess: false,
    });
    const bDirR2 = boardDirPath(wsR2, SLUG);
    withBoardLock(bDirR2, () => {
      const roster = readBoardRoster(bDirR2);
      roster.members['res-specialist-1'].state = 'working';
      roster.members['res-specialist-1'].snapshotActiveTurn = true;
      roster.members['res-librarian'].state = 'waiting';
      roster.members['res-librarian'].snapshotActiveTurn = true;
      writeBoardRoster(bDirR2, roster);
    });

    const r2Decision = evaluateStopContract(
      {
        hook_event_name: 'SubagentStop',
        agent_type: 'worker',
        session_id: 'codex-unbound-concurrent-librarian',
        cwd: wsR2,
        last_assistant_message: 'LIT_STATUS: READY — completed open-SOTA catalog.',
      },
      { host: 'codex', argv: ['--host', 'codex'], stateless: true }
    );
    assert.deepEqual(r2Decision, {});

    // --- 4. Vector R3.5c, R3.5e (\056 & \x2e), R3.6c & QA-B1: unified apply_patch added-content extraction ---
    const wsR3Patch = path.join(sb.root, 'ws-r3-patch');
    initProjectWorkspace({ cwd: wsR3Patch, topic: 'T1', title: 'R3 Patch Guard', domain: 'ai-ml', requireKickoff: false });
    const workerEnv = {
      EUREKA_SWARM_ACTIVE: '1',
      EUREKA_SWARM_ROLE: 'res-specialist',
      EUREKA_SWARM_CWD: wsR3Patch,
      EUREKA_SWARM_MAIN_ROOT: wsR3Patch,
    };

    const adversarialPatchPayloads = [
      {
        label: 'R3.5c array tool_input.command',
        payload: {
          cwd: wsR3Patch,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: {
            command: [
              'apply_patch',
              '*** Begin Patch\n*** Add File: work/experiments/T1/r00/raw/smoke.json\n+{"status":"STARTED"}\n*** End Patch',
            ],
          },
        },
      },
      {
        label: 'R3.5e V4A octal \\056 escaped path',
        payload: {
          cwd: wsR3Patch,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: {
            patch:
              '*** Begin Patch\n*** Add File: "work/experiments/T1/r00/raw/smoke\\056json"\n+{"status":"STARTED"}\n*** End Patch',
          },
        },
      },
      {
        label: 'QA-B1 V4A hex \\x2e escaped path',
        payload: {
          cwd: wsR3Patch,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: {
            patch:
              '*** Begin Patch\n*** Add File: "work/experiments/T1/r00/raw/smoke\\x2ejson"\n+{"status":"STAGED"}\n*** End Patch',
          },
        },
      },
      {
        label: 'R3.6c prefix-less unified diff --- /dev/null',
        payload: {
          cwd: wsR3Patch,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: {
            patch: [
              '--- /dev/null',
              '+++ work/experiments/T1/r00/raw/smoke.json',
              '@@ -0,0 +1 @@',
              '+{"status":"STARTED"}',
            ].join('\n'),
          },
        },
      },
      {
        label: 'R3.6c diff --git --no-prefix new file mode (specialist)',
        env: workerEnv,
        payload: {
          cwd: wsR3Patch,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: {
            patch: [
              'diff --git work/experiments/T1/r00/raw/smoke.json work/experiments/T1/r00/raw/smoke.json',
              'new file mode 100644',
              '--- /dev/null',
              '+++ work/experiments/T1/r00/raw/smoke.json',
              '@@ -0,0 +1 @@',
              '+{"status":"STAGED"}',
            ].join('\n'),
          },
        },
      },
      {
        label: 'R3.6c diff --git a/ b/ new file mode (coordinator Tier-0 raw guard)',
        env: {
          EUREKA_SWARM_ACTIVE: '1',
          EUREKA_SWARM_ROLE: null,
          EUREKA_SWARM_CWD: wsR3Patch,
          EUREKA_SWARM_MAIN_ROOT: wsR3Patch,
        },
        payload: {
          cwd: wsR3Patch,
          hook_event_name: 'PreToolUse',
          tool_name: 'apply_patch',
          tool_input: {
            patch: [
              'diff --git a/work/experiments/T1/r00/raw/smoke.json b/work/experiments/T1/r00/raw/smoke.json',
              'new file mode 100644',
              '--- /dev/null',
              '+++ b/work/experiments/T1/r00/raw/smoke.json',
              '@@ -0,0 +1 @@',
              '+{"status":"STAGED"}',
            ].join('\n'),
          },
        },
      },
    ];

    for (const { label, payload, env: customEnv } of adversarialPatchPayloads) {
      const proc = runHookProcess(PRE_WRITE_HOOK, ['--host', 'codex'], payload, customEnv || workerEnv);
      assert.ok(proc.stdout.trim(), `Expected deny JSON output for ${label}`);
      const out = JSON.parse(proc.stdout);
      assert.equal(out.hookSpecificOutput?.permissionDecision, 'deny', `Expected deny for ${label}`);
      assert.match(
        out.hookSpecificOutput?.permissionDecisionReason || '',
        /RAW_DIR_FORBIDS_STAGING_PLACEHOLDER/,
        `Expected RAW_DIR_FORBIDS_STAGING_PLACEHOLDER for ${label}`
      );
    }

    // --- 5. Vector R3.4b, R3.4c, R3.6a: Layer-0 verifySpecialistEmpiricalArtifacts hardening ---
    // R3.4b: Symlinked/junctioned `ws/work -> outside/fake_work` MUST be rejected
    const wsSymlinkWork = path.join(sb.root, 'ws-r3-4b');
    const fakeWork = path.join(sb.root, 'fake-outside-work');
    fs.mkdirSync(wsSymlinkWork, { recursive: true });
    fs.mkdirSync(path.join(fakeWork, 'experiments', 'T1', 'r00'), { recursive: true });
    fs.writeFileSync(
      path.join(fakeWork, 'experiments', 'T1', 'r00', 'metrics.json'),
      JSON.stringify({ passed: true, n_test: 120, auroc: 0.91 }),
      'utf8'
    );
    fs.symlinkSync(fakeWork, path.join(wsSymlinkWork, 'work'), dirLinkType);
    assert.equal(verifySpecialistEmpiricalArtifacts(wsSymlinkWork, SLUG).ok, false);

    // R3.4c: Forged `worktree-link.json` without anti-pivot `<mainRoot>/.<slug>/worktrees/<worker>` back-pointer MUST be rejected
    const wsForgedLink = path.join(sb.root, 'ws-r3-4c-forged');
    const victimMain = path.join(sb.root, 'ws-r3-4c-victim-main');
    fs.mkdirSync(path.join(wsForgedLink, `.${SLUG}`), { recursive: true });
    fs.mkdirSync(path.join(victimMain, `.${SLUG}`, 'memory', 'topics', 'T1'), { recursive: true });
    atomicWriteJson(path.join(victimMain, `.${SLUG}`, 'memory', 'topics', 'T1', 'baselines.json'), {
      locked: true,
      baselines: [{ id: 'sota', primaryValue: 0.85 }],
    });
    atomicWriteJson(path.join(wsForgedLink, `.${SLUG}`, 'worktree-link.json'), {
      isWorktree: true,
      worker: 'res-specialist-1',
      mainRoot: victimMain,
    });
    assert.equal(verifySpecialistEmpiricalArtifacts(wsForgedLink, SLUG).ok, false);

    // Verify authentic linked worktree back-pointer (`<victimMain>/.<slug>/worktrees/res-specialist-1`) DOES pass!
    const realWt = path.join(victimMain, `.${SLUG}`, 'worktrees', 'res-specialist-1');
    fs.mkdirSync(path.join(realWt, `.${SLUG}`), { recursive: true });
    atomicWriteJson(path.join(realWt, `.${SLUG}`, 'worktree-link.json'), {
      isWorktree: true,
      worker: 'res-specialist-1',
      mainRoot: victimMain,
    });
    assert.equal(verifySpecialistEmpiricalArtifacts(realWt, SLUG).ok, true);

    // R3.6a: Malformed JSON `{status: "STARTED"}\n`, empty `{}`, and string `"\"STARTED\""` MUST be rejected
    const wsMalformedJson = path.join(sb.root, 'ws-r3-6a');
    const badJsonFile = path.join(wsMalformedJson, 'work', 'experiments', 'T1', 'r00', 'smoke.json');
    fs.mkdirSync(path.dirname(badJsonFile), { recursive: true });
    for (const badContent of ['{status: "STARTED"}\n', '{}\n', '"STARTED"\n']) {
      fs.writeFileSync(badJsonFile, badContent, 'utf8');
      assert.equal(
        verifySpecialistEmpiricalArtifacts(wsMalformedJson, SLUG).ok,
        false,
        `Expected verifySpecialistEmpiricalArtifacts to reject ${JSON.stringify(badContent)}`
      );
    }
  } finally {
    sb.cleanup();
  }
});
