import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildCanonicalCoordinatesLockLines,
  inspectCanonicalProjectCoordinates,
  scanCanonicalWorkspaceViolations,
  validateCanonicalWorkspacePath,
} from '../plugin/hooks/lib-canonical-paths.mjs';
import {
  buildStickyAutoRecallMessage,
  evaluatePrePromptSticky,
  inspectWorkspaceResearchState,
} from '../plugin/hooks/lib-sticky-session.mjs';
import {
  FOREGROUND_EXPERIMENT_WRITE_CODE,
  atomicWriteJson,
  checkSwarmOwnership,
  isSwarmClusterLeaseActive,
  pluginSlug,
} from '../plugin/hooks/lib-swarm-scope.mjs';
import { checkWorkspaceLayout, initProjectWorkspace } from '../plugin/hooks/lib-workspace-layout.mjs';
import {
  evolutionPropose,
  memoryAddTopic,
  memoryLockBaselines,
  memoryRecordRound,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { FOREGROUND_EXPERIMENT_BASH_CODE, evaluatePreBashGuard } from '../plugin/hooks/pre-tool-bash.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';
import { handlePostMessage, handleSwarmAction } from '../plugin/hooks/swarm-mcp-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = pluginSlug();
const PRE_WRITE_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-write.mjs');
const PRE_BASH_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-bash.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');

function makeSandbox(prefix) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const ws = path.join(base, 'ws');
  const state = path.join(base, 'state');
  const home = path.join(base, 'home');
  const diag = path.join(base, 'diag');
  for (const d of [ws, state, home, diag]) fs.mkdirSync(d, { recursive: true });
  return {
    base,
    ws,
    state,
    home,
    diag,
    cleanup() {
      fs.rmSync(base, { recursive: true, force: true });
    },
  };
}

function runHookProcess(scriptPath, args, payload, envOverrides = {}) {
  const env = { ...process.env, ...envOverrides };
  for (const [k, v] of Object.entries(envOverrides)) {
    if (v === null || v === undefined) delete env[k];
  }
  return spawnSync(process.execPath, [scriptPath, ...args], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env,
  });
}

