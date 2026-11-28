#!/usr/bin/env node
/**
 * Zero-dependency Cross-Round Evolution Ledger, Budget Gate & Stage 2 Fingerprint Cache CLI.
 *
 * Manages three orthogonal state files under `<cwd>/.<plugin-slug>/`:
 *   1. `budget.json`       — Resource limits, consumed counters, 80% soft / 100% hard ceiling, ARIS smoke gates
 *   2. `ledger.jsonl`      — Append-only AIDE/BFTS hypothesis DAG (`debugDepth <= 3`, blocks `IMPL_ERROR + PASS`)
 *   3. `cache-index.json`  — Canonical SHA-256 config fingerprint cache, anti-stale disk check, 3-way fault retry
 */
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  atomicWriteJson,
  hasWindowsAdsStream,
  isPlainObject,
  parseSafeFlags,
  pluginSlug,
  resolveDeepestRealPath,
  safeOwnGet,
} from './lib-swarm-scope.mjs';

export const VALID_OUTCOME_TYPES = new Set([
  'POSITIVE',
  'NEGATIVE',
  'COUNTEREXAMPLE',
  'INSUFFICIENT_EVIDENCE',
  'IMPL_ERROR',
  'TRANSIENT_INFRA',
]);
export const VALID_REVIEW_VERDICTS = new Set(['PASS', 'REVISE']);
export const VALID_EVOLVE_DECISIONS = new Set([
  'DRAFT',
  'DEBUG',
  'KEEP',
  'MODIFY',
  'BRANCH',
  'PRUNE',
  'CONCLUDE',
]);
export const VALID_FAILURE_KINDS = new Set(['TRANSIENT', 'IMPL_BUG', 'SCIENTIFIC_NEGATIVE']);

function makeError(code, message) {
  const err = new Error(`${code}: ${message}`);
  err.code = code;
  return err;
}

function controlDir(cwd) {
  return path.join(path.resolve(cwd || process.cwd()), `.${pluginSlug()}`);
}

export function budgetFilePath(cwd) {
  return path.join(controlDir(cwd), 'budget.json');
}

export function ledgerFilePath(cwd) {
  return path.join(controlDir(cwd), 'ledger.jsonl');
}

export function cacheFilePath(cwd) {
  return path.join(controlDir(cwd), 'cache-index.json');
}

function hasNonEmptyArtifact(targetPath) {
  if (!targetPath || !fs.existsSync(targetPath)) return false;
  try {
    const lst = fs.lstatSync(targetPath);
    if (lst.isSymbolicLink()) return false;
    if (lst.isFile()) return lst.size > 0;
    if (lst.isDirectory()) {
      for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
        if (entry.isSymbolicLink()) continue;
        if (hasNonEmptyArtifact(path.join(targetPath, entry.name))) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function resolveInsideWorkspace(resolvedCwd, target, label = 'artifact') {
  const slug = pluginSlug();
  const raw = String(target ?? '').trim();
  if (!raw || raw.includes('\0') || /^(?:\\\\|\/\/)/.test(raw) || hasWindowsAdsStream(raw)) {
    throw makeError(
      'OUTSIDE_WORKSPACE_PATH',
      `${label} "${target}" must be a valid path strictly inside the project workspace.`
    );
  }
  const realBase = resolveDeepestRealPath(path.resolve(resolvedCwd));
  const candidateAbs = path.resolve(realBase, raw);
  if (hasWindowsAdsStream(raw, candidateAbs)) {
    throw makeError('OUTSIDE_WORKSPACE_PATH', `${label} "${target}" contains forbidden NTFS stream colon.`);
  }
  const realTarget = resolveDeepestRealPath(candidateAbs);
  const rawRel = path.relative(realBase, realTarget);
  if (
    !rawRel ||
    rawRel === '.' ||
    rawRel === '..' ||
    rawRel.startsWith(`..${path.sep}`) ||
    rawRel.startsWith('../') ||
    path.isAbsolute(rawRel) ||
    /^[a-zA-Z]:/.test(rawRel)
  ) {
    throw makeError(
      'OUTSIDE_WORKSPACE_PATH',
      `${label} "${target}" escapes the project workspace "${resolvedCwd}".`
    );
  }
  const relPosix = rawRel.replace(/\\/g, '/').replace(/\/+$/g, '');
  const lower = relPosix.toLowerCase();
  const ctrlPrefix = `.${slug.toLowerCase()}`;
  if (lower === ctrlPrefix || lower.startsWith(`${ctrlPrefix}/`) || lower === '.git' || lower.startsWith('.git/')) {
    throw makeError(
      'OUTSIDE_WORKSPACE_PATH',
      `${label} "${target}" cannot target protected control directory "${relPosix}".`
    );
  }
  return { absPath: realTarget, relPosix };
}

function requireNonNegativeFinite(val, name) {
  if (typeof val === 'boolean' || val === null || val === '') {
    throw makeError('INVALID_NUMERIC_PARAM', `"${name}" must be a finite non-negative number (got "${val}").`);
  }
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) {
    throw makeError('INVALID_NUMERIC_PARAM', `"${name}" must be a finite non-negative number (got "${val}").`);
  }
  return n;
}

function requireFiniteNumber(val, name) {
  if (typeof val === 'boolean' || val === null || val === '') {
    throw makeError('INVALID_NUMERIC_PARAM', `"${name}" must be a finite number (got "${val}").`);
  }
  const n = Number(val);
  if (!Number.isFinite(n)) {
    throw makeError('INVALID_NUMERIC_PARAM', `"${name}" must be a finite number (got "${val}").`);
  }
  return n;
}

export function canonicalizeSpec(value) {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeSpec(item));
  }
  if (value !== null && typeof value === 'object') {
    const sorted = Object.create(null);
    for (const key of Object.keys(value).sort()) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) continue;
      sorted[key] = canonicalizeSpec(value[key]);
    }
    return sorted;
  }
  return value;
}

