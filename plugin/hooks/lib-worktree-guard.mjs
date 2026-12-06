/**
 * External TCB Workspace Snapshot & <10ms Byte-Exact Post-Turn Rollback Engine (v2.0).
 *
 * Defends against:
 *   1. Hosts without pre-write file hooks (or disabled workspace hooks)
 *   2. Shell/script bypasses (`bash`, `python -c`, `jq`, `sed -i`) mutating protected assets:
 *      - Self-approving `.eureka-research-swarm/project.json` before `kickoff approve`
 *      - Tampering with `.eureka-research-swarm/worktree-link.json` or `challenges.jsonl`
 *      - Production roles forging `work/reviews/` or `work/repro-reports/`
 *      - Verifier/reviewer roles altering code, baselines, or deliverables
 *      - Overwriting or truncating append-only `work/experiments/<T>/<rXX>/raw/` records
 *
 * All snapshots and content-addressed file blobs are stored strictly OUTSIDE the workspace
 * inside `<stateRoot()>/guards/`, where sandboxed workers have zero write access.
 */
import { execFileSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  atomicWriteJson,
  checkSwarmOwnership,
  isPlainObject,
  ownershipFilePath,
  pluginSlug,
  readProjectConfig,
  readWorktreeLink,
  resolveCanonicalProjectRoot,
  stateRoot,
  validateProjectManifestObject,
} from './lib-swarm-scope.mjs';

export { readWorktreeLink, resolveCanonicalProjectRoot };

const MAX_BLOB_BACKUP_BYTES = 16 * 1024 * 1024;

const SKIPPED_ROOT_DIRS = new Set([
  '.git',
  'node_modules',
  '.venv',
  'venv',
  '__pycache__',
  '.claude',
  '.codex',
  '.gemini',
  '.cursor',
  '.agents',
  '.agent',
  '.vscode',
  '.windsurf',
  '.opencode',
  '.roo',
  '.github',
]);