test('T3101. [Canonical Ti × rXX × b1..bk Grammar & Ledger Registration Lock] Blocks AI-invented root/work/topic/round/branch folders and doc-zone scripts while guiding to exact next canonical slot', () => {
  const sb = makeSandbox('eureka-v301-grammar-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      mode: 'greenfield',
      topic: 'T1',
      title: 'Canonical Layout Lock Test',
      autoApproveKickoff: true,
    });

    const workerCheck = (rel, role = 'res-specialist') =>
      checkSwarmOwnership({
        cwd: sb.ws,
        filePath: rel,
        toolName: 'write_file',
        explicitRole: role,
      });

    // 1. Forbidden AI-invented paths across all zones
    const forbiddenCases = [
      ['test_ablation.py', 'res-specialist', 'NON_CANONICAL_ROOT_PATH_FORBIDDEN'],
      ['experiments/quick_out.json', 'res-specialist', 'NON_CANONICAL_ROOT_PATH_FORBIDDEN'],
      ['results/summary.csv', 'res-specialist', 'NON_CANONICAL_ROOT_PATH_FORBIDDEN'],
      ['S1/run.py', 'res-specialist', 'NON_CANONICAL_ROOT_PATH_FORBIDDEN'],
      ['work/ablation/run.py', 'res-specialist', 'NON_CANONICAL_WORK_SUBDIR_FORBIDDEN'],
      ['work/my_exp/metrics.json', 'res-specialist', 'NON_CANONICAL_WORK_SUBDIR_FORBIDDEN'],
      ['work/S0/smoke.json', 'res-specialist', 'NON_CANONICAL_WORK_SUBDIR_FORBIDDEN'],
      ['work/quick_try.py', 'res-specialist', 'NON_CANONICAL_WORK_SUBDIR_FORBIDDEN'],
      ['work/topics/focal_loss_idea/TOPIC.md', 'res-lead', 'UNREGISTERED_TOPIC_PATH_FORBIDDEN'],
      ['work/topics/T1_ablation/methods/r01/b1/model.py', 'res-specialist', 'UNREGISTERED_TOPIC_PATH_FORBIDDEN'],
      ['work/topics/T9/methods/r01/b1/model.py', 'res-specialist', 'UNREGISTERED_TOPIC_PATH_FORBIDDEN'],
      ['work/topics/T1/rounds/ablation_notes.md', 'res-specialist', 'NON_CANONICAL_ROUND_PATH_FORBIDDEN'],
      ['work/topics/T1/methods/try_v2/train.py', 'res-specialist', 'NON_CANONICAL_ROUND_PATH_FORBIDDEN'],
      ['work/topics/T1/methods/S1/train.py', 'res-specialist', 'NON_CANONICAL_ROUND_PATH_FORBIDDEN'],
      ['work/topics/T1/methods/r01/focal_variant/train.py', 'res-specialist', 'NON_CANONICAL_BRANCH_PATH_FORBIDDEN'],
      ['work/topics/T1/methods/r01/S2/train.py', 'res-specialist', 'NON_CANONICAL_BRANCH_PATH_FORBIDDEN'],
      ['work/experiments/quick_test/r01/raw/metrics.json', 'res-specialist', 'UNREGISTERED_TOPIC_PATH_FORBIDDEN'],
      ['work/experiments/T9/r01/raw/b1/metrics.json', 'res-specialist', 'UNREGISTERED_TOPIC_PATH_FORBIDDEN'],
      ['work/experiments/T1/ablation_16feat/metrics.json', 'res-specialist', 'NON_CANONICAL_ROUND_PATH_FORBIDDEN'],
      ['work/experiments/T1/r01/my_custom_out/metrics.json', 'res-specialist', 'NON_CANONICAL_EXPERIMENT_PATH_FORBIDDEN'],
      ['work/experiments/T1/r01/raw/S2/metrics.json', 'res-specialist', 'NON_CANONICAL_BRANCH_PATH_FORBIDDEN'],
      ['work/figures/T9/export/fig1.svg', 'res-visualizer', 'UNREGISTERED_TOPIC_PATH_FORBIDDEN'],
      ['work/plan/S3-portal.mjs', 'res-controller', 'EXECUTABLE_SCRIPT_IN_DOC_ZONE_FORBIDDEN'],
      ['work/reviews/audit_S3.py', 'res-reviewer', 'EXECUTABLE_SCRIPT_IN_DOC_ZONE_FORBIDDEN'],
    ];

    for (const [rel, role, expectedCode] of forbiddenCases) {
      const res = workerCheck(rel, role);
      assert.equal(res.allowed, false, `Expected "${rel}" (@${role}) to be blocked`);
      assert.equal(res.code, expectedCode, `Expected code ${expectedCode} for "${rel}", got ${res.code}`);
      assert.match(res.reason, /work\/topics\/T1\/methods\/r01\/b1\//, `Expected exact next-slot hint in "${rel}" error`);
    }

    // 2. Subprocess `pre-tool-write.mjs` blocks across Claude Write & Codex apply_patch
    const workerEnv = {
      SWARM_STATE_ROOT: sb.state,
      PLUGIN_DATA: sb.state,
      EUREKA_SWARM_ACTIVE: '1',
      EUREKA_SWARM_ROLE: 'res-specialist',
      EUREKA_SWARM_CWD: sb.ws,
      EUREKA_SWARM_MAIN_ROOT: sb.ws,
    };
    const claudeDeny = runHookProcess(
      PRE_WRITE_HOOK,
      ['--host', 'claude'],
      {
        cwd: sb.ws,
        tool_name: 'Write',
        tool_input: { file_path: 'work/topics/T1/methods/ablation_16feat/run.py', content: 'print(1)\n' },
      },
      workerEnv
    );
    assert.equal(JSON.parse(claudeDeny.stdout).hookSpecificOutput?.permissionDecision, 'deny');
    assert.match(claudeDeny.stdout, /NON_CANONICAL_ROUND_PATH_FORBIDDEN/);

    const codexDeny = runHookProcess(
      PRE_WRITE_HOOK,
      ['--host', 'codex'],
      {
        cwd: sb.ws,
        hook_event_name: 'PreToolUse',
        tool_name: 'apply_patch',
        tool_input: {
          patch: '*** Begin Patch\n*** Add File: work/experiments/T1/custom_S2/metrics.json\n+{"acc":0.9}\n*** End Patch\n',
        },
      },
      workerEnv
    );
    assert.equal(JSON.parse(codexDeny.stdout).hookSpecificOutput?.permissionDecision, 'deny');
    assert.match(codexDeny.stdout, /NON_CANONICAL_ROUND_PATH_FORBIDDEN/);

    // 3. Canonical Ti × rXX × b1..bk paths pass cleanly, and registering T2 unlocks T2 immediately
    assert.equal(workerCheck('work/topics/T1/methods/r01/b1/model.py', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/topics/T1/methods/r01/b2/src/layer.py', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/topics/T1/rounds/round-01.md', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/experiments/T1/R0/raw/smoke.json', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/experiments/T1/r01/raw/b1/metrics.json', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/experiments/T1/r01/artifacts/b1/ckpt.pt', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/experiments/baselines/s3fifo/smoke.json', 'res-specialist').allowed, true);

    memoryAddTopic({ cwd: sb.ws, topic: 'T2', title: 'Orthogonal Hypothesis T2' });
    assert.equal(workerCheck('work/topics/T2/methods/r01/b1/model.py', 'res-specialist').allowed, true);
    assert.equal(workerCheck('work/experiments/T2/r01/raw/b1/metrics.json', 'res-specialist').allowed, true);
  } finally {
    sb.cleanup();
  }
});

