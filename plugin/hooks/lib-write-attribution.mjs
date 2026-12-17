/**
 * TCB Turn Write-Attribution Ledger & Portable Subagent Identity Bridge (`lib-write-attribution.mjs` v2.4.2).
 *
 * Single Responsibility (Layer 1 -> depends only on `lib-swarm-scope.mjs`, zero circular imports):
 *   1. Re-exports `inspectTranscriptSubagentIdentity` (with O(1) disk caching) as `inspectPortableSubagentTranscript`.
 *   2. Records per-workspace Ring-1 hook write & shell-execution attribution in external TCB state
 *      (`<stateRoot()>/guards/write-attribution/<wsHash>.json`) so Ring-2 post-turn verification never
 *      destructively rolls back files authored by other concurrent members, the user, or external scripts.
 */
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  atomicWriteJson,
  inspectTranscriptSubagentIdentity,
  isPlainObject,
  pluginSlug,
  resolveCanonicalProjectRoot,
  stateRoot,
} from './lib-swarm-scope.mjs';

const MAX_ATTRIBUTION_ENTRIES = 600;
const ATTRIBUTION_RETENTION_MS = 6 * 3600 * 1000;

export function inspectPortableSubagentTranscript(transcriptPath, slug = pluginSlug(), preloadedPrefix = null) {
  return inspectTranscriptSubagentIdentity(transcriptPath, slug, preloadedPrefix);
}

function workspaceAttributionHash(resolvedCwd) {
  const abs = path.resolve(resolvedCwd || process.cwd());
  const key = process.platform === 'win32' ? abs.toLowerCase() : abs;
  return crypto.createHash('sha256').update(key, 'utf8').digest('hex').slice(0, 16);
}

function attributionDir() {
  const d = path.join(stateRoot(), 'guards', 'write-attribution');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function attributionFilePath(resolvedCwd) {
  return path.join(attributionDir(), `${workspaceAttributionHash(resolvedCwd)}.json`);
}

function normalizeRelWorkspacePath(canonicalRoot, rawFilePath) {
  if (typeof rawFilePath !== 'string' || !rawFilePath.trim()) return null;
  const abs = path.resolve(canonicalRoot, rawFilePath);
  const rel = path.relative(canonicalRoot, abs);
  if (!rel || rel === '.' || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join('/');
}

export function readWorkspaceWriteAttribution(cwd = process.cwd(), slug = pluginSlug()) {
  let canonicalRoot = path.resolve(cwd);
  try {
    canonicalRoot = resolveCanonicalProjectRoot(canonicalRoot, slug);
  } catch {
    canonicalRoot = path.resolve(cwd);
  }
  const file = attributionFilePath(canonicalRoot);
  try {
    const lst = fs.lstatSync(file);
    if (lst.isSymbolicLink() || !lst.isFile()) return null;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!isPlainObject(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function recordWorkspaceWriteAttribution(
  cwd,
  {
    actorRole = null,
    isForeground = false,
    isSubagent = false,
    sessionId = '',
    filePaths = [],
    kind = 'write',
    allowed = true,
    slug = pluginSlug(),
    nowMs = Date.now(),
  } = {}
) {
  let canonicalRoot = path.resolve(cwd || process.cwd());
  try {
    canonicalRoot = resolveCanonicalProjectRoot(canonicalRoot, slug);
  } catch {
    canonicalRoot = path.resolve(cwd || process.cwd());
  }

  const normActor = actorRole
    ? String(actorRole).trim().replace(/^@+/, '').toLowerCase()
    : isForeground
      ? '__foreground__'
      : isSubagent
        ? '__unmapped_subagent__'
        : '__unknown__';

  const existing = readWorkspaceWriteAttribution(canonicalRoot, slug);
  const cutoff = nowMs - ATTRIBUTION_RETENTION_MS;
  const prevEvents = Array.isArray(existing?.events)
    ? existing.events.filter((e) => isPlainObject(e) && Number(e.ts || 0) >= cutoff)
    : [];

  const relList = [];
  for (const fp of Array.isArray(filePaths) ? filePaths : []) {
    const rel = normalizeRelWorkspacePath(canonicalRoot, fp);
    if (rel && !FORBIDDEN_OBJECT_KEYS.has(rel)) relList.push(rel);
  }

  prevEvents.push({
    actor: normActor,
    sessionId: String(sessionId || '').slice(0, 96),
    kind: kind === 'bash' ? 'bash' : 'write',
    allowed: Boolean(allowed),
    paths: relList,
    ts: nowMs,
  });

  const trimmedEvents =
    prevEvents.length > MAX_ATTRIBUTION_ENTRIES
      ? prevEvents.slice(prevEvents.length - MAX_ATTRIBUTION_ENTRIES)
      : prevEvents;

  try {
    atomicWriteJson(attributionFilePath(canonicalRoot), {
      schemaVersion: '2.4.2',
      workspaceRoot: canonicalRoot,
      updatedAtMs: nowMs,
      events: trimmedEvents,
    });
  } catch {
    /* non-fatal attribution ledger write */
  }
}

/**
 * Queries whether `relPosix` has confirmed Ring-1 attribution during `[sinceMs, +inf)`:
 *   - `'self'`   : `targetRole` positively wrote `relPosix` (or was the sole `bash` actor in the window).
 *   - `'other'`  : another worker role, unmapped subagent, or `__foreground__` touched `relPosix` (or ran `bash`).
 *   - `'unknown'`: no matching Ring-1 hook event recorded during the window.
 */
export function queryPathWriteAttribution(attrState, relPosix, targetRole, sinceMs = 0) {
  if (!isPlainObject(attrState) || !Array.isArray(attrState.events)) return 'unknown';
  const normRole = String(targetRole || '').trim().replace(/^@+/, '').toLowerCase();
  if (!normRole) return 'unknown';
  const floorMs = Math.max(0, Number(sinceMs || 0) - 50);

  let latestSelfWriteTs = -1;
  let latestOtherWriteTs = -1;
  let selfRanBash = false;
  let otherRanBash = false;

  for (const ev of attrState.events) {
    if (!isPlainObject(ev)) continue;
    const ts = Number(ev.ts || 0);
    if (ts < floorMs) continue;
    const actor = String(ev.actor || '').toLowerCase();
    const isSelf = actor === normRole;

    if (ev.kind === 'bash' && ev.allowed !== false) {
      if (isSelf) selfRanBash = true;
      else otherRanBash = true;
      continue;
    }

    if (Array.isArray(ev.paths) && ev.paths.includes(relPosix)) {
      if (isSelf) {
        if (ts >= latestSelfWriteTs) latestSelfWriteTs = ts;
      } else if (ev.allowed !== false) {
        if (ts >= latestOtherWriteTs) latestOtherWriteTs = ts;
      }
    }
  }

  if (latestOtherWriteTs > latestSelfWriteTs) return 'other';
  if (latestSelfWriteTs >= 0 && latestSelfWriteTs >= latestOtherWriteTs) return 'self';
  if (selfRanBash && !otherRanBash) return 'self';
  if (otherRanBash && !selfRanBash) return 'other';
  return 'unknown';
}
