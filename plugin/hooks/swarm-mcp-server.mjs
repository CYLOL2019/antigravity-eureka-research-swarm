#!/usr/bin/env node
/**
 * Portable Multi-Agent `/swarm` Board Stdio MCP Server, CLI & Heterogeneous Worker Reactor (v2.0).
 *
 * Zero external npm dependencies (Node.js >= 20 built-ins only).
 * Capabilities:
 *   1. Dual-Framing Stdio MCP Server (`--mcp` | `mcp` | non-TTY default):
 *      Auto-detects and replies in either `Content-Length` (LSP-style) or NDJSON framing,
 *      exposing 100% compatible `swarm`, `post_message`, `read_board`, and `swarm_wait` tools.
 *   2. Equivalent CLI (`title | status | models | add | model | kill | merge | dispatch | talk | handover | post | read | wait | watch`).
 *   3. Smart Dual-Mode Auto-Switch & Cross-CLI Heterogeneous Mixing:
 *      - Mode A (`executionMode: "cli"`): On-demand `0MB`-idle CLI worker reactor supporting
 *        `claude`, `codex`, `gemini`, and `EUREKA_MOCK_RUNNERS_JSON`, session resume, stdin/task-file
 *        injection-safe prompt delivery, and pre/post-turn TCB snapshot rollback + Stop contract gates.
 *      - Mode B (`executionMode: "subagent"`): Seamless fallback for GUI-only IDEs with transactional
 *        `verifyAndRollbackPostTurn` + `evaluateStopContract` enforcement on `post_message` and `merge`.
 *   4. Real `git worktree` Isolation (`workspace: "share" | "branch"`):
 *      Lazy `git init` baseline in non-Git folders, plain JSON `worktree-link.json` (zero symlinks),
 *      and per-file `checkSwarmOwnership` filtering before merging back into main workspace.
 *   5. v2.3 Dual-Loop Dialogue Reactor: outer loop `@user-liaison <-> @res-controller` (`dispatch` / `talk` /
 *      `handover` + `swarm_wait({ milestone_only })`), inner loop `@res-controller <-> specialists` with
 *      `[CONVERGENCE_NUDGE]` / `[CONVERGENCE_REQUIRED]` anti-chatter breaker, `board/meta.json` cluster lease,
 *      fixed Codex `exec resume` / Claude `--add-dir` multi-turn invocations, and `[WORKER_TURN_ERROR]` surfacing.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  areAllRosterMembersTerminated,
  atomicWriteJson,
  baseShardRole,
  checkSwarmOwnership,
  isDirectExecution,
  isPidAlive,
  isPlainObject,
  parseSafeFlags,
  pluginRoot,
  pluginSlug,
  readProjectConfig,
  readWorktreeLink,
  resolveCanonicalProjectRoot,
  sleepSyncMs,
  stateRoot,
} from './lib-swarm-scope.mjs';
import {
  DECISION_BRIEF_REL_PATH,
  findActiveWorkingCliWorker,
  isKickoffApprovalPending,
  isUserDecisionPending,
  registerActiveCliWorkerLease,
  resolveAuthenticatedCliWorkerLease,
  unregisterActiveCliWorkerLease,
} from './lib-decision-gate.mjs';
import {
  RETRO_REPORT_REL_PATH,
  buildWorkerWisdomInjection,
  isRetroApprovalPending,
  resolveEffectiveRetroMode,
} from './lib-retro-curator.mjs';
import { promoteRecentWorkspaceStickySession } from './lib-sticky-session.mjs';
import {
  capturePreTurnSnapshot,
  clearReadOnlyAttributes,
  commitAcceptedWorkspaceState,
  deletePreTurnSnapshot,
  guardsDir,
  readAcceptedWorkspaceState,
  scanGuardedWorkspaceTree,
  verifyAndRollbackPostTurn,
  verifyKernelControlPlanePostTurn,
} from './lib-worktree-guard.mjs';
import { evaluateStopContract } from './stop-gate.mjs';
import {
  auditSwarmPostTurnInvariants,
  consumeUnreadDiagnosticsForLiaison,
  extractInlineSwarmBugReports,
  recordGateFriction,
  recordSwarmDiagnosticIncident,
  recordSwarmWaitOutcome,
  recordUnexpectedCliException,
  runDiagnosticsCliAction,
} from './lib-swarm-diagnostics.mjs';

const SUPPORTED_CLI_RUNNERS = ['claude', 'codex', 'gemini'];
const RESERVED_WORKER_NAMES = new Set(['all', 'coordinator', 'narrator', 'monitor', 'user-liaison']);
const WORKER_NAME_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/;
const MODEL_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/@-]{0,127}$/;
const SESSION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;
const DEFAULT_TURN_TIMEOUT_MS = 600_000;
const DEFAULT_MAX_STDIO_BYTES = 8 * 1024 * 1024;
const activeChildProcesses = new Map();

// v2.3 Dual-Loop Dialogue Reactor identities & anti-chatter thresholds
export const CLUSTER_CONTROLLER_NAME = 'res-controller';
export const USER_LIAISON_NAME = 'user-liaison';
const DEFAULT_MAX_REACTOR_WAVES = 64;
const CONVERGENCE_NUDGE_STREAK = 5;
const CONVERGENCE_BREAKER_STREAK = 8;
const CONVERGENCE_NUDGE_TEXT =
  '[CONVERGENCE_NUDGE] Inner-loop discussion has reached 5 consecutive pure-dialogue waves without new empirical artifacts. Converge now: run a 10-minute crucial probe, require final [done] artifact delivery, or escalate the decision to @user-liaison.';
const CONVERGENCE_REQUIRED_TEXT =
  '@user-liaison [CONVERGENCE_REQUIRED] Inner-loop discussion exceeded 8 pure-dialogue waves without new empirical progress; pausing for liaison/user guidance.';
const SWARM_CLUSTER_ACTIVE_DIRECTIVE =
  'SWARM_CLUSTER_ACTIVE_DO_NOT_DO_WORK_YOURSELF: Background Swarm cluster is actively executing. Do NOT edit work/** or run experiments yourself; call swarm_wait again or give a 1-line progress update.';
const TERMINAL_STATUS_RE = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_STATUS\s*:|\b(?:REPRO_)?VERDICT\s*:|\bEVOLVE_DECISION\s*:/;
const SUBAGENT_TERMINAL_OR_MILESTONE_POST_RE =
  /\b(?:KICKOFF_READY|AWAITING_USER|AWAITING_USER_DECISION|USER_DECISION_REQUIRED|RETRO_APPROVAL_REQUIRED|MILESTONE_READY|COMPLETED|ESCALATED|READY_FOR_REVIEW|READY_FOR_AUDIT|VERDICT|REPRO_VERDICT|EVOLVE_DECISION|CURATOR_STATUS)\b/i;

export function killProcessTree(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 1) return;
  if (process.platform === 'win32') {
    try {
      spawnSync('taskkill', ['/F', '/T', '/PID', String(n)], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 5000,
      });
    } catch {
      /* fallback below */
    }
    try {
      process.kill(n, 'SIGKILL');
    } catch {
      /* ignore */
    }
  } else {
    try {
      process.kill(-n, 'SIGKILL');
    } catch {
      /* fallback to direct PID */
    }
    try {
      process.kill(n, 'SIGKILL');
    } catch {
      /* ignore */
    }
  }
}

const DEFAULT_MODEL_SUGGESTIONS = {
  claude: ['claude:claude-sonnet-4-6', 'claude:claude-opus-4-6'],
  codex: ['codex:gpt-5.4', 'codex:o3'],
  gemini: ['gemini:gemini-2.5-pro', 'gemini:gemini-2.5-flash'],
  subagent: ['subagent'],
};

function makeError(code, message) {
  const err = new Error(`${code}: ${message}`);
  err.code = code;
  return err;
}

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let cachedPluginManifestRoot = null;
let cachedPluginManifestVersion = null;
function readPluginManifestVersion() {
  const root = pluginRoot();
  if (cachedPluginManifestVersion && cachedPluginManifestRoot === root) return cachedPluginManifestVersion;
  try {
    const manifestPath = path.join(root, 'plugin.json');
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (isPlainObject(parsed) && typeof parsed.version === 'string' && parsed.version.trim()) {
      cachedPluginManifestRoot = root;
      cachedPluginManifestVersion = parsed.version.trim();
      return cachedPluginManifestVersion;
    }
  } catch {
    /* fallback below */
  }
  cachedPluginManifestRoot = root;
  cachedPluginManifestVersion = '2.2.0';
  return cachedPluginManifestVersion;
}

function boardDirPath(mainRoot, slug = pluginSlug()) {
  return path.join(mainRoot, `.${slug}`, 'board');
}

function worktreesDirPath(mainRoot, slug = pluginSlug()) {
  return path.join(mainRoot, `.${slug}`, 'worktrees');
}

function worktreeBaseRecordPath(swarmId, workerName) {
  const dir = path.join(guardsDir(), 'worktree-bases');
  fs.mkdirSync(dir, { recursive: true });
  const safeKey = `${swarmId}-${workerName}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(dir, `${safeKey}.json`);
}

/**
 * Cross-platform `mkdir` atomic mutex lock with dead-PID stale lock recovery.
 */
export function withBoardLock(boardDir, fn, timeoutMs = 8000) {
  fs.mkdirSync(boardDir, { recursive: true });
  const lockDir = path.join(boardDir, '.lock');
  const ownerFile = path.join(lockDir, 'owner.json');
  const deadline = Date.now() + timeoutMs;
  let delay = 6;
  let brokeStaleLockDetail = '';

  while (true) {
    try {
      fs.mkdirSync(lockDir);
      try {
        fs.writeFileSync(ownerFile, JSON.stringify({ pid: process.pid, ts: Date.now() }), 'utf8');
      } catch {
        /* ignore */
      }
      break;
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      try {
        if (fs.existsSync(ownerFile)) {
          const owner = JSON.parse(fs.readFileSync(ownerFile, 'utf8'));
          const age = Date.now() - Number(owner?.ts || 0);
          const ownerDead = Boolean(owner?.pid && !isPidAlive(owner.pid));
          if (ownerDead || age > 60_000) {
            brokeStaleLockDetail = `ownerPid=${owner?.pid ?? 'unknown'} ownerDead=${ownerDead} ageMs=${age}`;
            fs.rmSync(lockDir, { recursive: true, force: true });
            continue;
          }
        } else {
          const st = fs.statSync(lockDir);
          const age = Date.now() - st.mtimeMs;
          if (age > 60_000) {
            brokeStaleLockDetail = `ownerFile=missing ageMs=${Math.round(age)}`;
            fs.rmSync(lockDir, { recursive: true, force: true });
            continue;
          }
        }
      } catch {
        /* retry */
      }
      if (Date.now() >= deadline) {
        throw makeError('BOARD_LOCK_TIMEOUT', `Timed out acquiring swarm board lock at "${lockDir}".`);
      }
      sleepSyncMs(delay);
      delay = Math.min(60, Math.ceil(delay * 1.6));
    }
  }

  if (brokeStaleLockDetail) {
    const inferredMainRoot = path.dirname(path.dirname(path.resolve(boardDir)));
    recordSwarmDiagnosticIncident(inferredMainRoot, {
      dimension: 'D5',
      severity: 'P2',
      code: 'STALE_BOARD_LOCK_BROKEN',
      role: 'system',
      module: 'plugin/hooks/swarm-mcp-server.mjs:withBoardLock',
      humanSummary: '检测到看板互斥锁 (.lock) 持有进程已消亡或超过 60s 残留，已自动强拆恢复并发可用性。',
      detail: brokeStaleLockDetail,
      autoProtectionTaken: '已自动清理残留看板互斥锁并继续执行当前看板事务',
    });
  }

  try {
    return fn();
  } finally {
    try {
      fs.rmSync(lockDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}

function readBoardMeta(boardDir) {
  const p = path.join(boardDir, 'meta.json');
  if (fs.existsSync(p)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (isPlainObject(parsed)) return parsed;
    } catch {
      /* re-init below */
    }
  }
  const now = new Date().toISOString();
  return {
    schemaVersion: '2.0',
    swarmId: `swarm-${crypto.randomBytes(4).toString('hex')}`,
    title: '',
    headSeq: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function mintMemberInstanceId(workerName) {
  return `inst-${String(workerName || 'worker')}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
}

function mintMemberTurnId(workerName, seq = 0) {
  return `turn-${String(workerName || 'worker')}-s${Number(seq || 0)}-${crypto.randomBytes(4).toString('hex')}`;
}

function readBoardRoster(boardDir) {
  const p = path.join(boardDir, 'roster.json');
  if (fs.existsSync(p)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (isPlainObject(parsed) && isPlainObject(parsed.members)) {
        const cleanMembers = Object.create(null);
        for (const [k, v] of Object.entries(parsed.members)) {
          if (!FORBIDDEN_OBJECT_KEYS.has(k) && isPlainObject(v)) cleanMembers[k] = v;
        }
        const revokedInstanceIds = Array.isArray(parsed.revokedInstanceIds)
          ? parsed.revokedInstanceIds.filter((x) => typeof x === 'string' && x.trim())
          : [];
        return {
          schemaVersion: typeof parsed.schemaVersion === 'string' ? parsed.schemaVersion : '2.0',
          members: cleanMembers,
          revokedInstanceIds,
        };
      }
    } catch {
      /* re-init below */
    }
  }
  return { schemaVersion: '2.4.2', members: Object.create(null), revokedInstanceIds: [] };
}

function writeBoardRoster(boardDir, roster) {
  const revoked = Array.isArray(roster.revokedInstanceIds) ? [...new Set(roster.revokedInstanceIds)].slice(-200) : [];
  atomicWriteJson(path.join(boardDir, 'roster.json'), {
    schemaVersion: '2.4.2',
    members: roster.members,
    ...(revoked.length > 0 ? { revokedInstanceIds: revoked } : {}),
    updatedAt: new Date().toISOString(),
  });
}

function releaseStaleTerminatedClusterLeaseUnlocked(boardDir, meta, roster, reason = 'all_members_killed') {
  if (!isPlainObject(meta) || meta.clusterLeaseActive !== true || meta.manualLeaseOverride === true) {
    return false;
  }
  if (!areAllRosterMembersTerminated(roster)) return false;
  const nowIso = new Date().toISOString();
  meta.clusterLeaseActive = false;
  meta.leaseReleasedReason = reason;
  meta.leaseUpdatedAt = nowIso;
  meta.updatedAt = nowIso;
  clearReactorPauseUnlocked(meta);
  if (fs.existsSync(path.join(boardDir, 'meta.json'))) {
    atomicWriteJson(path.join(boardDir, 'meta.json'), meta);
  }
  return true;
}

/**
 * Seamlessly migrates legacy pre-v2.4.2 boards (`schemaVersion < "2.4.2"`):
 *   1. Seeds `accepted-trees` from current `mainRoot` disk state so pre-upgrade research deliverables are protected.
 *   2. Assigns `instanceId` to every member and revokes credentials on already-`killed` entries.
 *   3. Purges any legacy sleep-captured / unbound Mode B `activeSnapshotId` so stale pre-upgrade snapshots
 *      can NEVER execute a global rollback on resume.
 *   4. Auto-releases stale `clusterLeaseActive === true` when 100% of roster members are already `killed`.
 */
function migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug }) {
  const releasedStaleLease = releaseStaleTerminatedClusterLeaseUnlocked(
    boardDir,
    meta,
    roster,
    'legacy_all_members_killed'
  );
  if (!roster || roster.schemaVersion === '2.4.2') return releasedStaleLease;
  if (!readAcceptedWorkspaceState(mainRoot)) {
    try {
      commitAcceptedWorkspaceState(mainRoot, { slug });
    } catch {
      /* non-fatal baseline seed */
    }
  }
  if (!Array.isArray(roster.revokedInstanceIds)) roster.revokedInstanceIds = [];
  const headSeq = Number(meta?.headSeq || 0);
  const nowIso = new Date().toISOString();

  for (const [mName, m] of Object.entries(roster.members)) {
    if (!isPlainObject(m)) continue;
    if (!m.instanceId) {
      m.instanceId = mintMemberInstanceId(mName);
    }
    if (m.state === 'killed') {
      discardMemberActiveSnapshot(m);
      m.credentialRevokedAt = m.credentialRevokedAt || m.updatedAt || nowIso;
      if (!roster.revokedInstanceIds.includes(m.instanceId)) {
        roster.revokedInstanceIds.push(m.instanceId);
      }
      continue;
    }
    if (
      m.executionMode === 'subagent' &&
      m.activeSnapshotId &&
      (m.snapshotActiveTurn !== true || !m.activeTurnId || headSeq > Number(m.turnStartSeq || 0))
    ) {
      discardMemberActiveSnapshot(m);
    }
  }
  roster.schemaVersion = '2.4.2';
  if (fs.existsSync(path.join(boardDir, 'roster.json'))) {
    writeBoardRoster(boardDir, roster);
  }
  return true;
}

function readAllMessages(boardDir) {
  const p = path.join(boardDir, 'messages.jsonl');
  if (!fs.existsSync(p)) return [];
  const raw = fs.readFileSync(p, 'utf8').trim();
  if (!raw) return [];
  const out = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (isPlainObject(obj)) out.push(obj);
    } catch {
      /* skip malformed line */
    }
  }
  return out;
}

export function extractMentions(text) {
  if (typeof text !== 'string' || !text) return [];
  const found = new Set();
  const re = /(?:^|[^a-zA-Z0-9._-])@([a-z0-9][a-z0-9_-]{0,23})\b/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    found.add(m[1].toLowerCase());
  }
  return [...found];
}

function appendBoardMessageUnlocked(boardDir, meta, { agent, text, kind = 'post' }) {
  const cleanText = String(text ?? '');
  const nextSeq = Math.max(Number(meta.headSeq || 0), readAllMessages(boardDir).length) + 1;
  const mentions = extractMentions(cleanText);
  const done = /(?:^|\s)\[done\]/i.test(cleanText);
  const escalate = /\[escalate\]/i.test(cleanText);
  const msg = {
    seq: nextSeq,
    agent: String(agent || 'coordinator'),
    text: cleanText,
    mentions,
    done,
    ...(escalate ? { escalate: true } : {}),
    ...(kind && kind !== 'post' ? { kind } : {}),
    time: new Date().toISOString(),
  };

  fs.mkdirSync(boardDir, { recursive: true });
  fs.appendFileSync(path.join(boardDir, 'messages.jsonl'), JSON.stringify(msg) + '\n', 'utf8');
  meta.headSeq = nextSeq;
  meta.updatedAt = msg.time;
  atomicWriteJson(path.join(boardDir, 'meta.json'), meta);
  fs.writeFileSync(path.join(boardDir, 'wakeup.seq'), `${nextSeq}\n`, 'utf8');
  return msg;
}

function messageWakesTarget(msg, targetRole, groupPrefix = null, mentionsOnly = true) {
  if (!isPlainObject(msg)) return false;
  const target = String(targetRole || 'coordinator').toLowerCase();
  if (String(msg.agent || '').toLowerCase() === target) return false;
  if (!mentionsOnly) return true;

  const mentions = Array.isArray(msg.mentions) ? msg.mentions.map((x) => String(x).toLowerCase()) : extractMentions(msg.text);
  if (mentions.includes(target) || mentions.includes('all')) return true;
  if (groupPrefix && mentions.includes(String(groupPrefix).toLowerCase())) return true;
  const shardBase = baseShardRole(target);
  if (shardBase && shardBase !== target && mentions.includes(shardBase)) return true;
  return false;
}

// ============================================================================
// Runner Discovery, Windows npm Shim Unwrapping & Smart Dual-Mode Resolution
// ============================================================================