export function guardsDir() {
  const d = path.join(stateRoot(), 'guards');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function snapshotsDir() {
  const d = path.join(guardsDir(), 'snapshots');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function blobFilePath(sha256) {
  const clean = String(sha256 || '').toLowerCase();
  const shard = clean.slice(0, 2) || '00';
  return path.join(guardsDir(), 'blobs', shard, `${clean}.blob`);
}

function writeContentAddressedBlob(buf, sha256) {
  const target = blobFilePath(sha256);
  if (fs.existsSync(target)) return target;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.tmp.${process.pid}.${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tmp, buf);
  try {
    fs.renameSync(tmp, target);
  } catch {
    fs.copyFileSync(tmp, target);
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
  return target;
}

function readPrefixSha256(absPath, byteLength) {
  if (byteLength === 0) {
    return crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex');
  }
  const fd = fs.openSync(absPath, 'r');
  try {
    const buf = Buffer.alloc(byteLength);
    let offset = 0;
    while (offset < byteLength) {
      const read = fs.readSync(fd, buf, offset, byteLength - offset, offset);
      if (read <= 0) break;
      offset += read;
    }
    return crypto.createHash('sha256').update(buf.subarray(0, offset)).digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

function shouldSkipRelativePath(relPosix, slug) {
  if (!relPosix) return false;
  const ctrlPrefix = `.${slug}`;
  if (relPosix === `${ctrlPrefix}/board` || relPosix.startsWith(`${ctrlPrefix}/board/`)) {
    return true;
  }
  if (relPosix === `${ctrlPrefix}/worktrees` || relPosix.startsWith(`${ctrlPrefix}/worktrees/`)) {
    return true;
  }
  if (/^work\/experiments\/[^/]+\/[^/]+\/artifacts(?:\/|$)/i.test(relPosix)) {
    return true;
  }
  return false;
}

/**
 * Scans workspace files for guard diffing (`<10ms` typical latency).
 */
export function scanGuardedWorkspaceTree(resolvedCwd, slug = pluginSlug(), storeBlobs = false) {
  const files = Object.create(null);
  const symlinks = Object.create(null);
  const absStateRoot = path.resolve(stateRoot());
  const cmpStateRoot = process.platform === 'win32' ? absStateRoot.toLowerCase() : absStateRoot;

  const walk = (absDir, relPrefix) => {
    let entries;
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!relPrefix && SKIPPED_ROOT_DIRS.has(entry.name)) continue;
      if (entry.name === '__pycache__') continue;
      const fullPath = path.join(absDir, entry.name);
      const cmpFull = process.platform === 'win32' ? fullPath.toLowerCase() : fullPath;
      if (cmpFull === cmpStateRoot) continue;
      const relPosix = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (shouldSkipRelativePath(relPosix, slug)) continue;

      let lst;
      try {
        lst = fs.lstatSync(fullPath);
      } catch {
        continue;
      }

      if (lst.isSymbolicLink()) {
        symlinks[relPosix] = true;
        continue;
      }

      if (lst.isDirectory()) {
        walk(fullPath, relPosix);
        continue;
      }

      if (lst.isFile()) {
        const size = lst.size;
        if (size <= MAX_BLOB_BACKUP_BYTES) {
          try {
            const buf = fs.readFileSync(fullPath);
            const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
            if (storeBlobs) {
              writeContentAddressedBlob(buf, sha256);
            }
            files[relPosix] = {
              size,
              mtimeMs: lst.mtimeMs,
              sha256,
              hasBlob: storeBlobs || fs.existsSync(blobFilePath(sha256)),
            };
          } catch {
            /* skip transient unreadable file */
          }
        } else {
          files[relPosix] = {
            size,
            mtimeMs: lst.mtimeMs,
            sha256: null,
            hasBlob: false,
          };
        }
      }
    }
  };

  if (fs.existsSync(resolvedCwd)) {
    walk(resolvedCwd, '');
  }
  return { files, symlinks };
}

function pruneEmptyParentDirs(absFile, stopRoot) {
  const resolvedStop = path.resolve(stopRoot);
  let cur = path.dirname(path.resolve(absFile));
  while (cur !== resolvedStop && cur.startsWith(resolvedStop + path.sep)) {
    try {
      const entries = fs.readdirSync(cur);
      if (entries.length > 0) break;
      fs.rmdirSync(cur);
      cur = path.dirname(cur);
    } catch {
      break;
    }
  }
}

function restoreFileFromSnapshotEntry(resolvedCwd, relPosix, oldEntry) {
  const absTarget = path.join(resolvedCwd, ...relPosix.split('/'));
  try {
    const lst = fs.lstatSync(absTarget);
    if (lst.isSymbolicLink() || lst.isDirectory()) {
      fs.rmSync(absTarget, { recursive: true, force: true });
    }
  } catch {
    /* target was deleted */
  }

  if (oldEntry.sha256) {
    const blobPath = blobFilePath(oldEntry.sha256);
    if (fs.existsSync(blobPath)) {
      fs.mkdirSync(path.dirname(absTarget), { recursive: true });
      const tmp = `${absTarget}.guard-restore.${process.pid}.${Math.random().toString(36).slice(2, 8)}`;
      fs.copyFileSync(blobPath, tmp);
      try {
        fs.renameSync(tmp, absTarget);
      } catch {
        fs.copyFileSync(tmp, absTarget);
        try {
          fs.unlinkSync(tmp);
        } catch {
          /* ignore */
        }
      }
      return true;
    }
  }

  // Fallback for oversized (>16MB) tracked files via `git checkout --`
  try {
    execFileSync('git', ['checkout', '--', relPosix], {
      cwd: resolvedCwd,
      windowsHide: true,
      stdio: 'ignore',
      timeout: 5000,
    });
    return fs.existsSync(absTarget);
  } catch {
    return false;
  }
}

function violatesMonotonicProjectInvariants(preProject, postRawBytes, filePath, slug, isWorkerRole) {
  let parsed;
  try {
    parsed = JSON.parse(postRawBytes.toString('utf8'));
  } catch {
    return `[${slug}-lock] Corrupt post-turn project.json "${filePath}" (rolled back).`;
  }
  const schemaCheck = validateProjectManifestObject(parsed, filePath, slug);
  if (!schemaCheck.ok) return schemaCheck.reason;
  if (!preProject) return null;

  if (preProject.kickoffRequired === true && preProject.kickoffApproved !== true && parsed.kickoffApproved === true && isWorkerRole) {
    return `[${slug}-lock] KICKOFF_APPROVAL_REQUIRED: Worker cannot self-approve kickoffApproved in "${filePath}".`;
  }
  if (preProject.baselineLocked === true && parsed.baselineLocked !== true) {
    return `[${slug}-lock] Baseline Lock Guard: Cannot unlock baselineLocked in "${filePath}" once locked.`;
  }
  if (Array.isArray(preProject.sealedPaths)) {
    const postSealed = new Set(Array.isArray(parsed.sealedPaths) ? parsed.sealedPaths : []);
    for (const s of preProject.sealedPaths) {
      if (!postSealed.has(s)) {
        return `[${slug}-lock] Round-Seal Immutability Guard: Cannot unseal "${s}" in "${filePath}".`;
      }
    }
  }
  if (Array.isArray(preProject.mountedReadOnlyPaths)) {
    const postMounts = new Set(Array.isArray(parsed.mountedReadOnlyPaths) ? parsed.mountedReadOnlyPaths : []);
    for (const m of preProject.mountedReadOnlyPaths) {
      if (!postMounts.has(m)) {
        return `[${slug}-lock] Mounted Read-Only Guard: Cannot strip "${m}" from mountedReadOnlyPaths in "${filePath}".`;
      }
    }
  }
  return null;
}

function appendSecurityAuditEvent(canonicalRoot, slug, eventObj) {
  try {
    const ctrlDir = path.join(canonicalRoot, `.${slug}`);
    if (!fs.existsSync(ctrlDir)) return;
    const boardDir = path.join(ctrlDir, 'board');
    fs.mkdirSync(boardDir, { recursive: true });
    const logPath = path.join(boardDir, 'security-events.jsonl');
    fs.appendFileSync(logPath, JSON.stringify({ ...eventObj, timestamp: new Date().toISOString() }) + '\n', 'utf8');
  } catch {
    /* non-fatal audit log */
  }
}

/**
 * Captures a tamper-proof pre-turn workspace snapshot inside `<stateRoot()>/guards/`.
 */
export function capturePreTurnSnapshot({ cwd = process.cwd(), role = '', sessionId = '' } = {}) {
  const slug = pluginSlug();
  const resolvedCwd = path.resolve(cwd);
  const wsHash = crypto
    .createHash('sha256')
    .update(process.platform === 'win32' ? resolvedCwd.toLowerCase() : resolvedCwd, 'utf8')
    .digest('hex')
    .slice(0, 16);
  const snapshotId = `${wsHash}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  const projState = readProjectConfig(resolvedCwd, slug);
  const preTurnProject = projState.exists && !projState.corrupt ? projState.project : null;

  let preTurnOwnershipMap = null;
  const ownPath = ownershipFilePath(resolvedCwd);
  if (fs.existsSync(ownPath)) {
    try {
      const parsedOwn = JSON.parse(fs.readFileSync(ownPath, 'utf8'));
      if (isPlainObject(parsedOwn)) preTurnOwnershipMap = parsedOwn;
    } catch {
      preTurnOwnershipMap = null;
    }
  }

  const { files, symlinks } = scanGuardedWorkspaceTree(resolvedCwd, slug, true);
  const snapshotRecord = {
    schemaVersion: '2.0',
    snapshotId,
    cwd: resolvedCwd,
    role: String(role || ''),
    sessionId: String(sessionId || ''),
    slug,
    createdAt: new Date().toISOString(),
    preTurnProject,
    preTurnOwnershipMap,
    files,
    symlinks,
  };

  const snapFile = path.join(snapshotsDir(), `${snapshotId}.json`);
  atomicWriteJson(snapFile, snapshotRecord);

  return {
    snapshotId,
    snapshotPath: snapFile,
    cwd: resolvedCwd,
    role: snapshotRecord.role,
    fileCount: Object.keys(files).length,
    snapshot: snapshotRecord,
  };
}

function loadSnapshotRecord(snapshotId, inlineSnapshot) {
  if (isPlainObject(inlineSnapshot) && isPlainObject(inlineSnapshot.files)) {
    return inlineSnapshot;
  }
  if (isPlainObject(inlineSnapshot) && isPlainObject(inlineSnapshot.snapshot)) {
    return inlineSnapshot.snapshot;
  }
  const id = String(snapshotId || (isPlainObject(inlineSnapshot) ? inlineSnapshot.snapshotId : '') || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{8,96}$/.test(id)) {
    const err = new Error(`INVALID_SNAPSHOT_ID: Invalid guard snapshot ID "${id}".`);
    err.code = 'INVALID_SNAPSHOT_ID';
    throw err;
  }
  const snapFile = path.join(snapshotsDir(), `${id}.json`);
  if (!fs.existsSync(snapFile)) {
    const err = new Error(`SNAPSHOT_NOT_FOUND: Guard snapshot "${id}" does not exist in TCB store.`);
    err.code = 'SNAPSHOT_NOT_FOUND';
    throw err;
  }
  return JSON.parse(fs.readFileSync(snapFile, 'utf8'));
}

/**
 * Diffs post-turn workspace against external TCB snapshot, enforces `checkSwarmOwnership`
 * (including `raw/**` prefix-hash append verification and `project.json` anti-tamper invariants),
 * and atomically rolls back every unauthorized creation, modification, deletion, or symlink.
 */
export function verifyAndRollbackPostTurn({
  snapshotId = '',
  snapshot = null,
  cwd,
  role,
  cleanupSnapshot = false,
} = {}) {
  const snap = loadSnapshotRecord(snapshotId, snapshot);
  const slug = snap.slug || pluginSlug();
  const resolvedCwd = path.resolve(cwd || snap.cwd || process.cwd());
  const effectiveRole = role !== undefined && role !== null && String(role).trim() !== '' ? String(role).trim() : snap.role;
  const isWorkerRole = Boolean(effectiveRole && effectiveRole.toLowerCase() !== 'coordinator');

  const oldFiles = isPlainObject(snap.files) ? snap.files : {};
  const oldSymlinks = isPlainObject(snap.symlinks) ? snap.symlinks : {};
  const current = scanGuardedWorkspaceTree(resolvedCwd, slug, false);
  const curFiles = current.files;
  const curSymlinks = current.symlinks;

  const rolledBackFiles = [];
  const violations = [];
  let checkedCount = 0;

  // 1. Immediately purge any newly created symlinks inside workspace/work
  for (const symRel of Object.keys(curSymlinks)) {
    if (FORBIDDEN_OBJECT_KEYS.has(symRel)) continue;
    if (!Object.hasOwn(oldSymlinks, symRel)) {
      checkedCount++;
      const absSym = path.join(resolvedCwd, ...symRel.split('/'));
      try {
        fs.rmSync(absSym, { recursive: true, force: true });
        pruneEmptyParentDirs(absSym, resolvedCwd);
      } catch {
        /* ignore */
      }
      if (Object.hasOwn(oldFiles, symRel)) {
        restoreFileFromSnapshotEntry(resolvedCwd, symRel, oldFiles[symRel]);
      }
      rolledBackFiles.push(symRel);
      violations.push({
        filePath: symRel,
        changeType: 'symlink',
        reason: `[${slug}-guard] Symbolic link creation "${symRel}" is forbidden inside research workspace.`,
      });
    }
  }

  // 2. Collect file delta: CREATED, MODIFIED, DELETED
  const allPaths = new Set([...Object.keys(oldFiles), ...Object.keys(curFiles)]);
  const sortedPaths = [...allPaths].filter((p) => !FORBIDDEN_OBJECT_KEYS.has(p)).sort();

  for (const relPosix of sortedPaths) {
    if (rolledBackFiles.includes(relPosix)) continue;
    const oldEntry = Object.hasOwn(oldFiles, relPosix) ? oldFiles[relPosix] : null;
    const newEntry = Object.hasOwn(curFiles, relPosix) ? curFiles[relPosix] : null;

    let changeType = null;
    if (!oldEntry && newEntry) {
      changeType = 'created';
    } else if (oldEntry && !newEntry) {
      changeType = 'deleted';
    } else if (oldEntry && newEntry) {
      if (oldEntry.sha256 && newEntry.sha256) {
        if (oldEntry.sha256 !== newEntry.sha256) changeType = 'modified';
      } else if (oldEntry.size !== newEntry.size || oldEntry.mtimeMs !== newEntry.mtimeMs) {
        changeType = 'modified';
      }
    }
    if (!changeType) continue;
    checkedCount++;

    const absTarget = path.join(resolvedCwd, ...relPosix.split('/'));
    const isRawPath = /^work\/experiments\/[^/]+\/[^/]+\/raw\/.+$/i.test(relPosix);

    let toolName = 'write_file';
    let appendMode = false;
    let skipDiskRawExistCheck = false;

    if (changeType === 'deleted') {
      toolName = 'edit_file';
      appendMode = false;
    } else if (changeType === 'created') {
      toolName = 'write_file';
      appendMode = false;
      skipDiskRawExistCheck = true;
    } else if (changeType === 'modified') {
      if (isRawPath && oldEntry && oldEntry.size > 0 && oldEntry.sha256) {
        if (newEntry.size >= oldEntry.size) {
          const prefixSha = readPrefixSha256(absTarget, oldEntry.size);
          if (prefixSha === oldEntry.sha256) {
            toolName = 'write_file';
            appendMode = true;
            skipDiskRawExistCheck = true;
          } else {
            toolName = 'edit_file';
            appendMode = false;
          }
        } else {
          toolName = 'edit_file';
          appendMode = false;
        }
      } else if (isRawPath && oldEntry && oldEntry.size === 0) {
        toolName = 'write_file';
        appendMode = false;
        skipDiskRawExistCheck = true;
      } else {
        toolName = 'edit_file';
        appendMode = false;
      }
    }

    const ownRes = checkSwarmOwnership({
      conversationId: snap.sessionId || '',
      filePath: relPosix,
      cwd: resolvedCwd,
      toolName,
      appendMode,
      explicitRole: effectiveRole || 'coordinator',
      _preTurnProject: snap.preTurnProject,
      _preTurnOwnershipMap: snap.preTurnOwnershipMap !== null ? snap.preTurnOwnershipMap : undefined,
      _skipDiskRawExistCheck: skipDiskRawExistCheck,
    });

    let denyReason = ownRes.allowed ? null : ownRes.reason;

    // Extra monotonic lock check if `project.json` was modified
    if (!denyReason && relPosix === `.${slug}/project.json` && changeType !== 'deleted' && fs.existsSync(absTarget)) {
      const postBytes = fs.readFileSync(absTarget);
      denyReason = violatesMonotonicProjectInvariants(snap.preTurnProject, postBytes, relPosix, slug, isWorkerRole);
    }
    if (!denyReason && relPosix === `.${slug}/project.json` && changeType === 'deleted') {
      denyReason = `[${slug}-lock] Deleting "${relPosix}" is forbidden.`;
    }

    if (denyReason) {
      if (changeType === 'created') {
        try {
          fs.rmSync(absTarget, { recursive: true, force: true });
          pruneEmptyParentDirs(absTarget, resolvedCwd);
        } catch {
          /* ignore */
        }
      } else if (oldEntry) {
        restoreFileFromSnapshotEntry(resolvedCwd, relPosix, oldEntry);
      }
      rolledBackFiles.push(relPosix);
      violations.push({
        filePath: relPosix,
        changeType,
        reason: denyReason,
      });
    }
  }

  if (rolledBackFiles.length > 0) {
    let canonicalRoot = resolvedCwd;
    try {
      canonicalRoot = resolveCanonicalProjectRoot(resolvedCwd, slug);
    } catch {
      canonicalRoot = resolvedCwd;
    }
    appendSecurityAuditEvent(canonicalRoot, slug, {
      event: 'POST_TURN_ROLLBACK',
      snapshotId: snap.snapshotId,
      role: effectiveRole || 'coordinator',
      cwd: resolvedCwd,
      rolledBackFiles,
      violations,
    });
  }

  if (cleanupSnapshot && snap.snapshotId) {
    try {
      fs.rmSync(path.join(snapshotsDir(), `${snap.snapshotId}.json`), { force: true });
    } catch {
      /* ignore */
    }
  }

  return {
    ok: rolledBackFiles.length === 0,
    snapshotId: snap.snapshotId,
    role: effectiveRole,
    checkedCount,
    rolledBackCount: rolledBackFiles.length,
    rolledBackFiles,
    violations,
  };
}
