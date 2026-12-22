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
  FOREGROUND_EXPERIMENT_WORK_SUBDIRS,
  inspectCanonicalProjectCoordinates,
  isExecutableResearchScriptPath,
  validateCanonicalWorkspacePath,
} from './lib-canonical-paths.mjs';
import {
  homeDir,
  inspectTranscriptSubagentIdentity,
  isDirectExecution,
  isPlainObject,
  isSwarmClusterLeaseActive,
  isSwarmProjectIdleExperimentGuarded,
  pluginSlug,
  readWorktreeLink,
} from './lib-swarm-scope.mjs';
import { recordWorkspaceWriteAttribution } from './lib-write-attribution.mjs';
import { extractPayloadKeySkeleton, recordSwarmDiagnosticIncident } from './lib-swarm-diagnostics.mjs';

export const SWARM_CLUSTER_ACTIVE_BASH_CODE = 'SWARM_CLUSTER_ACTIVE_BASH_DELEGATE_REQUIRED';
export const FOREGROUND_EXPERIMENT_BASH_CODE = 'FOREGROUND_EXPERIMENT_BASH_DELEGATE_REQUIRED';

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
  'nodejs',
  'deno',
  'bun',
  'perl',
  'ruby',
  'php',
  'lua',
  'bash',
  'sh',
  'zsh',
  'dash',
  'ksh',
  'pwsh',
  'powershell',
  'cmd',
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

const SHELL_WRAPPERS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'pwsh', 'powershell', 'cmd']);
const CODE_INTERPRETERS = new Set([
  'python',
  'python3',
  'py',
  'node',
  'nodejs',
  'deno',
  'bun',
  'perl',
  'ruby',
  'rscript',
  'julia',
  'php',
  'lua',
]);
const ALLOWLISTED_GOVERNANCE_CLIS = new Set([
  'research-ledger-cli.mjs',
  'swarm-mcp-server.mjs',
  'resource-steward-cli.mjs',
  'forge-agent-cli.mjs',
  'self-update-cli.mjs',
]);
const NON_SHELL_WRITE_TOOLS = new Set([
  'write',
  'edit',
  'multiedit',
  'notebookedit',
  'apply_patch',
  'patch',
  'write_file',
  'edit_file',
  'replace',
  'strreplace',
  'create_file',
  'replace_string_in_file',
  'multi_replace_string_in_file',
  'editnotebook',
  'pre_write_code',
  'beforefileedit',
]);
const EXPLICIT_SHELL_TOOLS = new Set([
  'bash',
  'sh',
  'zsh',
  'shell',
  'shell_command',
  'exec_command',
  'local_shell',
  'cmd',
  'pwsh',
  'powershell',
  'terminal',
  'run_command',
  'run_shell_command',
  'execute_command',
  'execute_bash',
  'pre_run_command',
  'beforeshellexecution',
]);
const GIT_FLAGS_WITH_VALUE = new Set([
  '-c',
  '-C',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--super-prefix',
  '--config-env',
  '--exec-path',
]);
const GIT_MUTATION_SUBCOMMANDS = new Set(['rm', 'mv', 'clean', 'checkout', 'restore', 'reset', 'apply', 'stash']);

const COMMAND_PREFIX_WRAPPERS = new Set(['sudo', 'time', 'nohup', 'env', 'exec', 'nice', 'command', 'call', '&', '{', '}']);
const INTERPRETER_SUBVERBS = new Set(['run', 'exec', 'launch', 'test']);
const CHANGE_DIR_VERBS = new Set(['cd', 'pushd', 'chdir', 'set-location', 'sl']);

function isInterpreterVerb(verb) {
  return INTERPRETERS.has(verb) || /^python(?:\d+(?:\.\d+)*)?$/.test(verb);
}

function isCodeInterpreterVerb(verb) {
  return CODE_INTERPRETERS.has(verb) || /^python(?:\d+(?:\.\d+)*)?$/.test(verb);
}

