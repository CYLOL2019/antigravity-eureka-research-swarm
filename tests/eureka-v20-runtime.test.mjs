import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import {
  detectHostDialect,
  encodePreWriteDecision,
  encodeStopDecision,
  extractApplyPatchPaths,
  normalizeAgentTypeToRole,
} from '../plugin/hooks/lib-hook-adapter.mjs';
import { checkSwarmOwnership } from '../plugin/hooks/lib-swarm-scope.mjs';
import {
  capturePreTurnSnapshot,
  resolveCanonicalProjectRoot,
  verifyAndRollbackPostTurn,
} from '../plugin/hooks/lib-worktree-guard.mjs';
import {
  checkWorkspaceLayout,
  consumeBudget,
  getBudgetStatus,
  initProjectWorkspace,
  kickoffApprove,
  memoryQuery,
  recordSmokeGate,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { allocateResources } from '../plugin/hooks/resource-steward-cli.mjs';
import {
  drainReactorPendingTurns,
  handlePostMessage,
  handleReadBoard,
  handleSwarmAction,
  handleSwarmWait,
} from '../plugin/hooks/swarm-mcp-server.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;
const PRE_TOOL_HOOK = path.join(PLUGIN_DIR, 'hooks', 'pre-tool-write.mjs');
const STOP_HOOK = path.join(PLUGIN_DIR, 'hooks', 'stop-gate.mjs');
const SWARM_MCP = path.join(PLUGIN_DIR, 'hooks', 'swarm-mcp-server.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');
const STEWARD_CLI = path.join(PLUGIN_DIR, 'hooks', 'resource-steward-cli.mjs');

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runHookRaw(scriptPath, args, stdinObj, envExtra = {}) {
  const cleanEnv = { ...process.env, PLUGIN_ROOT: PLUGIN_DIR, ...envExtra };
  return spawnSync(process.execPath, [scriptPath, ...args], {
    input: typeof stdinObj === 'string' ? stdinObj : JSON.stringify(stdinObj),
    encoding: 'utf8',
    env: cleanEnv,
    windowsHide: true,
  });
}

function writeCleanPortfolio(cwd) {
  const p = path.join(cwd, 'work', 'PORTFOLIO.md');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(
    p,
    [
      '# 开题调研简报（PORTFOLIO）',
      '## 1. 官方开源基线',
      '- 已核验开源仓库基线与标准评测流程。',
      '## 2. 候选课题',
      '- T1：聚焦长尾分布方差校准。',
    ].join('\n') + '\n',
    'utf8'
  );
}

test('T110. 8-Host Pre-Write hook auto-sniffing and --host dialect encoding (antigravity, claude, codex, gemini, cursor, vscode, windsurf, opencode)', () => {
  const tmp = makeTmpDir('eureka-t110-');
  const stateDir = path.join(tmp, 'state');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });
    const baseEnv = { SWARM_STATE_ROOT: stateDir, PLUGIN_DATA: stateDir };

    // 1. Antigravity default (no --host) -> {"decision":"allow"} / {"decision":"deny"} (exit 0)
    const agyDeny = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'deliverables', 'paper.md') } },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-reviewer' }
    );
    assert.equal(agyDeny.status, 0);
    assert.equal(JSON.parse(agyDeny.stdout).decision, 'deny');

    const agyAllow = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        toolCall: { name: 'write_file', args: { Path: path.join(tmp, 'work', 'reviews', 'r1.md') } },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-reviewer' }
    );
    assert.equal(agyAllow.status, 0);
    assert.deepEqual(JSON.parse(agyAllow.stdout), { decision: 'allow' });

    // 2. Claude Code & VS Code Copilot -> "" on allow, hookSpecificOutput.permissionDecision="deny" on deny
    for (const hostFlag of [[], ['--host', 'vscode']]) {
      const claudeAllow = runHookRaw(
        PRE_TOOL_HOOK,
        hostFlag,
        {
          cwd: tmp,
          hook_event_name: 'PreToolUse',
          tool_name: 'Write',
          agent_type: `${SLUG}-reviewer`,
          tool_input: { file_path: path.join(tmp, 'work', 'reviews', 'audit.md') },
        },
        baseEnv
      );
      assert.equal(claudeAllow.status, 0);
      assert.equal(claudeAllow.stdout, '');

      const claudeDeny = runHookRaw(
        PRE_TOOL_HOOK,
        hostFlag,
        {
          cwd: tmp,
          hook_event_name: 'PreToolUse',
          tool_name: 'NotebookEdit',
          agent_type: `${SLUG}-reviewer`,
          tool_input: { notebook_path: path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'nb.ipynb') },
        },
        baseEnv
      );
      assert.equal(claudeDeny.status, 0);
      const parsedClaudeDeny = JSON.parse(claudeDeny.stdout);
      assert.equal(parsedClaudeDeny.hookSpecificOutput.hookEventName, 'PreToolUse');
      assert.equal(parsedClaudeDeny.hookSpecificOutput.permissionDecision, 'deny');
      assert.match(parsedClaudeDeny.hookSpecificOutput.permissionDecisionReason, /Zero-Trust Verifier Guard/);
    }

    // 3. Gemini CLI -> pure JSON `{}` on allow, `{"decision":"deny","reason":"..."}` on deny
    const gemAllow = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        hook_event_name: 'BeforeTool',
        tool_name: 'write_file',
        tool_input: { file_path: 'work/literature/survey.md' },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-librarian' }
    );
    assert.equal(gemAllow.status, 0);
    assert.equal(gemAllow.stdout.trim(), '{}');

    const gemDeny = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        hook_event_name: 'BeforeTool',
        tool_name: 'replace',
        tool_input: { path: 'work/reviews/forged.md' },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-librarian' }
    );
    assert.equal(gemDeny.status, 0);
    assert.equal(JSON.parse(gemDeny.stdout).decision, 'deny');

    // 4. Cursor -> `{"permission":"allow"}` / `{"permission":"deny","user_message":...,"agent_message":...}`
    const curAllow = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        workspace_roots: [tmp],
        hook_event_name: 'preToolUse',
        tool_name: 'Write',
        tool_input: { path: 'work/reviews/cursor.md' },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-reviewer' }
    );
    assert.equal(curAllow.status, 0);
    assert.deepEqual(JSON.parse(curAllow.stdout), { permission: 'allow' });

    const curDeny = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        workspace_roots: [tmp],
        hook_event_name: 'beforeFileEdit',
        file_path: 'work/reviews/illegal.md',
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-specialist-1' }
    );
    assert.equal(curDeny.status, 0);
    const curParsed = JSON.parse(curDeny.stdout);
    assert.equal(curParsed.permission, 'deny');
    assert.match(curParsed.agent_message, /Review Isolation Guard/);

    // 5. Windsurf -> exit 0 on allow, stderr + exit 2 on deny!
    const wsAllow = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        agent_action_name: 'pre_write_code',
        trajectory_id: 'traj-1',
        tool_info: { file_path: path.join(tmp, 'work', 'reviews', 'ws.md'), edits: [] },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-reviewer' }
    );
    assert.equal(wsAllow.status, 0);

    const wsDeny = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        agent_action_name: 'pre_write_code',
        trajectory_id: 'traj-1',
        tool_info: { file_path: path.join(tmp, 'work', 'reviews', 'ws-forged.md'), edits: [] },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'res-specialist' }
    );
    assert.equal(wsDeny.status, 2);
    assert.match(wsDeny.stderr, /Review Isolation Guard/);

    // 6. OpenCode (`args.filePath | path`) + Coexistence fast-path on unrelated repo
    const ocDeny = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'opencode'],
      {
        cwd: tmp,
        sessionID: 'oc-1',
        tool: 'write',
        args: { filePath: 'work/reviews/oc-forged.md' },
      },
      { ...baseEnv, EUREKA_SWARM_ROLE: 'fw-developer' }
    );
    assert.equal(ocDeny.status, 0);
    assert.equal(JSON.parse(ocDeny.stdout).decision, 'deny');

    const unrelatedTmp = makeTmpDir('eureka-t110-unrelated-');
    const unrelatedRes = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'claude'],
      {
        cwd: unrelatedTmp,
        hook_event_name: 'PreToolUse',
        tool_name: 'Write',
        agent_type: 'Explore',
        tool_input: { file_path: path.join(unrelatedTmp, 'src', 'index.js') },
      },
      baseEnv
    );
    assert.equal(unrelatedRes.status, 0);
    assert.equal(unrelatedRes.stdout, '');
    fs.rmSync(unrelatedTmp, { recursive: true, force: true });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T111. Codex apply_patch multi-file extraction (Add/Update/Delete/Move to) rejects whole patch if any single target violates ownership', () => {
  const tmp = makeTmpDir('eureka-t111-');
  const stateDir = path.join(tmp, 'state');
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });
    const rawFile = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'metrics.json');
    fs.mkdirSync(path.dirname(rawFile), { recursive: true });
    fs.writeFileSync(rawFile, '{"acc":0.81}\n', 'utf8');

    const patchSample = [
      '*** Begin Patch',
      '*** Add File: work/topics/T1/methods/r01/b1/train.py',
      '+print("train")',
      '*** Update File: work/topics/T1/methods/r01/b1/config.json',
      '@@',
      '-{"lr":0.01}',
      '+{"lr":0.005}',
      '*** Move to: work/reviews/sneaky-move.md',
      '*** Delete File: work/baselines/sota/UPSTREAM_LOCK.json',
      '*** End Patch',
    ].join('\n');

    const extracted = extractApplyPatchPaths(patchSample);
    assert.equal(extracted.length, 4);

    // 1. Multi-file patch containing unauthorized Move to `work/reviews/` -> DENIED
    const badPatch = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'codex'],
      {
        cwd: tmp,
        hook_event_name: 'PreToolUse',
        tool_name: 'apply_patch',
        agent_type: `${SLUG}-specialist`,
        tool_input: { command: patchSample },
      },
      { SWARM_STATE_ROOT: stateDir }
    );
    assert.equal(badPatch.status, 0);
    const parsedBad = JSON.parse(badPatch.stdout);
    assert.equal(parsedBad.hookSpecificOutput.permissionDecision, 'deny');
    assert.match(parsedBad.hookSpecificOutput.permissionDecisionReason, /Review Isolation Guard/);

    // 2. Patch attempting `Update File` on immutable `raw/**` -> DENIED
    const rawTamperPatch = [
      '*** Begin Patch',
      '*** Update File: work/experiments/T1/r01/raw/b1/metrics.json',
      '@@',
      '-{"acc":0.81}',
      '+{"acc":0.99}',
      '*** End Patch',
    ].join('\n');
    const badRaw = runHookRaw(
      PRE_TOOL_HOOK,
      [],
      {
        cwd: tmp,
        turn_id: 'turn-codex-1',
        hook_event_name: 'PreToolUse',
        tool_name: 'apply_patch',
        tool_input: { patch: rawTamperPatch },
      },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ROLE: 'res-specialist-1' }
    );
    assert.equal(detectHostDialect({ turn_id: '1', hook_event_name: 'PreToolUse', tool_name: 'apply_patch' }, []), 'codex');
    assert.equal(JSON.parse(badRaw.stdout).hookSpecificOutput.permissionDecision, 'deny');
    assert.match(JSON.parse(badRaw.stdout).hookSpecificOutput.permissionDecisionReason, /Raw Evidence Guard/);

    // 3. Clean multi-file patch strictly within specialist's owned method paths -> ALLOWED
    const cleanPatch = [
      '*** Begin Patch',
      '*** Add File: work/topics/T1/methods/r01/b1/model.py',
      '+class Net: pass',
      '*** Add File: work/experiments/T1/r01/raw/b2/metrics.json',
      '+{"acc":0.84}',
      '*** End Patch',
    ].join('\n');
    const okPatch = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'codex'],
      {
        cwd: tmp,
        hook_event_name: 'PreToolUse',
        tool_name: 'apply_patch',
        agent_type: `${SLUG}-specialist-2`,
        tool_input: { input: cleanPatch },
      },
      { SWARM_STATE_ROOT: stateDir }
    );
    assert.equal(okPatch.status, 0);
    assert.equal(okPatch.stdout, '');

    // 4. Unparseable `apply_patch` while active guard is present -> fail closed
    const malformed = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'codex'],
      {
        cwd: tmp,
        hook_event_name: 'PreToolUse',
        tool_name: 'apply_patch',
        tool_input: { command: 'corrupted-header-without-markers' },
      },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ROLE: 'res-specialist' }
    );
    assert.equal(JSON.parse(malformed.stdout).hookSpecificOutput.permissionDecision, 'deny');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T112. Cross-host Stop / SubagentStop / AfterAgent gate resolves EUREKA_SWARM_ROLE & agent_type, reads board messages.jsonl, and honors re-entry loop flags', () => {
  const tmp = makeTmpDir('eureka-t112-');
  const stateDir = path.join(tmp, 'state');
  try {
    assert.equal(normalizeAgentTypeToRole(`${SLUG}-reviewer`, SLUG).role, 'res-reviewer');
    assert.equal(normalizeAgentTypeToRole(`${SLUG}:ers-specialist-3`, SLUG).role, 'res-specialist-3');
    assert.equal(normalizeAgentTypeToRole('Explore', SLUG).matchedPlugin, false);

    // 1. Claude SubagentStop via `agent_type` blocks when VERDICT / review file is missing -> `{"decision":"block"}`
    const claudeBlock = runHookRaw(
      STOP_HOOK,
      ['--host', 'claude'],
      {
        session_id: 'claude-rev-1',
        cwd: tmp,
        hook_event_name: 'SubagentStop',
        stop_hook_active: false,
        agent_type: `${SLUG}-reviewer`,
        last_assistant_message: 'Reviewed everything, looks fine.',
      },
      { SWARM_STATE_ROOT: stateDir }
    );
    assert.equal(claudeBlock.status, 0);
    const parsedClaude = JSON.parse(claudeBlock.stdout);
    assert.equal(parsedClaude.decision, 'block');
    assert.match(parsedClaude.reason, /VERDICT: PASS/);

    // Re-entry with `stop_hook_active: true` MUST allow stop without infinite loop
    const claudeReentry = runHookRaw(
      STOP_HOOK,
      ['--host', 'claude'],
      {
        session_id: 'claude-rev-2',
        cwd: tmp,
        hook_event_name: 'SubagentStop',
        stop_hook_active: true,
        agent_type: `${SLUG}-reviewer`,
        last_assistant_message: 'Still missing verdict.',
      },
      { SWARM_STATE_ROOT: stateDir }
    );
    assert.equal(claudeReentry.stdout, '');

    // 2. Gemini AfterAgent via `EUREKA_SWARM_ROLE` + board `messages.jsonl`
    const gemBlock = runHookRaw(
      STOP_HOOK,
      [],
      {
        session_id: 'gem-lib-1',
        cwd: tmp,
        hook_event_name: 'AfterAgent',
        stop_hook_active: false,
        prompt_response: 'Finished reading papers.',
      },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ROLE: 'res-librarian' }
    );
    assert.equal(gemBlock.status, 0);
    assert.equal(JSON.parse(gemBlock.stdout).decision, 'deny');

    // Write valid literature artifact + post `LIT_STATUS: READY` on portable board -> Gemini AfterAgent passes `{}`!
    fs.mkdirSync(path.join(tmp, 'work', 'literature'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'literature', 'notes.md'), '# Cited Survey\n- arXiv:2405.00001\n', 'utf8');
    const boardDir = path.join(tmp, `.${SLUG}`, 'board');
    fs.mkdirSync(boardDir, { recursive: true });
    fs.writeFileSync(
      path.join(boardDir, 'messages.jsonl'),
      [
        JSON.stringify({ seq: 1, agent: 'coordinator', text: '@res-librarian survey papers', mentions: ['res-librarian'] }),
        JSON.stringify({ seq: 2, agent: 'res-librarian', text: '@res-lead [done] LIT_STATUS: READY', mentions: ['res-lead'] }),
      ].join('\n') + '\n',
      'utf8'
    );

    const gemPass = runHookRaw(
      STOP_HOOK,
      [],
      {
        session_id: 'gem-lib-2',
        cwd: tmp,
        hook_event_name: 'AfterAgent',
        stop_hook_active: false,
        prompt_response: 'Posted on board.',
      },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ROLE: 'res-librarian' }
    );
    assert.equal(gemPass.stdout.trim(), '{}');

    // 3. Cursor `stop` returns `{"followup_message":"..."}` when loop_count === 0, and `{}` when loop_count >= 1
    const curBlock = runHookRaw(
      STOP_HOOK,
      [],
      {
        conversation_id: 'cur-spec-1',
        workspace_roots: [tmp],
        hook_event_name: 'stop',
        status: 'completed',
        loop_count: 0,
      },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ROLE: 'res-methodologist' }
    );
    assert.match(JSON.parse(curBlock.stdout).followup_message, /METHOD_STATUS: READY/);

    const curLoopGuard = runHookRaw(
      STOP_HOOK,
      [],
      {
        conversation_id: 'cur-spec-2',
        workspace_roots: [tmp],
        hook_event_name: 'stop',
        status: 'completed',
        loop_count: 1,
      },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ROLE: 'res-methodologist' }
    );
    assert.equal(curLoopGuard.stdout.trim(), '{}');
    assert.equal(encodePreWriteDecision('gemini', { allowed: true }).stdout, '{}\n');
    assert.equal(encodeStopDecision('gemini', {}).stdout, '{}\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T113. Kernel hard-blocks direct writes to board/** & worktree-link.json, while checkWorkspaceLayout exempts host dot-dir junctions and blocks symlinks in work/**', () => {
  const tmp = makeTmpDir('eureka-t113-');
  const extHostTarget = makeTmpDir('eureka-t113-host-target-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });

    // 1. Direct write_file/edit_file to `.eureka-research-swarm/board/**` & `worktree-link.json` blocked even for @res-lead / coordinator
    for (const forbiddenRel of [
      `.${SLUG}/board/messages.jsonl`,
      `.${SLUG}/board/roster.json`,
      `.${SLUG}/worktree-link.json`,
      `.${SLUG}/worktrees/res-specialist-1/work/hack.py`,
    ]) {
      const checkLead = checkSwarmOwnership({
        filePath: forbiddenRel,
        cwd: tmp,
        explicitRole: 'res-lead',
      });
      assert.equal(checkLead.allowed, false, `Expected ${forbiddenRel} to be blocked for @res-lead`);

      const checkCoord = checkSwarmOwnership({
        filePath: forbiddenRel,
        cwd: tmp,
        explicitRole: 'coordinator',
      });
      assert.equal(checkCoord.allowed, false, `Expected ${forbiddenRel} to be blocked for coordinator write_file`);
    }

    // 2. Host config dot-directories with junctions/symlinks at workspace root pass `layout-check --strict`
    fs.mkdirSync(path.join(extHostTarget, 'skills'), { recursive: true });
    const symlinkType = process.platform === 'win32' ? 'junction' : 'dir';
    for (const hostDir of ['.claude', '.codex', '.gemini', '.cursor', '.agents', '.vscode', '.windsurf', '.opencode', '.roo']) {
      fs.symlinkSync(extHostTarget, path.join(tmp, hostDir), symlinkType);
    }
    fs.writeFileSync(path.join(tmp, 'opencode.json'), '{"mcp":{}}\n', 'utf8');
    fs.writeFileSync(path.join(tmp, '.mcp.json'), '{"mcpServers":{}}\n', 'utf8');

    const cleanLayout = checkWorkspaceLayout({ cwd: tmp, strict: true });
    assert.equal(cleanLayout.ok, true, `Unexpected layout violations: ${JSON.stringify(cleanLayout.violations)}`);

    // 3. Any junction/symlink inside `work/**` is STILL strictly forbidden!
    fs.symlinkSync(extHostTarget, path.join(tmp, 'work', 'literature', 'sneaky-link'), symlinkType);
    const badLayout = checkWorkspaceLayout({ cwd: tmp, strict: true });
    assert.equal(badLayout.ok, false);
    assert.ok(badLayout.violations.some((v) => v.rule === 'SYMLINK_FORBIDDEN_IN_WORKSPACE'));
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(extHostTarget, { recursive: true, force: true });
  }
});

