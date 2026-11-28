#!/usr/bin/env node
/**
 * Self-contained CLI helper for managing THIS plugin's session-scoped freezes and explicit worker locks.
 * Workers invoke it directly via: `node "$PLUGIN_ROOT/hooks/swarm-lock-cli.mjs" <subcommand> ...`
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  atomicWriteJson,
  checkSwarmOwnership,
  freezeSessionsDir,
  isPlainObject,
  locksDir,
  parseSafeFlags,
  pluginSlug,
  sanitizeId,
  stateRoot,
} from './lib-swarm-scope.mjs';

export { parseSafeFlags as parseFlags };

export function cleanupSessionState({ sessionId = '', all = false } = {}) {
  const lDir = locksDir();
  const fDir = freezeSessionsDir();
  const gDir = path.join(stateRoot(), 'stop-gate');
  const removed = [];

  if (all) {
    for (const [dir, ext] of [
      [lDir, '.json'],
      [fDir, '.txt'],
      [gDir, '.json'],
    ]) {
      if (!fs.existsSync(dir)) continue;
      for (const entry of fs.readdirSync(dir)) {
        if (entry.endsWith(ext)) {
          const full = path.join(dir, entry);
          fs.unlinkSync(full);
          removed.push(full);
        }
      }
    }
    return { ok: true, scope: 'all', removed };
  }

  const cleanId = String(sessionId || '').trim();
  if (!cleanId) {
    throw new Error('Missing --session <id> (or --id <id> / --all) for cleanup-session.');
  }
  const safeName = sanitizeId(cleanId);
  for (const candidate of [
    path.join(lDir, `${safeName}.json`),
    path.join(fDir, `${safeName}.txt`),
    path.join(gDir, `${safeName}.json`),
  ]) {
    if (fs.existsSync(candidate)) {
      fs.unlinkSync(candidate);
      removed.push(candidate);
    }
  }

  // Also evict cached role entry for this session if present
  const cacheFile = path.join(lDir, '.role-cache.json');
  if (fs.existsSync(cacheFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      if (isPlainObject(parsed)) {
        const nextCache = Object.create(null);
        let changed = false;
        for (const [k, v] of Object.entries(parsed)) {
          if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
          if (k === cleanId || k === `id:${cleanId}`) {
            changed = true;
            continue;
          }
          nextCache[k] = v;
        }
        if (changed) {
          atomicWriteJson(cacheFile, nextCache);
        }
      }
    } catch {
      fs.rmSync(cacheFile, { force: true });
    }
  }

  return { ok: true, scope: cleanId, removed };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const [cmd, ...rest] = process.argv.slice(2);
  const flags = parseSafeFlags(rest);
  const slug = pluginSlug();

  if (cmd === 'set') {
    const id = String(flags.id || process.env.ANTIGRAVITY_CONVERSATION_ID || '');
    if (!id) {
      console.error(
        'Usage: node swarm-lock-cli.mjs set --id <conversationId> --allow "dir1/**,dir2/**" [--deny "dir3/**"] [--worker <name>] [--cwd <dir>]'
      );
      process.exit(2);
    }
    const allow = flags.allow ? String(flags.allow).split(',').map((s) => s.trim()).filter(Boolean) : [];
    const deny = flags.deny ? String(flags.deny).split(',').map((s) => s.trim()).filter(Boolean) : [];
    const record = {
      plugin: slug,
      id,
      worker: flags.worker || id,
      cwd: path.resolve(String(flags.cwd || process.cwd())),
      allow,
      deny,
      updatedAt: new Date().toISOString(),
    };
    const f = path.join(locksDir(), `${sanitizeId(id)}.json`);
    atomicWriteJson(f, record);
    console.log(`SWARM_LOCK_SET [${slug}]: ${f} (allow=${allow.join('|') || '*'} deny=${deny.join('|') || 'none'})`);
  } else if (cmd === 'clear') {
    const dir = locksDir();
    if (flags.all) {
      for (const e of fs.readdirSync(dir)) {
        if (e.endsWith('.json')) fs.unlinkSync(path.join(dir, e));
      }
      console.log(`SWARM_LOCK_CLEARED [${slug}]: all`);
    } else if (flags.id) {
      const f = path.join(dir, `${sanitizeId(flags.id)}.json`);
      if (fs.existsSync(f)) fs.unlinkSync(f);
      console.log(`SWARM_LOCK_CLEARED [${slug}]: ${flags.id}`);
    } else {
      console.error('Usage: node swarm-lock-cli.mjs clear --id <id> | --all');
      process.exit(2);
    }
  } else if (cmd === 'freeze-session') {
    const id = String(flags.session || flags.id || '');
    const targetDir = String(flags.dir || rest[0] || process.cwd());
    if (!id) {
      console.error('Usage: node swarm-lock-cli.mjs freeze-session --session <conversationId> --dir <path>');
      process.exit(2);
    }
    const f = path.join(freezeSessionsDir(), `${sanitizeId(id)}.txt`);
    fs.writeFileSync(f, path.resolve(targetDir) + '\n');
    console.log(`SESSION_FREEZE_SET [${slug}]: session=${id} dir=${path.resolve(targetDir)}`);
  } else if (cmd === 'unfreeze-session') {
    const dir = freezeSessionsDir();
    if (flags.all) {
      for (const e of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, e));
      console.log(`SESSION_FREEZE_CLEARED [${slug}]: all`);
    } else if (flags.session || flags.id) {
      const id = String(flags.session || flags.id);
      const f = path.join(dir, `${sanitizeId(id)}.txt`);
      if (fs.existsSync(f)) fs.unlinkSync(f);
      console.log(`SESSION_FREEZE_CLEARED [${slug}]: ${id}`);
    } else {
      console.error('Usage: node swarm-lock-cli.mjs unfreeze-session --session <id> | --all');
      process.exit(2);
    }
  } else if (cmd === 'cleanup-session') {
    const sess = String(flags.session || flags.id || '');
    if (!flags.all && !sess) {
      console.error('Usage: node swarm-lock-cli.mjs cleanup-session --session <id> | --id <id> | --all [--json]');
      process.exit(2);
    }
    const res = cleanupSessionState({ sessionId: sess, all: Boolean(flags.all) });
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`SESSION_CLEANUP_DONE [${slug}]: scope=${res.scope} removed=${res.removed.length}`);
    }
  } else if (cmd === 'list') {
    const dir = locksDir();
    const files = fs.readdirSync(dir).filter((e) => e.endsWith('.json') && !e.startsWith('.'));
    if (!files.length) console.log(`SWARM_LOCKS [${slug}]: none`);
    for (const f of files) {
      const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      console.log(`${r.id}\tworker=${r.worker}\tallow=[${(r.allow || []).join(', ')}]\tdeny=[${(r.deny || []).join(', ')}]\tcwd=${r.cwd}`);
    }
  } else if (cmd === 'check') {
    const res = checkSwarmOwnership({
      conversationId: String(flags.id || ''),
      transcriptPath: flags.transcript ? String(flags.transcript) : undefined,
      filePath: String(flags.file || ''),
      cwd: flags.cwd ? String(flags.cwd) : process.cwd(),
      toolName: flags.tool ? String(flags.tool) : '',
      appendMode: Boolean(flags.append),
    });
    console.log(JSON.stringify(res));
    process.exit(res.allowed ? 0 : 1);
  } else {
    console.log('Commands: set | clear | list | check | freeze-session | unfreeze-session | cleanup-session');
    process.exit(cmd ? 2 : 0);
  }
}
