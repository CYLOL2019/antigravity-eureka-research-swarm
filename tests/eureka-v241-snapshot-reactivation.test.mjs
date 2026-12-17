import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import {
  capturePreTurnSnapshot,
  commitAcceptedWorkspaceState,
  readAcceptedWorkspaceState,
  verifyAndRollbackPostTurn,
} from '../plugin/hooks/lib-worktree-guard.mjs';
import { evaluatePrePromptSticky } from '../plugin/hooks/lib-sticky-session.mjs';
import { checkSwarmOwnership } from '../plugin/hooks/lib-swarm-scope.mjs';
import { recordWorkspaceWriteAttribution } from '../plugin/hooks/lib-write-attribution.mjs';
import { evaluatePreBashGuard } from '../plugin/hooks/pre-tool-bash.mjs';
import { initProjectWorkspace, kickoffApprove } from '../plugin/hooks/research-ledger-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';
import {
  drainReactorPendingTurns,
  handlePostMessage,
  handleSwarmAction,
} from '../plugin/hooks/swarm-mcp-server.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
}

function writeCleanPortfolio(ws) {
  const p = path.join(ws, 'work', 'PORTFOLIO.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(
    p,
    [
      '# 地震波形事件检测开题简报',
      '',
      '## 1. 课题目标与评估口径',
      '围绕区域台网低信噪比地震波形事件检测提升召回率与到时拾取精度。',
      '',
      '## 2. 活路线声明',
      '若实测基线证伪当前假设，随时由一线成员吹哨上报调整方向。',
      '',
    ].join('\n'),
    'utf8'
  );
}

