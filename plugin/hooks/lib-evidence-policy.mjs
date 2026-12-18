/**
 * Eureka Research Swarm v2.8.1 — Pure Layer-0 Empirical Evidence & Anti-Stage-and-Bail Policy.
 *
 * Layer-0 leaf purity invariant:
 *   Imports ONLY `node:fs` and `node:path` (ZERO relative hook module imports).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_COMPACT_JSON_BYTES = 262144;
const MAX_BARE_TEXT_PLACEHOLDER_BYTES = 1024;

export const EXECUTABLE_SCRIPT_EXTENSIONS = Object.freeze(
  new Set([
    '.py', '.pyw', '.sh', '.bash', '.zsh', '.ksh', '.ps1', '.psm1', '.bat', '.cmd',
    '.mjs', '.cjs', '.js', '.ts', '.tsx', '.jsx', '.rs', '.go', '.c', '.cc', '.cpp',
    '.cxx', '.cu', '.cuh', '.h', '.hpp', '.java', '.kt', '.scala', '.jl', '.r',
    '.rb', '.pl', '.php', '.lua', '.swift',
  ])
);

export const STAGING_JSON_STATUS_SET = Object.freeze(
  new Set([
    'STARTED', 'STAGED', 'PENDING', 'IN_PROGRESS', 'PREPARED', 'INITIALIZED',
    'SETUP_ONLY', 'QUEUED', 'TODO', 'NOT_RUN', 'SCAFFOLDED', 'READY_TO_RUN',
  ])
);

const STAGING_JSON_KEYS = ['status', 'state', 'phase', 'stage', 'execution_status', 'executionStatus'];
const EMPIRICAL_MEASUREMENT_KEYS = new Set([
  'n_test', 'canonicaltestcount', 'accuracy', 'acc', 'auc', 'auroc', 'f1', 'loss',
  'rmse', 'mae', 'score', 'primarymetric', 'latency_ms', 'throughput', 'p_value',
  'p50', 'p95', 'p99', 'precision', 'recall', 'perplexity', 'ppl', 'bleu', 'rouge',
  'mrr', 'ndcg', 'qps', 'rps',
]);

const BARE_TEXT_STAGING_RE =
  /^(?:STARTED|STAGED|PENDING|TODO|IN_PROGRESS|IN-PROGRESS|PREPARED|INITIALIZED|SETUP_ONLY|SETUP-ONLY|QUEUED|NOT_RUN|NOT-RUN|SCAFFOLDED|READY_TO_RUN|READY-TO-RUN)$/i;

export const STAGE_AND_BAIL_STATUS_RE =
  /\b(?:EXPERIMENT_|DELIVERABLE_|RUN_|SMOKE_|STAGE_|EXECUTION_)?STATUS\s*:\s*(?:STAGED|STARTED|PREPARED|IN_PROGRESS|IN-PROGRESS|PENDING|SETUP_ONLY|SETUP-ONLY|INITIALIZED|SCAFFOLDED|READY_TO_RUN|READY-TO-RUN|NOT_RUN|NOT-RUN)\b/i;

function isPlainObj(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function isExecutableScriptPath(filePath) {
  if (typeof filePath !== 'string') return false;
  const trimmed = filePath.trim().replace(/[\\/]+$/, '');
  if (!trimmed) return false;
  const base = path.basename(trimmed.replace(/\\/g, '/')).replace(/\s+$/, '');
  const noAds = base.includes(':') ? base.split(':')[0] : base;
  const ext = path.extname(noAds).toLowerCase();
  return Boolean(ext) && EXECUTABLE_SCRIPT_EXTENSIONS.has(ext);
}

function hasFiniteNumericMetricEntry(metricsVal) {
  if (!isPlainObj(metricsVal)) return false;
  for (const [k, v] of Object.entries(metricsVal)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) return true;
    if (isPlainObj(v) && Object.entries(v).some(([nk, nv]) => !FORBIDDEN_KEYS.has(nk) && typeof nv === 'number' && Number.isFinite(nv))) {
      return true;
    }
  }
  return false;
}

function hasRealEmpiricalJsonResults(obj) {
  if (!isPlainObj(obj)) return false;
  if (Object.hasOwn(obj, 'passed') && obj.passed === true) return true;
  if (Object.hasOwn(obj, 'ok') && obj.ok === true && Object.hasOwn(obj, 'exitCode') && typeof obj.exitCode === 'number' && Number.isFinite(obj.exitCode)) {
    return true;
  }
  if (Object.hasOwn(obj, 'metrics') && hasFiniteNumericMetricEntry(obj.metrics)) return true;
  for (const [k, v] of Object.entries(obj)) {
    if (!FORBIDDEN_KEYS.has(k) && typeof v === 'number' && Number.isFinite(v) && EMPIRICAL_MEASUREMENT_KEYS.has(k.toLowerCase())) {
      return true;
    }
  }
  return false;
}

function isStagingPlaceholderJsonObj(parsed) {
  if (!isPlainObj(parsed)) return false;
  const hasStaging = STAGING_JSON_KEYS.some(
    (k) => Object.hasOwn(parsed, k) && typeof parsed[k] === 'string' && STAGING_JSON_STATUS_SET.has(parsed[k].trim().toUpperCase().replace(/[\s-]+/g, '_'))
  );
  return hasStaging && !hasRealEmpiricalJsonResults(parsed);
}

export function isStagingPlaceholderJsonText(rawText) {
  if (typeof rawText !== 'string' || rawText.length === 0) return false;
  if (Buffer.byteLength(rawText, 'utf8') > MAX_COMPACT_JSON_BYTES) return false;
  let parsed;
  try { parsed = JSON.parse(rawText); } catch { return false; }
  return isStagingPlaceholderJsonObj(parsed);
}

export function isStageAndBailTurnText(text) {
  return typeof text === 'string' && text.length > 0 && STAGE_AND_BAIL_STATUS_RE.test(text);
}

function lstatDir(targetPath) {
  try {
    const lst = fs.lstatSync(targetPath);
    return !lst.isSymbolicLink() && lst.isDirectory() ? lst : null;
  } catch { return null; }
}

function lstatRegularNonEmpty(targetPath) {
  try {
    const lst = fs.lstatSync(targetPath);
    return !lst.isSymbolicLink() && lst.isFile() && lst.size > 0 ? lst : null;
  } catch { return null; }
}

function resolveNonSymlinkDirChain(baseDir, ...segments) {
  if (typeof baseDir !== 'string' || !baseDir.trim()) return null;
  let cur = path.resolve(baseDir);
  if (!lstatDir(cur)) return null;
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return null;
    cur = path.join(cur, seg);
    if (!lstatDir(cur)) return null;
  }
  return cur;
}

function sameRealPath(a, b) {
  try {
    const ra = fs.realpathSync(a);
    const rb = fs.realpathSync(b);
    return process.platform === 'win32' ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
  } catch { return false; }
}

function classifyEmpiricalCandidate(fullPath, lst, inArtifactsScratch) {
  if (isExecutableScriptPath(fullPath)) return { valid: false, rejected: true };
  const ext = path.extname(fullPath).toLowerCase();
  if (ext === '.json') {
    if (lst.size <= MAX_COMPACT_JSON_BYTES) {
      let content = '';
      try { content = fs.readFileSync(fullPath, 'utf8'); } catch { return { valid: false, rejected: false }; }
      if (!content.trim()) return { valid: false, rejected: false };
      let parsed;
      try { parsed = JSON.parse(content); } catch { return { valid: false, rejected: false }; }
      if (typeof parsed === 'string' && BARE_TEXT_STAGING_RE.test(parsed.trim())) return { valid: false, rejected: true };
      if (parsed === null || typeof parsed !== 'object') return { valid: false, rejected: false };
      if (Array.isArray(parsed)) return { valid: !inArtifactsScratch && parsed.length > 0, rejected: false };
      if (Object.keys(parsed).length === 0) return { valid: false, rejected: false };
      if (isStagingPlaceholderJsonObj(parsed)) return { valid: false, rejected: true };
      return { valid: inArtifactsScratch ? hasRealEmpiricalJsonResults(parsed) : true, rejected: false };
    }
    return { valid: !inArtifactsScratch, rejected: false };
  }
  if (ext === '.txt' || ext === '.md' || ext === '.log') {
    if (lst.size <= MAX_BARE_TEXT_PLACEHOLDER_BYTES) {
      let content = '';
      try { content = fs.readFileSync(fullPath, 'utf8'); } catch { return { valid: false, rejected: false }; }
      const trimmed = content.trim();
      if (!trimmed) return { valid: false, rejected: false };
      if (BARE_TEXT_STAGING_RE.test(trimmed)) return { valid: false, rejected: true };
    }
    return { valid: !inArtifactsScratch, rejected: false };
  }
  return { valid: !inArtifactsScratch, rejected: false };
}

function scanEmpiricalTree(dirPath, trackArtifactsScratch = false) {
  if (!dirPath) return { foundValid: false, sawRejected: false };
  let sawRejected = false;
  const visit = (curDir, inArtifacts) => {
    if (!lstatDir(curDir)) return false;
    let entries = [];
    try { entries = fs.readdirSync(curDir, { withFileTypes: true }); } catch { return false; }
    for (const ent of entries) {
      if (ent.isSymbolicLink()) continue;
      const full = path.join(curDir, ent.name);
      if (ent.isDirectory()) {
        if (visit(full, inArtifacts || (trackArtifactsScratch && ent.name.toLowerCase() === 'artifacts'))) return true;
      } else if (ent.isFile()) {
        const fLst = lstatRegularNonEmpty(full);
        if (!fLst) continue;
        const res = classifyEmpiricalCandidate(full, fLst, inArtifacts);
        if (res.valid) return true;
        if (res.rejected) sawRejected = true;
      }
    }
    return false;
  };
  return { foundValid: visit(dirPath, false), sawRejected };
}

function isCalibratedBaselinesFile(bFile) {
  const bLst = lstatRegularNonEmpty(bFile);
  if (!bLst || !classifyEmpiricalCandidate(bFile, bLst, false).valid) return false;
  if (bLst.size <= MAX_COMPACT_JSON_BYTES) {
    try {
      const parsed = JSON.parse(fs.readFileSync(bFile, 'utf8'));
      if (!isPlainObj(parsed) || Object.keys(parsed).length === 0) return false;
      if (parsed.locked === false && (!Array.isArray(parsed.baselines) || parsed.baselines.length === 0) && !parsed.bestOpenSota) {
        return false;
      }
    } catch { return false; }
  }
  return true;
}

function hasLockedTopicBaselines(baseRoot, slug) {
  const topicsDir = resolveNonSymlinkDirChain(baseRoot, `.${slug}`, 'memory', 'topics');
  if (!topicsDir) return false;
  try {
    for (const ent of fs.readdirSync(topicsDir, { withFileTypes: true })) {
      if (!ent.isSymbolicLink() && ent.isDirectory()) {
        if (isCalibratedBaselinesFile(path.join(topicsDir, ent.name, 'baselines.json'))) return true;
      }
    }
  } catch { /* ignore */ }
  return false;
}