function parseJsonParam(raw, fallback = {}) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch (err) {
    throw makeError('INVALID_JSON_PARAM', `Failed to parse JSON parameter: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function computeConfigFingerprint({
  codeHash = '',
  datasetVersion = '',
  methodParams = {},
  envSpec = '',
  seed = '',
} = {}) {
  const parsedMethod = typeof methodParams === 'string' ? parseJsonParam(methodParams, {}) : methodParams;
  const normalizedSpec = canonicalizeSpec({
    codeHash: String(codeHash ?? ''),
    datasetVersion: String(datasetVersion ?? ''),
    envSpec: String(envSpec ?? ''),
    methodParams: parsedMethod ?? {},
    seed: String(seed ?? ''),
  });
  const hex = crypto.createHash('sha256').update(JSON.stringify(normalizedSpec), 'utf8').digest('hex');
  return {
    fingerprint: `sha256:${hex}`,
    normalizedSpec,
  };
}

function readBudgetOrThrow(cwd) {
  const p = budgetFilePath(cwd);
  if (!fs.existsSync(p)) {
    throw makeError('BUDGET_UNINITIALIZED', `Budget file "${p}" not found. Run "research-ledger-cli.mjs init" first.`);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!isPlainObject(parsed)) {
      throw new Error('Root must be a JSON object');
    }
    return parsed;
  } catch (err) {
    throw makeError('CORRUPT_BUDGET_JSON', `Corrupt budget.json at "${p}": ${err instanceof Error ? err.message : String(err)}`);
  }
}

function readOrInitCacheIndex(cwd) {
  const p = cacheFilePath(cwd);
  if (!fs.existsSync(p)) {
    return { schemaVersion: 1, entries: Object.create(null) };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!isPlainObject(parsed) || !isPlainObject(parsed.entries)) {
      throw new Error('Missing plain entries object');
    }
    const safeEntries = Object.create(null);
    for (const [k, v] of Object.entries(parsed.entries)) {
      if (!FORBIDDEN_OBJECT_KEYS.has(k) && isPlainObject(v)) {
        safeEntries[k] = v;
      }
    }
    parsed.entries = safeEntries;
    return parsed;
  } catch (err) {
    throw makeError('CORRUPT_CACHE_INDEX', `Corrupt cache-index.json at "${p}": ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function initResearchWorkspace({
  cwd = process.cwd(),
  entryType = 'C',
  preset = 'standard',
  maxRounds = 5,
  maxGpuHours = 8,
  maxWallMinutes = 240,
  maxApiUsd = 20,
  maxTokens = 2000000,
  minSignificantDelta = 0.005,
  diminishingReturnsLimit = 2,
  overwrite = false,
} = {}) {
  const slug = pluginSlug();
  const resolvedCwd = path.resolve(cwd);
  const dir = controlDir(resolvedCwd);
  fs.mkdirSync(dir, { recursive: true });

  const entry = String(entryType || 'C').toUpperCase();
  if (!['A', 'B', 'C'].includes(entry)) {
    throw makeError('INVALID_ENTRY_TYPE', `entryType must be A, B, or C (got "${entryType}").`);
  }
  const normPreset = String(preset || 'standard').toLowerCase();
  if (!['lite', 'standard', 'full'].includes(normPreset)) {
    throw makeError('INVALID_PRESET', `preset must be lite, standard, or full (got "${preset}").`);
  }

  const numMaxRounds = requireNonNegativeFinite(maxRounds, 'maxRounds');
  const numMaxGpuHours = requireNonNegativeFinite(maxGpuHours, 'maxGpuHours');
  const numMaxWallMinutes = requireNonNegativeFinite(maxWallMinutes, 'maxWallMinutes');
  const numMaxApiUsd = requireNonNegativeFinite(maxApiUsd, 'maxApiUsd');
  const numMaxTokens = requireNonNegativeFinite(maxTokens, 'maxTokens');
  const numMinDelta = requireNonNegativeFinite(minSignificantDelta, 'minSignificantDelta');
  const numDimLimit = requireNonNegativeFinite(diminishingReturnsLimit, 'diminishingReturnsLimit');

  const now = new Date().toISOString();
  const budgetPath = budgetFilePath(resolvedCwd);
  const ledgerPath = ledgerFilePath(resolvedCwd);
  const cachePath = cacheFilePath(resolvedCwd);

  const budget = {
    schemaVersion: 1,
    plugin: slug,
    entryType: entry,
    preset: normPreset,
    limits: {
      maxRounds: numMaxRounds,
      maxGpuHours: numMaxGpuHours,
      maxWallMinutes: numMaxWallMinutes,
      maxApiUsd: numMaxApiUsd,
      maxTokens: numMaxTokens,
    },
    consumed: {
      rounds: 0,
      gpuHours: 0,
      wallMinutes: 0,
      apiUsd: 0,
      tokens: 0,
    },
    convergence: {
      minSignificantDelta: numMinDelta,
      diminishingReturnsLimit: numDimLimit,
    },
    smokeGates: {},
    updatedAt: now,
  };

  if (overwrite || !fs.existsSync(budgetPath)) {
    atomicWriteJson(budgetPath, budget);
  }
  if (overwrite || !fs.existsSync(ledgerPath)) {
    fs.writeFileSync(ledgerPath, '', 'utf8');
  }
  if (overwrite || !fs.existsSync(cachePath)) {
    atomicWriteJson(cachePath, { schemaVersion: 1, entries: {} });
  }

  const activeBudget = JSON.parse(fs.readFileSync(budgetPath, 'utf8'));
  return {
    ok: true,
    budgetPath,
    ledgerPath,
    cachePath,
    budget: activeBudget,
  };
}

function evaluateBudgetRatios(budget) {
  const pairs = [
    ['rounds', budget?.consumed?.rounds ?? 0, budget?.limits?.maxRounds ?? 0],
    ['gpuHours', budget?.consumed?.gpuHours ?? 0, budget?.limits?.maxGpuHours ?? 0],
    ['wallMinutes', budget?.consumed?.wallMinutes ?? 0, budget?.limits?.maxWallMinutes ?? 0],
    ['apiUsd', budget?.consumed?.apiUsd ?? 0, budget?.limits?.maxApiUsd ?? 0],
    ['tokens', budget?.consumed?.tokens ?? 0, budget?.limits?.maxTokens ?? 0],
  ];
  const ratios = {};
  let maxRatio = 0;
  for (const [dim, used, limit] of pairs) {
    if (Number(limit) > 0) {
      const r = Number((Number(used) / Number(limit)).toFixed(9));
      ratios[dim] = r;
      if (r > maxRatio) maxRatio = r;
    } else {
      ratios[dim] = 0;
    }
  }
  let status = 'OK';
  if (maxRatio >= 1) status = 'BUDGET_EXHAUSTED';
  else if (maxRatio >= 0.8) status = 'SOFT_WARN_80';

  return {
    status,
    maxRatio,
    ratios,
    limits: budget.limits,
    consumed: budget.consumed,
    budget,
  };
}

export function getBudgetStatus({ cwd = process.cwd() } = {}) {
  const budget = readBudgetOrThrow(cwd);
  return evaluateBudgetRatios(budget);
}

export function consumeBudget({
  cwd = process.cwd(),
  rounds = 0,
  gpuHours = 0,
  wallMinutes = 0,
  apiUsd = 0,
  tokens = 0,
} = {}) {
  const deltaRounds = requireNonNegativeFinite(rounds ?? 0, 'rounds');
  const deltaGpu = requireNonNegativeFinite(gpuHours ?? 0, 'gpuHours');
  const deltaWall = requireNonNegativeFinite(wallMinutes ?? 0, 'wallMinutes');
  const deltaUsd = requireNonNegativeFinite(apiUsd ?? 0, 'apiUsd');
  const deltaTokens = requireNonNegativeFinite(tokens ?? 0, 'tokens');

  const budget = readBudgetOrThrow(cwd);
  const prevRounds = requireNonNegativeFinite(budget.consumed?.rounds ?? 0, 'consumed.rounds');
  const prevGpu = requireNonNegativeFinite(budget.consumed?.gpuHours ?? 0, 'consumed.gpuHours');
  const prevWall = requireNonNegativeFinite(budget.consumed?.wallMinutes ?? 0, 'consumed.wallMinutes');
  const prevUsd = requireNonNegativeFinite(budget.consumed?.apiUsd ?? 0, 'consumed.apiUsd');
  const prevTokens = requireNonNegativeFinite(budget.consumed?.tokens ?? 0, 'consumed.tokens');

  budget.consumed = {
    rounds: Number((prevRounds + deltaRounds).toFixed(6)),
    gpuHours: Number((prevGpu + deltaGpu).toFixed(6)),
    wallMinutes: Number((prevWall + deltaWall).toFixed(6)),
    apiUsd: Number((prevUsd + deltaUsd).toFixed(6)),
    tokens: Math.round(prevTokens + deltaTokens),
  };
  budget.updatedAt = new Date().toISOString();
  atomicWriteJson(budgetFilePath(cwd), budget);
  return evaluateBudgetRatios(budget);
}

export function recordSmokeGate({
  cwd = process.cwd(),
  round = 1,
  route = 'main',
  passed = false,
  artifact = '',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const numRound = requireNonNegativeFinite(round, 'round');
  const normRoute = String(route || 'main').trim();
  if (!normRoute || FORBIDDEN_OBJECT_KEYS.has(normRoute)) {
    throw makeError('INVALID_ROUTE_KEY', `Invalid route key "${route}".`);
  }
  const budget = readBudgetOrThrow(resolvedCwd);
  const boolPassed =
    typeof passed === 'boolean'
      ? passed
      : ['true', '1', 'yes', 'passed'].includes(String(passed).trim().toLowerCase());

  const rawArtifact = String(artifact || '').trim();
  let safeArtifactRel = '';
  if (rawArtifact) {
    safeArtifactRel = resolveInsideWorkspace(resolvedCwd, rawArtifact, 'smoke-gate artifact').relPosix;
  } else if (boolPassed) {
    throw makeError('MISSING_SMOKE_ARTIFACT', 'A workspace-relative --artifact path is required when recording passed=true.');
  }

  const key = `${numRound}:${normRoute}`;
  if (FORBIDDEN_OBJECT_KEYS.has(key)) {
    throw makeError('INVALID_ROUTE_KEY', `Forbidden smoke-gate key "${key}".`);
  }
  const safeGates = Object.create(null);
  if (isPlainObject(budget.smokeGates)) {
    for (const [k, v] of Object.entries(budget.smokeGates)) {
      if (!FORBIDDEN_OBJECT_KEYS.has(k) && isPlainObject(v)) safeGates[k] = v;
    }
  }
  safeGates[key] = {
    passed: boolPassed,
    artifact: safeArtifactRel,
    updatedAt: new Date().toISOString(),
  };
  budget.smokeGates = safeGates;
  budget.updatedAt = new Date().toISOString();
  atomicWriteJson(budgetFilePath(resolvedCwd), budget);
  return { ok: true, key, gate: safeGates[key] };
}

export function lookupCache({ cwd = process.cwd(), fingerprint } = {}) {
  const resolvedCwd = path.resolve(cwd);
  const fp = String(fingerprint || '').trim();
  if (!fp) {
    return { hit: false, reason: 'EMPTY_FINGERPRINT' };
  }
  if (FORBIDDEN_OBJECT_KEYS.has(fp)) {
    return { hit: false, reason: 'CACHE_MISS' };
  }
  const cache = readOrInitCacheIndex(resolvedCwd);
  const entry = safeOwnGet(cache.entries, fp);
  if (!entry) {
    return { hit: false, reason: 'CACHE_MISS' };
  }
  if (entry.status !== 'VALID') {
    return { hit: false, reason: `ENTRY_STATUS_${entry.status}`, entry };
  }

  let absArtifact = '';
  if (typeof entry.artifactDir === 'string' && entry.artifactDir.trim()) {
    try {
      absArtifact = resolveInsideWorkspace(resolvedCwd, entry.artifactDir, 'cache artifactDir').absPath;
    } catch {
      absArtifact = '';
    }
  }
  if (!absArtifact || !hasNonEmptyArtifact(absArtifact)) {
    entry.status = 'STALE_MISSING';
    entry.updatedAt = new Date().toISOString();
    atomicWriteJson(cacheFilePath(resolvedCwd), cache);
    return { hit: false, reason: 'STALE_ARTIFACT_MISSING', entry };
  }

  entry.hitCount = (entry.hitCount || 0) + 1;
  entry.updatedAt = new Date().toISOString();
  atomicWriteJson(cacheFilePath(resolvedCwd), cache);
  return { hit: true, reason: 'VALID_CACHE_HIT', entry };
}

export function recordCacheSuccess({
  cwd = process.cwd(),
  fingerprint,
  normalizedSpec = null,
  artifactDir,
  metrics = {},
  round = 1,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const fp = String(fingerprint || '').trim();
  if (!fp) throw makeError('MISSING_FINGERPRINT', 'fingerprint is required for cache record-success.');
  if (FORBIDDEN_OBJECT_KEYS.has(fp)) {
    throw makeError('INVALID_FINGERPRINT', `Forbidden reserved key "${fp}" for fingerprint.`);
  }
  if (!artifactDir) throw makeError('MISSING_ARTIFACT_DIR', 'artifactDir is required for cache record-success.');
  const safeArtifact = resolveInsideWorkspace(resolvedCwd, artifactDir, 'artifactDir');
  const numRound = requireNonNegativeFinite(round, 'round');

  const cache = readOrInitCacheIndex(resolvedCwd);
  const prev = safeOwnGet(cache.entries, fp);
  const parsedMetrics = typeof metrics === 'string' ? parseJsonParam(metrics, {}) : metrics;
  const now = new Date().toISOString();

  cache.entries[fp] = {
    fingerprint: fp,
    normalizedSpec: normalizedSpec ?? prev?.normalizedSpec ?? null,
    status: 'VALID',
    artifactDir: safeArtifact.relPosix,
    metrics: parsedMetrics ?? {},
    createdRound: numRound,
    hitCount: prev?.hitCount ?? 0,
    transientRetries: prev?.transientRetries ?? 0,
    maxTransientRetries: prev?.maxTransientRetries ?? 2,
    lastError: null,
    updatedAt: now,
  };
  atomicWriteJson(cacheFilePath(resolvedCwd), cache);
  return { ok: true, entry: cache.entries[fp] };
}

export function recordCacheFailure({
  cwd = process.cwd(),
  fingerprint,
  failureKind,
  error = '',
  maxRetries = 2,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const fp = String(fingerprint || '').trim();
  if (!fp) throw makeError('MISSING_FINGERPRINT', 'fingerprint is required for cache record-failure.');
  if (FORBIDDEN_OBJECT_KEYS.has(fp)) {
    throw makeError('INVALID_FINGERPRINT', `Forbidden reserved key "${fp}" for fingerprint.`);
  }
  const kind = String(failureKind || '').trim().toUpperCase();
  if (!VALID_FAILURE_KINDS.has(kind)) {
    throw makeError(
      'INVALID_FAILURE_KIND',
      `failureKind must be TRANSIENT, IMPL_BUG, or SCIENTIFIC_NEGATIVE (got "${failureKind}").`
    );
  }

  let budgetExhausted = false;
  if (fs.existsSync(budgetFilePath(resolvedCwd))) {
    budgetExhausted = getBudgetStatus({ cwd: resolvedCwd }).status === 'BUDGET_EXHAUSTED';
  }

  const cache = readOrInitCacheIndex(resolvedCwd);
  const prev = safeOwnGet(cache.entries, fp) || {
    fingerprint: fp,
    normalizedSpec: null,
    artifactDir: null,
    metrics: {},
    createdRound: 1,
    hitCount: 0,
    transientRetries: 0,
  };
  const limit = requireNonNegativeFinite(maxRetries ?? prev.maxTransientRetries ?? 2, 'maxRetries');
  const now = new Date().toISOString();

  if (kind === 'TRANSIENT') {
    const retries = (prev.transientRetries || 0) + 1;
    const canRetry = retries <= limit && !budgetExhausted;
    const action = canRetry ? 'RETRY_ALLOWED' : 'RETRY_EXHAUSTED_ESCALATE';
    const backoffMs = canRetry ? 1000 * 2 ** (retries - 1) : 0;
    cache.entries[fp] = {
      ...prev,
      status: canRetry ? 'TRANSIENT_RETRYING' : 'TRANSIENT_EXHAUSTED',
      transientRetries: retries,
      maxTransientRetries: limit,
      lastError: String(error || 'Transient infrastructure failure'),
      updatedAt: now,
    };
    atomicWriteJson(cacheFilePath(resolvedCwd), cache);
    return {
      ok: true,
      failureKind: kind,
      action,
      transientRetries: retries,
      maxRetries: limit,
      backoffMs,
      entry: cache.entries[fp],
    };
  }

  if (kind === 'IMPL_BUG') {
    cache.entries[fp] = {
      ...prev,
      status: 'IMPL_BUG',
      maxTransientRetries: limit,
      lastError: String(error || 'Deterministic implementation bug'),
      updatedAt: now,
    };
    atomicWriteJson(cacheFilePath(resolvedCwd), cache);
    return {
      ok: true,
      failureKind: kind,
      action: 'ROUTE_TO_3_STRIKE_FIX',
      transientRetries: prev.transientRetries || 0,
      backoffMs: 0,
      entry: cache.entries[fp],
    };
  }

  // SCIENTIFIC_NEGATIVE -> zero infra retries; seal directly as first-class scientific evidence
  cache.entries[fp] = {
    ...prev,
    status: 'SCIENTIFIC_NEGATIVE',
    transientRetries: 0,
    maxTransientRetries: limit,
    lastError: error ? String(error) : null,
    updatedAt: now,
  };
  atomicWriteJson(cacheFilePath(resolvedCwd), cache);
  return {
    ok: true,
    failureKind: kind,
    action: 'SEAL_AS_VALID_EVIDENCE',
    transientRetries: 0,
    backoffMs: 0,
    entry: cache.entries[fp],
  };
}

export function approveSchedule({
  cwd = process.cwd(),
  round = 1,
  route = 'main',
  fingerprint = '',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const numRound = requireNonNegativeFinite(round, 'round');
  const normRoute = String(route || 'main').trim();
  if (!normRoute || FORBIDDEN_OBJECT_KEYS.has(normRoute)) {
    throw makeError('INVALID_ROUTE_KEY', `Invalid route key "${route}".`);
  }

  // 1. Check Stage 2 valid fingerprint cache hit first
  if (fingerprint && String(fingerprint).trim()) {
    const cacheCheck = lookupCache({ cwd: resolvedCwd, fingerprint });
    if (cacheCheck.hit) {
      return {
        ok: true,
        scheduleStatus: 'CACHE_HIT',
        statusLine: 'SCHEDULE_STATUS: CACHE_HIT',
        fingerprint: cacheCheck.entry.fingerprint,
        artifactDir: cacheCheck.entry.artifactDir,
        hitCount: cacheCheck.entry.hitCount,
        entry: cacheCheck.entry,
      };
    }
  }

  // 2. Check 100% hard budget ceiling
  const bStatus = getBudgetStatus({ cwd: resolvedCwd });
  if (bStatus.status === 'BUDGET_EXHAUSTED') {
    return {
      ok: true,
      scheduleStatus: 'BUDGET_EXHAUSTED',
      statusLine: 'SCHEDULE_STATUS: BUDGET_EXHAUSTED',
      maxRatio: bStatus.maxRatio,
      ratios: bStatus.ratios,
    };
  }

  // 3. Enforce ARIS Smoke-Test Gate (`round:route` passed + non-empty in-workspace artifact on disk)
  const key = `${numRound}:${normRoute}`;
  const gate = safeOwnGet(bStatus.budget?.smokeGates, key);
  let artifactAbs = '';
  if (isPlainObject(gate) && typeof gate.artifact === 'string' && gate.artifact.trim()) {
    try {
      artifactAbs = resolveInsideWorkspace(resolvedCwd, gate.artifact, 'smoke-gate artifact').absPath;
    } catch {
      artifactAbs = '';
    }
  }
  if (!isPlainObject(gate) || gate.passed !== true || !artifactAbs || !hasNonEmptyArtifact(artifactAbs)) {
    return {
      ok: false,
      code: 'SMOKE_GATE_REQUIRED',
      scheduleStatus: 'BLOCKED',
      statusLine: 'SCHEDULE_STATUS: BLOCKED',
      reason: `SMOKE_GATE_REQUIRED: Round ${numRound} route "${normRoute}" has not passed smoke-gate with a verified non-empty artifact on disk.`,
    };
  }

  // 4. Approved!
  return {
    ok: true,
    scheduleStatus: 'APPROVED',
    statusLine: 'SCHEDULE_STATUS: APPROVED',
    budgetStatus: bStatus.status,
    maxRatio: bStatus.maxRatio,
  };
}

export function readLedgerEntries({ cwd = process.cwd() } = {}) {
  const p = ledgerFilePath(cwd);
  if (!fs.existsSync(p)) return [];
  const raw = fs.readFileSync(p, 'utf8').trim();
  if (!raw) return [];
  const entries = [];
  for (const [idx, line] of raw.split(/\r?\n/).entries()) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (!isPlainObject(parsed)) {
        throw new Error('JSONL entry must be an object');
      }
      entries.push(parsed);
    } catch (err) {
      throw makeError(
        'CORRUPT_LEDGER_JSONL',
        `Corrupt JSONL at "${p}" line ${idx + 1}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  return entries;
}

export function appendLedgerEntry({
  cwd = process.cwd(),
  entryId,
  round = 1,
  parentId = null,
  routeId = 'main',
  csDomain = 'ai-ml',
  hypothesis = '',
  atomicChange = '',
  configFingerprint = '',
  smokePassed = true,
  metrics = {},
  deltaFromParent = 0,
  outcomeType = 'POSITIVE',
  reviewVerdict = 'PASS',
  evolveDecision = 'KEEP',
  debugDepth,
  evidencePaths = [],
  externalBlocker = false,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const id = String(entryId || '').trim();
  if (!id) throw makeError('MISSING_ENTRY_ID', 'entryId (--id) is required when appending to ledger.jsonl.');
  if (FORBIDDEN_OBJECT_KEYS.has(id)) {
    throw makeError('INVALID_ENTRY_ID', `Forbidden reserved entryId "${id}".`);
  }
  const numRound = requireNonNegativeFinite(round, 'round');
  const numDelta = requireFiniteNumber(deltaFromParent ?? 0, 'deltaFromParent');

  const normOutcome = String(outcomeType || '').trim().toUpperCase();
  if (!VALID_OUTCOME_TYPES.has(normOutcome)) {
    throw makeError('INVALID_OUTCOME_TYPE', `Unsupported outcomeType "${outcomeType}".`);
  }

  const normVerdict = String(reviewVerdict || '').trim().toUpperCase();
  if (!VALID_REVIEW_VERDICTS.has(normVerdict)) {
    throw makeError('INVALID_REVIEW_VERDICT', `Unsupported reviewVerdict "${reviewVerdict}" (expected PASS or REVISE).`);
  }

  const normDecision = String(evolveDecision || '').trim().toUpperCase();
  if (!VALID_EVOLVE_DECISIONS.has(normDecision)) {
    throw makeError('INVALID_EVOLVE_DECISION', `Unsupported evolveDecision "${evolveDecision}".`);
  }

  // Hard Kernel State-Machine Invariant: NEVER allow IMPL_ERROR or TRANSIENT_INFRA to be logged as PASS!
  if ((normOutcome === 'IMPL_ERROR' || normOutcome === 'TRANSIENT_INFRA') && normVerdict === 'PASS') {
    throw makeError(
      'FORBIDDEN_PASS_ON_FAULT',
      `outcomeType="${normOutcome}" cannot be recorded with reviewVerdict="PASS". Fix implementation/infra defects before sealing scientific verdicts.`
    );
  }

  const existing = readLedgerEntries({ cwd: resolvedCwd });
  const byId = new Map(existing.map((e) => [e.entryId, e]));
  if (byId.has(id)) {
    throw makeError('DUPLICATE_LEDGER_ENTRY_ID', `Ledger entry "${id}" already exists in ledger.jsonl.`);
  }

  const normParent = parentId && String(parentId).trim() && String(parentId).trim() !== 'null' ? String(parentId).trim() : null;
  const parentEntry = normParent ? byId.get(normParent) : null;
  const normRoute = String(routeId || 'main').trim();

  // Compute AIDE debugDepth (caps consecutive/chained DEBUG retries at <= 3)
  let computedDebugDepth = debugDepth !== undefined ? requireNonNegativeFinite(debugDepth, 'debugDepth') : 0;
  if (normDecision === 'DEBUG') {
    const chainedDepth = parentEntry ? (Number(parentEntry.debugDepth) || 0) + 1 : 1;
    let routeTrailingDebugs = 0;
    for (let i = existing.length - 1; i >= 0; i--) {
      if ((existing[i].routeId || 'main') !== normRoute) continue;
      if (existing[i].evolveDecision === 'DEBUG') routeTrailingDebugs++;
      else break;
    }
    computedDebugDepth = Math.max(computedDebugDepth, chainedDepth, routeTrailingDebugs + 1);
  }
  if (computedDebugDepth > 3) {
    throw makeError(
      'MAX_DEBUG_DEPTH_EXCEEDED',
      `AIDE debugDepth (${computedDebugDepth}) exceeds maximum limit of 3 on route "${normRoute}". Prune this branch or escalate.`
    );
  }

  const parsedMetrics = typeof metrics === 'string' ? parseJsonParam(metrics, {}) : metrics;
  const normEvidence = Array.isArray(evidencePaths)
    ? evidencePaths.map((p) => String(p).trim()).filter(Boolean)
    : typeof evidencePaths === 'string' && evidencePaths.trim()
      ? evidencePaths
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const entry = {
    entryId: id,
    round: numRound,
    parentId: normParent,
    routeId: normRoute,
    csDomain: String(csDomain || 'ai-ml').trim(),
    hypothesis: String(hypothesis || '').trim(),
    atomicChange: String(atomicChange || '').trim(),
    configFingerprint: String(configFingerprint || '').trim(),
    smokePassed: typeof smokePassed === 'boolean' ? smokePassed : String(smokePassed).toLowerCase() !== 'false',
    metrics: parsedMetrics ?? {},
    deltaFromParent: numDelta,
    outcomeType: normOutcome,
    reviewVerdict: normVerdict,
    evolveDecision: normDecision,
    debugDepth: computedDebugDepth,
    evidencePaths: normEvidence,
    ...(externalBlocker ? { externalBlocker: true } : {}),
    timestamp: new Date().toISOString(),
  };

  const p = ledgerFilePath(resolvedCwd);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.appendFileSync(p, JSON.stringify(entry) + '\n', 'utf8');
  return { ok: true, entry, ledgerPath: p };
}

export function summarizeLedger({ cwd = process.cwd(), format = 'json' } = {}) {
  const resolvedCwd = path.resolve(cwd);
  const entries = readLedgerEntries({ cwd: resolvedCwd });

  let minDelta = 0.005;
  let diminishingLimit = 2;
  let budgetStatus = 'UNINITIALIZED';
  let maxBudgetRatio = 0;

  if (fs.existsSync(budgetFilePath(resolvedCwd))) {
    const b = getBudgetStatus({ cwd: resolvedCwd });
    budgetStatus = b.status;
    maxBudgetRatio = b.maxRatio;
    minDelta = Number(b.budget?.convergence?.minSignificantDelta ?? 0.005);
    diminishingLimit = Number(b.budget?.convergence?.diminishingReturnsLimit ?? 2);
  }

  const triggeredCriteria = [];

  // Criterion 1: Explicit CONCLUDE or verified COUNTEREXAMPLE/Falsification conclusion
  if (entries.some((e) => e.evolveDecision === 'CONCLUDE')) {
    triggeredCriteria.push('CONCLUDE_DECISION_RECORDED');
  }

  // Criterion 2: Diminishing returns across consecutive PASS evolution steps on active main route
  const parentRefs = new Set(entries.map((e) => e.parentId).filter(Boolean));
  const unexploredBranches = entries.filter(
    (e) => (e.evolveDecision === 'BRANCH' || e.evolveDecision === 'DRAFT') && !parentRefs.has(e.entryId)
  );

  const byRoute = new Map();
  entries.forEach((e, globalIdx) => {
    const r = e.routeId || 'main';
    if (!byRoute.has(r)) byRoute.set(r, []);
    byRoute.get(r).push({ ...e, _globalIdx: globalIdx });
  });

  if (unexploredBranches.length === 0) {
    const mainNodes = byRoute.get('main') || (byRoute.size > 0 ? [...byRoute.values()][0] : []);
    const passEvoSteps = mainNodes.filter(
      (e, idx) =>
        e.reviewVerdict === 'PASS' &&
        e.evolveDecision !== 'PRUNE' &&
        typeof e.deltaFromParent === 'number' &&
        !(idx === 0 && e.parentId === null && e.deltaFromParent === 0)
    );
    if (passEvoSteps.length >= diminishingLimit) {
      const tail = passEvoSteps.slice(-diminishingLimit);
      if (tail.every((e) => Math.abs(Number(e.deltaFromParent)) < minDelta)) {
        triggeredCriteria.push('DIMINISHING_RETURNS');
      }
    }
  }

  // Criterion 3: Hard budget ceiling reached
  if (budgetStatus === 'BUDGET_EXHAUSTED') {
    triggeredCriteria.push('BUDGET_CEILING_REACHED');
  }

  // Criterion 4: Hard external blocker recorded
  if (entries.some((e) => e.externalBlocker === true)) {
    triggeredCriteria.push('HARD_EXTERNAL_BLOCKER');
  }

  const shouldConclude = triggeredCriteria.length > 0;
  const prunedDeadEnds = entries
    .filter((e) => e.evolveDecision === 'PRUNE')
    .map((e) => ({ entryId: e.entryId, round: e.round, routeId: e.routeId, hypothesis: e.hypothesis, outcomeType: e.outcomeType }));

  const latestRound = entries.reduce((acc, e) => Math.max(acc, Number(e.round) || 0), 0);
  const routes = {};
  for (const [routeName, list] of byRoute.entries()) {
    const last = list[list.length - 1];
    routes[routeName] = {
      count: list.length,
      latestEntryId: last.entryId,
      latestDecision: last.evolveDecision,
      latestOutcome: last.outcomeType,
    };
  }

  const mdLines = [
    '# Eureka Cross-Round Evolution Ledger Summary',
    '',
    `- **Total Entries**: ${entries.length} | **Latest Round**: ${latestRound}`,
    `- **Budget Status**: \`${budgetStatus}\` (max usage ratio: ${(maxBudgetRatio * 100).toFixed(1)}%)`,
    `- **Should Conclude**: \`${shouldConclude}\`${triggeredCriteria.length ? ` (Triggered: \`${triggeredCriteria.join('`, `')}\`)` : ''}`,
    '',
    '| Entry ID | Round | Route | Outcome | Verdict | Decision | Delta |',
    '| :--- | :---: | :--- | :--- | :---: | :---: | :---: |',
    ...entries.map(
      (e) =>
        `| \`${e.entryId}\` | ${e.round} | \`${e.routeId}\` | \`${e.outcomeType}\` | \`${e.reviewVerdict}\` | \`${e.evolveDecision}\` | ${e.deltaFromParent} |`
    ),
  ];
  if (prunedDeadEnds.length > 0) {
    mdLines.push('', '## Pruned Dead-Ends (Do Not Repeat)', ...prunedDeadEnds.map((d) => `- \`${d.entryId}\`: ${d.hypothesis} (${d.outcomeType})`));
  }
  const markdown = mdLines.join('\n') + '\n';

  const result = {
    totalEntries: entries.length,
    latestRound,
    budgetStatus,
    maxBudgetRatio,
    shouldConclude,
    triggeredCriteria,
    unexploredBranchCount: unexploredBranches.length,
    routes,
    prunedDeadEnds,
    entries,
    markdown,
  };

  return format === 'markdown' ? markdown : result;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const [cmd, sub, ...rest] = process.argv.slice(2);
  const flagTokens = sub && !sub.startsWith('--') ? rest : [sub, ...rest].filter(Boolean);
  const flags = parseSafeFlags(flagTokens);
  const asJson = Boolean(flags.json);
  const cwd = flags.cwd ? String(flags.cwd) : process.cwd();

  try {
    if (cmd === 'init') {
      const res = initResearchWorkspace({
        cwd,
        entryType: flags.entry || 'C',
        preset: flags.preset || 'standard',
        maxRounds: flags['max-rounds'] ?? 5,
        maxGpuHours: flags['max-gpu-hours'] ?? 8,
        maxWallMinutes: flags['max-wall-minutes'] ?? 240,
        maxApiUsd: flags['max-api-usd'] ?? 20,
        maxTokens: flags['max-tokens'] ?? 2000000,
        minSignificantDelta: flags['min-delta'] ?? 0.005,
        diminishingReturnsLimit: flags['diminishing-limit'] ?? 2,
        overwrite: Boolean(flags.force),
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `LEDGER_INIT: ${res.budgetPath}`);
    } else if (cmd === 'budget' && sub === 'status') {
      const res = getBudgetStatus({ cwd });
      console.log(
        asJson
          ? JSON.stringify({ status: res.status, maxRatio: res.maxRatio, ratios: res.ratios, limits: res.limits, consumed: res.consumed }, null, 2)
          : `BUDGET_STATUS: ${res.status} (maxRatio=${res.maxRatio})`
      );
    } else if (cmd === 'budget' && sub === 'consume') {
      const res = consumeBudget({
        cwd,
        rounds: flags.rounds ?? 0,
        gpuHours: flags['gpu-hours'] ?? 0,
        wallMinutes: flags['wall-minutes'] ?? 0,
        apiUsd: flags['api-usd'] ?? 0,
        tokens: flags.tokens ?? 0,
      });
      console.log(
        asJson
          ? JSON.stringify({ status: res.status, maxRatio: res.maxRatio, ratios: res.ratios, consumed: res.consumed }, null, 2)
          : `BUDGET_STATUS: ${res.status} (maxRatio=${res.maxRatio})`
      );
    } else if (cmd === 'smoke-gate') {
      const res = recordSmokeGate({
        cwd,
        round: flags.round ?? 1,
        route: flags.route || 'main',
        passed: flags.passed,
        artifact: flags.artifact || '',
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `SMOKE_GATE_RECORDED: ${res.key} passed=${res.gate.passed}`);
    } else if (cmd === 'schedule-approve') {
      const res = approveSchedule({
        cwd,
        round: flags.round ?? 1,
        route: flags.route || 'main',
        fingerprint: flags.fingerprint || '',
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : res.statusLine + (res.reason ? ` (${res.reason})` : ''));
      process.exit(res.ok ? 0 : 3);
    } else if (cmd === 'ledger' && sub === 'append') {
      const res = appendLedgerEntry({
        cwd,
        entryId: flags.id,
        round: flags.round ?? 1,
        parentId: flags.parent ?? null,
        routeId: flags.route || 'main',
        csDomain: flags.domain || 'ai-ml',
        hypothesis: flags.hypothesis || '',
        atomicChange: flags.change || '',
        configFingerprint: flags.fingerprint || '',
        smokePassed: flags['smoke-passed'] ?? true,
        metrics: flags.metrics || '{}',
        deltaFromParent: flags.delta ?? 0,
        outcomeType: flags.outcome || 'POSITIVE',
        reviewVerdict: flags.verdict || 'PASS',
        evolveDecision: flags.decision || 'KEEP',
        debugDepth: flags['debug-depth'],
        evidencePaths: flags.evidence || '',
        externalBlocker: Boolean(flags['external-blocker']),
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `LEDGER_APPENDED: ${res.entry.entryId} (${res.entry.evolveDecision})`);
    } else if (cmd === 'ledger' && sub === 'summary') {
      const fmt = String(flags.format || (asJson ? 'json' : 'markdown')).toLowerCase();
      const res = summarizeLedger({ cwd, format: fmt === 'markdown' ? 'markdown' : 'json' });
      console.log(typeof res === 'string' ? res.trimEnd() : JSON.stringify(res, null, 2));
    } else if (cmd === 'cache' && sub === 'fingerprint') {
      const res = computeConfigFingerprint({
        codeHash: flags['code-hash'] || '',
        datasetVersion: flags.dataset || '',
        methodParams: flags.method || '{}',
        envSpec: flags.env || '',
        seed: flags.seed || '',
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : res.fingerprint);
    } else if (cmd === 'cache' && sub === 'lookup') {
      const res = lookupCache({ cwd, fingerprint: flags.fingerprint });
      console.log(asJson ? JSON.stringify(res, null, 2) : `CACHE_HIT: ${res.hit} (${res.reason})`);
    } else if (cmd === 'cache' && sub === 'record-success') {
      const res = recordCacheSuccess({
        cwd,
        fingerprint: flags.fingerprint,
        artifactDir: flags['artifact-dir'],
        metrics: flags.metrics || '{}',
        round: flags.round ?? 1,
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `CACHE_RECORDED: ${res.entry.fingerprint}`);
    } else if (cmd === 'cache' && sub === 'record-failure') {
      const res = recordCacheFailure({
        cwd,
        fingerprint: flags.fingerprint,
        failureKind: flags['failure-kind'],
        error: flags.error || '',
        maxRetries: flags['max-retries'] ?? 2,
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `CACHE_FAILURE_ACTION: ${res.action}`);
    } else {
      console.log(
        'Commands: init | budget <status|consume> | smoke-gate | schedule-approve | ledger <append|summary> | cache <fingerprint|lookup|record-success|record-failure>'
      );
      process.exit(cmd ? 2 : 0);
    }
  } catch (err) {
    const code = err?.code || 'LEDGER_ERROR';
    const message = err instanceof Error ? err.message : String(err);
    if (asJson) {
      console.log(JSON.stringify({ ok: false, code, error: message }, null, 2));
    } else {
      console.error(message);
    }
    process.exit(2);
  }
}