function tryUnwrapWindowsNpmCmdShim(cmdFilePath) {
  try {
    const content = fs.readFileSync(cmdFilePath, 'utf8');
    const dir = path.dirname(cmdFilePath);
    const re = /%(?:~dp0|dp0%)\\([^\r\n"%]+?\.(?:mjs|cjs|js))\b/gi;
    let m;
    while ((m = re.exec(content)) !== null) {
      const candidate = path.resolve(dir, m[1].replace(/\\/g, path.sep));
      if (fs.existsSync(candidate)) {
        return { command: process.execPath, prefixArgs: [candidate], shimPath: cmdFilePath };
      }
    }
  } catch {
    /* fallback to safe verbatim ComSpec wrapper */
  }
  return {
    command: process.env.ComSpec || 'cmd.exe',
    prefixArgs: [],
    cmdBatchScript: cmdFilePath,
    shimPath: cmdFilePath,
  };
}

function quoteSafeWindowsCmdToken(rawArg) {
  const s = String(rawArg ?? '');
  if (/[\0\r\n"%!&|<>^]/.test(s)) {
    throw makeError(
      'UNSAFE_CMD_ARGUMENT',
      `Refusing unsafe shell metacharacter in Windows .cmd batch invocation argument: ${JSON.stringify(s)}`
    );
  }
  return `"${s}"`;
}

function probeBinaryOnPath(binName, envPath = process.env.PATH || '') {
  const pathSep = process.platform === 'win32' ? ';' : ':';
  const dirs = String(envPath)
    .split(pathSep)
    .map((d) => d.trim().replace(/^"+|"+$/g, ''))
    .filter(Boolean);

  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat'] : [''];
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = path.join(dir, `${binName}${ext}`);
      try {
        const st = fs.statSync(full);
        if (!st.isFile()) continue;
        if (process.platform === 'win32' && (ext === '.cmd' || ext === '.bat')) {
          return { available: true, binaryPath: full, ...tryUnwrapWindowsNpmCmdShim(full) };
        }
        return { available: true, binaryPath: full, command: full, prefixArgs: [] };
      } catch {
        /* continue */
      }
    }
  }
  return null;
}

/**
 * Detects available CLI runners (`claude`, `codex`, `gemini`) from `EUREKA_MOCK_RUNNERS_JSON` or `PATH`.
 * When `EUREKA_MOCK_RUNNERS_JSON` is set, strictly honors the mock map without probing host `PATH`
 * so tests can deterministically simulate both multi-CLI mixing and zero-CLI Mode B fallback.
 */
export function detectAvailableRunners({ env = process.env, override = null } = {}) {
  const rawMock = override !== null && override !== undefined ? override : env.EUREKA_MOCK_RUNNERS_JSON;
  const runners = Object.create(null);

  if (rawMock !== undefined && rawMock !== null && String(rawMock).trim() !== '') {
    let parsed = rawMock;
    if (typeof rawMock === 'string') {
      try {
        parsed = JSON.parse(rawMock);
      } catch (err) {
        throw makeError(
          'INVALID_MOCK_RUNNERS_JSON',
          `Failed to parse EUREKA_MOCK_RUNNERS_JSON: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
    if (!isPlainObject(parsed)) {
      throw makeError('INVALID_MOCK_RUNNERS_JSON', 'EUREKA_MOCK_RUNNERS_JSON must be a JSON object.');
    }

    for (const name of SUPPORTED_CLI_RUNNERS) {
      const spec = parsed[name];
      if (!spec || (isPlainObject(spec) && spec.available === false)) continue;
      if (typeof spec === 'string') {
        const isJs = /\.(?:mjs|cjs|js)$/i.test(spec);
        runners[name] = {
          name,
          mocked: true,
          available: true,
          command: isJs ? process.execPath : spec,
          prefixArgs: isJs ? [spec] : [],
          env: {},
        };
      } else if (spec === true) {
        runners[name] = {
          name,
          mocked: true,
          available: true,
          command: process.execPath,
          prefixArgs: ['-e', 'process.exit(0)'],
          env: {},
        };
      } else if (isPlainObject(spec)) {
        const script = typeof spec.script === 'string' ? spec.script : '';
        const cmd = typeof spec.command === 'string' && spec.command ? spec.command : process.execPath;
        const args = Array.isArray(spec.args) ? spec.args.map(String) : script ? [script] : [];
        runners[name] = {
          name,
          mocked: true,
          available: true,
          command: cmd,
          prefixArgs: args,
          env: isPlainObject(spec.env) ? spec.env : {},
        };
      }
    }
    return runners;
  }

  for (const name of SUPPORTED_CLI_RUNNERS) {
    const probed = probeBinaryOnPath(name, env.PATH || '');
    if (probed) {
      runners[name] = {
        name,
        mocked: false,
        ...probed,
        env: {},
      };
    }
  }
  return runners;
}

function readDriverRoutingPreset(mainRoot, slug) {
  const routingFile = path.join(boardDirPath(mainRoot, slug), 'driver-routing.json');
  if (!fs.existsSync(routingFile)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(routingFile, 'utf8'));
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function resolveWorkerRunnerAndMode({
  roleName = '',
  runner = '',
  model = '',
  executionMode = '',
  availableRunners = null,
  cwd = process.cwd(),
  env = process.env,
} = {}) {
  const runners = availableRunners || detectAvailableRunners({ env });
  const availableNames = SUPPORTED_CLI_RUNNERS.filter((r) => Boolean(runners[r]?.available));

  const rawExecMode = String(
    executionMode || env.EUREKA_EXECUTION_MODE || env.EUREKA_SWARM_EXECUTION_MODE || env.EUREKA_SWARM_DRIVER || 'auto'
  )
    .trim()
    .toLowerCase();

  let requestedRunner = typeof runner === 'string' ? runner.trim().toLowerCase() : '';
  let cleanModel = typeof model === 'string' ? model.trim() : '';

  const modelPrefixMatch = /^(claude|codex|gemini|subagent):(.+)$/i.exec(cleanModel);
  if (modelPrefixMatch) {
    if (!requestedRunner) requestedRunner = modelPrefixMatch[1].toLowerCase();
    cleanModel = modelPrefixMatch[2].trim();
  } else if (cleanModel.toLowerCase() === 'subagent') {
    requestedRunner = 'subagent';
    cleanModel = '';
  }

  if (cleanModel && !MODEL_ID_RE.test(cleanModel)) {
    throw makeError(
      'INVALID_MODEL_ID',
      `Invalid model identifier "${cleanModel}" (leading "-" flags and shell metacharacters are forbidden).`
    );
  }

  // Mode B forced explicitly or zero CLI runners available on machine
  if (rawExecMode === 'subagent' || requestedRunner === 'subagent' || availableNames.length === 0) {
    if (
      rawExecMode === 'cli' &&
      availableNames.length === 0
    ) {
      throw makeError('NO_CLI_RUNNER_AVAILABLE', 'Execution mode "cli" requested, but no supported CLI (claude/codex/gemini) is installed.');
    }
    return {
      executionMode: 'subagent',
      runner: 'subagent',
      model: cleanModel || 'host-subagent',
      runnerSpec: null,
      availableRunners: availableNames,
    };
  }

  // Mode A: resolve specific runner (explicit `runner` -> `model` prefix -> `driver-routing.json` -> `EUREKA_HOST_CLI` -> first available)
  if (!requestedRunner && roleName) {
    const slug = pluginSlug();
    const routing = readDriverRoutingPreset(resolveCanonicalProjectRoot(cwd, slug), slug);
    const base = baseShardRole(roleName);
    const presetVal = routing ? routing[roleName] ?? routing[`@${roleName}`] ?? routing[base] ?? routing[`@${base}`] : null;
    if (typeof presetVal === 'string' && presetVal.trim()) {
      const pm = /^(claude|codex|gemini)(?::(.+))?$/i.exec(presetVal.trim());
      if (pm && runners[pm[1].toLowerCase()]?.available) {
        requestedRunner = pm[1].toLowerCase();
        if (!cleanModel && pm[2]) cleanModel = pm[2].trim();
      }
    }
  }

  if (requestedRunner) {
    if (!SUPPORTED_CLI_RUNNERS.includes(requestedRunner)) {
      throw makeError(
        'UNSUPPORTED_RUNNER',
        `Unsupported runner "${requestedRunner}" (expected claude, codex, gemini, or subagent).`
      );
    }
    if (!runners[requestedRunner]?.available) {
      throw makeError(
        'RUNNER_NOT_INSTALLED',
        `Requested CLI runner "${requestedRunner}" is not available on this machine (available: [${availableNames.join(', ')}]).`
      );
    }
    return {
      executionMode: 'cli',
      runner: requestedRunner,
      model: cleanModel,
      runnerSpec: runners[requestedRunner],
      availableRunners: availableNames,
    };
  }

  const hostHint = String(env.EUREKA_HOST_CLI || env.EUREKA_HOST || '').trim().toLowerCase();
  const normalizedHostCli = hostHint.startsWith('claude')
    ? 'claude'
    : hostHint.startsWith('codex')
      ? 'codex'
      : hostHint.startsWith('gemini')
        ? 'gemini'
        : '';

  const chosenRunner =
    normalizedHostCli && runners[normalizedHostCli]?.available ? normalizedHostCli : availableNames[0];

  return {
    executionMode: 'cli',
    runner: chosenRunner,
    model: cleanModel,
    runnerSpec: runners[chosenRunner],
    availableRunners: availableNames,
  };
}

// ============================================================================
// Real `git worktree` Isolation (`workspace: "share" | "branch"`) & Ownership-Filtered Merge
// ============================================================================

function execGit(cwd, args, allowFailure = false) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 15_000,
    }).trim();
  } catch (err) {
    if (allowFailure) return null;
    const stderr = err?.stderr ? String(err.stderr).trim() : err instanceof Error ? err.message : String(err);
    throw makeError('GIT_WORKTREE_ERROR', `git ${args[0]} failed in "${cwd}": ${stderr}`);
  }
}

function ensureGitExcludeEntries(mainRoot, slug) {
  const gitField = path.join(mainRoot, '.git');
  if (!fs.existsSync(gitField) || !fs.statSync(gitField).isDirectory()) return;
  const infoDir = path.join(gitField, 'info');
  fs.mkdirSync(infoDir, { recursive: true });
  const excludeFile = path.join(infoDir, 'exclude');
  const existing = fs.existsSync(excludeFile) ? fs.readFileSync(excludeFile, 'utf8') : '';
  const needed = [
    `.${slug}/board/`,
    `.${slug}/worktrees/`,
    `.${slug}/diagnostics/`,
    'work/experiments/**/artifacts/',
  ];
  const toAppend = needed.filter((line) => !existing.includes(line));
  if (toAppend.length > 0) {
    const prefix = existing && !existing.endsWith('\n') ? '\n' : '';
    fs.appendFileSync(excludeFile, `${prefix}${toAppend.join('\n')}\n`, 'utf8');
  }
}

export function ensureGitBaseline(mainRoot, slug = pluginSlug()) {
  const resolvedMain = path.resolve(mainRoot);
  fs.mkdirSync(resolvedMain, { recursive: true });

  const insideWorkTree = execGit(resolvedMain, ['rev-parse', '--is-inside-work-tree'], true);
  if (insideWorkTree !== 'true') {
    execGit(resolvedMain, ['init', '-q']);
  }
  ensureGitExcludeEntries(resolvedMain, slug);

  let headSha = execGit(resolvedMain, ['rev-parse', '--verify', 'HEAD'], true);
  if (!headSha) {
    execGit(resolvedMain, ['add', '-A'], true);
    execGit(resolvedMain, [
      '-c',
      'user.name=Eureka Swarm',
      '-c',
      'user.email=swarm@eureka.local',
      '-c',
      'core.autocrlf=false',
      'commit',
      '--allow-empty',
      '-q',
      '-m',
      'eureka-swarm-baseline',
    ]);
    headSha = execGit(resolvedMain, ['rev-parse', '--verify', 'HEAD']);
  }
  return headSha;
}

function syncUncommittedWorkDirToWorktree(mainRoot, worktreePath) {
  const srcWork = path.join(mainRoot, 'work');
  if (!fs.existsSync(srcWork)) return;

  const copyTreeFiltered = (srcDir, dstDir, relPrefix) => {
    const lst = fs.lstatSync(srcDir);
    if (lst.isSymbolicLink() || !lst.isDirectory()) return;
    fs.mkdirSync(dstDir, { recursive: true });
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (/^experiments\/[^/]+\/[^/]+\/artifacts(?:\/|$)/i.test(rel)) continue;
      const s = path.join(srcDir, entry.name);
      const d = path.join(dstDir, entry.name);
      if (entry.isDirectory()) {
        copyTreeFiltered(s, d, rel);
      } else if (entry.isFile()) {
        fs.copyFileSync(s, d);
      }
    }
  };
  copyTreeFiltered(srcWork, path.join(worktreePath, 'work'), '');
}

function createIsolatedWorktree({ mainRoot, swarmId, workerName, workspaceKind, slug }) {
  const baseCommit = ensureGitBaseline(mainRoot, slug);
  const wtRoot = worktreesDirPath(mainRoot, slug);
  fs.mkdirSync(wtRoot, { recursive: true });
  const worktreePath = path.join(wtRoot, workerName);
  const branchName = `eureka-swarm/${workerName}-${swarmId.slice(-6)}`;

  if (fs.existsSync(worktreePath)) {
    execGit(mainRoot, ['worktree', 'remove', '--force', worktreePath], true);
    fs.rmSync(worktreePath, { recursive: true, force: true });
    execGit(mainRoot, ['worktree', 'prune'], true);
  }

  execGit(mainRoot, ['worktree', 'add', '--force', '-B', branchName, worktreePath, baseCommit]);
  syncUncommittedWorkDirToWorktree(mainRoot, worktreePath);

  // Write plain JSON `worktree-link.json` (strictly zero symlinks!)
  const wtCtrlDir = path.join(worktreePath, `.${slug}`);
  fs.mkdirSync(wtCtrlDir, { recursive: true });
  atomicWriteJson(path.join(wtCtrlDir, 'worktree-link.json'), {
    schemaVersion: '2.0',
    mainRoot,
    worker: workerName,
    workspace: workspaceKind,
    worktreeBranch: branchName,
    baseCommit,
    createdAt: new Date().toISOString(),
  });

  // Record initial worktree file hashes in external TCB store for exact merge diffing
  const initialTree = scanGuardedWorkspaceTree(worktreePath, slug, true);
  atomicWriteJson(worktreeBaseRecordPath(swarmId, workerName), {
    swarmId,
    workerName,
    mainRoot,
    worktreePath,
    baseCommit,
    files: initialTree.files,
    createdAt: new Date().toISOString(),
  });

  return {
    worktreePath,
    worktreeBranch: branchName,
    baseCommit,
  };
}

function removeIsolatedWorktree(mainRoot, member) {
  if (!member?.worktreePath) return;
  const wtPath = member.worktreePath;
  execGit(mainRoot, ['worktree', 'remove', '--force', wtPath], true);
  if (fs.existsSync(wtPath)) {
    try {
      fs.rmSync(wtPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 80 });
    } catch {
      /* ignore */
    }
  }
  execGit(mainRoot, ['worktree', 'prune'], true);
  if (member.worktreeBranch) {
    execGit(mainRoot, ['branch', '-D', member.worktreeBranch], true);
  }
}

function sameResolvedDir(a, b) {
  const ra = path.resolve(String(a || ''));
  const rb = path.resolve(String(b || ''));
  return process.platform === 'win32' ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}

function hasOtherActiveTurnOnCwd(roster, targetCwd, excludeWorkerName = '') {
  if (!isPlainObject(roster?.members)) return false;
  const excl = String(excludeWorkerName || '').trim().toLowerCase();
  for (const [wName, m] of Object.entries(roster.members)) {
    if (!isPlainObject(m) || m.state === 'killed') continue;
    if (String(wName).toLowerCase() === excl) continue;
    if (!m.cwd || !sameResolvedDir(m.cwd, targetCwd)) continue;
    if (m.state === 'working') return true;
    if (m.executionMode === 'subagent' && m.snapshotActiveTurn === true && Boolean(m.activeSnapshotId)) {
      return true;
    }
  }
  return false;
}

function discardMemberActiveSnapshot(member) {
  if (!isPlainObject(member)) return;
  if (member.activeSnapshotId) {
    deletePreTurnSnapshot(member.activeSnapshotId);
  }
  member.activeSnapshotId = null;
  member.activeSnapshotSeq = null;
  member.activeSnapshotEpoch = null;
  member.activeTurnId = null;
  member.snapshotActiveTurn = false;
  member.hadConcurrentSharedOverlap = false;
}

function markConcurrentSharedOverlapOnCwd(roster, targetCwd, excludeWorkerName = '') {
  if (!isPlainObject(roster?.members)) return false;
  const excl = String(excludeWorkerName || '').trim().toLowerCase();
  let foundOverlap = false;
  for (const [wName, m] of Object.entries(roster.members)) {
    if (!isPlainObject(m) || m.state === 'killed') continue;
    if (String(wName).toLowerCase() === excl) continue;
    if (!m.cwd || !sameResolvedDir(m.cwd, targetCwd)) continue;
    const isActive =
      m.state === 'working' ||
      (m.executionMode === 'subagent' && m.snapshotActiveTurn === true && Boolean(m.activeSnapshotId));
    if (isActive) {
      m.hadConcurrentSharedOverlap = true;
      foundOverlap = true;
    }
  }
  return foundOverlap;
}

/**
 * Forward-syncs newly merged/created `mainRoot/work/**` files (and clean-room pruned branch deletions)
 * into an idle `share`/`branch` worktree right before waking the worker for a new turn, touching ONLY
 * paths that have zero unmerged local edits relative to `worktreeBaseRecord` and updating the base record
 * in lockstep so subsequent `mergeWorktreeToMain` calls never misattribute `mainRoot` artifacts.
 */
function syncMainWorkToIdleWorktree({ mainRoot, worktreePath, swarmId, workerName, slug }) {
  if (!worktreePath || sameResolvedDir(mainRoot, worktreePath)) return false;
  const baseRecFile = worktreeBaseRecordPath(swarmId, workerName);
  if (!fs.existsSync(baseRecFile)) return false;
  let parsedBase;
  try {
    parsedBase = JSON.parse(fs.readFileSync(baseRecFile, 'utf8'));
  } catch {
    return false;
  }
  if (!isPlainObject(parsedBase?.files)) return false;
  let wtStat = null;
  try {
    wtStat = fs.lstatSync(worktreePath);
  } catch {
    wtStat = null;
  }
  if (!wtStat || wtStat.isSymbolicLink() || !wtStat.isDirectory()) return false;

  const baseFiles = Object.assign(Object.create(null), parsedBase.files);
  const currentWt = scanGuardedWorkspaceTree(worktreePath, slug, false);
  const currentMain = scanGuardedWorkspaceTree(mainRoot, slug, true);
  let mutated = false;

  for (const [relPosix, mainEntry] of Object.entries(currentMain.files)) {
    if (!relPosix.startsWith('work/') || FORBIDDEN_OBJECT_KEYS.has(relPosix)) continue;
    const baseEntry = Object.hasOwn(baseFiles, relPosix) ? baseFiles[relPosix] : null;
    const wtEntry = Object.hasOwn(currentWt.files, relPosix) ? currentWt.files[relPosix] : null;
    const wtUnmodified =
      (!baseEntry && !wtEntry) || Boolean(baseEntry && wtEntry && baseEntry.sha256 === wtEntry.sha256);
    if (!wtUnmodified) continue;
    if (wtEntry && wtEntry.sha256 === mainEntry.sha256) {
      if (!baseEntry || baseEntry.sha256 !== mainEntry.sha256) {
        baseFiles[relPosix] = mainEntry;
        mutated = true;
      }
      continue;
    }
    const srcAbs = path.join(mainRoot, ...relPosix.split('/'));
    const dstAbs = path.join(worktreePath, ...relPosix.split('/'));
    try {
      assertSafeNonSymlinkAncestors(mainRoot, relPosix, slug);
      assertSafeNonSymlinkAncestors(worktreePath, relPosix, slug);
      const srcLst = fs.lstatSync(srcAbs);
      if (srcLst.isSymbolicLink() || !srcLst.isFile()) continue;
      let dstLst = null;
      try {
        dstLst = fs.lstatSync(dstAbs);
      } catch {
        dstLst = null;
      }
      if (dstLst && (dstLst.isSymbolicLink() || dstLst.isDirectory())) continue;
      fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
      clearReadOnlyAttributes(path.dirname(dstAbs));
      if (dstLst) clearReadOnlyAttributes(dstAbs);
      fs.copyFileSync(srcAbs, dstAbs);
      baseFiles[relPosix] = mainEntry;
      mutated = true;
    } catch {
      /* skip non-critical forward sync path */
    }
  }

  // Propagate clean-room pruned branch/raw deletions from `mainRoot` when unmodified in `worktreePath`
  for (const relPosix of Object.keys(baseFiles)) {
    if (!relPosix.startsWith('work/') || FORBIDDEN_OBJECT_KEYS.has(relPosix)) continue;
    if (Object.hasOwn(currentMain.files, relPosix)) continue;
    if (
      !/^work\/(?:topics\/[^/]+\/methods\/[^/]+\/b\d+\/|experiments\/[^/]+\/[^/]+\/raw\/b\d+\/)/i.test(relPosix)
    ) {
      continue;
    }
    const baseEntry = baseFiles[relPosix];
    const wtEntry = Object.hasOwn(currentWt.files, relPosix) ? currentWt.files[relPosix] : null;
    if (baseEntry && wtEntry && baseEntry.sha256 === wtEntry.sha256) {
      const dstAbs = path.join(worktreePath, ...relPosix.split('/'));
      try {
        clearReadOnlyAttributes(dstAbs);
        fs.rmSync(dstAbs, { force: true });
        delete baseFiles[relPosix];
        mutated = true;
      } catch {
        /* ignore */
      }
    }
  }

  if (mutated) {
    atomicWriteJson(baseRecFile, {
      ...parsedBase,
      files: baseFiles,
      updatedAt: new Date().toISOString(),
    });
  }
  return mutated;
}

function refreshSubagentWakeSnapshotUnlocked({
  member,
  roster,
  mainRoot,
  meta,
  slug,
  skipWorktreeForwardSync = false,
  preserveTurnId = '',
}) {
  const workerCwd = member.cwd || mainRoot;
  if (
    !skipWorktreeForwardSync &&
    member.worktreePath &&
    (member.workspace === 'share' || member.workspace === 'branch')
  ) {
    syncMainWorkToIdleWorktree({
      mainRoot,
      worktreePath: member.worktreePath,
      swarmId: meta.swarmId,
      workerName: member.name,
      slug,
    });
  }
  discardMemberActiveSnapshot(member);
  if (!member.instanceId) {
    member.instanceId = mintMemberInstanceId(member.name);
  }
  const headSeq = Number(meta.headSeq || 0);
  const keptTurnId = typeof preserveTurnId === 'string' && preserveTurnId.trim() ? preserveTurnId.trim() : '';
  const turnId = keptTurnId || mintMemberTurnId(member.name, headSeq);
  const concurrentAtStart = sameResolvedDir(workerCwd, mainRoot)
    ? markConcurrentSharedOverlapOnCwd(roster, workerCwd, member.name)
    : false;
  const syncAccepted = !concurrentAtStart && !hasOtherActiveTurnOnCwd(roster, workerCwd, member.name);
  const snap = capturePreTurnSnapshot({
    cwd: workerCwd,
    role: member.name,
    sessionId: `${meta.swarmId}:${member.name}`,
    swarmId: meta.swarmId,
    instanceId: member.instanceId,
    turnId,
    taskSeq: headSeq,
    executionSource: 'subagent-post',
    concurrentSharedWritersAtStart: concurrentAtStart,
    boardHeadSeq: headSeq,
    syncAcceptedBaseline: syncAccepted,
  });
  member.activeSnapshotId = snap.snapshotId;
  member.activeSnapshotSeq = headSeq;
  member.activeSnapshotEpoch = snap.workspaceEpoch;
  member.activeTurnId = turnId;
  member.snapshotActiveTurn = true;
  member.hadConcurrentSharedOverlap = concurrentAtStart;
  member.turnStartSeq = headSeq;
  return snap;
}

function readPrefixHash(absPath, byteLen) {
  if (byteLen <= 0) return crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex');
  const fd = fs.openSync(absPath, 'r');
  try {
    const buf = Buffer.alloc(byteLen);
    const n = fs.readSync(fd, buf, 0, byteLen, 0);
    return crypto.createHash('sha256').update(buf.subarray(0, n)).digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

function assertSafeNonSymlinkAncestors(rootDir, relPosix, slug) {
  const parts = relPosix.split('/').filter(Boolean);
  let cur = path.resolve(rootDir);
  for (let i = 0; i < parts.length - 1; i++) {
    cur = path.join(cur, parts[i]);
    let st = null;
    try {
      st = fs.lstatSync(cur);
    } catch (err) {
      if (err && err.code === 'ENOENT') break;
      throw makeError('MERGE_IO_ERROR', `[${slug}-merge] Unable to stat directory "${cur}" during merge.`);
    }
    if (st && st.isSymbolicLink()) {
      throw makeError(
        'SYMLINK_FORBIDDEN_IN_MERGE',
        `[${slug}-merge] Ancestor directory "${cur}" cannot be a symbolic link during worktree merge.`
      );
    }
  }
}

/**
 * Harvests changes from a worker's `share` / `branch` git worktree into `<mainRoot>`,
 * validating EVERY changed file through `checkSwarmOwnership` and rejecting out-of-scope edits.
 */
function isOuterIdentityName(roleStr) {
  return roleStr === 'coordinator' || roleStr === 'orchestrator' || roleStr === USER_LIAISON_NAME;
}

function readWorktreeIdentitySafe(targetCwd, slug) {
  try {
    return readWorktreeLink(path.resolve(targetCwd), slug);
  } catch {
    return { isWorktree: true, worker: 'corrupt-worktree', mainRoot: path.resolve(targetCwd) };
  }
}

/**
 * Resolves caller identity with Zero-Trust binding priority:
 *   1. Authenticated `EUREKA_SWARM_TURN_TOKEN` PID lease
 *   2. Isolated worker `worktree-link.json` (`cwd` or `process.cwd()`)
 *   3. Non-outer `EUREKA_SWARM_ROLE` env var
 *   4. Fallback `requestedCaller` / outer identity
 * Also reports whether ANY background worker signal or active CLI worker PID lease is present so
 * workers can NEVER escalate to `coordinator` / `orchestrator` / `user-liaison`.
 */
function resolveSwarmCallerContext({ cwd, mainRoot, slug, requestedCaller = '' }) {
  const req = String(requestedCaller || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const envRole = String(process.env.EUREKA_SWARM_ROLE || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const workerModeCli = String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli';
  const swarmActiveFlag = String(process.env.EUREKA_SWARM_ACTIVE || '').trim() === '1';
  const rawTurnToken = String(process.env.EUREKA_SWARM_TURN_TOKEN || '').trim();
  const tokenLease = rawTurnToken ? resolveAuthenticatedCliWorkerLease(mainRoot, rawTurnToken, slug) : null;
  const wtCwd = readWorktreeIdentitySafe(cwd, slug);
  const wtProc = readWorktreeIdentitySafe(process.cwd(), slug);
  const activeCliWorker = findActiveWorkingCliWorker(mainRoot, slug);

  const boundWorker =
    (tokenLease && tokenLease.name ? String(tokenLease.name).trim().toLowerCase() : '') ||
    (wtCwd.isWorktree && wtCwd.worker ? String(wtCwd.worker).trim().toLowerCase() : '') ||
    (wtProc.isWorktree && wtProc.worker ? String(wtProc.worker).trim().toLowerCase() : '') ||
    (envRole && !isOuterIdentityName(envRole) ? envRole : '');

  const hasWorkerBoundarySignal =
    Boolean(boundWorker) ||
    workerModeCli ||
    swarmActiveFlag ||
    Boolean(rawTurnToken) ||
    wtCwd.isWorktree ||
    wtProc.isWorktree ||
    Boolean(activeCliWorker);

  const effectiveCaller =
    boundWorker ||
    req ||
    envRole ||
    (activeCliWorker ? String(activeCliWorker.name).trim().toLowerCase() : workerModeCli ? 'cli-worker' : 'coordinator');

  const isCoordinatorCaller =
    !hasWorkerBoundarySignal && (effectiveCaller === 'coordinator' || effectiveCaller === 'orchestrator');

  return {
    effectiveCaller,
    isCoordinatorCaller,
    boundWorker,
    workerModeCli,
    swarmActiveFlag,
    hasTurnToken: Boolean(rawTurnToken),
    wtCwd,
    wtProc,
    activeCliWorker,
    hasWorkerBoundarySignal,
  };
}

function assertOuterAuthorityOrThrow(actionLabel, callerCtx) {
  if (callerCtx.workerModeCli) {
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Background CLI swarm workers cannot execute "${actionLabel}" (caller "@${callerCtx.effectiveCaller}").`
    );
  }
  if (callerCtx.boundWorker) {
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Worker "@${callerCtx.boundWorker}" is forbidden from executing outer-loop/liaison action "${actionLabel}".`
    );
  }
  if (callerCtx.wtCwd.isWorktree || callerCtx.wtProc.isWorktree) {
    const wtOwner = callerCtx.wtCwd.worker || callerCtx.wtProc.worker || 'worktree-worker';
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Isolated worker worktree ("@${wtOwner}") cannot execute outer-loop/liaison action "${actionLabel}".`
    );
  }
  if (callerCtx.swarmActiveFlag || callerCtx.hasTurnToken) {
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Active background worker environment cannot execute outer-loop/liaison action "${actionLabel}".`
    );
  }
  if (callerCtx.activeCliWorker) {
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Outer-loop/liaison action "${actionLabel}" rejected while background CLI worker "@${callerCtx.activeCliWorker.name}" (pid=${callerCtx.activeCliWorker.pid}) is actively executing a turn.`
    );
  }
  if (!isOuterIdentityName(callerCtx.effectiveCaller)) {
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Only the foreground @${USER_LIAISON_NAME} / coordinator may execute "${actionLabel}" (caller "@${callerCtx.effectiveCaller}").`
    );
  }
}

export function mergeWorktreeToMain({
  cwd = process.cwd(),
  name,
  cleanup = false,
  callerRole = '',
} = {}) {
  const slug = pluginSlug();
  const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
  const boardDir = boardDirPath(mainRoot, slug);
  const workerName = String(name || '').trim().toLowerCase();
  if (!workerName) {
    throw makeError('MISSING_WORKER_NAME', 'Worker "name" is required for merge.');
  }
  const callerCtx = resolveSwarmCallerContext({ cwd, mainRoot, slug, requestedCaller: callerRole });
  const { effectiveCaller, isCoordinatorCaller } = callerCtx;

  return withBoardLock(boardDir, () => {
    const meta = readBoardMeta(boardDir);
    const roster = readBoardRoster(boardDir);
    migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug });
    const member = roster.members[workerName];
    if (!member) {
      throw makeError('UNKNOWN_WORKER', `Worker "${workerName}" is not registered on the swarm board.`);
    }
    if (member.state === 'killed') {
      recordSwarmDiagnosticIncident(mainRoot, {
        dimension: 'D4',
        severity: 'P1',
        code: 'LATE_POST_FROM_TERMINATED_WORKER',
        role: workerName,
        module: 'plugin/hooks/swarm-mcp-server.mjs:mergeWorktreeToMain',
        humanSummary: `已终止成员 @${workerName} 的工作树被迟到请求合入，已被安全拦截。`,
        detail: `caller=${effectiveCaller} worker=${workerName} state=killed`,
        autoProtectionTaken: '已拒绝已终止实例的迟到工作树合入操作',
        slug,
      });
      throw makeError(
        'WORKER_TERMINATED',
        `Worker "${workerName}" has already been terminated; late or post-kill merge is forbidden.`
      );
    }
    if (!isCoordinatorCaller && roster.members[effectiveCaller]?.state === 'killed') {
      recordSwarmDiagnosticIncident(mainRoot, {
        dimension: 'D4',
        severity: 'P1',
        code: 'LATE_POST_FROM_TERMINATED_WORKER',
        role: effectiveCaller,
        module: 'plugin/hooks/swarm-mcp-server.mjs:mergeWorktreeToMain',
        humanSummary: `已终止调用方 @${effectiveCaller} 试图执行迟到工作树合入，凭据已吊销。`,
        detail: `caller=${effectiveCaller} worker=${workerName}`,
        autoProtectionTaken: '已吊销已终止成员凭据并拦截合入请求',
        slug,
      });
      throw makeError(
        'WORKER_TERMINATED',
        `Caller "@${effectiveCaller}" has been terminated and its credentials are revoked.`
      );
    }
    if (!isCoordinatorCaller && member.addedBy !== effectiveCaller) {
      throw makeError(
        'FORBIDDEN_SWARM_ACTION',
        `Caller "@${effectiveCaller}" is not authorized to merge worker "@${workerName}" (owned by "@${member.addedBy || 'coordinator'}").`
      );
    }
    if (member.state === 'working') {
      throw makeError('WORKER_BUSY', `Worker "${workerName}" is currently working; wait until turn completes before merging.`);
    }
    if (!member.worktreePath || member.workspace === 'inherit') {
      return {
        ok: true,
        worker: workerName,
        workspace: member.workspace || 'inherit',
        mergedFiles: [],
        rejectedFiles: [],
        rolledBackFiles: [],
      };
    }
    const wtPath = member.worktreePath;
    let wtRootStat = null;
    try {
      wtRootStat = fs.lstatSync(wtPath);
    } catch {
      wtRootStat = null;
    }
    if (!wtRootStat || wtRootStat.isSymbolicLink() || !wtRootStat.isDirectory()) {
      throw makeError('WORKTREE_MISSING', `Worktree directory "${wtPath}" does not exist or is a symbolic link.`);
    }

    // Verify `worktree-link.json` integrity BEFORE scanning or merging (`C1` / `C4`)
    const wtLink = readWorktreeLink(wtPath, slug);
    if (!wtLink.isWorktree || wtLink.worker !== workerName) {
      throw makeError(
        'INVALID_WORKTREE_MAIN_ROOT',
        `Worktree "${wtPath}" failed worktree-link ownership verification for "@${workerName}".`
      );
    }

    // 1. Mode B / active snapshot post-turn rollback check first (fail-closed — NEVER swallow errors!)
    let rolledBackFromSnapshot = [];
    if (member.activeSnapshotId) {
      const isLegacyStaleSleepSnap =
        member.snapshotActiveTurn !== true && Number(meta.headSeq || 0) > Number(member.turnStartSeq || 0);
      const snapRes = verifyAndRollbackPostTurn({
        snapshotId: member.activeSnapshotId,
        cwd: wtPath,
        role: workerName,
        cleanupSnapshot: true,
        forbidStaleWorkRollback: isLegacyStaleSleepSnap,
      });
      rolledBackFromSnapshot = snapRes.rolledBackFiles;
      // Never hold an idle pre-captured snapshot while sleeping; next reactivation captures a fresh snapshot.
      discardMemberActiveSnapshot(member);
    }

    // 2. Compare current worktree files against initial `worktreeBaseRecord` (fail-closed if missing/corrupt!)
    const baseRecFile = worktreeBaseRecordPath(meta.swarmId, workerName);
    if (!fs.existsSync(baseRecFile)) {
      throw makeError(
        'MISSING_WORKTREE_BASE_RECORD',
        `Missing TCB worktree base record "${baseRecFile}" for worker "${workerName}" (fail closed).`
      );
    }
    let parsedBase;
    try {
      parsedBase = JSON.parse(fs.readFileSync(baseRecFile, 'utf8'));
    } catch {
      throw makeError(
        'CORRUPT_WORKTREE_BASE_RECORD',
        `Corrupt TCB worktree base record "${baseRecFile}" for worker "${workerName}" (fail closed).`
      );
    }
    if (!isPlainObject(parsedBase?.files)) {
      throw makeError(
        'CORRUPT_WORKTREE_BASE_RECORD',
        `Invalid TCB worktree base record "${baseRecFile}": missing files map (fail closed).`
      );
    }
    const baseFiles = parsedBase.files;

    const currentWt = scanGuardedWorkspaceTree(wtPath, slug, false);
    const curFiles = currentWt.files;
    const mergedFiles = [];
    const rejectedFiles = [...rolledBackFromSnapshot];
    const rejectionDetails = [];

    // Reject any newly introduced symlinks inside worktree
    for (const symRel of Object.keys(currentWt.symlinks)) {
      if (!rejectedFiles.includes(symRel)) rejectedFiles.push(symRel);
      rejectionDetails.push({
        filePath: symRel,
        reason: `[${slug}-merge] Symbolic link "${symRel}" cannot be merged into main workspace.`,
      });
    }

    const allCandidates = new Set([...Object.keys(baseFiles), ...Object.keys(curFiles)]);
    for (const relPosix of [...allCandidates].sort()) {
      if (FORBIDDEN_OBJECT_KEYS.has(relPosix)) continue;
      if (
        relPosix === `.${slug}/worktree-link.json` ||
        relPosix.startsWith(`.${slug}/board/`) ||
        relPosix.startsWith(`.${slug}/diagnostics/`)
      ) {
        continue;
      }

      const baseEntry = Object.hasOwn(baseFiles, relPosix) ? baseFiles[relPosix] : null;
      const curEntry = Object.hasOwn(curFiles, relPosix) ? curFiles[relPosix] : null;

      let op = null;
      if (!baseEntry && curEntry) op = 'created';
      else if (baseEntry && !curEntry) op = 'deleted';
      else if (baseEntry && curEntry && baseEntry.sha256 !== curEntry.sha256) op = 'modified';
      if (!op) continue;

      const mainTargetAbs = path.join(mainRoot, ...relPosix.split('/'));
      const wtSourceAbs = path.join(wtPath, ...relPosix.split('/'));
      const isRawPath = /^work\/experiments\/[^/]+\/[^/]+\/raw\/.+$/i.test(relPosix);

      // Fail closed immediately if any ancestor directory in `wtPath` or `mainRoot` is a symbolic link (`C4`)
      assertSafeNonSymlinkAncestors(wtPath, relPosix, slug);
      assertSafeNonSymlinkAncestors(mainRoot, relPosix, slug);

      let toolName = op === 'created' ? 'write_file' : 'edit_file';
      let appendMode = false;
      let skipDiskRawExistCheck = false;

      if (isRawPath && op !== 'deleted') {
        if (fs.existsSync(mainTargetAbs)) {
          const mainStat = fs.statSync(mainTargetAbs);
          if (mainStat.size > 0 && curEntry.size >= mainStat.size) {
            const mainSha = crypto.createHash('sha256').update(fs.readFileSync(mainTargetAbs)).digest('hex');
            const wtPrefixSha = readPrefixHash(wtSourceAbs, mainStat.size);
            if (wtPrefixSha === mainSha) {
              toolName = 'write_file';
              appendMode = true;
              skipDiskRawExistCheck = true;
            } else {
              toolName = 'edit_file';
              appendMode = false;
            }
          } else if (mainStat.size === 0) {
            toolName = 'write_file';
            appendMode = false;
            skipDiskRawExistCheck = true;
          } else {
            toolName = 'edit_file';
            appendMode = false;
          }
        } else {
          toolName = 'write_file';
          appendMode = false;
          skipDiskRawExistCheck = true;
        }
      }

      const ownCheck = checkSwarmOwnership({
        filePath: relPosix,
        cwd: mainRoot,
        toolName,
        appendMode,
        explicitRole: workerName,
        _skipDiskRawExistCheck: skipDiskRawExistCheck,
      });

      if (!ownCheck.allowed) {
        if (!rejectedFiles.includes(relPosix)) rejectedFiles.push(relPosix);
        rejectionDetails.push({ filePath: relPosix, reason: ownCheck.reason });
        continue;
      }

      // Pre-copy / pre-delete TOCTOU `lstatSync` checks across both `wtPath` and `mainRoot` (`C4`)
      assertSafeNonSymlinkAncestors(wtPath, relPosix, slug);
      assertSafeNonSymlinkAncestors(mainRoot, relPosix, slug);

      let mainTargetLst = null;
      try {
        mainTargetLst = fs.lstatSync(mainTargetAbs);
      } catch (err) {
        if (!err || err.code !== 'ENOENT') {
          throw makeError('MERGE_IO_ERROR', `[${slug}-merge] Unable to stat target "${mainTargetAbs}".`);
        }
      }
      if (mainTargetLst && (mainTargetLst.isSymbolicLink() || mainTargetLst.isDirectory())) {
        throw makeError(
          'SYMLINK_FORBIDDEN_IN_MERGE',
          `[${slug}-merge] Target path "${mainTargetAbs}" in main workspace is a symbolic link or directory (refusing overwrite).`
        );
      }

      if (op === 'deleted') {
        if (mainTargetLst) {
          clearReadOnlyAttributes(mainTargetAbs);
          fs.rmSync(mainTargetAbs, { force: true });
          mergedFiles.push(relPosix);
        }
      } else {
        const wtSourceLst = fs.lstatSync(wtSourceAbs);
        if (wtSourceLst.isSymbolicLink() || !wtSourceLst.isFile()) {
          throw makeError(
            'SYMLINK_FORBIDDEN_IN_MERGE',
            `[${slug}-merge] Worktree source "${wtSourceAbs}" changed into a symbolic link or non-file (TOCTOU blocked).`
          );
        }
        fs.mkdirSync(path.dirname(mainTargetAbs), { recursive: true });
        clearReadOnlyAttributes(path.dirname(mainTargetAbs));
        if (mainTargetLst) clearReadOnlyAttributes(mainTargetAbs);
        const tmp = `${mainTargetAbs}.merge.${process.pid}.${Math.random().toString(36).slice(2, 8)}`;
        fs.copyFileSync(wtSourceAbs, tmp);
        try {
          fs.renameSync(tmp, mainTargetAbs);
        } catch {
          if (mainTargetLst) clearReadOnlyAttributes(mainTargetAbs);
          fs.copyFileSync(tmp, mainTargetAbs);
          try {
            fs.unlinkSync(tmp);
          } catch {
            /* ignore */
          }
        }
        mergedFiles.push(relPosix);
      }
    }

    if (rejectionDetails.length > 0) {
      const auditPath = path.join(boardDir, 'security-events.jsonl');
      fs.appendFileSync(
        auditPath,
        JSON.stringify({
          event: 'WORKTREE_MERGE_FILTERED',
          worker: workerName,
          rejectedFiles,
          rejectionDetails,
          timestamp: new Date().toISOString(),
        }) + '\n',
        'utf8'
      );
    }
    if (rejectedFiles.length > 0) {
      recordSwarmDiagnosticIncident(mainRoot, {
        dimension: 'D1',
        severity: 'P1',
        code: 'WORKTREE_MERGE_REJECTED',
        role: workerName,
        module: 'plugin/hooks/swarm-mcp-server.mjs:mergeWorktreeToMain',
        humanSummary: `@${workerName} 独立工作树合入主目录时有 ${rejectedFiles.length} 个越权文件被过滤拦截 (${rejectedFiles.slice(0, 3).join(', ')})。`,
        detail: JSON.stringify(rejectionDetails.length > 0 ? rejectionDetails.slice(0, 5) : rejectedFiles.slice(0, 10)),
        autoProtectionTaken: '仅合入符合角色归属契约的合法文件，越权变更已安全拒止',
        slug,
      });
    }

    if (cleanup) {
      discardMemberActiveSnapshot(member);
      removeIsolatedWorktree(mainRoot, member);
      member.state = 'killed';
      member.worktreePath = null;
    } else {
      // Update base record after clean merge so repeated merges are idempotent
      const refreshedTree = scanGuardedWorkspaceTree(wtPath, slug, true);
      atomicWriteJson(baseRecFile, {
        swarmId: meta.swarmId,
        workerName,
        mainRoot,
        worktreePath: wtPath,
        baseCommit: member.baseCommit,
        files: refreshedTree.files,
        updatedAt: new Date().toISOString(),
      });
    }
    if (mergedFiles.length > 0) {
      const updatedInMain = [];
      const deletedInMain = [];
      for (const relPosix of mergedFiles) {
        if (fs.existsSync(path.join(mainRoot, ...relPosix.split('/')))) updatedInMain.push(relPosix);
        else deletedInMain.push(relPosix);
      }
      try {
        commitAcceptedWorkspaceState(mainRoot, {
          slug,
          onlyPaths: updatedInMain,
          deletedPaths: deletedInMain,
        });
      } catch {
        /* non-fatal accepted baseline advance */
      }
    }
    writeBoardRoster(boardDir, roster);

    return {
      ok: true,
      worker: workerName,
      workspace: member.workspace,
      mergedFiles,
      rejectedFiles,
      rolledBackFiles: rolledBackFromSnapshot,
      rejectionDetails,
      cleanedUp: Boolean(cleanup),
    };
  });
}

// ============================================================================
// Mode A On-Demand Worker Reactor (`0MB` Idle Sleep + Session Continuity)
// ============================================================================

function roleToSkillFolderName(workerName, slug) {
  const base = baseShardRole(workerName);
  if (base.startsWith('ext-')) return null;
  const map = {
    'res-controller': 'controller',
    'res-lead': 'lead',
    'res-librarian': 'librarian',
    'res-methodologist': 'methodologist',
    'res-specialist': 'specialist',
    'res-synthesizer': 'synthesizer',
    'res-reviewer': 'reviewer',
    'res-evolver': 'evolver',
    'res-scheduler': 'scheduler',
    'fw-architect': 'arch',
    'fw-developer': 'dev',
    'fw-integrator': 'integrator',
    'fw-reproducer': 'reproducer',
    'role-foundry': 'foundry',
    'res-curator': 'curator',
    curator: 'curator',
    'lead-planner': 'planner',
    planner: 'planner',
    producer: 'producer',
    auditor: 'verifier',
    verifier: 'verifier',
  };
  const suffix = map[base];
  return suffix ? `${slug}-${suffix}` : null;
}

function resolveWorkspaceWisdomDigest(mainRoot, slug, roleName, unreadText = '') {
  try {
    const projState = readProjectConfig(mainRoot, slug);
    const csDomain = projState.exists && !projState.corrupt ? projState.project?.csDomain || '' : '';
    let topicTitle = projState.exists && !projState.corrupt ? projState.project?.activeTopic || '' : '';
    const portFile = path.join(mainRoot, `.${slug}`, 'memory', 'portfolio.json');
    if (fs.existsSync(portFile)) {
      try {
        const port = JSON.parse(fs.readFileSync(portFile, 'utf8'));
        const active = Array.isArray(port?.topics)
          ? port.topics.find((t) => t?.topicId === port?.activeTopic) || port.topics[0]
          : null;
        if (active?.title) topicTitle = String(active.title);
      } catch {
        /* ignore */
      }
    }
    return buildWorkerWisdomInjection({
      slug,
      role: roleName,
      csDomain,
      topicTitle,
      query: String(unreadText || '').slice(0, 240),
    });
  } catch {
    return '';
  }
}

function buildWorkerTurnPrompt({ convergenceNudge = '', ...rest }) {
  const body = buildWorkerTurnPromptBody(rest);
  return convergenceNudge ? `${convergenceNudge}\n\n${body}` : body;
}

function buildWorkerTurnPromptBody({
  slug,
  mainRoot,
  member,
  unreadMessages,
  isResume,
  retryFeedback = '',
}) {
  const skillFolder = roleToSkillFolderName(member.name, slug);
  const skillHint = member.name.startsWith('ext-')
    ? path.join(mainRoot, `.${slug}`, 'custom-skills', baseShardRole(member.name), 'SKILL.md')
    : skillFolder
      ? path.join(pluginRoot(), 'skills', skillFolder, 'SKILL.md')
      : '';

  const boardLines = unreadMessages.map((m) => `[#${m.seq}] ${m.agent}: ${m.text}`).join('\n\n');
  const mcpCliPath = path.join(pluginRoot(), 'hooks', 'swarm-mcp-server.mjs');

  if (retryFeedback) {
    return [
      `[Eureka Swarm Guard Retry for @${member.name}]`,
      retryFeedback,
      '',
      'Fix the issue above in your assigned workspace, verify required artifacts exist on disk, and post your updated status via `post_message` (or `node "' +
        mcpCliPath +
        '" post --cwd "' +
        member.cwd +
        '" --text "@..."`).',
    ].join('\n');
  }

  if (isResume) {
    return [
      `New Swarm Board wakeup for @${member.name} (workspace: ${member.cwd}):`,
      '',
      boardLines,
      '',
      `Reply on the board via \`post_message\` (or \`node "${mcpCliPath}" post --cwd "${member.cwd}" --text "@..."\`) when your turn's deliverable is complete.`,
    ].join('\n');
  }

  const wisdomDigest = resolveWorkspaceWisdomDigest(mainRoot, slug, member.name, boardLines);
  return [
    `You are @${member.name} in Eureka Research Swarm (${slug}).`,
    `Assigned workspace: ${member.cwd}`,
    ...(skillHint ? [`Required role skill: ${skillHint}`] : []),
    `Board CLI fallback (if MCP tools are not bound): node "${mcpCliPath}" <read|post> --cwd "${member.cwd}"`,
    ...(wisdomDigest ? ['', wisdomDigest] : []),
    '',
    '=== Unread Swarm Board Messages ===',
    boardLines,
  ].join('\n');
}

function sanitizeResumedSessionId(rawSessionId) {
  if (typeof rawSessionId !== 'string') return null;
  const trimmed = rawSessionId.trim();
  if (!trimmed) return null;
  return SESSION_ID_RE.test(trimmed) ? trimmed : null;
}

/**
 * Builds the exact argv for a worker CLI turn.
 *
 * - `codex` Turn 1: `exec -C <cwd> --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox --json -o <last> [-m] -`
 * - `codex` Turn 2+: `exec resume --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox --json -o <last> [-m] -- <session> -`
 *   (real `codex exec resume` rejects `-s/--sandbox`, and `workspace-write` blocks network + plugin state locks).
 * - `claude`: `-p --permission-mode bypassPermissions --output-format json --add-dir <mainRoot> --add-dir <stateRoot> [--resume] [--model]`
 *   so share-worktree workers & `@res-controller` keep access to the main board and plugin state across `--resume` wakes.
 */
export function buildCliInvocationArgs(
  runner,
  model,
  workerCwd,
  sessionId,
  mockRunner,
  workerName,
  taskFilePath,
  { lastMessageFilePath = '', mainRoot = '', stateRootDir = '' } = {}
) {
  if (model && !MODEL_ID_RE.test(model)) {
    throw makeError('INVALID_MODEL_ID', `Invalid CLI model identifier "${model}".`);
  }
  if (sessionId && !SESSION_ID_RE.test(sessionId)) {
    throw makeError('INVALID_SESSION_ID', `Invalid CLI session identifier "${sessionId}".`);
  }

  if (mockRunner) {
    const args = ['--role', workerName, '--cwd', workerCwd, '--task-file', taskFilePath];
    if (model) args.push('--model', model);
    if (sessionId) args.push('--resume', sessionId);
    return args;
  }

  if (runner === 'claude') {
    const args = ['-p', '--permission-mode', 'bypassPermissions', '--output-format', 'json'];
    const extraDirs = [];
    for (const d of [mainRoot, stateRootDir]) {
      if (typeof d === 'string' && d.trim() && !extraDirs.includes(path.resolve(d))) extraDirs.push(path.resolve(d));
    }
    for (const d of extraDirs) args.push('--add-dir', d);
    if (sessionId) args.push('--resume', sessionId);
    if (model) args.push('--model', model);
    return args;
  }

  if (runner === 'codex') {
    const common = ['--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox', '--json'];
    const outFile = typeof lastMessageFilePath === 'string' && lastMessageFilePath.trim() ? ['-o', lastMessageFilePath] : [];
    const modelArgs = model ? ['-m', model] : [];
    if (sessionId) {
      return ['exec', 'resume', ...common, ...outFile, ...modelArgs, '--', sessionId, '-'];
    }
    return ['exec', '-C', workerCwd, ...common, ...outFile, ...modelArgs, '-'];
  }

  // `gemini`
  const shortKick = sessionId
    ? 'Process the Eureka Swarm board wakeup provided on stdin.'
    : 'Execute the Eureka Research Swarm assignment provided on stdin.';
  const args = ['-p', shortKick, '--approval-mode', 'yolo', '-o', 'json'];
  if (sessionId) args.push('--resume', sessionId);
  if (model) args.push('-m', model);
  return args;
}

/**
 * Parses runner stdout into `{ sessionId, assistantText }`. For `codex --json` JSONL streams, only the FINAL
 * `agent_message` (or `result`) is surfaced — intermediate reasoning / command / tool events are never concatenated.
 */
export function parseRunnerStdout(runner, rawStdout) {
  const trimmed = String(rawStdout || '').trim();
  if (!trimmed) return { sessionId: null, assistantText: '' };

  if (runner === 'codex') {
    let threadId = null;
    let lastAgentMessage = null;
    let lastResult = null;
    let lastGenericText = null;
    const plainLines = [];
    for (const line of trimmed.split(/\r?\n/)) {
      const l = line.trim();
      if (!l) continue;
      if (!l.startsWith('{')) {
        plainLines.push(l);
        continue;
      }
      let ev;
      try {
        ev = JSON.parse(l);
      } catch {
        plainLines.push(l);
        continue;
      }
      if (!isPlainObject(ev)) continue;
      const candThread = sanitizeResumedSessionId(ev.thread_id);
      const candSess = sanitizeResumedSessionId(ev.session_id);
      if (candThread) threadId = candThread;
      if (candSess) threadId = candSess;
      const item = isPlainObject(ev.item) ? ev.item : null;
      const msg = isPlainObject(ev.msg) ? ev.msg : null;
      if (item && typeof item.text === 'string') {
        const itemType = String(item.type || item.item_type || '').toLowerCase();
        if (itemType === 'agent_message' || itemType === 'assistant_message') lastAgentMessage = item.text;
        else if (!itemType) lastGenericText = item.text;
        // Typed intermediate items (reasoning, command_execution, file_change, tool calls, ...) are never surfaced
        continue;
      }
      if (msg && String(msg.type || '').toLowerCase() === 'agent_message' && typeof msg.message === 'string') {
        lastAgentMessage = msg.message;
        continue;
      }
      if (typeof ev.result === 'string') {
        lastResult = ev.result;
        continue;
      }
      const evType = String(ev.type || '').toLowerCase();
      if (typeof ev.text === 'string' && (!evType || evType === 'agent_message' || evType === 'message')) {
        if (evType === 'agent_message') lastAgentMessage = ev.text;
        else lastGenericText = ev.text;
      }
    }
    const finalText = lastAgentMessage ?? lastResult ?? lastGenericText ?? (plainLines.length > 0 ? plainLines.join('\n') : '');
    return { sessionId: threadId, assistantText: String(finalText).trim() };
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (isPlainObject(parsed)) {
      const sessionId =
        sanitizeResumedSessionId(parsed.session_id) || sanitizeResumedSessionId(parsed.sessionId) || null;
      const assistantText =
        typeof parsed.result === 'string'
          ? parsed.result
          : typeof parsed.response === 'string'
            ? parsed.response
            : typeof parsed.text === 'string'
              ? parsed.text
              : '';
      return { sessionId, assistantText };
    }
  } catch {
    /* plain text fallback */
  }
  return { sessionId: null, assistantText: trimmed };
}

function readAndRemoveLastMessageFile(lastMessageFilePath) {
  if (!lastMessageFilePath) return '';
  let text = '';
  try {
    const st = fs.lstatSync(lastMessageFilePath);
    if (st.isFile() && !st.isSymbolicLink() && st.size > 0 && st.size <= DEFAULT_MAX_STDIO_BYTES) {
      text = fs.readFileSync(lastMessageFilePath, 'utf8').trim();
    }
  } catch {
    text = '';
  }
  try {
    fs.rmSync(lastMessageFilePath, { force: true });
  } catch {
    /* ignore */
  }
  return text;
}

function spawnCliAttempt({
  mainRoot,
  boardDir,
  swarmId,
  member,
  runnerSpec,
  promptText,
  taskFilePath,
  sessionId,
  lastMessageFilePath = '',
}) {
  return new Promise((resolve) => {
    const isMocked = Boolean(runnerSpec.mocked);
    const effectiveLastMessageFile = !isMocked && member.runner === 'codex' ? lastMessageFilePath : '';
    const stateRootDir = stateRoot();
    if (!isMocked && member.runner === 'claude') {
      try {
        fs.mkdirSync(stateRootDir, { recursive: true });
      } catch {
        /* non-fatal */
      }
    }
    let cliArgs;
    try {
      if (effectiveLastMessageFile) {
        try {
          fs.unlinkSync(effectiveLastMessageFile);
        } catch (rmErr) {
          if (rmErr && rmErr.code !== 'ENOENT') throw rmErr;
        }
      }
      cliArgs = buildCliInvocationArgs(
        member.runner,
        member.model,
        member.cwd,
        sessionId,
        isMocked,
        member.name,
        taskFilePath,
        { lastMessageFilePath: effectiveLastMessageFile, mainRoot, stateRootDir }
      );
    } catch (err) {
      resolve({
        exitCode: 1,
        stdout: '',
        stderr: err instanceof Error ? err.message : String(err),
        sessionId: null,
        assistantText: '',
      });
      return;
    }

    let spawnCommand = runnerSpec.command;
    let spawnArgs = [...(runnerSpec.prefixArgs || []), ...cliArgs];
    let windowsVerbatimArguments = false;

    if (process.platform === 'win32' && runnerSpec.cmdBatchScript) {
      try {
        const quotedTokens = [runnerSpec.cmdBatchScript, ...spawnArgs].map(quoteSafeWindowsCmdToken);
        spawnCommand = runnerSpec.command || process.env.ComSpec || 'cmd.exe';
        spawnArgs = ['/d', '/s', '/v:off', '/c', `"${quotedTokens.join(' ')}"`];
        windowsVerbatimArguments = true;
      } catch (err) {
        resolve({
          exitCode: 1,
          stdout: '',
          stderr: err instanceof Error ? err.message : String(err),
          sessionId: null,
          assistantText: '',
        });
        return;
      }
    }

    const turnToken = crypto.randomBytes(24).toString('hex');
    const turnTokenSha256 = crypto.createHash('sha256').update(turnToken, 'utf8').digest('hex');

    const childEnv = {
      ...process.env,
      ...(isPlainObject(runnerSpec.env) ? runnerSpec.env : {}),
      EUREKA_SWARM_ACTIVE: '1',
      EUREKA_SWARM_ROLE: member.name,
      EUREKA_SWARM_RUNNER: member.runner,
      EUREKA_SWARM_SESSION_ID: `${swarmId}:${member.name}`,
      EUREKA_SWARM_MAIN_ROOT: mainRoot,
      EUREKA_SWARM_CWD: member.cwd,
      EUREKA_SWARM_BOARD_DIR: boardDir,
      EUREKA_SWARM_WORKER_MODE: 'cli',
      EUREKA_SWARM_TURN_TOKEN: turnToken,
      PLUGIN_ROOT: pluginRoot(),
      SWARM_STATE_ROOT: stateRoot(),
    };
    delete childEnv.CLAUDECODE;
    delete childEnv.CLAUDE_CODE_ENTRYPOINT;

    const logsDir = path.join(boardDir, 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const logFile = path.join(logsDir, `${member.name}.log`);

    const turnTimeoutMs = Math.max(
      200,
      Number(process.env.EUREKA_SWARM_TURN_TIMEOUT_MS || DEFAULT_TURN_TIMEOUT_MS)
    );
    const maxStdioBytes = Math.max(
      4096,
      Number(process.env.EUREKA_SWARM_MAX_STDIO_BYTES || DEFAULT_MAX_STDIO_BYTES)
    );

    let stdout = '';
    let stderr = '';
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    let turnTimer = null;
    let orphanPipeTimer = null;
    let child;

    const destroyChildStreams = () => {
      try {
        child?.stdin?.destroy();
      } catch {
        /* ignore */
      }
      try {
        child?.stdout?.destroy();
      } catch {
        /* ignore */
      }
      try {
        child?.stderr?.destroy();
      } catch {
        /* ignore */
      }
    };

    const finishOnce = (code, extra = {}) => {
      if (settled) return;
      settled = true;
      if (turnTimer) clearTimeout(turnTimer);
      if (orphanPipeTimer) clearTimeout(orphanPipeTimer);
      activeChildProcesses.delete(member.name);
      if (child?.pid) {
        unregisterActiveCliWorkerLease(child.pid);
      }
      try {
        if (stderr.trim()) {
          fs.appendFileSync(logFile, `[${new Date().toISOString()}] exit=${code}\n${stderr}\n`, 'utf8');
        }
      } catch {
        /* ignore */
      }
      const parsed = parseRunnerStdout(member.runner, stdout);
      const lastMessageText = readAndRemoveLastMessageFile(effectiveLastMessageFile);
      resolve({
        exitCode: code ?? 1,
        stdout,
        stderr,
        sessionId: parsed.sessionId,
        assistantText: lastMessageText || parsed.assistantText,
        ...extra,
      });
    };

    try {
      child = spawn(spawnCommand, spawnArgs, {
        cwd: member.cwd,
        env: childEnv,
        shell: false,
        windowsHide: true,
        windowsVerbatimArguments,
        detached: process.platform !== 'win32',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) {
      stderr = err instanceof Error ? err.message : String(err);
      finishOnce(1);
      return;
    }

    activeChildProcesses.set(member.name, {
      pid: child.pid || null,
      abort: (reason = 'killed') => {
        if (child.pid) killProcessTree(child.pid);
        destroyChildStreams();
        stderr += `\n[swarm-reactor] Worker process terminated (${reason}).`;
        finishOnce(137, { aborted: true });
      },
    });

    turnTimer = setTimeout(() => {
      if (child.pid) killProcessTree(child.pid);
      destroyChildStreams();
      stderr += `\n[swarm-reactor] Turn timed out after ${turnTimeoutMs}ms.`;
      finishOnce(124, { timedOut: true });
    }, turnTimeoutMs);
    if (typeof turnTimer.unref === 'function') turnTimer.unref();

    if (child.pid) {
      registerActiveCliWorkerLease({
        pid: child.pid,
        workerName: member.name,
        mainRoot,
        cwd: member.cwd,
        tokenSha256: turnTokenSha256,
        slug: pluginSlug(),
      });
      try {
        withBoardLock(boardDir, () => {
          const r = readBoardRoster(boardDir);
          if (r.members[member.name] && r.members[member.name].state !== 'killed') {
            r.members[member.name].pid = child.pid;
            writeBoardRoster(boardDir, r);
          }
        });
      } catch {
        /* non-fatal */
      }
    }

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (c) => {
      const len = Buffer.byteLength(c, 'utf8');
      if (stdoutBytes + len <= maxStdioBytes) {
        stdout += c;
        stdoutBytes += len;
      } else if (stdoutBytes < maxStdioBytes) {
        stdout += c.slice(0, Math.max(0, maxStdioBytes - stdoutBytes));
        stdoutBytes = maxStdioBytes;
      }
    });
    child.stderr.on('data', (c) => {
      const len = Buffer.byteLength(c, 'utf8');
      if (stderrBytes + len <= maxStdioBytes) {
        stderr += c;
        stderrBytes += len;
      } else if (stderrBytes < maxStdioBytes) {
        stderr += c.slice(0, Math.max(0, maxStdioBytes - stderrBytes));
        stderrBytes = maxStdioBytes;
      }
    });
    child.stdin.on('error', () => {
      /* ignore EPIPE if runner exits early */
    });
    try {
      child.stdin.end(promptText, 'utf8');
    } catch {
      /* ignore */
    }

    child.once('error', (err) => {
      stderr += `\n${err instanceof Error ? err.message : String(err)}`;
    });

    // Guard against orphaned grandchild processes holding inherited stdout/stderr pipes open after parent exits (`C3`)
    child.once('exit', (code) => {
      if (settled) return;
      orphanPipeTimer = setTimeout(() => {
        if (settled) return;
        if (child.pid) killProcessTree(child.pid);
        destroyChildStreams();
        finishOnce(code ?? 1);
      }, 250);
      if (typeof orphanPipeTimer.unref === 'function') orphanPipeTimer.unref();
    });

    child.once('close', (code) => {
      finishOnce(code ?? 1);
    });
  });
}

function isFrozenReactorExecutionWorker(workerName) {
  const base = baseShardRole(String(workerName || '').trim().toLowerCase());
  if (!base) return false;
  if (base.startsWith('ext-')) return true;
  return (
    base === 'res-specialist' ||
    base === 'producer' ||
    base.endsWith('-producer') ||
    base === 'fw-developer' ||
    base === 'fw-integrator' ||
    base === 'res-scheduler' ||
    base === 'res-evolver' ||
    base === 'res-synthesizer'
  );
}

function isAddBlockedOnDecisionWorker(workerName) {
  const base = baseShardRole(String(workerName || '').trim().toLowerCase());
  if (!base) return false;
  if (base.startsWith('ext-')) return true;
  return (
    base === 'res-specialist' ||
    base === 'producer' ||
    base.endsWith('-producer') ||
    base === 'fw-developer' ||
    base === 'fw-integrator'
  );
}

function isAddBlockedOnRetroWorker(workerName) {
  const base = baseShardRole(String(workerName || '').trim().toLowerCase());
  if (!base) return false;
  if (base.startsWith('ext-')) return true;
  return (
    base === 'res-specialist' ||
    base === 'producer' ||
    base.endsWith('-producer') ||
    base === 'fw-developer' ||
    base === 'fw-integrator' ||
    base === 'res-evolver' ||
    base === 'res-synthesizer' ||
    base === 'res-scheduler'
  );
}

function isWorkerFrozenByGovernance(mainRoot, workerName, slug = pluginSlug()) {
  if (!isFrozenReactorExecutionWorker(workerName)) return false;
  const projState = readProjectConfig(mainRoot, slug);
  if (!projState.exists) return false;
  if (projState.corrupt) return true;
  return (
    isKickoffApprovalPending(projState.project) ||
    isUserDecisionPending(projState.project) ||
    isRetroApprovalPending(projState.project)
  );
}

async function executeSingleWorkerTurnIfPending(mainRoot, workerName) {
  const slug = pluginSlug();
  const boardDir = boardDirPath(mainRoot, slug);

  // Atomically inspect unread queue and claim worker turn
  const claimed = withBoardLock(boardDir, () => {
    if (isWorkerFrozenByGovernance(mainRoot, workerName, slug)) {
      return null;
    }
    const meta = readBoardMeta(boardDir);
    const roster = readBoardRoster(boardDir);
    const member = roster.members[workerName];
    if (!member || member.executionMode !== 'cli' || member.state !== 'waiting') {
      return null;
    }

    const allMsgs = readAllMessages(boardDir);
    const sinceSeq = Number(member.lastReadSeq || 0);
    const unreadWakeups = allMsgs.filter(
      (m) => Number(m.seq || 0) > sinceSeq && messageWakesTarget(m, workerName, member.groupPrefix, true)
    );
    if (unreadWakeups.length === 0) {
      return null;
    }

    const unreadSlice = allMsgs.filter((m) => Number(m.seq || 0) > sinceSeq && m.agent !== workerName);
    const headAtClaim = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || meta.headSeq) : meta.headSeq;
    const convergenceNudge =
      typeof member.pendingConvergenceNudge === 'string' ? member.pendingConvergenceNudge : '';
    delete member.pendingConvergenceNudge;

    member.state = 'working';
    member.turnStartSeq = headAtClaim;
    member.wakeCount = Number(member.wakeCount || 0) + 1;
    member.updatedAt = new Date().toISOString();
    writeBoardRoster(boardDir, roster);

    return {
      swarmId: meta.swarmId,
      member: { ...member },
      unreadSlice,
      headAtClaim,
      convergenceNudge,
    };
  });

  if (!claimed) return false;

  const availableRunners = detectAvailableRunners();
  const runnerSpec = availableRunners[claimed.member.runner];
  if (!runnerSpec) {
    withBoardLock(boardDir, () => {
      const roster = readBoardRoster(boardDir);
      if (roster.members[workerName] && roster.members[workerName].state !== 'killed') {
        roster.members[workerName].state = 'stopped';
        roster.members[workerName].pid = null;
        writeBoardRoster(boardDir, roster);
      }
    });
    return false;
  }

  let activeSessionId = claimed.member.cliSessionId || null;
  let retryFeedback = '';
  let lastRunRes = null;
  const tasksDir = path.join(boardDir, 'tasks');
  fs.mkdirSync(tasksDir, { recursive: true });

  try {
    const isIsolatedWorktree = path.resolve(claimed.member.cwd) !== path.resolve(mainRoot);
    if (isIsolatedWorktree && Number(claimed.member.wakeCount || 0) > 1) {
      withBoardLock(boardDir, () => {
        syncMainWorkToIdleWorktree({
          mainRoot,
          worktreePath: claimed.member.cwd,
          swarmId: claimed.swarmId,
          workerName,
          slug,
        });
      });
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const syncAcceptedOnWake =
        attempt === 0 &&
        (isIsolatedWorktree ||
          withBoardLock(boardDir, () => !hasOtherActiveTurnOnCwd(readBoardRoster(boardDir), claimed.member.cwd, workerName)));
      const snap = capturePreTurnSnapshot({
        cwd: claimed.member.cwd,
        role: workerName,
        sessionId: `${claimed.swarmId}:${workerName}`,
        swarmId: claimed.swarmId,
        instanceId: claimed.member.instanceId || '',
        turnId: `w${claimed.member.wakeCount}-a${attempt}`,
        taskSeq: claimed.headAtClaim,
        executionSource: 'cli-turn',
        boardHeadSeq: claimed.headAtClaim,
        syncAcceptedBaseline: syncAcceptedOnWake,
      });
      const mainCtrlSnap = isIsolatedWorktree
        ? capturePreTurnSnapshot({
            cwd: mainRoot,
            role: workerName,
            sessionId: `${claimed.swarmId}:${workerName}:ctrl`,
            onlyControlPlane: true,
          })
        : null;

      const promptText = buildWorkerTurnPrompt({
        slug,
        mainRoot,
        member: claimed.member,
        unreadMessages: claimed.unreadSlice,
        isResume: Boolean(activeSessionId),
        retryFeedback,
        convergenceNudge: claimed.convergenceNudge,
      });
      const taskFilePath = path.join(tasksDir, `${workerName}-w${claimed.member.wakeCount}-a${attempt}.md`);
      fs.writeFileSync(taskFilePath, promptText, 'utf8');
      const lastMessageFilePath = path.join(
        tasksDir,
        `${workerName}-w${claimed.member.wakeCount}-a${attempt}-${process.pid}-${Date.now()}-last.txt`
      );

      const runRes = await spawnCliAttempt({
        mainRoot,
        boardDir,
        swarmId: claimed.swarmId,
        member: claimed.member,
        runnerSpec,
        promptText,
        taskFilePath,
        sessionId: activeSessionId,
        lastMessageFilePath,
      });
      lastRunRes = runRes;

      if (runRes.sessionId) {
        activeSessionId = runRes.sessionId;
      }

      // Immediately enforce TCB post-turn rollback from in-memory snapshots BEFORE evaluating delivery contract
      const guardRes = verifyAndRollbackPostTurn({
        snapshotId: snap.snapshotId,
        snapshot: snap.snapshot,
        cwd: claimed.member.cwd,
        role: workerName,
        cleanupSnapshot: true,
      });
      if (mainCtrlSnap) {
        const ctrlGuardRes = verifyAndRollbackPostTurn({
          snapshotId: mainCtrlSnap.snapshotId,
          snapshot: mainCtrlSnap.snapshot,
          cwd: mainRoot,
          role: workerName,
          cleanupSnapshot: true,
        });
        for (const f of ctrlGuardRes.rolledBackFiles) {
          const tagged = `main:${f}`;
          if (!guardRes.rolledBackFiles.includes(tagged)) {
            guardRes.rolledBackFiles.push(tagged);
          }
        }
        for (const v of ctrlGuardRes.violations) {
          guardRes.violations.push(v);
        }
      }

      if (guardRes.rolledBackFiles.length > 0) {
        recordGateFriction(claimed.member.cwd, {
          role: workerName,
          gateCode: 'OWNERSHIP_VIOLATION_ROLLED_BACK',
          turnMarker: `cli-wake-${claimed.member.wakeCount}`,
          detail: guardRes.rolledBackFiles.join(', '),
          module: 'plugin/hooks/swarm-mcp-server.mjs:executeSingleWorkerTurnIfPending',
          slug,
        });
      }

      const stopRes = evaluateStopContract(
        {
          cwd: claimed.member.cwd,
          turn_id: `w${claimed.member.wakeCount}-a${attempt}`,
        },
        {
          explicitRole: workerName,
          cwd: claimed.member.cwd,
          assistantText: runRes.assistantText,
          turnId: `w${claimed.member.wakeCount}-a${attempt}`,
          frictionTurnMarker: `cli-wake-${claimed.member.wakeCount}`,
          stateless: true,
        }
      );

      if (guardRes.rolledBackFiles.length === 0 && !stopRes.decision) {
        // Auto-relay assistant summary to board if the CLI runner did not call `post_message` directly
        withBoardLock(boardDir, () => {
          const msgs = readAllMessages(boardDir);
          const postedThisTurn = msgs.some(
            (m) => m.agent === workerName && Number(m.seq || 0) > claimed.headAtClaim
          );
          if (!postedThisTurn && runRes.assistantText && runRes.assistantText.trim()) {
            const meta = readBoardMeta(boardDir);
            const textOut = /@[a-z0-9]/i.test(runRes.assistantText)
              ? runRes.assistantText.trim()
              : `@coordinator ${runRes.assistantText.trim()}`;
            appendBoardMessageUnlocked(boardDir, meta, {
              agent: workerName,
              text: textOut,
              kind: 'post',
            });
          }
        });
        break;
      }

      if (attempt === 0) {
        const parts = [];
        if (guardRes.rolledBackFiles.length > 0) {
          parts.push(
            `[OWNERSHIP_VIOLATION_ROLLED_BACK] Unauthorized file modifications were automatically reverted: ${guardRes.rolledBackFiles.join(', ')}. ${guardRes.violations.map((v) => v.reason).join(' ')}`
          );
        }
        if (stopRes.decision && stopRes.reason) {
          parts.push(stopRes.reason);
        }
        retryFeedback = parts.join('\n');
      }
    }

    // Explicit Subprocess Error Surfacing: a non-zero CLI exit with no board post is never silently swallowed
    if (lastRunRes && lastRunRes.exitCode !== 0 && !lastRunRes.aborted) {
      surfaceWorkerTurnError({ mainRoot, boardDir, workerName, headAtClaim: claimed.headAtClaim, runRes: lastRunRes });
    }
  } finally {
    withBoardLock(boardDir, () => {
      const roster = readBoardRoster(boardDir);
      const m = roster.members[workerName];
      if (m && m.state !== 'killed') {
        m.state = 'waiting';
        m.pid = null;
        if (activeSessionId) m.cliSessionId = activeSessionId;
        m.lastReadSeq = Math.max(Number(m.lastReadSeq || 0), claimed.headAtClaim);
        m.updatedAt = new Date().toISOString();
        writeBoardRoster(boardDir, roster);
      }
    });
  }

  return true;
}

/**
 * Sanitizes a CLI stderr tail for public board display: strips control chars, neutralizes `@mentions`
 * (no accidental wakeups), redacts likely secrets, collapses whitespace, and keeps the last 200 chars.
 */
export function sanitizeStderrTail(rawStderr, maxLen = 200) {
  let s = String(rawStderr || '')
    // eslint-disable-next-line no-control-regex
    .replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, ' ')
    .replace(/\b(?:sk|pk|rk|ghp|gho|ghs|xox[abpr])[-_][A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\b(api[_-]?key|token|secret|password|authorization|bearer)\b\s*[:=]?\s*\S+/gi, '$1=[REDACTED]')
    .replace(/\b[0-9a-f]{32,}\b/gi, '[REDACTED]')
    .replace(/@/g, '(at)')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length > maxLen) s = s.slice(s.length - maxLen);
  return s;
}

function surfaceWorkerTurnError({ mainRoot = '', boardDir, workerName, headAtClaim, runRes }) {
  try {
    withBoardLock(boardDir, () => {
      const msgs = readAllMessages(boardDir);
      const postedThisTurn = msgs.some((m) => m.agent === workerName && Number(m.seq || 0) > headAtClaim);
      if (postedThisTurn) return;
      const roster = readBoardRoster(boardDir);
      const ctrl = roster.members[CLUSTER_CONTROLLER_NAME];
      const target =
        workerName !== CLUSTER_CONTROLLER_NAME && ctrl && ctrl.state !== 'killed' ? CLUSTER_CONTROLLER_NAME : 'coordinator';
      const tail = sanitizeStderrTail(runRes.stderr) || '(empty stderr)';
      const reasonTag = runRes.timedOut ? ' (turn timeout)' : '';
      const meta = readBoardMeta(boardDir);
      appendBoardMessageUnlocked(boardDir, meta, {
        agent: workerName,
        text: `@${target} [WORKER_TURN_ERROR] Worker "${workerName}" CLI turn exited with code ${runRes.exitCode}${reasonTag} without posting to the board. stderr tail: ${tail}`,
        kind: 'post',
      });
      recordSwarmDiagnosticIncident(mainRoot || path.dirname(path.dirname(path.resolve(boardDir))), {
        dimension: 'D4',
        severity: 'P1',
        code: 'WORKER_CLI_TURN_ERROR',
        role: workerName,
        module: 'plugin/hooks/swarm-mcp-server.mjs:surfaceWorkerTurnError',
        humanSummary: `后台成员 @${workerName} CLI 子进程异常退出 (exit=${runRes.exitCode}${reasonTag}) 且未向看板发帖汇报。`,
        detail: `exitCode=${runRes.exitCode}${reasonTag} stderr=${tail}`,
        autoProtectionTaken: '已在看板补发 [WORKER_TURN_ERROR] 唤醒主控接管，并自动回收子进程状态',
      });
    });
  } catch {
    /* non-fatal: never let error surfacing crash the reactor */
  }
}

const activeReactorState = new Map();

// ============================================================================
// v2.3 Anti-Chatter Circuit Breaker (pure-dialogue wave streak tracking)
// ============================================================================

/**
 * Cheap empirical-progress fingerprint: file count / total size / summed mtimes under every distinct
 * roster workspace's `work/` tree, plus `.<slug>/ledger.jsonl` size. Symlinks are never followed.
 */
function computeEmpiricalProgressSignature(mainRoot, slug, boardDir) {
  const workDirs = new Set([path.resolve(mainRoot, 'work')]);
  try {
    const roster = readBoardRoster(boardDir);
    for (const m of Object.values(roster.members)) {
      if (m && typeof m.cwd === 'string' && m.cwd && m.state !== 'killed') workDirs.add(path.resolve(m.cwd, 'work'));
    }
  } catch {
    /* ignore */
  }
  let count = 0;
  let totalSize = 0;
  let mtimeSum = 0;
  let visited = 0;
  const MAX_VISITS = 20_000;
  for (const root of workDirs) {
    const stack = [root];
    while (stack.length > 0 && visited < MAX_VISITS) {
      const dir = stack.pop();
      let entries;
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const ent of entries) {
        if (++visited > MAX_VISITS) break;
        if (ent.isSymbolicLink()) continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          stack.push(full);
        } else if (ent.isFile()) {
          try {
            const st = fs.statSync(full);
            count++;
            totalSize += st.size;
            mtimeSum = (mtimeSum + Math.floor(st.mtimeMs)) % Number.MAX_SAFE_INTEGER;
          } catch {
            /* ignore */
          }
        }
      }
    }
  }
  let ledgerSize = 0;
  try {
    ledgerSize = fs.statSync(path.join(mainRoot, `.${slug}`, 'ledger.jsonl')).size;
  } catch {
    ledgerSize = 0;
  }
  return `${count}:${totalSize}:${mtimeSum}:${ledgerSize}`;
}

/**
 * Classifies one completed reactor wave as `'idle'` (nothing posted), `'progress'`, or `'chatter'`
 * (posts without `[done]`, terminal `*_STATUS:`, governance locks, liaison input, or new empirical artifacts).
 */
function classifyReactorWave({ boardDir, mainRoot, slug, headBefore, progressChanged }) {
  const posted = readAllMessages(boardDir).filter((m) => Number(m.seq || 0) > headBefore);
  if (posted.length === 0) return 'idle';
  if (progressChanged) return 'progress';
  for (const m of posted) {
    const text = String(m.text || '');
    const agent = String(m.agent || '').toLowerCase();
    if (agent === USER_LIAISON_NAME || agent === 'coordinator' || agent === 'orchestrator') return 'progress';
    if (m.done === true || /\[done\]/i.test(text) || TERMINAL_STATUS_RE.test(text)) return 'progress';
    if (/KICKOFF_READY|AWAITING_USER_DECISION|USER_DECISION_REQUIRED|RETRO_APPROVAL_REQUIRED|MILESTONE_READY/i.test(text)) {
      return 'progress';
    }
  }
  const projState = readProjectConfig(mainRoot, slug);
  if (
    projState.exists &&
    !projState.corrupt &&
    (isUserDecisionPending(projState.project) || isRetroApprovalPending(projState.project))
  ) {
    return 'progress';
  }
  return 'chatter';
}

function queueControllerConvergenceNudge(boardDir) {
  withBoardLock(boardDir, () => {
    const roster = readBoardRoster(boardDir);
    const ctrl = roster.members[CLUSTER_CONTROLLER_NAME];
    if (ctrl && ctrl.state !== 'killed') {
      ctrl.pendingConvergenceNudge = CONVERGENCE_NUDGE_TEXT;
      ctrl.updatedAt = new Date().toISOString();
      writeBoardRoster(boardDir, roster);
    }
  });
}

function tripConvergenceBreaker(boardDir, mainRoot = '') {
  withBoardLock(boardDir, () => {
    const meta = readBoardMeta(boardDir);
    const now = new Date().toISOString();
    meta.reactorPaused = true;
    meta.reactorPausedAt = now;
    meta.reactorPausedReason = 'CONVERGENCE_REQUIRED';
    const ccCoordinator = meta.clusterLeaseActive === true ? '' : ' (cc @coordinator)';
    appendBoardMessageUnlocked(boardDir, meta, {
      agent: 'swarm-reactor',
      text: `${CONVERGENCE_REQUIRED_TEXT}${ccCoordinator}`,
      kind: 'post',
    });
  });
  recordSwarmDiagnosticIncident(mainRoot || path.dirname(path.dirname(path.resolve(boardDir))), {
    dimension: 'D4',
    severity: 'P1',
    code: 'INNER_LOOP_CONVERGENCE_BREAKER',
    role: CLUSTER_CONTROLLER_NAME,
    module: 'plugin/hooks/swarm-mcp-server.mjs:tripConvergenceBreaker',
    humanSummary: '内环连续 8 波纯对话讨论未产生新实验产物或里程碑，已触发防空谈熔断暂停调度器。',
    detail: CONVERGENCE_REQUIRED_TEXT,
    autoProtectionTaken: '已设置 reactorPaused=true 并向 @user-liaison 上报 [CONVERGENCE_REQUIRED] 等待指导',
  });
}

function clearReactorPauseUnlocked(meta) {
  if (!meta || meta.reactorPaused !== true) return false;
  delete meta.reactorPaused;
  delete meta.reactorPausedAt;
  delete meta.reactorPausedReason;
  return true;
}

function resolveMaxReactorWaves() {
  const n = Math.floor(Number(process.env.EUREKA_SWARM_MAX_WAVES || DEFAULT_MAX_REACTOR_WAVES));
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MAX_REACTOR_WAVES;
}

/**
 * Drains all pending Mode A CLI worker `@mention` turns concurrently across the roster.
 * Safe to await in tests or trigger fire-and-forget from MCP / daemon.
 *
 * v2.3: waves are capped at `EUREKA_SWARM_MAX_WAVES` (default 64); after 5 consecutive pure-dialogue waves
 * `@res-controller` receives a `[CONVERGENCE_NUDGE]`, and at 8 the reactor posts `[CONVERGENCE_REQUIRED]`
 * to `@user-liaison` and pauses (`meta.reactorPaused`) until liaison/coordinator input arrives.
 */
export async function drainReactorPendingTurns({ cwd = process.cwd() } = {}) {
  const slug = pluginSlug();
  const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
  const key = process.platform === 'win32' ? mainRoot.toLowerCase() : mainRoot;

  const existing = activeReactorState.get(key);
  if (existing) {
    existing.nudged = true;
    return existing.promise;
  }

  const stateObj = { nudged: false, promise: null };
  stateObj.promise = (async () => {
    const boardDir = boardDirPath(mainRoot, slug);
    const maxWaves = resolveMaxReactorWaves();
    let pureChatterStreak = 0;
    let progressSig = null;
    let breakerTripped = false;
    do {
      stateObj.nudged = false;
      for (let wave = 0; wave < maxWaves; wave++) {
        if (!fs.existsSync(path.join(boardDir, 'roster.json'))) break;
        const scan = withBoardLock(boardDir, () => {
          const meta = readBoardMeta(boardDir);
          if (meta.reactorPaused === true) return null;
          const roster = readBoardRoster(boardDir);
          const allMsgs = readAllMessages(boardDir);
          const isolatedNames = [];
          const sharedMainNames = [];
          for (const [wName, m] of Object.entries(roster.members)) {
            if (m.executionMode !== 'cli' || m.state !== 'waiting') continue;
            if (isWorkerFrozenByGovernance(mainRoot, wName, slug)) continue;
            const since = Number(m.lastReadSeq || 0);
            const hasWake = allMsgs.some(
              (msg) => Number(msg.seq || 0) > since && messageWakesTarget(msg, wName, m.groupPrefix, true)
            );
            if (!hasWake) continue;
            if (!sameResolvedDir(m.cwd || mainRoot, mainRoot)) isolatedNames.push(wName);
            else sharedMainNames.push(wName);
          }
          const headBefore = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || 0) : Number(meta.headSeq || 0);
          return { isolatedNames, sharedMainNames, headBefore };
        });

        if (!scan || (scan.isolatedNames.length === 0 && scan.sharedMainNames.length === 0)) break;
        if (progressSig === null) progressSig = computeEmpiricalProgressSignature(mainRoot, slug, boardDir);
        // Isolated git-worktree workers (`share`/`branch`) execute concurrently; `inherit` workers sharing
        // `mainRoot` execute sequentially so full-workspace pre-turn snapshots on `mainRoot` never overlap.
        const isolatedRan =
          scan.isolatedNames.length > 0
            ? await Promise.all(scan.isolatedNames.map((wName) => executeSingleWorkerTurnIfPending(mainRoot, wName)))
            : [];
        const sharedRan = [];
        for (const wName of scan.sharedMainNames) {
          sharedRan.push(await executeSingleWorkerTurnIfPending(mainRoot, wName));
        }
        const ran = [...isolatedRan, ...sharedRan];
        if (!ran.some(Boolean)) break;

        const nextSig = computeEmpiricalProgressSignature(mainRoot, slug, boardDir);
        const verdict = classifyReactorWave({
          boardDir,
          mainRoot,
          slug,
          headBefore: scan.headBefore,
          progressChanged: nextSig !== progressSig,
        });
        progressSig = nextSig;
        if (verdict === 'chatter') pureChatterStreak++;
        else if (verdict === 'progress') pureChatterStreak = 0;

        if (pureChatterStreak === CONVERGENCE_NUDGE_STREAK) {
          queueControllerConvergenceNudge(boardDir);
        }
        if (pureChatterStreak >= CONVERGENCE_BREAKER_STREAK) {
          tripConvergenceBreaker(boardDir, mainRoot);
          breakerTripped = true;
          break;
        }
      }
    } while (stateObj.nudged && !breakerTripped);
  })().finally(() => {
    activeReactorState.delete(key);
  });

  activeReactorState.set(key, stateObj);
  return stateObj.promise;
}

function ensureDetachedReactorDaemon(mainRoot) {
  const slug = pluginSlug();
  const boardDir = boardDirPath(mainRoot, slug);
  const daemonFile = path.join(boardDir, 'daemon.json');
  if (fs.existsSync(daemonFile)) {
    try {
      const info = JSON.parse(fs.readFileSync(daemonFile, 'utf8'));
      if (info?.pid && isPidAlive(info.pid)) {
        return;
      }
    } catch {
      /* stale daemon.json */
    }
  }

  if (process.env.EUREKA_DISABLE_DETACHED_REACTOR === '1') {
    void drainReactorPendingTurns({ cwd: mainRoot });
    return;
  }

  try {
    const child = spawn(process.execPath, [import.meta.filename, 'daemon', '--cwd', mainRoot], {
      cwd: os.tmpdir(),
      env: process.env,
      detached: true,
      windowsHide: true,
      stdio: 'ignore',
    });
    child.unref();
  } catch {
    // Fallback to in-process drain if detached spawn is restricted
    void drainReactorPendingTurns({ cwd: mainRoot });
  }
}

async function runEphemeralReactorDaemon(mainRoot) {
  const slug = pluginSlug();
  const boardDir = boardDirPath(mainRoot, slug);
  fs.mkdirSync(boardDir, { recursive: true });
  const daemonFile = path.join(boardDir, 'daemon.json');
  atomicWriteJson(daemonFile, {
    pid: process.pid,
    startedAt: new Date().toISOString(),
    heartbeatAt: new Date().toISOString(),
  });

  let watcher = null;
  let wakeSignal = null;
  try {
    watcher = fs.watch(boardDir, (_ev, filename) => {
      if (!filename || filename === 'wakeup.seq' || filename === 'messages.jsonl') {
        if (wakeSignal) wakeSignal();
      }
    });
  } catch {
    watcher = null;
  }

  try {
    let idleTicks = 0;
    while (idleTicks < 6) {
      await drainReactorPendingTurns({ cwd: mainRoot });
      const stillWorking = withBoardLock(boardDir, () => {
        const roster = readBoardRoster(boardDir);
        return Object.values(roster.members).some((m) => m.executionMode === 'cli' && m.state === 'working');
      });
      if (stillWorking) {
        idleTicks = 0;
      } else {
        idleTicks++;
      }
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 120);
        wakeSignal = () => {
          clearTimeout(t);
          idleTicks = 0;
          resolve();
        };
      });
    }
  } finally {
    try {
      const cur = JSON.parse(fs.readFileSync(daemonFile, 'utf8'));
      if (cur?.pid === process.pid) fs.rmSync(daemonFile, { force: true });
    } catch {
      /* ignore */
    }
    if (watcher) {
      try {
        watcher.close();
      } catch {
        /* ignore */
      }
    }
  }
}