function hasUpstreamBaselineLock(baselinesDir) {
  if (!baselinesDir || !lstatDir(baselinesDir)) return false;
  try {
    for (const ent of fs.readdirSync(baselinesDir, { withFileTypes: true })) {
      if (ent.isSymbolicLink()) continue;
      const full = path.join(baselinesDir, ent.name);
      if (ent.isFile() && ent.name.toLowerCase() === 'upstream_lock.json') {
        const fLst = lstatRegularNonEmpty(full);
        if (fLst && classifyEmpiricalCandidate(full, fLst, false).valid) return true;
      } else if (ent.isDirectory() && hasUpstreamBaselineLock(full)) return true;
    }
  } catch { /* ignore */ }
  return false;
}

export function verifySpecialistEmpiricalArtifacts(cwd, slug = 'eureka-research-swarm') {
  const cleanSlug = typeof slug === 'string' && slug.trim() ? slug.trim() : 'eureka-research-swarm';
  const emptyDetail =
    'claimed EXPERIMENT_STATUS ready, but no non-empty empirical result exists under "work/experiments/" or "work/deliverables/" on disk';
  if (typeof cwd !== 'string' || !cwd.trim()) return { ok: false, onlyScriptsOrPlaceholders: false, detail: emptyDetail };
  const root = path.resolve(cwd);
  if (!lstatDir(root)) return { ok: false, onlyScriptsOrPlaceholders: false, detail: emptyDetail };

  const expScan = scanEmpiricalTree(resolveNonSymlinkDirChain(root, 'work', 'experiments'), true);
  if (expScan.foundValid) return { ok: true };
  const delivScan = scanEmpiricalTree(resolveNonSymlinkDirChain(root, 'work', 'deliverables'), false);
  if (delivScan.foundValid) return { ok: true };

  if (hasLockedTopicBaselines(root, cleanSlug)) return { ok: true };
  const ctrlDir = resolveNonSymlinkDirChain(root, `.${cleanSlug}`);
  if (ctrlDir) {
    const linkPath = path.join(ctrlDir, 'worktree-link.json');
    if (lstatRegularNonEmpty(linkPath)) {
      try {
        const linkObj = JSON.parse(fs.readFileSync(linkPath, 'utf8'));
        const worker = isPlainObj(linkObj) && typeof linkObj.worker === 'string' ? linkObj.worker.trim() : '';
        if (
          linkObj.isWorktree !== false &&
          /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(worker) &&
          typeof linkObj.mainRoot === 'string' &&
          linkObj.mainRoot.trim()
        ) {
          const absMain = path.resolve(root, linkObj.mainRoot.trim());
          const expectedWt = resolveNonSymlinkDirChain(absMain, `.${cleanSlug}`, 'worktrees', worker);
          if (expectedWt && sameRealPath(root, expectedWt) && hasLockedTopicBaselines(absMain, cleanSlug)) {
            return { ok: true };
          }
        }
      } catch { /* ignore */ }
    }
  }
  const dataDir = resolveNonSymlinkDirChain(root, 'work', 'data');
  const baselinesDir = resolveNonSymlinkDirChain(root, 'work', 'baselines');
  if (dataDir && baselinesDir && lstatRegularNonEmpty(path.join(dataDir, 'DATA_PROFILE.md')) && hasUpstreamBaselineLock(baselinesDir)) {
    return { ok: true };
  }

  const sawScriptOrPlaceholder = expScan.sawRejected || delivScan.sawRejected;
  return {
    ok: false,
    onlyScriptsOrPlaceholders: sawScriptOrPlaceholder,
    detail: sawScriptOrPlaceholder
      ? 'found only executable runner scripts or STARTED/STAGED staging placeholders under "work/experiments/" without executed empirical results — execute --smoke / run-managed and write real measured metrics before yielding'
      : emptyDetail,
  };
}
