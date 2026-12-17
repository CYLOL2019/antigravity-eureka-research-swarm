#!/usr/bin/env node
/**
 * Universal 8-Host Pre-Bash Dynamic Swarm-Lease Guard (`pre-tool-bash.mjs` v2.3).
 *
 * Zero external npm dependencies (Node.js >= 20 built-ins only).
 * Usage: `node pre-tool-bash.mjs --host <claude|codex|gemini|cursor|vscode|windsurf|opencode|antigravity>` (stdin JSON).
 *
 * Semantics:
 *   - No active cluster lease (`board/meta.json` -> `clusterLeaseActive !== true`): every command is allowed,
 *     so everyday small foreground tasks have zero friction.
 *   - Background Swarm workers (`EUREKA_SWARM_WORKER_MODE=cli`, worker `EUREKA_SWARM_ROLE`, plugin subagent
 *     `agent_type`, or isolated worktree cwd) are always allowed (their own ownership/TCB guards apply).
 *   - While the lease is active, the foreground liaison may still run read-only and governance commands
 *     (`kickoff|decision|retro ...`, `doc check`, `layout-check`, `resource-steward-cli.mjs probe`,
 *     `swarm-mcp-server.mjs ...`), but is blocked (`SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED`) from
 *     worker-only research mutation CLIs and from writing to / deleting in / executing scripts inside the
 *     canonical project's `work/` tree. Paths are resolved (quote-aware, `cd`-tracking) against the real
 *     project root, so absolute plugin paths that merely contain a `work` segment are never misclassified.
 */
import * as os from 'node:os';
import * as path from 'node:path';
import {
  detectHostDialect,
  encodePreWriteDecision,
  extractHookCommonContext,
  extractPreBashCommand,
  normalizeAgentTypeToRole,
  parseHostFlag,
} from './lib-hook-adapter.mjs';
import {
  homeDir,
  isDirectExecution,
  isSwarmClusterLeaseActive,
  pluginSlug,
  readWorktreeLink,
} from './lib-swarm-scope.mjs';

export const SWARM_CLUSTER_ACTIVE_BASH_CODE = 'SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED';

const WORKER_ONLY_CLI_SUBCOMMANDS = [
  {
    script: 'research-ledger-cli.mjs',
    pairs: [
      ['evolution', new Set(['propose', 'freeze-matrix', 'audit-challenge', 'challenge'])],
      ['memory', new Set(['record-round', 'lock-baselines', 'add-topic', 'conclude-topic', 'check-novelty'])],
    ],
  },
  { script: 'resource-steward-cli.mjs', singles: new Set(['run-managed', 'allocate', 'prune-round']) },
  { script: 'forge-agent-cli.mjs', singles: new Set(['forge']) },
];

const MUTATION_VERBS = new Set([
  'rm',
  'rmdir',
  'del',
  'erase',
  'mv',
  'move',
  'cp',
  'copy',
  'mkdir',
  'md',
  'touch',
  'truncate',
  'tee',
  'dd',
  'ln',
  'chmod',
  'out-file',
  'set-content',
  'add-content',
  'clear-content',
  'new-item',
  'copy-item',
  'move-item',
  'remove-item',
  'rename-item',
]);

const INTERPRETERS = new Set([
  'python',
  'python3',
  'py',
  'node',
  'deno',
  'bun',
  'bash',
  'sh',
  'zsh',
  'pwsh',
  'powershell',
  'pytest',
  'cargo',
  'rscript',
  'julia',
  'torchrun',
  'accelerate',
  'make',
  'uv',
  'poetry',
]);

const COMMAND_PREFIX_WRAPPERS = new Set(['sudo', 'time', 'nohup', 'env', 'exec', 'nice', 'command', 'call', '&']);
const INTERPRETER_SUBVERBS = new Set(['run', 'exec', 'launch', 'test']);
const CHANGE_DIR_VERBS = new Set(['cd', 'pushd', 'chdir', 'set-location', 'sl']);

/**
 * Splits a shell command line into top-level segments on unquoted `;`, `&&`, `||`, `|`, `&`, and newlines
 * (redirections such as `2>&1` / `&>` are preserved inside their segment).
 */