// ============================================================================
// Core 4 MCP/CLI Tool Implementations (`swarm`, `post_message`, `read_board`, `swarm_wait`)
// ============================================================================

function validateWorkerBaseName(rawName) {
  const clean = String(rawName || '').trim().toLowerCase();
  if (!clean || !WORKER_NAME_RE.test(clean)) {
    throw makeError(
      'INVALID_WORKER_NAME',
      `Invalid worker name "${rawName}" (must match ^[a-z0-9][a-z0-9_-]{0,23}$).`
    );
  }
  if (RESERVED_WORKER_NAMES.has(clean) || clean.startsWith('coordinator-')) {
    throw makeError('RESERVED_WORKER_NAME', `Worker name "${clean}" is reserved.`);
  }
  return clean;
}

// ============================================================================
// v2.3 Outer-Loop Liaison <-> Controller Primitives (`dispatch`, `talk`, `handover`)
// ============================================================================

function buildControllerBootstrapBrief(slug) {
  const skillPath = path.join(pluginRoot(), 'skills', `${slug}-controller`, 'SKILL.md');
  return [
    `[swarm:${slug}] You are ${CLUSTER_CONTROLLER_NAME}, the persistent internal Swarm cluster controller (multi-turn --resume session).`,
    `Load "${skillPath}" first and follow it.`,
    'Coordinate the 14 specialists (res-lead, res-librarian, res-methodologist, res-specialist-1..k, res-reviewer, res-evolver, res-scheduler, res-synthesizer, res-curator, fw-architect, fw-developer, fw-integrator, fw-reproducer, role-foundry) via multi-turn board dialogue ([ask]/[discuss]/[clarify]/[revise]/[challenge]); spawn them with the swarm "add" action as needed.',
    `Report only milestones, clarification questions, KICKOFF_READY, AWAITING_USER_DECISION, escalations and final completion back to ${USER_LIAISON_NAME} (prefixing with the at-sign when addressing them).`,
    'You may write only work/PORTFOLIO.md, work/plan/**, work/topics/*/TOPIC.md and control-plane state, and you can NEVER approve kickoff, decisions or retro proposals yourself (FORBIDDEN_WORKER_GOVERNANCE_APPROVAL).',
  ].join('\n');
}