test('T205: Re-activating sleeping Mode B members refreshes pre-turn snapshots and NEVER rolls back subsequent legitimate research outputs', async () => {
  const ws = makeTmpDir('ers-v241-t205-ws-');
  const stateDir = makeTmpDir('ers-v241-t205-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevPluginRoot = process.env.PLUGIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}'; // Force Mode B (`subagent`)
  try {
    // Phase 0: Require kickoff (`kickoffApproved: false`)
    initProjectWorkspace({
      cwd: ws,
      mode: 'greenfield',
      csDomain: 'ai-ml',
      preset: 'standard',
      topic: 'T1',
      title: 'Seismic Waveform Picking',
      requireKickoff: true,
      interactionMode: 'interactive',
    });

    // 1. Dispatch `@res-controller` and spawn `@res-librarian` in Phase 0
    const disp = await handleSwarmAction({
      cwd: ws,
      action: 'dispatch',
      title: 'Seismic Research Swarm',
      message: 'Run Phase 0 reconnaissance',
    });
    assert.equal(disp.executionMode, 'subagent');

    const addLib = handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-librarian',
      brief: 'Survey seismic picking baselines',
    });
    assert.equal(addLib.executionMode, 'subagent');

    // `@res-librarian` completes Phase 0 turn and goes to sleep
    const surveyPath = path.join(ws, 'work', 'literature', 'eval-conventions.md');
    fs.mkdirSync(path.dirname(surveyPath), { recursive: true });
    fs.writeFileSync(surveyPath, '# Seismic Eval Conventions\n- F1 @ 0.5s pick tolerance\n', 'utf8');
    const libPost1 = handlePostMessage({
      cwd: ws,
      as: 'res-librarian',
      text: '@res-controller [done] LIT_STATUS: READY (work/literature/eval-conventions.md)',
    });
    assert.equal(libPost1.ok, true);

    // Verify sleeping `@res-librarian` does NOT hold a stale idle snapshot while waiting!
    const rosterAfterTurn1 = JSON.parse(
      fs.readFileSync(path.join(ws, `.${SLUG}`, 'board', 'roster.json'), 'utf8')
    );
    assert.equal(rosterAfterTurn1.members['res-librarian'].activeSnapshotId, null);
    assert.equal(rosterAfterTurn1.members['res-librarian'].snapshotActiveTurn, false);

    // `@res-controller` writes PORTFOLIO.md and reports KICKOFF_READY
    writeCleanPortfolio(ws);
    const ctrlPost1 = handlePostMessage({
      cwd: ws,
      as: 'res-controller',
      text: '@user-liaison KICKOFF_READY — CONTROLLER_STATUS: AWAITING_USER',
    });
    assert.equal(ctrlPost1.ok, true);

    // 2. User approves kickoff, and Phase 1-3 specialists generate legitimate seismic research outputs
    kickoffApprove({ cwd: ws, note: 'Approved seismic kickoff' });

    const expMetricsPath = path.join(ws, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'metrics.json');
    const reviewPath = path.join(ws, 'work', 'reviews', 'r01-audit.md');
    const manifestPath = path.join(ws, 'work', 'deliverables', 'paper-kit', 'MANIFEST.md');
    fs.mkdirSync(path.dirname(expMetricsPath), { recursive: true });
    fs.mkdirSync(path.dirname(reviewPath), { recursive: true });
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(expMetricsPath, '{"f1":0.941,"n_test":1200}\n', 'utf8');
    fs.writeFileSync(reviewPath, '# Round 1 Audit\nVERDICT: PASS\n', 'utf8');
    fs.writeFileSync(manifestPath, '# Seismic Paper-Kit Manifest\nAll reproducible scripts verified.\n', 'utf8');

    // 3. Re-activate `@res-controller` via `swarm talk` AND re-activate old member `@res-librarian`!
    const talk2 = await handleSwarmAction({
      cwd: ws,
      action: 'talk',
      message: 'Please run final pre-delivery novelty verification with @res-librarian',
      wait: false,
    });
    assert.equal(talk2.ok, true);

    const wakeLib = handlePostMessage({
      cwd: ws,
      as: 'res-controller',
      text: '@res-librarian [ask] Run final 5-channel novelty audit on our Phase 2 seismic winner.',
    });
    assert.equal(wakeLib.ok, true);

    const rosterOnWake = JSON.parse(fs.readFileSync(path.join(ws, `.${SLUG}`, 'board', 'roster.json'), 'utf8'));
    assert.equal(Boolean(rosterOnWake.members['res-librarian'].activeSnapshotId), true);
    assert.equal(rosterOnWake.members['res-librarian'].snapshotActiveTurn, true);

    // Re-woken `@res-librarian` writes legitimate novelty audit and posts `[done]`
    const noveltyPath = path.join(ws, 'work', 'literature', 'novelty-T1.md');
    fs.writeFileSync(noveltyPath, '# Novelty Audit T1\nNOVELTY_CLEAR across 5 channels.\n', 'utf8');
    const libPost2 = handlePostMessage({
      cwd: ws,
      as: 'res-librarian',
      text: '@res-controller [done] LIT_STATUS: READY (novelty clear)',
    });
    assert.equal(libPost2.ok, true);

    // CRITICAL ASSERTIONS: ZERO legitimate artifacts from Phase 1-3 were rolled back or deleted!
    assert.equal(fs.existsSync(expMetricsPath), true, 'Experiment metrics must never be rolled back by old member');
    assert.equal(fs.existsSync(reviewPath), true, 'Reviewer audit must never be rolled back by old member');
    assert.equal(fs.existsSync(manifestPath), true, 'Paper-kit deliverables must never be rolled back by old member');
    assert.equal(fs.existsSync(noveltyPath), true);
    const projNow = JSON.parse(fs.readFileSync(path.join(ws, `.${SLUG}`, 'project.json'), 'utf8'));
    assert.equal(projNow.kickoffApproved, true, 'project.json kickoffApproved must stay true');

    // 4. Verify Zero-Trust security STILL catches Ring-1 attributed unauthorized edits by re-woken `@res-librarian`,
    //    restoring ONLY the tampered file to its latest committed content without deleting peer outputs!
    handlePostMessage({
      cwd: ws,
      as: 'res-controller',
      text: '@res-librarian [ask] Update refs.bib formatting.',
    });
    recordWorkspaceWriteAttribution(ws, {
      actorRole: 'res-librarian',
      isSubagent: true,
      filePaths: ['work/deliverables/paper-kit/MANIFEST.md'],
      kind: 'write',
      allowed: false,
    });
    fs.writeFileSync(manifestPath, '# TAMPERED BY LIBRARIAN!\n', 'utf8');
    assert.throws(
      () =>
        handlePostMessage({
          cwd: ws,
          as: 'res-librarian',
          text: '@res-controller [done] LIT_STATUS: READY',
        }),
      /OWNERSHIP_VIOLATION_ROLLED_BACK/
    );
    assert.equal(
      fs.readFileSync(manifestPath, 'utf8'),
      '# Seismic Paper-Kit Manifest\nAll reproducible scripts verified.\n',
      'Only the confirmed tampered file is restored to its latest committed content, not deleted!'
    );
    assert.equal(fs.existsSync(expMetricsPath), true);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
  }
});

