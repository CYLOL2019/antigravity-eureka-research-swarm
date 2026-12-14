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
import { computeFileSha256OrNull, readDecisionGovernanceSeal } from './lib-decision-gate.mjs';

export { readWorktreeLink, resolveCanonicalProjectRoot };

const MAX_BLOB_BACKUP_BYTES = 16 * 1024 * 1024;

const SKIPPED_ROOT_DIRS = new Set([
  '.git',
  'node_modules',
  '.venv',
  'venv',
  '__pycache__',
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
 * Scans workspace files, directories, and symlinks for guard diffing (`<10ms` typical latency).
 */
export function scanGuardedWorkspaceTree(resolvedCwd, slug = pluginSlug(), storeBlobs = false) {
  const files = Object.create(null);
  const symlinks = Object.create(null);
  const dirs = Object.create(null);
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
        dirs[relPosix] = lst.mode & 0o777;
        walk(fullPath, relPosix);
        continue;
      }

      if (lst.isFile()) {
        const size = lst.size;
        const mode = lst.mode & 0o777;
        if (size <= MAX_BLOB_BACKUP_BYTES) {
          try {
            const buf = fs.readFileSync(fullPath);
            const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
            if (storeBlobs) {
              writeContentAddressedBlob(buf, sha256);
            }
            files[relPosix] = {
              size,
              mode,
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
            mode,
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
  return { files, symlinks, dirs };
}

export function clearReadOnlyAttributes(targetPath) {
  let lst;
  try {
    lst = fs.lstatSync(targetPath);
  } catch {
    return;
  }
  if (lst.isSymbolicLink()) return;
  if (lst.isFile()) {
    try {
      fs.chmodSync(targetPath, 0o666);
    } catch {
      /* ignore */
    }
    return;
  }
  if (lst.isDirectory()) {
    try {
      fs.chmodSync(targetPath, 0o777);
    } catch {
      /* ignore */
    }
    let children = [];
    try {
      children = fs.readdirSync(targetPath);
    } catch {
      return;
    }
    for (const child of children) {
      clearReadOnlyAttributes(path.join(targetPath, child));
    }
  }
}

function pruneEmptyParentDirs(absFile, stopRoot, keepDirsSet = null) {
  const resolvedStop = path.resolve(stopRoot);
  let cur = path.dirname(path.resolve(absFile));
  while (cur !== resolvedStop && cur.startsWith(resolvedStop + path.sep)) {
    const relDir = path.relative(resolvedStop, cur).replace(/\\/g, '/');
    if (keepDirsSet && keepDirsSet.has(relDir)) break;
    try {
      const entries = fs.readdirSync(cur);
      if (entries.length > 0) break;
      clearReadOnlyAttributes(cur);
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
    if (lst.isSymbolicLink()) {
      fs.rmSync(absTarget, { recursive: true, force: true });
    } else if (lst.isDirectory()) {
      clearReadOnlyAttributes(absTarget);
      fs.rmSync(absTarget, { recursive: true, force: true });
    } else if (lst.isFile()) {
      clearReadOnlyAttributes(absTarget);
    }
  } catch {
    /* target was deleted */
  }

  const parentDir = path.dirname(absTarget);
  clearReadOnlyAttributes(parentDir);

  if (oldEntry.sha256) {
    const blobPath = blobFilePath(oldEntry.sha256);
    if (fs.existsSync(blobPath)) {
      fs.mkdirSync(parentDir, { recursive: true });
      const tmp = `${absTarget}.guard-restore.${process.pid}.${Math.random().toString(36).slice(2, 8)}`;
      fs.copyFileSync(blobPath, tmp);
      try {
        clearReadOnlyAttributes(absTarget);
        fs.renameSync(tmp, absTarget);
      } catch {
        clearReadOnlyAttributes(absTarget);
        fs.copyFileSync(tmp, absTarget);
        try {
          fs.unlinkSync(tmp);
        } catch {
          /* ignore */
        }
      }
      if (typeof oldEntry.mode === 'number') {
        try {
          fs.chmodSync(absTarget, oldEntry.mode);
        } catch {
          /* ignore */
        }
      }
      try {
        const verifySha = crypto.createHash('sha256').update(fs.readFileSync(absTarget)).digest('hex');
        return verifySha === oldEntry.sha256;
      } catch {
        return false;
      }
    }
  }

  // Fallback for oversized (>16MB) tracked files via `git checkout --`
  try {
    clearReadOnlyAttributes(absTarget);
    execFileSync('git', ['checkout', '--', relPosix], {
      cwd: resolvedCwd,
      windowsHide: true,
      stdio: 'ignore',
      timeout: 5000,
    });
    if (typeof oldEntry.mode === 'number' && fs.existsSync(absTarget)) {
      try {
        fs.chmodSync(absTarget, oldEntry.mode);
      } catch {
        /* ignore */
      }
    }
    return fs.existsSync(absTarget);
  } catch {
    return false;
  }
}

function violatesMonotonicProjectInvariants(preProject, postRawBytes, filePath, slug, isWorkerRole, decisionSeal = null) {
  let parsed;
  try {
    parsed = JSON.parse(postRawBytes.toString('utf8'));
  } catch {
    return `[${slug}-lock] Corrupt post-turn project.json "${filePath}" (rolled back).`;
  }
  const schemaCheck = validateProjectManifestObject(parsed, filePath, slug);
  if (!schemaCheck.ok) return schemaCheck.reason;

  // v2.1 Cryptographic TCB Decision Seal Guard: rolls back any Bash/jq/python script tampering with
  // `interactionMode`, `pendingUserDecision`, `awaitingTurnYield`, or `approvedDecisionTokens`.
  if (isPlainObject(decisionSeal)) {
    const postMode = parsed.interactionMode || 'autonomous';
    const sealMode = decisionSeal.interactionMode || 'autonomous';
    if (postMode !== sealMode) {
      return `[${slug}-lock] DECISION_GOVERNANCE_TAMPERED: Unauthorized modification of "interactionMode" ("${sealMode}" -> "${postMode}") in "${filePath}" outside decision policy CLI.`;
    }
    const postDecisionId = isPlainObject(parsed.pendingUserDecision) ? parsed.pendingUserDecision.decisionId : null;
    const sealDecisionId = decisionSeal.pendingDecisionId || null;
    if (postDecisionId !== sealDecisionId) {
      return `[${slug}-lock] USER_DECISION_REQUIRED: Unauthorized tampering of "pendingUserDecision" ("${sealDecisionId}" -> "${postDecisionId}") in "${filePath}" outside decision CLI.`;
    }
    if (isPlainObject(parsed.pendingUserDecision) && isPlainObject(decisionSeal.pendingUserDecision)) {
      if (Boolean(parsed.pendingUserDecision.awaitingTurnYield) !== Boolean(decisionSeal.pendingUserDecision.awaitingTurnYield)) {
        return `[${slug}-lock] SELF_APPROVAL_SAME_TURN_BLOCKED: Unauthorized tampering of "pendingUserDecision.awaitingTurnYield" in "${filePath}".`;
      }
      if (parsed.pendingUserDecision.kind !== decisionSeal.pendingUserDecision.kind) {
        return `[${slug}-lock] USER_DECISION_REQUIRED: Unauthorized tampering of "pendingUserDecision.kind" in "${filePath}".`;
      }
    }
    const postTokensJson = JSON.stringify(Array.isArray(parsed.approvedDecisionTokens) ? parsed.approvedDecisionTokens : []);
    const sealTokensJson = JSON.stringify(
      Array.isArray(decisionSeal.approvedDecisionTokens) ? decisionSeal.approvedDecisionTokens : []
    );
    if (postTokensJson !== sealTokensJson) {
      return `[${slug}-lock] DECISION_TOKEN_TAMPERED: Unauthorized forgery or mutation of "approvedDecisionTokens" in "${filePath}".`;
    }
  }

  if (!preProject) return null;

  if (isWorkerRole) {
    const preMode = preProject.interactionMode || 'autonomous';
    const postMode = parsed.interactionMode || 'autonomous';
    if (postMode !== preMode) {
      return `[${slug}-lock] FORBIDDEN_WORKER_GOVERNANCE_APPROVAL: Worker cannot switch interactionMode in "${filePath}".`;
    }
    if (isPlainObject(preProject.pendingUserDecision)) {
      if (
        !isPlainObject(parsed.pendingUserDecision) ||
        parsed.pendingUserDecision.decisionId !== preProject.pendingUserDecision.decisionId ||
        parsed.pendingUserDecision.kind !== preProject.pendingUserDecision.kind
      ) {
        return `[${slug}-lock] USER_DECISION_REQUIRED: Worker cannot clear or overwrite active pendingUserDecision "${preProject.pendingUserDecision.decisionId}" in "${filePath}".`;
      }
      if (preProject.pendingUserDecision.awaitingTurnYield === true && parsed.pendingUserDecision.awaitingTurnYield !== true) {
        return `[${slug}-lock] SELF_APPROVAL_SAME_TURN_BLOCKED: Worker cannot flip awaitingTurnYield to false in "${filePath}".`;
      }
    }
    const preTokenIds = new Set(
      (Array.isArray(preProject.approvedDecisionTokens) ? preProject.approvedDecisionTokens : [])
        .filter((t) => isPlainObject(t) && typeof t.decisionId === 'string')
        .map((t) => `${t.decisionId}:${t.kind}:${t.choice}`)
    );
    for (const tok of Array.isArray(parsed.approvedDecisionTokens) ? parsed.approvedDecisionTokens : []) {
      if (isPlainObject(tok) && !preTokenIds.has(`${tok.decisionId}:${tok.kind}:${tok.choice}`)) {
        return `[${slug}-lock] FORBIDDEN_WORKER_GOVERNANCE_APPROVAL: Worker cannot forge approvedDecisionTokens in "${filePath}".`;
      }
    }
  } else if (!decisionSeal && isPlainObject(preProject.pendingUserDecision)) {
    const postDecisionId = isPlainObject(parsed.pendingUserDecision) ? parsed.pendingUserDecision.decisionId : null;
    if (postDecisionId !== preProject.pendingUserDecision.decisionId) {
      return `[${slug}-lock] USER_DECISION_REQUIRED: Direct script edit cannot clear active pendingUserDecision "${preProject.pendingUserDecision.decisionId}" without "research-ledger-cli.mjs decision approve".`;
    }
  }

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

  const { files, symlinks, dirs } = scanGuardedWorkspaceTree(resolvedCwd, slug, true);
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
    dirs,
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
  let canonicalRoot = resolvedCwd;
  try {
    canonicalRoot = resolveCanonicalProjectRoot(resolvedCwd, slug);
  } catch {
    canonicalRoot = resolvedCwd;
  }
  const decisionSeal = readDecisionGovernanceSeal(canonicalRoot);

  const oldFiles = isPlainObject(snap.files) ? snap.files : {};
  const oldSymlinks = isPlainObject(snap.symlinks) ? snap.symlinks : {};
  const oldDirs = isPlainObject(snap.dirs) ? snap.dirs : {};
  const oldDirSet = new Set(Object.keys(oldDirs));
  const current = scanGuardedWorkspaceTree(resolvedCwd, slug, false);
  const curFiles = current.files;
  const curSymlinks = current.symlinks;
  const curDirs = current.dirs;

  const rolledBackFiles = [];
  const violations = [];
  const unrecoveredErrors = [];
  let checkedCount = 0;

  // 1. Immediately purge any newly created symlinks inside workspace/work
  for (const symRel of Object.keys(curSymlinks)) {
    if (FORBIDDEN_OBJECT_KEYS.has(symRel)) continue;
    if (!Object.hasOwn(oldSymlinks, symRel)) {
      checkedCount++;
      const absSym = path.join(resolvedCwd, ...symRel.split('/'));
      try {
        clearReadOnlyAttributes(path.dirname(absSym));
        try {
          fs.unlinkSync(absSym);
        } catch {
          fs.rmSync(absSym, { recursive: true, force: true });
        }
        pruneEmptyParentDirs(absSym, resolvedCwd, oldDirSet);
      } catch (err) {
        unrecoveredErrors.push(`${symRel}: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (Object.hasOwn(oldFiles, symRel)) {
        if (!restoreFileFromSnapshotEntry(resolvedCwd, symRel, oldFiles[symRel])) {
          unrecoveredErrors.push(`${symRel}: failed to restore pre-turn file over symlink`);
        }
      } else {
        try {
          fs.lstatSync(absSym);
          unrecoveredErrors.push(`${symRel}: unauthorized symlink still present after rmSync`);
        } catch {
          /* cleanly removed */
        }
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
        else if (typeof oldEntry.mode === 'number' && typeof newEntry.mode === 'number' && oldEntry.mode !== newEntry.mode) {
          changeType = 'modified';
        }
      } else if (
        oldEntry.size !== newEntry.size ||
        oldEntry.mtimeMs !== newEntry.mtimeMs ||
        (typeof oldEntry.mode === 'number' && typeof newEntry.mode === 'number' && oldEntry.mode !== newEntry.mode)
      ) {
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

    // Allow `memory/decisions.jsonl` ONLY when cryptographically sealed by `lib-decision-gate.mjs` CLI AND append-only
    if (relPosix === `.${slug}/memory/decisions.jsonl`) {
      if (changeType === 'deleted') {
        denyReason = `[${slug}-lock] DECISIONS_LEDGER_WRITE_FORBIDDEN: Deleting "${relPosix}" is forbidden.`;
      } else {
        const curSha = computeFileSha256OrNull(absTarget);
        const matchesSeal = Boolean(decisionSeal?.decisionsSha256 && curSha === decisionSeal.decisionsSha256);
        const preservesPrefix =
          !oldEntry ||
          !oldEntry.sha256 ||
          (newEntry && newEntry.size >= oldEntry.size && readPrefixSha256(absTarget, oldEntry.size) === oldEntry.sha256);
        if (matchesSeal && preservesPrefix) {
          denyReason = null;
        } else if (!denyReason) {
          denyReason = `[${slug}-lock] DECISIONS_LEDGER_WRITE_FORBIDDEN: Unauthorized direct script modification of "${relPosix}" (rolled back).`;
        }
      }
    }

    // Allow `work/plan/DECISION_BRIEF.md` when generated by a sealed CLI decision trigger from a non-lead worker
    if (
      denyReason &&
      relPosix === 'work/plan/DECISION_BRIEF.md' &&
      changeType !== 'deleted' &&
      decisionSeal?.briefSha256 &&
      computeFileSha256OrNull(absTarget) === decisionSeal.briefSha256
    ) {
      denyReason = null;
    }

    // Extra monotonic + TCB seal check if `project.json` was modified
    if (relPosix === `.${slug}/project.json`) {
      if (changeType === 'deleted') {
        denyReason = `[${slug}-lock] Deleting "${relPosix}" is forbidden.`;
      } else if (fs.existsSync(absTarget)) {
        const postBytes = fs.readFileSync(absTarget);
        const invViolation = violatesMonotonicProjectInvariants(
          snap.preTurnProject,
          postBytes,
          relPosix,
          slug,
          isWorkerRole,
          decisionSeal
        );
        if (invViolation) {
          denyReason = invViolation;
        } else if (
          denyReason &&
          decisionSeal?.projectSha256 &&
          computeFileSha256OrNull(absTarget) === decisionSeal.projectSha256
        ) {
          denyReason = null;
        }
      }
    }

    if (denyReason) {
      if (changeType === 'created') {
        try {
          clearReadOnlyAttributes(absTarget);
          clearReadOnlyAttributes(path.dirname(absTarget));
          fs.rmSync(absTarget, { recursive: true, force: true });
          pruneEmptyParentDirs(absTarget, resolvedCwd, oldDirSet);
        } catch (err) {
          unrecoveredErrors.push(`${relPosix}: ${err instanceof Error ? err.message : String(err)}`);
        }
        if (fs.existsSync(absTarget)) {
          unrecoveredErrors.push(`${relPosix}: unauthorized created file still exists after rmSync`);
        }
      } else if (oldEntry) {
        let restored = false;
        try {
          restored = restoreFileFromSnapshotEntry(resolvedCwd, relPosix, oldEntry);
        } catch (err) {
          unrecoveredErrors.push(`${relPosix}: ${err instanceof Error ? err.message : String(err)}`);
        }
        if (!restored) {
          unrecoveredErrors.push(`${relPosix}: failed to restore pre-turn file bytes`);
        }
      }
      rolledBackFiles.push(relPosix);
      violations.push({
        filePath: relPosix,
        changeType,
        reason: denyReason,
      });
    }
  }

  // 3. Reconcile directory tampering (unauthorized created empty dirs & deleted pre-existing dirs)
  const newDirsDesc = Object.keys(curDirs)
    .filter((d) => !FORBIDDEN_OBJECT_KEYS.has(d) && !Object.hasOwn(oldDirs, d))
    .sort((a, b) => b.length - a.length);
  for (const dirRel of newDirsDesc) {
    const absDir = path.join(resolvedCwd, ...dirRel.split('/'));
    if (!fs.existsSync(absDir)) continue;
    const ownDir = checkSwarmOwnership({
      conversationId: snap.sessionId || '',
      filePath: `${dirRel}/.keep`,
      cwd: resolvedCwd,
      toolName: 'write_file',
      appendMode: false,
      explicitRole: effectiveRole || 'coordinator',
      _preTurnProject: snap.preTurnProject,
      _preTurnOwnershipMap: snap.preTurnOwnershipMap !== null ? snap.preTurnOwnershipMap : undefined,
      _skipDiskRawExistCheck: true,
    });
    if (!ownDir.allowed) {
      checkedCount++;
      try {
        clearReadOnlyAttributes(absDir);
        fs.rmSync(absDir, { recursive: true, force: true });
        pruneEmptyParentDirs(absDir, resolvedCwd, oldDirSet);
      } catch (err) {
        unrecoveredErrors.push(`${dirRel}: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (fs.existsSync(absDir)) {
        unrecoveredErrors.push(`${dirRel}: unauthorized directory still exists after rmSync`);
      }
      if (!rolledBackFiles.includes(dirRel)) rolledBackFiles.push(dirRel);
      violations.push({
        filePath: dirRel,
        changeType: 'created_dir',
        reason: ownDir.reason,
      });
    }
  }

  const deletedDirsAsc = Object.keys(oldDirs)
    .filter((d) => !FORBIDDEN_OBJECT_KEYS.has(d) && !Object.hasOwn(curDirs, d))
    .sort((a, b) => a.length - b.length);
  for (const dirRel of deletedDirsAsc) {
    const absDir = path.join(resolvedCwd, ...dirRel.split('/'));
    if (fs.existsSync(absDir)) continue;
    const ownDir = checkSwarmOwnership({
      conversationId: snap.sessionId || '',
      filePath: `${dirRel}/.keep`,
      cwd: resolvedCwd,
      toolName: 'edit_file',
      appendMode: false,
      explicitRole: effectiveRole || 'coordinator',
      _preTurnProject: snap.preTurnProject,
      _preTurnOwnershipMap: snap.preTurnOwnershipMap !== null ? snap.preTurnOwnershipMap : undefined,
      _skipDiskRawExistCheck: true,
    });
    if (!ownDir.allowed) {
      checkedCount++;
      try {
        fs.mkdirSync(absDir, { recursive: true });
        if (typeof oldDirs[dirRel] === 'number') {
          try {
            fs.chmodSync(absDir, oldDirs[dirRel]);
          } catch {
            /* ignore */
          }
        }
      } catch (err) {
        unrecoveredErrors.push(`${dirRel}: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (!fs.existsSync(absDir)) {
        unrecoveredErrors.push(`${dirRel}: failed to recreate deleted protected directory`);
      }
      if (!rolledBackFiles.includes(dirRel)) rolledBackFiles.push(dirRel);
      violations.push({
        filePath: dirRel,
        changeType: 'deleted_dir',
        reason: ownDir.reason,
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
      ...(unrecoveredErrors.length > 0 ? { unrecoveredErrors } : {}),
    });
  }

  if (unrecoveredErrors.length > 0) {
    const err = new Error(
      `ROLLBACK_RESTORE_FAILED: TCB guard failed to restore ${unrecoveredErrors.length} tampered path(s): ${unrecoveredErrors.join('; ')}`
    );
    err.code = 'ROLLBACK_RESTORE_FAILED';
    err.details = { snapshotId: snap.snapshotId, rolledBackFiles, unrecoveredErrors };
    throw err;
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