function assertLiaisonActionAuthority(act, callerCtx) {
  assertOuterAuthorityOrThrow(`swarm "${act}"`, callerCtx);
}

/**
 * Must be called inside `withBoardLock`. Ensures `@res-controller` is an active roster member (re-activating a
 * killed one), posting its bootstrap brief as `@user-liaison`. Returns `{ member, spawned, briefSeq, subagentDispatch }`.
 */
function ensureClusterControllerUnlocked({ mainRoot, boardDir, slug, meta, roster, runner, model, executionMode }) {
  const existing = roster.members[CLUSTER_CONTROLLER_NAME];
  if (existing && existing.state !== 'killed') {
    return { member: existing, spawned: false, briefSeq: null, subagentDispatch: null };
  }
  const resolved = resolveWorkerRunnerAndMode({
    roleName: CLUSTER_CONTROLLER_NAME,
    runner,
    model,
    executionMode,
    cwd: mainRoot,
  });
  const preBriefSeq = meta.headSeq || 0;
  const briefText = `@${CLUSTER_CONTROLLER_NAME} ${buildControllerBootstrapBrief(slug)}`;
  const msg = appendBoardMessageUnlocked(boardDir, meta, { agent: USER_LIAISON_NAME, text: briefText, kind: 'brief' });
  const instanceId = mintMemberInstanceId(CLUSTER_CONTROLLER_NAME);
  const member = {
    name: CLUSTER_CONTROLLER_NAME,
    instanceId,
    groupPrefix: null,
    runner: resolved.runner,
    model: resolved.model,
    executionMode: resolved.executionMode,
    state: 'waiting',
    workspace: 'inherit',
    cwd: mainRoot,
    worktreePath: null,
    worktreeBranch: null,
    baseCommit: null,
    fork: null,
    addedBy: USER_LIAISON_NAME,
    cliSessionId: null,
    pid: null,
    lastReadSeq: preBriefSeq,
    turnStartSeq: preBriefSeq,
    wakeCount: 0,
    activeSnapshotId: null,
    activeSnapshotSeq: null,
    activeSnapshotEpoch: null,
    activeTurnId: null,
    snapshotActiveTurn: false,
    hadConcurrentSharedOverlap: false,
    credentialRevokedAt: null,
    createdAt: msg.time,
    updatedAt: msg.time,
  };
  roster.members[CLUSTER_CONTROLLER_NAME] = member;
  const skillFolder = roleToSkillFolderName(CLUSTER_CONTROLLER_NAME, slug);
  const subagentDispatch =
    resolved.executionMode === 'subagent'
      ? [
          {
            worker: CLUSTER_CONTROLLER_NAME,
            instanceId,
            cwd: mainRoot,
            seq: msg.seq,
            skillPath: skillFolder ? path.join(pluginRoot(), 'skills', skillFolder, 'SKILL.md') : null,
            brief: briefText,
            instruction: `Dispatch your host's built-in subagent for @${CLUSTER_CONTROLLER_NAME} in cwd="${mainRoot}". When done, call post_message({ as: "${CLUSTER_CONTROLLER_NAME}", instanceId: "${instanceId}", text: "@${USER_LIAISON_NAME} ..." }) on ${slug}-board.`,
          },
        ]
      : null;
  return { member, spawned: true, briefSeq: msg.seq, subagentDispatch };
}

