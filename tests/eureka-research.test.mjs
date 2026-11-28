import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import {
  checkRoleReuse,
  forgeAgent,
  listForgedAgents,
  validateExtRoleName,
  validateForgedAgent,
} from '../plugin/hooks/forge-agent-cli.mjs';
import { atomicWriteJson, checkSwarmOwnership } from '../plugin/hooks/lib-swarm-scope.mjs';
import {
  appendLedgerEntry,
  approveSchedule,
  computeConfigFingerprint,
  consumeBudget,
  getBudgetStatus,
  getQueueStatus,
  initResearchWorkspace,
  lookupCache,
  recordCacheFailure,
  recordCacheSuccess,
  recordSmokeGate,
  releaseSlot,
  summarizeLedger,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;
const PRE_TOOL_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-write.mjs');
const STOP_HOOK = path.join(PLUGIN_DIR, 'hooks', 'stop-gate.mjs');
const FORGE_CLI = path.join(PLUGIN_DIR, 'hooks', 'forge-agent-cli.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');
const LOCK_CLI = path.join(PLUGIN_DIR, 'hooks', 'swarm-lock-cli.mjs');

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

test('T14. Hard Kernel Invariants override misconfigured ownership.json for reviewers, reproducers, and leads', () => {
  const tmp = makeTmpDir('eureka-t14-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    // Deliberately misconfigure ownership.json to grant overly broad `work/**` to restricted roles
    atomicWriteJson(path.join(tmp, `.${SLUG}`, 'ownership.json'), {
      'res-reviewer': { allow: ['work/**'] },
      'fw-reproducer': { allow: ['work/**'] },
      'res-lead': { allow: ['work/**'] },
      'res-methodologist': { allow: ['work/**'] },
      'res-scheduler': { allow: ['work/**'] },
    });

    const reviewerTx = writeWorkerTranscript(tmp, 'reviewer.jsonl', 'res-reviewer');
    const reproTx = writeWorkerTranscript(tmp, 'repro.jsonl', 'fw-reproducer');
    const leadTx = writeWorkerTranscript(tmp, 'lead.jsonl', 'res-lead');
    const methodTx = writeWorkerTranscript(tmp, 'method.jsonl', 'res-methodologist');

    // @res-reviewer blocked outside work/reviews/** despite ownership.json allowing work/**
    const revBad1 = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't14-rev',
        transcriptPath: reviewerTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'deliverables', 'paper.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(revBad1.decision, 'deny');
    assert.match(revBad1.reason, /Zero-Trust Verifier Guard/);

    const revBad2 = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't14-rev',
        transcriptPath: reviewerTx,
        cwd: tmp,
        toolCall: { name: 'edit_file', args: { Path: path.join(tmp, 'work', 'experiments', 'runs', 'r1', 'analysis.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(revBad2.decision, 'deny');

    const revGood = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't14-rev',
        transcriptPath: reviewerTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'reviews', 'r1-audit.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(revGood.decision, 'allow');

    // @fw-reproducer blocked outside work/repro-reports/**
    const reproBad = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't14-repro',
        transcriptPath: reproTx,
        cwd: tmp,
        toolCall: { name: 'edit_file', args: { Path: path.join(tmp, 'work', 'framework', 'runner.mjs') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(reproBad.decision, 'deny');
    assert.match(reproBad.reason, /Zero-Trust Reproducer Guard/);

    const reproGood = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't14-repro',
        transcriptPath: reproTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'repro-reports', 'r1-repro.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(reproGood.decision, 'allow');

    // @res-lead & @res-methodologist blocked from experiments/deliverables/reviews, allowed on plan/literature
    for (const [id, tx] of [
      ['t14-lead', leadTx],
      ['t14-method', methodTx],
    ]) {
      const badExp = runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: id,
          transcriptPath: tx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'experiments', 'r1', 'out.json') } },
        },
        { PLUGIN_DATA: stateDir }
      );
      assert.equal(badExp.decision, 'deny');
      assert.match(badExp.reason, /Zero-Trust Planner\/Lead Guard/);

      const badDeliv = runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: id,
          transcriptPath: tx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'deliverables', 'final.md') } },
        },
        { PLUGIN_DATA: stateDir }
      );
      assert.equal(badDeliv.decision, 'deny');
    }

    const leadPlanOk = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't14-lead',
        transcriptPath: leadTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'plan', 'problem-sheet.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(leadPlanOk.decision, 'allow');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T15. Raw experimental evidence immutability guard allows create/append by specialist and blocks overwrite/edit', () => {
  const tmp = makeTmpDir('eureka-t15-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    const specTx = writeWorkerTranscript(tmp, 'spec1.jsonl', 'res-specialist-1');
    const synthTx = writeWorkerTranscript(tmp, 'synth.jsonl', 'res-synthesizer');
    const rawLog = path.join(tmp, 'work', 'experiments', 'runs', 'r1', 'raw', 'log.json');

    // 1. Initial creation of non-existent raw log by @res-specialist-1 -> ALLOWED
    const createRes = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't15-spec1',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: rawLog } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(createRes.decision, 'allow');

    // Materialize non-empty raw log on disk
    fs.mkdirSync(path.dirname(rawLog), { recursive: true });
    fs.writeFileSync(rawLog, '{"step":1,"p99_us":310.4}\n', 'utf8');

    // 2. Append: true on existing non-empty raw log -> ALLOWED
    const appendRes = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't15-spec1',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: rawLog, Append: true } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(appendRes.decision, 'allow');

    // 3. edit_file on raw log -> DENIED
    const editRes = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't15-spec1',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'edit_file', args: { Path: rawLog } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(editRes.decision, 'deny');
    assert.match(editRes.reason, /Zero-Trust Raw Evidence Guard/);

    // 4. Overwrite without Append: true on existing non-empty raw log -> DENIED
    const overwriteRes = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't15-spec1',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: rawLog, Overwrite: true } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(overwriteRes.decision, 'deny');
    assert.match(overwriteRes.reason, /Zero-Trust Raw Evidence Guard/);

    // 5. Non-specialist (@res-synthesizer) writing to raw/ -> DENIED even for a new file
    const synthRaw = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't15-synth',
        transcriptPath: synthTx,
        cwd: tmp,
        toolCall: {
          name: 'write_file',
          args: { Path: path.join(tmp, 'work', 'experiments', 'raw', 'tampered.json') },
        },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(synthRaw.decision, 'deny');
    assert.match(synthRaw.reason, /Zero-Trust Raw Evidence Guard/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T16. Sharded worker inheritance (`res-specialist-3`, `fw-developer-2`) and fail-closed unregistered `ext-*` guard', () => {
  const tmp = makeTmpDir('eureka-t16-');
  const stateDir = path.join(tmp, 'plugin-data');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = stateDir;
  try {
    atomicWriteJson(path.join(tmp, `.${SLUG}`, 'ownership.json'), {
      'res-specialist': { allow: ['work/experiments/**'], deny: ['work/framework/**'] },
      'fw-developer': { allow: ['work/framework/modules/**'], deny: ['work/experiments/**'] },
    });

    const spec3Tx = writeWorkerTranscript(tmp, 'spec3.jsonl', 'res-specialist-3');
    const dev2Tx = writeWorkerTranscript(tmp, 'dev2.jsonl', 'fw-developer-2');
    const rogueTx = writeWorkerTranscript(tmp, 'rogue.jsonl', 'ext-rogue');

    assert.equal(
      checkSwarmOwnership({
        conversationId: 't16-s3',
        transcriptPath: spec3Tx,
        filePath: path.join(tmp, 'work', 'experiments', 'runs', 's3', 'analysis', 'table.md'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't16-s3',
        transcriptPath: spec3Tx,
        filePath: path.join(tmp, 'work', 'framework', 'modules', 'core.mjs'),
        cwd: tmp,
      }).allowed,
      false
    );

    assert.equal(
      checkSwarmOwnership({
        conversationId: 't16-d2',
        transcriptPath: dev2Tx,
        filePath: path.join(tmp, 'work', 'framework', 'modules', 'adapter.mjs'),
        cwd: tmp,
      }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        conversationId: 't16-d2',
        transcriptPath: dev2Tx,
        filePath: path.join(tmp, 'work', 'experiments', 'runs', 's3', 'analysis', 'table.md'),
        cwd: tmp,
      }).allowed,
      false
    );

    // Unregistered @ext-rogue is denied everywhere (fail closed)
    const rogueAttempt = checkSwarmOwnership({
      conversationId: 't16-rogue',
      transcriptPath: rogueTx,
      filePath: path.join(tmp, 'work', 'extensions', 'ext-rogue', 'payload.md'),
      cwd: tmp,
    });
    assert.equal(rogueAttempt.allowed, false);
    assert.match(rogueAttempt.reason, /Zero-Trust Extension Guard/);
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T17. All 13 built-in CS research roles enforce Stop gate status codes and physical artifact anti-hallucination checks', () => {
  const cases = [
    {
      suffix: 'lead',
      role: 'res-lead',
      validText: 'LEAD_STATUS: READY — problem sheet & ownership locked.',
      setupFiles: (cwd) => {
        atomicWriteJson(path.join(cwd, `.${SLUG}`, 'ownership.json'), {});
        fs.mkdirSync(path.join(cwd, 'work', 'plan'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'plan', 'problem-sheet.md'), '# Problem\n');
      },
    },
    {
      suffix: 'librarian',
      role: 'res-librarian',
      validText: 'LIT_STATUS: READY — verified 12 primary arXiv sources.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'literature'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'literature', 'matrix.md'), '# Citations\n');
      },
    },
    {
      suffix: 'methodologist',
      role: 'res-methodologist',
      validText: 'METHOD_STATUS: READY — baseline & ablation matrix frozen.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'plan'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'plan', 'method-protocol.md'), '# Method\n');
      },
    },
    {
      suffix: 'specialist',
      role: 'res-specialist-1',
      validText: 'EXPERIMENT_STATUS: READY_FOR_REVIEW — YCSB benchmark finished.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'experiments', 'r1'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'experiments', 'r1', 'metrics.json'), '{"p99":210}\n');
      },
    },
    {
      suffix: 'synthesizer',
      role: 'res-synthesizer',
      validText: 'SYNTHESIS_STATUS: READY_FOR_REVIEW — claim-evidence report complete.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'deliverables'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'deliverables', 'report.md'), '# Report\n');
      },
    },
    {
      suffix: 'reviewer',
      role: 'res-reviewer',
      validText: 'VERDICT: NEEDS_MORE_EVIDENCE — run 3 additional random seeds.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'reviews'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'reviews', 'r1-review.md'), '# Review\n');
      },
    },
    {
      suffix: 'evolver',
      role: 'res-evolver',
      validText: 'EVOLVE_DECISION: MODIFY — isolate lock contention bottleneck.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, `.${SLUG}`), { recursive: true });
        fs.writeFileSync(path.join(cwd, `.${SLUG}`, 'ledger.jsonl'), '{"entryId":"R1"}\n');
      },
    },
    {
      suffix: 'scheduler',
      role: 'res-scheduler',
      validText: 'SCHEDULE_STATUS: APPROVED — smoke test verified.',
      setupFiles: (cwd) => {
        atomicWriteJson(path.join(cwd, `.${SLUG}`, 'budget.json'), { schemaVersion: 1 });
      },
    },
    {
      suffix: 'arch',
      role: 'fw-architect',
      validText: 'ARCH_STATUS: READY — runner plugin contract defined.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'plan', 'framework'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'plan', 'framework', 'interfaces.md'), '# API\n');
      },
    },
    {
      suffix: 'dev',
      role: 'fw-developer-1',
      validText: 'DEV_STATUS: READY_FOR_INTEGRATION — dataset loader & unit tests green.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'framework', 'modules'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'framework', 'modules', 'loader.mjs'), 'export const ok = true;\n');
      },
    },
    {
      suffix: 'integrator',
      role: 'fw-integrator',
      validText: 'INTEGRATION_STATUS: PIPELINE_READY — end-to-end smoke script verified.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'framework'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'framework', 'smoke.mjs'), 'console.log("ok");\n');
      },
    },
    {
      suffix: 'reproducer',
      role: 'fw-reproducer',
      validText: 'REPRO_VERDICT: REPRODUCIBLE — clean-room metrics within 0.2% tolerance.',
      setupFiles: (cwd) => {
        fs.mkdirSync(path.join(cwd, 'work', 'repro-reports'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'work', 'repro-reports', 'repro.md'), '# Repro\n');
      },
    },
    {
      suffix: 'foundry',
      role: 'role-foundry',
      validText: 'FOUNDRY_STATUS: FORGED — created ext-lean-prover.',
      setupFiles: (cwd) => {
        atomicWriteJson(path.join(cwd, `.${SLUG}`, 'ownership.json'), {});
        const skDir = path.join(cwd, `.${SLUG}`, 'custom-skills', 'ext-lean-prover');
        fs.mkdirSync(skDir, { recursive: true });
        fs.writeFileSync(path.join(skDir, 'SKILL.md'), '---\nname: ext-lean-prover\ndescription: test\n---\n');
      },
    },
  ];

  const rootTmp = makeTmpDir('eureka-t17-');
  const prevData = process.env.PLUGIN_DATA;
  process.env.PLUGIN_DATA = path.join(rootTmp, 'plugin-data');
  try {
    for (const c of cases) {
      const roleDir = path.join(rootTmp, c.suffix);
      fs.mkdirSync(roleDir, { recursive: true });
      const skillVirtualPath = `/plugins/${SLUG}/skills/${SLUG}-${c.suffix}/SKILL.md`;

      // 1. Missing status code -> blocked
      const missingTx = writeWorkerTranscript(roleDir, 'missing.jsonl', c.role, [
        { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: skillVirtualPath } }] },
        { type: 'PLANNER_RESPONSE', content: 'Finished my work without status tag.' },
      ]);
      const resMissing = evaluateStopContract({
        conversationId: `t17-missing-${c.suffix}`,
        transcriptPath: missingTx,
        cwd: roleDir,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      });
      assert.equal(resMissing.decision, 'continue', `Expected missing status block for role suffix "${c.suffix}"`);
      assert.match(resMissing.reason, /DELIVERY_CONTRACT_UNMET/);

      // 2. Status code present, but disk artifact missing -> blocked (anti-hallucination)
      const hallucTx = writeWorkerTranscript(roleDir, 'halluc.jsonl', c.role, [
        { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: skillVirtualPath } }] },
        { type: 'PLANNER_RESPONSE', content: c.validText },
      ]);
      const resHalluc = evaluateStopContract({
        conversationId: `t17-halluc-${c.suffix}`,
        transcriptPath: hallucTx,
        cwd: roleDir,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      });
      assert.equal(resHalluc.decision, 'continue', `Expected hallucinated file block for role suffix "${c.suffix}"`);

      // 3. Write real non-empty artifact on disk -> passes cleanly
      c.setupFiles(roleDir);
      const resValid = evaluateStopContract({
        conversationId: `t17-valid-${c.suffix}`,
        transcriptPath: hallucTx,
        cwd: roleDir,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      });
      assert.deepEqual(resValid, {}, `Expected valid contract pass for role suffix "${c.suffix}"`);
    }
  } finally {
    if (prevData === undefined) delete process.env.PLUGIN_DATA;
    else process.env.PLUGIN_DATA = prevData;
    fs.rmSync(rootTmp, { recursive: true, force: true });
  }
});