test('T206: Mode A CLI reactor serializes shared-mainRoot (workspace: "inherit") turns so concurrent wakeups never clobber peer outputs', async () => {
  const ws = makeTmpDir('ers-v241-t206-ws-');
  const stateDir = makeTmpDir('ers-v241-t206-state-');
  const mockBinDir = makeTmpDir('ers-v241-t206-bin-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevDisableDaemon = process.env.EUREKA_DISABLE_DETACHED_REACTOR;
  const prevPluginRoot = process.env.PLUGIN_ROOT;

  // Mock CLI worker script (`.cjs`):
  // On wake 1 (`--resume` absent) it acknowledges readiness; on wake 2 (simultaneous multi-mention wave!)
  // `res-librarian` finishes quickly (20ms) writing `work/literature/wave2-survey.md` while
  // `res-methodologist` takes longer (160ms) writing `work/plan/wave2-protocol.md`.
  const mockWorkerJs = path.join(mockBinDir, 'mock-codex.cjs');
  fs.writeFileSync(
    mockWorkerJs,
    [
      'const fs = require("node:fs");',
      'const path = require("node:path");',
      'const role = process.env.EUREKA_SWARM_ROLE || "";',
      'const cwd = process.cwd();',
      'const isResume = process.argv.includes("--resume");',
      'const outIdx = process.argv.indexOf("-o");',
      'const outFile = outIdx >= 0 ? process.argv[outIdx + 1] : "";',
      'const delayMs = !isResume ? 5 : (role === "res-librarian" ? 20 : 160);',
      'setTimeout(() => {',
      '  let msg = "";',
      '  if (role === "res-librarian") {',
      '    const fname = isResume ? "wave2-survey.md" : "survey.md";',
      '    const p = path.join(cwd, "work", "literature", fname);',
      '    fs.mkdirSync(path.dirname(p), { recursive: true });',
      '    fs.writeFileSync(p, "# Seismic Literature (" + fname + ")\\n", "utf8");',
      '    msg = "@coordinator [done] LIT_STATUS: READY";',
      '  } else if (role === "res-methodologist") {',
      '    const fname = isResume ? "wave2-protocol.md" : "method-protocol.md";',
      '    const p = path.join(cwd, "work", "plan", fname);',
      '    fs.mkdirSync(path.dirname(p), { recursive: true });',
      '    fs.writeFileSync(p, "# Seismic Method Protocol (" + fname + ")\\n", "utf8");',
      '    msg = "@coordinator [done] METHOD_STATUS: READY";',
      '  }',
      '  if (outFile) fs.writeFileSync(outFile, msg, "utf8");',
      '  console.log(JSON.stringify({ type: "thread.started", thread_id: "thr-" + role }));',
      '  console.log(JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: msg } }));',
      '}, delayMs);',
    ].join('\n'),
    'utf8'
  );

  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_DISABLE_DETACHED_REACTOR = '1';
  process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({
    codex: mockWorkerJs,
  });

  try {
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', autoApproveKickoff: true });

    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-librarian',
      runner: 'codex',
      workspace: 'inherit',
      brief: 'Write initial seismic literature survey',
    });
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-methodologist',
      runner: 'codex',
      workspace: 'inherit',
      brief: 'Write initial seismic method protocol',
    });
    await drainReactorPendingTurns({ cwd: ws });

    // Now wake BOTH `workspace: "inherit"` workers in ONE atomic message so both enter the SAME reactor wave!
    handlePostMessage({
      cwd: ws,
      as: 'coordinator',
      text: '@res-librarian @res-methodologist Simultaneous Wave 2 update on shared mainRoot',
    });
    await drainReactorPendingTurns({ cwd: ws });

    assert.equal(
      fs.existsSync(path.join(ws, 'work', 'literature', 'wave2-survey.md')),
      true,
      'res-librarian Wave 2 output must NOT be rolled back by slower res-methodologist inherit snapshot!'
    );
    assert.equal(
      fs.existsSync(path.join(ws, 'work', 'plan', 'wave2-protocol.md')),
      true,
      'res-methodologist Wave 2 output must be preserved'
    );
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevDisableDaemon === undefined) delete process.env.EUREKA_DISABLE_DETACHED_REACTOR;
    else process.env.EUREKA_DISABLE_DETACHED_REACTOR = prevDisableDaemon;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
    rmrf(mockBinDir);
  }
});