test('T3102. [PROJECT_IDLE Full-Lifecycle Foreground Guard] Multi-turn follow-up after milestone completion blocks foreground ad-hoc experiments (Write & Bash) while keeping read-only Q&A, governance CLIs, and explicit handover intact', () => {
  const sb = makeSandbox('eureka-v301-idle-fg-');
  const prevEnv = {
    SWARM_STATE_ROOT: process.env.SWARM_STATE_ROOT,
    EUREKA_MOCK_RUNNERS_JSON: process.env.EUREKA_MOCK_RUNNERS_JSON,
    EUREKA_DIAGNOSTICS_HOME: process.env.EUREKA_DIAGNOSTICS_HOME,
  };
  try {
    process.env.SWARM_STATE_ROOT = sb.state;
    process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
    process.env.EUREKA_DIAGNOSTICS_HOME = sb.diag;

    initProjectWorkspace({
      cwd: sb.ws,
      mode: 'greenfield',
      topic: 'T1',
      title: 'Multi-Turn Follow-Up Governance',
      autoApproveKickoff: true,
    });

    const disp = handleSwarmAction({
      cwd: sb.ws,
      action: 'dispatch',
      message: 'Run Round 1 baseline and initial exploration',
      spawnReactorInProcess: false,
    });
    assert.equal(disp.ok, true);
    assert.equal(isSwarmClusterLeaseActive(sb.ws), true);

    // Simulate end of milestone batch: closing `[done]` releases `clusterLeaseActive` -> workspace enters `PROJECT_IDLE`
    handlePostMessage({
      cwd: sb.ws,
      as: 'user-liaison',
      text: '[done] Round 1 milestone delivered to user.',
    });
    assert.equal(isSwarmClusterLeaseActive(sb.ws), false);
    const wsState = inspectWorkspaceResearchState(sb.ws);
    assert.equal(wsState.phaseStatus, 'PROJECT_IDLE');

    // 1. In PROJECT_IDLE, foreground liaison attempts to freelance follow-up experiments -> HARDWARE-BLOCKED!
    for (const badWrite of [
      ['test_16feat.py', 'NON_CANONICAL_ROOT_PATH_FORBIDDEN'],
      ['work/ablation_16feat/run.py', 'NON_CANONICAL_WORK_SUBDIR_FORBIDDEN'],
      ['work/topics/T1/methods/try_16/run.py', 'NON_CANONICAL_ROUND_PATH_FORBIDDEN'],
      ['work/topics/T1/methods/r01/b1/train.py', FOREGROUND_EXPERIMENT_WRITE_CODE],
      ['work/experiments/T1/r01/raw/b1/metrics.json', FOREGROUND_EXPERIMENT_WRITE_CODE],
    ]) {
      const [rel, expectedCode] = badWrite;
      const res = checkSwarmOwnership({ cwd: sb.ws, filePath: rel, toolName: 'write_file' });
      assert.equal(res.allowed, false, `Foreground PROJECT_IDLE write "${rel}" must be blocked`);
      assert.equal(res.code, expectedCode);
    }

    const fgEnv = { SWARM_STATE_ROOT: sb.state, EUREKA_DIAGNOSTICS_HOME: sb.diag };
    for (const badCmd of [
      'python work/topics/T1/methods/r01/b1/train.py --max-features 16',
      'python test_16feat.py',
      'mkdir work/ablation_16feat',
      'mkdir exp_v2',
      'echo \'{"acc":0.95}\' > work/experiments/T1/r01/raw/b1/metrics.json',
      `node "${LEDGER_CLI}" evolution propose --cwd "${sb.ws}" --topic T1 --round 1 --branch b1`,
    ]) {
      const bashRes = evaluatePreBashGuard(
        { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: badCmd }, cwd: sb.ws },
        { env: fgEnv, host: 'claude' }
      );
      assert.equal(bashRes.allowed, false, `Foreground PROJECT_IDLE bash "${badCmd}" must be blocked`);
      assert.equal(bashRes.code, FOREGROUND_EXPERIMENT_BASH_CODE);
      assert.match(bashRes.reason, /PROJECT_IDLE/);
    }

    // 2. Read-only inspection, governance CLIs, and non-experiment docs stay 100% open in PROJECT_IDLE
    for (const okCmd of [
      'cat work/PORTFOLIO.md',
      'git status',
      `node "${LEDGER_CLI}" kickoff status --cwd "${sb.ws}" --json`,
      `node "${LEDGER_CLI}" layout-check --cwd "${sb.ws}" --json`,
    ]) {
      const okRes = evaluatePreBashGuard(
        { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: okCmd }, cwd: sb.ws },
        { env: fgEnv, host: 'claude' }
      );
      assert.equal(okRes.allowed, true, `Read-only/governance command "${okCmd}" must stay open`);
    }
    assert.equal(checkSwarmOwnership({ cwd: sb.ws, filePath: 'work/PORTFOLIO.md', toolName: 'write_file' }).allowed, true);
    assert.equal(checkSwarmOwnership({ cwd: sb.ws, filePath: 'README.md', toolName: 'write_file' }).allowed, true);

    // 3. Explicit user `handover` unlocks direct foreground edits/bash; subsequent `talk` re-locks governance!
    handleSwarmAction({ cwd: sb.ws, action: 'handover', note: 'User explicitly requested manual tweak' });
    assert.equal(
      checkSwarmOwnership({ cwd: sb.ws, filePath: 'work/topics/T1/methods/r01/b1/train.py', toolName: 'write_file' }).allowed,
      true
    );
    assert.equal(
      evaluatePreBashGuard(
        {
          hook_event_name: 'PreToolUse',
          tool_name: 'Bash',
          tool_input: { command: 'python work/topics/T1/methods/r01/b1/train.py' },
          cwd: sb.ws,
        },
        { env: fgEnv, host: 'claude' }
      ).allowed,
      true
    );

    handleSwarmAction({
      cwd: sb.ws,
      action: 'talk',
      message: 'Resume standardized round r02 via @res-controller',
      spawnReactorInProcess: false,
    });
    assert.equal(
      checkSwarmOwnership({ cwd: sb.ws, filePath: 'work/topics/T1/methods/r01/b1/train.py', toolName: 'write_file' }).allowed,
      false
    );
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    sb.cleanup();
  }
});