test('T18. Dynamic forged role loading `.eureka-research-swarm/custom-skills/ext-<slug>/SKILL.md` enforces Stop gate', () => {
  const tmp = makeTmpDir('eureka-t18-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    const customSkillPath = path.join(tmp, `.${SLUG}`, 'custom-skills', 'ext-lean-prover', 'SKILL.md');
    fs.mkdirSync(path.dirname(customSkillPath), { recursive: true });
    fs.writeFileSync(customSkillPath, '---\nname: ext-lean-prover\ndescription: Lean4\n---\n', 'utf8');

    // 1. Missing EXT_DELIVERABLE_STATUS -> blocked once with ext-lean-prover skill name
    const txNoStatus = writeWorkerTranscript(tmp, 'ext-nostatus.jsonl', 'ext-lean-prover', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: customSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: 'Proved lemma 1.' },
    ]);
    const blockNoStatus = runHook(
      STOP_HOOK,
      {
        conversationId: 't18-nostatus',
        transcriptPath: txNoStatus,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockNoStatus.decision, 'continue');
    assert.match(blockNoStatus.reason, /DELIVERY_CONTRACT_UNMET \(ext-lean-prover\)/);

    // 2. Status present in post_message, but work/extensions/ext-lean-prover/ is empty -> blocked once
    const txEmptyDir = writeWorkerTranscript(tmp, 'ext-emptydir.jsonl', 'ext-lean-prover', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: customSkillPath } }] },
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'post_message', args: { text: '@res-reviewer EXT_DELIVERABLE_STATUS: READY_FOR_REVIEW' } }],
      },
      { type: 'PLANNER_RESPONSE', content: 'Submitted for review.' },
    ]);
    const blockEmpty = runHook(
      STOP_HOOK,
      {
        conversationId: 't18-emptydir',
        transcriptPath: txEmptyDir,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockEmpty.decision, 'continue');
    assert.match(blockEmpty.reason, /work\/extensions\/ext-lean-prover\//);

    // 3. Non-empty proof file written under work/extensions/ext-lean-prover/ -> passes!
    const outDir = path.join(tmp, 'work', 'extensions', 'ext-lean-prover');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'Lemma1.lean'), 'theorem t1 : 1 + 1 = 2 := rfl\n', 'utf8');

    const passRes = runHook(
      STOP_HOOK,
      {
        conversationId: 't18-valid',
        transcriptPath: txEmptyDir,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.deepEqual(passRes, {});
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T19. forge-agent-cli enforces Reuse-Before-Forge gate, role collision blocks, and MCP prefix validation', () => {
  const tmp = makeTmpDir('eureka-t19-');
  try {
    // 1. Routine literature comparison triggers REUSE_EXISTING (exit 3)
    const reuseCli = runCli(FORGE_CLI, [
      'check-reuse',
      '--capability',
      '检索对比 5 篇分布式一致性论文',
      '--json',
    ]);
    assert.equal(reuseCli.status, 3);
    const reuseJson = JSON.parse(reuseCli.stdout);
    assert.equal(reuseJson.decision, 'REUSE_EXISTING');
    assert.equal(reuseJson.suggestedRole, 'res-librarian');

    // 2. Specialized toolchain task returns FORGE_ELIGIBLE (exit 0)
    const elig = checkRoleReuse({
      capability: 'Mechanize consensus safety invariants in Lean 4',
      hasUniqueToolchain: true,
      hasDistinctArtifact: true,
    });
    assert.equal(elig.decision, 'FORGE_ELIGIBLE');

    // 3. Collision & reserved names rejected
    for (const badName of [
      'pm-helper',
      'qa-bot',
      'reviewer-2',
      'res-hack',
      'fw-custom',
      'coordinator',
      'role-foundry',
      'ext-reviewer',
      'ext-pm-lead',
    ]) {
      const check = validateExtRoleName(badName);
      assert.equal(check.ok, false, `Expected "${badName}" to be rejected`);
      assert.equal(check.code, 'COLLISION_OR_RESERVED_ROLE_NAME');
    }

    // 4. Unprefixed MCP server name rejected via CLI with exit 2
    const badMcpCli = runCli(FORGE_CLI, [
      'forge',
      '--name',
      'ext-lean-prover',
      '--mcps',
      'lean-lsp-unprefixed',
      '--cwd',
      tmp,
      '--json',
    ]);
    assert.equal(badMcpCli.status, 2);
    assert.match(badMcpCli.stdout, /UNPREFIXED_MCP_NAME/);

    // 5. Protected output directory rejected with exit 2
    const badDirCli = runCli(FORGE_CLI, [
      'forge',
      '--name',
      'ext-lean-prover',
      '--output-dir',
      'work/reviews/ext-lean-prover',
      '--cwd',
      tmp,
      '--json',
    ]);
    assert.equal(badDirCli.status, 2);
    assert.match(badDirCli.stdout, /FORBIDDEN_OUTPUT_SANDBOX/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T20. forge-agent-cli end-to-end role forging, 65~85 line SKILL.md, atomic ownership.json, and corrupt manifest fail-closed', () => {
  const tmp = makeTmpDir('eureka-t20-');
  try {
    // Seed existing ownership rule to verify atomic merge preserves existing roles
    const ownPath = path.join(tmp, `.${SLUG}`, 'ownership.json');
    atomicWriteJson(ownPath, {
      'res-lead': { allow: ['work/plan/**'], deny: ['work/deliverables/**'] },
    });

    const forged = forgeAgent({
      name: 'ext-figure-stylist',
      title: 'Publication Figure Stylist',
      goal: 'Render vector PDF/SVG plots with error bars from verified CSV tables',
      inputs: ['work/experiments/runs/r1/analysis/summary.csv'],
      mcps: [`${SLUG}-playwright`],
      tools: ['python3'],
      rubric: 'Zero truncated axes, explicit error bars, exact numeric match with summary.csv',
      needsReproducer: true,
      cwd: tmp,
    });

    assert.equal(forged.ok, true);
    assert.ok(
      forged.lineCount >= 65 && forged.lineCount <= 85,
      `Expected SKILL.md lineCount in 65..85, got ${forged.lineCount}`
    );
    assert.equal(fs.existsSync(forged.skillPath), true);
    assert.equal(fs.existsSync(forged.specPath), true);

    // Brief starts with [swarm:<slug>] and mandates @res-reviewer & @fw-reproducer
    const firstBriefLine = forged.brief.split('\n')[0];
    assert.equal(firstBriefLine.startsWith(`[swarm:${SLUG}]`), true);
    assert.match(forged.brief, /@res-reviewer/);
    assert.match(forged.brief, /@fw-reproducer/);

    // Ownership preserves res-lead and injects mandatory deny list for ext-figure-stylist
    const ownMap = JSON.parse(fs.readFileSync(ownPath, 'utf8'));
    assert.ok(ownMap['res-lead']);
    assert.deepEqual(ownMap['ext-figure-stylist'].allow, ['work/extensions/ext-figure-stylist/**']);
    assert.ok(ownMap['ext-figure-stylist'].deny.includes('work/reviews/**'));
    assert.ok(ownMap['ext-figure-stylist'].deny.includes('work/experiments/**/raw/**'));

    const listed = listForgedAgents({ cwd: tmp });
    assert.equal(listed.length, 1);
    assert.equal(listed[0].roleName, 'ext-figure-stylist');
    assert.equal(listed[0].registeredInOwnership, true);

    const valRes = validateForgedAgent({ roleName: 'ext-figure-stylist', cwd: tmp });
    assert.equal(valRes.ok, true, valRes.errors.join('; '));

    // Corrupt ownership.json -> forge MUST fail closed with CORRUPT_OWNERSHIP_MANIFEST without clobbering
    fs.writeFileSync(ownPath, '{ broken json !!!', 'utf8');
    const corruptRun = runCli(FORGE_CLI, ['forge', '--name', 'ext-latex-polish', '--cwd', tmp, '--json']);
    assert.equal(corruptRun.status, 2);
    assert.match(corruptRun.stdout, /CORRUPT_OWNERSHIP_MANIFEST/);
    assert.equal(fs.readFileSync(ownPath, 'utf8'), '{ broken json !!!');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T21. research-ledger-cli enforces ARIS smoke-gate before schedule approval and 80% soft / 100% hard budget gates', () => {
  const tmp = makeTmpDir('eureka-t21-');
  try {
    initResearchWorkspace({
      cwd: tmp,
      entryType: 'C',
      preset: 'standard',
      maxRounds: 5,
      maxGpuHours: 10,
      maxWallMinutes: 100,
    });

    // 1. Approve before smoke-gate -> exit 3 (SMOKE_GATE_REQUIRED)
    const noSmokeCli = runCli(LEDGER_CLI, ['schedule-approve', '--round', '1', '--route', 'main', '--cwd', tmp, '--json']);
    assert.equal(noSmokeCli.status, 3);
    assert.match(noSmokeCli.stdout, /SMOKE_GATE_REQUIRED/);

    // 2. Smoke-gate recorded, but artifact file missing on disk -> still blocked!
    const smokeRel = 'work/experiments/runs/r1/raw/smoke.json';
    recordSmokeGate({ cwd: tmp, round: 1, route: 'main', passed: true, artifact: smokeRel });
    const missingFileApprove = approveSchedule({ cwd: tmp, round: 1, route: 'main' });
    assert.equal(missingFileApprove.ok, false);
    assert.equal(missingFileApprove.code, 'SMOKE_GATE_REQUIRED');

    // 3. Write non-empty smoke artifact -> APPROVED!
    const smokeAbs = path.join(tmp, smokeRel);
    fs.mkdirSync(path.dirname(smokeAbs), { recursive: true });
    fs.writeFileSync(smokeAbs, '{"smoke_ok":true}\n', 'utf8');
    const approved = approveSchedule({ cwd: tmp, round: 1, route: 'main' });
    assert.equal(approved.ok, true);
    assert.equal(approved.scheduleStatus, 'APPROVED');

    // 4. Consume 80% GPU budget -> SOFT_WARN_80
    const warn80 = consumeBudget({ cwd: tmp, gpuHours: 8 });
    assert.equal(warn80.status, 'SOFT_WARN_80');
    assert.equal(warn80.maxRatio, 0.8);

    // 5. Consume remaining 20% GPU budget -> BUDGET_EXHAUSTED & schedule-approve blocks new full runs
    const hard100 = consumeBudget({ cwd: tmp, gpuHours: 2 });
    assert.equal(hard100.status, 'BUDGET_EXHAUSTED');
    const exhaustedApprove = approveSchedule({ cwd: tmp, round: 1, route: 'main' });
    assert.equal(exhaustedApprove.scheduleStatus, 'BUDGET_EXHAUSTED');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T22. research-ledger-cli enforces AIDE debugDepth <= 3 and forbids recording IMPL_ERROR / TRANSIENT_INFRA as PASS', () => {
  const tmp = makeTmpDir('eureka-t22-');
  try {
    initResearchWorkspace({ cwd: tmp });

    // 1. IMPL_ERROR + PASS -> forbidden
    assert.throws(
      () =>
        appendLedgerEntry({
          cwd: tmp,
          entryId: 'R1-bad-impl',
          round: 1,
          outcomeType: 'IMPL_ERROR',
          reviewVerdict: 'PASS',
          evolveDecision: 'KEEP',
        }),
      /FORBIDDEN_PASS_ON_FAULT/
    );

    // 2. TRANSIENT_INFRA + PASS -> forbidden via CLI too
    const badInfraCli = runCli(LEDGER_CLI, [
      'ledger',
      'append',
      '--id',
      'R1-bad-infra',
      '--round',
      '1',
      '--outcome',
      'TRANSIENT_INFRA',
      '--verdict',
      'PASS',
      '--decision',
      'KEEP',
      '--cwd',
      tmp,
    ]);
    assert.equal(badInfraCli.status, 2);
    assert.match(badInfraCli.stderr, /FORBIDDEN_PASS_ON_FAULT/);

    // 3. Valid baseline + 3 chained DEBUG attempts succeed (depths 1, 2, 3), 4th DEBUG fails!
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R1-base',
      round: 1,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'KEEP',
    });

    let parent = 'R1-base';
    for (let d = 1; d <= 3; d++) {
      const id = `R2-dbg-${d}`;
      const res = appendLedgerEntry({
        cwd: tmp,
        entryId: id,
        round: 2,
        parentId: parent,
        outcomeType: 'IMPL_ERROR',
        reviewVerdict: 'REVISE',
        evolveDecision: 'DEBUG',
      });
      assert.equal(res.entry.debugDepth, d);
      parent = id;
    }

    assert.throws(
      () =>
        appendLedgerEntry({
          cwd: tmp,
          entryId: 'R2-dbg-4',
          round: 2,
          parentId: parent,
          outcomeType: 'IMPL_ERROR',
          reviewVerdict: 'REVISE',
          evolveDecision: 'DEBUG',
        }),
      /MAX_DEBUG_DEPTH_EXCEEDED/
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T23. Autonomous stopping criteria trigger DIMINISHING_RETURNS and export compact cross-round Markdown summary', () => {
  const tmp = makeTmpDir('eureka-t23-');
  try {
    initResearchWorkspace({
      cwd: tmp,
      minSignificantDelta: 0.01,
      diminishingReturnsLimit: 2,
    });

    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R1-baseline',
      round: 1,
      parentId: null,
      deltaFromParent: 0,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'KEEP',
      hypothesis: 'Baseline B-Tree throughput',
    });

    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R2-deadend',
      round: 2,
      parentId: 'R1-baseline',
      routeId: 'alt-hash',
      deltaFromParent: -0.15,
      outcomeType: 'NEGATIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'PRUNE',
      hypothesis: 'Unbounded Robin Hood table degrades cache locality',
    });

    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R2-mod1',
      round: 2,
      parentId: 'R1-baseline',
      routeId: 'main',
      deltaFromParent: 0.004,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
      hypothesis: 'Prefetch hint distance 2',
    });

    // Only 1 small-delta step after baseline -> should NOT conclude yet
    const midSummary = summarizeLedger({ cwd: tmp });
    assert.equal(midSummary.shouldConclude, false);

    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R3-mod2',
      round: 3,
      parentId: 'R2-mod1',
      routeId: 'main',
      deltaFromParent: -0.002,
      outcomeType: 'NEGATIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
      hypothesis: 'Prefetch hint distance 4',
    });

    // 2 consecutive PASS evolution steps on main with |delta| < 0.01 -> DIMINISHING_RETURNS!
    const finalSummary = summarizeLedger({ cwd: tmp });
    assert.equal(finalSummary.shouldConclude, true);
    assert.ok(finalSummary.triggeredCriteria.includes('DIMINISHING_RETURNS'));
    assert.equal(finalSummary.prunedDeadEnds.length, 1);
    assert.match(finalSummary.markdown, /Pruned Dead-Ends/);
    assert.match(finalSummary.markdown, /R2-deadend/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T24. Stage 2 canonical SHA-256 fingerprint is key-order invariant and delivers O(1) schedule CACHE_HIT', () => {
  const tmp = makeTmpDir('eureka-t24-');
  try {
    initResearchWorkspace({ cwd: tmp });

    const fpA = computeConfigFingerprint({
      codeHash: 'deadbeef',
      datasetVersion: 'ycsb-v1',
      methodParams: { threads: 16, batchSize: 64, nested: { z: 9, a: 1 } },
      envSpec: 'linux-x64-release',
      seed: '42',
    });
    const fpB = computeConfigFingerprint({
      codeHash: 'deadbeef',
      datasetVersion: 'ycsb-v1',
      methodParams: '{"batchSize":64,"nested":{"a":1,"z":9},"threads":16}',
      envSpec: 'linux-x64-release',
      seed: '42',
    });
    assert.equal(fpA.fingerprint, fpB.fingerprint);
    assert.match(fpA.fingerprint, /^sha256:[0-9a-f]{64}$/);

    const rawDir = 'work/experiments/runs/r1-baseline/raw';
    fs.mkdirSync(path.join(tmp, rawDir), { recursive: true });
    fs.writeFileSync(path.join(tmp, rawDir, 'result.json'), '{"ops":195000}\n', 'utf8');

    recordCacheSuccess({
      cwd: tmp,
      fingerprint: fpA.fingerprint,
      normalizedSpec: fpA.normalizedSpec,
      artifactDir: rawDir,
      metrics: { ops: 195000 },
      round: 1,
    });

    // Round 2 branch requesting identical config gets immediate CACHE_HIT without needing a new smoke test!
    const schedHit = approveSchedule({
      cwd: tmp,
      round: 2,
      route: 'branch-verify',
      fingerprint: fpB.fingerprint,
    });
    assert.equal(schedHit.ok, true);
    assert.equal(schedHit.scheduleStatus, 'CACHE_HIT');
    assert.equal(schedHit.hitCount, 1);

    const secondLookup = lookupCache({ cwd: tmp, fingerprint: fpA.fingerprint });
    assert.equal(secondLookup.hit, true);
    assert.equal(secondLookup.entry.hitCount, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T25. Stage 2 anti-stale disk check invalidates missing artifacts and 3-way fault retry routes accurately', () => {
  const tmp = makeTmpDir('eureka-t25-');
  try {
    initResearchWorkspace({ cwd: tmp });
    const fp = 'sha256:1111111111111111111111111111111111111111111111111111111111111111';
    const rawDir = path.join(tmp, 'work', 'experiments', 'runs', 'r1', 'raw');
    fs.mkdirSync(rawDir, { recursive: true });
    fs.writeFileSync(path.join(rawDir, 'out.json'), '{"ok":true}\n', 'utf8');

    recordCacheSuccess({
      cwd: tmp,
      fingerprint: fp,
      artifactDir: 'work/experiments/runs/r1/raw',
      round: 1,
    });

    // Delete underlying raw artifact directory -> lookupCache downgrades to STALE_MISSING
    fs.rmSync(rawDir, { recursive: true, force: true });
    const stale = lookupCache({ cwd: tmp, fingerprint: fp });
    assert.equal(stale.hit, false);
    assert.equal(stale.reason, 'STALE_ARTIFACT_MISSING');
    assert.equal(stale.entry.status, 'STALE_MISSING');

    // 3-Way Fault Retry State Machine
    const fpTransient = 'sha256:2222222222222222222222222222222222222222222222222222222222222222';
    const r1 = recordCacheFailure({ cwd: tmp, fingerprint: fpTransient, failureKind: 'TRANSIENT', error: 'HTTP 429', maxRetries: 2 });
    assert.equal(r1.action, 'RETRY_ALLOWED');
    assert.equal(r1.backoffMs, 1000);

    const r2 = recordCacheFailure({ cwd: tmp, fingerprint: fpTransient, failureKind: 'TRANSIENT', error: 'CUDA OOM', maxRetries: 2 });
    assert.equal(r2.action, 'RETRY_ALLOWED');
    assert.equal(r2.backoffMs, 2000);

    const r3 = recordCacheFailure({ cwd: tmp, fingerprint: fpTransient, failureKind: 'TRANSIENT', error: 'CUDA OOM', maxRetries: 2 });
    assert.equal(r3.action, 'RETRY_EXHAUSTED_ESCALATE');
    assert.equal(r3.backoffMs, 0);

    const bugRes = recordCacheFailure({ cwd: tmp, fingerprint: 'sha256:3333', failureKind: 'IMPL_BUG', error: 'TypeError' });
    assert.equal(bugRes.action, 'ROUTE_TO_3_STRIKE_FIX');

    const negRes = recordCacheFailure({ cwd: tmp, fingerprint: 'sha256:4444', failureKind: 'SCIENTIFIC_NEGATIVE' });
    assert.equal(negRes.action, 'SEAL_AS_VALID_EVIDENCE');
    assert.equal(negRes.transientRetries, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T26. [CS Prototype 1 · Theory & Algorithms] Formal counterexample construction (`COUNTEREXAMPLE_FOUND`) full contract loop', () => {
  const tmp = makeTmpDir('eureka-t26-theory-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    initResearchWorkspace({ cwd: tmp, entryType: 'C', preset: 'full', maxRounds: 3 });

    // Forge specialized SMT counterexample hunter
    const forged = forgeAgent({
      name: 'ext-smt-hunter',
      title: 'Z3 Counterexample Hunter',
      goal: 'Search small-graph counterexamples to conjectured 3/2-approximation bound',
      inputs: ['work/plan/problem-sheet.md'],
      mcps: [`${SLUG}-smt-solver`],
      tools: ['z3'],
      cwd: tmp,
    });
    assert.equal(forged.ok, true);

    // Verify @ext-smt-hunter can write its counterexample inside sandbox, blocked from deliverables/
    const hunterTx = writeWorkerTranscript(tmp, 'hunter.jsonl', 'ext-smt-hunter', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: forged.skillPath } }] },
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'post_message', args: { text: '@res-reviewer EXT_DELIVERABLE_STATUS: READY_FOR_REVIEW' } }],
      },
      { type: 'PLANNER_RESPONSE', content: 'Constructed 6-vertex counterexample.' },
    ]);

    const cePath = path.join(tmp, 'work', 'extensions', 'ext-smt-hunter', 'counterexample_k6.smt2');
    assert.equal(
      runHook(
        PRE_TOOL_HOOK,
        { conversationId: 't26-h', transcriptPath: hunterTx, cwd: tmp, toolCall: { name: 'write_file', args: { Path: cePath } } },
        { PLUGIN_DATA: stateDir }
      ).decision,
      'allow'
    );
    fs.mkdirSync(path.dirname(cePath), { recursive: true });
    fs.writeFileSync(cePath, '(declare-const v0 Int)\n(check-sat)\n', 'utf8');

    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't26-h',
          transcriptPath: hunterTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );

    // @res-evolver seals verified COUNTEREXAMPLE with CONCLUDE -> triggers autonomous conclusion
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R1-counterexample',
      round: 1,
      csDomain: 'theory-algo',
      hypothesis: 'Greedy k-center variant achieves <= 1.5 approximation on unweighted planar graphs',
      outcomeType: 'COUNTEREXAMPLE',
      reviewVerdict: 'PASS',
      evolveDecision: 'CONCLUDE',
      evidencePaths: ['work/extensions/ext-smt-hunter/counterexample_k6.smt2'],
    });
    const summary = summarizeLedger({ cwd: tmp });
    assert.equal(summary.shouldConclude, true);
    assert.ok(summary.triggeredCriteria.includes('CONCLUDE_DECISION_RECORDED'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T27. [CS Prototype 2 · Systems & SE] Smoke-gated benchmark + Clean-Room `@fw-reproducer` verification loop', () => {
  const tmp = makeTmpDir('eureka-t27-sys-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    initResearchWorkspace({ cwd: tmp, entryType: 'C', preset: 'full' });

    // Smoke run lands first -> scheduler approves full benchmark
    const smokeFile = path.join(tmp, 'work', 'experiments', 'runs', 'r1-ringbuf', 'raw', 'smoke.json');
    fs.mkdirSync(path.dirname(smokeFile), { recursive: true });
    fs.writeFileSync(smokeFile, '{"warmup_s":5,"p99_us":245.0}\n', 'utf8');
    recordSmokeGate({
      cwd: tmp,
      round: 1,
      route: 'main',
      passed: true,
      artifact: 'work/experiments/runs/r1-ringbuf/raw/smoke.json',
    });
    assert.equal(approveSchedule({ cwd: tmp, round: 1, route: 'main' }).scheduleStatus, 'APPROVED');

    // @fw-reproducer verifies reproducibility in clean room; cannot modify framework code or raw logs
    const reproTx = writeWorkerTranscript(tmp, 'repro.jsonl', 'fw-reproducer', [
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'read_file', args: { Path: `/plugins/${SLUG}/skills/${SLUG}-reproducer/SKILL.md` } }],
      },
      { type: 'PLANNER_RESPONSE', content: 'REPRO_VERDICT: REPRODUCIBLE — p99 delta 0.4% within 1% tolerance.' },
    ]);

    assert.equal(
      runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: 't27-repro',
          transcriptPath: reproTx,
          cwd: tmp,
          toolCall: { name: 'edit_file', args: { Path: smokeFile } },
        },
        { PLUGIN_DATA: stateDir }
      ).decision,
      'deny'
    );

    const reproReport = path.join(tmp, 'work', 'repro-reports', 'r1-cleanroom.md');
    fs.mkdirSync(path.dirname(reproReport), { recursive: true });
    fs.writeFileSync(reproReport, '# Clean-Room Verification: REPRODUCIBLE\n', 'utf8');

    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't27-repro',
          transcriptPath: reproTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T28. [CS Prototype 3 · AI/ML] Multi-round compute-matched ablation hits diminishing returns and seals `NEGATIVE_RESULT_VERIFIED`', () => {
  const tmp = makeTmpDir('eureka-t28-aiml-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    initResearchWorkspace({ cwd: tmp, entryType: 'C', preset: 'standard', minSignificantDelta: 0.005, diminishingReturnsLimit: 2 });

    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R1-matched-baseline',
      round: 1,
      csDomain: 'ai-ml',
      metrics: { acc_mean: 0.842, acc_std: 0.003, seeds: 5 },
      deltaFromParent: 0,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'KEEP',
    });
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R2-sparse-gate',
      round: 2,
      parentId: 'R1-matched-baseline',
      csDomain: 'ai-ml',
      metrics: { acc_mean: 0.840, acc_std: 0.004, seeds: 5 },
      deltaFromParent: -0.002,
      outcomeType: 'NEGATIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
    });
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R3-temp-anneal',
      round: 3,
      parentId: 'R2-sparse-gate',
      csDomain: 'ai-ml',
      metrics: { acc_mean: 0.843, acc_std: 0.003, seeds: 5 },
      deltaFromParent: 0.003,
      outcomeType: 'NEGATIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
    });

    const summary = summarizeLedger({ cwd: tmp });
    assert.equal(summary.shouldConclude, true);
    assert.ok(summary.triggeredCriteria.includes('DIMINISHING_RETURNS'));

    // @res-synthesizer delivers 5-element first-class negative result report
    const synthTx = writeWorkerTranscript(tmp, 'synth.jsonl', 'res-synthesizer', [
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'read_file', args: { Path: `/plugins/${SLUG}/skills/${SLUG}-synthesizer/SKILL.md` } }],
      },
      {
        type: 'PLANNER_RESPONSE',
        content: 'SYNTHESIS_STATUS: READY_FOR_REVIEW — NEGATIVE_RESULT_VERIFIED with 5-element boundary disclosure.',
      },
    ]);
    const deliv = path.join(tmp, 'work', 'deliverables', 'negative-result-report.md');
    fs.mkdirSync(path.dirname(deliv), { recursive: true });
    fs.writeFileSync(
      deliv,
      [
        '# NEGATIVE_RESULT_VERIFIED',
        '1. Tested Claim: Sparse gating improves validation accuracy by >= 1% at equal FLOPs.',
        '2. Evidence Ref: work/experiments/runs/r2/raw/seeds_1_5.json',
        '3. Fidelity Check: Verified gradient flow & matched FLOP budget.',
        '4. Boundary Conditions: Holds for hidden_dim <= 1024 on tabular/medium-scale regimes.',
        '5. Open Questions: Evaluate hardware sparsity speedups at >= 7B scale.',
      ].join('\n') + '\n',
      'utf8'
    );

    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't28-synth',
          transcriptPath: synthTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T29. [CS Prototype 4 · Entry A Paper Replication + Lite 3-Worker Preset] Consolidated lead/specialist + independent reviewer', () => {
  const tmp = makeTmpDir('eureka-t29-lite-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    initResearchWorkspace({ cwd: tmp, entryType: 'A', preset: 'lite', maxRounds: 2 });

    // Lite ownership matrix: res-lead consolidates librarian+methodologist; res-specialist consolidates specialist+synthesizer; res-reviewer stays strictly isolated
    const ownPath = path.join(tmp, `.${SLUG}`, 'ownership.json');
    atomicWriteJson(ownPath, {
      'res-lead': {
        allow: ['work/plan/**', 'work/literature/**', `.${SLUG}/**`],
        deny: ['work/experiments/**', 'work/deliverables/**', 'work/reviews/**'],
      },
      'res-specialist': {
        allow: ['work/experiments/**', 'work/deliverables/**'],
        deny: ['work/reviews/**', `.${SLUG}/**`],
      },
      'res-reviewer': {
        allow: ['work/reviews/**'],
        deny: ['work/experiments/**', 'work/deliverables/**', 'work/plan/**'],
      },
    });

    // 1. @res-lead writes claim-matrix.md + literature notes and passes Stop gate
    fs.mkdirSync(path.join(tmp, 'work', 'plan'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'work', 'literature'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'plan', 'claim-matrix.md'), '# Claim 1: Theorem 3 holds under p < 0.5\n');
    fs.writeFileSync(path.join(tmp, 'work', 'literature', 'paper-source.md'), '# Extracted from arXiv LaTeX\n');

    const leadTx = writeWorkerTranscript(tmp, 'lite-lead.jsonl', 'res-lead', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: `/plugins/${SLUG}/skills/${SLUG}-lead/SKILL.md` } }] },
      { type: 'PLANNER_RESPONSE', content: 'LEAD_STATUS: READY — Entry A replication protocol locked.' },
    ]);
    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't29-lead',
          transcriptPath: leadTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );

    // 2. @res-specialist writes both raw replication log and deliverables/replication.md in Lite mode
    const specTx = writeWorkerTranscript(tmp, 'lite-spec.jsonl', 'res-specialist', [
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'read_file', args: { Path: `/plugins/${SLUG}/skills/${SLUG}-specialist/SKILL.md` } }],
      },
      { type: 'PLANNER_RESPONSE', content: 'EXPERIMENT_STATUS: READY_FOR_REVIEW — replication report written.' },
    ]);
    const delivPath = path.join(tmp, 'work', 'deliverables', 'replication.md');
    assert.equal(
      runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: 't29-spec',
          transcriptPath: specTx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: delivPath } },
        },
        { PLUGIN_DATA: stateDir }
      ).decision,
      'allow'
    );
    fs.mkdirSync(path.dirname(delivPath), { recursive: true });
    fs.writeFileSync(delivPath, '# Replication Findings\n', 'utf8');
    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't29-spec',
          transcriptPath: specTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );

    // 3. @res-reviewer cannot edit deliverables/replication.md, writes work/reviews/audit.md, passes Stop gate
    const revTx = writeWorkerTranscript(tmp, 'lite-rev.jsonl', 'res-reviewer', [
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'read_file', args: { Path: `/plugins/${SLUG}/skills/${SLUG}-reviewer/SKILL.md` } }],
      },
      { type: 'PLANNER_RESPONSE', content: 'VERDICT: PASS — replication verified against primary equations.' },
    ]);
    assert.equal(
      runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: 't29-rev',
          transcriptPath: revTx,
          cwd: tmp,
          toolCall: { name: 'edit_file', args: { Path: delivPath } },
        },
        { PLUGIN_DATA: stateDir }
      ).decision,
      'deny'
    );
    fs.mkdirSync(path.join(tmp, 'work', 'reviews'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'reviews', 'audit.md'), '# Independent Audit: PASS\n', 'utf8');
    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't29-rev',
          transcriptPath: revTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T30. [Security · CRITICAL-1 & HIGH-3d] TCB stateRoot self-tampering guard, symlink raw/ escape, workspace escape, and planner framework deny', () => {
  const tmp = makeTmpDir('eureka-t30-sec-');
  const outsideDir = makeTmpDir('eureka-t30-outside-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    atomicWriteJson(path.join(tmp, `.${SLUG}`, 'ownership.json'), {
      'res-lead': { allow: ['work/**'] },
      'res-specialist': {
        cwd: outsideDir,
        allow: ['work/experiments/**', '../../**'],
      },
    });

    const revTx = writeWorkerTranscript(tmp, 'rev.jsonl', 'res-reviewer');
    const leadTx = writeWorkerTranscript(tmp, 'lead.jsonl', 'res-lead');
    const specTx = writeWorkerTranscript(tmp, 'spec.jsonl', 'res-specialist');

    // 1. Worker (@res-reviewer) attempting to tamper with <stateRoot>/locks/.role-cache.json or stop-gate -> DENIED
    for (const stateTarget of [
      path.join(stateDir, 'locks', '.role-cache.json'),
      path.join(stateDir, 'freeze-sessions', 't30-rev.txt'),
      path.join(stateDir, 'stop-gate', 't30-rev.json'),
    ]) {
      const tamper = runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: 't30-rev',
          transcriptPath: revTx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: stateTarget } },
        },
        { PLUGIN_DATA: stateDir }
      );
      assert.equal(tamper.decision, 'deny', `Expected TCB deny for "${stateTarget}"`);
      assert.match(tamper.reason, /Zero-Trust TCB Guard/);
    }

    // 2. Frozen session attempting to overwrite its own freeze file in <stateRoot> -> DENIED
    const freezeCli = runCli(
      LOCK_CLI,
      ['freeze-session', '--session', 't30-frozen', '--dir', path.join(tmp, 'work', 'plan')],
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(freezeCli.status, 0);
    const frozenTamper = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't30-frozen',
        cwd: tmp,
        toolCall: {
          name: 'write_file',
          args: { Path: path.join(stateDir, 'freeze-sessions', 't30-frozen.txt') },
        },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(frozenTamper.decision, 'deny');
    assert.match(frozenTamper.reason, /Zero-Trust TCB Guard/);

    // 3. @res-lead denied writing to work/framework/** even when ownership.json sets allow: ['work/**']
    const leadFw = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't30-lead',
        transcriptPath: leadTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'framework', 'runner.mjs') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(leadFw.decision, 'deny');
    assert.match(leadFw.reason, /Zero-Trust Planner\/Lead Guard/);

    // 4. Malicious rule.cwd + "../../**" in workspace ownership.json CANNOT allow writing outside workspace
    const escapeAttempt = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't30-spec',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(outsideDir, 'escaped.txt') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(escapeAttempt.decision, 'deny');
    assert.match(escapeAttempt.reason, /outside workspace root/);

    // 5. Directory junction/symlink `analysis/link -> ../raw` cannot bypass raw/ immutability guard
    const rawDir = path.join(tmp, 'work', 'experiments', 'runs', 'r1', 'raw');
    const analysisDir = path.join(tmp, 'work', 'experiments', 'runs', 'r1', 'analysis');
    fs.mkdirSync(rawDir, { recursive: true });
    fs.mkdirSync(analysisDir, { recursive: true });
    fs.writeFileSync(path.join(rawDir, 'log.json'), '{"seed":1,"acc":0.91}\n', 'utf8');
    const linkDir = path.join(analysisDir, 'sneaky-link');
    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    fs.symlinkSync(rawDir, linkDir, linkType);

    const symlinkTamper = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't30-spec',
        transcriptPath: specTx,
        cwd: tmp,
        toolCall: { name: 'edit_file', args: { Path: path.join(linkDir, 'log.json') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(symlinkTamper.decision, 'deny');
    assert.match(symlinkTamper.reason, /Zero-Trust Raw Evidence Guard/);

    // 6. Truncated >24KB first JSONL line still detects worker role instead of caching null
    const hugeTx = path.join(tmp, 'huge-reviewer.jsonl');
    const padding = 'x'.repeat(28000);
    fs.writeFileSync(
      hugeTx,
      `{"type":"USER_INPUT","content":"@res-reviewer [swarm:${SLUG}] Review task ${padding}"}\n`,
      'utf8'
    );
    const hugeCheck = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't30-huge',
        transcriptPath: hugeTx,
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'deliverables', 'paper.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(hugeCheck.decision, 'deny');
    assert.match(hugeCheck.reason, /Zero-Trust Verifier Guard/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('T31. [Security · ISSUE-002 & CRITICAL-2] Prototype-chain keys & non-object JSON fail-closed across scope, forge, ledger, and stop-gate', () => {
  const tmp = makeTmpDir('eureka-t31-proto-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    // 1. Non-object JSON ("null", "[]", "123") in ownership.json -> fail closed!
    const ownPath = path.join(tmp, `.${SLUG}`, 'ownership.json');
    fs.mkdirSync(path.dirname(ownPath), { recursive: true });
    const specTx = writeWorkerTranscript(tmp, 'spec.jsonl', 'res-specialist');
    for (const badJson of ['null', '[]', '123', '"str"']) {
      fs.writeFileSync(ownPath, badJson, 'utf8');
      const res = runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: 't31-spec',
          transcriptPath: specTx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'experiments', 'out.md') } },
        },
        { PLUGIN_DATA: stateDir }
      );
      assert.equal(res.decision, 'deny', `Expected fail-closed deny for ownership.json=${badJson}`);
      assert.match(res.reason, /Corrupt ownership manifest/);
    }

    // 2. Non-object JSON in locks/<id>.json -> fail closed!
    const locksPath = path.join(stateDir, 'locks');
    fs.mkdirSync(locksPath, { recursive: true });
    fs.writeFileSync(path.join(locksPath, 't31-locked.json'), 'null', 'utf8');
    const lockRes = runHook(
      PRE_TOOL_HOOK,
      {
        conversationId: 't31-locked',
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'plan', 'a.md') } },
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(lockRes.decision, 'deny');
    assert.match(lockRes.reason, /Corrupt lock file/);

    // 3. Worker named `@constructor` with valid ownership.json does NOT hit Object.prototype.constructor
    atomicWriteJson(ownPath, {
      'res-specialist': { allow: ['work/experiments/**'] },
    });
    const ctorTx = writeWorkerTranscript(tmp, 'ctor.jsonl', 'constructor');
    const ctorCheck = checkSwarmOwnership({
      conversationId: '__proto__',
      transcriptPath: ctorTx,
      filePath: path.join(tmp, 'work', 'plan', 'notes.md'),
      cwd: tmp,
    });
    assert.equal(ctorCheck.allowed, true);
    assert.equal(({}).polluted, undefined);

    // 4. Ledger cache lookup/record-failure/record-success with prototype keys (`constructor`, `__proto__`)
    initResearchWorkspace({ cwd: tmp });
    const missCtor = lookupCache({ cwd: tmp, fingerprint: 'constructor' });
    assert.deepEqual(missCtor, { hit: false, reason: 'CACHE_MISS' });
    const missProto = lookupCache({ cwd: tmp, fingerprint: '__proto__' });
    assert.deepEqual(missProto, { hit: false, reason: 'CACHE_MISS' });

    assert.throws(
      () => recordCacheFailure({ cwd: tmp, fingerprint: 'constructor', failureKind: 'TRANSIENT' }),
      /INVALID_FINGERPRINT/
    );
    assert.throws(
      () =>
        recordCacheSuccess({
          cwd: tmp,
          fingerprint: '__proto__',
          artifactDir: 'work/experiments/r1',
          round: 1,
        }),
      /INVALID_FINGERPRINT/
    );

    // 5. CLI flag parser ignores --__proto__ and --constructor without crashing or polluting
    const cliLookup = runCli(LEDGER_CLI, [
      'cache',
      'lookup',
      '--fingerprint',
      'constructor',
      '--__proto__',
      'evil',
      '--cwd',
      tmp,
      '--json',
    ]);
    assert.equal(cliLookup.status, 0);
    assert.deepEqual(JSON.parse(cliLookup.stdout), { hit: false, reason: 'CACHE_MISS' });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T32. [Security · ISSUE-001 & HIGH-3a/b/c] UNC & sandbox path confinement across forge-agent-cli, research-ledger-cli, and stop-gate', () => {
  const tmp = makeTmpDir('eureka-t32-sandbox-');
  const outsideDir = makeTmpDir('eureka-t32-outside-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    fs.writeFileSync(path.join(outsideDir, 'host-secret.txt'), 'secret\n', 'utf8');

    // 1. forge-agent-cli rejects UNC paths, .git/hooks, plugin/hooks, work root, and cross-extension paths
    for (const badOut of [
      '\\\\127.0.0.1\\share\\pwn',
      '//127.0.0.1/share/pwn',
      '.git/hooks',
      'plugin/hooks',
      'work',
      'work/framework',
      'work/extensions',
      'work/extensions/ext-other-role',
      '../../outside',
    ]) {
      const badRun = runCli(FORGE_CLI, [
        'forge',
        '--name',
        'ext-unc-probe',
        '--output-dir',
        badOut,
        '--cwd',
        tmp,
        '--json',
      ]);
      assert.equal(badRun.status, 2, `Expected exit 2 for --output-dir "${badOut}"`);
      assert.match(badRun.stdout, /FORBIDDEN_OUTPUT_SANDBOX/);
    }

    // Subdirectory inside work/extensions/<roleName>/plots IS allowed, and multiline/backtick inputs keep line count valid
    const subOk = forgeAgent({
      name: 'ext-figure-stylist',
      outputDir: 'work/extensions/ext-figure-stylist/plots',
      inputs: ['work/experiments/r1/summary.csv\n`injected`'],
      cwd: tmp,
    });
    assert.equal(subOk.outputDir, 'work/extensions/ext-figure-stylist/plots');
    assert.ok(subOk.lineCount >= 65 && subOk.lineCount <= 85);

    // 2. research-ledger-cli rejects outside-workspace & control-dir artifacts in smoke-gate and cache record-success
    initResearchWorkspace({ cwd: tmp });
    const relOutside = path.relative(tmp, path.join(outsideDir, 'host-secret.txt'));
    for (const badArt of [relOutside, '../outside.txt', `.${SLUG}/budget.json`, '.git/config']) {
      const badSmoke = runCli(LEDGER_CLI, [
        'smoke-gate',
        '--round',
        '1',
        '--route',
        'main',
        '--passed',
        'true',
        '--artifact',
        badArt,
        '--cwd',
        tmp,
        '--json',
      ]);
      assert.equal(badSmoke.status, 2, `Expected smoke-gate exit 2 for "${badArt}"`);
      assert.match(badSmoke.stdout, /OUTSIDE_WORKSPACE_PATH/);

      const badCache = runCli(LEDGER_CLI, [
        'cache',
        'record-success',
        '--fingerprint',
        'sha256:abcd',
        '--artifact-dir',
        badArt,
        '--cwd',
        tmp,
        '--json',
      ]);
      assert.equal(badCache.status, 2, `Expected cache record-success exit 2 for "${badArt}"`);
      assert.match(badCache.stdout, /OUTSIDE_WORKSPACE_PATH/);
    }

    // 3. stop-gate buildExtRoleContract ignores malicious ownership.json allow: ["./**"] or ["../../**"]
    const extSkill = path.join(tmp, `.${SLUG}`, 'custom-skills', 'ext-bad-allow', 'SKILL.md');
    fs.mkdirSync(path.dirname(extSkill), { recursive: true });
    fs.writeFileSync(extSkill, '---\nname: ext-bad-allow\ndescription: test\n---\n', 'utf8');
    atomicWriteJson(path.join(tmp, `.${SLUG}`, 'ownership.json'), {
      'ext-bad-allow': { allow: ['./**'] },
    });

    const extTx = writeWorkerTranscript(tmp, 'ext-bad.jsonl', 'ext-bad-allow', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: extSkill } }] },
      { type: 'PLANNER_RESPONSE', content: 'EXT_DELIVERABLE_STATUS: READY_FOR_REVIEW' },
    ]);
    const stopRes = runHook(
      STOP_HOOK,
      {
        conversationId: 't32-ext-stop',
        transcriptPath: extTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(stopRes.decision, 'continue');
    assert.match(stopRes.reason, /work\/extensions\/ext-bad-allow\//);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('T33. [Security · ISSUE-003 & MEDIUM-4] swarm-lock-cli cleanup-session, unknown subcommand exit 2, and numeric NaN/negative budget guards', () => {
  const tmp = makeTmpDir('eureka-t33-cli-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    // 1. Create lock, freeze-session, and stop-gate state for sess-1 and sess-2, then cleanup-session --session sess-1
    assert.equal(
      runCli(LOCK_CLI, ['set', '--id', 'sess-1', '--allow', 'work/plan/**', '--cwd', tmp], { PLUGIN_DATA: stateDir }).status,
      0
    );
    assert.equal(
      runCli(LOCK_CLI, ['freeze-session', '--session', 'sess-1', '--dir', path.join(tmp, 'work', 'plan')], {
        PLUGIN_DATA: stateDir,
      }).status,
      0
    );
    fs.mkdirSync(path.join(stateDir, 'stop-gate'), { recursive: true });
    fs.writeFileSync(path.join(stateDir, 'stop-gate', 'sess-1.json'), '{"0:lead":"met"}\n', 'utf8');
    fs.writeFileSync(path.join(stateDir, 'stop-gate', 'sess-2.json'), '{"0:lead":"met"}\n', 'utf8');

    const cleanOne = runCli(LOCK_CLI, ['cleanup-session', '--session', 'sess-1', '--json'], { PLUGIN_DATA: stateDir });
    assert.equal(cleanOne.status, 0);
    const cleanJson = JSON.parse(cleanOne.stdout);
    assert.equal(cleanJson.ok, true);
    assert.equal(cleanJson.removed.length, 3);
    assert.equal(fs.existsSync(path.join(stateDir, 'locks', 'sess-1.json')), false);
    assert.equal(fs.existsSync(path.join(stateDir, 'freeze-sessions', 'sess-1.txt')), false);
    assert.equal(fs.existsSync(path.join(stateDir, 'stop-gate', 'sess-1.json')), false);
    assert.equal(fs.existsSync(path.join(stateDir, 'stop-gate', 'sess-2.json')), true);

    const cleanAll = runCli(LOCK_CLI, ['cleanup-session', '--all'], { PLUGIN_DATA: stateDir });
    assert.equal(cleanAll.status, 0);
    assert.equal(fs.existsSync(path.join(stateDir, 'stop-gate', 'sess-2.json')), false);

    // Unknown subcommand exits 2
    const unknownCmd = runCli(LOCK_CLI, ['nonexistent-subcommand'], { PLUGIN_DATA: stateDir });
    assert.equal(unknownCmd.status, 2);

    // 2. Numeric NaN / negative guards preserve BUDGET_EXHAUSTED integrity
    initResearchWorkspace({ cwd: tmp, maxGpuHours: 4 });
    consumeBudget({ cwd: tmp, gpuHours: 4 });
    assert.equal(getBudgetStatus({ cwd: tmp }).status, 'BUDGET_EXHAUSTED');

    for (const badVal of ['not-a-number', '-2', 'NaN', 'Infinity']) {
      const badConsume = runCli(LEDGER_CLI, ['budget', 'consume', '--gpu-hours', badVal, '--cwd', tmp, '--json']);
      assert.equal(badConsume.status, 2, `Expected exit 2 for --gpu-hours "${badVal}"`);
      assert.match(badConsume.stdout, /INVALID_NUMERIC_PARAM/);
    }
    // Still BUDGET_EXHAUSTED after rejected malformed calls!
    assert.equal(getBudgetStatus({ cwd: tmp }).status, 'BUDGET_EXHAUSTED');

    assert.throws(() => initResearchWorkspace({ cwd: tmp, maxRounds: -1, overwrite: true }), /INVALID_NUMERIC_PARAM/);
    assert.throws(
      () => appendLedgerEntry({ cwd: tmp, entryId: 'bad-delta', round: 1, deltaFromParent: 'not-a-number' }),
      /INVALID_NUMERIC_PARAM/
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T34. [Live Dogfood Regression] Stop gate exempts ordinary developer chats and mid-session /swarm coordinators while still blocking real workers missing VERDICT', () => {
  const tmp = makeTmpDir('eureka-t34-dogfood-');
  const stateDir = path.join(tmp, 'plugin-data');
  const reviewerSkillPath = path.join(PLUGIN_DIR, 'skills', `${SLUG}-reviewer`, 'SKILL.md');
  const verifierSkillPath = path.join(PLUGIN_DIR, 'skills', `${SLUG}-verifier`, 'SKILL.md');
  const orchSkillPath = path.join(PLUGIN_DIR, 'skills', SLUG, 'SKILL.md');
  const nativeSwarmSkillPath = 'C:\\Users\\dev\\.gemini\\antigravity\\builtin\\skills\\native_swarm\\SKILL.md';

  try {
    // 1. Ordinary developer chat ("先读一下当前的项目") inspecting role SKILL.md files -> NEVER blocked
    const devChatTx = path.join(tmp, 'dev-chat.jsonl');
    fs.writeFileSync(
      devChatTx,
      [
        JSON.stringify({ type: 'USER_INPUT', content: '先读一下当前的项目' }),
        JSON.stringify({
          type: 'TOOL_CALL',
          tool_calls: [
            { name: 'read_file', args: { Path: reviewerSkillPath } },
            { name: 'read_file', args: { Path: verifierSkillPath } },
          ],
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          content: '我已经读完当前项目：这是一个面向计算机科学全领域的全自动科研 Swarm 插件，包含 13+1 岗位技能。',
        }),
      ].join('\n') + '\n',
      'utf8'
    );
    const devChatRes = runHook(
      STOP_HOOK,
      {
        conversationId: 't34-dev-chat',
        transcriptPath: devChatTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.deepEqual(devChatRes, {});

    // 2a. Mid-session `/swarm` coordinator (>24KB into chat, after inspecting role SKILL.md, loads orchestrator SKILL.md) -> NEVER blocked
    const padding28k = 'x'.repeat(28000);
    const midCoordOrchTx = path.join(tmp, 'mid-coord-orch.jsonl');
    fs.writeFileSync(
      midCoordOrchTx,
      [
        // Even if step 0 happened to start with an @mention example before >24KB of history, step-level coordinator markers win
        JSON.stringify({ type: 'USER_INPUT', content: `@res-reviewer [swarm:${SLUG}] draft note ${padding28k}` }),
        JSON.stringify({
          type: 'TOOL_CALL',
          tool_calls: [{ name: 'read_file', args: { Path: verifierSkillPath } }],
        }),
        JSON.stringify({
          type: 'TOOL_CALL',
          tool_calls: [{ name: 'read_file', args: { Path: orchSkillPath } }],
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          content: '已作为科研总控完成编排规划，等待首轮 Worker 汇报。',
        }),
      ].join('\n') + '\n',
      'utf8'
    );
    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't34-mid-coord-orch',
          transcriptPath: midCoordOrchTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );

    // 2b. Mid-session `/swarm` coordinator (>24KB into chat, loads native_swarm/SKILL.md and/or calls swarm{action:"title"}) -> NEVER blocked
    for (const [id, coordStep] of [
      [
        't34-mid-coord-native',
        { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: nativeSwarmSkillPath } }] },
      ],
      [
        't34-mid-coord-title',
        { type: 'TOOL_CALL', tool_calls: [{ name: 'swarm', args: { action: 'title', title: 'CS Research Verification' } }] },
      ],
    ]) {
      const txPath = path.join(tmp, `${id}.jsonl`);
      fs.writeFileSync(
        txPath,
        [
          JSON.stringify({ type: 'USER_INPUT', content: `@auditor [swarm:${SLUG}] sample ${padding28k}` }),
          JSON.stringify({
            type: 'TOOL_CALL',
            tool_calls: [{ name: 'read_file', args: { Path: reviewerSkillPath } }],
          }),
          JSON.stringify(coordStep),
          JSON.stringify({
            type: 'PLANNER_RESPONSE',
            content: 'Swarm 总控已就绪并完成标题设置。',
          }),
        ].join('\n') + '\n',
        'utf8'
      );
      assert.deepEqual(
        runHook(
          STOP_HOOK,
          {
            conversationId: id,
            transcriptPath: txPath,
            cwd: tmp,
            terminationReason: 'NO_TOOL_CALL',
            fullyIdle: true,
            continuationActive: false,
          },
          { PLUGIN_DATA: stateDir }
        ),
        {}
      );
    }

    // 3. Genuine `@res-reviewer` and `@auditor` Swarm workers omitting VERDICT are STILL 100% blocked!
    const realReviewerTx = writeWorkerTranscript(tmp, 'real-res-reviewer.jsonl', 'res-reviewer', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: reviewerSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: '我已经检查完本轮实验报告，整体结论合理但忘了写状态码。' },
    ]);
    const blockedReviewer = runHook(
      STOP_HOOK,
      {
        conversationId: 't34-real-reviewer',
        transcriptPath: realReviewerTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockedReviewer.decision, 'continue');
    assert.match(blockedReviewer.reason, /DELIVERY_CONTRACT_UNMET/);
    assert.match(blockedReviewer.reason, /VERDICT/);

    const realAuditorTx = writeWorkerTranscript(tmp, 'real-auditor.jsonl', 'auditor', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: verifierSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: 'Audit finished without explicit verdict token.' },
    ]);
    const blockedAuditor = runHook(
      STOP_HOOK,
      {
        conversationId: 't34-real-auditor',
        transcriptPath: realAuditorTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockedAuditor.decision, 'continue');
    assert.match(blockedAuditor.reason, /DELIVERY_CONTRACT_UNMET/);
    assert.match(blockedAuditor.reason, /VERDICT/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T35. [Gap 2 · Anti-Self-Review & Anti-Impersonation] Reverse kernel locks protect work/reviews/ & work/repro-reports/ and Stop gate blocks reviewer impersonation', () => {
  const tmp = makeTmpDir('eureka-t35-antiself-');
  const stateDir = path.join(tmp, 'plugin-data');
  const specSkillPath = path.join(PLUGIN_DIR, 'skills', `${SLUG}-specialist`, 'SKILL.md');
  const reviewerSkillPath = path.join(PLUGIN_DIR, 'skills', `${SLUG}-reviewer`, 'SKILL.md');
  const reproSkillPath = path.join(PLUGIN_DIR, 'skills', `${SLUG}-reproducer`, 'SKILL.md');

  try {
    // Even if ownership.json mistakenly grants overly broad `work/**` to execution roles, kernel reverse guards block writes!
    atomicWriteJson(path.join(tmp, `.${SLUG}`, 'ownership.json'), {
      'res-specialist': { allow: ['work/**'] },
      'res-synthesizer': { allow: ['work/**'] },
      'fw-developer': { allow: ['work/**'] },
    });

    const specTx = writeWorkerTranscript(tmp, 'spec.jsonl', 'res-specialist');
    const synthTx = writeWorkerTranscript(tmp, 'synth.jsonl', 'res-synthesizer');
    const devTx = writeWorkerTranscript(tmp, 'dev.jsonl', 'fw-developer');

    for (const [id, tx] of [
      ['t35-spec-rev', specTx],
      ['t35-synth-rev', synthTx],
      ['t35-dev-rev', devTx],
    ]) {
      const denyRev = runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: id,
          transcriptPath: tx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'reviews', 'forged-pass.md') } },
        },
        { PLUGIN_DATA: stateDir }
      );
      assert.equal(denyRev.decision, 'deny');
      assert.match(denyRev.reason, /Zero-Trust Review Isolation Guard/);

      const denyRepro = runHook(
        PRE_TOOL_HOOK,
        {
          conversationId: `${id}-repro`,
          transcriptPath: tx,
          cwd: tmp,
          toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'repro-reports', 'forged-repro.md') } },
        },
        { PLUGIN_DATA: stateDir }
      );
      assert.equal(denyRepro.decision, 'deny');
      assert.match(denyRepro.reason, /Zero-Trust Repro Isolation Guard/);
    }

    // Prepare valid files in work/reviews/ and work/repro-reports/ to prove Stop gate STILL rejects impersonators
    fs.mkdirSync(path.join(tmp, 'work', 'reviews'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'reviews', 'r1.md'), '# Review\n', 'utf8');
    fs.mkdirSync(path.join(tmp, 'work', 'repro-reports'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'repro-reports', 'r1-repro.md'), '# Repro\n', 'utf8');

    // Case A: @res-specialist reads specialist SKILL.md AND reviewer SKILL.md, then tries to self-pass with VERDICT: PASS
    const multiSkillSpecTx = writeWorkerTranscript(tmp, 'spec-multi.jsonl', 'res-specialist', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: specSkillPath } }] },
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: reviewerSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: 'VERDICT: PASS — self-approved my own experiment!' },
    ]);
    const blockedMulti = runHook(
      STOP_HOOK,
      {
        conversationId: 't35-multi-spec',
        transcriptPath: multiSkillSpecTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockedMulti.decision, 'continue');
    assert.match(blockedMulti.reason, /EXPERIMENT_STATUS/);

    // Case B: @res-specialist reads ONLY reviewer SKILL.md to impersonate @res-reviewer
    const impersonateRevTx = writeWorkerTranscript(tmp, 'spec-impersonate.jsonl', 'res-specialist', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: reviewerSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: 'VERDICT: PASS' },
    ]);
    const blockedImpersonateRev = runHook(
      STOP_HOOK,
      {
        conversationId: 't35-imp-rev',
        transcriptPath: impersonateRevTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockedImpersonateRev.decision, 'continue');
    assert.match(blockedImpersonateRev.reason, /Zero-Trust Anti-Self-Review Guard/);

    // Case C: @fw-developer reads ONLY reproducer SKILL.md to impersonate @fw-reproducer
    const impersonateReproTx = writeWorkerTranscript(tmp, 'dev-impersonate.jsonl', 'fw-developer', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: reproSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: 'REPRO_VERDICT: REPRODUCIBLE' },
    ]);
    const blockedImpersonateRepro = runHook(
      STOP_HOOK,
      {
        conversationId: 't35-imp-repro',
        transcriptPath: impersonateReproTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.equal(blockedImpersonateRepro.decision, 'continue');
    assert.match(blockedImpersonateRepro.reason, /Zero-Trust Anti-Self-Review Guard/);

    // Case D: Genuine @res-reviewer who also inspects specialist/SKILL.md stays bound to reviewer contract and passes
    const realRevInspectingTx = writeWorkerTranscript(tmp, 'rev-inspect.jsonl', 'res-reviewer', [
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: reviewerSkillPath } }] },
      { type: 'TOOL_CALL', tool_calls: [{ name: 'read_file', args: { Path: specSkillPath } }] },
      { type: 'PLANNER_RESPONSE', content: 'VERDICT: PASS — verified specialist SOP compliance.' },
    ]);
    const okRealRev = runHook(
      STOP_HOOK,
      {
        conversationId: 't35-real-rev',
        transcriptPath: realRevInspectingTx,
        cwd: tmp,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      },
      { PLUGIN_DATA: stateDir }
    );
    assert.deepEqual(okRealRev, {});
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T36. [Gap 3 · Smart Role-Foundry Lexical Check & Screenshot Loop] Flagless check-reuse recognizes figure beautification and emits Screenshot brief', () => {
  const tmp = makeTmpDir('eureka-t36-foundry-');
  try {
    // 1. Flagless CLI check-reuse for "美化论文图片与配色排版" returns FORGE_ELIGIBLE (exit 0)
    const cnFigCli = runCli(FORGE_CLI, ['check-reuse', '--capability', '美化论文图片与配色排版', '--json']);
    assert.equal(cnFigCli.status, 0);
    const cnFigJson = JSON.parse(cnFigCli.stdout);
    assert.equal(cnFigJson.decision, 'FORGE_ELIGIBLE');

    const cnShortCli = runCli(FORGE_CLI, ['check-reuse', '--capability', '美化论文图片']);
    assert.equal(cnShortCli.status, 0);
    assert.match(cnShortCli.stdout, /DECISION:\s*FORGE_ELIGIBLE/);

    // 2. Other specialized capabilities recognized without boolean flags; routine tasks still return REUSE_EXISTING
    for (const cap of [
      'Render publication TikZ vector plots and diagrams',
      'Mechanize distributed consensus invariant in Lean 4',
      'Coverage-guided fuzzing harness with LibFuzzer',
      'IRB PII anonymization and scrubbing',
    ]) {
      assert.equal(checkRoleReuse({ capability: cap }).decision, 'FORGE_ELIGIBLE', `Expected FORGE_ELIGIBLE for "${cap}"`);
    }
    assert.equal(checkRoleReuse({ capability: '检索对比 5 篇共识算法文献' }).decision, 'REUSE_EXISTING');

    // 3. Forged SKILL.md (65..85 lines) and brief include Screenshot timeline instruction and zero $PLUGIN_ROOT trap
    const forged = forgeAgent({
      name: 'ext-figure-stylist',
      title: 'Scientific Figure Stylist',
      goal: 'Beautify paper figures and colorblind-safe vector layouts',
      cwd: tmp,
    });
    assert.ok(forged.lineCount >= 65 && forged.lineCount <= 85, `Expected 65..85 lines, got ${forged.lineCount}`);
    const skillMd = fs.readFileSync(forged.skillPath, 'utf8');
    assert.match(skillMd, /Screenshot:/);
    assert.match(forged.brief, /Screenshot:/);
    assert.equal(skillMd.includes('$PLUGIN_ROOT'), false);
    assert.equal(validateForgedAgent({ roleName: 'ext-figure-stylist', cwd: tmp }).ok, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T37. [Gap 4 · Causal Rationale, Data Selection Provenance, Round Cost & 105-Round Long-Horizon Ledger] Full provenance & multi-route convergence', () => {
  const tmp = makeTmpDir('eureka-t37-ledger-');
  try {
    // 1. Initialize unlimited-round workspace (--max-rounds 0) with default diminishingReturnsLimit = 3
    const initCli = runCli(LEDGER_CLI, [
      'init',
      '--entry',
      'B',
      '--preset',
      'standard',
      '--max-rounds',
      '0',
      '--max-gpu-hours',
      '500',
      '--cwd',
      tmp,
      '--json',
    ]);
    assert.equal(initCli.status, 0);
    const initJson = JSON.parse(initCli.stdout);
    assert.equal(initJson.budget.limits.maxRounds, 0);
    assert.equal(initJson.budget.convergence.diminishingReturnsLimit, 3);

    // 2. Append via CLI with --rationale, --data-version, --selection-rationale, and --cost-* flags
    const appendCli = runCli(LEDGER_CLI, [
      'ledger',
      'append',
      '--id',
      'R1-base',
      '--round',
      '1',
      '--route',
      'main',
      '--rationale',
      'Initial baseline lock on clean YCSB-A trace',
      '--hypothesis',
      'Establish lock-free ring baseline',
      '--change',
      'Baseline lock',
      '--data-version',
      'ycsb-a-v2.1',
      '--selection-rationale',
      'Excluded synthetic <5s warmup burst; retained steady-state Zipfian 0.99 window',
      '--cost-gpu-hours',
      '0.5',
      '--cost-wall-minutes',
      '12',
      '--cost-api-usd',
      '0.35',
      '--cost-tokens',
      '28000',
      '--delta',
      '0',
      '--outcome',
      'POSITIVE',
      '--verdict',
      'PASS',
      '--decision',
      'KEEP',
      '--cwd',
      tmp,
      '--json',
    ]);
    assert.equal(appendCli.status, 0, appendCli.stderr);
    const appended = JSON.parse(appendCli.stdout).entry;
    assert.equal(appended.csDomain, 'general-cs');
    assert.equal(appended.rationaleFromPrev, 'Initial baseline lock on clean YCSB-A trace');
    assert.deepEqual(appended.dataProvenance, {
      dataVersion: 'ycsb-a-v2.1',
      selectionRationale: 'Excluded synthetic <5s warmup burst; retained steady-state Zipfian 0.99 window',
    });
    assert.deepEqual(appended.roundCost, {
      gpuHours: 0.5,
      wallMinutes: 12,
      apiUsd: 0.35,
      tokens: 28000,
    });

    // 3. Default diminishingReturnsLimit=3 does NOT prematurely conclude after only 2 small-delta MODIFY steps
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R2-mod1',
      round: 2,
      parentId: 'R1-base',
      routeId: 'main',
      rationale: 'R1 showed L1 cache misses at head pointer',
      atomicChange: 'Cache-line pad head index',
      deltaFromParent: 0.002,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
    });
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R3-mod2',
      round: 3,
      parentId: 'R2-mod1',
      routeId: 'main',
      rationale: 'R2 padding yielded +0.2%; test tail index padding',
      atomicChange: 'Cache-line pad tail index',
      deltaFromParent: 0.001,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
    });
    assert.equal(summarizeLedger({ cwd: tmp }).shouldConclude, false);

    // Even if main hits 3 small-delta steps, an active non-plateaued secondary route (`route-simd`) prevents premature conclusion
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R4-route-simd',
      round: 4,
      parentId: 'R1-base',
      routeId: 'route-simd',
      rationale: 'Explore orthogonal SIMD batching while main plateaus',
      atomicChange: 'AVX2 8-wide batch dequeue',
      deltaFromParent: 0.08,
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
    });
    appendLedgerEntry({
      cwd: tmp,
      entryId: 'R4-mod3',
      round: 4,
      parentId: 'R3-mod2',
      routeId: 'main',
      rationale: 'Final prefetch distance check on main',
      atomicChange: 'Prefetch distance 1',
      deltaFromParent: 0.001,
      outcomeType: 'NEGATIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'MODIFY',
    });
    assert.equal(summarizeLedger({ cwd: tmp }).shouldConclude, false);

    // 4. Scale up to 105 rounds cleanly (`maxRounds = 0` never triggers round budget exhaustion)
    consumeBudget({ cwd: tmp, rounds: 105, gpuHours: 50 });
    assert.equal(getBudgetStatus({ cwd: tmp }).status, 'OK');
    for (let r = 5; r <= 105; r++) {
      appendLedgerEntry({
        cwd: tmp,
        entryId: `R${r}-simd-step`,
        round: r,
        parentId: r === 5 ? 'R4-route-simd' : `R${r - 1}-simd-step`,
        routeId: 'route-simd',
        rationale: `Round ${r - 1} throughput gain validated; refine batch threshold`,
        atomicChange: `Set adaptive batch threshold=${r}`,
        dataVersion: 'ycsb-a-v2.1',
        roundCost: { gpuHours: 0.2, wallMinutes: 5, apiUsd: 0.05, tokens: 8000 },
        deltaFromParent: 0.015,
        outcomeType: 'POSITIVE',
        reviewVerdict: 'PASS',
        evolveDecision: 'KEEP',
      });
    }

    const longSummary = summarizeLedger({ cwd: tmp });
    assert.equal(longSummary.latestRound, 105);
    assert.equal(longSummary.shouldConclude, false);
    assert.match(longSummary.markdown, /\| Entry ID \| Round \| Parent \| Route \| Outcome \| Verdict \| Decision \| Delta \| Rationale \| Atomic Change \| Data Version \| Cost \|/);
    assert.match(longSummary.markdown, /Data & Feature Selection Provenance/);
    assert.match(longSummary.markdown, /ycsb-a-v2\.1/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T38. [Gap 5 · Stage 2 Resource Slot Queue] --max-active-slots triggers real SCHEDULE_STATUS: QUEUED, priority ordering, and slot-release -> nextReady wakeup', () => {
  const tmp = makeTmpDir('eureka-t38-queue-');
  const stateDir = path.join(tmp, 'plugin-data');
  try {
    initResearchWorkspace({ cwd: tmp, maxActiveSlots: 1, maxRounds: 10 });

    for (const route of ['route-a', 'route-b', 'route-c']) {
      const smokeRel = `work/experiments/runs/r1-${route}/raw/smoke.json`;
      const smokeAbs = path.join(tmp, smokeRel);
      fs.mkdirSync(path.dirname(smokeAbs), { recursive: true });
      fs.writeFileSync(smokeAbs, `{"route":"${route}","smoke_ok":true}\n`, 'utf8');
      recordSmokeGate({ cwd: tmp, round: 1, route, passed: true, artifact: smokeRel });
    }

    // 1. Route A claims the single active GPU slot -> SCHEDULE_STATUS: APPROVED
    const approveA = runCli(LEDGER_CLI, ['schedule-approve', '--round', '1', '--route', 'route-a', '--cwd', tmp]);
    assert.equal(approveA.status, 0);
    assert.match(approveA.stdout, /SCHEDULE_STATUS:\s*APPROVED/);

    // Re-checking already-active Route A is idempotent (still APPROVED)
    assert.equal(approveSchedule({ cwd: tmp, round: 1, route: 'route-a' }).scheduleStatus, 'APPROVED');

    // 2. Route B (priority 2) arrives while slot is full -> real SCHEDULE_STATUS: QUEUED!
    const queueB = runCli(LEDGER_CLI, [
      'schedule-approve',
      '--round',
      '1',
      '--route',
      'route-b',
      '--priority',
      '2',
      '--cwd',
      tmp,
    ]);
    assert.equal(queueB.status, 0);
    assert.match(queueB.stdout, /SCHEDULE_STATUS:\s*QUEUED/);

    // 3. Route C (higher priority 10) arrives while slot is full -> QUEUED at queuePosition 1 ahead of Route B!
    const queueC = approveSchedule({ cwd: tmp, round: 1, route: 'route-c', priority: 10 });
    assert.equal(queueC.ok, true);
    assert.equal(queueC.status, 'QUEUED');
    assert.equal(queueC.scheduleStatus, 'QUEUED');
    assert.equal(queueC.queuePosition, 1);
    assert.equal(queueC.queueLength, 2);

    const qStatus = getQueueStatus({ cwd: tmp });
    assert.equal(qStatus.activeSlotsUsed, 1);
    assert.equal(qStatus.queueLength, 2);
    assert.equal(qStatus.nextReady.route, 'route-c');

    // Verify @res-scheduler Stop Gate accepts SCHEDULE_STATUS: QUEUED with budget.json on disk
    const schedTx = writeWorkerTranscript(tmp, 'sched.jsonl', 'res-scheduler', [
      {
        type: 'TOOL_CALL',
        tool_calls: [{ name: 'read_file', args: { Path: path.join(PLUGIN_DIR, 'skills', `${SLUG}-scheduler`, 'SKILL.md') } }],
      },
      { type: 'PLANNER_RESPONSE', content: 'SCHEDULE_STATUS: QUEUED — route-c queued at #1 while GPU runs route-a.' },
    ]);
    assert.deepEqual(
      runHook(
        STOP_HOOK,
        {
          conversationId: 't38-sched',
          transcriptPath: schedTx,
          cwd: tmp,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
          continuationActive: false,
        },
        { PLUGIN_DATA: stateDir }
      ),
      {}
    );

    // 4. Route A finishes and releases its slot via CLI `slot-release` -> returns nextReady = 1:route-c!
    const relCli = runCli(LEDGER_CLI, ['slot-release', '--round', '1', '--route', 'route-a', '--cwd', tmp, '--json']);
    assert.equal(relCli.status, 0);
    const relJson = JSON.parse(relCli.stdout);
    assert.equal(relJson.released, true);
    assert.equal(relJson.activeSlotsUsed, 0);
    assert.equal(relJson.nextReady.key, '1:route-c');

    // 5. Coordinator immediately wakes `nextReady` (route-c) -> dequeued and APPROVED, leaving route-b at head of queue!
    const wakeC = approveSchedule({ cwd: tmp, round: 1, route: relJson.nextReady.route });
    assert.equal(wakeC.scheduleStatus, 'APPROVED');
    assert.equal(wakeC.activeSlotsUsed, 1);
    assert.equal(wakeC.queueLength, 1);
    assert.equal(getQueueStatus({ cwd: tmp }).nextReady.route, 'route-b');

    // Also test one-step `releaseSlot(..., { promoteNext: true })` promoting route-b directly
    const relC = releaseSlot({ cwd: tmp, round: 1, route: 'route-c', promoteNext: true });
    assert.equal(relC.promoted, true);
    assert.equal(relC.nextReady.route, 'route-b');
    assert.equal(getQueueStatus({ cwd: tmp }).activeSlotsUsed, 1);
    assert.equal(getQueueStatus({ cwd: tmp }).queueLength, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T39. [Gap 1 & Gap 8 · 8 Deliverables, Universal 3-Pillar Conclusions, 60..95 Role Line Counts & Zero $PLUGIN_ROOT Traps]', () => {
  const skillsRoot = path.join(PLUGIN_DIR, 'skills');
  const roleDirs = fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith(`${SLUG}-`));
  assert.equal(roleDirs.length, 13, `Expected 13 built-in role skill directories, found ${roleDirs.length}`);

  for (const dir of roleDirs) {
    const p = path.join(skillsRoot, dir.name, 'SKILL.md');
    const text = fs.readFileSync(p, 'utf8');
    const lines = text.trimEnd().split(/\r?\n/).length;
    assert.ok(lines >= 60 && lines <= 95, `${dir.name}/SKILL.md has ${lines} lines (expected 60..95)`);
    assert.equal(
      /\$PLUGIN_ROOT[\\/]/.test(text),
      false,
      `${dir.name}/SKILL.md must not invoke paths via undefined $PLUGIN_ROOT/...`
    );
    assert.equal(
      /`skills\/eureka-research-swarm/.test(text),
      false,
      `${dir.name}/SKILL.md must not hardcode bare workspace-relative \`skills/${SLUG}...\` paths`
    );
  }

  const orchMd = fs.readFileSync(path.join(skillsRoot, SLUG, 'SKILL.md'), 'utf8');
  const synthMd = fs.readFileSync(path.join(skillsRoot, `${SLUG}-synthesizer`, 'SKILL.md'), 'utf8');
  const playbooksMd = fs.readFileSync(path.join(skillsRoot, SLUG, 'references', 'cs-domain-playbooks.md'), 'utf8');
  const briefsMd = fs.readFileSync(path.join(skillsRoot, SLUG, 'references', 'brief-templates.md'), 'utf8');
  const pipelineMd = fs.readFileSync(path.join(skillsRoot, SLUG, 'references', 'presets-and-pipeline.md'), 'utf8');
  const mcpMd = fs.readFileSync(path.join(skillsRoot, SLUG, 'references', 'mcp-guide.md'), 'utf8');
  const agentsRule = fs.readFileSync(path.join(PLUGIN_DIR, 'rules', 'AGENTS.md'), 'utf8');

  for (const [label, content] of [
    ['SKILL.md', orchMd],
    ['brief-templates.md', briefsMd],
    ['presets-and-pipeline.md', pipelineMd],
    ['mcp-guide.md', mcpMd],
    ['AGENTS.md', agentsRule],
  ]) {
    assert.equal(/\$PLUGIN_ROOT[\\/]/.test(content), false, `${label} must not contain $PLUGIN_ROOT/... path trap`);
    assert.equal(
      /`skills\/eureka-research-swarm/.test(content),
      false,
      `${label} must not contain bare relative \`skills/${SLUG}...\` trap`
    );
  }

  assert.match(orchMd, /<plugin-root>\/hooks\/research-ledger-cli\.mjs/);
  assert.match(orchMd, /swarm\{action:\s*"add",\s*name:\s*"ext-<slug>"/);
  assert.match(briefsMd, /<skills>/);
  assert.match(pipelineMd, /SCHEDULE_STATUS:\s*QUEUED/);
  assert.match(pipelineMd, /slot-release/);

  // Verify all 8 standalone deliverables & universal 3-pillar conclusion rule (依据 + 适用条件 + 未决问题)
  for (const doc of [orchMd, synthMd, playbooksMd]) {
    assert.match(doc, /综述/);
    assert.match(doc, /证明/);
    assert.match(doc, /系统原型/);
    assert.match(doc, /用户研究/);
    assert.match(doc, /数据集/);
    assert.match(doc, /可复跑实验包/);
    assert.match(doc, /复核报告/);
    assert.match(doc, /论文草稿/);
    assert.match(doc, /支撑依据/);
    assert.match(doc, /适用条件/);
    assert.match(doc, /未决问题/);
  }
});