export function splitShellSegments(command) {
  const s = String(command || '');
  const segments = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && quote === '"' && i + 1 < s.length) {
        cur += s[++i];
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    const isAmpSeparator = ch === '&' && s[i - 1] !== '>' && s[i + 1] !== '>';
    if (ch === ';' || ch === '\n' || ch === '\r' || ch === '|' || isAmpSeparator) {
      if (cur.trim()) segments.push(cur.trim());
      cur = '';
      if ((ch === '|' || ch === '&') && s[i + 1] === ch) i++;
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) segments.push(cur.trim());
  return segments;
}

/**
 * Quote-aware tokenizer for a single segment. Quotes are stripped (a quoted string is ONE token, so
 * board message payloads like `--message "rm work/x > y"` never look like commands), and unquoted
 * output redirections are emitted as standalone `>` / `>>` operator tokens.
 */
export function tokenizeShellSegment(segment) {
  const s = String(segment || '');
  const tokens = [];
  let cur = '';
  let hasCur = false;
  let quote = null;
  const flush = () => {
    if (hasCur) tokens.push(cur);
    cur = '';
    hasCur = false;
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && (s[i + 1] === '"' || s[i + 1] === '\\')) {
        cur += s[++i];
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      hasCur = true;
      continue;
    }
    if (/\s/.test(ch)) {
      flush();
      continue;
    }
    if (ch === '>') {
      if (/^(?:\d+|&)$/.test(cur)) {
        cur = '';
        hasCur = false;
      }
      flush();
      if (s[i + 1] === '>') {
        tokens.push('>>');
        i++;
      } else {
        tokens.push('>');
      }
      continue;
    }
    cur += ch;
    hasCur = true;
  }
  flush();
  return tokens;
}

function isFlagToken(tok) {
  return /^-{1,2}[A-Za-z0-9]/.test(tok) || /^\/[A-Za-z?]$/.test(tok);
}

function stripAssignmentPrefix(tok) {
  const m = /^[A-Za-z_][\w-]*[=:](.+)$/.exec(tok);
  return m && !/^[A-Za-z]:[\\/]/.test(tok) ? m[1] : tok;
}

function isInsideDir(dirAbs, targetAbs) {
  const rel = path.relative(dirAbs, targetAbs);
  if (rel === '') return true;
  return !rel.startsWith('..') && !path.isAbsolute(rel);
}

function commandBaseName(tok) {
  return path
    .basename(String(tok || '').replace(/\\/g, '/'))
    .toLowerCase()
    .replace(/\.(?:exe|cmd|bat|ps1)$/, '');
}

function matchesWorkerOnlyCli(tokens) {
  for (const spec of WORKER_ONLY_CLI_SUBCOMMANDS) {
    const idx = tokens.findIndex((t) => path.basename(t.replace(/\\/g, '/')).toLowerCase() === spec.script);
    if (idx < 0) continue;
    const rest = tokens.slice(idx + 1).map((t) => t.toLowerCase());
    if (spec.singles && rest.some((t) => spec.singles.has(t))) return true;
    if (spec.pairs) {
      for (let k = 0; k + 1 < rest.length; k++) {
        for (const [sub, actions] of spec.pairs) {
          if (rest[k] === sub && actions.has(rest[k + 1])) return true;
        }
      }
    }
  }
  return false;
}

/**
 * Classifies a shell command against the foreground lease rules.
 * `cwd` is the command's working directory and `workRoot` the canonical project's `work/` directory.
 * Returns `null` when allowed, else `{ rule, segment, target? }`.
 */
