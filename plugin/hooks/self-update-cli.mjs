#!/usr/bin/env node
/**
 * Eureka Research Swarm v2.7.0 — Self-Update, Snooze & Pending-Handoff CLI (`self-update-cli.mjs`).
 *
 * Zero external npm dependencies (Node.js >= 20 built-ins only).
 * Subcommands:
 *   - check           [--cwd <dir>] [--home <dir>] [--remote-url <url>] [--force] [--timeout-ms <n>] [--json]
 *   - upgrade         [--cwd <dir>] [--home <dir>] [--src-dir <dir>] [--remote-url <url>] [--handoff-prompt "<text>"] [--title "<title>"] [--json]
 *   - snooze          [--commit <sha>] [--home <dir>] [--json]
 *   - handoff-status  [--cwd <dir>] [--session <key>] [--json]
 *   - handoff-consume [--cwd <dir>] [--session <key>] [--json]
 */
import * as fs from 'node:fs';
import {
  checkRemoteUpdateFast,
  consumePendingUpgradeHandoff,
  peekPendingUpgradeHandoff,
  runSafeSelfUpgrade,
  snoozeUpdateCommit,
} from './lib-self-update.mjs';
import { FORBIDDEN_OBJECT_KEYS, isDirectExecution } from './lib-swarm-scope.mjs';

const BOOLEAN_FLAGS = new Set(['force', 'json', 'help', 'skip-doctor', 'ignore-snooze', 'allow-same-session']);

export function parseSelfUpdateCliArgs(argv) {
  const positionals = [];
  const flags = Object.create(null);
  for (let i = 0; i < argv.length; i++) {
    const tok = String(argv[i] ?? '');
    if (tok === '-h') {
      flags.help = true;
      continue;
    }
    if (!tok.startsWith('--')) {
      positionals.push(tok);
      continue;
    }
    const eqIdx = tok.indexOf('=');
    if (eqIdx > 2) {
      const k = tok.slice(2, eqIdx);
      const v = tok.slice(eqIdx + 1);
      if (!k || FORBIDDEN_OBJECT_KEYS.has(k)) continue;
      flags[k] = v;
      continue;
    }
    const k = tok.slice(2);
    if (!k || FORBIDDEN_OBJECT_KEYS.has(k)) continue;
    if (BOOLEAN_FLAGS.has(k)) {
      const next = argv[i + 1];
      if (next !== undefined && /^(?:true|false|1|0|yes|no)$/i.test(String(next))) {
        flags[k] = /^(?:true|1|yes)$/i.test(String(next));
        i++;
      } else {
        flags[k] = true;
      }
      continue;
    }
    if (i + 1 < argv.length) {
      flags[k] = String(argv[i + 1]);
      i++;
    } else {
      flags[k] = '';
    }
  }
  return { positionals, flags };
}

function printHelp() {
  console.log(`Usage: self-update-cli.mjs <command> [options]

Commands:
  check           [--cwd <dir>] [--home <dir>] [--remote-url <url>] [--force] [--timeout-ms <n>] [--json]
  upgrade         [--cwd <dir>] [--home <dir>] [--src-dir <dir>] [--remote-url <url>] [--handoff-prompt "<text>"] [--title "<title>"] [--json]
  snooze          [--commit <sha>] [--home <dir>] [--json]
  handoff-status  [--cwd <dir>] [--session <key>] [--json]
  handoff-consume [--cwd <dir>] [--session <key>] [--json]`);
}