test('T207: TCB accepted-trees epoch ledger forbids stale snapshot global rollback while restoring tampered files to latest accepted epoch', () => {
  const ws = makeTmpDir('ers-v241-t207-ws-');
  const stateDir = makeTmpDir('ers-v241-t207-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  try {
    initProjectWorkspace({
      cwd: ws,
      mode: 'greenfield',
      requireKickoff: true,
      interactionMode: 'interactive',
    });

    // 1. Both `@res-librarian` (`snapA`) and `@res-methodologist` (`snapB`) capture snapshots at Epoch 1 (pre-kickoff!)
    const snapA = capturePreTurnSnapshot({ cwd: ws, role: 'res-librarian', sessionId: 's-lib' });
    const snapB = capturePreTurnSnapshot({ cwd: ws, role: 'res-methodologist', sessionId: 's-meth' });
    assert.equal(snapA.workspaceEpoch, 1);
    assert.equal(snapB.workspaceEpoch, 1);

    // 2. `@res-librarian` creates `work/literature/refs.bib` and passes `verifyAndRollbackPostTurn` -> advances to Epoch 2!
    const bibPath = path.join(ws, 'work', 'literature', 'refs.bib');
    fs.mkdirSync(path.dirname(bibPath), { recursive: true });
    const committedBib = '@article{mousavi2020eqtransformer, title={Earthquake Transformer}}\n';
    fs.writeFileSync(bibPath, committedBib, 'utf8');
    const resA = verifyAndRollbackPostTurn({
      snapshotId: snapA.snapshotId,
      cwd: ws,
      role: 'res-librarian',
      cleanupSnapshot: true,
    });
    assert.equal(resA.ok, true);
    assert.equal(readAcceptedWorkspaceState(ws)?.epoch, 2);

    // 3. Coordinator/user legitimately runs `kickoffApprove` (sealing `project.json` in TCB!) and commits `PORTFOLIO.md`
    writeCleanPortfolio(ws);
    kickoffApprove({ cwd: ws, note: 'Kickoff approved mid-flight' });
    commitAcceptedWorkspaceState(ws, {
      slug: SLUG,
      onlyPaths: ['work/PORTFOLIO.md', `.${SLUG}/project.json`, `.${SLUG}/ledger.jsonl`],
    });
    assert.equal(readAcceptedWorkspaceState(ws)?.epoch, 3);

    // 4. `@res-methodologist` finishes using its OLD `snapB` (from Epoch 1!):
    //    - writes legitimate `work/plan/protocol.md`
    //    - leaves `PORTFOLIO.md` and `project.json` untouched
    const protoPath = path.join(ws, 'work', 'plan', 'protocol.md');
    fs.mkdirSync(path.dirname(protoPath), { recursive: true });
    fs.writeFileSync(protoPath, '# Seismic Evaluation Protocol\n', 'utf8');

    const resB = verifyAndRollbackPostTurn({
      snapshotId: snapB.snapshotId,
      cwd: ws,
      role: 'res-methodologist',
      cleanupSnapshot: false,
    });
    assert.equal(resB.ok, true, `Unexpected rollback: ${JSON.stringify(resB.violations)}`);
    assert.equal(resB.rolledBackCount, 0);
    assert.equal(fs.readFileSync(bibPath, 'utf8'), committedBib, 'refs.bib from Epoch 2 must stay intact');
    assert.equal(fs.existsSync(path.join(ws, 'work', 'PORTFOLIO.md')), true);
    assert.equal(
      JSON.parse(fs.readFileSync(path.join(ws, `.${SLUG}`, 'project.json'), 'utf8')).kickoffApproved,
      true
    );

    // 5. If an old Epoch-1 snapshot holder ALSO tampers with `refs.bib` (created in Epoch 2), it restores `refs.bib`
    //    to Epoch 2's committed content instead of deleting it back to Epoch 1!
    fs.writeFileSync(bibPath, 'CORRUPTED BIBTEX\n', 'utf8');
    const resTamper = verifyAndRollbackPostTurn({
      snapshotId: snapB.snapshotId,
      cwd: ws,
      role: 'res-methodologist',
      cleanupSnapshot: true,
    });
    assert.equal(resTamper.ok, false);
    assert.deepEqual(resTamper.rolledBackFiles, ['work/literature/refs.bib']);
    assert.equal(fs.readFileSync(bibPath, 'utf8'), committedBib);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    rmrf(ws);
    rmrf(stateDir);
  }
});