/**
 * Splits a shell command line into top-level segments on unquoted `;`, `&&`, `||`, `|`, `&`,
 * subshell/command-substitution `(`, `)`, `` ` ``, and newlines (redirections such as `2>&1` / `&>`
 * are preserved inside their segment).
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
    if (
      ch === ';' ||
      ch === '\n' ||
      ch === '\r' ||
      ch === '|' ||
      isAmpSeparator ||
      ch === '(' ||
      ch === ')' ||
      ch === '`'
    ) {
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

function parseGitInvocation(args, effectiveCwd) {
  let gitCwd = effectiveCwd;
  let i = 0;
  while (i < args.length) {
    const a = args[i];
    if (a === '--') {
      i++;
      break;
    }
    if (!a.startsWith('-')) break;
    if ((a === '-C' || a === '--work-tree') && i + 1 < args.length) {
      gitCwd = path.resolve(gitCwd, args[++i].replace(/\\/g, '/'));
      i++;
      continue;
    }
    if (a.startsWith('-C') && a.length > 2) {
      gitCwd = path.resolve(gitCwd, a.slice(2).replace(/\\/g, '/'));
      i++;
      continue;
    }
    if (a.startsWith('--work-tree=')) {
      gitCwd = path.resolve(gitCwd, a.slice('--work-tree='.length).replace(/\\/g, '/'));
      i++;
      continue;
    }
    if (GIT_FLAGS_WITH_VALUE.has(a) && i + 1 < args.length) {
      i += 2;
      continue;
    }
    i++;
  }
  const subcommand = i < args.length ? String(args[i] || '').toLowerCase() : '';
  const restArgs = i < args.length ? args.slice(i + 1) : [];
  return { gitCwd, subcommand, restArgs };
}

function referencesWorkLiteral(codeStr) {
  return /(?:^|[^A-Za-z0-9_-])work(?:$|[^A-Za-z0-9_-])/i.test(String(codeStr || ''));
}

function extractInlineInterpreterCode(verb, args, segment) {
  const codes = [];
  let hasInline = false;
  if (/<</.test(segment)) {
    hasInline = true;
    codes.push(segment);
  }
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const lower = a.toLowerCase();
    if (a === '--') break;
    if (a === '-') {
      hasInline = true;
      codes.push(segment);
      continue;
    }
    if (/^python(?:\d+(?:\.\d+)*)?$/.test(verb) || verb === 'py') {
      if (/^-[A-Za-z]*c$/.test(a)) {
        hasInline = true;
        if (i + 1 < args.length) codes.push(args[i + 1]);
      } else if (a.startsWith('-c') && a.length > 2) {
        hasInline = true;
        codes.push(a.slice(2));
      }
      continue;
    }
    if (verb === 'node' || verb === 'nodejs' || verb === 'bun') {
      if (lower === '-e' || lower === '--eval' || lower === '-p' || lower === '--print') {
        hasInline = true;
        if (i + 1 < args.length) codes.push(args[i + 1]);
      } else if (lower.startsWith('--eval=')) {
        hasInline = true;
        codes.push(a.slice('--eval='.length));
      } else if (lower.startsWith('--print=')) {
        hasInline = true;
        codes.push(a.slice('--print='.length));
      }
      continue;
    }
    if (verb === 'deno' && lower === 'eval' && i === 0) {
      hasInline = true;
      codes.push(...args.slice(1).filter((x) => !isFlagToken(x)));
      break;
    }
    if (
      (verb === 'perl' || verb === 'ruby' || verb === 'rscript' || verb === 'julia' || verb === 'lua') &&
      (a === '-e' || a === '-E')
    ) {
      hasInline = true;
      if (i + 1 < args.length) codes.push(args[i + 1]);
      continue;
    }
    if (verb === 'php' && lower === '-r') {
      hasInline = true;
      if (i + 1 < args.length) codes.push(args[i + 1]);
    }
  }
  return { hasInline, codes };
}

/**
 * Classifies a shell command against the foreground lease rules.
 * `cwd` is the command's working directory and `workRoot` the canonical project's `work/` directory.
 * Returns `null` when allowed, else `{ rule, segment, target? }`.
 */