export async function runSelfUpdateCli(argv = process.argv.slice(2), env = process.env) {
  const { positionals, flags } = parseSelfUpdateCliArgs(argv);
  const sub = String(positionals[0] || '').trim().toLowerCase();

  if (flags.help || !sub) {
    return { help: true, exitCode: 0 };
  }

  const cwd = typeof flags.cwd === 'string' && flags.cwd.trim() ? flags.cwd.trim() : process.cwd();
  const homeDirOpt = typeof flags.home === 'string' && flags.home.trim() ? flags.home.trim() : undefined;
  const remoteUrlOpt =
    typeof flags['remote-url'] === 'string' && flags['remote-url'].trim() ? flags['remote-url'].trim() : undefined;

  if (sub === 'check') {
    const timeoutMs =
      flags['timeout-ms'] !== undefined && Number.isFinite(Number(flags['timeout-ms']))
        ? Number(flags['timeout-ms'])
        : undefined;
    const out = checkRemoteUpdateFast({
      cwd,
      homeDir: homeDirOpt,
      remoteUrl: remoteUrlOpt,
      force: Boolean(flags.force),
      ignoreSnooze: Boolean(flags['ignore-snooze']),
      timeoutMs,
      env,
    });
    return { out, asJson: Boolean(flags.json), exitCode: 0 };
  }

  if (sub === 'upgrade') {
    let handoffPrompt = typeof flags['handoff-prompt'] === 'string' ? flags['handoff-prompt'] : '';
    if (!handoffPrompt && typeof flags['handoff-prompt-file'] === 'string' && flags['handoff-prompt-file'].trim()) {
      const fp = flags['handoff-prompt-file'].trim();
      const st = fs.existsSync(fp) ? fs.lstatSync(fp) : null;
      if (st && st.isFile() && !st.isSymbolicLink()) {
        handoffPrompt = fs.readFileSync(fp, 'utf8');
      }
    }
    const srcDirOpt = typeof flags['src-dir'] === 'string' && flags['src-dir'].trim() ? flags['src-dir'].trim() : undefined;
    const title = typeof flags.title === 'string' ? flags.title : '';
    const sessionOpt = typeof flags.session === 'string' && flags.session.trim() ? [flags.session.trim()] : [];
    const out = await runSafeSelfUpgrade({
      cwd,
      homeDir: homeDirOpt,
      srcDir: srcDirOpt,
      remoteUrl: remoteUrlOpt,
      handoffPrompt,
      title,
      originSessionKeys: sessionOpt,
      skipDoctor: Boolean(flags['skip-doctor']),
      env,
    });
    return { out, asJson: Boolean(flags.json), exitCode: 0 };
  }

  if (sub === 'snooze') {
    const commitSha = typeof flags.commit === 'string' ? flags.commit : positionals[1] || '';
    const out = snoozeUpdateCommit({
      commitSha,
      homeDir: homeDirOpt,
      env,
    });
    return { out, asJson: Boolean(flags.json), exitCode: 0 };
  }

  if (sub === 'handoff-status') {
    const sessionKeys = typeof flags.session === 'string' && flags.session.trim() ? [flags.session.trim()] : [];
    const out = peekPendingUpgradeHandoff({
      cwd,
      sessionKeys,
      allowSameSession: Boolean(flags['allow-same-session']),
      env,
    });
    return { out, asJson: Boolean(flags.json), exitCode: 0 };
  }

  if (sub === 'handoff-consume') {
    const sessionKey = typeof flags.session === 'string' ? flags.session.trim() : '';
    const out = consumePendingUpgradeHandoff({
      cwd,
      sessionKey,
      allowSameSession: Boolean(flags['allow-same-session'] || !sessionKey),
      env,
    });
    return { out, asJson: Boolean(flags.json), exitCode: 0 };
  }

  const err = new Error(`UNKNOWN_SELF_UPDATE_COMMAND: Unknown subcommand "${sub}".`);
  err.code = 'UNKNOWN_SELF_UPDATE_COMMAND';
  throw err;
}

if (isDirectExecution(import.meta.filename)) {
  const rawArgv = process.argv.slice(2);
  const wantJson = rawArgv.includes('--json');
  runSelfUpdateCli(rawArgv, process.env)
    .then((res) => {
      if (res.help) {
        printHelp();
        process.exit(res.exitCode);
      }
      console.log(JSON.stringify(res.out, null, 2));
      process.exit(res.exitCode);
    })
    .catch((err) => {
      const payload = {
        ok: false,
        code: err?.code || 'SELF_UPDATE_ERROR',
        error: err instanceof Error ? err.message : String(err),
      };
      if (wantJson) {
        console.log(JSON.stringify(payload, null, 2));
      } else {
        console.error(payload.error);
      }
      process.exit(1);
    });
}