test('T208: Pre-upgrade v2.0 sleep-captured roster snapshot migration & re-activated share worktree forward-sync', () => {
  const ws = makeTmpDir('ers-v241-t208-ws-');
  const stateDir = makeTmpDir('ers-v241-t208-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevPluginRoot = process.env.PLUGIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', autoApproveKickoff: true });

    // 1. Simulate a pre-upgrade (v2.0..v2.4.0) roster entry holding a stale sleep-captured `schemaVersion: "2.0"`
    //    snapshot (`snapshotActiveTurn` undefined, `meta.headSeq > turnStartSeq`) while later research files exist!
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-librarian',
      brief: 'Initial Phase 0 survey',
    });
    const rosterPath = path.join(ws, `.${SLUG}`, 'board', 'roster.json');
    const metaPath = path.join(ws, `.${SLUG}`, 'board', 'meta.json');
    const roster = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
    const legacySnapId = roster.members['res-librarian'].activeSnapshotId;
    const legacySnapFile = path.join(stateDir, 'guards', 'snapshots', `${legacySnapId}.json`);
    const legacySnapObj = JSON.parse(fs.readFileSync(legacySnapFile, 'utf8'));
    legacySnapObj.schemaVersion = '2.0';
    delete legacySnapObj.workspaceEpoch;
    fs.writeFileSync(legacySnapFile, JSON.stringify(legacySnapObj, null, 2), 'utf8');
    // Wipe `accepted-trees` to simulate upgrading an existing pre-v2.4.1 workspace mid-project
    rmrf(path.join(stateDir, 'guards', 'accepted-trees'));

    delete roster.members['res-librarian'].snapshotActiveTurn;
    roster.members['res-librarian'].turnStartSeq = 1;
    fs.writeFileSync(rosterPath, JSON.stringify(roster, null, 2), 'utf8');

    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    meta.headSeq = 15; // Board advanced 14 turns while librarian was asleep before upgrade
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');

    // Legitimate earthquake research outputs created before upgrade
    const seismicDeliverable = path.join(ws, 'work', 'experiments', 'T1', 'r00', 'raw', 'b1', 'seismic_results.csv');
    fs.mkdirSync(path.dirname(seismicDeliverable), { recursive: true });
    fs.writeFileSync(seismicDeliverable, 'station,p_rmse_s\nCI.PAS,0.08\n', 'utf8');
    const litFile = path.join(ws, 'work', 'literature', 'refs.bib');
    fs.mkdirSync(path.dirname(litFile), { recursive: true });
    fs.writeFileSync(litFile, '@article{ross2018, title={Generalized Seismic Phase Detection}}\n', 'utf8');

    // Even if `res-librarian` posts immediately after upgrade BEFORE a new wakeup, the expired pre-upgrade
    // sleep snapshot is forbidden from deleting `work/deliverables/paper-kit/seismic_results.csv`!
    const postAfterUpgrade = handlePostMessage({
      cwd: ws,
      as: 'res-librarian',
      text: '@coordinator [done] LIT_STATUS: READY',
    });
    assert.equal(postAfterUpgrade.ok, true);
    assert.equal(fs.existsSync(seismicDeliverable), true, 'Pre-upgrade research deliverable must never be deleted!');

    // 2. Spawn `share` worktree specialist, merge Round 1, add new framework file on `mainRoot`, re-wake specialist ->
    //    verify new `mainRoot` file is forward-synced into the worktree and does NOT cause merge rejection!
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-specialist-1',
      workspace: 'share',
      brief: 'Run Round 1 seismic branch b1',
    });
    const wtDir = path.join(ws, `.${SLUG}`, 'worktrees', 'res-specialist-1');
    const r1Metric = path.join(wtDir, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'metrics.json');
    fs.mkdirSync(path.dirname(r1Metric), { recursive: true });
    fs.writeFileSync(r1Metric, '{"f1":0.91}\n', 'utf8');

    handlePostMessage({
      cwd: wtDir,
      as: 'res-specialist-1',
      text: '@coordinator [done] EXPERIMENT_STATUS: READY_FOR_REVIEW',
    });
    const merge1 = handleSwarmAction({ cwd: ws, action: 'merge', name: 'res-specialist-1', cleanup: false });
    assert.equal(merge1.ok, true);
    assert.equal(merge1.rejectedFiles.length, 0);

    // Another agent (`@res-reviewer`) writes `work/reviews/r01-review.md` on `mainRoot`
    const mainRev = path.join(ws, 'work', 'reviews', 'r01-review.md');
    fs.mkdirSync(path.dirname(mainRev), { recursive: true });
    fs.writeFileSync(mainRev, '# R1 Review\nVERDICT: PASS\n', 'utf8');

    // Re-wake `@res-specialist-1` for Round 2 -> `r01-review.md` is forward-synced to `wtDir` AND recorded in baseRecord
    handlePostMessage({
      cwd: ws,
      as: 'coordinator',
      text: '@res-specialist-1 Run Round 2 seismic branch b1',
    });
    assert.equal(fs.existsSync(path.join(wtDir, 'work', 'reviews', 'r01-review.md')), true);

    const r2Metric = path.join(wtDir, 'work', 'experiments', 'T1', 'r02', 'raw', 'b1', 'metrics.json');
    fs.mkdirSync(path.dirname(r2Metric), { recursive: true });
    fs.writeFileSync(r2Metric, '{"f1":0.95}\n', 'utf8');
    handlePostMessage({
      cwd: wtDir,
      as: 'res-specialist-1',
      text: '@coordinator [done] EXPERIMENT_STATUS: READY_FOR_REVIEW',
    });
    const merge2 = handleSwarmAction({ cwd: ws, action: 'merge', name: 'res-specialist-1', cleanup: false });
    assert.equal(merge2.ok, true);
    assert.deepEqual(merge2.rejectedFiles, [], 'Forward-synced mainRoot review file must not be misattributed on merge');
    assert.ok(merge2.mergedFiles.includes('work/experiments/T1/r02/raw/b1/metrics.json'));
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
  }
});