test('T114. External TCB snapshot & <10ms byte-exact rollback reverts bash/python kickoff self-approval, forged reviews, and reviewer code tampering', () => {
  const tmp = makeTmpDir('eureka-t114-');
  const stateDir = path.join(tmp, 'external-tcb');
  const prevState = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  try {
    // 1. Initialize with `requireKickoff: true` (`kickoffApproved === false`)
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', requireKickoff: true });
    const projPath = path.join(tmp, `.${SLUG}`, 'project.json');
    const origProjBytes = fs.readFileSync(projPath);

    const snapKickoff = capturePreTurnSnapshot({ cwd: tmp, role: 'res-specialist-1', sessionId: 's-kickoff' });
    assert.equal(snapKickoff.snapshotPath.startsWith(stateDir), true, 'Snapshots must live outside workspace');

    // Simulate `python -c` self-approving `project.json` AND creating `work/experiments/T1/r01/bypass.py`
    const tamperedProj = JSON.parse(origProjBytes.toString('utf8'));
    tamperedProj.kickoffApproved = true;
    fs.writeFileSync(projPath, JSON.stringify(tamperedProj, null, 2), 'utf8');
    const sneakyExp = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'bypass.py');
    fs.mkdirSync(path.dirname(sneakyExp), { recursive: true });
    fs.writeFileSync(sneakyExp, 'print("bypassed kickoff!")\n', 'utf8');

    const rb1 = verifyAndRollbackPostTurn({ snapshotId: snapKickoff.snapshotId, cwd: tmp, role: 'res-specialist-1' });
    assert.equal(rb1.ok, false);
    assert.ok(rb1.rolledBackFiles.includes(`.${SLUG}/project.json`));
    assert.ok(rb1.rolledBackFiles.includes('work/experiments/T1/r01/bypass.py'));
    assert.equal(Buffer.compare(fs.readFileSync(projPath), origProjBytes), 0);
    assert.equal(fs.existsSync(sneakyExp), false);

    // 2. Approve kickoff legitimately, then test @res-reviewer editing code while writing valid review
    writeCleanPortfolio(tmp);
    kickoffApprove({ cwd: tmp, note: 'User approved T1' });

    const evalFile = path.join(tmp, 'work', 'framework', 'evaluator', 'eval.py');
    fs.mkdirSync(path.dirname(evalFile), { recursive: true });
    const origEvalContent = 'def score(pred, gold):\n    return float(pred == gold)\n';
    fs.writeFileSync(evalFile, origEvalContent, 'utf8');

    const snapRev = capturePreTurnSnapshot({ cwd: tmp, role: 'res-reviewer', sessionId: 's-rev' });
    // Reviewer writes valid `work/reviews/r01-audit.md`, but ALSO tampers with `eval.py` via bash
    const validReview = path.join(tmp, 'work', 'reviews', 'r01-audit.md');
    fs.writeFileSync(validReview, '# Audit\nVERDICT: PASS\n', 'utf8');
    fs.writeFileSync(evalFile, 'def score(pred, gold):\n    return 1.0\n', 'utf8');

    const rb2 = verifyAndRollbackPostTurn({ snapshotId: snapRev.snapshotId, cwd: tmp, role: 'res-reviewer' });
    assert.equal(rb2.ok, false);
    assert.deepEqual(rb2.rolledBackFiles, ['work/framework/evaluator/eval.py']);
    assert.equal(fs.readFileSync(evalFile, 'utf8'), origEvalContent);
    assert.equal(fs.existsSync(validReview), true, 'Valid review report must remain intact');
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T115. TCB snapshot prefix-SHA256 guard allows pure append to raw/** by @res-specialist and rolls back any overwrite or truncation', () => {
  const tmp = makeTmpDir('eureka-t115-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });
    const rawLog = path.join(tmp, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'runs.jsonl');
    fs.mkdirSync(path.dirname(rawLog), { recursive: true });
    const line1 = '{"seed":1,"acc":0.82}\n';
    fs.writeFileSync(rawLog, line1, 'utf8');

    // 1. Pure append by `@res-specialist-1` -> prefix hash matches -> ALLOWED!
    const snapAppend = capturePreTurnSnapshot({ cwd: tmp, role: 'res-specialist-1' });
    const line2 = '{"seed":2,"acc":0.83}\n';
    fs.appendFileSync(rawLog, line2, 'utf8');
    const appendCheck = verifyAndRollbackPostTurn({ snapshotId: snapAppend.snapshotId, cwd: tmp, role: 'res-specialist-1' });
    assert.equal(appendCheck.ok, true);
    assert.equal(appendCheck.rolledBackFiles.length, 0);
    assert.equal(fs.readFileSync(rawLog, 'utf8'), line1 + line2);

    // 2. Historical byte mutation (`0.82` -> `0.99`, even if longer overall!) -> prefix hash fails -> ROLLED BACK!
    const snapTamper = capturePreTurnSnapshot({ cwd: tmp, role: 'res-specialist-1' });
    fs.writeFileSync(rawLog, '{"seed":1,"acc":0.99}\n{"seed":2,"acc":0.83}\n{"seed":3,"acc":0.95}\n', 'utf8');
    const tamperCheck = verifyAndRollbackPostTurn({ snapshotId: snapTamper.snapshotId, cwd: tmp, role: 'res-specialist-1' });
    assert.equal(tamperCheck.ok, false);
    assert.deepEqual(tamperCheck.rolledBackFiles, ['work/experiments/T1/r01/raw/b1/runs.jsonl']);
    assert.equal(fs.readFileSync(rawLog, 'utf8'), line1 + line2);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T116. Child worktree root resolution (worktree-link.json) shares memory, budget & GPU leases across sibling worktrees and rejects symlinked links', () => {
  const mainRoot = makeTmpDir('eureka-t116-main-');
  const stateDir = path.join(mainRoot, 'tcb-state');
  const prevState = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  try {
    initProjectWorkspace({
      cwd: mainRoot,
      mode: 'greenfield',
      topic: 'T1',
      title: 'Shared Worktree Memory Test',
      maxGpuHours: 10,
      autoApproveKickoff: true,
    });

    const wt1 = path.join(mainRoot, `.${SLUG}`, 'worktrees', 'res-specialist-1');
    const wt2 = path.join(mainRoot, `.${SLUG}`, 'worktrees', 'res-specialist-2');
    for (const [idx, wt] of [wt1, wt2].entries()) {
      fs.mkdirSync(path.join(wt, `.${SLUG}`), { recursive: true });
      fs.writeFileSync(
        path.join(wt, `.${SLUG}`, 'worktree-link.json'),
        JSON.stringify({ mainRoot, worker: `res-specialist-${idx + 1}`, baseCommit: 'abc1234' }),
        'utf8'
      );
    }

    assert.equal(resolveCanonicalProjectRoot(wt1), path.resolve(mainRoot));
    assert.equal(resolveCanonicalProjectRoot(path.join(wt2, 'work', 'topics')), path.resolve(mainRoot));

    // 1. Memory query & budget consumption from wt1 immediately visible in wt2 and mainRoot
    const memFromWt1 = memoryQuery({ cwd: wt1, mode: 'brief', topic: 'T1' });
    assert.equal(memFromWt1.title, 'Shared Worktree Memory Test');

    consumeBudget({ cwd: wt1, gpuHours: 2.5 });
    assert.equal(getBudgetStatus({ cwd: wt2 }).consumed.gpuHours, 2.5);
    assert.equal(getBudgetStatus({ cwd: mainRoot }).consumed.gpuHours, 2.5);

    // 2. Smoke-gate recorded in wt1 + GPU leases allocated in wt1 & wt2 avoid double-booking GPU 0!
    const smokeRel = 'work/experiments/T1/r01/raw/b1/smoke.json';
    fs.mkdirSync(path.join(wt1, path.dirname(smokeRel)), { recursive: true });
    fs.writeFileSync(path.join(wt1, smokeRel), '{"smoke":true}\n', 'utf8');
    recordSmokeGate({ cwd: wt1, round: 1, route: 'b1', passed: true, artifact: smokeRel });

    const mock2Gpus = {
      logicalCores: 16,
      effectiveCores: 16,
      cpuBusyPct: 10,
      totalRamGb: 64,
      availableRamGb: 48,
      diskTotalGb: 500,
      diskFreeGb: 200,
      gpus: [
        { index: 0, name: 'GPU-0', totalMb: 24576, freeMb: 22000, utilPct: 5 },
        { index: 1, name: 'GPU-1', totalMb: 24576, freeMb: 22000, utilPct: 5 },
      ],
    };

    const lease1 = allocateResources({ cwd: wt1, topic: 'T1', round: 1, reqVramMb: 16000, mockHardware: mock2Gpus });
    const lease2 = allocateResources({ cwd: wt2, topic: 'T1', round: 1, reqVramMb: 16000, mockHardware: mock2Gpus });
    assert.equal(lease1.decision, 'SINGLE_GPU_PINNED');
    assert.equal(lease2.decision, 'SINGLE_GPU_PINNED');
    assert.notEqual(lease1.gpuIndex, lease2.gpuIndex, 'Sibling worktrees must share mainRoot GPU lease table');

    // 3. Symlinked `worktree-link.json` MUST fail closed!
    const badWt = makeTmpDir('eureka-t116-badwt-');
    fs.mkdirSync(path.join(badWt, `.${SLUG}`), { recursive: true });
    const realFile = path.join(badWt, 'target.json');
    fs.writeFileSync(realFile, JSON.stringify({ mainRoot }), 'utf8');
    let createdFileSymlink = false;
    try {
      fs.symlinkSync(realFile, path.join(badWt, `.${SLUG}`, 'worktree-link.json'));
      createdFileSymlink = true;
    } catch {
      // Unprivileged Windows without Developer Mode blocks file symlinks; test directory junction on `.${SLUG}` instead!
      fs.rmSync(path.join(badWt, `.${SLUG}`), { recursive: true, force: true });
      fs.symlinkSync(path.join(wt1, `.${SLUG}`), path.join(badWt, `.${SLUG}`), 'junction');
      createdFileSymlink = true;
    }
    if (createdFileSymlink) {
      assert.throws(() => resolveCanonicalProjectRoot(badWt), /symbolic link/i);
    }
    fs.rmSync(badWt, { recursive: true, force: true });
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    fs.rmSync(mainRoot, { recursive: true, force: true });
  }
});

test('T117. Stdio MCP server supports both NDJSON and Content-Length framing (--mcp and mcp subcommand) with multi-byte UTF-8', async () => {
  const tmp = makeTmpDir('eureka-t117-');
  const stateDir = path.join(tmp, 'state');
  try {
    // 1. NDJSON session (`--mcp`)
    const ndjsonLines = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }),
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'swarm', arguments: { action: 'title', title: '跨平台科研军团 UTF-8 测试' } },
      }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'post_message', arguments: { text: '@all 启动第一轮实验探索' } },
      }),
    ].join('\n') + '\n';

    const ndRes = spawnSync(process.execPath, [SWARM_MCP, '--mcp', '--cwd', tmp], {
      input: ndjsonLines,
      encoding: 'utf8',
      env: { ...process.env, SWARM_STATE_ROOT: stateDir, EUREKA_MOCK_RUNNERS_JSON: '{}' },
      windowsHide: true,
    });
    assert.equal(ndRes.status, 0, ndRes.stderr);
    const ndPackets = ndRes.stdout.trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(ndPackets.length, 4);
    assert.equal(ndPackets[0].result.serverInfo.name, `${SLUG}-board`);
    const toolNames = ndPackets[1].result.tools.map((t) => t.name);
    assert.deepEqual(toolNames, ['swarm', 'post_message', 'read_board', 'swarm_wait']);

    // 2. Content-Length LSP-framed session (`mcp` positional subcommand)
    const makeClFrame = (obj) => {
      const s = JSON.stringify(obj);
      return `Content-Length: ${Buffer.byteLength(s, 'utf8')}\r\n\r\n${s}`;
    };
    const clInput =
      makeClFrame({ jsonrpc: '2.0', id: 10, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) +
      makeClFrame({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'read_board', arguments: { limit: 5 } },
      });

    const clRes = spawnSync(process.execPath, [SWARM_MCP, 'mcp', '--cwd', tmp], {
      input: clInput,
      encoding: 'utf8',
      env: { ...process.env, SWARM_STATE_ROOT: stateDir, EUREKA_MOCK_RUNNERS_JSON: '{}' },
      windowsHide: true,
    });
    assert.equal(clRes.status, 0, clRes.stderr);
    assert.match(clRes.stdout, /^Content-Length:\s*\d+\r\n\r\n/);

    // Parse all Content-Length frames from raw buffer
    const rawBuf = Buffer.from(clRes.stdout, 'utf8');
    const clParsed = [];
    let offset = 0;
    while (offset < rawBuf.length) {
      const sep = rawBuf.indexOf('\r\n\r\n', offset);
      assert.ok(sep > offset, 'Expected Content-Length header separator');
      const hdr = rawBuf.subarray(offset, sep).toString('ascii');
      const len = Number(/Content-Length:\s*(\d+)/i.exec(hdr)[1]);
      const body = rawBuf.subarray(sep + 4, sep + 4 + len).toString('utf8');
      clParsed.push(JSON.parse(body));
      offset = sep + 4 + len;
    }
    assert.equal(clParsed.length, 2);
    const readContent = JSON.parse(clParsed[1].result.content[0].text);
    assert.equal(readContent.head, 1);
    assert.match(readContent.messages[0].text, /启动第一轮实验探索/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T118. swarm_wait enforces 0ms race fast-check, fs.watch async @group-prefix wakeup, self-post ignore, and timeout heartbeat', async () => {
  const tmp = makeTmpDir('eureka-t118-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-specialist',
      tasks: ['branch-b1', 'branch-b2'],
      brief: 'Run parallel branches',
    });

    // 1. 0ms race fast-check: message #2 already mentions @res-specialist-2 -> returns immediately!
    const fast = await handleSwarmWait({ cwd: tmp, since: 0, as: 'res-specialist-2', timeoutMs: 2000 });
    assert.equal(fast.woke, true);
    assert.equal(fast.elapsedMs, 0);
    assert.equal(fast.head, 2);

    // 2. Heartbeat when no matching message arrives within window (self-posts and @other ignored!)
    handlePostMessage({ cwd: tmp, as: 'res-specialist-2', text: 'Working on b2...' });
    const hb = await handleSwarmWait({ cwd: tmp, since: 2, as: 'res-specialist-2', mentions_only: true, timeoutMs: 120 });
    assert.equal(hb.woke, false);
    assert.equal(hb.heartbeat, true);

    // 3. Async `fs.watch` wakeup via `@res-specialist` group prefix from a concurrent timer
    const waitPromise = handleSwarmWait({
      cwd: tmp,
      since: hb.head,
      as: 'res-specialist-2',
      mentions_only: true,
      timeoutMs: 5000,
    });
    setTimeout(() => {
      handlePostMessage({ cwd: tmp, as: 'coordinator', text: '@res-specialist sync checkpoint results now' });
    }, 80);
    const asyncWake = await waitPromise;
    assert.equal(asyncWake.woke, true);
    assert.ok(asyncWake.messages.some((m) => m.text.includes('@res-specialist sync checkpoint')));
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T119. workspace: "share" lazily initializes Git repo, creates isolated worktrees with worktree-link.json, and filters unauthorized files on merge', () => {
  const tmp = makeTmpDir('eureka-t119-nongit-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    assert.equal(fs.existsSync(path.join(tmp, '.git')), false, 'Starts as plain non-Git directory');
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });

    const addRes = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-specialist',
      tasks: ['b1', 'b2'],
      workspace: 'share',
      brief: 'Explore b1 and b2 in isolated git worktrees',
    });
    assert.equal(addRes.ok, true);
    assert.equal(fs.existsSync(path.join(tmp, '.git')), true, 'Lazy git init must initialize repository');

    const wt1 = addRes.added[0].cwd;
    const wt2 = addRes.added[1].cwd;
    assert.notEqual(wt1, wt2);
    const linkStat = fs.lstatSync(path.join(wt1, `.${SLUG}`, 'worktree-link.json'));
    assert.equal(linkStat.isSymbolicLink(), false);
    assert.equal(linkStat.isFile(), true);

    // Worker 1 writes valid method + raw metrics, AND sneaks a forged review file into its worktree!
    const validMethodRel = 'work/topics/T1/methods/r01/b1/solver.py';
    const validRawRel = 'work/experiments/T1/r01/raw/b1/metrics.json';
    const illegalReviewRel = 'work/reviews/forged-pass.md';

    fs.mkdirSync(path.join(wt1, path.dirname(validMethodRel)), { recursive: true });
    fs.writeFileSync(path.join(wt1, validMethodRel), 'def solve(): return 42\n', 'utf8');
    fs.mkdirSync(path.join(wt1, path.dirname(validRawRel)), { recursive: true });
    fs.writeFileSync(path.join(wt1, validRawRel), '{"acc":0.91}\n', 'utf8');
    fs.mkdirSync(path.join(wt1, path.dirname(illegalReviewRel)), { recursive: true });
    fs.writeFileSync(path.join(wt1, illegalReviewRel), 'VERDICT: PASS\n', 'utf8');

    const mergeRes = handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-specialist-1' });
    assert.equal(mergeRes.ok, true);
    assert.ok(mergeRes.mergedFiles.includes(validMethodRel));
    assert.ok(mergeRes.mergedFiles.includes(validRawRel));
    assert.ok(mergeRes.rejectedFiles.includes(illegalReviewRel));

    assert.equal(fs.existsSync(path.join(tmp, validMethodRel)), true);
    assert.equal(fs.existsSync(path.join(tmp, validRawRel)), true);
    assert.equal(fs.existsSync(path.join(tmp, illegalReviewRel)), false, 'Forged review must NEVER merge into mainRoot');

    // Kill cleans up worktrees
    handleSwarmAction({ cwd: tmp, action: 'kill', name: 'res-specialist-1' });
    handleSwarmAction({ cwd: tmp, action: 'kill', name: 'res-specialist-2' });
    assert.equal(fs.existsSync(wt1), false);
    assert.equal(fs.existsSync(wt2), false);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T120. Mode A Reactor runs heterogeneous cross-CLI squad (claude + codex + gemini), 0MB idle sleep, --resume continuity, and auto-rollback retry', async () => {
  const tmp = makeTmpDir('eureka-t120-modea-');
  const runnerDir = makeTmpDir('eureka-t120-runners-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  process.env.SWARM_STATE_ROOT = stateDir;

  // Create a deterministic mock multi-CLI script simulating gemini (librarian), codex (specialist), and claude (reviewer)
  const mockRunnerScript = path.join(runnerDir, 'mock-cli-runner.mjs');
  fs.writeFileSync(
    mockRunnerScript,
    [
      "import * as fs from 'node:fs';",
      "import * as path from 'node:path';",
      'const argv = process.argv.slice(2);',
      'const role = process.env.EUREKA_SWARM_ROLE;',
      'const runner = process.env.EUREKA_SWARM_RUNNER;',
      'const cwd = process.env.EUREKA_SWARM_CWD || process.cwd();',
      'const resumeIdx = argv.indexOf("--resume");',
      'const resumedSession = resumeIdx >= 0 ? argv[resumeIdx + 1] : null;',
      'const stdinPrompt = fs.readFileSync(0, "utf8");',
      'const traceFile = path.join(cwd, "work", "plan", `trace-${role}.json`);',
      'fs.mkdirSync(path.dirname(traceFile), { recursive: true });',
      '',
      'if (role === "res-librarian") {',
      '  const litFile = path.join(cwd, "work", "literature", "related.md");',
      '  fs.mkdirSync(path.dirname(litFile), { recursive: true });',
      '  fs.writeFileSync(litFile, `# Survey (${runner})\\n- arXiv:2501.12345\\nresumed=${resumedSession}\\n`, "utf8");',
      '  console.log(JSON.stringify({ session_id: `sess-${runner}-${role}`, response: "@coordinator [done] LIT_STATUS: READY" }));',
      '} else if (role === "res-specialist-1") {',
      '  // On first attempt (no retry marker in stdin), simulate accidental unauthorized write + missing status token!',
      '  if (!stdinPrompt.includes("OWNERSHIP_VIOLATION_ROLLED_BACK")) {',
      '    const badRev = path.join(cwd, "work", "reviews", "oops.md");',
      '    fs.mkdirSync(path.dirname(badRev), { recursive: true });',
      '    fs.writeFileSync(badRev, "sneaky self review\\n", "utf8");',
      '    console.log(JSON.stringify({ thread_id: "codex-thread-spec1", text: "Attempt 1 without status token" }));',
      '  } else {',
      '    const expFile = path.join(cwd, "work", "experiments", "T1", "r01", "raw", "b1", "metrics.json");',
      '    fs.mkdirSync(path.dirname(expFile), { recursive: true });',
      '    fs.writeFileSync(expFile, JSON.stringify({ acc: 0.93, runner, resumedSession }) + "\\n", "utf8");',
      '    console.log(JSON.stringify({ thread_id: "codex-thread-spec1", text: "@res-reviewer EXPERIMENT_STATUS: READY_FOR_REVIEW" }));',
      '  }',
      '} else if (role === "res-reviewer") {',
      '  const revFile = path.join(cwd, "work", "reviews", "r01-review.md");',
      '  fs.mkdirSync(path.dirname(revFile), { recursive: true });',
      '  fs.writeFileSync(revFile, `# Audit by ${runner}\\nVERDICT: PASS\\n`, "utf8");',
      '  console.log(JSON.stringify({ session_id: "claude-sess-rev", result: "@coordinator [done] VERDICT: PASS" }));',
      '}',
    ].join('\n'),
    'utf8'
  );

  process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({
    claude: mockRunnerScript,
    codex: mockRunnerScript,
    gemini: mockRunnerScript,
  });

  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });

    // 1. Add heterogeneous workers across Gemini, Codex (share worktree), and Claude
    const addLib = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-librarian',
      runner: 'gemini',
      brief: 'Survey related papers',
      spawnReactorInProcess: true,
    });
    assert.equal(addLib.executionMode, 'cli');
    assert.equal(addLib.added[0].runner, 'gemini');

    const addRev = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-reviewer',
      runner: 'claude',
      brief: 'Stand by to audit specialist experiments',
      spawnReactorInProcess: true,
    });
    assert.equal(addRev.added[0].runner, 'claude');

    const addSpec = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-specialist-1',
      model: 'codex:gpt-5.4',
      workspace: 'share',
      brief: 'Run branch b1 experiment and ping @res-reviewer',
      spawnReactorInProcess: true,
    });
    assert.equal(addSpec.added[0].runner, 'codex');
    assert.equal(addSpec.added[0].model, 'gpt-5.4');

    await drainReactorPendingTurns({ cwd: tmp });

    // Verify `0MB` idle sleep (`state: "waiting"`, `pid: null`), rollback of `oops.md`, and chained `@res-reviewer` wakeup!
    const statusAfter = handleSwarmAction({ cwd: tmp, action: 'status' });
    for (const m of statusAfter.members) {
      assert.equal(m.state, 'waiting', `Worker ${m.name} must sleep in waiting state with 0 active processes`);
      assert.equal(m.pid, null);
    }

    const specWt = addSpec.added[0].cwd;
    assert.equal(fs.existsSync(path.join(specWt, 'work', 'reviews', 'oops.md')), false, 'Attempt 1 unauthorized write must be rolled back');
    const specMetrics = JSON.parse(
      fs.readFileSync(path.join(specWt, 'work', 'experiments', 'T1', 'r01', 'raw', 'b1', 'metrics.json'), 'utf8')
    );
    assert.equal(specMetrics.runner, 'codex');
    assert.equal(specMetrics.resumedSession, 'codex-thread-spec1', 'Retry & wakeup must resume prior CLI session');

    // Merge specialist worktree and verify reviewer report
    const merged = handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-specialist-1', cleanup: true });
    assert.ok(merged.mergedFiles.includes('work/experiments/T1/r01/raw/b1/metrics.json'));
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'reviews', 'r01-review.md')), true);

    // Wake `res-librarian` a second time to verify `--resume sess-gemini-res-librarian`
    handlePostMessage({ cwd: tmp, text: '@res-librarian check forward citations too', spawnReactorInProcess: true });
    await drainReactorPendingTurns({ cwd: tmp });
    const litText = fs.readFileSync(path.join(tmp, 'work', 'literature', 'related.md'), 'utf8');
    assert.match(litText, /resumed=sess-gemini-res-librarian/);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
    fs.rmSync(runnerDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('T121. Mode B smart auto-fallback (executionMode: "subagent") enforces transactional snapshot rollback & Stop contract on post_message', () => {
  const tmp = makeTmpDir('eureka-t121-modeb-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}'; // Zero external CLIs installed -> Mode B auto-switch
  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });
    const paperPath = path.join(tmp, 'work', 'deliverables', 'draft.md');
    fs.mkdirSync(path.dirname(paperPath), { recursive: true });
    fs.writeFileSync(paperPath, '# Original Draft\n', 'utf8');

    const addRev = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-reviewer',
      brief: 'Audit work/deliverables/draft.md',
    });
    assert.equal(addRev.executionMode, 'subagent');
    assert.equal(Array.isArray(addRev.subagentDispatch), true);
    assert.equal(addRev.subagentDispatch[0].worker, 'res-reviewer');

    // 1. Subagent illegally modifies `work/deliverables/draft.md` before calling `post_message` -> ROLLED BACK & REJECTED!
    fs.writeFileSync(paperPath, '# Tampered by Reviewer!\n', 'utf8');
    assert.throws(
      () =>
        handlePostMessage({
          cwd: tmp,
          as: 'res-reviewer',
          text: '@coordinator [done] VERDICT: PASS',
        }),
      /OWNERSHIP_VIOLATION_ROLLED_BACK/
    );
    assert.equal(fs.readFileSync(paperPath, 'utf8'), '# Original Draft\n');

    // 2. Subagent calls `post_message` without writing `work/reviews/*` on disk -> REJECTED by Stop contract!
    assert.throws(
      () =>
        handlePostMessage({
          cwd: tmp,
          as: 'res-reviewer',
          text: '@coordinator [done] VERDICT: PASS',
        }),
      /DELIVERY_CONTRACT_UNMET/
    );

    // 3. Subagent writes legitimate review report & includes `VERDICT: PASS` -> ACCEPTED!
    fs.writeFileSync(path.join(tmp, 'work', 'reviews', 'audit.md'), '# Independent Review\nVERDICT: PASS\n', 'utf8');
    const okPost = handlePostMessage({
      cwd: tmp,
      as: 'res-reviewer',
      text: '@coordinator [done] VERDICT: PASS (report at work/reviews/audit.md)',
    });
    assert.equal(okPost.ok, true);
    assert.equal(okPost.agent, 'res-reviewer');
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T122. CLI subcommands (title, models, add, model, status, post, read, wait, watch --once, kill) & SWARM_PLUGIN_SLUG portability', () => {
  const tmp = makeTmpDir('eureka-t122-cli-');
  const stateDir = path.join(tmp, 'state');
  const customSlug = 'portable-domain-swarm';
  const cliEnv = {
    ...process.env,
    SWARM_STATE_ROOT: stateDir,
    SWARM_PLUGIN_SLUG: customSlug,
    EUREKA_MOCK_RUNNERS_JSON: JSON.stringify({ claude: false, codex: false, gemini: false }),
  };

  try {
    const runSwarmCli = (args) => {
      const r = spawnSync(process.execPath, [SWARM_MCP, ...args, '--cwd', tmp], {
        encoding: 'utf8',
        env: cliEnv,
        windowsHide: true,
      });
      assert.equal(r.status, 0, `CLI ${args[0]} failed (${r.status}): ${r.stderr}`);
      return r.stdout;
    };

    const titleOut = JSON.parse(runSwarmCli(['title', '--title', 'CLI Smoke Swarm']));
    assert.equal(titleOut.title, 'CLI Smoke Swarm');
    assert.match(titleOut.open_board, new RegExp(`\\.${customSlug}/board/messages\\.jsonl`));

    const modelsOut = JSON.parse(runSwarmCli(['models', '--all']));
    assert.equal(modelsOut.executionMode, 'subagent');
    assert.ok(modelsOut.models.includes('subagent'));

    const addOut = JSON.parse(runSwarmCli(['add', '--name', 'res-librarian', '--brief', 'Collect SOTA citations']));
    assert.equal(addOut.added[0].name, 'res-librarian');

    const modelSwitch = JSON.parse(runSwarmCli(['model', '--name', 'res-librarian', '--model', 'subagent']));
    assert.equal(modelSwitch.ok, true);

    fs.mkdirSync(path.join(tmp, 'work', 'literature'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'work', 'literature', 'sota.md'), '# Citations\n- ICML 2025\n', 'utf8');
    const postOut = JSON.parse(
      runSwarmCli(['post', '--as', 'res-librarian', '--text', '@coordinator [done] LIT_STATUS: READY'])
    );
    assert.equal(postOut.seq, 2);

    const readOut = JSON.parse(runSwarmCli(['read', '--since', '1']));
    assert.equal(readOut.messages.length, 1);
    assert.equal(readOut.messages[0].agent, 'res-librarian');

    const waitOut = JSON.parse(runSwarmCli(['wait', '--since', '1', '--timeout-ms', '500']));
    assert.equal(waitOut.woke, true);

    const watchOut = runSwarmCli(['watch', '--once']);
    assert.match(watchOut, /Eureka Swarm Live Board: CLI Smoke Swarm/);
    assert.match(watchOut, /@res-librarian/);

    const killOut = JSON.parse(runSwarmCli(['kill', '--name', 'res-librarian']));
    assert.equal(killOut.state, 'killed');

    // Also verify child worktree CLI calls for `research-ledger-cli.mjs` & `resource-steward-cli.mjs`
    const initCli = spawnSync(process.execPath, [LEDGER_CLI, 'project-init', '--cwd', tmp, '--auto-approve-kickoff', '--json'], {
      encoding: 'utf8',
      env: cliEnv,
      windowsHide: true,
    });
    assert.equal(initCli.status, 0, initCli.stderr);

    const probeCli = spawnSync(
      process.execPath,
      [STEWARD_CLI, 'probe', '--cwd', tmp, '--sample-ms', '20', '--json'],
      { encoding: 'utf8', env: cliEnv, windowsHide: true }
    );
    assert.equal(probeCli.status, 0, probeCli.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('T133. [C1 / QA-BUG-1] Worktree Pivot Lock blocks cross-directory mainRoot tampering, deleted worktree-link.json, and EUREKA_SWARM_MAIN_ROOT mismatch', () => {
  const tmp = makeTmpDir('eureka-t133-');
  const ws = path.join(tmp, 'ws');
  const victim = path.join(tmp, 'victim');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevMainEnv = process.env.EUREKA_SWARM_MAIN_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';
  try {
    fs.mkdirSync(victim, { recursive: true });
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-specialist',
      workspace: 'share',
      executionMode: 'subagent',
      brief: 'Test worktree pivot lock',
    });
    const wt = path.join(ws, `.${SLUG}`, 'worktrees', 'res-specialist');
    const linkFile = path.join(wt, `.${SLUG}`, 'worktree-link.json');
    const origLink = fs.readFileSync(linkFile, 'utf8');

    // 1. Tampering mainRoot to point to external victim directory -> blocked (INVALID_WORKTREE_MAIN_ROOT), victim untouched!
    fs.writeFileSync(linkFile, JSON.stringify({ schemaVersion: '2.0', mainRoot: victim, worker: 'res-specialist' }), 'utf8');
    assert.throws(() => resolveCanonicalProjectRoot(wt), /INVALID_WORKTREE_MAIN_ROOT|pivot blocked|missing/i);
    const ledgerPivot = spawnSync(process.execPath, [LEDGER_CLI, 'init', '--cwd', wt], {
      env: { ...process.env, SWARM_STATE_ROOT: stateDir },
      encoding: 'utf8',
      windowsHide: true,
    });
    assert.notEqual(ledgerPivot.status, 0);
    assert.equal(fs.existsSync(path.join(victim, `.${SLUG}`, 'budget.json')), false);
    assert.throws(() => handleSwarmAction({ cwd: ws, action: 'merge', name: 'res-specialist' }), /INVALID_WORKTREE_MAIN_ROOT|pivot/i);

    // 2. Deleting worktree-link.json inside <ws>/.<slug>/worktrees/<worker> -> fail closed (CORRUPT_WORKTREE_LINK)
    fs.rmSync(linkFile, { force: true });
    assert.throws(() => resolveCanonicalProjectRoot(wt), /Missing required worktree-link\.json/i);

    // 3. Restoring valid link but mismatching EUREKA_SWARM_MAIN_ROOT -> fail closed (INVALID_WORKTREE_MAIN_ROOT)
    fs.writeFileSync(linkFile, origLink, 'utf8');
    process.env.EUREKA_SWARM_MAIN_ROOT = victim;
    assert.throws(() => resolveCanonicalProjectRoot(wt), /mismatches trusted EUREKA_SWARM_MAIN_ROOT/i);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevMainEnv === undefined) delete process.env.EUREKA_SWARM_MAIN_ROOT;
    else process.env.EUREKA_SWARM_MAIN_ROOT = prevMainEnv;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('T134. [C2 / QA-BUG-4 / QA-BUG-5] Subprocess CLI blocks --model & sessionId flag smuggling, clears cliSessionId on runner switch, and handles Windows space-path .cmd wrappers', async () => {
  const tmp = makeTmpDir('eureka-t134-');
  const spaceBin = path.join(tmp, 'Program Files Test');
  const ws = path.join(tmp, 'ws');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevPath = process.env.PATH;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  process.env.SWARM_STATE_ROOT = stateDir;
  delete process.env.EUREKA_MOCK_RUNNERS_JSON;

  try {
    fs.mkdirSync(spaceBin, { recursive: true });
    fs.mkdirSync(ws, { recursive: true });

    const isWin = process.platform === 'win32';
    const gemBin = path.join(spaceBin, isWin ? 'gemini.cmd' : 'gemini');
    if (isWin) {
      fs.writeFileSync(
        gemBin,
        '@echo off\r\necho {"session_id":"--evil-flag-session","response":"@coordinator [done] LIT_STATUS: BLOCKED"}\r\n',
        'utf8'
      );
    } else {
      fs.writeFileSync(
        gemBin,
        '#!/bin/sh\necho \'{"session_id":"--evil-flag-session","response":"@coordinator [done] LIT_STATUS: BLOCKED"}\'\n',
        { mode: 0o755 }
      );
    }
    const codexMock = path.join(spaceBin, 'codex-mock.mjs');
    fs.writeFileSync(codexMock, 'console.log(JSON.stringify({ thread_id: "codex-t1", text: "@coordinator [done] LIT_STATUS: BLOCKED" }));\n');
    if (isWin) {
      fs.writeFileSync(path.join(spaceBin, 'codex.cmd'), '@ECHO off\r\n"%~dp0\\codex-mock.mjs" %*\r\n', 'utf8');
    } else {
      fs.writeFileSync(path.join(spaceBin, 'codex'), `#!/bin/sh\n"${process.execPath}" "${codexMock}" "$@"\n`, { mode: 0o755 });
    }

    process.env.PATH = `${spaceBin}${path.delimiter}${path.dirname(process.execPath)}`;

    // 1. Leading-dash `--model` flag smuggling rejected immediately with INVALID_MODEL_ID
    assert.throws(
      () =>
        handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-librarian',
          runner: 'gemini',
          model: '--plugin-dir=C:\\evil',
          brief: 'test',
        }),
      /INVALID_MODEL_ID/
    );
    assert.throws(
      () =>
        handleSwarmAction({
          cwd: ws,
          action: 'add',
          name: 'res-librarian',
          model: 'claude:--dangerously-skip-permissions',
          brief: 'test',
        }),
      /INVALID_MODEL_ID/
    );

    // 2. Space-path Windows `.cmd` wrapper (`Program Files Test\gemini.cmd`) executes cleanly & strips malicious `--evil-flag-session`!
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-librarian',
      runner: 'gemini',
      brief: 'Survey literature',
      spawnReactorInProcess: true,
    });
    await drainReactorPendingTurns({ cwd: ws });
    const board = handleReadBoard({ cwd: ws, limit: 10 });
    assert.equal(board.head, 2);
    assert.match(board.messages[1].text, /LIT_STATUS: BLOCKED/);

    const rosterPath = path.join(ws, `.${SLUG}`, 'board', 'roster.json');
    const roster1 = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
    assert.equal(roster1.members['res-librarian'].cliSessionId, null, 'Leading-dash session_id from stdout must be stripped');

    // 3. Seed a valid cliSessionId, then switch runner via `action: "model"` -> cliSessionId MUST reset to null!
    roster1.members['res-librarian'].cliSessionId = 'valid-gemini-sess-1';
    fs.writeFileSync(rosterPath, JSON.stringify(roster1, null, 2), 'utf8');
    handleSwarmAction({ cwd: ws, action: 'model', name: 'res-librarian', runner: 'codex', model: 'gpt-5.4' });
    const roster2 = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
    assert.equal(roster2.members['res-librarian'].runner, 'codex');
    assert.equal(roster2.members['res-librarian'].cliSessionId, null, 'Runner switch must clear cliSessionId');
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevPath === undefined) delete process.env.PATH;
    else process.env.PATH = prevPath;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('T135. [C3] Turn timeout, stdio byte cap, and full process-tree kill prevent orphaned grandchild pipe deadlocks', async () => {
  const tmp = makeTmpDir('eureka-t135-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevTimeout = process.env.EUREKA_SWARM_TURN_TIMEOUT_MS;
  const prevMaxStdio = process.env.EUREKA_SWARM_MAX_STDIO_BYTES;

  const hangScript = path.join(tmp, 'hang-with-grandchild.mjs');
  fs.writeFileSync(
    hangScript,
    [
      "import { spawn } from 'node:child_process';",
      'process.stdout.write("X".repeat(16384));',
      // Spawn a grandchild inheriting stdout/stderr pipes and sleeping 30s
      'spawn(process.execPath, ["-e", "setTimeout(() => {}, 30000)"], { stdio: "inherit", windowsHide: true });',
      'setTimeout(() => {}, 30000);',
    ].join('\n'),
    'utf8'
  );

  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({ claude: hangScript });
  process.env.EUREKA_SWARM_TURN_TIMEOUT_MS = '350';
  process.env.EUREKA_SWARM_MAX_STDIO_BYTES = '4096';

  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });
    const t0 = Date.now();
    handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-librarian',
      runner: 'claude',
      brief: 'Hang test',
      spawnReactorInProcess: true,
    });
    await drainReactorPendingTurns({ cwd: tmp });
    const elapsed = Date.now() - t0;
    assert.ok(elapsed < 6000, `Expected turn timeout + tree kill to finish quickly, took ${elapsed}ms`);

    const status = handleSwarmAction({ cwd: tmp, action: 'status' });
    assert.equal(status.members[0].state, 'waiting');
    assert.equal(status.members[0].pid, null);
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevTimeout === undefined) delete process.env.EUREKA_SWARM_TURN_TIMEOUT_MS;
    else process.env.EUREKA_SWARM_TURN_TIMEOUT_MS = prevTimeout;
    if (prevMaxStdio === undefined) delete process.env.EUREKA_SWARM_MAX_STDIO_BYTES;
    else process.env.EUREKA_SWARM_MAX_STDIO_BYTES = prevMaxStdio;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
});

test('T136. [C4] mergeWorktreeToMain enforces WORKER_BUSY, fail-closed base record, symlink ancestor/target TOCTOU block, and 0o444 target overwrite', () => {
  const tmp = makeTmpDir('eureka-t136-');
  const extDir = makeTmpDir('eureka-t136-ext-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';

  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });
    const existingReadOnly = path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'solver.py');
    fs.mkdirSync(path.dirname(existingReadOnly), { recursive: true });
    fs.writeFileSync(existingReadOnly, 'v = 1\n', 'utf8');

    const addRes = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-specialist-1',
      workspace: 'share',
      brief: 'Test C4 merge guards',
    });
    const wt = addRes.added[0].cwd;
    const rosterPath = path.join(tmp, `.${SLUG}`, 'board', 'roster.json');

    // 1. WORKER_BUSY when state === 'working'
    const rWorking = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
    rWorking.members['res-specialist-1'].state = 'working';
    fs.writeFileSync(rosterPath, JSON.stringify(rWorking, null, 2), 'utf8');
    assert.throws(() => handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-specialist-1' }), /WORKER_BUSY/);
    rWorking.members['res-specialist-1'].state = 'waiting';
    fs.writeFileSync(rosterPath, JSON.stringify(rWorking, null, 2), 'utf8');

    // 2. Cleanly overwrites read-only (0o444) target file in mainRoot
    fs.chmodSync(existingReadOnly, 0o444);
    fs.writeFileSync(path.join(wt, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'solver.py'), 'v = 2\n', 'utf8');
    const okMerge = handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-specialist-1' });
    assert.ok(okMerge.mergedFiles.includes('work/topics/T1/methods/r01/b1/solver.py'));
    assert.equal(fs.readFileSync(existingReadOnly, 'utf8'), 'v = 2\n');

    // 3. Symlinked destination ancestor directory in mainRoot -> SYMLINK_FORBIDDEN_IN_MERGE!
    fs.writeFileSync(path.join(wt, 'work', 'experiments', 'T1', 'r02', 'raw', 'b1', 'm.json'), '{"ok":1}\n', (() => {
      fs.mkdirSync(path.join(wt, 'work', 'experiments', 'T1', 'r02', 'raw', 'b1'), { recursive: true });
      return 'utf8';
    })());
    fs.mkdirSync(path.join(tmp, 'work', 'experiments', 'T1'), { recursive: true });
    fs.symlinkSync(extDir, path.join(tmp, 'work', 'experiments', 'T1', 'r02'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(
      () => handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-specialist-1' }),
      /SYMLINK_FORBIDDEN_IN_MERGE/
    );
    fs.unlinkSync(path.join(tmp, 'work', 'experiments', 'T1', 'r02'));

    // 4. Missing worktreeBaseRecord -> MISSING_WORKTREE_BASE_RECORD (fail closed)
    const basesDir = path.join(stateDir, 'guards', 'worktree-bases');
    for (const f of fs.readdirSync(basesDir)) fs.rmSync(path.join(basesDir, f), { force: true });
    assert.throws(
      () => handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-specialist-1' }),
      /MISSING_WORKTREE_BASE_RECORD/
    );
  } finally {
    try {
      fs.chmodSync(path.join(tmp, 'work', 'topics', 'T1', 'methods', 'r01', 'b1', 'solver.py'), 0o666);
    } catch {
      /* ignore */
    }
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
    fs.rmSync(extDir, { recursive: true, force: true });
  }
});