test('T3103. [Per-Turn Coordinate Stamp + 0-Token Drift Check + evolutionPropose Auto-Scaffolding + Stop-Gate mkdir Sweep & Mount Exemption]', () => {
  const sb = makeSandbox('eureka-v301-coords-stop-');
  const mountSb = makeSandbox('eureka-v301-mount-');
  try {
    initProjectWorkspace({
      cwd: sb.ws,
      mode: 'greenfield',
      topic: 'T1',
      title: 'Coordinate Anchor & Auto-Scaffold Test',
      autoApproveKickoff: true,
    });
    fs.mkdirSync(path.join(sb.ws, 'work', 'data'), { recursive: true });
    fs.writeFileSync(path.join(sb.ws, 'work', 'data', 'DATA_PROFILE.md'), '# Data Profile\n- Clean split.\n', 'utf8');

    memoryLockBaselines({
      cwd: sb.ws,
      topic: 'T1',
      canonicalTestCount: 100,
      baselines: [{ slug: 'sota-ref', repoUrl: 'https://github.com/org/sota-ref', commit: '1234567', primary: 0.8 }],
    });
    fs.mkdirSync(path.join(sb.ws, 'work', 'baselines', 'sota-ref'), { recursive: true });
    atomicWriteJson(path.join(sb.ws, 'work', 'baselines', 'sota-ref', 'UPSTREAM_LOCK.json'), {
      repoUrl: 'https://github.com/org/sota-ref',
      commit: '1234567',
    });

    // 1. `evolutionPropose` auto-scaffolds `methods/r01/b1`, `experiments/T1/r01/raw/b1`, and `experiments/T1/r01/artifacts/b1`
    const prop = evolutionPropose({
      cwd: sb.ws,
      topic: 'T1',
      round: 1,
      branch: 'b1',
      layer: 'L3',
      operator: 'local_mutation',
      modality: 'code-patch',
      site: 'loss-reweight',
      hypothesis: 'Tail-class reweighting reduces worst-slice error on dev.',
      ifSupports: 'Keep reweighting and test simplification in r02.',
      ifFalsifies: 'Drop loss reweighting and pivot to L2 feature calibration.',
    });
    assert.equal(prop.ok, true);
    assert.equal(fs.existsSync(path.join(sb.ws, prop.methodBranchDir, 'proposal.json')), true);
    assert.equal(fs.existsSync(path.join(sb.ws, prop.rawBranchDir)), true);
    assert.equal(fs.existsSync(path.join(sb.ws, prop.artifactBranchDir)), true);

    fs.writeFileSync(
      path.join(sb.ws, prop.rawBranchDir, 'metrics.json'),
      JSON.stringify({ primary: 0.85, std: 0.01, n_test: 100 }) + '\n',
      'utf8'
    );
    memoryRecordRound({
      cwd: sb.ws,
      topic: 'T1',
      round: 1,
      winner: 'b1',
      site: 'loss-reweight',
      modality: 'code-patch',
      operator: 'local_mutation',
      beatSota: true,
      summary: 'Round 1 beat SOTA cleanly.',
    });

    // 2. Clean workspace -> injects `CANONICAL COORDINATES LOCK` advancing to `T1 / r02 / b1..bk` with 0 drift warning lines
    const coords = inspectCanonicalProjectCoordinates(sb.ws);
    assert.equal(coords.activeTopic, 'T1');
    assert.deepEqual(coords.completedRoundIds, ['r01']);
    assert.equal(coords.championRoundId, 'r01');
    assert.equal(coords.nextRoundId, 'r02');

    const wsState = inspectWorkspaceResearchState(sb.ws);
    const recallClean = buildStickyAutoRecallMessage({ pluginDir: PLUGIN_DIR, wsState });
    assert.match(recallClean, /CANONICAL COORDINATES LOCK: Active Topic = T1 .* Sealed Rounds = r01 \(champion: r01\) \| NEXT VALID SLOT = T1 \/ r02 \/ b1\.\.bk/);
    assert.doesNotMatch(recallClean, /\[LAYOUT DRIFT DETECTED\]/, 'Clean workspace must emit 0 drift-warning tokens');

    // 3. Simulate shell side-door (`mkdir work/experiments/T1/custom_shell_dir`) bypassing `pre-tool-write.mjs`:
    //    - 0-Token scanner injects 1-line `[LAYOUT DRIFT DETECTED]` reminder
    //    - `checkWorkspaceLayout` & `evaluateStopContract` (`stop-gate.mjs`) catch and block it!
    const rogueDir = path.join(sb.ws, 'work', 'experiments', 'T1', 'custom_shell_dir');
    fs.mkdirSync(rogueDir, { recursive: true });
    fs.writeFileSync(path.join(rogueDir, 'out.json'), '{"acc":0.88}\n', 'utf8');

    const lockWithDrift = buildCanonicalCoordinatesLockLines(sb.ws).join('\n');
    assert.match(lockWithDrift, /\[LAYOUT DRIFT DETECTED\]: Non-canonical path\(s\) found \(work\/experiments\/T1\/custom_shell_dir\)/);

    const layoutBad = checkWorkspaceLayout({ cwd: sb.ws, strict: true });
    assert.equal(layoutBad.ok, false);
    assert.ok(layoutBad.violations.some((v) => v.rule === 'NON_CANONICAL_ROUND_PATH_FORBIDDEN'));

    const stopBlocked = evaluateStopContract(
      { cwd: sb.ws },
      {
        explicitRole: 'res-specialist',
        cwd: sb.ws,
        assistantText: 'EXPERIMENT_STATUS: READY_FOR_REVIEW (work/experiments/T1/r01/raw/metrics.json)',
        turnId: 't3103-stop-drift',
        stateless: true,
      }
    );
    assert.equal(stopBlocked.decision, 'continue');
    assert.match(stopBlocked.reason, /NON_CANONICAL_ROUND_PATH_FORBIDDEN/);

    // Remove rogue dir -> Stop gate passes cleanly!
    fs.rmSync(rogueDir, { recursive: true, force: true });
    const stopClean = evaluateStopContract(
      { cwd: sb.ws },
      {
        explicitRole: 'res-specialist',
        cwd: sb.ws,
        assistantText: 'EXPERIMENT_STATUS: READY_FOR_REVIEW (work/experiments/T1/r01/raw/metrics.json)',
        turnId: 't3103-stop-clean',
        stateless: true,
      }
    );
    assert.equal(stopClean.decision, undefined, `Expected clean Stop-Gate pass, got: ${JSON.stringify(stopClean)}`);

    // 4. `mount` mode user repository (`src/train.py`, `experiments_legacy/old.json`) triggers 0 false-positive drift!
    fs.mkdirSync(path.join(mountSb.ws, 'src'), { recursive: true });
    fs.mkdirSync(path.join(mountSb.ws, 'experiments_legacy'), { recursive: true });
    fs.writeFileSync(path.join(mountSb.ws, 'src', 'train.py'), 'print("existing user repo")\n', 'utf8');
    fs.writeFileSync(path.join(mountSb.ws, 'experiments_legacy', 'old.json'), '{"legacy":true}\n', 'utf8');

    initProjectWorkspace({
      cwd: mountSb.ws,
      mode: 'auto',
      topic: 'T1',
      title: 'Mounted User Repo Exemption',
      autoApproveKickoff: true,
    });
    assert.deepEqual(scanCanonicalWorkspaceViolations(mountSb.ws, { includeDocZoneScripts: true }), []);
    assert.equal(
      validateCanonicalWorkspacePath({ relPosix: 'src/train.py', projectRoot: mountSb.ws }).ok,
      true
    );

    // Sticky prompt hook end-to-end check on mounted repo
    const stickyEnv = { SWARM_STATE_ROOT: mountSb.state, PLUGIN_DATA: mountSb.state };
    evaluatePrePromptSticky(
      { hook_event_name: 'UserPromptSubmit', session_id: 'ses-v301-1', cwd: mountSb.ws, prompt: '$eureka-research-swarm 分析实验' },
      { host: 'codex', env: stickyEnv, pluginDir: PLUGIN_DIR }
    );
    const turn2 = evaluatePrePromptSticky(
      { hook_event_name: 'UserPromptSubmit', session_id: 'ses-v301-1', cwd: mountSb.ws, prompt: '把特征数改成 16 再测一轮' },
      { host: 'codex', env: stickyEnv, pluginDir: PLUGIN_DIR }
    );
    assert.equal(turn2.inject, true);
    assert.match(turn2.context, /CANONICAL COORDINATES LOCK: Active Topic = T1/);
    assert.doesNotMatch(turn2.context, /\[LAYOUT DRIFT DETECTED\]/);
  } finally {
    sb.cleanup();
    mountSb.cleanup();
  }
});