export function classifyForegroundBashCommand(command, { cwd = process.cwd(), workRoot = path.join(cwd, 'work') } = {}) {
  const workAbs = path.resolve(workRoot);
  let effectiveCwd = path.resolve(cwd);
  const insideWork = (rawTok) => {
    const tok = stripAssignmentPrefix(String(rawTok || '').trim());
    if (!tok || tok.startsWith('$') || tok.startsWith('%') || /^[a-z][a-z0-9+.-]*:\/\//i.test(tok)) return false;
    const expanded = tok === '~' || tok.startsWith('~/') ? path.join(homeDir(), tok.slice(1)) : tok;
    return isInsideDir(workAbs, path.resolve(effectiveCwd, expanded));
  };

  for (const segment of splitShellSegments(command)) {
    const tokens = tokenizeShellSegment(segment);
    if (tokens.length === 0) continue;

    // (a) Worker-only research mutation subcommands
    if (matchesWorkerOnlyCli(tokens)) {
      return { rule: 'worker-only-research-cli', segment };
    }

    // (b1) Output redirection targets (`>`, `>>`, `2>`, `&>`)
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] !== '>' && tokens[i] !== '>>') continue;
      const target = tokens[i + 1];
      if (target && !target.startsWith('&') && insideWork(target)) {
        return { rule: 'work-write-or-delete', segment, target };
      }
    }

    // Locate the command word (skipping env assignments and wrappers like sudo/env/time)
    let k = 0;
    while (
      k < tokens.length &&
      (COMMAND_PREFIX_WRAPPERS.has(tokens[k].toLowerCase()) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[k]))
    ) {
      k++;
    }
    if (k >= tokens.length) continue;
    const verb = commandBaseName(tokens[k]);
    const args = tokens.slice(k + 1).filter((t) => t !== '>' && t !== '>>');

    // (b2) Mutation verbs (also `git rm|mv`, `sed -i`) touching work/**
    const gitMutation = verb === 'git' && ['rm', 'mv', 'clean', 'checkout', 'restore'].includes(String(args[0] || '').toLowerCase());
    const sedInPlace = verb === 'sed' && args.some((a) => /^-i/.test(a) || a === '--in-place');
    if (MUTATION_VERBS.has(verb) || gitMutation || sedInPlace) {
      const targets = args.filter((a) => !isFlagToken(a));
      const hit = targets.find((a) => insideWork(a));
      if (hit) return { rule: 'work-write-or-delete', segment, target: hit };
      continue;
    }

    // Track `cd work/...` so later segments resolve relative paths correctly
    if (CHANGE_DIR_VERBS.has(verb)) {
      const dest = args.find((a) => !isFlagToken(a));
      if (dest && !dest.startsWith('$') && !dest.startsWith('-')) {
        const expanded = dest === '~' || dest.startsWith('~/') ? path.join(homeDir(), dest.slice(1)) : dest;
        effectiveCwd = path.resolve(effectiveCwd, expanded);
      }
      continue;
    }

    // (b3) Interpreter executing a script / manifest / test target under work/** (or cwd inside work/**)
    if (INTERPRETERS.has(verb)) {
      if (isInsideDir(workAbs, effectiveCwd)) {
        return { rule: 'work-script-execution', segment, target: effectiveCwd };
      }
      const firstPositional = args.find((a) => !isFlagToken(a) && !INTERPRETER_SUBVERBS.has(a.toLowerCase()));
      const anyWorkTarget = args.find((a) => !isFlagToken(a) && insideWork(a) && /[\\/.]/.test(a));
      const script = firstPositional && insideWork(firstPositional) ? firstPositional : null;
      if (script || (verb !== 'node' && verb !== 'pwsh' && verb !== 'powershell' && anyWorkTarget)) {
        return { rule: 'work-script-execution', segment, target: script || anyWorkTarget };
      }
    }
  }
  return null;
}