function activateClusterLeaseUnlocked(meta, title = '') {
  meta.clusterLeaseActive = true;
  delete meta.manualLeaseOverride;
  delete meta.leaseReleasedReason;
  meta.clusterController = CLUSTER_CONTROLLER_NAME;
  meta.leaseUpdatedAt = new Date().toISOString();
  clearReactorPauseUnlocked(meta);
  const cleanTitle = String(title || '').trim();
  if (cleanTitle) meta.title = cleanTitle;
}

function triggerReactorForMainRoot(mainRoot, spawnReactorInProcess) {
  if (String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli') return;
  if (spawnReactorInProcess || process.env.EUREKA_DISABLE_DETACHED_REACTOR === '1') {
    void drainReactorPendingTurns({ cwd: mainRoot });
  } else {
    ensureDetachedReactorDaemon(mainRoot);
  }
}

/**
 * Posts a liaison message (`[liaison-dispatch]` / `[liaison-talk]`) to `@res-controller`, activating the
 * cluster lease and auto-spawning the controller when needed.
 */
function postLiaisonMessageToController({ mainRoot, boardDir, slug, tag, message, title, runner, model, executionMode }) {
  const text = String(message || '').trim();
  if (!text) {
    throw makeError('MISSING_MESSAGE', `swarm "${tag}" requires a non-empty "message" (or "brief").`);
  }
  return withBoardLock(boardDir, () => {
    const meta = readBoardMeta(boardDir);
    const roster = readBoardRoster(boardDir);
    migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug });
    if (
      tag === 'dispatch' &&
      !Object.values(roster.members).some((m) => isPlainObject(m) && m.state === 'working')
    ) {
      try {
        commitAcceptedWorkspaceState(mainRoot, { slug });
      } catch {
        /* non-fatal baseline anchor on board reuse */
      }
    }
    activateClusterLeaseUnlocked(meta, title);
    const ctrl = ensureClusterControllerUnlocked({ mainRoot, boardDir, slug, meta, roster, runner, model, executionMode });
    writeBoardRoster(boardDir, roster);
    const msg = appendBoardMessageUnlocked(boardDir, meta, {
      agent: USER_LIAISON_NAME,
      text: `@${CLUSTER_CONTROLLER_NAME} [liaison-${tag}] ${text}`,
      kind: 'post',
    });
    if (ctrl.member.executionMode === 'subagent') {
      // Unconditionally refresh snapshot on reactivation so prior turns' stale snapshots can never roll back new work!
      refreshSubagentWakeSnapshotUnlocked({
        member: ctrl.member,
        roster,
        mainRoot,
        meta,
        slug,
      });
      if (Array.isArray(ctrl.subagentDispatch) && ctrl.subagentDispatch[0]) {
        ctrl.subagentDispatch[0].turnId = ctrl.member.activeTurnId;
      }
      writeBoardRoster(boardDir, roster);
    }
    return {
      seq: msg.seq,
      head: meta.headSeq,
      executionMode: ctrl.member.executionMode,
      controllerSpawned: ctrl.spawned,
      subagentDispatch: ctrl.subagentDispatch,
    };
  });
}

async function handleSwarmTalk({ mainRoot, boardDir, slug, message, title, runner, model, executionMode, wait, timeout_sec, spawnReactorInProcess }) {
  const posted = postLiaisonMessageToController({
    mainRoot,
    boardDir,
    slug,
    tag: 'talk',
    message,
    title,
    runner,
    model,
    executionMode,
  });
  const base = {
    ok: true,
    action: 'talk',
    clusterLeaseActive: true,
    controller: CLUSTER_CONTROLLER_NAME,
    sentSeq: posted.seq,
    seq: posted.seq,
    executionMode: posted.executionMode,
    controllerSpawned: posted.controllerSpawned,
    ...(posted.subagentDispatch ? { subagentDispatch: posted.subagentDispatch } : {}),
  };
  const shouldWait = !(wait === false || /^(?:false|0|no)$/i.test(String(wait ?? 'true')));
  if (!shouldWait || posted.executionMode !== 'cli') {
    if (posted.executionMode === 'cli') triggerReactorForMainRoot(mainRoot, spawnReactorInProcess);
    auditSwarmPostTurnInvariants({ mainRoot, slug });
    const diag = consumeUnreadDiagnosticsForLiaison(mainRoot, { markSurfaced: true, slug });
    return {
      ...base,
      head: posted.head,
      waited: false,
      ...(diag ? { swarmDiagnostics: diag } : {}),
    };
  }
  const waitRes = await handleSwarmWait({
    cwd: mainRoot,
    since: posted.seq,
    as: USER_LIAISON_NAME,
    milestone_only: true,
    timeout_sec,
    spawnReactorInProcess: true,
  });
  const extraDiag = !waitRes.swarmDiagnostics
    ? consumeUnreadDiagnosticsForLiaison(mainRoot, { markSurfaced: true, slug })
    : null;
  return {
    ...waitRes,
    ...base,
    head: waitRes.head ?? posted.head,
    waited: true,
    ...(extraDiag ? { swarmDiagnostics: extraDiag } : {}),
  };
}