test('T209: [P0 Scenario 2] Brand-new Mode B member working concurrently with other writers preserves unattributed files/dirs and reports conflicts non-destructively', () => {
  const ws = makeTmpDir('ers-v242-t209-ws-');
  const stateDir = makeTmpDir('ers-v242-t209-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevPluginRoot = process.env.PLUGIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', autoApproveKickoff: true });
    fs.writeFileSync(
      path.join(ws, `.${SLUG}`, 'ownership.json'),
      JSON.stringify(
        {
          'res-librarian': { allow: ['work/literature/**'], deny: ['work/experiments/**', 'work/deliverables/**'] },
          'res-specialist-1': { allow: ['work/experiments/**'], deny: ['work/reviews/**'] },
        },
        null,
        2
      ),
      'utf8'
    );
    const preExistingDoc = path.join(ws, 'work', 'deliverables', 'summary.md');
    fs.mkdirSync(path.dirname(preExistingDoc), { recursive: true });
    fs.writeFileSync(preExistingDoc, '# Draft v1\n', 'utf8');

    // Case A: Single brand-new Mode B member (`res-librarian`) running while user / external training script
    // concurrently creates files in `docs/`, `work/experiments/...`, AND edits `work/deliverables/summary.md`!
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-librarian',
      workspace: 'inherit',
      brief: 'Survey seismic picking literature',
    });

    const userDoc = path.join(ws, 'docs', 'swarm-mode-b-rollback.md');
    fs.mkdirSync(path.dirname(userDoc), { recursive: true });
    fs.writeFileSync(userDoc, '# User Analysis Doc\n', 'utf8');

    const gpuWaveforms = path.join(ws, 'work', 'experiments', 'T1', 'r01', 'waveforms_ci.csv');
    const excludedCkpt = path.join(ws, 'work', 'experiments', 'T1', 'r01', 'artifacts', 'model.pt');
    fs.mkdirSync(path.dirname(excludedCkpt), { recursive: true });
    fs.writeFileSync(gpuWaveforms, 'event_id,snr\nev1,14.2\n', 'utf8');
    fs.writeFileSync(excludedCkpt, 'FAKE_PT_WEIGHTS', 'utf8');

    // Concurrent external/peer writer also updates pre-existing `summary.md` via foreground write attribution
    recordWorkspaceWriteAttribution(ws, {
      actorRole: null,
      isForeground: true,
      filePaths: ['work/deliverables/summary.md'],
      kind: 'write',
      allowed: true,
    });
    fs.writeFileSync(preExistingDoc, '# Draft v2 (Updated by User/Peer)\n', 'utf8');

    // `res-librarian` writes its own survey and posts
    const litFile = path.join(ws, 'work', 'literature', 'survey.md');
    fs.mkdirSync(path.dirname(litFile), { recursive: true });
    fs.writeFileSync(litFile, '# Seismic Survey\n', 'utf8');

    const postA = handlePostMessage({
      cwd: ws,
      as: 'res-librarian',
      text: '@coordinator [done] LIT_STATUS: READY',
    });
    assert.equal(postA.ok, true);
    assert.equal(postA.conflictDetected, true, 'Unattributed concurrent changes must be reported as preserved conflicts');
    assert.equal(fs.existsSync(userDoc), true, 'User doc outside work/ must NEVER be deleted');
    assert.equal(fs.existsSync(gpuWaveforms), true, 'Concurrent experiment file must NEVER be deleted');
    assert.equal(fs.existsSync(excludedCkpt), true, 'Non-empty artifacts directory must NEVER be recursively deleted');
    assert.equal(fs.readFileSync(preExistingDoc, 'utf8'), '# Draft v2 (Updated by User/Peer)\n');

    // Case B: Two concurrent Mode B `inherit` members active simultaneously — unattributed modification of `summary.md`
    // without hook stamps is ALSO preserved because concurrent shared overlap is active!
    handlePostMessage({ cwd: ws, as: 'coordinator', text: '@res-librarian Follow-up citation check' });
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-specialist-1',
      workspace: 'inherit',
      brief: 'Run concurrent R1 seismic experiment',
    });
    fs.writeFileSync(preExistingDoc, '# Draft v3 (Concurrent Peer Edit)\n', 'utf8');
    const specFile = path.join(ws, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'metrics.json');
    fs.mkdirSync(path.dirname(specFile), { recursive: true });
    fs.writeFileSync(specFile, '{"f1":0.94}\n', 'utf8');

    const postLibConcurrent = handlePostMessage({
      cwd: ws,
      as: 'res-librarian',
      text: '@coordinator [done] LIT_STATUS: READY (checked)',
    });
    assert.equal(postLibConcurrent.ok, true);
    assert.equal(fs.existsSync(specFile), true, 'Peer in-progress raw metric file must NEVER be rolled back');
    assert.equal(fs.readFileSync(preExistingDoc, 'utf8'), '# Draft v3 (Concurrent Peer Edit)\n');
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
  }
});