function isBackgroundWorkerCaller({ env, cwd, agentType, slug }) {
  if (String(env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli') return true;
  const envRole = String(env.EUREKA_SWARM_ROLE || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  if (envRole && envRole !== 'coordinator' && envRole !== 'orchestrator' && envRole !== 'user-liaison') return true;
  if (agentType && normalizeAgentTypeToRole(agentType, slug).role) return true;
  try {
    if (readWorktreeLink(path.resolve(cwd), slug).isWorktree) return true;
  } catch {
    return false;
  }
  return false;
}

/**
 * Finds the nearest ancestor (starting at `cwd`) whose `.<slug>/board/meta.json` holds an active cluster lease.
 */
function resolveLeasedProjectRoot(cwd, slug) {
  const stopTmp = path.resolve(os.tmpdir());
  const stopHome = path.resolve(homeDir());
  let cur = path.resolve(cwd);
  for (let depth = 0; depth < 8; depth++) {
    let canonical = cur;
    try {
      canonical = readWorktreeLink(cur, slug).mainRoot;
    } catch {
      canonical = cur;
    }
    if (isSwarmClusterLeaseActive(canonical, slug)) return canonical;
    const parent = path.dirname(cur);
    if (parent === cur || parent === stopTmp || parent === stopHome) break;
    cur = parent;
  }
  return null;
}

/**
 * Evaluates a Pre-Bash payload. Returns `{ allowed: true, ... }` or `{ allowed: false, code, rule, reason }`.
 */
export function evaluatePreBashGuard(payload = {}, options = {}) {
  const env = options.env || process.env;
  const slug = options.slug || pluginSlug();
  const ctx = extractHookCommonContext(payload, options.argv || [], options.host || null);
  const cwd = path.resolve(options.cwd || ctx.cwd || process.cwd());
  const command = typeof options.command === 'string' ? options.command : extractPreBashCommand(payload, ctx.host);
  if (!command) return { allowed: true, skipped: true };

  if (isBackgroundWorkerCaller({ env, cwd, agentType: ctx.agentType, slug })) {
    return { allowed: true, worker: true };
  }
  const leasedRoot = resolveLeasedProjectRoot(cwd, slug);
  if (!leasedRoot) {
    return { allowed: true };
  }

  const hit = classifyForegroundBashCommand(command, { cwd, workRoot: path.join(leasedRoot, 'work') });
  if (!hit) return { allowed: true, clusterLeaseActive: true };
  const preview = hit.segment.length > 160 ? `${hit.segment.slice(0, 157)}...` : hit.segment;
  return {
    allowed: false,
    code: SWARM_CLUSTER_ACTIVE_BASH_CODE,
    rule: hit.rule,
    reason: `[${slug}-lock] ${SWARM_CLUSTER_ACTIVE_BASH_CODE}: The background Swarm cluster (@res-controller) currently holds the work/** lease; the foreground liaison must not run research mutations or experiments directly (${hit.rule}: ${JSON.stringify(preview)}). Delegate via swarm({ action: "talk" | "dispatch" }), keep to read-only/governance commands, or call swarm({ action: "handover" }) only when the user explicitly asks you to do it yourself.`,
  };
}

function emitDecisionAndExit(host, decision) {
  const encoded = encodePreWriteDecision(host, decision);
  if (encoded.stderr) process.stderr.write(encoded.stderr);
  if (encoded.stdout) process.stdout.write(encoded.stdout);
  if (encoded.exitCode !== 0) process.exit(encoded.exitCode);
}

if (isDirectExecution(import.meta.filename)) {
  let raw = '';
  const argv = process.argv.slice(2);
  const explicitHost = parseHostFlag(argv);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    raw += chunk;
  });
  process.stdin.on('end', () => {
    let payload = {};
    try {
      payload = JSON.parse(raw || '{}');
      const host = detectHostDialect(payload, argv, explicitHost);
      const decision = evaluatePreBashGuard(payload, { argv, host });
      emitDecisionAndExit(host, decision.allowed ? { allowed: true } : { allowed: false, reason: decision.reason });
    } catch (err) {
      const host = explicitHost || detectHostDialect(payload, argv) || 'antigravity';
      const cwd = typeof payload?.cwd === 'string' && payload.cwd.trim() ? payload.cwd : process.cwd();
      let leaseActive = false;
      try {
        leaseActive = Boolean(resolveLeasedProjectRoot(cwd, pluginSlug()));
      } catch {
        leaseActive = false;
      }
      if (leaseActive && process.env.EUREKA_SWARM_WORKER_MODE !== 'cli') {
        emitDecisionAndExit(host, {
          allowed: false,
          reason: `[swarm-hook] Pre-Bash hook error while Swarm cluster lease is active (fail closed): ${err instanceof Error ? err.message : String(err)}`,
        });
      } else {
        emitDecisionAndExit(host, { allowed: true });
      }
    }
  });
}