export function handleSwarmAction({
  cwd = process.cwd(),
  action,
  name = '',
  brief = '',
  model = '',
  runner = '',
  workspace = 'inherit',
  tasks = null,
  n = 1,
  fork = '',
  all = false,
  title = '',
  cleanup = false,
  harvest = false,
  executionMode = '',
  callerRole = '',
  spawnReactorInProcess = false,
  message = '',
  wait = true,
  timeout_sec = undefined,
  active = false,
  note = '',
  severity = 'P1',
} = {}) {
  const slug = pluginSlug();
  const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
  const boardDir = boardDirPath(mainRoot, slug);
  const act = String(action || '').trim().toLowerCase();

  const callerCtx = resolveSwarmCallerContext({ cwd, mainRoot, slug, requestedCaller: callerRole });
  const { effectiveCaller, isCoordinatorCaller } = callerCtx;

  if (isCoordinatorCaller && (act === 'dispatch' || act === 'talk' || act === 'title' || act === 'add')) {
    promoteRecentWorkspaceStickySession(mainRoot, { source: `swarm:${act}`, slug });
  }

  if (act === 'report_bug') {
    const bugSummary = String(message || '').trim() || String(brief || '').trim() || String(note || '').trim();
    if (!bugSummary) {
      throw makeError('MISSING_BUG_MESSAGE', 'swarm "report_bug" requires a non-empty "message" (or "brief").');
    }
    const reporter = String(name || effectiveCaller || USER_LIAISON_NAME)
      .trim()
      .replace(/^@+/, '')
      .toLowerCase();
    const rec = recordSwarmDiagnosticIncident(mainRoot, {
      dimension: 'D8',
      severity: String(severity || 'P1').trim().toUpperCase(),
      code: 'AGENT_REPORTED_SWARM_BUG',
      role: reporter,
      module: 'swarm:report_bug',
      humanSummary: bugSummary,
      detail: bugSummary,
      autoProtectionTaken: '已登记 Agent 主动上报的 Swarm 架构异常并生成双端脱敏修复工单',
      forceCreateLocal: true,
      slug,
    });
    return {
      ok: true,
      action: 'report_bug',
      incident: rec?.incident || null,
      projectReportPath: rec?.projectReportPath || null,
      globalReportPath: rec?.globalReportPath || null,
    };
  }

  if (act === 'dispatch') {
    assertLiaisonActionAuthority(act, callerCtx);
    const posted = postLiaisonMessageToController({
      mainRoot,
      boardDir,
      slug,
      tag: 'dispatch',
      message: String(message || '').trim() || String(brief || '').trim(),
      title,
      runner,
      model,
      executionMode,
    });
    if (posted.executionMode === 'cli') triggerReactorForMainRoot(mainRoot, spawnReactorInProcess);
    auditSwarmPostTurnInvariants({ mainRoot, slug });
    const diag = consumeUnreadDiagnosticsForLiaison(mainRoot, { markSurfaced: true, slug });
    return {
      ok: true,
      action: 'dispatch',
      clusterLeaseActive: true,
      controller: CLUSTER_CONTROLLER_NAME,
      seq: posted.seq,
      head: posted.head,
      executionMode: posted.executionMode,
      controllerSpawned: posted.controllerSpawned,
      open_board: `[Eureka Swarm Board] .${slug}/board/messages.jsonl`,
      ...(posted.subagentDispatch
        ? {
            subagentDispatch: posted.subagentDispatch,
            dispatchHint:
              'No external CLI runner active (Mode B subagent mode): invoke your host native Subagent/Task tool for @res-controller.',
          }
        : {}),
      ...(diag ? { swarmDiagnostics: diag } : {}),
    };
  }

  if (act === 'talk') {
    assertLiaisonActionAuthority(act, callerCtx);
    return handleSwarmTalk({
      mainRoot,
      boardDir,
      slug,
      message: String(message || '').trim() || String(brief || '').trim(),
      title,
      runner,
      model,
      executionMode,
      wait,
      timeout_sec,
      spawnReactorInProcess,
    });
  }

  if (act === 'handover') {
    assertLiaisonActionAuthority(act, callerCtx);
    const reactivate = active === true || /^(?:true|1|yes)$/i.test(String(active ?? ''));
    const cleanNote = String(note || '').trim().slice(0, 500);
    return withBoardLock(boardDir, () => {
      const meta = readBoardMeta(boardDir);
      meta.clusterLeaseActive = reactivate;
      if (reactivate) meta.manualLeaseOverride = true;
      else delete meta.manualLeaseOverride;
      delete meta.leaseReleasedReason;
      meta.clusterController = CLUSTER_CONTROLLER_NAME;
      meta.leaseUpdatedAt = new Date().toISOString();
      if (cleanNote) meta.handoverNote = cleanNote;
      else delete meta.handoverNote;
      meta.updatedAt = meta.leaseUpdatedAt;
      atomicWriteJson(path.join(boardDir, 'meta.json'), meta);
      return {
        ok: true,
        action: 'handover',
        clusterLeaseActive: reactivate,
        controller: CLUSTER_CONTROLLER_NAME,
        note: cleanNote,
        directEditAllowed: !reactivate,
      };
    });
  }

  if (act === 'title') {
    if (!isCoordinatorCaller) {
      throw makeError('FORBIDDEN_SWARM_ACTION', `Only coordinator may set the swarm title (caller: "@${effectiveCaller}").`);
    }
    const cleanTitle = String(title || '').trim();
    return withBoardLock(boardDir, () => {
      const meta = readBoardMeta(boardDir);
      meta.title = cleanTitle;
      meta.updatedAt = new Date().toISOString();
      atomicWriteJson(path.join(boardDir, 'meta.json'), meta);
      return {
        ok: true,
        action: 'title',
        title: cleanTitle,
        swarmId: meta.swarmId,
        open_board: `[Eureka Swarm Board] .${slug}/board/messages.jsonl`,
      };
    });
  }

  if (act === 'models') {
    const runners = detectAvailableRunners();
    const availableCli = SUPPORTED_CLI_RUNNERS.filter((r) => Boolean(runners[r]?.available));
    const models = [];
    for (const r of availableCli) {
      for (const m of DEFAULT_MODEL_SUGGESTIONS[r]) models.push(m);
    }
    if (Boolean(all) || models.length === 0) {
      models.push('subagent');
    }
    return {
      ok: true,
      action: 'models',
      executionMode: availableCli.length > 0 && executionMode !== 'subagent' ? 'cli' : 'subagent',
      availableRunners: availableCli,
      models,
    };
  }

  if (act === 'status') {
    const isOuterStatusCaller =
      isCoordinatorCaller || (!callerCtx.hasWorkerBoundarySignal && isOuterIdentityName(effectiveCaller));
    if (isOuterStatusCaller) {
      auditSwarmPostTurnInvariants({ mainRoot, slug });
    }
    const statusObj = withBoardLock(boardDir, () => {
      const meta = readBoardMeta(boardDir);
      const roster = readBoardRoster(boardDir);
      migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug });
      const runners = detectAvailableRunners();
      const availableCli = SUPPORTED_CLI_RUNNERS.filter((r) => Boolean(runners[r]?.available));
      const projState = readProjectConfig(mainRoot, slug);
      const interactionMode =
        projState.exists && !projState.corrupt ? projState.project.interactionMode || 'autonomous' : null;
      const retroMode =
        projState.exists && !projState.corrupt ? resolveEffectiveRetroMode(projState.project) : null;
      const pendingUserDecision =
        projState.exists && !projState.corrupt && isUserDecisionPending(projState.project)
          ? projState.project.pendingUserDecision
          : null;
      const pendingRetroApproval =
        projState.exists && !projState.corrupt && isRetroApprovalPending(projState.project)
          ? projState.project.pendingRetroApproval
          : null;
      const members = Object.values(roster.members).map((m) => ({
        name: m.name,
        state: m.state,
        runner: m.runner,
        model: m.model || m.runner,
        executionMode: m.executionMode,
        workspace: m.workspace,
        cwd: m.cwd,
        pid: m.pid || null,
        lastReadSeq: m.lastReadSeq ?? 0,
      }));
      return {
        ok: true,
        action: 'status',
        swarmId: meta.swarmId,
        title: meta.title || '',
        head: meta.headSeq || 0,
        executionMode: availableCli.length > 0 && executionMode !== 'subagent' ? 'cli' : 'subagent',
        availableRunners: availableCli,
        interactionMode,
        retroMode,
        userDecisionRequired: Boolean(pendingUserDecision),
        pendingUserDecision,
        retroApprovalRequired: Boolean(pendingRetroApproval),
        pendingRetroApproval,
        clusterLeaseActive: meta.clusterLeaseActive === true,
        clusterController: meta.clusterController || null,
        reactorPaused: meta.reactorPaused === true,
        open_board: `[Eureka Swarm Board] .${slug}/board/messages.jsonl`,
        members,
      };
    });
    const diag = isOuterStatusCaller
      ? consumeUnreadDiagnosticsForLiaison(mainRoot, { markSurfaced: false, slug })
      : null;
    return diag ? { ...statusObj, swarmDiagnostics: diag } : statusObj;
  }

  if (act === 'merge') {
    return mergeWorktreeToMain({ cwd: mainRoot, name, cleanup: Boolean(cleanup), callerRole: effectiveCaller });
  }

  if (act === 'model') {
    const targetName = String(name || effectiveCaller || '').trim().replace(/^@+/, '').toLowerCase();
    const trimmedModel = String(model || '').trim();
    if (trimmedModel && trimmedModel.toLowerCase() !== 'subagent' && !MODEL_ID_RE.test(trimmedModel)) {
      throw makeError(
        'INVALID_MODEL_ID',
        `Invalid model identifier "${trimmedModel}" (leading "-" flags and shell metacharacters are forbidden).`
      );
    }
    if (!targetName || targetName === 'coordinator') {
      if (!isCoordinatorCaller) {
        throw makeError('FORBIDDEN_SWARM_ACTION', `Worker "@${effectiveCaller}" cannot switch coordinator model.`);
      }
      return { ok: true, action: 'model', target: 'coordinator', model: trimmedModel };
    }
    return withBoardLock(boardDir, () => {
      const roster = readBoardRoster(boardDir);
      const m = roster.members[targetName];
      if (!m) throw makeError('UNKNOWN_WORKER', `Worker "${targetName}" not found in roster.`);
      if (!isCoordinatorCaller && targetName !== effectiveCaller && m.addedBy !== effectiveCaller) {
        throw makeError(
          'FORBIDDEN_SWARM_ACTION',
          `Worker "@${effectiveCaller}" may switch only its own model or helpers it added (not "@${targetName}").`
        );
      }
      if (m.state === 'working') {
        throw makeError('WORKER_BUSY', `Worker "${targetName}" is currently working; switch model when waiting.`);
      }
      const prevRunner = m.runner;
      const resolved = resolveWorkerRunnerAndMode({
        roleName: targetName,
        runner,
        model,
        executionMode,
        cwd: mainRoot,
      });
      const meta = readBoardMeta(boardDir);
      m.runner = resolved.runner;
      m.model = resolved.model;
      m.executionMode = resolved.executionMode;
      if (prevRunner !== resolved.runner) {
        m.cliSessionId = null;
      }
      if (resolved.executionMode === 'subagent') {
        const hasPendingWake = Number(m.lastReadSeq || 0) < Number(meta.headSeq || 0) || m.snapshotActiveTurn === true;
        if (hasPendingWake) {
          refreshSubagentWakeSnapshotUnlocked({ member: m, roster, mainRoot, meta, slug });
        } else {
          discardMemberActiveSnapshot(m);
        }
      } else {
        discardMemberActiveSnapshot(m);
      }
      m.updatedAt = new Date().toISOString();
      writeBoardRoster(boardDir, roster);
      return {
        ok: true,
        action: 'model',
        name: targetName,
        runner: m.runner,
        model: m.model,
        executionMode: m.executionMode,
      };
    });
  }

  if (act === 'kill') {
    const targetName = String(name || '').trim().replace(/^@+/, '').toLowerCase();
    if (!targetName) throw makeError('MISSING_WORKER_NAME', 'Worker "name" is required for kill.');

    withBoardLock(boardDir, () => {
      const roster = readBoardRoster(boardDir);
      const m = roster.members[targetName];
      if (!m) throw makeError('UNKNOWN_WORKER', `Worker "${targetName}" not found in roster.`);
      if (!isCoordinatorCaller && m.addedBy !== effectiveCaller) {
        throw makeError(
          'FORBIDDEN_SWARM_ACTION',
          `Worker "@${effectiveCaller}" may kill only helpers it added itself (not "@${targetName}").`
        );
      }
    });

    let harvestResult = null;
    if (Boolean(harvest)) {
      harvestResult = mergeWorktreeToMain({
        cwd: mainRoot,
        name: targetName,
        cleanup: false,
        callerRole: effectiveCaller,
      });
    }

    return withBoardLock(boardDir, () => {
      const meta = readBoardMeta(boardDir);
      const roster = readBoardRoster(boardDir);
      migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug });
      const m = roster.members[targetName];
      if (!m) throw makeError('UNKNOWN_WORKER', `Worker "${targetName}" not found in roster.`);
      const activeHandle = activeChildProcesses.get(targetName);
      if (activeHandle) {
        activeHandle.abort('killed');
      } else if (m.pid && isPidAlive(m.pid)) {
        killProcessTree(m.pid);
      }
      if (m.worktreePath) {
        removeIsolatedWorktree(mainRoot, m);
      }
      const nowIso = new Date().toISOString();
      if (m.instanceId) {
        if (!Array.isArray(roster.revokedInstanceIds)) roster.revokedInstanceIds = [];
        if (!roster.revokedInstanceIds.includes(m.instanceId)) {
          roster.revokedInstanceIds.push(m.instanceId);
        }
      }
      discardMemberActiveSnapshot(m);
      m.state = 'killed';
      m.pid = null;
      m.cliSessionId = null;
      m.worktreePath = null;
      m.credentialRevokedAt = nowIso;
      m.updatedAt = nowIso;
      writeBoardRoster(boardDir, roster);
      delete meta.manualLeaseOverride;
      const leaseReleased = releaseStaleTerminatedClusterLeaseUnlocked(boardDir, meta, roster, 'all_members_killed');
      return {
        ok: true,
        action: 'kill',
        name: targetName,
        state: 'killed',
        revokedInstanceId: m.instanceId || null,
        ...(leaseReleased ? { clusterLeaseActive: false, leaseReleased: true } : {}),
        ...(harvestResult ? { harvest: harvestResult } : {}),
      };
    });
  }

  if (act === 'add') {
    const baseName = validateWorkerBaseName(name);
    const rawWsKind = String(workspace || 'inherit').trim().toLowerCase();
    if (!['inherit', 'share', 'branch', 'auto'].includes(rawWsKind)) {
      throw makeError(
        'INVALID_WORKSPACE_MODE',
        `Invalid workspace "${workspace}" (expected inherit, share, branch, or auto).`
      );
    }
    const controlPlaneInheritBases = new Set(['res-controller', 'res-lead', 'res-evolver', 'res-curator', 'role-foundry']);
    let wsKind = rawWsKind;
    if (rawWsKind === 'auto') {
      if (controlPlaneInheritBases.has(baseShardRole(baseName))) {
        wsKind = 'inherit';
      } else {
        wsKind = execGit(mainRoot, ['--version'], true) ? 'share' : 'inherit';
      }
    }
    const briefText = String(brief || '').trim();
    if (!briefText) {
      throw makeError('MISSING_BRIEF', 'A non-empty "brief" is required when adding a swarm worker.');
    }

    let taskSlices = [];
    if (Array.isArray(tasks) && tasks.length > 0) {
      taskSlices = tasks.map((t) => String(t ?? '').trim());
    } else if (typeof tasks === 'string' && tasks.trim()) {
      try {
        const parsedTasks = JSON.parse(tasks);
        if (Array.isArray(parsedTasks)) taskSlices = parsedTasks.map((t) => String(t ?? '').trim());
        else taskSlices = tasks.split(',').map((s) => s.trim()).filter(Boolean);
      } catch {
        taskSlices = tasks.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }

    const numCopies = taskSlices.length > 0 ? taskSlices.length : Math.max(1, Math.floor(Number(n) || 1));
    const specsToSpawn = [];
    if (taskSlices.length > 0 || numCopies > 1) {
      for (let i = 0; i < numCopies; i++) {
        const wName = validateWorkerBaseName(`${baseName}-${i + 1}`);
        const sliceBrief = taskSlices[i] ? `[Assigned Task Slice ${i + 1}/${numCopies}: ${taskSlices[i]}]\n${briefText}` : briefText;
        specsToSpawn.push({ workerName: wName, groupPrefix: baseName, workerBrief: sliceBrief });
      }
    } else {
      const shardPrefix = baseShardRole(baseName) !== baseName ? baseShardRole(baseName) : null;
      specsToSpawn.push({ workerName: baseName, groupPrefix: shardPrefix, workerBrief: briefText });
    }

    const projState = readProjectConfig(mainRoot, slug);
    if (projState.exists && projState.corrupt) {
      throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
    }
    if (
      projState.exists &&
      isUserDecisionPending(projState.project) &&
      specsToSpawn.some((s) => isAddBlockedOnDecisionWorker(s.workerName))
    ) {
      const pending = projState.project.pendingUserDecision;
      const msg = `Cannot spawn execution worker "@${baseName}" while pendingUserDecision "${pending.decisionId}" (${pending.kind}) awaits user confirmation. Present "${DECISION_BRIEF_REL_PATH}" to the user and run "research-ledger-cli.mjs decision approve" first.`;
      const err = makeError('USER_DECISION_REQUIRED', msg);
      err.details = {
        ok: false,
        code: 'USER_DECISION_REQUIRED',
        decisionId: pending.decisionId,
        kind: pending.kind,
        briefPath: DECISION_BRIEF_REL_PATH,
        pendingUserDecision: pending,
        error: `USER_DECISION_REQUIRED: ${msg}`,
      };
      throw err;
    }
    if (
      projState.exists &&
      isRetroApprovalPending(projState.project) &&
      specsToSpawn.some((s) => isAddBlockedOnRetroWorker(s.workerName))
    ) {
      const pending = projState.project.pendingRetroApproval;
      const msg = `Cannot spawn execution worker "@${baseName}" while pendingRetroApproval "${pending.retroId}" awaits user confirmation. Present "${RETRO_REPORT_REL_PATH}" to the user and run "research-ledger-cli.mjs retro apply" first.`;
      const err = makeError('RETRO_APPROVAL_REQUIRED', msg);
      err.details = {
        ok: false,
        code: 'RETRO_APPROVAL_REQUIRED',
        retroApprovalRequired: true,
        retroId: pending.retroId,
        reportPath: RETRO_REPORT_REL_PATH,
        pendingRetroApproval: pending,
        error: `RETRO_APPROVAL_REQUIRED: ${msg}`,
      };
      throw err;
    }

    const addResult = withBoardLock(boardDir, () => {
      const meta = readBoardMeta(boardDir);
      const roster = readBoardRoster(boardDir);
      migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug });
      if (!isCoordinatorCaller && roster.members[effectiveCaller]?.state === 'killed') {
        recordSwarmDiagnosticIncident(mainRoot, {
          dimension: 'D4',
          severity: 'P1',
          code: 'LATE_POST_FROM_TERMINATED_WORKER',
          role: effectiveCaller,
          module: 'plugin/hooks/swarm-mcp-server.mjs:handleSwarmAction(add)',
          humanSummary: `已终止成员 @${effectiveCaller} 试图迟到拉起新子成员，已被拦截。`,
          detail: `caller=${effectiveCaller} action=add target=${baseName}`,
          autoProtectionTaken: '已拒绝已终止实例拉起新成员的请求',
          slug,
        });
        throw makeError(
          'WORKER_TERMINATED',
          `Caller "@${effectiveCaller}" has been terminated and cannot spawn new workers.`
        );
      }
      const availableRunners = detectAvailableRunners();
      if (isCoordinatorCaller || (!callerCtx.hasWorkerBoundarySignal && effectiveCaller === USER_LIAISON_NAME)) {
        clearReactorPauseUnlocked(meta);
      }

      const added = [];
      const subagentDispatch = [];
      let latestSeq = meta.headSeq || 0;
      let resolvedMode = 'cli';

      for (const item of specsToSpawn) {
        const existing = roster.members[item.workerName];
        if (existing && existing.state !== 'killed') {
          throw makeError(
            'DUPLICATE_WORKER_NAME',
            `Worker "${item.workerName}" is already active in the swarm (state="${existing.state}").`
          );
        }

        const resolved = resolveWorkerRunnerAndMode({
          roleName: item.workerName,
          runner,
          model,
          executionMode,
          availableRunners,
          cwd: mainRoot,
        });
        resolvedMode = resolved.executionMode;

        let workerCwd = mainRoot;
        let worktreePath = null;
        let worktreeBranch = null;
        let baseCommit = null;

        if (wsKind === 'share' || wsKind === 'branch') {
          const wt = createIsolatedWorktree({
            mainRoot,
            swarmId: meta.swarmId,
            workerName: item.workerName,
            workspaceKind: wsKind,
            slug,
          });
          workerCwd = wt.worktreePath;
          worktreePath = wt.worktreePath;
          worktreeBranch = wt.worktreeBranch;
          baseCommit = wt.baseCommit;
        }

        const preBriefSeq = meta.headSeq || 0;
        const taggedBrief = item.workerBrief.includes(`[swarm:${slug}]`)
          ? `@${item.workerName} ${item.workerBrief}`
          : `@${item.workerName} [swarm:${slug}] ${item.workerBrief}`;

        const msg = appendBoardMessageUnlocked(boardDir, meta, {
          agent: callerRole || process.env.EUREKA_SWARM_ROLE || 'coordinator',
          text: taggedBrief,
          kind: 'brief',
        });
        latestSeq = msg.seq;

        const instanceId = mintMemberInstanceId(item.workerName);
        const memberRecord = {
          name: item.workerName,
          instanceId,
          groupPrefix: item.groupPrefix,
          runner: resolved.runner,
          model: resolved.model,
          executionMode: resolved.executionMode,
          state: 'waiting',
          workspace: wsKind,
          cwd: workerCwd,
          worktreePath,
          worktreeBranch,
          baseCommit,
          fork: fork ? String(fork) : null,
          addedBy: callerRole || process.env.EUREKA_SWARM_ROLE || 'coordinator',
          cliSessionId: null,
          pid: null,
          lastReadSeq: preBriefSeq,
          turnStartSeq: preBriefSeq,
          wakeCount: 0,
          activeSnapshotId: null,
          activeSnapshotSeq: null,
          activeSnapshotEpoch: null,
          activeTurnId: null,
          snapshotActiveTurn: false,
          hadConcurrentSharedOverlap: false,
          credentialRevokedAt: null,
          createdAt: msg.time,
          updatedAt: msg.time,
        };
        roster.members[item.workerName] = memberRecord;
        if (resolved.executionMode === 'subagent') {
          refreshSubagentWakeSnapshotUnlocked({
            member: memberRecord,
            roster,
            mainRoot,
            meta,
            slug,
            skipWorktreeForwardSync: true,
          });
        }
        added.push({
          name: item.workerName,
          instanceId: memberRecord.instanceId,
          turnId: memberRecord.activeTurnId,
          runner: resolved.runner,
          model: resolved.model || resolved.runner,
          executionMode: resolved.executionMode,
          workspace: wsKind,
          cwd: workerCwd,
          seq: msg.seq,
        });

        if (resolved.executionMode === 'subagent') {
          const skillFolder = roleToSkillFolderName(item.workerName, slug);
          subagentDispatch.push({
            worker: item.workerName,
            instanceId: memberRecord.instanceId,
            turnId: memberRecord.activeTurnId,
            cwd: workerCwd,
            seq: msg.seq,
            skillPath: skillFolder ? path.join(pluginRoot(), 'skills', skillFolder, 'SKILL.md') : null,
            brief: taggedBrief,
            instruction: `Dispatch your host's built-in subagent for @${item.workerName} in cwd="${workerCwd}". When done, call post_message({ as: "${item.workerName}", instanceId: "${memberRecord.instanceId}", text: "@..." }) on ${slug}-board.`,
          });
        }
      }

      writeBoardRoster(boardDir, roster);

      return {
        ok: true,
        action: 'add',
        executionMode: resolvedMode,
        added,
        seq: latestSeq,
        open_board: `[Eureka Swarm Board] .${slug}/board/messages.jsonl`,
        ...(subagentDispatch.length > 0
          ? {
              subagentDispatch,
              dispatchHint:
                'No external CLI runner active (Mode B subagent mode): invoke your host native Subagent/Task tool for each entry in subagentDispatch.',
            }
          : {}),
      };
    });

    if (addResult.executionMode === 'cli') {
      // Inside a background CLI worker turn, the parent reactor picks up new members on its next wave
      if (String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli') {
        /* no nested reactor */
      } else if (spawnReactorInProcess) {
        void drainReactorPendingTurns({ cwd: mainRoot });
      } else {
        ensureDetachedReactorDaemon(mainRoot);
      }
    }
    return addResult;
  }

  throw makeError(
    'UNKNOWN_SWARM_ACTION',
    `Unknown swarm action "${action}" (expected title, status, models, add, model, kill, merge, dispatch, talk, handover, or report_bug).`
  );
}