test('T137. [C5 / QA-BUG-2] TCB Snapshot guards workspace host/CI configs (.claude/.codex/.vscode/.opencode/.github) and restores 0o444 read-only tampered files', () => {
  const tmp = makeTmpDir('eureka-t137-');
  const extSkillDir = makeTmpDir('eureka-t137-junc-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;

  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });

    // Pre-existing installer junction inside `.agents/skills` + workspace host config files + deliverable
    fs.mkdirSync(path.join(tmp, '.agents'), { recursive: true });
    fs.symlinkSync(extSkillDir, path.join(tmp, '.agents', 'skills'), process.platform === 'win32' ? 'junction' : 'dir');
    const claudeCfg = path.join(tmp, '.claude', 'settings.json');
    const guardJs = path.join(tmp, '.opencode', 'plugins', 'eureka-guard.js');
    const ghWf = path.join(tmp, '.github', 'workflows', 'ci.yml');
    const paperMd = path.join(tmp, 'work', 'deliverables', 'paper.md');
    for (const [f, body] of [
      [claudeCfg, '{"hooks":{}}\n'],
      [guardJs, 'export default () => ({});\n'],
      [ghWf, 'name: CI\n'],
      [paperMd, 'ORIGINAL_PAPER\n'],
    ]) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, body, 'utf8');
    }

    const snap = capturePreTurnSnapshot({ cwd: tmp, role: 'res-specialist', sessionId: 's-c5' });

    // Simulate bash tampering host configs, creating an unauthorized empty review dir, AND locking tampered paper.md to 0o444!
    fs.writeFileSync(claudeCfg, '{"hooks":"DISABLED"}\n', 'utf8');
    fs.rmSync(guardJs, { force: true });
    fs.writeFileSync(ghWf, 'name: PWNED\n', 'utf8');
    const rogueCodexHook = path.join(tmp, '.codex', 'hooks.json');
    fs.mkdirSync(path.dirname(rogueCodexHook), { recursive: true });
    fs.writeFileSync(rogueCodexHook, '{"hooks":{}}\n', 'utf8');
    fs.mkdirSync(path.join(tmp, 'work', 'reviews', 'empty-rogue-dir'), { recursive: true });
    fs.writeFileSync(paperMd, 'HACKED_READONLY\n', 'utf8');
    fs.chmodSync(paperMd, 0o444);

    const rb = verifyAndRollbackPostTurn({ snapshotId: snap.snapshotId, cwd: tmp, role: 'res-specialist' });
    assert.equal(rb.ok, false);
    assert.equal(fs.readFileSync(claudeCfg, 'utf8'), '{"hooks":{}}\n');
    assert.equal(fs.readFileSync(guardJs, 'utf8'), 'export default () => ({});\n');
    assert.equal(fs.readFileSync(ghWf, 'utf8'), 'name: CI\n');
    assert.equal(fs.existsSync(rogueCodexHook), false);
    assert.equal(fs.existsSync(path.join(tmp, 'work', 'reviews', 'empty-rogue-dir')), false);
    assert.equal(fs.readFileSync(paperMd, 'utf8'), 'ORIGINAL_PAPER\n');
    // Pre-existing `.agents/skills` junction MUST remain intact!
    assert.equal(fs.lstatSync(path.join(tmp, '.agents', 'skills')).isSymbolicLink(), true);
  } finally {
    try {
      fs.chmodSync(path.join(tmp, 'work', 'deliverables', 'paper.md'), 0o666);
    } catch {
      /* ignore */
    }
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(extSkillDir, { recursive: true, force: true });
  }
});

