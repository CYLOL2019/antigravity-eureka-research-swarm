#!/usr/bin/env node
/**
 * Cross-Platform CLI Auto-Restart Launcher for Eureka Research Swarm (v2.8.1).
 *
 * Wraps `claude`, `codex`, or `gemini` in an interactive supervisor loop so that
 * 1-click self-upgrades (`self-update-cli.mjs upgrade`) can signal an immediate,
 * zero-retype auto-restart into a fresh CLI conversation within the same terminal.
 *
 * Usage:
 *   eureka <claude|codex|gemini> [cli-args...]
 *   eureka --version
 *   eureka --help
 */
import { spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export const ALLOWED_RUNNERS = Object.freeze(['claude', 'codex', 'gemini']);
export const MAX_AUTO_RESTARTS = 3;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeSignalObject(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
  const clean = Object.create(null);
  for (const [k, v] of Object.entries(val)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

export function readLauncherVersion() {
  const candidates = [
    path.resolve(import.meta.dirname, '..', 'runtime', 'plugin.json'),
    path.resolve(import.meta.dirname, '..', 'plugin', 'plugin.json'),
    path.resolve(import.meta.dirname, '..', 'package.json'),
  ];
  for (const manifestPath of candidates) {
    try {
      if (!fs.existsSync(manifestPath)) continue;
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (parsed && typeof parsed.version === 'string' && parsed.version.trim()) {
        return parsed.version.trim();
      }
    } catch {
      /* continue */
    }
  }
  return '2.8.1';
}

export function parseLauncherArgs(argv) {
  const raw = Array.isArray(argv) ? argv.map((x) => String(x ?? '')) : [];
  let runner = '';
  let mockBinDir = '';
  const cliArgs = [];

  for (let i = 0; i < raw.length; i++) {
    const token = raw[i];
    if (token === '--mock-bin-dir') {
      const next = raw[i + 1];
      if (!next) {
        return { ok: false, error: 'Missing directory argument after --mock-bin-dir.' };
      }
      mockBinDir = next;
      i++;
      continue;
    }
    if (token.startsWith('--mock-bin-dir=')) {
      mockBinDir = token.slice('--mock-bin-dir='.length);
      continue;
    }

    if (!runner) {
      if (token === '-h' || token === '--help') {
        return { ok: true, help: true, version: false, runner: '', cliArgs: [], mockBinDir };
      }
      if (token === '-v' || token === '--version') {
        return { ok: true, help: false, version: true, runner: '', cliArgs: [], mockBinDir };
      }
      if (token.startsWith('-')) {
        return {
          ok: false,
          error: `Unknown launcher option "${token}". Usage: eureka <claude|codex|gemini> [cli-args...]`,
        };
      }
      runner = token.trim().toLowerCase();
      continue;
    }

    cliArgs.push(token);
  }

  if (!runner) {
    return {
      ok: false,
      error: `Missing target CLI runner. Usage: eureka <${ALLOWED_RUNNERS.join('|')}> [cli-args...]`,
    };
  }
  if (!ALLOWED_RUNNERS.includes(runner)) {
    return {
      ok: false,
      error: `Unsupported CLI runner "${runner}". Supported runners: ${ALLOWED_RUNNERS.join(', ')}`,
    };
  }

  return { ok: true, help: false, version: false, runner, cliArgs, mockBinDir };
}

function resolveWindowsPowerShellExe() {
  const pwshProbe = spawnSync('pwsh', ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], {
    encoding: 'utf8',
    timeout: 2000,
    windowsHide: true,
  });
  return pwshProbe.status === 0 ? 'pwsh' : 'powershell.exe';
}

function tryUnwrapWindowsCmdShim(cmdFilePath) {
  try {
    const content = fs.readFileSync(cmdFilePath, 'utf8');
    const dir = path.dirname(cmdFilePath);

    // 1. Standard npm / relative %~dp0 wrapper (e.g. "%~dp0\node_modules\...\cli.js" or "%~dp0script.mjs")
    const dp0Re = /%(?:~dp0|dp0%)[\\/]?([^\r\n"%]+?\.(?:mjs|cjs|js))\b/gi;
    let match;
    while ((match = dp0Re.exec(content)) !== null) {
      const candidate = path.resolve(dir, match[1].replace(/[\\/]/g, path.sep));
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return { command: process.execPath, prefixArgs: [candidate], binaryPath: cmdFilePath };
      }
    }

    // 2. Simple `node "<script.mjs|cjs|js>" %*` wrapper commonly used in local shims & test harnesses
    const nonCommentLines = content
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^@?echo\s+off$/i.test(l) && !/^rem\b/i.test(l) && !/^::/.test(l));
    if (nonCommentLines.length === 1) {
      const nodeWrap = /^(?:@\s*)?(?:"[^"]*node(?:\.exe)?"|node(?:\.exe)?)\s+"([^"]+\.(?:mjs|cjs|js))"\s+%\*\s*$/i.exec(
        nonCommentLines[0]
      );
      if (nodeWrap) {
        const candidate = path.isAbsolute(nodeWrap[1]) ? nodeWrap[1] : path.resolve(dir, nodeWrap[1]);
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { command: process.execPath, prefixArgs: [candidate], binaryPath: cmdFilePath };
        }
      }
    }
  } catch {
    /* fallback below */
  }
  return null;
}

function findExecutableInDirs(binName, dirs) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', '.ps1', ''] : [''];
  for (const dir of dirs) {
    if (!dir) continue;
    const cleanDir = String(dir).trim().replace(/^"+|"+$/g, '');
    if (!cleanDir) continue;
    for (const ext of exts) {
      const candidate = path.join(cleanDir, `${binName}${ext}`);
      try {
        const st = fs.statSync(candidate);
        if (st.isFile()) return candidate;
      } catch {
        /* continue */
      }
    }
  }
  return null;
}

export function resolveRunnerInvocation(runner, { mockBinDir = '', env = process.env } = {}) {
  const dirs = [];
  if (mockBinDir) dirs.push(...String(mockBinDir).split(path.delimiter).filter(Boolean));
  if (env.EUREKA_MOCK_BIN_DIR) dirs.push(...String(env.EUREKA_MOCK_BIN_DIR).split(path.delimiter).filter(Boolean));
  if (env.PATH) dirs.push(...String(env.PATH).split(path.delimiter).filter(Boolean));

  const found = findExecutableInDirs(runner, dirs);
  if (!found) return null;

  if (process.platform === 'win32') {
    const ext = path.extname(found).toLowerCase();
    if (ext === '.cmd' || ext === '.bat') {
      const unwrapped = tryUnwrapWindowsCmdShim(found);
      if (unwrapped) return unwrapped;
      const siblingPs1 = path.join(path.dirname(found), `${runner}.ps1`);
      if (fs.existsSync(siblingPs1) && fs.statSync(siblingPs1).isFile()) {
        return {
          command: resolveWindowsPowerShellExe(),
          prefixArgs: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', siblingPs1],
          binaryPath: found,
        };
      }
      return {
        command: env.ComSpec || 'cmd.exe',
        prefixArgs: [],
        cmdBatchScript: found,
        binaryPath: found,
      };
    }
    if (ext === '.ps1') {
      return {
        command: resolveWindowsPowerShellExe(),
        prefixArgs: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', found],
        binaryPath: found,
      };
    }
    if (ext === '.mjs' || ext === '.cjs' || ext === '.js') {
      return { command: process.execPath, prefixArgs: [found], binaryPath: found };
    }
    if (ext === '') {
      try {
        const head = fs.readFileSync(found, 'utf8').slice(0, 128);
        if (/^#!.*\bnode\b/i.test(head)) {
          return { command: process.execPath, prefixArgs: [found], binaryPath: found };
        }
      } catch {
        /* execute directly */
      }
    }
  }

  return { command: found, prefixArgs: [], binaryPath: found };
}

function quoteWindowsCmdBatchArg(rawArg) {
  // Collapse literal CR/LF in pure-batch fallback because cmd.exe truncates batch lines at newline
  const normalized = String(rawArg ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\0/g, '');
  const escaped = normalized.replace(/"/g, '""').replace(/%/g, '%%');
  return `"${escaped}"`;
}

function stripGeminiInteractivePromptArgs(args) {
  const cleaned = [];
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === '-i' || token === '--prompt-interactive') {
      i++;
      continue;
    }
    if (token.startsWith('--prompt-interactive=')) {
      continue;
    }
    cleaned.push(token);
  }
  return cleaned;
}

export function buildLauncherContinuationPrompt(handoffPrompt, upgradedToVersion) {
  const text = String(handoffPrompt ?? '').trim();
  if (!text) return '';
  const ver = String(upgradedToVersion || '2.8.1').trim() || '2.8.1';
  return `[已升级至 Eureka Research Swarm v${ver}] 请继续执行刚才的任务：\n${text}`;
}

export function buildNextRespawnArgs(runner, baseCliArgs, continuationPrompt) {
  if (!continuationPrompt) return [...baseCliArgs];
  if (runner === 'gemini') {
    return [...stripGeminiInteractivePromptArgs(baseCliArgs), '-i', continuationPrompt];
  }
  return [...baseCliArgs, continuationPrompt];
}

function safeCleanupSignalFile(signalFilePath) {
  try {
    fs.lstatSync(signalFilePath);
    fs.unlinkSync(signalFilePath);
  } catch {
    /* already absent */
  }
}

function readAndConsumeRestartSignal(signalFilePath) {
  let lst = null;
  try {
    lst = fs.lstatSync(signalFilePath);
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    safeCleanupSignalFile(signalFilePath);
    return null;
  }

  if (lst.isSymbolicLink() || !lst.isFile()) {
    safeCleanupSignalFile(signalFilePath);
    process.stderr.write(`[eureka] Refusing symlinked or non-regular restart signal file: ${signalFilePath}\n`);
    return null;
  }

  let raw = '';
  try {
    raw = fs.readFileSync(signalFilePath, 'utf8');
  } catch {
    safeCleanupSignalFile(signalFilePath);
    return null;
  }
  safeCleanupSignalFile(signalFilePath);

  try {
    const parsed = sanitizeSignalObject(JSON.parse(raw));
    if (!parsed || parsed.restart !== true) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function runEurekaLauncher({
  runner,
  cliArgs = [],
  cwd = process.cwd(),
  mockBinDir = '',
  env = process.env,
  stdio = 'inherit',
  maxRestarts = MAX_AUTO_RESTARTS,
} = {}) {
  const normalizedRunner = String(runner || '').trim().toLowerCase();
  if (!ALLOWED_RUNNERS.includes(normalizedRunner)) {
    throw new Error(`Unsupported CLI runner "${runner}". Supported runners: ${ALLOWED_RUNNERS.join(', ')}`);
  }

  const baseCliArgs = Array.isArray(cliArgs) ? [...cliArgs] : [];
  let currentArgs = [...baseCliArgs];
  let currentCwd = path.resolve(cwd);
  let restartCount = 0;

  while (true) {
    const resolved = resolveRunnerInvocation(normalizedRunner, { mockBinDir, env });
    if (!resolved) {
      process.stderr.write(
        `[eureka] ERROR: Could not find "${normalizedRunner}" executable on PATH${mockBinDir ? ` (or --mock-bin-dir ${mockBinDir})` : ''}.\n`
      );
      return { exitCode: 127, restartCount };
    }

    const rand = crypto.randomBytes(6).toString('hex');
    const signalFilePath = path.join(os.tmpdir(), `eureka-restart-${process.pid}-${Date.now()}-${rand}.json`);
    safeCleanupSignalFile(signalFilePath);

    const effectivePath = mockBinDir
      ? `${mockBinDir}${env.PATH ? `${path.delimiter}${env.PATH}` : ''}`
      : env.PATH || '';
    const childEnv = {
      ...env,
      ...(effectivePath ? { PATH: effectivePath } : {}),
      EUREKA_LAUNCHER_ACTIVE: '1',
      EUREKA_LAUNCHER_CLI: normalizedRunner,
      EUREKA_RESTART_SIGNAL_FILE: signalFilePath,
    };

    let spawnRes;
    if (process.platform === 'win32' && resolved.cmdBatchScript) {
      const quotedLine = [resolved.cmdBatchScript, ...currentArgs].map(quoteWindowsCmdBatchArg).join(' ');
      spawnRes = spawnSync(resolved.command, ['/d', '/s', '/c', `"${quotedLine}"`], {
        cwd: currentCwd,
        env: childEnv,
        stdio,
        windowsVerbatimArguments: true,
      });
    } else {
      spawnRes = spawnSync(resolved.command, [...resolved.prefixArgs, ...currentArgs], {
        cwd: currentCwd,
        env: childEnv,
        stdio,
      });
    }

    const exitCode = typeof spawnRes.status === 'number' ? spawnRes.status : 1;
    if (spawnRes.error) {
      safeCleanupSignalFile(signalFilePath);
      process.stderr.write(`[eureka] ERROR: Failed to launch "${normalizedRunner}": ${spawnRes.error.message}\n`);
      return { exitCode, restartCount };
    }

    const signal = readAndConsumeRestartSignal(signalFilePath);
    if (!signal) {
      safeCleanupSignalFile(signalFilePath);
      return { exitCode, restartCount };
    }

    if (restartCount >= maxRestarts) {
      process.stderr.write(
        `[eureka] Reached maximum consecutive auto-restarts (${maxRestarts}); exiting without further respawn.\n`
      );
      return { exitCode, restartCount };
    }

    restartCount += 1;
    if (typeof signal.cwd === 'string' && signal.cwd.trim()) {
      const candidateCwd = path.resolve(signal.cwd.trim());
      try {
        if (fs.statSync(candidateCwd).isDirectory()) {
          currentCwd = candidateCwd;
        }
      } catch {
        /* keep currentCwd */
      }
    }

    const upgradedToVersion =
      typeof signal.upgradedToVersion === 'string' && signal.upgradedToVersion.trim()
        ? signal.upgradedToVersion.trim()
        : readLauncherVersion();
    const rawSha = typeof signal.upgradedToCommit === 'string' ? signal.upgradedToCommit.trim() : '';
    const shortSha = rawSha ? rawSha.slice(0, 7) : 'latest';

    console.log(
      `[eureka] Upgraded to v${upgradedToVersion} (${shortSha}) — auto-restarting fresh ${normalizedRunner} conversation...`
    );

    const continuationPrompt = buildLauncherContinuationPrompt(signal.handoffPrompt, upgradedToVersion);
    currentArgs = buildNextRespawnArgs(normalizedRunner, baseCliArgs, continuationPrompt);
  }
}

function printHelp() {
  const ver = readLauncherVersion();
  console.log(`Eureka Research Swarm CLI Auto-Restart Launcher (v${ver})

Usage:
  eureka <claude|codex|gemini> [cli-args...]
  eureka --version
  eureka --help

Description:
  Launches Claude Code, OpenAI Codex CLI, or Google Gemini CLI with Eureka's
  auto-restart supervisor active. When an in-session 1-click self-upgrade
  completes, Eureka automatically restarts a fresh CLI conversation in the
  same terminal and feeds your saved research task without re-typing.`);
}

const isMain =
  process.argv[1] &&
  (() => {
    const a = path.resolve(process.argv[1]);
    const b = path.resolve(import.meta.filename);
    if (a === b) return true;
    try {
      return fs.realpathSync(a) === fs.realpathSync(b);
    } catch {
      return false;
    }
  })();

if (isMain) {
  const parsed = parseLauncherArgs(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(`[eureka] ${parsed.error}\n`);
    process.exit(2);
  }
  if (parsed.help) {
    printHelp();
    process.exit(0);
  }
  if (parsed.version) {
    console.log(`eureka-launcher v${readLauncherVersion()}`);
    process.exit(0);
  }

  try {
    const res = runEurekaLauncher({
      runner: parsed.runner,
      cliArgs: parsed.cliArgs,
      mockBinDir: parsed.mockBinDir,
    });
    process.exit(res.exitCode);
  } catch (err) {
    process.stderr.write(`[eureka] ERROR: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