export function handlePostMessage({
  cwd = process.cwd(),
  text,
  as = '',
  instanceId = '',
  turnId = '',
  spawnReactorInProcess = false,
} = {}) {
  const slug = pluginSlug();
  const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
  const boardDir = boardDirPath(mainRoot, slug);
  const msgText = String(text ?? '').trim();
  if (!msgText) {
    throw makeError('EMPTY_BOARD_MESSAGE', 'post_message requires non-empty "text".');
  }
  const reqInstanceId = String(instanceId || '').trim();
  const reqTurnId = String(turnId || '').trim();

  const requestedAs = String(as || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const rawEnvRole = String(process.env.EUREKA_SWARM_ROLE || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const callerCtx = resolveSwarmCallerContext({ cwd, mainRoot, slug, requestedCaller: requestedAs });
  if (requestedAs && isOuterIdentityName(requestedAs)) {
    assertOuterAuthorityOrThrow(`post_message (as @${requestedAs})`, callerCtx);
  }
  const sender = callerCtx.boundWorker || requestedAs || rawEnvRole || 'coordinator';
  if (isOuterIdentityName(sender)) {
    assertOuterAuthorityOrThrow(`post_message (as @${sender})`, { ...callerCtx, effectiveCaller: sender });
  } else if (!callerCtx.boundWorker && callerCtx.hasWorkerBoundarySignal) {
    throw makeError(
      'FORBIDDEN_SWARM_ACTION',
      `Unauthenticated subprocess inside an active worker boundary cannot impersonate "@${sender}" in post_message.`
    );
  }

  const postRes = withBoardLock(boardDir, () => {
    const meta = readBoardMeta(boardDir);
    const roster = readBoardRoster(boardDir);
    migrateBoardStateUnlocked({ mainRoot, boardDir, meta, roster, slug });
    const member = !isOuterIdentityName(sender) ? roster.members[sender] : null;
    const revokedIds = Array.isArray(roster.revokedInstanceIds) ? roster.revokedInstanceIds : [];

    // P1 Terminated & Stale Credential Gate: immediately reject late posts from killed/stopped/revoked members
    // BEFORE running any snapshot rollback or modifying the board!
    const rejectLateWorkerPost = (rejCode, rejError) => {
      recordSwarmDiagnosticIncident(mainRoot, {
        dimension: 'D4',
        severity: 'P1',
        code: 'LATE_POST_FROM_TERMINATED_WORKER',
        role: sender,
        module: 'plugin/hooks/swarm-mcp-server.mjs:handlePostMessage',
        humanSummary: `已终止或凭据过期的成员 @${sender} 试图发迟到消息 (${rejCode})，已被安全拒止。`,
        detail: rejError,
        autoProtectionTaken: '已拦截迟到发帖并跳过快照回滚，保护当前工作区最新状态',
        slug,
      });
      return {
        ok: false,
        code: rejCode,
        sender,
        error: rejError,
      };
    };

    if (reqInstanceId && revokedIds.includes(reqInstanceId)) {
      return rejectLateWorkerPost(
        'WORKER_TERMINATED',
        `WORKER_TERMINATED: Worker instance "${reqInstanceId}" ("@${sender}") was terminated and its credentials are revoked.`
      );
    }
    if (member && (member.state === 'killed' || member.state === 'stopped' || Boolean(member.credentialRevokedAt))) {
      return rejectLateWorkerPost(
        'WORKER_TERMINATED',
        `WORKER_TERMINATED: Worker "@${sender}" is ${member.state} and cannot post late messages or trigger workspace rollbacks.`
      );
    }
    if (reqInstanceId && member && member.instanceId && reqInstanceId !== member.instanceId) {
      return rejectLateWorkerPost(
        'STALE_WORKER_CREDENTIAL',
        `STALE_WORKER_CREDENTIAL: Worker "@${sender}" instanceId "${reqInstanceId}" does not match active instance "${member.instanceId}".`
      );
    }
    if (reqTurnId && member && member.activeTurnId && reqTurnId !== member.activeTurnId) {
      return rejectLateWorkerPost(
        'STALE_WORKER_CREDENTIAL',
        `STALE_WORKER_CREDENTIAL: Worker "@${sender}" turnId "${reqTurnId}" does not match active turn "${member.activeTurnId}".`
      );
    }

    let preservedConflictFiles = [];
    let preservedConflicts = [];
    const priorSubagentTurnId = member && member.executionMode === 'subagent' ? member.activeTurnId || '' : '';

    // Mode B Transactional Gate: enforce TCB snapshot rollback + Stop contract BEFORE accepting worker board post!
    if (member && member.executionMode === 'subagent') {
      const workerCwd = member.cwd || mainRoot;
      const isSharedMain = sameResolvedDir(workerCwd, mainRoot);
      const activeRosterCount = Object.values(roster.members).filter((x) => isPlainObject(x) && x.state !== 'killed').length;
      let guardRes;
      if (member.activeSnapshotId) {
        const isLegacyStaleSleepSnap =
          member.snapshotActiveTurn !== true && Number(meta.headSeq || 0) > Number(member.turnStartSeq || 0);
        const ambiguousSharedTurn = !isSharedMain
          ? false
          : Boolean(
              isLegacyStaleSleepSnap ||
                member.hadConcurrentSharedOverlap ||
                hasOtherActiveTurnOnCwd(roster, workerCwd, sender) ||
                sender === CLUSTER_CONTROLLER_NAME ||
                (meta.clusterLeaseActive === true && activeRosterCount > 1)
            );
        guardRes = verifyAndRollbackPostTurn({
          snapshotId: member.activeSnapshotId,
          cwd: workerCwd,
          role: sender,
          cleanupSnapshot: true,
          forbidStaleWorkRollback: isLegacyStaleSleepSnap,
          executionSource: 'subagent-post',
          ambiguousSharedTurn,
          expectedInstanceId: member.instanceId || '',
          expectedTurnId: member.activeTurnId || '',
        });
        discardMemberActiveSnapshot(member);
      } else {
        // No active turn-bound snapshot (e.g. spontaneous progress post or post-migration resume):
        // enforce ONLY cryptographic control-plane seals & symlink safety — NEVER roll back regular workspace files!
        guardRes = verifyKernelControlPlanePostTurn({
          cwd: workerCwd,
          role: sender,
        });
      }
      preservedConflictFiles = Array.isArray(guardRes.preservedConflictFiles) ? guardRes.preservedConflictFiles : [];
      preservedConflicts = Array.isArray(guardRes.preservedConflicts) ? guardRes.preservedConflicts : [];

      if (guardRes.rolledBackFiles.length > 0) {
        recordGateFriction(workerCwd, {
          role: sender,
          gateCode: 'OWNERSHIP_VIOLATION_ROLLED_BACK',
          turnMarker: `subagent-post-${meta.headSeq || 0}`,
          detail: guardRes.rolledBackFiles.join(', '),
          module: 'plugin/hooks/swarm-mcp-server.mjs:handlePostMessage',
          slug,
        });
        // Turn rejected mid-turn: capture a fresh retry snapshot so the worker's immediate retry remains guarded.
        refreshSubagentWakeSnapshotUnlocked({
          member,
          roster,
          mainRoot,
          meta,
          slug,
          skipWorktreeForwardSync: true,
          preserveTurnId: priorSubagentTurnId,
        });
        writeBoardRoster(boardDir, roster);
        return {
          ok: false,
          code: 'OWNERSHIP_VIOLATION_ROLLED_BACK',
          sender,
          rolledBackFiles: guardRes.rolledBackFiles,
          violations: guardRes.violations,
          error: `OWNERSHIP_VIOLATION_ROLLED_BACK: Reverted unauthorized edits [${guardRes.rolledBackFiles.join(', ')}] before board handoff.`,
        };
      }

      const postMentions = extractMentions(msgText);
      const isHandoffOrFinalPost =
        postMentions.length > 0 || /\[done\]|(?:_STATUS|VERDICT|EVOLVE_DECISION)\s*:/i.test(msgText);

      if (isHandoffOrFinalPost) {
        const stopCheck = evaluateStopContract(
          { cwd: workerCwd },
          {
            explicitRole: sender,
            cwd: workerCwd,
            assistantText: msgText,
            turnId: `subagent-post-${meta.headSeq || 0}`,
            stateless: true,
          }
        );
        if (stopCheck.decision === 'continue') {
          refreshSubagentWakeSnapshotUnlocked({
            member,
            roster,
            mainRoot,
            meta,
            slug,
            skipWorktreeForwardSync: true,
            preserveTurnId: priorSubagentTurnId,
          });
          writeBoardRoster(boardDir, roster);
          return {
            ok: false,
            code: 'DELIVERY_CONTRACT_UNMET',
            sender,
            error: stopCheck.reason,
          };
        }
      }
    }

    if (sender === 'coordinator' || sender === 'orchestrator' || sender === USER_LIAISON_NAME) {
      clearReactorPauseUnlocked(meta);
    }
    const msg = appendBoardMessageUnlocked(boardDir, meta, {
      agent: sender,
      text: msgText,
      kind: 'post',
    });
    if (
      meta.clusterLeaseActive === true &&
      msg.done === true &&
      Array.isArray(msg.mentions) &&
      msg.mentions.length === 0 &&
      (sender === 'coordinator' ||
        sender === 'orchestrator' ||
        sender === USER_LIAISON_NAME ||
        sender === CLUSTER_CONTROLLER_NAME) &&
      !Object.values(roster.members).some((m) => isPlainObject(m) && m.state === 'working')
    ) {
      meta.clusterLeaseActive = false;
      delete meta.manualLeaseOverride;
      meta.leaseReleasedReason = 'closing_done';
      meta.leaseUpdatedAt = msg.time;
      meta.updatedAt = msg.time;
      clearReactorPauseUnlocked(meta);
      atomicWriteJson(path.join(boardDir, 'meta.json'), meta);
    }

    const inlineBugReports = extractInlineSwarmBugReports(msgText);
    for (const bugSummary of inlineBugReports) {
      recordSwarmDiagnosticIncident(mainRoot, {
        dimension: 'D8',
        severity: 'P1',
        code: 'AGENT_REPORTED_SWARM_BUG',
        role: sender,
        module: 'post_message:inline-tag',
        humanSummary: bugSummary,
        detail: `seq=#${msg.seq} sender=@${sender} summary=${bugSummary}`,
        autoProtectionTaken: '已从看板消息自动提取 [swarm-bug] 吹哨标签并生成修复工单，原消息正常投递',
        forceCreateLocal: true,
        slug,
      });
    }

    let rosterDirty = false;
    const hasCliTarget = Object.entries(roster.members).some(
      ([wName, m]) =>
        m.executionMode === 'cli' &&
        m.state !== 'killed' &&
        messageWakesTarget(msg, wName, m.groupPrefix, true)
    );

    // Unconditionally refresh Mode B snapshot for every Mode B worker woken/reactivated by this message!
    for (const [wName, m] of Object.entries(roster.members)) {
      if (m.executionMode === 'subagent' && m.state !== 'killed' && messageWakesTarget(msg, wName, m.groupPrefix, true)) {
        refreshSubagentWakeSnapshotUnlocked({
          member: m,
          roster,
          mainRoot,
          meta,
          slug,
        });
        m.updatedAt = msg.time;
        rosterDirty = true;
      }
    }

    if (member && member.executionMode === 'subagent') {
      const isInterimSubagentContinuation =
        !msg.done && !SUBAGENT_TERMINAL_OR_MILESTONE_POST_RE.test(msgText);
      if (isInterimSubagentContinuation) {
        // Non-terminal interim inner-loop message: immediately refresh a continuation snapshot so a second post
        // in the same Mode B turn (e.g. `KICKOFF_READY`) remains turn-bound instead of falling into `ctrl-only-epoch`.
        refreshSubagentWakeSnapshotUnlocked({
          member,
          roster,
          mainRoot,
          meta,
          slug,
          skipWorktreeForwardSync: true,
          preserveTurnId: priorSubagentTurnId,
        });
      } else {
        // Terminal / milestone / `[done]` post: release active snapshot while sleeping.
        discardMemberActiveSnapshot(member);
      }
      member.lastReadSeq = Math.max(Number(member.lastReadSeq || 0), msg.seq);
      member.updatedAt = msg.time;
      rosterDirty = true;
    }
    if (rosterDirty) {
      writeBoardRoster(boardDir, roster);
    }

    return {
      ok: true,
      seq: msg.seq,
      agent: msg.agent,
      mentions: msg.mentions,
      head: meta.headSeq,
      ...(preservedConflictFiles.length > 0
        ? {
            conflictDetected: true,
            preservedConflictFiles,
            preservedConflicts,
          }
        : {}),
      _hasCliTarget: hasCliTarget,
    };
  });

  if (!postRes.ok) {
    const err = makeError(postRes.code || 'POST_REJECTED', postRes.error || 'Board post rejected.');
    err.details = postRes;
    throw err;
  }

  const { _hasCliTarget, ...publicRes } = postRes;
  if (_hasCliTarget) {
    // Inside a background CLI worker turn the parent reactor wakes the target on its next wave
    if (String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli') {
      /* no nested reactor */
    } else if (spawnReactorInProcess) {
      void drainReactorPendingTurns({ cwd: mainRoot });
    } else {
      ensureDetachedReactorDaemon(mainRoot);
    }
  }
  return publicRes;
}

export function handleReadBoard({
  cwd = process.cwd(),
  since,
  limit = 20,
  seqs,
  status = false,
} = {}) {
  const slug = pluginSlug();
  const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
  const boardDir = boardDirPath(mainRoot, slug);
  const meta = readBoardMeta(boardDir);
  const allMsgs = readAllMessages(boardDir);
  const head = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || meta.headSeq || 0) : Number(meta.headSeq || 0);

  if (Boolean(status)) {
    const roster = readBoardRoster(boardDir);
    const members = Object.values(roster.members).map((m) => {
      const lastPost = [...allMsgs].reverse().find((msg) => msg.agent === m.name) || null;
      return {
        name: m.name,
        state: m.state,
        runner: m.runner,
        model: m.model || m.runner,
        parkedSince: m.parkedSince ?? m.lastReadSeq ?? 0,
        lastPost: lastPost ? { seq: lastPost.seq, time: lastPost.time, text: lastPost.text.slice(0, 160) } : null,
      };
    });
    return { roster: members, head };
  }

  const maxLimit = Math.max(1, Math.min(500, Math.floor(Number(limit) || 20)));

  if (seqs !== undefined && seqs !== null && seqs !== '') {
    const rawArr = Array.isArray(seqs)
      ? seqs
      : String(seqs)
          .replace(/^\[|\]$/g, '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const wanted = new Set(rawArr.map(Number).filter((n) => Number.isInteger(n) && n > 0));
    const filtered = allMsgs.filter((m) => wanted.has(Number(m.seq)));
    return { messages: filtered, head };
  }

  if (since !== undefined && since !== null && since !== '') {
    const sinceNum = Number(since);
    const after = allMsgs.filter((m) => Number(m.seq || 0) > sinceNum).slice(0, maxLimit);
    return { messages: after, head };
  }

  return { messages: allMsgs.slice(-maxLimit), head };
}

/**
 * v2.3 Outer-Loop milestone filter for the foreground `@user-liaison`: wakes only on messages addressing
 * `@user-liaison` / `@all`, `@coordinator` reports or `[done]` from `@res-controller`, and `[escalate]`,
 * `[WORKER_TURN_ERROR]`, `[CONVERGENCE_REQUIRED]` interrupts — never on internal worker-to-worker chatter.
 */
export function isLiaisonMilestoneMessage(msg) {
  if (!isPlainObject(msg)) return false;
  const agent = String(msg.agent || '').toLowerCase();
  if (agent === USER_LIAISON_NAME) return false;
  const text = String(msg.text || '');
  const mentions = Array.isArray(msg.mentions) ? msg.mentions.map((x) => String(x).toLowerCase()) : extractMentions(text);
  if (mentions.includes(USER_LIAISON_NAME) || mentions.includes('all')) return true;
  if (msg.escalate === true || /\[(?:escalate|WORKER_TURN_ERROR|CONVERGENCE_REQUIRED)\]/i.test(text)) return true;
  if (
    agent === CLUSTER_CONTROLLER_NAME &&
    (mentions.includes('coordinator') ||
      msg.done === true ||
      /\[done\]/i.test(text) ||
      /\bMILESTONE_READY\b/i.test(text))
  ) {
    return true;
  }
  return false;
}

export async function handleSwarmWait({
  cwd = process.cwd(),
  since,
  mentions_only = true,
  milestone_only = false,
  timeout_sec,
  timeoutMs,
  as = '',
  spawnReactorInProcess = false,
} = {}) {
  if (since === undefined || since === null || since === '') {
    throw makeError('MISSING_SINCE_SEQ', 'swarm_wait requires "since" sequence number.');
  }
  const sinceNum = Number(since);
  if (!Number.isFinite(sinceNum) || sinceNum < 0) {
    throw makeError('INVALID_SINCE_SEQ', `Invalid "since" sequence number "${since}".`);
  }
  const mentionsOnly =
    typeof mentions_only === 'boolean' ? mentions_only : !/^(?:false|0|no)$/i.test(String(mentions_only ?? 'true'));

  const slug = pluginSlug();
  const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
  const boardDir = boardDirPath(mainRoot, slug);
  fs.mkdirSync(boardDir, { recursive: true });

  const caller = String(as || process.env.EUREKA_SWARM_ROLE || 'coordinator')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  const isOuterWaitCaller =
    isOuterIdentityName(caller) && String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() !== 'cli';
  const finalizeWaitPayload = (payload, { timedOut = false, hasActiveMembers = false } = {}) => {
    if (!isOuterWaitCaller) return payload;
    recordSwarmWaitOutcome(mainRoot, {
      caller,
      woke: !timedOut && Boolean(payload?.woke),
      headSeq: Number(payload?.head || 0),
      hasActiveMembers,
      slug,
    });
    auditSwarmPostTurnInvariants({ mainRoot, slug });
    const diag = consumeUnreadDiagnosticsForLiaison(mainRoot, { markSurfaced: true, slug });
    return diag ? { ...payload, swarmDiagnostics: diag } : payload;
  };
  const milestoneMode =
    milestone_only === true || /^(?:true|1|yes)$/i.test(String(milestone_only ?? '')) || caller === USER_LIAISON_NAME;
  const visibleMessages = (msgs) => (milestoneMode ? msgs.filter(isLiaisonMilestoneMessage) : msgs);
  const milestoneExtras = (msgs) =>
    milestoneMode ? { milestoneOnly: true, internalMessageCount: msgs.length - visibleMessages(msgs).length } : {};

  const checkKickoffReady = () => {
    if (!milestoneMode) return null;
    const projState = readProjectConfig(mainRoot, slug);
    if (!projState.exists || projState.corrupt || !isKickoffApprovalPending(projState.project)) return null;
    const portfolioAbs = path.join(mainRoot, 'work', 'PORTFOLIO.md');
    let portfolio = null;
    try {
      const st = fs.lstatSync(portfolioAbs);
      if (st.isSymbolicLink() || !st.isFile() || st.size === 0) return null;
      portfolio = fs.readFileSync(portfolioAbs, 'utf8');
    } catch {
      return null;
    }
    const allMsgs = readAllMessages(boardDir);
    const head = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || 0) : 0;
    const after = allMsgs.filter((m) => Number(m.seq || 0) > sinceNum);
    const signal = after.some((m) => {
      if (String(m.agent || '').toLowerCase() === USER_LIAISON_NAME) return false;
      const mentions = Array.isArray(m.mentions) ? m.mentions.map((x) => String(x).toLowerCase()) : extractMentions(m.text);
      return /KICKOFF_READY/.test(String(m.text || '')) || mentions.includes(USER_LIAISON_NAME);
    });
    if (!signal) return null;
    return {
      woke: true,
      kickoffReady: true,
      portfolioPath: 'work/PORTFOLIO.md',
      portfolio,
      messages: visibleMessages(after),
      head,
      ...milestoneExtras(after),
    };
  };

  const checkDecisionInterrupt = () => {
    if (caller !== 'coordinator' && caller !== 'orchestrator' && !milestoneMode) return null;
    const projState = readProjectConfig(mainRoot, slug);
    if (!projState.exists || projState.corrupt) {
      return null;
    }
    if (isUserDecisionPending(projState.project)) {
      const pending = projState.project.pendingUserDecision;
      const briefAbs = path.join(mainRoot, 'work', 'plan', 'DECISION_BRIEF.md');
      let decisionBrief = null;
      try {
        if (fs.existsSync(briefAbs) && !fs.lstatSync(briefAbs).isSymbolicLink()) {
          decisionBrief = fs.readFileSync(briefAbs, 'utf8');
        }
      } catch {
        decisionBrief = null;
      }
      const allMsgs = readAllMessages(boardDir);
      const head = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || 0) : 0;
      const after = allMsgs.filter((m) => Number(m.seq || 0) > sinceNum);
      return {
        woke: true,
        userDecisionRequired: true,
        interactionMode: projState.project.interactionMode || 'interactive',
        pendingUserDecision: pending,
        decisionBrief,
        messages: visibleMessages(after),
        head,
        ...milestoneExtras(after),
      };
    }
    if (isRetroApprovalPending(projState.project)) {
      const pending = projState.project.pendingRetroApproval;
      const reportAbs = path.join(mainRoot, 'work', 'plan', 'RETRO_REPORT.md');
      let retroReport = null;
      try {
        if (fs.existsSync(reportAbs) && !fs.lstatSync(reportAbs).isSymbolicLink()) {
          retroReport = fs.readFileSync(reportAbs, 'utf8');
        }
      } catch {
        retroReport = null;
      }
      const allMsgs = readAllMessages(boardDir);
      const head = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || 0) : 0;
      const after = allMsgs.filter((m) => Number(m.seq || 0) > sinceNum);
      return {
        woke: true,
        retroApprovalRequired: true,
        retroMode: resolveEffectiveRetroMode(projState.project),
        pendingRetroApproval: pending,
        retroReport,
        messages: visibleMessages(after),
        head,
        ...milestoneExtras(after),
      };
    }
    return checkKickoffReady();
  };

  const checkHit = () => {
    const allMsgs = readAllMessages(boardDir);
    const head = allMsgs.length > 0 ? Number(allMsgs[allMsgs.length - 1].seq || 0) : 0;
    const after = allMsgs.filter((m) => Number(m.seq || 0) > sinceNum);
    if (after.length === 0) return { hit: false, messages: [], head, extras: milestoneExtras(after) };

    if (milestoneMode) {
      const visible = visibleMessages(after);
      return { hit: visible.length > 0, messages: visible, head, extras: milestoneExtras(after) };
    }
    const roster = readBoardRoster(boardDir);
    const groupPrefix = roster.members[caller]?.groupPrefix || null;
    const woke = after.some((m) => messageWakesTarget(m, caller, groupPrefix, mentionsOnly));
    return { hit: woke, messages: after, head, extras: {} };
  };

  // Step 1: 0ms synchronous fast-check BEFORE registering watchers (prevents sleeping through arrived messages or active decision gates!)
  const initialDecision = checkDecisionInterrupt();
  if (initialDecision) {
    return finalizeWaitPayload({
      ...initialDecision,
      elapsedMs: 0,
    });
  }
  if (spawnReactorInProcess && process.env.EUREKA_SWARM_WORKER_MODE !== 'cli') {
    void drainReactorPendingTurns({ cwd: mainRoot });
  }
  const initial = checkHit();
  if (initial.hit) {
    return finalizeWaitPayload({
      messages: initial.messages,
      head: initial.head,
      woke: true,
      elapsedMs: 0,
      ...initial.extras,
    });
  }

  // Step 2: Mode A background CLI workers park immediately (`0MB` idle memory) instead of holding open a process
  if (process.env.EUREKA_SWARM_WORKER_MODE === 'cli' && caller !== 'coordinator') {
    withBoardLock(boardDir, () => {
      const roster = readBoardRoster(boardDir);
      if (roster.members[caller]) {
        roster.members[caller].parkedSince = sinceNum;
        roster.members[caller].lastReadSeq = Math.max(Number(roster.members[caller].lastReadSeq || 0), sinceNum);
        writeBoardRoster(boardDir, roster);
      }
    });
    return {
      messages: [],
      head: initial.head,
      woke: false,
      parked: true,
      instruction: 'Unread queue is empty. End your turn now; the Swarm Reactor will resume you on the next @mention.',
    };
  }

  // Step 3: Event-driven `fs.watch` + stat fallback + 55s anti-timeout heartbeat
  const effectiveTimeoutMs =
    timeoutMs !== undefined && timeoutMs !== null
      ? Math.max(20, Number(timeoutMs))
      : timeout_sec !== undefined && timeout_sec !== null
        ? Math.max(20, Number(timeout_sec) * 1000)
        : process.env.EUREKA_SWARM_WAIT_MS
          ? Math.max(20, Number(process.env.EUREKA_SWARM_WAIT_MS))
          : 55_000;

  const startedAt = Date.now();
  const wakeupFile = path.join(boardDir, 'wakeup.seq');

  return new Promise((resolve) => {
    let settled = false;
    let watcher = null;
    let pollTimer = null;
    let deadlineTimer = null;

    const finish = (payload, waitMeta = {}) => {
      if (settled) return;
      settled = true;
      if (watcher) {
        try {
          watcher.close();
        } catch {
          /* ignore */
        }
      }
      if (pollTimer) clearInterval(pollTimer);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      resolve(finalizeWaitPayload(payload, waitMeta));
    };

    const probeNow = () => {
      if (settled) return;
      const decHit = checkDecisionInterrupt();
      if (decHit) {
        finish({
          ...decHit,
          elapsedMs: Date.now() - startedAt,
        });
        return;
      }
      if (spawnReactorInProcess && process.env.EUREKA_SWARM_WORKER_MODE !== 'cli') {
        void drainReactorPendingTurns({ cwd: mainRoot });
      }
      const cur = checkHit();
      if (cur.hit) {
        finish({
          messages: cur.messages,
          head: cur.head,
          woke: true,
          elapsedMs: Date.now() - startedAt,
          ...cur.extras,
        });
      }
    };

    try {
      watcher = fs.watch(boardDir, (_eventType, filename) => {
        if (!filename || filename === 'wakeup.seq' || filename === 'messages.jsonl') {
          probeNow();
        }
      });
    } catch {
      watcher = null;
    }

    // Immediate post-watch re-check closes the microsecond registration window
    probeNow();
    if (settled) return;

    let lastSeenMtime = fs.existsSync(wakeupFile) ? fs.statSync(wakeupFile).mtimeMs : 0;
    pollTimer = setInterval(() => {
      try {
        const mtime = fs.existsSync(wakeupFile) ? fs.statSync(wakeupFile).mtimeMs : 0;
        if (mtime !== lastSeenMtime) {
          lastSeenMtime = mtime;
          probeNow();
        }
      } catch {
        /* ignore */
      }
    }, 120);

    deadlineTimer = setTimeout(() => {
      const decHit = checkDecisionInterrupt();
      if (decHit) {
        finish({
          ...decHit,
          elapsedMs: Date.now() - startedAt,
        });
        return;
      }
      const cur = checkHit();
      if (cur.hit) {
        finish({
          messages: cur.messages,
          head: cur.head,
          woke: true,
          elapsedMs: Date.now() - startedAt,
          ...cur.extras,
        });
        return;
      }
      const roster = readBoardRoster(boardDir);
      const activeWorkers = Object.values(roster.members)
        .filter((m) => m.state === 'working')
        .map((m) => ({ name: m.name, runner: m.runner, pid: m.pid || null }));
      const leaseActive = readBoardMeta(boardDir).clusterLeaseActive === true;
      const hasActiveOrDispatchedMembers =
        activeWorkers.length > 0 ||
        Object.values(roster.members).some(
          (m) =>
            isPlainObject(m) &&
            m.state !== 'killed' &&
            m.state !== 'stopped' &&
            (m.state === 'working' ||
              m.snapshotActiveTurn === true ||
              leaseActive ||
              Number(m.lastReadSeq || 0) < Number(cur.head || 0))
        );
      finish(
        {
          messages: cur.messages,
          head: cur.head,
          woke: false,
          heartbeat: true,
          status: activeWorkers.length > 0 ? 'still_running' : 'idle_heartbeat',
          active_workers: activeWorkers,
          ...cur.extras,
          ...(leaseActive ? { clusterLeaseActive: true, directive: SWARM_CLUSTER_ACTIVE_DIRECTIVE } : {}),
          next_call: {
            tool: 'swarm_wait',
            arguments: milestoneMode
              ? { since: cur.head, milestone_only: true, as: USER_LIAISON_NAME }
              : { since: cur.head, mentions_only: mentionsOnly },
          },
        },
        { timedOut: true, hasActiveMembers: hasActiveOrDispatchedMembers }
      );
    }, effectiveTimeoutMs);
  });
}

// ============================================================================
// Stdio MCP Server (Adaptive `Content-Length` + `NDJSON` JSON-RPC 2.0)
// ============================================================================