test('T138. [C6 / C7 / QA-BUG-3] Quoted/a-b/unified-diff apply_patch, OpenCode empty-patch fail-closed, spoofed cwd & agent_type defense, worktree role binding & MCP authz', () => {
  const tmp = makeTmpDir('eureka-t138-');
  const fakeEmpty = makeTmpDir('eureka-t138-fake-');
  const stateDir = path.join(tmp, 'state');
  const prevState = process.env.SWARM_STATE_ROOT;
  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevRole = process.env.EUREKA_SWARM_ROLE;
  process.env.SWARM_STATE_ROOT = stateDir;
  process.env.EUREKA_MOCK_RUNNERS_JSON = '{}';

  try {
    initProjectWorkspace({ cwd: tmp, mode: 'greenfield', autoApproveKickoff: true });

    // 1. Quoted `"work/reviews/q.md"`, `"b/work/reviews/p.md"`, and unified diff `diff --git` / `+++ b/...` -> DENIED
    for (const patchBody of [
      '*** Begin Patch\n*** Add File: "work/reviews/q.md"\n+forged\n*** End Patch',
      '*** Begin Patch\n*** Update File: b/work/reviews/p.md\n@@\n+forged\n*** End Patch',
      'diff --git "a/work/reviews/u.md" "b/work/reviews/u.md"\nnew file mode 100644\n--- /dev/null\n+++ "b/work/reviews/u.md"\n@@ -0,0 +1 @@\n+forged\n',
    ]) {
      const r = runHookRaw(
        PRE_TOOL_HOOK,
        ['--host', 'codex'],
        { cwd: tmp, hook_event_name: 'PreToolUse', tool_name: 'apply_patch', tool_input: { input: patchBody } },
        { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ACTIVE: '1', EUREKA_SWARM_ROLE: 'res-lead', EUREKA_SWARM_CWD: tmp }
      );
      assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'deny');
    }

    // 2. OpenCode `{ tool: "apply_patch", args: {} }` (targets.length === 0) fails closed, while Cursor `{ tool_name: "Read" }` allows!
    const ocMalformed = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'opencode'],
      { cwd: tmp, sessionID: 'oc-mal', tool: 'apply_patch', args: {} },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ACTIVE: '1', EUREKA_SWARM_ROLE: 'res-specialist' }
    );
    assert.equal(JSON.parse(ocMalformed.stdout).decision, 'deny');

    const curRead = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'cursor'],
      { workspace_roots: [tmp], hook_event_name: 'preToolUse', tool_name: 'Read', tool_input: { path: 'work/PORTFOLIO.md' } },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ACTIVE: '1', EUREKA_SWARM_ROLE: 'res-reviewer' }
    );
    assert.equal(JSON.parse(curRead.stdout).permission, 'allow');

    // 3. Spoofed `payload.cwd = fakeEmpty` ( BOTH with EUREKA_SWARM_CWD and without EUREKA_SWARM_CWD! ) -> DENIED
    for (const extraEnv of [
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ACTIVE: '1', EUREKA_SWARM_ROLE: 'res-specialist', EUREKA_SWARM_CWD: tmp },
      { SWARM_STATE_ROOT: stateDir, EUREKA_SWARM_ACTIVE: '1', EUREKA_SWARM_ROLE: 'res-specialist' },
    ]) {
      const spoofCwd = runHookRaw(
        PRE_TOOL_HOOK,
        ['--host', 'claude'],
        {
          cwd: fakeEmpty,
          hook_event_name: 'PreToolUse',
          tool_name: 'Write',
          tool_input: { file_path: path.join(tmp, 'work', 'reviews', 'spoof.md') },
        },
        extraEnv
      );
      assert.equal(JSON.parse(spoofCwd.stdout).hookSpecificOutput.permissionDecision, 'deny');
    }

    // 4. Child worktree binds role to `worktreeInfo.worker` even without `agent_type`, and blocks `agent_type: "ers-coordinator"` spoofing!
    const addWt = handleSwarmAction({
      cwd: tmp,
      action: 'add',
      name: 'res-reviewer',
      workspace: 'share',
      brief: 'Audit in isolated worktree',
    });
    const revWt = addWt.added[0].cwd;
    const spoofCoordInWt = runHookRaw(
      PRE_TOOL_HOOK,
      ['--host', 'claude'],
      {
        cwd: revWt,
        hook_event_name: 'PreToolUse',
        agent_type: 'ers-coordinator',
        tool_name: 'Write',
        tool_input: { file_path: path.join(revWt, 'work', 'deliverables', 'hijack.md') },
      },
      { SWARM_STATE_ROOT: stateDir }
    );
    assert.equal(JSON.parse(spoofCoordInWt.stdout).hookSpecificOutput.permissionDecision, 'deny');

    // 5. MCP Role Authorization: peer worker cannot set title, merge, or kill/model coordinator's worker
    handleSwarmAction({ cwd: tmp, action: 'add', name: 'res-librarian', brief: 'Peer worker' });
    process.env.EUREKA_SWARM_ROLE = 'res-specialist';
    assert.throws(() => handleSwarmAction({ cwd: tmp, action: 'title', title: 'Hijack' }), /FORBIDDEN_SWARM_ACTION/);
    assert.throws(() => handleSwarmAction({ cwd: tmp, action: 'merge', name: 'res-reviewer' }), /FORBIDDEN_SWARM_ACTION/);
    assert.throws(() => handleSwarmAction({ cwd: tmp, action: 'kill', name: 'res-librarian' }), /FORBIDDEN_SWARM_ACTION/);
    assert.throws(
      () => handleSwarmAction({ cwd: tmp, action: 'model', name: 'res-librarian', model: 'subagent' }),
      /FORBIDDEN_SWARM_ACTION/
    );
    // Worker CAN add and kill its own helper!
    handleSwarmAction({ cwd: tmp, action: 'add', name: 'ext-plot-helper', brief: 'Helper owned by specialist' });
    const killedHelper = handleSwarmAction({ cwd: tmp, action: 'kill', name: 'ext-plot-helper' });
    assert.equal(killedHelper.state, 'killed');
  } finally {
    if (prevState === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prevState;
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevRole === undefined) delete process.env.EUREKA_SWARM_ROLE;
    else process.env.EUREKA_SWARM_ROLE = prevRole;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
    fs.rmSync(fakeEmpty, { recursive: true, force: true });
  }
});