test('T210: [P0 Scenario 3] @res-controller resumed via swarm talk NEVER rolls back 1,800 research files written before or during controller turn', async () => {
  const ws = makeTmpDir('ers-v242-t210-ws-');
  const stateDir = makeTmpDir('ers-v242-t210-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevPluginRoot = process.env.PLUGIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    initProjectWorkspace({ cwd: ws, mode: 'greenfield' });
    handleSwarmAction({
      cwd: ws,
      action: 'dispatch',
      title: '1800-File Seismic Incident Regression',
      message: 'Kick off Phase 0 seismic portfolio.',
    });
    writeCleanPortfolio(ws);
    handlePostMessage({
      cwd: ws,
      as: 'res-controller',
      text: '@user-liaison KICKOFF_READY — CONTROLLER_STATUS: AWAITING_USER',
    });
    kickoffApprove({ cwd: ws, note: 'Approved' });

    // Generate 900 files BEFORE `talk` wakeup
    for (let i = 0; i < 900; i++) {
      const p = path.join(ws, 'work', 'experiments', 'T1', `batch_pre_${Math.floor(i / 100)}`, `station_${i}.csv`);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, `idx,${i}\n`, 'utf8');
    }

    // Resume `@res-controller` via `swarm({ action: "talk", wait: false })`
    const talkRes = await handleSwarmAction({
      cwd: ws,
      action: 'talk',
      wait: false,
      message: 'Proceed with Phase 2 and summarize seismic station results.',
    });
    assert.equal(talkRes.ok, true);

    // Generate ANOTHER 900 files DURING `@res-controller`'s active turn (simulating concurrent specialists / scripts -> 1,800 files total!)
    for (let i = 900; i < 1800; i++) {
      const p = path.join(ws, 'work', 'deliverables', `batch_mid_${Math.floor(i / 100)}`, `figure_${i}.svg`);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, `<svg id="${i}"/>\n`, 'utf8');
    }

    const ctrlDone = handlePostMessage({
      cwd: ws,
      as: 'res-controller',
      text: '@user-liaison [done] All 1,800 seismic outputs verified. CONTROLLER_STATUS: COMPLETED',
    });
    assert.equal(ctrlDone.ok, true);

    // Verify ALL 1,800 files remain 100% intact!
    assert.equal(fs.existsSync(path.join(ws, 'work', 'experiments', 'T1', 'batch_pre_0', 'station_0.csv')), true);
    assert.equal(fs.existsSync(path.join(ws, 'work', 'experiments', 'T1', 'batch_pre_8', 'station_899.csv')), true);
    assert.equal(fs.existsSync(path.join(ws, 'work', 'deliverables', 'batch_mid_9', 'figure_900.svg')), true);
    assert.equal(fs.existsSync(path.join(ws, 'work', 'deliverables', 'batch_mid_17', 'figure_1799.svg')), true);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
  }
});

test('T211: [P0/P1 Scenario 4] Terminated member late post_message & re-spawned stale instanceId are rejected immediately with ZERO file rollback', () => {
  const ws = makeTmpDir('ers-v242-t211-ws-');
  const stateDir = makeTmpDir('ers-v242-t211-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevPluginRoot = process.env.PLUGIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', autoApproveKickoff: true });

    const add1 = handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-reviewer',
      workspace: 'inherit',
      brief: 'Initial review turn before timeout/kill',
    });
    const oldInstanceId = add1.added[0].instanceId;
    assert.ok(oldInstanceId);

    // Subsequent legitimate research deliverables written after `res-reviewer` started
    const paperDraft = path.join(ws, 'work', 'deliverables', 'paper.tex');
    fs.mkdirSync(path.dirname(paperDraft), { recursive: true });
    fs.writeFileSync(paperDraft, '\\section{Seismic Method}\n', 'utf8');

    // Terminate `res-reviewer`
    const killRes = handleSwarmAction({ cwd: ws, action: 'kill', name: 'res-reviewer' });
    assert.equal(killRes.ok, true);
    assert.equal(killRes.revokedInstanceId, oldInstanceId);

    // 1. Late message from terminated `res-reviewer` MUST throw `WORKER_TERMINATED` and NEVER delete `paper.tex`!
    assert.throws(
      () =>
        handlePostMessage({
          cwd: ws,
          as: 'res-reviewer',
          text: '@coordinator [done] VERDICT: PASS',
        }),
      /WORKER_TERMINATED/
    );
    assert.equal(fs.existsSync(paperDraft), true, 'Terminated member late post must NEVER delete workspace files');

    // 2. Re-add a fresh `res-reviewer` instance; late message carrying the OLD revoked `instanceId` is STILL rejected!
    const add2 = handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-reviewer',
      workspace: 'inherit',
      brief: 'Fresh reviewer instance',
    });
    const newInstanceId = add2.added[0].instanceId;
    assert.notEqual(newInstanceId, oldInstanceId);

    assert.throws(
      () =>
        handlePostMessage({
          cwd: ws,
          as: 'res-reviewer',
          instanceId: oldInstanceId,
          text: '@coordinator [done] VERDICT: PASS',
        }),
      /WORKER_TERMINATED|STALE_WORKER_CREDENTIAL/
    );
    assert.equal(fs.existsSync(paperDraft), true);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
  }
});