const MCP_TOOLS_MANIFEST = [
  {
    name: 'swarm',
    description:
      'Manage the Eureka Research Swarm roster, shared/isolated git worktrees, and cross-CLI runners (actions: status, models, add, model, kill, title, merge), plus v2.3 outer-loop liaison primitives: dispatch (lease work/** to @res-controller), talk (multi-turn @user-liaison <-> @res-controller dialogue, waits for milestones), handover (release/re-acquire the cluster lease).',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'status',
            'models',
            'add',
            'model',
            'kill',
            'title',
            'merge',
            'dispatch',
            'talk',
            'handover',
            'report_bug',
          ],
          description:
            'What to do: status, models, add, model, kill, title, merge, dispatch, talk, handover, or report_bug.',
        },
        name: { type: 'string', description: 'Worker roster name (e.g. res-lead, res-specialist, res-reviewer).' },
        brief: { type: 'string', description: 'Worker assignment brief posted publicly on the board.' },
        model: {
          type: 'string',
          description: 'Optional model or runner:model (e.g. codex:gpt-5.4, claude:claude-sonnet-4-6, gemini:gemini-2.5-pro).',
        },
        runner: {
          type: 'string',
          enum: ['claude', 'codex', 'gemini', 'subagent'],
          description: 'Optional CLI runner for heterogeneous cross-CLI team mixing.',
        },
        workspace: {
          type: 'string',
          enum: ['inherit', 'share', 'branch', 'auto'],
          description: 'Workspace isolation mode; share/branch creates an isolated git worktree, auto isolates concurrent specialists.',
        },
        tasks: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional per-worker slice targets when spawning a sharded group (<name>-1..k).',
        },
        n: { type: 'integer', description: 'Optional number of homogeneous copies to spawn.' },
        fork: { type: 'string', description: 'Optional member to fork from.' },
        all: { type: 'boolean', description: 'For models: include all fallback entries.' },
        title: { type: 'string', description: 'Short title for the swarm.' },
        cleanup: { type: 'boolean', description: 'For merge: remove worktree after clean merge.' },
        message: { type: 'string', description: 'For dispatch/talk: the liaison message sent to @res-controller.' },
        wait: { type: 'boolean', description: 'For talk: wait for the next @res-controller milestone reply (default true).' },
        timeout_sec: { type: 'number', description: 'For talk: maximum wait window before returning a heartbeat.' },
        active: {
          type: 'boolean',
          description: 'For handover: false (default) releases the work/** lease to the foreground liaison; true re-activates it.',
        },
        note: { type: 'string', description: 'For handover: optional short reason recorded in board meta.' },
        severity: {
          type: 'string',
          enum: ['P0', 'P1', 'P2'],
          description: 'For report_bug: architecture incident severity (default P1).',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'post_message',
    description: 'Post a message to the shared Eureka Swarm message board (@mention target workers or @coordinator).',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'The message text to post.' },
        as: { type: 'string', description: 'Optional sender role identity in Mode B subagent mode.' },
        instanceId: { type: 'string', description: 'Optional worker instance credential from subagentDispatch.' },
        turnId: { type: 'string', description: 'Optional worker turn credential from subagentDispatch.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'read_board',
    description: 'Read messages from the shared Eureka Swarm board, oldest first.',
    inputSchema: {
      type: 'object',
      properties: {
        since: { type: 'integer', description: 'Return oldest messages strictly after this sequence number.' },
        limit: { type: 'integer', description: 'Maximum messages to return (default 20).' },
        seqs: { type: 'array', items: { type: 'integer' }, description: 'Return exact sequence numbers.' },
        status: { type: 'boolean', description: 'Return member roster summary instead of messages.' },
      },
    },
  },
  {
    name: 'swarm_wait',
    description: 'Sleep with zero token cost until a matching message arrives on the Swarm board after `since`.',
    inputSchema: {
      type: 'object',
      properties: {
        since: { type: 'integer', description: 'Highest sequence number already read.' },
        mentions_only: { type: 'boolean', description: 'Wake only on @your-name, @group-prefix, or @all (default true).' },
        milestone_only: {
          type: 'boolean',
          description:
            'Outer-loop liaison filter: wake only on @user-liaison milestones, @res-controller reports, [escalate]/[WORKER_TURN_ERROR]/[CONVERGENCE_REQUIRED], or governance gates (kickoffReady, userDecisionRequired, retroApprovalRequired); implied when as="user-liaison".',
        },
        timeout_sec: { type: 'number', description: 'Optional maximum wait window before returning a heartbeat.' },
        as: { type: 'string', description: 'Optional caller role identity.' },
      },
      required: ['since'],
    },
  },
];

function computeScriptBootDigest(scriptPath) {
  try {
    const st = fs.lstatSync(scriptPath);
    if (!st.isFile() || st.isSymbolicLink()) {
      return { mtimeMs: -1, size: -1, ino: -1, sha256: '' };
    }
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(scriptPath)).digest('hex');
    return { mtimeMs: st.mtimeMs, size: st.size, ino: st.ino, sha256 };
  } catch {
    return { mtimeMs: -1, size: -1, ino: -1, sha256: '' };
  }
}

function forwardMcpRpcToUpgradedDiskScript({ bootScriptPath, effectiveCwd, executionMode = '', req }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const childArgs = [bootScriptPath, '--mcp', '--cwd', effectiveCwd];
    if (executionMode) childArgs.push('--execution-mode', executionMode);

    let child;
    try {
      child = spawn(process.execPath, childArgs, {
        cwd: effectiveCwd,
        env: { ...process.env, EUREKA_MCP_HOT_FORWARDED: '1' },
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      });
    } catch {
      finish(null);
      return;
    }

    const outChunks = [];
    let outLen = 0;
    child.stdout.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      if (outLen + buf.length <= DEFAULT_MAX_STDIO_BYTES) {
        outChunks.push(buf);
        outLen += buf.length;
      }
    });

    child.on('error', () => finish(null));
    child.stdin.on('error', () => {});

    child.on('close', () => {
      try {
        const text = Buffer.concat(outChunks).toString('utf8');
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (isPlainObject(parsed) && parsed.jsonrpc === '2.0') {
              finish(parsed);
              return;
            }
          } catch {
            /* skip non-JSON line */
          }
        }
        finish(null);
      } catch {
        finish(null);
      }
    });

    try {
      child.stdin.write(`${JSON.stringify(req)}\n`);
      child.stdin.end();
    } catch {
      finish(null);
    }
  });
}

export function startMcpStdioServer({ cwd = process.cwd(), executionMode = '', scriptPath = '' } = {}) {
  const slug = pluginSlug();
  const baseCwd = path.resolve(cwd);
  const bootScriptPath = path.resolve(scriptPath || import.meta.filename);
  const bootDigest = computeScriptBootDigest(bootScriptPath);
  let lastCheckedMtimeMs = bootDigest.mtimeMs;
  let lastCheckedSize = bootDigest.size;
  let lastCheckedIno = bootDigest.ino;
  const bootSha256 = bootDigest.sha256;
  let cachedUpgraded = false;
  const isHotForwardedChild = process.env.EUREKA_MCP_HOT_FORWARDED === '1';

  const isOnDiskMcpScriptUpgraded = () => {
    if (isHotForwardedChild || !bootSha256) return false;
    try {
      const st = fs.lstatSync(bootScriptPath);
      if (!st.isFile() || st.isSymbolicLink()) return false;
      if (st.mtimeMs === lastCheckedMtimeMs && st.size === lastCheckedSize && st.ino === lastCheckedIno) {
        return cachedUpgraded;
      }
      const diskSha256 = crypto.createHash('sha256').update(fs.readFileSync(bootScriptPath)).digest('hex');
      lastCheckedMtimeMs = st.mtimeMs;
      lastCheckedSize = st.size;
      lastCheckedIno = st.ino;
      cachedUpgraded = Boolean(diskSha256 && diskSha256 !== bootSha256);
      return cachedUpgraded;
    } catch {
      return false;
    }
  };

  let rxBuf = Buffer.alloc(0);
  let defaultFraming = 'ndjson';
  let inFlightCount = 0;
  let stdinEnded = false;

  const sendFrame = (obj, framing) => {
    const serialized = JSON.stringify(obj);
    if (framing === 'content-length') {
      const byteLen = Buffer.byteLength(serialized, 'utf8');
      process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${serialized}`);
    } else {
      process.stdout.write(`${serialized}\n`);
    }
  };

  const maybeFinishOnEof = () => {
    if (stdinEnded && inFlightCount === 0 && activeReactorState.size === 0) {
      // Allow event loop to drain naturally once stdout flushes
      process.stdin.removeAllListeners();
      try {
        process.stdin.pause();
      } catch {
        /* ignore */
      }
    }
  };

  const dispatchRpcObject = async (req, framing) => {
    if (!isPlainObject(req)) {
      sendFrame({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }, framing);
      return;
    }
    const hasId = Object.hasOwn(req, 'id') && req.id !== undefined;
    const id = req.id;
    const method = String(req.method || '');
    const params = isPlainObject(req.params) ? req.params : {};

    // JSON-RPC notifications (`notifications/initialized`, `notifications/cancelled`, etc.) have no `id`
    if (!hasId) {
      return;
    }

    if (method === 'initialize') {
      const clientProto = typeof params.protocolVersion === 'string' && params.protocolVersion.trim()
        ? params.protocolVersion.trim()
        : '2024-11-05';
      sendFrame(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: clientProto,
            capabilities: {
              tools: { listChanged: false },
            },
            serverInfo: {
              name: `${slug}-board`,
              version: readPluginManifestVersion(),
            },
          },
        },
        framing
      );
      return;
    }

    if (method === 'ping') {
      sendFrame({ jsonrpc: '2.0', id, result: {} }, framing);
      return;
    }

    if (method === 'tools/list') {
      sendFrame({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS_MANIFEST } }, framing);
      return;
    }

    if (method === 'resources/list') {
      sendFrame({ jsonrpc: '2.0', id, result: { resources: [] } }, framing);
      return;
    }

    if (method === 'prompts/list') {
      sendFrame({ jsonrpc: '2.0', id, result: { prompts: [] } }, framing);
      return;
    }

    if (method === 'tools/call') {
      const toolName = String(params.name || '');
      const rawArgs = isPlainObject(params.arguments) ? params.arguments : {};
      const {
        callerRole: _untrustedCallerRole,
        spawnReactorInProcess: _untrustedSpawnInProcess,
        ...args
      } = rawArgs;
      const effectiveCwd = typeof args.cwd === 'string' && args.cwd.trim() ? path.resolve(args.cwd) : baseCwd;

      if (activeReactorState.size === 0 && isOnDiskMcpScriptUpgraded()) {
        const forwardedResp = await forwardMcpRpcToUpgradedDiskScript({
          bootScriptPath,
          effectiveCwd,
          executionMode: args.executionMode || executionMode,
          req,
        });
        if (forwardedResp) {
          sendFrame({ ...forwardedResp, id }, framing);
          return;
        }
      }

      try {
        let out;
        if (toolName === 'swarm') {
          const isTalk = String(args.action || '').trim().toLowerCase() === 'talk';
          out = await handleSwarmAction({
            ...args,
            cwd: effectiveCwd,
            executionMode: args.executionMode || executionMode,
            spawnReactorInProcess: isTalk ? true : !isHotForwardedChild,
          });
        } else if (toolName === 'post_message') {
          out = handlePostMessage({
            ...args,
            cwd: effectiveCwd,
            spawnReactorInProcess: !isHotForwardedChild,
          });
        } else if (toolName === 'read_board') {
          out = handleReadBoard({
            ...args,
            cwd: effectiveCwd,
          });
        } else if (toolName === 'swarm_wait') {
          out = await handleSwarmWait({
            ...args,
            cwd: effectiveCwd,
            spawnReactorInProcess: true,
          });
        } else {
          sendFrame(
            {
              jsonrpc: '2.0',
              id,
              error: { code: -32602, message: `Unknown tool "${toolName}".` },
            },
            framing
          );
          return;
        }

        sendFrame(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(out) }],
              structuredContent: out,
              isError: false,
            },
          },
          framing
        );
      } catch (err) {
        recordUnexpectedCliException(effectiveCwd, `swarm-mcp-server.mjs:${toolName}`, err);
        const errPayload = err?.details || {
          ok: false,
          code: err?.code || 'SWARM_TOOL_ERROR',
          error: err instanceof Error ? err.message : String(err),
        };
        sendFrame(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(errPayload) }],
              structuredContent: errPayload,
              isError: true,
            },
          },
          framing
        );
      }
      return;
    }

    sendFrame(
      {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      },
      framing
    );
  };

  const enqueueRawMessage = (jsonText, framing) => {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      sendFrame({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, framing);
      return;
    }
    inFlightCount++;
    Promise.resolve(dispatchRpcObject(parsed, framing))
      .catch(() => {})
      .finally(() => {
        inFlightCount--;
        maybeFinishOnEof();
      });
  };

  const drainBuffer = (flushRemainder = false) => {
    while (rxBuf.length > 0) {
      let lead = 0;
      while (lead < rxBuf.length && (rxBuf[lead] === 0x0d || rxBuf[lead] === 0x0a)) {
        lead++;
      }
      if (lead > 0) rxBuf = rxBuf.subarray(lead);
      if (rxBuf.length === 0) break;

      const probeAscii = rxBuf.subarray(0, Math.min(rxBuf.length, 32)).toString('ascii');
      if (/^content-length\s*:/i.test(probeAscii)) {
        let sepIdx = rxBuf.indexOf('\r\n\r\n');
        let sepLen = 4;
        if (sepIdx === -1) {
          sepIdx = rxBuf.indexOf('\n\n');
          sepLen = 2;
        }
        if (sepIdx === -1) break;
        const headerText = rxBuf.subarray(0, sepIdx).toString('ascii');
        const m = /content-length\s*:\s*(\d+)/i.exec(headerText);
        if (!m) {
          rxBuf = rxBuf.subarray(sepIdx + sepLen);
          continue;
        }
        const contentLen = parseInt(m[1], 10);
        const bodyStart = sepIdx + sepLen;
        if (rxBuf.length < bodyStart + contentLen) break;
        const bodyText = rxBuf.subarray(bodyStart, bodyStart + contentLen).toString('utf8');
        rxBuf = rxBuf.subarray(bodyStart + contentLen);
        defaultFraming = 'content-length';
        enqueueRawMessage(bodyText, 'content-length');
      } else {
        const nlIdx = rxBuf.indexOf(0x0a);
        if (nlIdx === -1) {
          if (flushRemainder) {
            const tail = rxBuf.toString('utf8').trim();
            rxBuf = Buffer.alloc(0);
            if (tail) enqueueRawMessage(tail, defaultFraming);
          }
          break;
        }
        const line = rxBuf.subarray(0, nlIdx).toString('utf8').trim();
        rxBuf = rxBuf.subarray(nlIdx + 1);
        if (!line) continue;
        defaultFraming = 'ndjson';
        enqueueRawMessage(line, 'ndjson');
      }
    }
  };

  process.stdin.on('data', (chunk) => {
    const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
    rxBuf = rxBuf.length === 0 ? bufChunk : Buffer.concat([rxBuf, bufChunk]);
    drainBuffer(false);
  });

  process.stdin.on('end', () => {
    stdinEnded = true;
    drainBuffer(true);
    maybeFinishOnEof();
  });
}

// ============================================================================
// Live Terminal Watch Dashboard (`watch`) & CLI Entrypoint
// ============================================================================

function renderWatchSnapshot(mainRoot, slug) {
  const statusRes = handleSwarmAction({ cwd: mainRoot, action: 'status' });
  const boardRes = handleReadBoard({ cwd: mainRoot, limit: 12 });
  const interactionTag = statusRes.interactionMode ? `, policy=${statusRes.interactionMode}` : '';
  const lines = [
    `=== Eureka Swarm Live Board${statusRes.title ? `: ${statusRes.title}` : ''} (head=#${statusRes.head}, mode=${statusRes.executionMode}${interactionTag}) ===`,
    `Main Workspace: ${mainRoot}`,
  ];
  if (statusRes.pendingUserDecision) {
    const dec = statusRes.pendingUserDecision;
    lines.push(
      `[PAUSED · USER_DECISION_REQUIRED] ${dec.decisionId} (${dec.kind}): ${dec.title} -> ${DECISION_BRIEF_REL_PATH}`
    );
  }
  if (statusRes.pendingRetroApproval) {
    const retro = statusRes.pendingRetroApproval;
    lines.push(
      `[PAUSED · RETRO_APPROVAL_REQUIRED] ${retro.retroId}: ${retro.title || '经验复盘待确认'} -> ${RETRO_REPORT_REL_PATH}`
    );
  }
  lines.push('--- Roster ---');
  if (statusRes.members.length === 0) {
    lines.push('  (no workers spawned yet)');
  } else {
    for (const m of statusRes.members) {
      lines.push(`  @${m.name.padEnd(20)} [${m.state.padEnd(7)}] runner=${m.runner} workspace=${m.workspace}`);
    }
  }
  lines.push('--- Recent Messages ---');
  if (boardRes.messages.length === 0) {
    lines.push('  (board empty)');
  } else {
    for (const msg of boardRes.messages) {
      const preview = String(msg.text || '').replace(/\r?\n+/g, ' ').slice(0, 110);
      lines.push(`  #${String(msg.seq).padEnd(3)} @${msg.agent}: ${preview}`);
    }
  }
  return lines.join('\n');
}

const KNOWN_SWARM_SUBCOMMANDS = new Set([
  'mcp',
  'title',
  'status',
  'models',
  'add',
  'model',
  'kill',
  'merge',
  'dispatch',
  'talk',
  'handover',
  'report_bug',
  'diagnose',
  'post',
  'read',
  'wait',
  'watch',
  'daemon',
]);

const CLI_BOOLEAN_FLAGS = new Set([
  'mcp',
  'json',
  'all',
  'status',
  'cleanup',
  'harvest',
  'once',
  'help',
  'milestone-only',
  'active',
  'wait',
  'global',
]);

function parseSwarmCliArgs(argv) {
  const positionals = [];
  const flagTokens = [];
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (typeof tok === 'string' && tok.startsWith('--')) {
      const eq = tok.indexOf('=');
      if (eq > 2) {
        flagTokens.push(tok.slice(0, eq), tok.slice(eq + 1));
        continue;
      }
      const key = tok.slice(2);
      const next = argv[i + 1];
      flagTokens.push(tok);
      const nextIsSubcommand = positionals.length === 0 && next !== undefined && KNOWN_SWARM_SUBCOMMANDS.has(next);
      if (
        next !== undefined &&
        !next.startsWith('--') &&
        (!CLI_BOOLEAN_FLAGS.has(key) || /^(?:true|false|1|0|yes|no)$/i.test(next)) &&
        !nextIsSubcommand
      ) {
        flagTokens.push(next);
        i++;
      }
    } else if (typeof tok === 'string') {
      positionals.push(tok);
    }
  }
  return { positionals, flags: parseSafeFlags(flagTokens) };
}

const isMain = isDirectExecution(import.meta.filename);
if (isMain) {
  const { positionals, flags } = parseSwarmCliArgs(process.argv.slice(2));
  const sub = positionals[0] ? positionals[0].toLowerCase() : '';
  const cwd = typeof flags.cwd === 'string' && flags.cwd.trim() ? flags.cwd.trim() : process.env.EUREKA_SWARM_CWD || process.cwd();
  const executionMode = typeof flags['execution-mode'] === 'string' ? flags['execution-mode'] : '';

  if (flags.help) {
    console.log(
      'Usage: swarm-mcp-server.mjs [--mcp | mcp | title | status | models | add | model | kill | merge | dispatch | talk | handover | report_bug | diagnose | post | read | wait | watch] [--cwd <dir>] [--execution-mode <auto|cli|subagent>] [--json]'
    );
    process.exit(0);
  }

  // Launch Stdio MCP Server when `--mcp`, `mcp`, or invoked without subcommand on non-TTY stdio
  if (flags.mcp === true || sub === 'mcp' || (!sub && !process.stdin.isTTY)) {
    startMcpStdioServer({ cwd, executionMode });
  } else if (sub === 'daemon') {
    const mainRoot = resolveCanonicalProjectRoot(cwd);
    runEphemeralReactorDaemon(mainRoot).catch((err) => {
      process.stderr.write(`[swarm-daemon] ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    });
  } else {
    (async () => {
      try {
        let out;
        if (sub === 'title' || sub === 'status' || sub === 'models' || sub === 'add' || sub === 'model' || sub === 'kill' || sub === 'merge') {
          const briefText =
            typeof flags['brief-file'] === 'string' && fs.existsSync(flags['brief-file'])
              ? fs.readFileSync(flags['brief-file'], 'utf8')
              : flags.brief || positionals.slice(1).join(' ');
          out = handleSwarmAction({
            cwd,
            action: sub,
            name: flags.name || '',
            brief: briefText,
            model: flags.model || '',
            runner: flags.runner || '',
            workspace: flags.workspace || 'inherit',
            tasks: flags.tasks,
            n: flags.n ?? 1,
            fork: flags.fork || '',
            all: Boolean(flags.all),
            title: flags.title || positionals.slice(1).join(' '),
            cleanup: Boolean(flags.cleanup),
            harvest: Boolean(flags.harvest || flags.merge),
            executionMode,
          });
        } else if (sub === 'dispatch' || sub === 'talk' || sub === 'handover') {
          const messageText =
            typeof flags['message-file'] === 'string' && fs.existsSync(flags['message-file'])
              ? fs.readFileSync(flags['message-file'], 'utf8')
              : flags.message ?? flags.text ?? flags.brief ?? positionals.slice(1).join(' ');
          out = await handleSwarmAction({
            cwd,
            action: sub,
            message: String(messageText ?? ''),
            title: flags.title || '',
            model: flags.model || '',
            runner: flags.runner || '',
            executionMode,
            wait: flags.wait === undefined ? true : !/^(?:false|0|no)$/i.test(String(flags.wait)),
            timeout_sec: flags.timeout ?? flags['timeout-sec'],
            active: flags.active === true || /^(?:true|1|yes)$/i.test(String(flags.active ?? '')),
            note: flags.note || '',
            spawnReactorInProcess: sub === 'talk',
          });
        } else if (sub === 'report_bug') {
          const bugText =
            typeof flags['message-file'] === 'string' && fs.existsSync(flags['message-file'])
              ? fs.readFileSync(flags['message-file'], 'utf8')
              : flags.message ?? flags.text ?? flags.brief ?? positionals.slice(1).join(' ');
          out = handleSwarmAction({
            cwd,
            action: 'report_bug',
            name: flags.name || flags.as || '',
            message: String(bugText ?? ''),
            severity: flags.severity || 'P1',
            executionMode,
          });
        } else if (sub === 'diagnose') {
          const diagSub = positionals[1] ? positionals[1].toLowerCase() : 'status';
          const diagMsg =
            typeof flags['message-file'] === 'string' && fs.existsSync(flags['message-file'])
              ? fs.readFileSync(flags['message-file'], 'utf8')
              : flags.message ?? flags.text ?? positionals.slice(2).join(' ');
          out = runDiagnosticsCliAction({
            cwd,
            subcommand: diagSub,
            isGlobal: flags.global === true || /^(?:true|1|yes)$/i.test(String(flags.global ?? '')),
            message: String(diagMsg ?? ''),
            severity: flags.severity || 'P1',
            role: flags.as || flags.name || USER_LIAISON_NAME,
          });
        } else if (sub === 'post') {
          out = handlePostMessage({
            cwd,
            text: flags.text ?? flags.message ?? positionals.slice(1).join(' '),
            as: flags.as || '',
            instanceId: flags['instance-id'] || flags.instanceId || '',
            turnId: flags['turn-id'] || flags.turnId || '',
          });
        } else if (sub === 'read') {
          out = handleReadBoard({
            cwd,
            since: flags.since,
            limit: flags.limit ?? 20,
            seqs: flags.seqs,
            status: Boolean(flags.status),
          });
        } else if (sub === 'wait') {
          out = await handleSwarmWait({
            cwd,
            since: flags.since ?? 0,
            mentions_only: flags['mentions-only'],
            milestone_only: flags['milestone-only'],
            timeout_sec: flags.timeout ?? flags['timeout-sec'],
            timeoutMs: flags['timeout-ms'],
            as: flags.as || '',
          });
        } else if (sub === 'watch') {
          const slug = pluginSlug();
          const mainRoot = resolveCanonicalProjectRoot(cwd, slug);
          if (flags.once || !process.stdout.isTTY) {
            console.log(renderWatchSnapshot(mainRoot, slug));
            return;
          }
          const intervalMs = Math.max(250, Number(flags['interval-ms'] || 1000));
          const printLoop = () => {
            process.stdout.write('\x1Bc' + renderWatchSnapshot(mainRoot, slug) + '\n');
          };
          printLoop();
          setInterval(printLoop, intervalMs);
          return;
        } else {
          console.log(
            'Commands: mcp | title | status | models | add | model | kill | merge | dispatch | talk | handover | report_bug | diagnose | post | read | wait | watch'
          );
          process.exit(sub ? 2 : 0);
        }

        console.log(JSON.stringify(out, null, 2));
      } catch (err) {
        recordUnexpectedCliException(cwd, 'swarm-mcp-server.mjs', err);
        const payload = err?.details || {
          ok: false,
          code: err?.code || 'SWARM_CLI_ERROR',
          error: err instanceof Error ? err.message : String(err),
        };
        if (flags.json) {
          console.log(JSON.stringify(payload, null, 2));
        } else {
          console.error(payload.error || String(err));
        }
        process.exit(2);
      }
    })();
  }
}