export function classifyForegroundBashCommand(
  command,
  { cwd = process.cwd(), workRoot = path.join(cwd, 'work') } = {},
  _depth = 0
) {
  if (_depth > 4) {
    return { rule: 'work-script-execution', segment: String(command || '').slice(0, 160) };
  }
  const workAbs = path.resolve(workRoot);
  let effectiveCwd = path.resolve(cwd);
  const insideWorkFrom = (baseDir, rawTok) => {
    let tok = stripAssignmentPrefix(String(rawTok || '').trim());
    tok = tok.replace(/^["']+|["']+$/g, '').trim();
    if (!tok || tok === '--' || tok.startsWith('$') || tok.startsWith('%') || /^[a-z][a-z0-9+.-]*:\/\//i.test(tok)) {
      return false;
    }
    const normSep = tok.replace(/\\/g, '/');
    const expanded = normSep === '~' || normSep.startsWith('~/') ? path.join(homeDir(), normSep.slice(1)) : normSep;
    return isInsideDir(workAbs, path.resolve(baseDir, expanded));
  };
  const insideWork = (rawTok) => insideWorkFrom(effectiveCwd, rawTok);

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

    // Locate the command word (skipping env assignments and wrappers like sudo/env/time/{/})
    let k = 0;
    while (
      k < tokens.length &&
      (COMMAND_PREFIX_WRAPPERS.has(tokens[k].toLowerCase()) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[k]))
    ) {
      k++;
    }
    if (k >= tokens.length) continue;
    const rawCmdTok = tokens[k];
    // Direct executable / script path inside work/** (e.g. `./work/run.sh`, `work\run.bat`, `/abs/.../work/run.sh`)
    if (
      (/[\\/]/.test(rawCmdTok) || /\.(?:sh|bat|cmd|ps1|py|mjs|cjs|js|ts|pl|rb|exe|out)$/i.test(rawCmdTok)) &&
      insideWork(rawCmdTok)
    ) {
      return { rule: 'work-script-execution', segment, target: rawCmdTok };
    }

    const verb = commandBaseName(rawCmdTok);
    const args = tokens.slice(k + 1).filter((t) => t !== '>' && t !== '>>');

    // (b2) Mutation verbs (also `git [-C <dir>] [--flags] rm|mv|clean|checkout|restore|reset|apply|stash`, `sed -i`) touching work/**
    if (verb === 'git') {
      const gitParsed = parseGitInvocation(args, effectiveCwd);
      if (GIT_MUTATION_SUBCOMMANDS.has(gitParsed.subcommand)) {
        if (isInsideDir(workAbs, gitParsed.gitCwd)) {
          return { rule: 'work-write-or-delete', segment, target: gitParsed.gitCwd };
        }
        const targets = gitParsed.restArgs.filter((a) => a !== '--' && !isFlagToken(a));
        const hit = targets.find((a) => insideWorkFrom(gitParsed.gitCwd, a));
        if (hit) return { rule: 'work-write-or-delete', segment, target: hit };
      }
      continue;
    }

    const sedInPlace = verb === 'sed' && args.some((a) => /^-i/.test(a) || a === '--in-place');
    if (MUTATION_VERBS.has(verb) || sedInPlace) {
      const targets = args.filter((a) => a !== '--' && !isFlagToken(a));
      const hit = targets.find((a) => insideWork(a));
      if (hit) return { rule: 'work-write-or-delete', segment, target: hit };
      continue;
    }

    // Track `cd work/...` so later segments resolve relative paths correctly
    if (CHANGE_DIR_VERBS.has(verb)) {
      const dest = args.find((a) => !isFlagToken(a));
      if (dest && !dest.startsWith('$') && !dest.startsWith('-')) {
        const normDest = dest.replace(/^["']+|["']+$/g, '').replace(/\\/g, '/');
        const expanded =
          normDest === '~' || normDest.startsWith('~/') ? path.join(homeDir(), normDest.slice(1)) : normDest;
        effectiveCwd = path.resolve(effectiveCwd, expanded);
      }
      continue;
    }

    // (b3) Shell wrappers (`bash -lc "..."`, `pwsh -Command "..."`, `cmd /c "..."`) -> recursive classification
    if (SHELL_WRAPPERS.has(verb)) {
      if (isInsideDir(workAbs, effectiveCwd)) {
        return { rule: 'work-script-execution', segment, target: effectiveCwd };
      }
      if ((verb === 'pwsh' || verb === 'powershell') && args.some((a) => /^-(?:e|ec|enc|encodedcommand)$/i.test(a))) {
        return { rule: 'work-script-execution', segment, target: 'EncodedCommand' };
      }
      let wrapperFlagIdx = -1;
      if (verb === 'cmd') {
        wrapperFlagIdx = args.findIndex((a) => /^\/[A-Za-z]*[ck]$/i.test(a));
      } else if (verb === 'pwsh' || verb === 'powershell') {
        wrapperFlagIdx = args.findIndex((a) => /^-(?:c|command)$/i.test(a));
      } else {
        wrapperFlagIdx = args.findIndex((a) => /^-[A-Za-z]*c$/.test(a) || a === '--command');
      }
      if (wrapperFlagIdx >= 0) {
        const subSingle = args[wrapperFlagIdx + 1] || '';
        if (subSingle) {
          const hitSingle = classifyForegroundBashCommand(
            subSingle,
            { cwd: effectiveCwd, workRoot: workAbs },
            _depth + 1
          );
          if (hitSingle) return hitSingle;
        }
        if (args.length > wrapperFlagIdx + 2) {
          const subJoined = args.slice(wrapperFlagIdx + 1).join(' ');
          const hitJoined = classifyForegroundBashCommand(
            subJoined,
            { cwd: effectiveCwd, workRoot: workAbs },
            _depth + 1
          );
          if (hitJoined) return hitJoined;
          const extraWorkArg = args.slice(wrapperFlagIdx + 2).find((a) => !isFlagToken(a) && insideWork(a));
          if (extraWorkArg) return { rule: 'work-script-execution', segment, target: extraWorkArg };
        }
        continue;
      }
      // PowerShell without `-File` treats a quoted command string as `-Command`
      if ((verb === 'pwsh' || verb === 'powershell') && !args.some((a) => /^-(?:f|file)$/i.test(a))) {
        const pos = args.filter((a) => !isFlagToken(a));
        if (pos.length > 0 && pos.some((p) => /[\s;|><()]/.test(p))) {
          const hitPwsh = classifyForegroundBashCommand(
            pos.join(' '),
            { cwd: effectiveCwd, workRoot: workAbs },
            _depth + 1
          );
          if (hitPwsh) return hitPwsh;
        }
      }
    }

    // (b4) Interpreter executing inline code (`python -c`, `node -e`, `deno eval`) or a script/target under work/**
    if (isInterpreterVerb(verb)) {
      if (isInsideDir(workAbs, effectiveCwd)) {
        return { rule: 'work-script-execution', segment, target: effectiveCwd };
      }
      const firstPositional = args.find((a) => a !== '--' && !isFlagToken(a) && !INTERPRETER_SUBVERBS.has(a.toLowerCase()));
      const inlineInfo = isCodeInterpreterVerb(verb)
        ? extractInlineInterpreterCode(verb, args, segment)
        : { hasInline: false, codes: [] };
      if (inlineInfo.hasInline) {
        const workPosArg = args.find((a) => a !== '--' && !isFlagToken(a) && insideWork(a));
        if (workPosArg || inlineInfo.codes.some((code) => referencesWorkLiteral(code))) {
          return { rule: 'work-script-execution', segment, target: workPosArg || 'inline-code' };
        }
        continue;
      }
      const firstPosBase = firstPositional ? path.basename(firstPositional.replace(/\\/g, '/')).toLowerCase() : '';
      const isAllowlistedGovernanceNodeCli =
        (verb === 'node' || verb === 'nodejs') && ALLOWLISTED_GOVERNANCE_CLIS.has(firstPosBase);
      if (isAllowlistedGovernanceNodeCli) {
        continue;
      }
      const anyWorkTarget = args.find((a) => a !== '--' && !isFlagToken(a) && insideWork(a));
      const script = firstPositional && insideWork(firstPositional) ? firstPositional : null;
      if (script || anyWorkTarget) {
        return { rule: 'work-script-execution', segment, target: script || anyWorkTarget };
      }
    }
  }
  return null;
}

function resolveBackgroundWorkerIdentity({ env, cwd, agentType, transcriptPath = '', payload = null, slug }) {
  if (String(env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli') {
    const r = String(env.EUREKA_SWARM_ROLE || '').trim().replace(/^@+/, '').toLowerCase();
    return { isWorker: true, role: r || null };
  }
  const envRole = String(env.EUREKA_SWARM_ROLE || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  if (envRole && envRole !== 'coordinator' && envRole !== 'orchestrator' && envRole !== 'user-liaison') {
    return { isWorker: true, role: envRole };
  }
  if (agentType) {
    const normAgent = normalizeAgentTypeToRole(agentType, slug);
    if (normAgent.role) return { isWorker: true, role: normAgent.role };
  }
  try {
    const wt = readWorktreeLink(path.resolve(cwd), slug);
    if (wt.isWorktree) return { isWorker: true, role: wt.worker || null };
  } catch {
    /* ignore */
  }
  if (transcriptPath) {
    const sub = inspectTranscriptSubagentIdentity(transcriptPath, slug);
    if (sub.role) return { isWorker: true, role: sub.role };
    if (sub.isSubagent) return { isWorker: true, role: null };
  }
  if (isPlainObject(payload) && typeof payload.parent_thread_id === 'string' && payload.parent_thread_id.trim()) {
    return { isWorker: true, role: null };
  }
  return { isWorker: false, role: null };
}

function isBackgroundWorkerCaller({ env, cwd, agentType, transcriptPath = '', payload = null, slug }) {
  return resolveBackgroundWorkerIdentity({ env, cwd, agentType, transcriptPath, payload, slug }).isWorker;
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

function resolveIdleGuardedProjectRoot(cwd, slug) {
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
    if (isSwarmProjectIdleExperimentGuarded(canonical, slug)) return canonical;
    const parent = path.dirname(cur);
    if (parent === cur || parent === stopTmp || parent === stopHome) break;
    cur = parent;
  }
  return null;
}

function classifyProjectIdleForegroundBash(command, { cwd, projectRoot, slug }) {
  const workRoot = path.join(projectRoot, 'work');
  const hit = classifyForegroundBashCommand(command, { cwd, workRoot });
  const coords = inspectCanonicalProjectCoordinates(projectRoot, { slug });
  if (hit) {
    if (hit.rule === 'worker-only-research-cli' || hit.rule === 'work-script-execution') {
      return { hit, coords };
    }
    if (hit.rule === 'work-write-or-delete' && hit.target) {
      const absTarget = path.resolve(cwd, String(hit.target).replace(/^["']+|["']+$/g, ''));
      const rel = path.relative(projectRoot, absTarget).replace(/\\/g, '/');
      const segs = rel.split('/').filter(Boolean);
      const canon = validateCanonicalWorkspacePath({ relPosix: rel, projectRoot, slug, coords, enforceDocZoneScripts: true });
      const isMkdirSeg = /^\s*(?:mkdir|md|new-item)\b/i.test(hit.segment);
      const hitsExecSubtree =
        segs[0] === 'work' &&
        segs.length >= 2 &&
        FOREGROUND_EXPERIMENT_WORK_SUBDIRS.has(segs[1]) &&
        !(segs[1] === 'topics' && segs.length === 4 && segs[3] === 'TOPIC.md');
      if (hitsExecSubtree || isExecutableResearchScriptPath(rel) || (isMkdirSeg && !canon.ok)) {
        return { hit, coords };
      }
    }
  }

  let effectiveCwd = path.resolve(cwd);
  for (const segment of splitShellSegments(command)) {
    const tokens = tokenizeShellSegment(segment);
    if (tokens.length === 0) continue;
    for (let i = 0; i < tokens.length; i++) {
      if ((tokens[i] === '>' || tokens[i] === '>>') && tokens[i + 1] && !tokens[i + 1].startsWith('&')) {
        const absT = path.resolve(effectiveCwd, tokens[i + 1]);
        if (isInsideDir(projectRoot, absT) && !isInsideDir(workRoot, absT)) {
          const rel = path.relative(projectRoot, absT).replace(/\\/g, '/');
          if (!validateCanonicalWorkspacePath({ relPosix: rel, projectRoot, slug, coords }).ok) {
            return { hit: { rule: 'non-canonical-root-write', segment, target: tokens[i + 1] }, coords };
          }
        }
      }
    }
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
    if (CHANGE_DIR_VERBS.has(verb)) {
      const dest = args.find((a) => !isFlagToken(a));
      if (dest && !dest.startsWith('$')) effectiveCwd = path.resolve(effectiveCwd, dest);
      continue;
    }
    if (MUTATION_VERBS.has(verb)) {
      for (const a of args.filter((x) => x !== '--' && !isFlagToken(x))) {
        const absA = path.resolve(effectiveCwd, a);
        if (isInsideDir(projectRoot, absA)) {
          const rel = path.relative(projectRoot, absA).replace(/\\/g, '/');
          const probeRel = /^(?:mkdir|md|new-item)$/i.test(verb) ? `${rel}/.keep` : rel;
          if (!validateCanonicalWorkspacePath({ relPosix: probeRel, projectRoot, slug, coords }).ok) {
            return { hit: { rule: 'non-canonical-path-mutation', segment, target: a }, coords };
          }
        }
      }
      continue;
    }
    if (isInterpreterVerb(verb)) {
      const firstPos = args.find((a) => a !== '--' && !isFlagToken(a) && !INTERPRETER_SUBVERBS.has(a.toLowerCase()));
      const firstBase = firstPos ? path.basename(firstPos.replace(/\\/g, '/')).toLowerCase() : '';
      if ((verb === 'node' || verb === 'nodejs') && ALLOWLISTED_GOVERNANCE_CLIS.has(firstBase)) continue;
      if (firstPos) {
        const absScript = path.resolve(effectiveCwd, firstPos);
        if (isInsideDir(projectRoot, absScript) && isExecutableResearchScriptPath(absScript)) {
          return { hit: { rule: 'root-script-execution', segment, target: firstPos }, coords };
        }
      }
    }
  }
  return null;
}

function classifyPayloadToolKind(payload) {
  if (!isPlainObject(payload)) return 'malformed';
  const candidates = [
    payload.tool_name,
    payload.tool,
    payload.agent_action_name,
    payload.hook_event_name === 'beforeFileEdit' ? 'beforefileedit' : '',
    payload.hook_event_name === 'beforeShellExecution' ? 'beforeshellexecution' : '',
    payload.toolCall?.name,
  ]
    .filter((x) => typeof x === 'string' && x.trim())
    .map((x) => x.trim().toLowerCase());
  if (candidates.some((t) => NON_SHELL_WRITE_TOOLS.has(t))) return 'write';
  if (candidates.some((t) => EXPLICIT_SHELL_TOOLS.has(t))) return 'shell';
  if (Object.keys(payload).length === 0) return 'empty';
  return 'other';
}

function extractFallbackCwdsFromRaw(raw, payload, env) {
  const candidates = [];
  const push = (v) => {
    if (typeof v === 'string' && v.trim()) candidates.push(path.resolve(v.trim()));
  };
  push(payload?.cwd);
  if (typeof raw === 'string' && raw) {
    const m = /"cwd"\s*:\s*"((?:\\.|[^"\\])+)"/.exec(raw);
    if (m) {
      try {
        push(JSON.parse(`"${m[1]}"`));
      } catch {
        push(m[1]);
      }
    }
  }
  push(env?.EUREKA_SWARM_CWD);
  push(process.cwd());
  return [...new Set(candidates)];
}

/**
 * Evaluates a Pre-Bash payload. Returns `{ allowed: true, ... }` or `{ allowed: false, code, rule, reason }`.
 */
export function evaluatePreBashGuard(payload = {}, options = {}) {
  const env = options.env || process.env;
  const slug = options.slug || pluginSlug();
  if (!isPlainObject(payload)) {
    const fallbackCwd = path.resolve(options.cwd || env.EUREKA_SWARM_CWD || process.cwd());
    if (
      !isBackgroundWorkerCaller({ env, cwd: fallbackCwd, agentType: '', slug }) &&
      resolveLeasedProjectRoot(fallbackCwd, slug)
    ) {
      return {
        allowed: false,
        code: SWARM_CLUSTER_ACTIVE_BASH_CODE,
        rule: 'malformed-bash-payload',
        reason: `[${slug}-lock] ${SWARM_CLUSTER_ACTIVE_BASH_CODE}: Malformed non-object Pre-Bash payload rejected while Swarm cluster lease is active (fail closed).`,
      };
    }
    return { allowed: true, skipped: true };
  }

  const ctx = extractHookCommonContext(payload, options.argv || [], options.host || null);
  const cwd = path.resolve(options.cwd || ctx.cwd || env.EUREKA_SWARM_CWD || process.cwd());
  const toolKind = classifyPayloadToolKind(payload);
  if (toolKind === 'write') {
    return { allowed: true, skipped: true };
  }

  const workerInfo = resolveBackgroundWorkerIdentity({
    env,
    cwd,
    agentType: ctx.agentType,
    transcriptPath: ctx.transcriptPath,
    payload,
    slug,
  });

  const hasSubagentHint = Boolean(
    payload?.parent_thread_id ||
      payload?.parent_session_id ||
      payload?.parent_tool_use_id ||
      payload?.subagent_type ||
      payload?.agent_type ||
      ctx.agentType ||
      (ctx.transcriptPath && inspectTranscriptSubagentIdentity(ctx.transcriptPath, slug).isSubagent)
  );

  const command = typeof options.command === 'string' ? options.command.trim() : extractPreBashCommand(payload, ctx.host);
  if (!command) {
    if (toolKind === 'shell' || toolKind === 'empty') {
      const leasedForEmpty = !workerInfo.isWorker ? resolveLeasedProjectRoot(cwd, slug) : null;
      if (leasedForEmpty) {
        if (hasSubagentHint) {
          recordSwarmDiagnosticIncident(leasedForEmpty, {
            dimension: 'D2',
            severity: 'P1',
            code: 'SUBAGENT_LEASE_MISIDENTIFIED',
            role: String(ctx.agentType || payload?.subagent_type || 'subagent'),
            module: 'plugin/hooks/pre-tool-bash.mjs:evaluatePreBashGuard',
            humanSummary: '携带子代理信号的 Shell 调用未被识别为后台成员且命令提取为空，触发前台集群租约锁拦截。',
            detail: `rule=empty-or-unparseable-bash-payload ${extractPayloadKeySkeleton(payload)}`,
            autoProtectionTaken: '已按 Fail-Closed 拦截并记录子代理输入键名骨架',
            slug,
            env,
          });
        }
        return {
          allowed: false,
          code: SWARM_CLUSTER_ACTIVE_BASH_CODE,
          rule: 'empty-or-unparseable-bash-payload',
          reason: `[${slug}-lock] ${SWARM_CLUSTER_ACTIVE_BASH_CODE}: Empty or unparseable shell command payload rejected while Swarm cluster lease is active (fail closed).`,
        };
      }
    }
    return { allowed: true, skipped: true };
  }

  if (workerInfo.isWorker) {
    if (resolveLeasedProjectRoot(cwd, slug) || workerInfo.role) {
      recordWorkspaceWriteAttribution(cwd, {
        actorRole: workerInfo.role,
        isForeground: false,
        isSubagent: true,
        sessionId: ctx.sessionId,
        kind: 'bash',
        allowed: true,
        slug,
      });
    }
    return { allowed: true, worker: true, role: workerInfo.role };
  }
  const leasedRoot = resolveLeasedProjectRoot(cwd, slug);
  if (!leasedRoot) {
    const idleRoot = resolveIdleGuardedProjectRoot(cwd, slug);
    if (idleRoot) {
      const idleHit = classifyProjectIdleForegroundBash(command, { cwd, projectRoot: idleRoot, slug });
      if (idleHit) {
        const preview = idleHit.hit.segment.length > 160 ? `${idleHit.hit.segment.slice(0, 157)}...` : idleHit.hit.segment;
        const c = idleHit.coords;
        return {
          allowed: false,
          code: FOREGROUND_EXPERIMENT_BASH_CODE,
          rule: idleHit.hit.rule,
          reason: `[${slug}-lock] ${FOREGROUND_EXPERIMENT_BASH_CODE}: Active research project is in PROJECT_IDLE on topic "${c.activeTopic}" (next canonical slot: ${c.activeTopic} / ${c.nextRoundId} / b1..bk). Foreground @user-liaison must not execute ad-hoc experiments or create non-canonical folders (${idleHit.hit.rule}: ${JSON.stringify(preview)}). Delegate follow-up experiments via swarm({ action: "talk" | "dispatch" }) so @res-controller records them under "${c.nextMethodsSlot}" & "${c.nextRawMetricsSlot}" (or call swarm({ action: "handover" }) only when the user explicitly requests manual execution).`,
        };
      }
    }
    return { allowed: true };
  }

  const hit = classifyForegroundBashCommand(command, { cwd, workRoot: path.join(leasedRoot, 'work') });
  if (!hit) return { allowed: true, clusterLeaseActive: true };
  if (hasSubagentHint) {
    recordSwarmDiagnosticIncident(leasedRoot, {
      dimension: 'D2',
      severity: 'P1',
      code: 'SUBAGENT_LEASE_MISIDENTIFIED',
      role: String(ctx.agentType || payload?.subagent_type || 'subagent'),
      module: 'plugin/hooks/pre-tool-bash.mjs:evaluatePreBashGuard',
      humanSummary: '携带子代理信号 (subagent/parent_session) 的 Bash 命令未被识别为后台成员，误触发前台集群租约锁拦截。',
      detail: `rule=${hit.rule} ${extractPayloadKeySkeleton(payload)}`,
      autoProtectionTaken: '已阻断越权命令并记录子代理协议线索供身份识别升级',
      slug,
      env,
    });
  }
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
    let payload = null;
    try {
      if (!raw.trim()) {
        throw new Error('Empty Pre-Bash hook stdin payload');
      }
      payload = JSON.parse(raw);
      if (!isPlainObject(payload)) {
        throw new Error('Pre-Bash hook stdin payload must be a JSON object');
      }
      const host = detectHostDialect(payload, argv, explicitHost);
      const decision = evaluatePreBashGuard(payload, { argv, host });
      emitDecisionAndExit(host, decision.allowed ? { allowed: true } : { allowed: false, reason: decision.reason });
    } catch (err) {
      const slug = pluginSlug();
      const host = explicitHost || detectHostDialect(isPlainObject(payload) ? payload : {}, argv) || 'antigravity';
      const candidateCwds = extractFallbackCwdsFromRaw(raw, payload, process.env);
      const primaryCwd = candidateCwds[0] || process.cwd();
      let leaseActive = false;
      try {
        leaseActive = candidateCwds.some((c) => Boolean(resolveLeasedProjectRoot(c, slug)));
      } catch {
        leaseActive = true;
      }
      recordSwarmDiagnosticIncident(primaryCwd, {
        dimension: 'D2',
        severity: 'P1',
        code: 'HOOK_RUNTIME_ERROR',
        role: 'hook',
        module: 'plugin/hooks/pre-tool-bash.mjs',
        humanSummary: `Pre-Bash 钩子解析或执行异常：${err instanceof Error ? err.message : String(err)}`,
        detail: err instanceof Error ? err.stack || err.message : String(err),
        autoProtectionTaken: leaseActive ? '集群租约活跃期已按 Fail-Closed 拦截异常调用' : '无活跃租约，已安全放行',
        slug,
      });
      if (leaseActive && !isBackgroundWorkerCaller({ env: process.env, cwd: primaryCwd, agentType: '', slug })) {
        emitDecisionAndExit(host, {
          allowed: false,
          reason: `[${slug}-lock] ${SWARM_CLUSTER_ACTIVE_BASH_CODE}: Pre-Bash hook error while Swarm cluster lease is active (fail closed): ${err instanceof Error ? err.message : String(err)}`,
        });
      } else {
        emitDecisionAndExit(host, { allowed: true });
      }
    }
  });
}