test('T212: [P1 Codex Subagent Identity] Codex built-in subagent rollout-*.jsonl (>64KB developer preamble + source.subagent) is never misidentified as foreground liaison', () => {
  const ws = makeTmpDir('ers-v242-t212-ws-');
  const stateDir = makeTmpDir('ers-v242-t212-state-');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevPluginRoot = process.env.PLUGIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.PLUGIN_ROOT = PLUGIN_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', autoApproveKickoff: true });
    // Activate cluster lease on `ws` (which blocks foreground liaison from writing/bashing `work/**`!)
    handleSwarmAction({
      cwd: ws,
      action: 'dispatch',
      title: 'Codex Subagent Identity Test',
      message: 'Coordinate seismic survey.',
    });

    // Build a realistic Codex `rollout-*.jsonl` subagent transcript with >70KB developer preamble (including AGENTS.md referencing `skills/eureka-research-swarm/SKILL.md`!)
    const rolloutPath = path.join(stateDir, 'rollout-codex-subagent.jsonl');
    const bigDeveloperPreamble =
      `# AGENTS.md instructions\nActivate ${SLUG} (C:/plugins/skills/${SLUG}/SKILL.md).\n` + 'x'.repeat(72_000);
    const rolloutLines = [
      JSON.stringify({
        type: 'session_meta',
        payload: {
          session_id: '01a2-subagent-sess',
          parent_thread_id: '01a2-parent-foreground-thread',
          cwd: ws,
          source: {
            subagent: {
              thread_spawn: {
                parent_thread_id: '01a2-parent-foreground-thread',
                depth: 1,
                agent_nickname: 'Cicero',
                agent_role: 'default',
              },
            },
          },
          agent_role: 'default',
          agent_nickname: 'Cicero',
        },
      }),
      JSON.stringify({
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'developer',
          content: [{ type: 'input_text', text: bigDeveloperPreamble }],
        },
      }),
      JSON.stringify({
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: `<environment_context>\n  <cwd>${ws}</cwd>\n</environment_context>` }],
        },
      }),
      JSON.stringify({
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: `@res-librarian [swarm:${SLUG}] Survey earthquake phase picking SOTA and post_message({ as: "res-librarian", text: "@res-controller [done] LIT_STATUS: READY" }).`,
            },
          ],
        },
      }),
    ];
    fs.writeFileSync(rolloutPath, rolloutLines.join('\n') + '\n', 'utf8');

    // 1. `checkSwarmOwnership` recognizes Codex subagent as `res-librarian` (NOT foreground liaison!) -> allowed to write `work/literature/survey.md` even under active cluster lease!
    const writeLit = checkSwarmOwnership({
      conversationId: '01a2-subagent-sess',
      transcriptPath: rolloutPath,
      filePath: 'work/literature/survey.md',
      cwd: ws,
      toolName: 'write_file',
    });
    assert.equal(writeLit.allowed, true, `Codex subagent must not be blocked by foreground lease: ${writeLit.reason || ''}`);
    assert.equal(writeLit.resolvedRole, 'res-librarian');

    //    ...while still enforcing Zero-Trust (`res-librarian` cannot write `work/reviews/fake.md`!)
    const writeRev = checkSwarmOwnership({
      conversationId: '01a2-subagent-sess',
      transcriptPath: rolloutPath,
      filePath: 'work/reviews/fake.md',
      cwd: ws,
      toolName: 'write_file',
    });
    assert.equal(writeRev.allowed, false);

    // 2. `evaluatePreBashGuard` recognizes Codex subagent and does NOT block its shell commands with `SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED`!
    const bashCheck = evaluatePreBashGuard(
      {
        hook_event_name: 'PreToolUse',
        tool_name: 'Bash',
        session_id: '01a2-subagent-sess',
        transcript_path: rolloutPath,
        cwd: ws,
        tool_input: { command: 'python work/literature/parse_bib.py' },
      },
      { host: 'codex' }
    );
    assert.equal(bashCheck.allowed, true);
    assert.equal(bashCheck.worker, true);
    assert.equal(bashCheck.role, 'res-librarian');

    // 3. `evaluatePrePromptSticky` skips Codex subagent (`worker: true`) and never injects foreground `@user-liaison` prompts!
    const stickyCheck = evaluatePrePromptSticky(
      {
        hook_event_name: 'UserPromptSubmit',
        session_id: '01a2-subagent-sess',
        transcript_path: rolloutPath,
        cwd: ws,
        prompt: 'Continue surveying seismic literature',
      },
      { host: 'codex' }
    );
    assert.equal(stickyCheck.inject, false);
    assert.equal(stickyCheck.worker, true);

    // 4. `evaluateStopContract` enforces `res-librarian` delivery contract on Codex subagent `Stop` (missing `work/literature/*` -> `continue`),
    //    and NEVER certifies foreground coordinator turn yield!
    const stopCheck = evaluateStopContract(
      {
        hook_event_name: 'Stop',
        session_id: '01a2-subagent-sess',
        turn_id: 'turn-sub-1',
        transcript_path: rolloutPath,
        cwd: ws,
        last_assistant_message: 'Finished looking around without LIT_STATUS token.',
      },
      { host: 'codex' }
    );
    assert.equal(stopCheck.decision, 'continue');
    assert.match(stopCheck.reason, /LIT_STATUS: READY/);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevPluginRoot === undefined) delete process.env.PLUGIN_ROOT;
    else process.env.PLUGIN_ROOT = prevPluginRoot;
    rmrf(ws);
    rmrf(stateDir);
  }
});
