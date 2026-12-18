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
  isDirectExecution,
  isPlainObject,
  isValidBaselineSlug,
  ownershipFilePath,
  parseSafeFlags,
  pluginSlug,
  projectFilePath,
  readProjectConfig,
  resolveCanonicalProjectRoot,
  resolveDeepestRealPath,
  safeOwnGet,
  validateProjectManifestObject,
} from './lib-swarm-scope.mjs';
import {
  BANNED_DOC_JARGON_PATTERNS,
  CONCLUDED_TOPIC_STATUSES,
  MAX_COMPLEMENTARY_POOL_SIZE,
  VALID_EVOLUTION_OPERATORS,
  VALID_V13_MODALITIES,
  assertKickoffApproved,
  assertVerifiedEarlyStop,
  candidatesFilePath as candidatesFilePathCore,
  challengesFilePath as challengesFilePathCore,
  checkRoundCleanroomViolations,
  computeExplorationBalanceAdvisor,
  deriveCostTier,
  donorsRootDirPath as donorsRootDirPathCore,
  evaluateAdaptiveChecklist,
  eventsFilePath as eventsFilePathCore,
  evolutionAuditChallenge as evolutionAuditChallengeCore,
  evolutionChallenge as evolutionChallengeCore,
  evolutionFreezeMatrix,
  evolutionPropose,
  experienceBoardFilePath as experienceBoardFilePathCore,
  harvestRoundBranchesSnapshot,
  hasForbiddenEnvelopeFlag,
  hasUnfairGainFlag,
  inspectSingleHumanMarkdown,
  kickoffApprove as kickoffApproveCore,
  kickoffStatus as kickoffStatusCore,
  memoryExportLineage as memoryExportLineageCore,
  memoryReplay as memoryReplayCore,
  normalizeContributionType,
  normalizeRoundMode,
  parseCommonMarkFenceLine,
  parseCsvList,
  parseRationalBigInt,
  pruneRoundCore,
  publishExperienceBoard,
  readOpenChallenges as readOpenChallengesCore,
  readTopicChallenges as readTopicChallengesCore,
  validateBranchId,
  validateExperienceItemsPreWrite,
} from './lib-evolution-core.mjs';
import {
  DECISION_BRIEF_MAX_CODE_LINES,
  DECISION_BRIEF_MAX_LINES,
  DECISION_BRIEF_REL_PATH,
  approveDecision as approveDecisionCore,
  assertUserGovernanceClear,
  consumeApprovedDecisionToken,
  decisionStatus,
  findUnconsumedDecisionToken,
  isUserDecisionPending,
  normalizeInteractionMode,
  readDecisionHistory,
  requestOrRecordDecision,
  setDecisionPolicy,
  writeDecisionGovernanceSeal,
} from './lib-decision-gate.mjs';
import {
  RETRO_EXTRA_JARGON_PATTERNS,
  RETRO_REPORT_MAX_CODE_LINES,
  RETRO_REPORT_MAX_LINES,
  RETRO_REPORT_REL_PATH,
  applyRetro,
  buildWorkerWisdomInjection,
  ensureWisdomInitialized,
  exportWisdomBundle,
  getRetroStatus,
  harvestSessionSignals,
  importWisdomBundle,
  inspectWisdomHealth,
  isRetroApprovalPending,
  markRetroTurnYielded,
  normalizeRetroMode,
  promoteMethodologyToPlugin,
  proposeRetro,
  queryWisdom,
  readRetroProposalFileSafe,
  renderWisdomTree,
  resolveWisdomDir,
  rollbackWisdom,
  sanitizeWisdomText,
  setRetroPolicy,
  validateRetroProposal,
  voteWisdom,
  writeRetroGovernanceSeal,
} from './lib-retro-curator.mjs';
import { promoteRecentWorkspaceStickySession } from './lib-sticky-session.mjs';
import { recordUnexpectedCliException } from './lib-swarm-diagnostics.mjs';
import { collectProjectPortalDataset, translateJargon } from './lib-portal-collector.mjs';
import {
  autoRefreshProjectPortalSafe,
  buildProjectPortal,
  configurePortalHost,
  ensureProjectPortalConfig,
  getPortalStatus,
  readPortalHostConfig,
  renderPortalHtml,
  resolvePortalHostConfigPath,
  startPortalHttpServer,
} from './lib-portal-renderer.mjs';

function attachLivePortalMeta(resultObj, targetCwd, focusTopic = '') {
  const portalRes = autoRefreshProjectPortalSafe(targetCwd, {
    includeDeliverables: false,
    ...(focusTopic ? { focusTopic } : {}),
  });
  if (!portalRes) return resultObj;
  return {
    ...resultObj,
    controlPortalPath: portalRes.controlPortalPath,
    ...(portalRes.portalUrl ? { portalUrl: portalRes.portalUrl } : {}),
  };
}

export function approveDecision(opts = {}) {
  const res = approveDecisionCore(opts);
  return attachLivePortalMeta(res, opts?.cwd || process.cwd(), res?.activatedNextTopic || '');
}

export {
  applyRetro,
  autoRefreshProjectPortalSafe,
  buildProjectPortal,
  buildWorkerWisdomInjection,
  collectProjectPortalDataset,
  configurePortalHost,
  decisionStatus,
  ensureProjectPortalConfig,
  ensureWisdomInitialized,
  exportWisdomBundle,
  getPortalStatus,
  getRetroStatus,
  harvestSessionSignals,
  importWisdomBundle,
  inspectWisdomHealth,
  markRetroTurnYielded,
  promoteMethodologyToPlugin,
  proposeRetro,
  queryWisdom,
  readDecisionHistory,
  readPortalHostConfig,
  renderPortalHtml,
  renderWisdomTree,
  requestOrRecordDecision,
  resolvePortalHostConfigPath,
  resolveWisdomDir,
  rollbackWisdom,
  sanitizeWisdomText,
  setDecisionPolicy,
  setRetroPolicy,
  startPortalHttpServer,
  translateJargon,
  validateRetroProposal,
  voteWisdom,
};
export { consumeBudget as budgetConsume, recordSmokeGate as smokeGate, appendLedgerEntry as ledgerAppend };

export function kickoffApprove({ cwd = process.cwd(), note = '' } = {}) {
  const canonical = resolveCanonicalProjectRoot(cwd);
  return kickoffApproveCore({
    cwd: canonical,
    note,
    extraDocCheck: (resolvedDir) =>
      checkHumanDocs({ cwd: resolvedDir, requireTopicDoc: false, checkDeliverables: false }),
  });
}

export function kickoffStatus({ cwd = process.cwd(), ...rest } = {}) {
  return kickoffStatusCore({ cwd: resolveCanonicalProjectRoot(cwd), ...rest });
}

export function candidatesFilePath(cwd, topicId) {
  return candidatesFilePathCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function challengesFilePath(cwd, topicId) {
  return challengesFilePathCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function donorsRootDirPath(cwd, topicId) {
  return donorsRootDirPathCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function eventsFilePath(cwd, topicId) {
  return eventsFilePathCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function experienceBoardFilePath(cwd, topicId) {
  return experienceBoardFilePathCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function readOpenChallenges(cwd, topicId) {
  return readOpenChallengesCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function readTopicChallenges(cwd, topicId) {
  return readTopicChallengesCore(resolveCanonicalProjectRoot(cwd), topicId);
}

export function evolutionChallenge({ cwd = process.cwd(), ...rest } = {}) {
  const resolvedLocal = path.resolve(cwd);
  const canonical = resolveCanonicalProjectRoot(resolvedLocal);
  if (canonical !== resolvedLocal) {
    // Sync only missing verified raw evidence files referenced by whistleblowing challenge into mainRoot
    const rawRefs = parseCsvList(rest.evidenceRefs ?? rest.evidence);
    for (const ref of rawRefs) {
      try {
        const localSafe = resolveInsideWorkspace(resolvedLocal, ref, 'evidenceRef');
        const mainTarget = path.join(canonical, ...localSafe.relPosix.split('/'));
        if (fs.existsSync(localSafe.absPath) && !fs.existsSync(mainTarget)) {
          fs.mkdirSync(path.dirname(mainTarget), { recursive: true });
          fs.copyFileSync(localSafe.absPath, mainTarget);
        }
      } catch {
        /* let evolutionChallengeCore validate and reject bad refs */
      }
    }
  }
  return evolutionChallengeCore({ cwd: canonical, ...rest });
}

export function evolutionAuditChallenge({ cwd = process.cwd(), ...rest } = {}) {
  return evolutionAuditChallengeCore({ cwd: resolveCanonicalProjectRoot(cwd), ...rest });
}

export function memoryReplay({ cwd = process.cwd(), ...rest } = {}) {
  return memoryReplayCore({ cwd: resolveCanonicalProjectRoot(cwd), ...rest });
}

export function memoryExportLineage({ cwd = process.cwd(), ...rest } = {}) {
  return memoryExportLineageCore({ cwd: resolveCanonicalProjectRoot(cwd), ...rest });
}

export {
  BANNED_DOC_JARGON_PATTERNS,
  computeExplorationBalanceAdvisor,
  evolutionFreezeMatrix,
  evolutionPropose,
  projectFilePath,
};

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
  return path.join(resolveCanonicalProjectRoot(cwd || process.cwd()), `.${pluginSlug()}`);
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
  maxActiveSlots = 2,
  minSignificantDelta = 0.005,
  diminishingReturnsLimit = 3,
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
  const numMaxSlots = Math.floor(requireNonNegativeFinite(maxActiveSlots, 'maxActiveSlots'));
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
      maxActiveSlots: numMaxSlots,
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
    activeRuns: {},
    readyQueue: [],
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
  const resolvedCwd = path.resolve(cwd);
  const slug = pluginSlug();
  const projState = assertUserGovernanceClear(resolvedCwd, slug);
  const deltaRounds = requireNonNegativeFinite(rounds ?? 0, 'rounds');
  const deltaGpu = requireNonNegativeFinite(gpuHours ?? 0, 'gpuHours');
  const deltaWall = requireNonNegativeFinite(wallMinutes ?? 0, 'wallMinutes');
  const deltaUsd = requireNonNegativeFinite(apiUsd ?? 0, 'apiUsd');
  const deltaTokens = requireNonNegativeFinite(tokens ?? 0, 'tokens');

  const budget = readBudgetOrThrow(resolvedCwd);
  const prevEval = evaluateBudgetRatios(budget);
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
  atomicWriteJson(budgetFilePath(resolvedCwd), budget);
  const nextEval = evaluateBudgetRatios(budget);

  let decRes = null;
  if (prevEval.maxRatio < 0.8 && nextEval.maxRatio >= 0.8 && !budget.softAlert80Triggered) {
    budget.softAlert80Triggered = true;
    atomicWriteJson(budgetFilePath(resolvedCwd), budget);
    if (projState.exists && projState.project) {
      const budgetTopicId = projState.project.activeTopic || null;
      if (!consumeApprovedDecisionToken({ cwd: resolvedCwd, kind: 'BUDGET_ESCALATION', topicId: budgetTopicId, slug })) {
        decRes = requestOrRecordDecision({
          cwd: resolvedCwd,
          kind: 'BUDGET_ESCALATION',
          topicId: budgetTopicId,
          title: '累计实验资源消耗已达 80% 预警线',
          originalPlan: '在预设资源额度内完成多轮探索与完备性实验',
          empiricalFinding: `当前资源最大使用率已达 ${(nextEval.maxRatio * 100).toFixed(1)}%，首次跨过 80% 预算预警线`,
        });
      }
    }
  }

  return {
    ...nextEval,
    ...(decRes
      ? {
          decisionId: decRes.decisionId,
          decisionStatus: decRes.status,
          userDecisionRequired: Boolean(decRes.userDecisionRequired),
          pendingUserDecision: decRes.pendingUserDecision || null,
          briefPath: DECISION_BRIEF_REL_PATH,
        }
      : {}),
  };
}

export function recordSmokeGate({
  cwd = process.cwd(),
  round = 1,
  route = 'main',
  passed = false,
  artifact = '',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  assertUserGovernanceClear(resolvedCwd, pluginSlug());
  const numRound = requireNonNegativeFinite(round, 'round');
  const normRoute = String(route || 'main').trim();
  if (!normRoute || FORBIDDEN_OBJECT_KEYS.has(normRoute)) {
    throw makeError('INVALID_ROUTE_KEY', `Invalid route key "${route}".`);
  }
  const budget = readBudgetOrThrow(resolvedCwd);
  const boolPassed =
    typeof passed === 'string' && passed.trim().toLowerCase() === 'passed'
      ? true
      : parseStrictBoolean(passed, 'passed', false);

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
  const canonicalCwd = resolveCanonicalProjectRoot(resolvedCwd);
  if (typeof entry.artifactDir === 'string' && entry.artifactDir.trim()) {
    try {
      absArtifact = resolveInsideWorkspace(resolvedCwd, entry.artifactDir, 'cache artifactDir').absPath;
    } catch {
      absArtifact = '';
    }
    if ((!absArtifact || !hasNonEmptyArtifact(absArtifact)) && canonicalCwd !== resolvedCwd) {
      try {
        absArtifact = resolveInsideWorkspace(canonicalCwd, entry.artifactDir, 'cache artifactDir').absPath;
      } catch {
        absArtifact = '';
      }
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
  assertUserGovernanceClear(resolvedCwd, pluginSlug());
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
  assertUserGovernanceClear(resolvedCwd, pluginSlug());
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

function normalizeBudgetConcurrency(budget) {
  const rawMax = budget?.limits?.maxActiveSlots ?? budget?.maxActiveSlots ?? 2;
  const maxActiveSlots = Number.isFinite(Number(rawMax)) && Number(rawMax) >= 0 ? Math.floor(Number(rawMax)) : 2;

  const activeRuns = Object.create(null);
  if (isPlainObject(budget?.activeRuns)) {
    for (const [k, v] of Object.entries(budget.activeRuns)) {
      if (!FORBIDDEN_OBJECT_KEYS.has(k) && isPlainObject(v)) {
        activeRuns[k] = { ...v };
      }
    }
  }

  const readyQueue = [];
  if (Array.isArray(budget?.readyQueue)) {
    for (const item of budget.readyQueue) {
      if (isPlainObject(item) && typeof item.key === 'string' && item.key && !FORBIDDEN_OBJECT_KEYS.has(item.key)) {
        readyQueue.push({
          key: item.key,
          round: Number(item.round ?? 1),
          route: String(item.route || 'main'),
          priority: Number.isFinite(Number(item.priority)) ? Number(item.priority) : 0,
          fingerprint: String(item.fingerprint || ''),
          enqueuedAt: String(item.enqueuedAt || new Date(0).toISOString()),
        });
      }
    }
  }
  sortReadyQueue(readyQueue);
  return { maxActiveSlots, activeRuns, readyQueue };
}

function sortReadyQueue(queue) {
  queue.sort((a, b) => {
    const prioDiff = Number(b.priority || 0) - Number(a.priority || 0);
    if (prioDiff !== 0) return prioDiff;
    return String(a.enqueuedAt || '').localeCompare(String(b.enqueuedAt || ''));
  });
  return queue;
}

export function getQueueStatus({ cwd = process.cwd() } = {}) {
  const resolvedCwd = path.resolve(cwd);
  const budget = readBudgetOrThrow(resolvedCwd);
  const { maxActiveSlots, activeRuns, readyQueue } = normalizeBudgetConcurrency(budget);
  return {
    ok: true,
    maxActiveSlots,
    activeSlotsUsed: Object.keys(activeRuns).length,
    queueLength: readyQueue.length,
    nextReady: readyQueue.length > 0 ? readyQueue[0] : null,
    activeRuns,
    readyQueue,
  };
}

export function releaseSlot({
  cwd = process.cwd(),
  round = 1,
  route = 'main',
  promoteNext = false,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const numRound = requireNonNegativeFinite(round, 'round');
  const normRoute = String(route || 'main').trim();
  if (!normRoute || FORBIDDEN_OBJECT_KEYS.has(normRoute)) {
    throw makeError('INVALID_ROUTE_KEY', `Invalid route key "${route}".`);
  }
  const key = `${numRound}:${normRoute}`;
  const budget = readBudgetOrThrow(resolvedCwd);
  const { maxActiveSlots, activeRuns, readyQueue } = normalizeBudgetConcurrency(budget);

  const released = Object.hasOwn(activeRuns, key);
  if (released) {
    delete activeRuns[key];
  }

  let promoted = false;
  const nextReady = readyQueue.length > 0 ? { ...readyQueue[0] } : null;
  if (
    Boolean(promoteNext) &&
    nextReady &&
    (maxActiveSlots === 0 || Object.keys(activeRuns).length < maxActiveSlots)
  ) {
    readyQueue.shift();
    activeRuns[nextReady.key] = {
      round: nextReady.round,
      route: nextReady.route,
      priority: nextReady.priority,
      startedAt: new Date().toISOString(),
      slotCost: 1,
    };
    promoted = true;
  }

  budget.activeRuns = activeRuns;
  budget.readyQueue = readyQueue;
  budget.updatedAt = new Date().toISOString();
  atomicWriteJson(budgetFilePath(resolvedCwd), budget);

  return {
    ok: true,
    key,
    released,
    promoted,
    nextReady,
    activeSlotsUsed: Object.keys(activeRuns).length,
    maxActiveSlots,
    queueLength: readyQueue.length,
    activeRuns,
    readyQueue,
  };
}

export function approveSchedule({
  cwd = process.cwd(),
  round = 1,
  route = 'main',
  fingerprint = '',
  priority = 0,
  slotCost = 1,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  assertUserGovernanceClear(resolvedCwd, pluginSlug());
  const numRound = requireNonNegativeFinite(round, 'round');
  const numPriority = requireFiniteNumber(priority ?? 0, 'priority');
  const numSlotCost = requireNonNegativeFinite(slotCost ?? 1, 'slotCost');
  const normRoute = String(route || 'main').trim();
  if (!normRoute || FORBIDDEN_OBJECT_KEYS.has(normRoute)) {
    throw makeError('INVALID_ROUTE_KEY', `Invalid route key "${route}".`);
  }
  const key = `${numRound}:${normRoute}`;
  if (FORBIDDEN_OBJECT_KEYS.has(key)) {
    throw makeError('INVALID_ROUTE_KEY', `Forbidden schedule key "${key}".`);
  }

  // 1. Check Stage 2 valid fingerprint cache hit first
  if (fingerprint && String(fingerprint).trim()) {
    const cacheCheck = lookupCache({ cwd: resolvedCwd, fingerprint });
    if (cacheCheck.hit) {
      if (fs.existsSync(budgetFilePath(resolvedCwd))) {
        const b = readBudgetOrThrow(resolvedCwd);
        const conc = normalizeBudgetConcurrency(b);
        const filtered = conc.readyQueue.filter((item) => item.key !== key);
        if (filtered.length !== conc.readyQueue.length) {
          b.activeRuns = conc.activeRuns;
          b.readyQueue = filtered;
          b.updatedAt = new Date().toISOString();
          atomicWriteJson(budgetFilePath(resolvedCwd), b);
        }
      }
      return {
        ok: true,
        status: 'CACHE_HIT',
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
      status: 'BUDGET_EXHAUSTED',
      scheduleStatus: 'BUDGET_EXHAUSTED',
      statusLine: 'SCHEDULE_STATUS: BUDGET_EXHAUSTED',
      maxRatio: bStatus.maxRatio,
      ratios: bStatus.ratios,
    };
  }

  // 3. Enforce ARIS Smoke-Test Gate (`round:route` passed + non-empty in-workspace artifact on disk)
  const gate = safeOwnGet(bStatus.budget?.smokeGates, key);
  const canonicalCwd = resolveCanonicalProjectRoot(resolvedCwd);
  let artifactAbs = '';
  if (isPlainObject(gate) && typeof gate.artifact === 'string' && gate.artifact.trim()) {
    try {
      artifactAbs = resolveInsideWorkspace(resolvedCwd, gate.artifact, 'smoke-gate artifact').absPath;
    } catch {
      artifactAbs = '';
    }
    if ((!artifactAbs || !hasNonEmptyArtifact(artifactAbs)) && canonicalCwd !== resolvedCwd) {
      try {
        artifactAbs = resolveInsideWorkspace(canonicalCwd, gate.artifact, 'smoke-gate artifact').absPath;
      } catch {
        artifactAbs = '';
      }
    }
  }
  if (!isPlainObject(gate) || gate.passed !== true || !artifactAbs || !hasNonEmptyArtifact(artifactAbs)) {
    return {
      ok: false,
      code: 'SMOKE_GATE_REQUIRED',
      status: 'BLOCKED',
      scheduleStatus: 'BLOCKED',
      statusLine: 'SCHEDULE_STATUS: BLOCKED',
      reason: `SMOKE_GATE_REQUIRED: Round ${numRound} route "${normRoute}" has not passed smoke-gate with a verified non-empty artifact on disk.`,
    };
  }

  // 4. Stage 2 Concurrency Slot & Priority Ready-Queue Gate
  const budget = bStatus.budget;
  const { maxActiveSlots, activeRuns, readyQueue } = normalizeBudgetConcurrency(budget);
  const now = new Date().toISOString();

  if (Object.hasOwn(activeRuns, key)) {
    const cleanedQueue = readyQueue.filter((item) => item.key !== key);
    if (cleanedQueue.length !== readyQueue.length) {
      budget.activeRuns = activeRuns;
      budget.readyQueue = cleanedQueue;
      budget.updatedAt = now;
      atomicWriteJson(budgetFilePath(resolvedCwd), budget);
    }
    return {
      ok: true,
      status: 'APPROVED',
      scheduleStatus: 'APPROVED',
      statusLine: 'SCHEDULE_STATUS: APPROVED',
      key,
      activeSlotsUsed: Object.keys(activeRuns).length,
      maxActiveSlots,
      queueLength: cleanedQueue.length,
      budgetStatus: bStatus.status,
      maxRatio: bStatus.maxRatio,
    };
  }

  if (maxActiveSlots > 0 && Object.keys(activeRuns).length >= maxActiveSlots) {
    const existingIdx = readyQueue.findIndex((item) => item.key === key);
    if (existingIdx >= 0) {
      readyQueue[existingIdx] = {
        ...readyQueue[existingIdx],
        priority: Math.max(readyQueue[existingIdx].priority, numPriority),
        fingerprint: String(fingerprint || readyQueue[existingIdx].fingerprint || '').trim(),
      };
    } else {
      readyQueue.push({
        key,
        round: numRound,
        route: normRoute,
        priority: numPriority,
        fingerprint: String(fingerprint || '').trim(),
        enqueuedAt: now,
      });
    }
    sortReadyQueue(readyQueue);
    budget.activeRuns = activeRuns;
    budget.readyQueue = readyQueue;
    budget.updatedAt = now;
    atomicWriteJson(budgetFilePath(resolvedCwd), budget);

    const queuePosition = readyQueue.findIndex((item) => item.key === key) + 1;
    return {
      ok: true,
      status: 'QUEUED',
      scheduleStatus: 'QUEUED',
      statusLine: 'SCHEDULE_STATUS: QUEUED',
      key,
      queuePosition,
      queueLength: readyQueue.length,
      activeSlotsUsed: Object.keys(activeRuns).length,
      maxActiveSlots,
      activeRuns,
      readyQueue,
      budgetStatus: bStatus.status,
      maxRatio: bStatus.maxRatio,
    };
  }

  // Slot is available -> dequeue if previously queued, allocate active slot, and approve!
  const remainingQueue = readyQueue.filter((item) => item.key !== key);
  activeRuns[key] = {
    round: numRound,
    route: normRoute,
    priority: numPriority,
    startedAt: now,
    slotCost: numSlotCost,
  };
  budget.activeRuns = activeRuns;
  budget.readyQueue = remainingQueue;
  budget.updatedAt = now;
  atomicWriteJson(budgetFilePath(resolvedCwd), budget);

  return {
    ok: true,
    status: 'APPROVED',
    scheduleStatus: 'APPROVED',
    statusLine: 'SCHEDULE_STATUS: APPROVED',
    key,
    activeSlotsUsed: Object.keys(activeRuns).length,
    maxActiveSlots,
    queueLength: remainingQueue.length,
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

function sanitizeMdCell(val, fallback = '-') {
  const s = String(val ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/\s+/g, ' ')
    .trim();
  return s || fallback;
}

export function appendLedgerEntry({
  cwd = process.cwd(),
  entryId,
  round = 1,
  parentId = null,
  routeId = 'main',
  csDomain = 'general-cs',
  hypothesis = '',
  rationaleFromPrev,
  rationale = '',
  atomicChange = '',
  dataVersion = '',
  selectionRationale = '',
  dataProvenance = null,
  roundCost = null,
  cost = null,
  costGpuHours,
  costWallMinutes,
  costApiUsd,
  costTokens,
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
  topic = '',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const slug = pluginSlug();
  const projState = assertUserGovernanceClear(resolvedCwd, slug);
  externalBlocker = parseStrictBoolean(externalBlocker, 'external-blocker', false);
  smokePassed = parseStrictBoolean(smokePassed, 'smoke-passed', true);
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
  const rawCostObj = roundCost ?? cost;
  const parsedCost =
    rawCostObj !== null && rawCostObj !== undefined && rawCostObj !== ''
      ? typeof rawCostObj === 'string'
        ? parseJsonParam(rawCostObj, {})
        : isPlainObject(rawCostObj)
          ? rawCostObj
          : {}
      : {};
  const normCost = {
    gpuHours: Number(
      requireNonNegativeFinite(costGpuHours ?? parsedCost.gpuHours ?? 0, 'roundCost.gpuHours').toFixed(6)
    ),
    wallMinutes: Number(
      requireNonNegativeFinite(costWallMinutes ?? parsedCost.wallMinutes ?? 0, 'roundCost.wallMinutes').toFixed(6)
    ),
    apiUsd: Number(requireNonNegativeFinite(costApiUsd ?? parsedCost.apiUsd ?? 0, 'roundCost.apiUsd').toFixed(6)),
    tokens: Math.round(requireNonNegativeFinite(costTokens ?? parsedCost.tokens ?? 0, 'roundCost.tokens')),
  };

  const normRationale = String(rationaleFromPrev ?? rationale ?? '').trim();
  const normDataProv = {
    dataVersion: String(dataVersion || dataProvenance?.dataVersion || '').trim(),
    selectionRationale: String(selectionRationale || dataProvenance?.selectionRationale || '').trim(),
  };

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
    csDomain: String(csDomain || 'general-cs').trim(),
    hypothesis: String(hypothesis || '').trim(),
    rationaleFromPrev: normRationale,
    atomicChange: String(atomicChange || '').trim(),
    dataProvenance: normDataProv,
    roundCost: normCost,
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

  let decRes = null;
  if (computedDebugDepth === 3 && projState.exists && projState.project) {
    const strikeTopicId =
      topic !== undefined && topic !== null && String(topic).trim() !== ''
        ? String(topic).trim()
        : projState.project.activeTopic || null;
    const strikeRoundId = numRound === 0 ? 'R0' : `r${String(Math.floor(numRound)).padStart(2, '0')}`;
    if (
      !consumeApprovedDecisionToken({
        cwd: resolvedCwd,
        kind: 'STRIKE_ESCALATION',
        topicId: strikeTopicId,
        roundId: strikeRoundId,
        slug,
      })
    ) {
      const safeRefs = [];
      for (const ref of normEvidence) {
        try {
          const resolved = resolveInsideWorkspace(resolvedCwd, ref, 'ledger evidence');
          if (resolved.relPosix.toLowerCase().startsWith('work/')) {
            safeRefs.push(resolved.relPosix);
          }
        } catch {
          /* skip non-work ref */
        }
      }
      decRes = requestOrRecordDecision({
        cwd: resolvedCwd,
        kind: 'STRIKE_ESCALATION',
        topicId: strikeTopicId,
        roundId: strikeRoundId,
        title: `路线 ${normRoute} 连续 3 次排障失败触发熔断`,
        originalPlan: `在路线 ${normRoute} 修复实现缺陷并跑通实验`,
        empiricalFinding: `路线 ${normRoute} 已连续 3 次排障仍未跑通（${
          String(hypothesis || atomicChange || id).trim()
        }），触及三次失败止损红线`,
        evidenceRefs: safeRefs,
      });
    }
  }

  return {
    ok: true,
    entry,
    ledgerPath: p,
    ...(decRes
      ? {
          decisionId: decRes.decisionId,
          decisionStatus: decRes.status,
          userDecisionRequired: Boolean(decRes.userDecisionRequired),
          pendingUserDecision: decRes.pendingUserDecision || null,
          briefPath: DECISION_BRIEF_REL_PATH,
        }
      : {}),
  };
}

export function summarizeLedger({ cwd = process.cwd(), format = 'json' } = {}) {
  const resolvedCwd = path.resolve(cwd);
  const entries = readLedgerEntries({ cwd: resolvedCwd });

  let minDelta = 0.005;
  let diminishingLimit = 3;
  let budgetStatus = 'UNINITIALIZED';
  let maxBudgetRatio = 0;

  if (fs.existsSync(budgetFilePath(resolvedCwd))) {
    const b = getBudgetStatus({ cwd: resolvedCwd });
    budgetStatus = b.status;
    maxBudgetRatio = b.maxRatio;
    minDelta = Number(b.budget?.convergence?.minSignificantDelta ?? 0.005);
    diminishingLimit = Number(b.budget?.convergence?.diminishingReturnsLimit ?? 3);
  }

  const triggeredCriteria = [];

  // Criterion 1: Explicit CONCLUDE or verified COUNTEREXAMPLE/Falsification conclusion
  if (entries.some((e) => e.evolveDecision === 'CONCLUDE')) {
    triggeredCriteria.push('CONCLUDE_DECISION_RECORDED');
  }

  // Criterion 2: Diminishing returns across consecutive PASS evolution steps across ALL active routes
  const nonGovEntries = entries.filter((e) => e.governanceEvent !== true && e.routeId !== 'kickoff');
  const parentRefs = new Set(nonGovEntries.map((e) => e.parentId).filter(Boolean));
  const unexploredBranches = nonGovEntries.filter(
    (e) => (e.evolveDecision === 'BRANCH' || e.evolveDecision === 'DRAFT') && !parentRefs.has(e.entryId)
  );

  const byRoute = new Map();
  nonGovEntries.forEach((e, globalIdx) => {
    const r = e.routeId || 'main';
    if (!byRoute.has(r)) byRoute.set(r, []);
    byRoute.get(r).push({ ...e, _globalIdx: globalIdx });
  });

  if (unexploredBranches.length === 0 && diminishingLimit > 0) {
    const activeRouteLists = [...byRoute.values()].filter((list) => {
      const last = list[list.length - 1];
      return last && last.evolveDecision !== 'PRUNE';
    });
    if (activeRouteLists.length > 0) {
      const allActiveRoutesPlateaued = activeRouteLists.every((routeNodes) => {
        const passEvoSteps = routeNodes.filter(
          (e, idx) =>
            e.reviewVerdict === 'PASS' &&
            e.evolveDecision !== 'DEBUG' &&
            typeof e.deltaFromParent === 'number' &&
            !(idx === 0 && e.parentId === null && e.deltaFromParent === 0)
        );
        if (passEvoSteps.length < diminishingLimit) return false;
        const tail = passEvoSteps.slice(-diminishingLimit);
        return tail.every((e) => Number(e.deltaFromParent) < minDelta);
      });
      if (allActiveRoutesPlateaued) {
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

  const formatCostCell = (rc) => {
    if (!isPlainObject(rc)) return '-';
    const parts = [];
    if (Number(rc.gpuHours) > 0) parts.push(`${rc.gpuHours}gh`);
    if (Number(rc.wallMinutes) > 0) parts.push(`${rc.wallMinutes}m`);
    if (Number(rc.apiUsd) > 0) parts.push(`$${rc.apiUsd}`);
    if (Number(rc.tokens) > 0) parts.push(`${rc.tokens}tok`);
    return parts.length > 0 ? parts.join('/') : '-';
  };

  const mdLines = [
    '# Eureka Cross-Round Evolution Ledger Summary',
    '',
    `- **Total Entries**: ${entries.length} | **Latest Round**: ${latestRound}`,
    `- **Budget Status**: \`${budgetStatus}\` (max usage ratio: ${(maxBudgetRatio * 100).toFixed(1)}%)`,
    `- **Should Conclude**: \`${shouldConclude}\`${triggeredCriteria.length ? ` (Triggered: \`${triggeredCriteria.join('`, `')}\`)` : ''}`,
    '',
    '| Entry ID | Round | Parent | Route | Outcome | Verdict | Decision | Delta | Rationale | Atomic Change | Data Version | Cost |',
    '| :--- | :---: | :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- | :--- |',
    ...entries.map((e) => {
      const parentCell = e.parentId ? `\`${sanitizeMdCell(e.parentId)}\`` : '-';
      const rationaleCell = sanitizeMdCell(e.rationaleFromPrev, '-');
      const changeCell = sanitizeMdCell(e.atomicChange || e.hypothesis, '-');
      const dataVerCell = sanitizeMdCell(e.dataProvenance?.dataVersion, '-');
      const costCell = formatCostCell(e.roundCost);
      return `| \`${e.entryId}\` | ${e.round} | ${parentCell} | \`${e.routeId}\` | \`${e.outcomeType}\` | \`${e.reviewVerdict}\` | \`${e.evolveDecision}\` | ${e.deltaFromParent} | ${rationaleCell} | ${changeCell} | ${dataVerCell} | ${costCell} |`;
    }),
  ];
  const dataSelections = entries.filter((e) => e.dataProvenance?.selectionRationale);
  if (dataSelections.length > 0) {
    mdLines.push(
      '',
      '## Data & Feature Selection Provenance',
      ...dataSelections.map(
        (e) =>
          `- \`${e.entryId}\` (\`${sanitizeMdCell(e.dataProvenance?.dataVersion, 'unspecified')}\`): ${sanitizeMdCell(e.dataProvenance.selectionRationale)}`
      )
    );
  }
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

// ============================================================================
// v1.1 Standardized 4-Quadrant Project Scaffolder, Dual-Track 10-Round Memory,
// Anti-Rubber-Stamp Novelty Verifier & Zero-Jargon Human Report Purity Gate
// ============================================================================

export const VALID_PROJECT_MODES = new Set(['auto', 'greenfield', 'mount', 'fast-track']);
export const VALID_METHOD_MODALITIES = VALID_V13_MODALITIES;
export const VALID_ROUND_KINDS = new Set(['explore', 'lean-down', 'ablation', 'stress', 'scaling', 'multiseed']);
export const VALID_EARLY_REASONS = new Set([
  'NONE',
  'ORACLE_NO_HEADROOM',
  'ALL_MECHANISMS_COLLIDED',
  'MISSING_REQUIRED_HARDWARE',
  'VERIFIED_DEAD_END',
]);
export const VALID_NOVELTY_STAGES = new Set(['init', 'method', 'final']);
export const VALID_NOVELTY_STATUSES = new Set(['CLEAR', 'OVERLAP_ADDED_BASELINE', 'COLLISION_SWITCH']);
export const VALID_MEMORY_QUERIES = new Set([
  'brief',
  'best',
  'blacklist',
  'matrix',
  'checklist',
  'donors',
  'experience',
  'challenges',
]);

const JUNK_FILENAME_RE = /(?:_v\d+|_final|_backup|_old|_copy|_fixed|^tmp_|\scopy)/i;
const REDUNDANT_HANDOFF_DOC_RE = /^(?:HANDOFF|HANDOVER)(?:[-_.].+)?\.md$/i;
const UNREQUESTED_ARCHIVE_EXT_RE = /\.(?:zip|tar\.gz|tgz|7z|rar)$/i;
const FORBIDDEN_TOPIC_WEIGHT_EXT_RE = /\.(?:pt|pth|ckpt|bin|safetensors|onnx|gguf)$/i;
const MAX_TOPIC_FILE_BYTES = 5 * 1024 * 1024;
const CODE_OR_CONFIG_EXT_RE = /\.(?:py|mjs|js|ts|sh|ps1|rs|cpp|cc|c|h|hpp|go|java|rb|lua|r|jl|sql|yaml|yml|json|toml)$/i;

export function memoryDirPath(cwd) {
  return path.join(controlDir(cwd), 'memory');
}

export function portfolioFilePath(cwd) {
  return path.join(memoryDirPath(cwd), 'portfolio.json');
}

export function topicMemoryDirPath(cwd, topicId) {
  return path.join(memoryDirPath(cwd), 'topics', validateTopicId(topicId));
}

export function baselinesFilePath(cwd, topicId) {
  return path.join(topicMemoryDirPath(cwd, topicId), 'baselines.json');
}

export function roundsFilePath(cwd, topicId) {
  return path.join(topicMemoryDirPath(cwd, topicId), 'rounds.jsonl');
}

export function blackboardFilePath(cwd, topicId) {
  return path.join(topicMemoryDirPath(cwd, topicId), 'blackboard.json');
}

function validateTopicId(rawTopic) {
  const t = String(rawTopic ?? '').trim();
  if (!t || FORBIDDEN_OBJECT_KEYS.has(t) || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/.test(t)) {
    throw makeError('INVALID_TOPIC_ID', `Invalid topic identifier "${rawTopic}" (expected alphanumeric ID such as "T1").`);
  }
  return t;
}

function parseStrictBoolean(val, name, defaultVal = undefined) {
  if (val === undefined || val === null || val === '') {
    if (defaultVal !== undefined) return defaultVal;
    throw makeError('INVALID_BOOLEAN_PARAM', `Missing required boolean parameter "${name}" (expected true or false).`);
  }
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(s)) return true;
  if (['false', '0', 'no'].includes(s)) return false;
  throw makeError('INVALID_BOOLEAN_PARAM', `Invalid boolean value "${val}" for "${name}" (expected true or false).`);
}

function parseCsvStrings(raw) {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function sanitizePlainObject(obj) {
  const clean = {};
  if (!isPlainObject(obj)) return clean;
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
    clean[k] = isPlainObject(v)
      ? sanitizePlainObject(v)
      : Array.isArray(v)
        ? v.map((x) => (isPlainObject(x) ? sanitizePlainObject(x) : x))
        : v;
  }
  return clean;
}

function safeLstat(absPath) {
  try {
    return fs.lstatSync(absPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw err;
  }
}

function isValidOpenSourceProvenance(repoUrl, commit) {
  const r = String(repoUrl || '').trim();
  const c = String(commit || '').trim();
  const validUrl =
    /^(?:https?:\/\/[a-z0-9.-]+\.[a-z]{2,}\/\S+|git@[a-z0-9.-]+:\S+|ssh:\/\/[a-z0-9.@:-]+\/\S+)$/i.test(r) &&
    !/\b(?:closed[-_]?source|hand[-_]?rolled|pseudocode|unavailable|none|placeholder|todo|tbd|example\.com)\b/i.test(r) &&
    !/\.{3,}/.test(r);
  const validCommit =
    c.length >= 4 &&
    c.length <= 64 &&
    /^[a-z0-9][a-z0-9._-]{3,63}$/i.test(c) &&
    /[a-z0-9]{4,}/i.test(c) &&
    !/^(?:none|null|undefined|todo|tbd|placeholder|unknown|fake|n\/a|na)$/i.test(c);
  return validUrl && validCommit;
}

function readProjectManifestStrict(projPath, slug = pluginSlug()) {
  const lst = safeLstat(projPath);
  if (!lst) {
    throw makeError('PROJECT_MANIFEST', `project.json not found at "${projPath}". Run "project-init" first.`);
  }
  if (lst.isSymbolicLink() || !lst.isFile()) {
    throw makeError('CORRUPT_PROJECT_MANIFEST', `project.json ("${projPath}") cannot be a symbolic link or non-file.`);
  }
  const parsed = readJsonPlainOrThrow(projPath, 'PROJECT_MANIFEST', 'project.json');
  const check = validateProjectManifestObject(parsed, projPath, slug);
  if (!check.ok) {
    throw makeError('CORRUPT_PROJECT_MANIFEST', check.reason);
  }
  return parsed;
}

function extractPrimaryMetricValue(metricsObj, preferredKey = '') {
  if (!isPlainObject(metricsObj)) return null;
  if (preferredKey && Object.hasOwn(metricsObj, preferredKey)) {
    const v = Number(metricsObj[preferredKey]);
    if (Number.isFinite(v)) return v;
  }
  const priorityKeys = [
    'primary',
    'primaryMetric',
    'score',
    'mean',
    'acc',
    'accuracy',
    'acc_mean',
    'f1',
    'hitRate',
    'hit_rate',
    'throughput',
    'ops',
    'qps',
    'passRate',
    'pass_rate',
    'auc',
  ];
  for (const k of priorityKeys) {
    if (Object.hasOwn(metricsObj, k) && typeof metricsObj[k] !== 'boolean') {
      const n = Number(metricsObj[k]);
      if (Number.isFinite(n)) return n;
    }
  }
  for (const [k, val] of Object.entries(metricsObj)) {
    if (FORBIDDEN_OBJECT_KEYS.has(k) || typeof val === 'boolean') continue;
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function buildDefaultOwnershipMatrix(preset, slug) {
  const ctrlGlob = `.${slug}/**`;
  const matrix = {
    'res-lead': {
      allow: [
        'work/PORTFOLIO.md',
        'work/topics/*/TOPIC.md',
        'work/plan/**',
        ...(preset === 'lite' ? ['work/literature/**'] : []),
        ctrlGlob,
      ],
      deny: [
        'work/topics/*/methods/**',
        'work/experiments/**',
        'work/baselines/**',
        'work/framework/**',
        'work/deliverables/**',
        'work/reviews/**',
        'work/repro-reports/**',
      ],
    },
    'res-librarian': {
      allow: ['work/literature/**'],
      deny: [
        'work/topics/**',
        'work/experiments/**',
        'work/baselines/**',
        'work/framework/**',
        'work/deliverables/**',
        'work/reviews/**',
        ctrlGlob,
      ],
    },
    'res-methodologist': {
      allow: ['work/plan/**'],
      deny: [
        'work/topics/*/methods/**',
        'work/experiments/**',
        'work/baselines/**',
        'work/framework/**',
        'work/deliverables/**',
        'work/reviews/**',
        'work/repro-reports/**',
        ctrlGlob,
      ],
    },
    'res-specialist': {
      allow: [
        'work/topics/*/methods/**',
        'work/topics/*/rounds/**',
        'work/experiments/**',
        'work/data/**',
        'work/framework/**',
        'work/baselines/**',
        ...(preset === 'lite' ? ['work/deliverables/**', 'work/drafts/**', 'work/topics/*/TOPIC.md'] : []),
      ],
      deny: [
        'work/reviews/**',
        'work/repro-reports/**',
        ...(preset === 'lite' ? [] : ['work/deliverables/**']),
        ctrlGlob,
      ],
    },
    'res-evolver': {
      allow: [
        'work/PORTFOLIO.md',
        'work/topics/*/TOPIC.md',
        'work/topics/*/rounds/**',
        'work/plan/evolution/**',
        `.${slug}/ledger.jsonl`,
        `.${slug}/memory/**`,
        `.${slug}/project.json`,
      ],
      deny: [
        'work/topics/*/methods/**',
        'work/experiments/**',
        'work/baselines/**',
        'work/framework/**',
        'work/deliverables/**',
        'work/reviews/**',
        'work/repro-reports/**',
      ],
    },
    'res-scheduler': {
      allow: [
        'work/plan/schedule/**',
        `.${slug}/budget.json`,
        `.${slug}/cache-index.json`,
        `.${slug}/resource-state.json`,
      ],
      deny: [
        'work/topics/**',
        'work/experiments/**',
        'work/baselines/**',
        'work/framework/**',
        'work/deliverables/**',
        'work/reviews/**',
        'work/repro-reports/**',
      ],
    },
    'res-synthesizer': {
      allow: ['work/deliverables/**', 'work/drafts/**'],
      deny: [
        'work/topics/*/methods/**',
        'work/experiments/**/raw/**',
        'work/baselines/**',
        'work/framework/**',
        'work/reviews/**',
        'work/repro-reports/**',
        ctrlGlob,
      ],
    },
    'res-reviewer': {
      allow: ['work/reviews/**'],
      deny: [
        'work/topics/**',
        'work/experiments/**',
        'work/baselines/**',
        'work/framework/**',
        'work/deliverables/**',
        'work/drafts/**',
        'work/extensions/**',
        'work/plan/**',
        ctrlGlob,
      ],
    },
    'fw-architect': {
      allow: ['work/plan/framework/**', 'work/framework/interfaces/**'],
      deny: ['work/experiments/**/raw/**', 'work/deliverables/**', 'work/reviews/**', 'work/repro-reports/**'],
    },
    'fw-developer': {
      allow: [
        'work/framework/loader/**',
        'work/framework/evaluator/**',
        'work/framework/diagnostics/**',
        'work/framework/modules/**',
      ],
      deny: ['work/reviews/**', 'work/repro-reports/**', 'work/deliverables/**', 'work/experiments/**/raw/**'],
    },
    'fw-integrator': {
      allow: ['work/framework/**', 'work/baselines/**', 'work/data/**'],
      deny: ['work/reviews/**', 'work/repro-reports/**', 'work/deliverables/**', 'work/experiments/**/raw/**'],
    },
    'fw-reproducer': {
      allow: ['work/repro-reports/**'],
      deny: [
        'work/topics/**',
        'work/framework/**',
        'work/baselines/**',
        'work/experiments/**',
        'work/deliverables/**',
        'work/drafts/**',
        'work/reviews/**',
        ctrlGlob,
      ],
    },
    'role-foundry': {
      allow: [`.${slug}/custom-skills/**`, `.${slug}/ownership.json`, 'work/plan/foundry/**'],
      deny: [
        'work/topics/*/methods/**',
        'work/experiments/**',
        'work/deliverables/**',
        'work/reviews/**',
        'work/repro-reports/**',
      ],
    },
    'res-curator': {
      allow: ['work/plan/**', `.${slug}/memory/**`],
      deny: [
        'work/deliverables/**',
        'work/drafts/**',
        'work/topics/**',
        'work/baselines/**',
        'work/framework/**',
        'work/reviews/**',
        'work/repro-reports/**',
      ],
    },
  };
  return matrix;
}

function renderProjectStructureMd({ mode, csDomain, topicIds, roundsPerTopic, mountedReadOnlyPaths, slug }) {
  const mountDisplay = mountedReadOnlyPaths.length > 0 ? `\`${mountedReadOnlyPaths.join('`, `')}\`` : 'N/A';
  return [
    '# 科研项目目录导航契约（PROJECT STRUCTURE）',
    '',
    `- **项目模式**：\`${mode}\` ｜ **领域**：\`${csDomain}\``,
    `- **演进规格**：候选课题 \`${topicIds.join(', ')}\` × 每课题固定 **\`${roundsPerTopic}\` 轮方法迭代（\`r01 ~ r${String(roundsPerTopic).padStart(2, '0')}\`）** ｜ **基线准则**：仅纳管官方开源可跑 SOTA`,
    '',
    '## 1. 核心目录速查表',
    '| 资产类别 | 固定相对路径 | 读写与防混乱硬规则 |',
    '| :--- | :--- | :--- |',
    '| **多课题全局总览** | `work/PORTFOLIO.md` | 人类可读（`<=80`行），展示各候选课题进度与切换结论 |',
    '| **单课题纯干货总报告** | `work/topics/<T>/TOPIC.md` | 人类写论文直通主文档（`<=100`行，零内部机器术语） |',
    '| **10 轮单轮实验简报** | `work/topics/<T>/rounds/round-01..10.md` | 每轮 1 篇纯干货（`<=100`行），记录问题、做法、对比表与原因剖析 |',
    '| **每轮新方法源码与配置** | `work/topics/<T>/methods/r01..r10/` | 每轮独立建夹；跑通记账后永久只读封存，严禁覆盖历史轮次 |',
    '| **官方开源 SOTA 基线** | `work/baselines/<slug>/` | 必须包含 `UPSTREAM_LOCK.json`（开源 URL+Commit）；校准后只读锁死 |',
    '| **跨课题共享评测底座** | `work/framework/{loader,evaluator,diagnostics}/` | 统一数据加载与铁面裁判脚本；基线锁定后裁判只读 |',
    '| **数据集与开发/测试切分** | `work/data/{DATA_MANIFEST.json,splits/}` | 原始数据与挂载源只读；`train / dev / test` 物理隔离，严禁偷看 `test` |',
    '| **原始指标 JSON 与图表** | `work/experiments/<T>/r01..r10/{raw,figures}/` | `raw/` 只增防篡改；大体积权重与构建缓存统一放入 `artifacts/` |',
    '| **最终论文与交付代码包** | `work/deliverables/` | 课题通关后合成的完整报告、论文草稿与最优方法复现包 |',
    `| **AI 结构化快查记忆** | \`.${slug}/memory/\` | 隐藏控制区，供 \`memory query brief/best/blacklist/matrix/checklist\` 检索 |`,
    '',
    '## 2. 原位挂载源只读保护清单',
    `- 只读保护路径：${mountDisplay}（探索全程严禁移动、删除、覆写或污染用户原有文件）`,
    '',
    '## 3. 工作区整洁红线',
    '1. 严禁散落独立野脚本，严禁出现 `*_v2`、`*_final`、`*_backup`、`tmp_*` 等混乱文件命名。',
    '2. 剥离消融、极端压测与超参扫描轮优先采用 `config-override` 复用最优轮源码，禁止复制十份代码。',
    '3. 模型权重与 `>5MB` 中间产物一律落入 `work/experiments/<T>/rXX/artifacts/`，严禁混入 `work/topics/`。',
    '',
  ].join('\n');
}

function renderInitialTopicMd({ topicId, title, roundsPerTopic }) {
  return [
    `# ${topicId}：${title}`,
    '',
    `- **当前状态**：进行中（第 0/${roundsPerTopic} 轮，等待开源 SOTA 基线校准与开发集瓶颈诊断）`,
    '- **一句话核心结论**：待完成基线实测与首轮核心机制验证后更新。',
    '',
    '## 1. 现有方法痛点与我们的核心思路',
    '- **现有开源方法卡在哪**：待结合开发集误差分桶定量定位头号性能瓶颈。',
    '- **核心创新设计**：围绕实测瓶颈设计精简正交模块（关键超参控制在 2 个以内）。',
    '',
    '## 2. 实验设置与开源 SOTA 主结果对比',
    '| 对比方法 | 发表来源与开源仓库 | 主指标 | 关键开销 | 相对最强开源 SOTA |',
    '| :--- | :--- | :---: | :---: | :---: |',
    '| 待填入开源基线 | 官方开源仓库 | - | - | `0.0%` |',
    '',
    '## 3. 与最相近工作的本质区别',
    '- 待基于底层输入统计量、计算原语与作用位点补齐同领域相近工作对比。',
    '',
    '## 4. 10 轮演进与验证全脉络',
    '| 轮次 | 本轮核心动作 / 验证目的 | 针对的具体问题 | 主指标 | 关键开销 | 本轮结论 | 单轮报告 |',
    '| :-: | :--- | :--- | :---: | :---: | :--- | :-: |',
    '| - | 尚无已完成轮次 | - | - | - | 待执行 | - |',
    '',
    '## 5. 消融实锤、鲁棒性边界与经验总结',
    '- 待后续轮次补齐单变量剥离消融、极端压力测试、超参缩放与多随机种子统计核验。',
    '',
  ].join('\n');
}

function renderInitialDataProfileMd({ mode, csDomain, mountedReadOnlyPaths }) {
  const srcNote =
    mountedReadOnlyPaths.length > 0 ? `\`${mountedReadOnlyPaths.join('`, `')}\`` : '`work/data/raw/`';
  return [
    '# 原始数据质量探查与防污染切分体检报告（DATA PROFILE）',
    '',
    `- **项目模式**：\`${mode}\` ｜ **所属领域**：\`${csDomain}\` ｜ **原始只读输入源**：${srcNote}`,
    '- **探查状态**：初始骨架（待地基轮对原始数据进行只读扫描后更新具体统计值并在基线校准时锁定）',
    '',
    '## 1. 数据规模与原始质量异常清单',
    '- **物理坏行与解析异常**：待扫描统计 0 字节文件、结构断裂记录及缺失监督真值样本数（仅允许切分前隔离）。',
    '- **数值与编码异常**：待扫描统计字段缺失率、`NaN/Inf` 比例、编码异常及长尾不平衡比。',
    '- **近似重复与同源泄漏风险**：待执行精确哈希与近似重复簇扫描，排查跨切分同源样本、同仓库或时间倒挂风险。',
    '',
    '## 2. 防污染物理切分与测试考卷守恒契约',
    '- **切分策略**：按同源簇 / 实体主键 / 时间单调边界执行严格物理隔离切分（`splits/{train,dev,test}` 与 `smoke/`）。',
    '- **测试考卷守恒红线**：切分落盘后标准测试集样本总数（`canonicalTestCount`）与样本主键集合永久恒定，严禁任何后续轮次删减测试难例。',
    '',
    '## 3. 基础处理管线（v0）与跨轮数据优化线索',
    '- **基础管线职责**：`work/framework/loader/base_pipeline.*` 仅在训练集拟合基础统计量，对验证/测试集剥离真值标签执行无状态转换并通过单样本防泄漏自检。',
    '- **后续跨轮探索线索**：待结合开发集误差分桶评估训练集去噪筛选、重采样配比或无泄漏表征变换空间。',
    '',
  ].join('\n');
}

function renderScientificGitignore(slug) {
  return [
    '# Eureka Research Workspace (.gitignore)',
    'node_modules/',
    '__pycache__/',
    '*.pyc',
    '.venv/',
    'venv/',
    'work/data/raw/**',
    'work/experiments/**/artifacts/**',
    '*.pt',
    '*.pth',
    '*.ckpt',
    '*.bin',
    '*.safetensors',
    '*.onnx',
    '*.gguf',
    '*.parquet',
    '*.arrow',
    '*.feather',
    '*.npy',
    '*.npz',
    '*.h5',
    '*.lmdb',
    `.${slug}/custom-skills/`,
    '',
  ].join('\n');
}

function createInitialTopicMemoryFiles({ resolvedCwd, topicId, title, roundsPerTopic, mode, force = false }) {
  const now = new Date().toISOString();
  const tMemDir = topicMemoryDirPath(resolvedCwd, topicId);
  fs.mkdirSync(tMemDir, { recursive: true });

  const baseFile = baselinesFilePath(resolvedCwd, topicId);
  if (force || !fs.existsSync(baseFile)) {
    atomicWriteJson(baseFile, {
      schemaVersion: '1.1',
      topicId,
      locked: false,
      oracleHeadroom: null,
      primaryMetricKey: 'primary',
      higherIsBetter: true,
      bestOpenSota: null,
      baselines: [],
      skippedBaselines: [],
      updatedAt: now,
    });
  } else {
    readJsonPlainOrThrow(baseFile, 'BASELINES_JSON', 'baselines.json');
  }

  const rFile = roundsFilePath(resolvedCwd, topicId);
  if (force || !fs.existsSync(rFile)) {
    fs.writeFileSync(rFile, '', 'utf8');
  }

  const bbFile = blackboardFilePath(resolvedCwd, topicId);
  if (force || !fs.existsSync(bbFile)) {
    atomicWriteJson(bbFile, {
      schemaVersion: '1.1',
      topicId,
      title,
      status: 'ACTIVE',
      roundsPerTopic,
      completedRounds: 0,
      currentTrack: 'explore-sites',
      baselineLocked: false,
      oracleHeadroom: null,
      bestOpenSota: null,
      champion: null,
      complementaryArchive: [],
      roundMode: 'search',
      protocolRevision: 1,
      groupId: 'g1',
      stagnationCounter: 0,
      experienceRevision: 0,
      experienceSha256: null,
      livingHypothesisRevision: 0,
      activeTacticalPivot: null,
      earlyStopAuthorized: false,
      openChallenges: [],
      contributionType: null,
      siteTracker: {},
      deadEndBlacklist: [],
      evidenceChecklist: {
        beatSota: false,
        leanDown: false,
        ablation: false,
        stress: false,
        scaling: false,
        multiseed: false,
      },
      noveltyStatus: {
        init: null,
        method: null,
        final: null,
        latest: null,
        latestStage: null,
        file: null,
      },
      reproPassed: false,
      warnings: [],
      recommendedNextFocus: 'Calibrate open-source SOTA baselines in R0 and run memory lock-baselines.',
      updatedAt: now,
    });
  } else {
    readJsonPlainOrThrow(bbFile, 'BLACKBOARD_JSON', 'blackboard.json');
  }

  const topicWorkDir = path.join(resolvedCwd, 'work', 'topics', topicId);
  fs.mkdirSync(path.join(topicWorkDir, 'rounds'), { recursive: true });
  if (mode !== 'fast-track') {
    fs.mkdirSync(path.join(topicWorkDir, 'methods'), { recursive: true });
    fs.mkdirSync(path.join(resolvedCwd, 'work', 'experiments', topicId), { recursive: true });
  }
  const topicMdPath = path.join(topicWorkDir, 'TOPIC.md');
  if (force || !fs.existsSync(topicMdPath)) {
    fs.writeFileSync(topicMdPath, renderInitialTopicMd({ topicId, title, roundsPerTopic }), 'utf8');
  }
}

export function initProjectWorkspace({
  cwd = process.cwd(),
  mode = 'auto',
  csDomain = 'general-cs',
  preset = 'standard',
  entryType = 'C',
  roundsPerTopic = 10,
  mountPaths = '',
  mountData = '',
  mountCode = '',
  topic = 'T1',
  topics = '',
  title = 'Primary Research Topic',
  maxRounds,
  maxGpuHours = 8,
  maxWallMinutes = 240,
  maxApiUsd = 20,
  maxTokens = 2000000,
  maxActiveSlots = 2,
  minSignificantDelta = 0.005,
  diminishingReturnsLimit = 0,
  requireKickoff = false,
  kickoffGate = '',
  autoApproveKickoff = false,
  interactionMode = 'autonomous',
  retroMode = '',
  force = false,
} = {}) {
  const slug = pluginSlug();
  const resolvedCwd = path.resolve(cwd);
  fs.mkdirSync(resolvedCwd, { recursive: true });
  const normInteractionMode = normalizeInteractionMode(interactionMode, 'autonomous');
  const normRetroMode = normalizeRetroMode(retroMode, normInteractionMode);

  const normKickoffGate = String(kickoffGate || '').trim().toLowerCase();
  if (normKickoffGate && !['require', 'auto', 'skip'].includes(normKickoffGate)) {
    throw makeError('INVALID_KICKOFF_GATE', `--kickoff-gate must be require, auto, or skip (got "${kickoffGate}").`);
  }
  const boolRequireKickoff =
    requireKickoff !== undefined && requireKickoff !== null && requireKickoff !== ''
      ? parseStrictBoolean(requireKickoff, 'require-kickoff', false)
      : false;
  const boolAutoApproveKickoff =
    autoApproveKickoff !== undefined && autoApproveKickoff !== null && autoApproveKickoff !== ''
      ? parseStrictBoolean(autoApproveKickoff, 'auto-approve-kickoff', false)
      : false;
  const kickoffRequired =
    normKickoffGate === 'skip'
      ? false
      : Boolean(boolRequireKickoff || normKickoffGate === 'require');
  const kickoffApproved =
    normKickoffGate === 'skip' || normKickoffGate === 'auto' || boolAutoApproveKickoff
      ? true
      : !kickoffRequired;

  const normMode = String(mode || 'auto').trim().toLowerCase();
  if (!VALID_PROJECT_MODES.has(normMode)) {
    throw makeError(
      'INVALID_PROJECT_MODE',
      `mode must be auto, greenfield, mount, or fast-track (got "${mode}").`
    );
  }
  const normPreset = String(preset || 'standard').trim().toLowerCase();
  if (!['lite', 'standard', 'full'].includes(normPreset)) {
    throw makeError('INVALID_PRESET', `preset must be lite, standard, or full (got "${preset}").`);
  }
  const normDomain = String(csDomain || 'general-cs').trim() || 'general-cs';
  const rawRoundsPerTopic = requireNonNegativeFinite(roundsPerTopic, 'roundsPerTopic');
  const numRoundsPerTopic = Math.floor(rawRoundsPerTopic);
  if (numRoundsPerTopic < 1) {
    throw makeError('INVALID_NUMERIC_PARAM', `"roundsPerTopic" must be >= 1 (got "${roundsPerTopic}").`);
  }

  const rawTopics = parseCsvStrings(topics || topic || 'T1');
  const topicIds = (rawTopics.length > 0 ? rawTopics : ['T1']).map(validateTopicId);
  const primaryTopic = topicIds[0];
  const cleanTitle = String(title || 'Primary Research Topic').replace(/\r?\n+/g, ' ').trim() || 'Primary Research Topic';

  // Collect explicit mount paths
  const explicitRawMounts = [
    ...parseCsvStrings(mountPaths),
    ...parseCsvStrings(mountData),
    ...parseCsvStrings(mountCode),
  ];
  const explicitMounts = [];
  for (const m of explicitRawMounts) {
    const resolvedMount = resolveInsideWorkspace(resolvedCwd, m, 'mount path');
    if (resolvedMount.relPosix === 'work' || resolvedMount.relPosix.startsWith('work/')) {
      throw makeError('INVALID_MOUNT_PATH', `Cannot mount internal "work/" directory as read-only ("${m}").`);
    }
    explicitMounts.push(resolvedMount.relPosix);
  }

  // Scan pre-existing user directories & source/data files in `<cwd>` BEFORE creating `work/` or `.eureka-research-swarm/`
  const ignoredTopNames = new Set([
    `.${slug}`,
    'work',
    '.git',
    '.gitignore',
    '.DS_Store',
    'Thumbs.db',
    'PROJECT_STRUCTURE.md',
    'node_modules',
    'opencode.json',
    'AGENTS.md',
    'CLAUDE.md',
    'GEMINI.md',
  ]);
  const detectedUserPaths = [];
  for (const entry of fs.readdirSync(resolvedCwd, { withFileTypes: true })) {
    if (ignoredTopNames.has(entry.name) || entry.name.startsWith('.')) continue;
    detectedUserPaths.push(entry.name);
  }

  let effectiveMode = normMode;
  if (normMode === 'auto') {
    effectiveMode = explicitMounts.length > 0 || detectedUserPaths.length > 0 ? 'mount' : 'greenfield';
  }

  const mountedSet = new Set();
  for (const p of explicitMounts) mountedSet.add(p);
  if (effectiveMode === 'mount' || (effectiveMode === 'fast-track' && detectedUserPaths.length > 0)) {
    for (const p of detectedUserPaths) mountedSet.add(p);
  }
  const mountedReadOnlyPaths = [...mountedSet];

  // Create standardized 4-Quadrant workspace directories
  const baseWorkDirs = ['data', 'literature', 'plan', 'reviews', 'deliverables'];
  for (const subDir of baseWorkDirs) {
    fs.mkdirSync(path.join(resolvedCwd, 'work', subDir), { recursive: true });
  }
  if (effectiveMode !== 'fast-track') {
    for (const expDir of [
      'data/raw',
      'data/splits',
      'data/smoke',
      'framework/interfaces',
      'framework/loader',
      'framework/evaluator',
      'framework/diagnostics',
      'baselines',
      'experiments/baselines',
      'repro-reports',
    ]) {
      fs.mkdirSync(path.join(resolvedCwd, 'work', expDir), { recursive: true });
    }
  }

  const now = new Date().toISOString();
  if (effectiveMode !== 'fast-track') {
    const dataProfilePath = path.join(resolvedCwd, 'work', 'data', 'DATA_PROFILE.md');
    if (force || !fs.existsSync(dataProfilePath)) {
      fs.writeFileSync(
        dataProfilePath,
        renderInitialDataProfileMd({ mode: effectiveMode, csDomain: normDomain, mountedReadOnlyPaths }),
        'utf8'
      );
    }
  }

  const dataManifestPath = path.join(resolvedCwd, 'work', 'data', 'DATA_MANIFEST.json');
  if (force || !fs.existsSync(dataManifestPath)) {
    atomicWriteJson(dataManifestPath, {
      schemaVersion: '1.2',
      mode: effectiveMode,
      csDomain: normDomain,
      mountedReadOnlySources: mountedReadOnlyPaths,
      profileDoc: effectiveMode !== 'fast-track' ? 'work/data/DATA_PROFILE.md' : null,
      splits: {
        train: 'work/data/splits/train',
        dev: 'work/data/splits/dev',
        test: 'work/data/splits/test',
        smoke: 'work/data/smoke',
      },
      invariants: {
        canonicalTestCount: null,
        canonicalTestIdsSha256: null,
        allowTestRowDrop: false,
        allowTestLabelMutation: false,
        transductiveGraphDeclared: false,
      },
      antiTestSnooping: true,
      createdAt: now,
    });
  } else {
    readJsonPlainOrThrow(dataManifestPath, 'DATA_MANIFEST', 'DATA_MANIFEST.json');
  }

  // Initialize control files (`budget.json`, `ledger.jsonl`, `cache-index.json`, `ownership.json`, `project.json`)
  const ledgerInit = initResearchWorkspace({
    cwd: resolvedCwd,
    entryType,
    preset: normPreset,
    maxRounds: maxRounds ?? numRoundsPerTopic,
    maxGpuHours,
    maxWallMinutes,
    maxApiUsd,
    maxTokens,
    maxActiveSlots,
    minSignificantDelta,
    diminishingReturnsLimit,
    overwrite: force,
  });

  const ownPath = ownershipFilePath(resolvedCwd);
  if (force || !fs.existsSync(ownPath)) {
    atomicWriteJson(ownPath, buildDefaultOwnershipMatrix(normPreset, slug));
  } else {
    readJsonPlainOrThrow(ownPath, 'OWNERSHIP_MANIFEST', 'ownership.json');
  }

  const projPath = projectFilePath(resolvedCwd);
  const projectObj = {
    schemaVersion: '2.1',
    plugin: slug,
    mode: effectiveMode,
    csDomain: normDomain,
    preset: normPreset,
    roundsPerTopic: numRoundsPerTopic,
    activeTopic: primaryTopic,
    interactionMode: normInteractionMode,
    retroMode: normRetroMode,
    pendingUserDecision: null,
    pendingRetroApproval: null,
    approvedDecisionTokens: [],
    kickoffRequired,
    kickoffApproved,
    livingHypothesisOnly: true,
    tacticsLocked: false,
    baselineLocked: false,
    lockedBaselines: [],
    mountedReadOnlyPaths,
    sealedPaths: [],
    createdAt: now,
    updatedAt: now,
  };
  if (force || !fs.existsSync(projPath)) {
    atomicWriteJson(projPath, projectObj);
  } else {
    readProjectManifestStrict(projPath, slug);
  }

  // Initialize `.eureka-research-swarm/memory/portfolio.json` & topic structures
  fs.mkdirSync(memoryDirPath(resolvedCwd), { recursive: true });
  const portPath = portfolioFilePath(resolvedCwd);
  if (force || !fs.existsSync(portPath)) {
    atomicWriteJson(portPath, {
      schemaVersion: '1.1',
      roundsPerTopic: numRoundsPerTopic,
      activeTopic: primaryTopic,
      sharedHarness: 'default',
      topics: topicIds.map((tId, idx) => ({
        topicId: tId,
        title: idx === 0 ? cleanTitle : `Candidate Topic ${tId}`,
        status: idx === 0 ? 'ACTIVE' : 'QUEUED',
        sharedHarness: 'default',
        bottleneckTarget: '',
        completedRounds: 0,
        verdict: null,
      })),
      globalDeadEndBlacklist: [],
      exposedBottlenecks: [],
      updatedAt: now,
    });
  } else {
    readJsonPlainOrThrow(portPath, 'PORTFOLIO_MEMORY', 'portfolio.json');
  }

  for (const [idx, tId] of topicIds.entries()) {
    createInitialTopicMemoryFiles({
      resolvedCwd,
      topicId: tId,
      title: idx === 0 ? cleanTitle : `Candidate Topic ${tId}`,
      roundsPerTopic: numRoundsPerTopic,
      mode: effectiveMode,
      force,
    });
    if (idx > 0) {
      const bbFile = blackboardFilePath(resolvedCwd, tId);
      const bb = readJsonPlainOrThrow(bbFile, 'BLACKBOARD_JSON', 'blackboard.json');
      if (bb.status === 'ACTIVE') {
        bb.status = 'QUEUED';
        atomicWriteJson(bbFile, bb);
      }
    }
  }

  if (topicIds.length > 1 && !(kickoffRequired && !kickoffApproved)) {
    const portMdPath = path.join(resolvedCwd, 'work', 'PORTFOLIO.md');
    if (force || !fs.existsSync(portMdPath)) {
      const portLines = [
        '# 多候选课题探索总览（PORTFOLIO）',
        '',
        '| 课题编号 | 课题名称 | 共享评测底座 | 当前状态 | 已完成轮次 | 裁决结论 |',
        '| :-: | :--- | :---: | :---: | :-: | :---: |',
        ...topicIds.map(
          (tId, idx) =>
            `| ${tId} | ${idx === 0 ? cleanTitle : `Candidate Topic ${tId}`} | default | ${idx === 0 ? '进行中' : '排队候选'} | 0/${numRoundsPerTopic} | - |`
        ),
        '',
      ];
      fs.writeFileSync(portMdPath, portLines.join('\n'), 'utf8');
    }
  }

  // Place `PROJECT_STRUCTURE.md` in `work/` under `mount` mode to avoid polluting user's root directory!
  const structurePath =
    effectiveMode === 'mount' || (effectiveMode === 'fast-track' && mountedReadOnlyPaths.length > 0)
      ? path.join(resolvedCwd, 'work', 'PROJECT_STRUCTURE.md')
      : path.join(resolvedCwd, 'PROJECT_STRUCTURE.md');
  if (force || !fs.existsSync(structurePath)) {
    fs.writeFileSync(
      structurePath,
      renderProjectStructureMd({
        mode: effectiveMode,
        csDomain: normDomain,
        topicIds,
        roundsPerTopic: numRoundsPerTopic,
        mountedReadOnlyPaths,
        slug,
      }),
      'utf8'
    );
  }

  let gitignorePath = null;
  if (effectiveMode === 'greenfield') {
    gitignorePath = path.join(resolvedCwd, '.gitignore');
    if (force || !fs.existsSync(gitignorePath)) {
      fs.writeFileSync(gitignorePath, renderScientificGitignore(slug), 'utf8');
    }
  }

  const activeProject = readProjectManifestStrict(projPath, slug);
  writeDecisionGovernanceSeal(resolvedCwd, activeProject, slug);
  writeRetroGovernanceSeal(resolvedCwd, activeProject, slug);
  return attachLivePortalMeta(
    {
      ok: true,
      mode: activeProject.mode,
      interactionMode: activeProject.interactionMode || normInteractionMode,
      retroMode: activeProject.retroMode || normRetroMode,
      csDomain: activeProject.csDomain,
      preset: activeProject.preset,
      roundsPerTopic: activeProject.roundsPerTopic,
      activeTopic: activeProject.activeTopic,
      mountedReadOnlyPaths: activeProject.mountedReadOnlyPaths,
      projectPath: projPath,
      ownershipPath: ownPath,
      portfolioPath: portPath,
      structurePath,
      gitignorePath,
      budgetPath: ledgerInit.budgetPath,
      project: activeProject,
    },
    resolvedCwd,
    primaryTopic
  );
}

function walkWorkspaceSubtree(absDir, relPrefix, cb) {
  const rootStat = safeLstat(absDir);
  if (!rootStat) return;
  if (rootStat.isSymbolicLink()) {
    cb(
      {
        name: path.basename(absDir),
        isSymbolicLink: () => true,
        isDirectory: () => false,
        isFile: () => false,
      },
      absDir,
      relPrefix
    );
    return;
  }
  if (!rootStat.isDirectory()) return;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const full = path.join(absDir, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    cb(entry, full, rel);
    if (!entry.isSymbolicLink() && entry.isDirectory()) {
      walkWorkspaceSubtree(full, rel, cb);
    }
  }
}

function normalizeSha256Token(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/^sha256:/i, '')
    .toLowerCase();
}

function hasBatchLeakageMarker(obj) {
  if (!isPlainObject(obj)) return false;
  return (
    obj.batchStatLeakage === true ||
    obj.batch_stat_leakage === true ||
    obj.batchLeakageCanaryPassed === false ||
    obj.batch_leakage_canary_passed === false ||
    obj.canaryPassed === false ||
    obj.error === 'BATCH_STAT_LEAKAGE_DETECTED'
  );
}

function extractRawNTest(obj) {
  if (!isPlainObject(obj)) return undefined;
  if (Object.hasOwn(obj, 'n_test')) return obj.n_test;
  if (Object.hasOwn(obj, 'nTest')) return obj.nTest;
  if (Object.hasOwn(obj, 'testCount')) return obj.testCount;
  return undefined;
}

function extractRawTestSha(obj) {
  if (!isPlainObject(obj)) return undefined;
  if (Object.hasOwn(obj, 'test_ids_sha256')) return obj.test_ids_sha256;
  if (Object.hasOwn(obj, 'testIdsSha256')) return obj.testIdsSha256;
  return undefined;
}

function parseDataManifestInvariantsStrict(dmObj) {
  if (!isPlainObject(dmObj)) {
    return { ok: false, detail: 'work/data/DATA_MANIFEST.json root must be a JSON object.' };
  }
  if (dmObj.invariants === undefined) {
    return { ok: true, canonicalTestCount: null, canonicalTestIdsSha256: null };
  }
  if (!isPlainObject(dmObj.invariants)) {
    return { ok: false, detail: 'work/data/DATA_MANIFEST.json "invariants" must be a JSON object.' };
  }
  const rawCnt = safeOwnGet(dmObj.invariants, 'canonicalTestCount');
  let canonicalTestCount = null;
  if (rawCnt !== undefined && rawCnt !== null) {
    if (typeof rawCnt !== 'number' || !Number.isSafeInteger(rawCnt) || rawCnt < 0) {
      return {
        ok: false,
        detail: `work/data/DATA_MANIFEST.json "invariants.canonicalTestCount" must be null or a non-negative integer (got ${JSON.stringify(rawCnt)}).`,
      };
    }
    canonicalTestCount = rawCnt;
  }

  const rawSha = safeOwnGet(dmObj.invariants, 'canonicalTestIdsSha256');
  let canonicalTestIdsSha256 = null;
  if (rawSha !== undefined && rawSha !== null && rawSha !== '') {
    if (typeof rawSha !== 'string' || !/^(?:sha256:)?[a-f0-9]{8,64}$/i.test(rawSha.trim())) {
      return {
        ok: false,
        detail: `work/data/DATA_MANIFEST.json "invariants.canonicalTestIdsSha256" must be null or an 8..64 char hex digest (got ${JSON.stringify(rawSha)}).`,
      };
    }
    canonicalTestIdsSha256 = rawSha.trim();
  }

  return { ok: true, canonicalTestCount, canonicalTestIdsSha256 };
}

export function checkWorkspaceLayout({ cwd = process.cwd(), strict = false } = {}) {
  const slug = pluginSlug();
  const resolvedCwd = path.resolve(cwd);
  const violations = [];
  const seenSymlinkPaths = new Set();
  const pushSymlinkViolation = (relPosix) => {
    if (seenSymlinkPaths.has(relPosix)) return;
    seenSymlinkPaths.add(relPosix);
    violations.push({
      rule: 'SYMLINK_FORBIDDEN_IN_WORKSPACE',
      path: relPosix,
      detail: `Symbolic link or directory junction "${relPosix}" is forbidden inside research workspace.`,
    });
  };

  let mountedSet = new Set();
  let parsedProjectObj = null;
  const projPath = projectFilePath(resolvedCwd);
  const projStat = safeLstat(projPath);
  if (projStat) {
    if (projStat.isSymbolicLink() || !projStat.isFile()) {
      violations.push({
        rule: 'CORRUPT_PROJECT_JSON',
        path: `.${slug}/project.json`,
        detail: `Corrupt project.json at "${projPath}": symbolic links and non-files are forbidden.`,
      });
    } else {
      try {
        const proj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
        const validProj = validateProjectManifestObject(proj, projPath, slug);
        if (!validProj.ok) {
          violations.push({
            rule: 'CORRUPT_PROJECT_JSON',
            path: `.${slug}/project.json`,
            detail: validProj.reason,
          });
        } else {
          parsedProjectObj = proj;
          if (Array.isArray(proj.mountedReadOnlyPaths)) {
            mountedSet = new Set(proj.mountedReadOnlyPaths.map((p) => String(p).replace(/\\/g, '/').replace(/\/+$/g, '')));
          }
        }
      } catch {
        violations.push({
          rule: 'CORRUPT_PROJECT_JSON',
          path: `.${slug}/project.json`,
          detail: `Corrupt project.json at "${projPath}".`,
        });
      }
    }
  }

  const isInsideMounted = (relPosix) => {
    for (const m of mountedSet) {
      if (relPosix === m || relPosix.startsWith(`${m}/`)) return true;
    }
    return false;
  };

  const workStat = safeLstat(path.join(resolvedCwd, 'work'));
  if (workStat && workStat.isSymbolicLink()) {
    pushSymlinkViolation('work');
  }

  // 1. Open-source provenance check on `work/baselines/<slug>/UPSTREAM_LOCK.json`
  const baselinesDir = path.join(resolvedCwd, 'work', 'baselines');
  const baselinesStat = safeLstat(baselinesDir);
  if (baselinesStat && baselinesStat.isSymbolicLink()) {
    pushSymlinkViolation('work/baselines');
  } else if (baselinesStat && baselinesStat.isDirectory()) {
    for (const entry of fs.readdirSync(baselinesDir, { withFileTypes: true })) {
      const bSlug = entry.name;
      const relBase = `work/baselines/${bSlug}`;
      if (entry.isSymbolicLink()) {
        pushSymlinkViolation(relBase);
        continue;
      }
      if (!entry.isDirectory()) continue;
      if (!isValidBaselineSlug(bSlug)) {
        violations.push({
          rule: 'INVALID_BASELINE_SLUG',
          path: relBase,
          detail: `Baseline directory "${relBase}" has an invalid slug name.`,
        });
        continue;
      }
      const lockPath = path.join(baselinesDir, bSlug, 'UPSTREAM_LOCK.json');
      const relLock = `work/baselines/${bSlug}/UPSTREAM_LOCK.json`;
      const lockStat = safeLstat(lockPath);
      if (!lockStat) {
        violations.push({
          rule: 'MISSING_UPSTREAM_LOCK',
          path: relBase,
          detail: `Baseline "${relBase}" is missing required UPSTREAM_LOCK.json (closed-source or hand-rolled baselines without open-source provenance are forbidden).`,
        });
        continue;
      }
      if (lockStat.isSymbolicLink() || !lockStat.isFile()) {
        pushSymlinkViolation(relLock);
        continue;
      }
      try {
        const lockObj = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
        const repoUrl = isPlainObject(lockObj) ? String(lockObj.repoUrl || lockObj.url || '').trim() : '';
        const commit = isPlainObject(lockObj) ? String(lockObj.commit || lockObj.commitSha || '').trim() : '';
        if (!isValidOpenSourceProvenance(repoUrl, commit)) {
          violations.push({
            rule: 'INVALID_UPSTREAM_LOCK',
            path: relLock,
            detail: `"${relLock}" must specify a valid open-source "repoUrl" and non-placeholder "commit" SHA.`,
          });
        }
      } catch {
        violations.push({
          rule: 'INVALID_UPSTREAM_LOCK',
          path: relLock,
          detail: `"${relLock}" contains invalid JSON.`,
        });
      }
    }
  }

  // 2. Junk filename sprawl & symlink check across workspace root and managed `work/` subtrees
  const hostRootExemptNames = new Set([
    `.${slug}`,
    '.git',
    'node_modules',
    'work',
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
    '.clinerules',
    '.cline',
    '.mcp.json',
    'opencode.json',
    '.roomodes',
  ]);
  if (fs.existsSync(resolvedCwd)) {
    for (const entry of fs.readdirSync(resolvedCwd, { withFileTypes: true })) {
      if (hostRootExemptNames.has(entry.name)) {
        continue;
      }
      if (isInsideMounted(entry.name)) continue;
      if (entry.isSymbolicLink()) {
        pushSymlinkViolation(entry.name);
        continue;
      }
      if (JUNK_FILENAME_RE.test(entry.name)) {
        violations.push({
          rule: 'JUNK_FILENAME_DETECTED',
          path: entry.name,
          detail: `Junk filename "${entry.name}" detected in workspace root.`,
        });
      } else if (Boolean(strict) && entry.isFile() && /\.(?:py|sh|ps1|rs|cpp|c|go|mjs|js)$/i.test(entry.name)) {
        violations.push({
          rule: 'STRAY_ROOT_SCRIPT',
          path: entry.name,
          detail: `Stray script "${entry.name}" in workspace root (move under work/framework/ or work/topics/<T>/methods/rXX/).`,
        });
      }
      if (entry.isFile() && REDUNDANT_HANDOFF_DOC_RE.test(entry.name)) {
        violations.push({
          rule: 'REDUNDANT_HANDOFF_DOC',
          path: entry.name,
          detail:
            'Redundant handoff document is forbidden; use work/PORTFOLIO.md, work/topics/<T>/TOPIC.md, and the interactive portal instead.',
        });
      }
    }
  }

  if (workStat && !workStat.isSymbolicLink() && workStat.isDirectory()) {
    for (const entry of fs.readdirSync(path.join(resolvedCwd, 'work'), { withFileTypes: true })) {
      const relWorkChild = `work/${entry.name}`;
      if (isInsideMounted(relWorkChild)) continue;
      if (!entry.isSymbolicLink() && entry.isFile() && REDUNDANT_HANDOFF_DOC_RE.test(entry.name)) {
        violations.push({
          rule: 'REDUNDANT_HANDOFF_DOC',
          path: relWorkChild,
          detail:
            'Redundant handoff document is forbidden; use work/PORTFOLIO.md, work/topics/<T>/TOPIC.md, and the interactive portal instead.',
        });
      }
    }
  }

  const handoffGuardedSubtrees = new Set([
    'work/topics',
    'work/plan',
    'work/deliverables',
    'work/drafts',
    'work/literature',
    'work/reviews',
    'work/repro-reports',
  ]);
  const archiveForbiddenSubtrees = new Set([
    'work/deliverables',
    'work/topics',
    'work/plan',
    'work/reviews',
    'work/repro-reports',
  ]);

  for (const sub of [
    'work/topics',
    'work/framework',
    'work/baselines',
    'work/plan',
    'work/deliverables',
    'work/drafts',
    'work/literature',
    'work/reviews',
    'work/repro-reports',
  ]) {
    walkWorkspaceSubtree(path.join(resolvedCwd, sub), sub, (entry, _full, rel) => {
      if (entry.isSymbolicLink()) {
        pushSymlinkViolation(rel);
      }
      if (JUNK_FILENAME_RE.test(entry.name)) {
        violations.push({
          rule: 'JUNK_FILENAME_DETECTED',
          path: rel,
          detail: `Junk filename "${rel}" matches forbidden sprawl pattern (*_v2, *_final, *_backup, *_copy, tmp_*).`,
        });
      }
      if (isInsideMounted(rel)) return;
      if (!entry.isSymbolicLink() && entry.isFile()) {
        if (handoffGuardedSubtrees.has(sub) && REDUNDANT_HANDOFF_DOC_RE.test(entry.name)) {
          violations.push({
            rule: 'REDUNDANT_HANDOFF_DOC',
            path: rel,
            detail:
              'Redundant handoff document is forbidden; use work/PORTFOLIO.md, work/topics/<T>/TOPIC.md, and the interactive portal instead.',
          });
        }
        if (archiveForbiddenSubtrees.has(sub) && UNREQUESTED_ARCHIVE_EXT_RE.test(entry.name)) {
          violations.push({
            rule: 'UNREQUESTED_ARCHIVE_FILE',
            path: rel,
            detail:
              'Archive bundle inside managed deliverables/topics is forbidden by default to avoid duplicate disk & token waste; deliver clean directories and explore.html instead.',
          });
        }
      }
    });
  }

  // 3. Heavy files (>5MB) and model weight binaries inside `work/topics/`
  walkWorkspaceSubtree(path.join(resolvedCwd, 'work', 'topics'), 'work/topics', (entry, full, rel) => {
    if (entry.isSymbolicLink() || !entry.isFile()) return;
    if (FORBIDDEN_TOPIC_WEIGHT_EXT_RE.test(entry.name)) {
      violations.push({
        rule: 'FORBIDDEN_WEIGHT_IN_TOPICS',
        path: rel,
        detail: `Model weight / binary "${rel}" is forbidden inside work/topics/ (store heavy artifacts under work/experiments/<T>/rXX/artifacts/).`,
      });
    }
    try {
      const st = fs.statSync(full);
      if (st.size > MAX_TOPIC_FILE_BYTES) {
        violations.push({
          rule: 'OVERSIZED_FILE_IN_TOPICS',
          path: rel,
          sizeBytes: st.size,
          detail: `File "${rel}" is ${st.size} bytes (> 5MB limit for work/topics/; move to work/experiments/<T>/rXX/artifacts/).`,
        });
      }
    } catch (err) {
      violations.push({
        rule: 'UNREADABLE_WORKSPACE_FILE',
        path: rel,
        detail: `Failed to stat "${rel}": ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });

  // 4. Anti-test-split snooping (`splits/test`) across `work/topics/**/methods/` and `work/framework/diagnostics/`
  const checkAntiSnoopingFile = (full, rel, isMethodFile) => {
    if (!CODE_OR_CONFIG_EXT_RE.test(rel)) return;
    try {
      const st = fs.statSync(full);
      if (!st.isFile() || st.size > 2 * 1024 * 1024) return;
      const content = fs.readFileSync(full, 'utf8');
      if (/splits[\\/]+test(?:\b|[.\\/"'`])/i.test(content)) {
        violations.push({
          rule: 'TEST_SPLIT_SNOOPING',
          path: rel,
          detail: `Anti-test-snooping violation: "${rel}" directly references protected test split "splits/test".`,
        });
      }
      if (isMethodFile && /(?:from|import|require)\s*[^\r\n]*framework[\\/.]+diagnostics\b/i.test(content)) {
        violations.push({
          rule: 'DIAGNOSTICS_IMPORT_IN_METHOD',
          path: rel,
          detail: `Anti-snooping violation: method file "${rel}" imports dev-only "framework/diagnostics".`,
        });
      }
    } catch (err) {
      violations.push({
        rule: 'UNREADABLE_WORKSPACE_FILE',
        path: rel,
        detail: `Failed to inspect "${rel}": ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const topicsRoot = path.join(resolvedCwd, 'work', 'topics');
  const topicsRootStat = safeLstat(topicsRoot);
  if (topicsRootStat && !topicsRootStat.isSymbolicLink() && topicsRootStat.isDirectory()) {
    for (const tEntry of fs.readdirSync(topicsRoot, { withFileTypes: true })) {
      if (tEntry.isSymbolicLink() || !tEntry.isDirectory()) continue;
      const mDir = path.join(topicsRoot, tEntry.name, 'methods');
      walkWorkspaceSubtree(mDir, `work/topics/${tEntry.name}/methods`, (entry, full, rel) => {
        if (!entry.isSymbolicLink() && entry.isFile()) checkAntiSnoopingFile(full, rel, true);
      });
    }
  }
  const diagDir = path.join(resolvedCwd, 'work', 'framework', 'diagnostics');
  walkWorkspaceSubtree(diagDir, 'work/framework/diagnostics', (entry, full, rel) => {
    if (!entry.isSymbolicLink() && entry.isFile()) checkAntiSnoopingFile(full, rel, false);
  });

  // 5. v1.2 Data-Centric Integrity Checks (`DATA_PROFILE.md`, `canonicalTestCount`, `test_ids_sha256`, `BATCH_STAT_LEAKAGE_DETECTED`)
  walkWorkspaceSubtree(path.join(resolvedCwd, 'work', 'data'), 'work/data', (entry, _full, rel) => {
    if (isInsideMounted(rel)) return;
    if (entry.isSymbolicLink()) {
      pushSymlinkViolation(rel);
    }
  });

  if (parsedProjectObj && parsedProjectObj.mode !== 'fast-track') {
    const dpRel = 'work/data/DATA_PROFILE.md';
    const dpAbs = path.join(resolvedCwd, 'work', 'data', 'DATA_PROFILE.md');
    const dpStat = safeLstat(dpAbs);
    if (!dpStat) {
      violations.push({
        rule: 'MISSING_DATA_PROFILE',
        path: dpRel,
        detail: `Required R0 raw data profile "${dpRel}" is missing (expected non-symlink Markdown <= 80 lines).`,
      });
    } else if (dpStat.isSymbolicLink() || !dpStat.isFile()) {
      pushSymlinkViolation(dpRel);
    } else {
      const dpViolations = inspectSingleHumanMarkdown(dpAbs, dpRel, 80, 8);
      for (const dv of dpViolations) {
        violations.push({ ...dv, path: dpRel });
      }
    }
  }

  let canonicalTestCount = null;
  let canonicalTestIdsSha256 = null;
  const dmAbs = path.join(resolvedCwd, 'work', 'data', 'DATA_MANIFEST.json');
  const dmStat = safeLstat(dmAbs);
  if (dmStat) {
    if (dmStat.isSymbolicLink() || !dmStat.isFile()) {
      pushSymlinkViolation('work/data/DATA_MANIFEST.json');
    } else {
      try {
        const dmObj = JSON.parse(fs.readFileSync(dmAbs, 'utf8'));
        const invCheck = parseDataManifestInvariantsStrict(dmObj);
        if (!invCheck.ok) {
          violations.push({
            rule: 'CORRUPT_DATA_MANIFEST',
            path: 'work/data/DATA_MANIFEST.json',
            detail: invCheck.detail,
          });
        } else {
          canonicalTestCount = invCheck.canonicalTestCount;
          canonicalTestIdsSha256 = invCheck.canonicalTestIdsSha256;
        }
      } catch {
        violations.push({
          rule: 'CORRUPT_DATA_MANIFEST',
          path: 'work/data/DATA_MANIFEST.json',
          detail: 'work/data/DATA_MANIFEST.json contains invalid JSON.',
        });
      }
    }
  }

  walkWorkspaceSubtree(path.join(resolvedCwd, 'work', 'experiments'), 'work/experiments', (entry, full, rel) => {
    if (entry.isSymbolicLink()) {
      pushSymlinkViolation(rel);
      return;
    }
    if (!entry.isFile() || !/^work\/experiments\/[^/]+\/[^/]+\/raw\/.+$/i.test(rel)) return;
    try {
      const st = fs.statSync(full);
      if (st.size > 2 * 1024 * 1024) return;
      const rawText = fs.readFileSync(full, 'utf8');
      let flaggedLeakage = false;
      if (/\bBATCH_STAT_LEAKAGE_DETECTED\b/.test(rawText)) {
        flaggedLeakage = true;
        violations.push({
          rule: 'BATCH_STAT_LEAKAGE_DETECTED',
          path: rel,
          detail: `Batch-level test statistic leakage marker detected in "${rel}".`,
        });
      }
      if (!entry.name.toLowerCase().endsWith('.json')) return;
      let parsedRaw = null;
      try {
        parsedRaw = JSON.parse(rawText);
      } catch {
        if (entry.name === 'metrics.json' && ((canonicalTestCount !== null && canonicalTestCount > 0) || canonicalTestIdsSha256)) {
          violations.push({
            rule: 'CORRUPT_RAW_METRICS',
            path: rel,
            detail: `"${rel}" contains invalid JSON under locked test invariants.`,
          });
        }
        return;
      }
      if (!isPlainObject(parsedRaw)) {
        if (entry.name === 'metrics.json' && ((canonicalTestCount !== null && canonicalTestCount > 0) || canonicalTestIdsSha256)) {
          violations.push({
            rule: 'CORRUPT_RAW_METRICS',
            path: rel,
            detail: `"${rel}" root must be a JSON object.`,
          });
        }
        return;
      }

      if (!flaggedLeakage && hasBatchLeakageMarker(parsedRaw)) {
        violations.push({
          rule: 'BATCH_STAT_LEAKAGE_DETECTED',
          path: rel,
          detail: `Batch-level test statistic leakage flag detected in "${rel}".`,
        });
      }
      if (
        !flaggedLeakage &&
        Array.isArray(parsedRaw.branches) &&
        parsedRaw.branches.some((b) => isPlainObject(b) && (hasBatchLeakageMarker(b) || hasBatchLeakageMarker(b.metrics)))
      ) {
        violations.push({
          rule: 'BATCH_STAT_LEAKAGE_DETECTED',
          path: rel,
          detail: `Batch-level test statistic leakage flag detected inside branch summary "${rel}".`,
        });
      }
      if (hasForbiddenEnvelopeFlag(parsedRaw)) {
        violations.push({
          rule: 'POST_HOC_ENVELOPE_FORBIDDEN',
          path: rel,
          detail: `Post-hoc per-sample oracle envelope flag detected in "${rel}".`,
        });
      }
      if (entry.name === 'branches-summary.json' && Array.isArray(parsedRaw.branches) && !/^work\/experiments\/baselines\//i.test(rel)) {
        for (const bEntry of parsedRaw.branches) {
          if (!isPlainObject(bEntry) || !isPlainObject(bEntry.metrics)) continue;
          if (canonicalTestCount !== null && canonicalTestCount > 0) {
            const bN = extractRawNTest(bEntry.metrics);
            if (bN !== undefined && bN !== null && (typeof bN !== 'number' || !Number.isSafeInteger(bN) || bN !== canonicalTestCount)) {
              violations.push({
                rule: 'TEST_SAMPLE_COUNT_MISMATCH',
                path: rel,
                detail: `"${rel}" branch "${bEntry.branchId || bEntry.branch}" reports mismatched n_test=${JSON.stringify(bN)} !== canonicalTestCount=${canonicalTestCount}.`,
              });
            }
          }
          if (canonicalTestIdsSha256) {
            const bSha = extractRawTestSha(bEntry.metrics);
            if (
              bSha !== undefined &&
              bSha !== null &&
              (typeof bSha !== 'string' || !bSha.trim() || normalizeSha256Token(bSha) !== normalizeSha256Token(canonicalTestIdsSha256))
            ) {
              violations.push({
                rule: 'TEST_IDS_TAMPERED',
                path: rel,
                detail: `"${rel}" branch "${bEntry.branchId || bEntry.branch}" reports mismatched test_ids_sha256.`,
              });
            }
          }
        }
      }

      if (entry.name === 'metrics.json' && !/^work\/experiments\/baselines\//i.test(rel)) {
        if (canonicalTestCount !== null && canonicalTestCount > 0) {
          const obsN = extractRawNTest(parsedRaw);
          if (obsN !== undefined && obsN !== null) {
            if (typeof obsN !== 'number' || !Number.isSafeInteger(obsN) || obsN !== canonicalTestCount) {
              violations.push({
                rule: 'TEST_SAMPLE_COUNT_MISMATCH',
                path: rel,
                detail: `"${rel}" reports invalid or mismatched n_test=${JSON.stringify(obsN)}, expected integer canonicalTestCount=${canonicalTestCount} (dropping test samples or non-integer coercion is forbidden).`,
              });
            }
          } else if (Boolean(strict)) {
            violations.push({
              rule: 'TEST_SAMPLE_COUNT_MISMATCH',
              path: rel,
              detail: `"${rel}" omits required n_test under --strict when canonicalTestCount=${canonicalTestCount}.`,
            });
          }
        }
        if (canonicalTestIdsSha256) {
          const obsSha = extractRawTestSha(parsedRaw);
          if (obsSha !== undefined && obsSha !== null) {
            if (
              typeof obsSha !== 'string' ||
              !obsSha.trim() ||
              normalizeSha256Token(obsSha) !== normalizeSha256Token(canonicalTestIdsSha256)
            ) {
              violations.push({
                rule: 'TEST_IDS_TAMPERED',
                path: rel,
                detail: `"${rel}" test_ids_sha256 (${JSON.stringify(obsSha)}) does not match locked canonicalTestIdsSha256 ("${canonicalTestIdsSha256}").`,
              });
            }
          } else if (Boolean(strict)) {
            violations.push({
              rule: 'TEST_IDS_TAMPERED',
              path: rel,
              detail: `"${rel}" omits required test_ids_sha256 under --strict when canonicalTestIdsSha256 is locked.`,
            });
          }
        }
      }
    } catch {
      /* ignore unreadable transient file */
    }
  });

  // 6. v1.3/v1.4 Sealed-Round Cleanroom & Unfair-Gain Checks (`UNPRUNED_BRANCH_DIR`, `UNPRUNED_HEAVY_ARTIFACT`, `OVERSIZED_OR_BINARY_RAW_FILE`, `UNFAIR_GAIN_REJECTED`)
  const seenViolationKeys = new Set(violations.map((v) => `${v.rule}::${v.path || v.file || ''}`));
  for (const cv of checkRoundCleanroomViolations(resolvedCwd)) {
    const vk = `${cv.rule}::${cv.path || cv.file || ''}`;
    if (!seenViolationKeys.has(vk)) {
      seenViolationKeys.add(vk);
      violations.push(cv);
    }
  }

  return {
    ok: violations.length === 0,
    checkedDir: resolvedCwd,
    violationCount: violations.length,
    violations,
  };
}

function readJsonPlainOrThrow(filePath, code, label) {
  const lst = safeLstat(filePath);
  if (!lst) {
    throw makeError(code, `${label} not found at "${filePath}". Run "project-init" first.`);
  }
  if (lst.isSymbolicLink() || !lst.isFile()) {
    throw makeError(`CORRUPT_${code}`, `${label} ("${filePath}") cannot be a symbolic link or non-file.`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    throw makeError(`CORRUPT_${code}`, `Invalid JSON in ${label} ("${filePath}"): ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!isPlainObject(parsed)) {
    throw makeError(`CORRUPT_${code}`, `${label} ("${filePath}") must be a JSON object.`);
  }
  return parsed;
}

function readOrEnsureProjectAndPortfolio(resolvedCwd, fallbackTopic = 'T1') {
  const projPath = projectFilePath(resolvedCwd);
  const portPath = portfolioFilePath(resolvedCwd);
  if (!safeLstat(projPath) || !safeLstat(portPath)) {
    initProjectWorkspace({ cwd: resolvedCwd, topic: fallbackTopic });
  }
  const project = readProjectManifestStrict(projPath, pluginSlug());
  const portfolio = readJsonPlainOrThrow(portPath, 'PORTFOLIO_MEMORY', 'portfolio.json');
  if (portfolio.topics !== undefined && !Array.isArray(portfolio.topics)) {
    throw makeError('CORRUPT_PORTFOLIO_MEMORY', `portfolio.json ("${portPath}") "topics" must be an array.`);
  }
  if (portfolio.globalDeadEndBlacklist !== undefined && !Array.isArray(portfolio.globalDeadEndBlacklist)) {
    throw makeError('CORRUPT_PORTFOLIO_MEMORY', `portfolio.json ("${portPath}") "globalDeadEndBlacklist" must be an array.`);
  }
  return { project, portfolio, projPath, portPath };
}

function readTopicRoundsJsonl(resolvedCwd, topicId) {
  const p = roundsFilePath(resolvedCwd, topicId);
  if (!fs.existsSync(p)) return [];
  const raw = fs.readFileSync(p, 'utf8').trim();
  if (!raw) return [];
  const out = [];
  for (const [idx, line] of raw.split(/\r?\n/).entries()) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (!isPlainObject(obj)) throw new Error('Round entry must be an object');
      out.push(obj);
    } catch (err) {
      throw makeError(
        'CORRUPT_ROUNDS_JSONL',
        `Corrupt rounds.jsonl at "${p}" line ${idx + 1}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  return out;
}

function readTopicCandidatesJsonlSafe(resolvedCwd, topicId) {
  const p = candidatesFilePath(resolvedCwd, topicId);
  const st = safeLstat(p);
  if (!st || st.isSymbolicLink() || !st.isFile()) return [];
  const raw = fs.readFileSync(p, 'utf8').trim();
  if (!raw) return [];
  const out = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (isPlainObject(obj)) out.push(sanitizePlainObject(obj));
    } catch {
      /* ignore malformed candidate line in read-only advisor helper */
    }
  }
  return out;
}

export function memoryAddTopic({
  cwd = process.cwd(),
  topic,
  title = '',
  sharedHarness = 'default',
  bottleneckTarget = '',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const topicId = validateTopicId(topic);
  const { project, portfolio, portPath } = readOrEnsureProjectAndPortfolio(resolvedCwd, topicId);
  const cleanTitle = String(title || `Topic ${topicId}`).replace(/\r?\n+/g, ' ').trim();
  const cleanHarness = String(sharedHarness || 'default').trim() || 'default';
  const cleanBottleneck = String(bottleneckTarget || '').replace(/\r?\n+/g, ' ').trim();
  const roundsPerTopic = Number(portfolio.roundsPerTopic || project.roundsPerTopic || 10);

  const topics = Array.isArray(portfolio.topics) ? portfolio.topics : [];
  const existingIdx = topics.findIndex((t) => t.topicId === topicId);
  const hasActive = Boolean(portfolio.activeTopic);
  const initialStatus = !hasActive || portfolio.activeTopic === topicId ? 'ACTIVE' : 'QUEUED';

  if (existingIdx >= 0) {
    topics[existingIdx] = {
      ...topics[existingIdx],
      title: cleanTitle || topics[existingIdx].title,
      sharedHarness: cleanHarness,
      bottleneckTarget: cleanBottleneck,
    };
  } else {
    topics.push({
      topicId,
      title: cleanTitle,
      status: initialStatus,
      sharedHarness: cleanHarness,
      bottleneckTarget: cleanBottleneck,
      completedRounds: 0,
      verdict: null,
    });
  }
  if (!portfolio.activeTopic) portfolio.activeTopic = topicId;
  portfolio.topics = topics;
  portfolio.updatedAt = new Date().toISOString();
  atomicWriteJson(portPath, portfolio);

  createInitialTopicMemoryFiles({
    resolvedCwd,
    topicId,
    title: cleanTitle,
    roundsPerTopic,
    mode: project.mode || 'greenfield',
    force: false,
  });

  if (initialStatus === 'QUEUED') {
    const bbFile = blackboardFilePath(resolvedCwd, topicId);
    const bb = readJsonPlainOrThrow(bbFile, 'BLACKBOARD_JSON', 'blackboard.json');
    if (bb.completedRounds === 0 && bb.status === 'ACTIVE' && portfolio.activeTopic !== topicId) {
      bb.status = 'QUEUED';
      atomicWriteJson(bbFile, bb);
    }
  }

  return attachLivePortalMeta(
    {
      ok: true,
      topicId,
      status: existingIdx >= 0 ? topics[existingIdx].status : initialStatus,
      sharedHarness: cleanHarness,
      bottleneckTarget: cleanBottleneck,
      portfolio,
    },
    resolvedCwd,
    topicId
  );
}

export function memoryLockBaselines({
  cwd = process.cwd(),
  topic,
  baselines,
  skipped = [],
  oracleHeadroom,
  primaryMetricKey = '',
  higherIsBetter,
  canonicalTestCount,
  canonicalTestIdsSha256,
  substituted = false,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const slug = pluginSlug();
  assertUserGovernanceClear(resolvedCwd, slug);
  const boolSubstituted =
    substituted !== undefined && substituted !== null && substituted !== ''
      ? parseStrictBoolean(substituted, 'substituted', false)
      : false;
  const { project, portfolio, projPath } = readOrEnsureProjectAndPortfolio(resolvedCwd, topic || 'T1');
  const topicId = validateTopicId(topic || portfolio.activeTopic || project.activeTopic || 'T1');

  let validatedTestCount = undefined;
  if (canonicalTestCount !== undefined && canonicalTestCount !== null && canonicalTestCount !== '') {
    const numCnt = requireNonNegativeFinite(canonicalTestCount, 'canonicalTestCount');
    if (!Number.isInteger(numCnt)) {
      throw makeError(
        'INVALID_CANONICAL_TEST_COUNT',
        `--canonical-test-count must be a non-negative integer (got "${canonicalTestCount}").`
      );
    }
    validatedTestCount = numCnt;
  }

  let validatedTestIdsSha = undefined;
  if (canonicalTestIdsSha256 !== undefined && canonicalTestIdsSha256 !== null && canonicalTestIdsSha256 !== '') {
    const cleanSha = String(canonicalTestIdsSha256).trim();
    if (!/^(?:sha256:)?[a-f0-9]{8,64}$/i.test(cleanSha)) {
      throw makeError(
        'INVALID_TEST_IDS_SHA256',
        `--canonical-test-ids-sha256 must be an 8..64 char hex digest (optionally prefixed with "sha256:"), got "${canonicalTestIdsSha256}".`
      );
    }
    validatedTestIdsSha = cleanSha;
  }

  if (!safeLstat(blackboardFilePath(resolvedCwd, topicId))) {
    memoryAddTopic({ cwd: resolvedCwd, topic: topicId, title: `Topic ${topicId}` });
  }

  const baseFile = baselinesFilePath(resolvedCwd, topicId);
  const existingBase = safeLstat(baseFile)
    ? readJsonPlainOrThrow(baseFile, 'BASELINES_JSON', 'baselines.json')
    : null;
  if (existingBase) {
    if (existingBase.baselines !== undefined && !Array.isArray(existingBase.baselines)) {
      throw makeError('CORRUPT_BASELINES_JSON', `baselines.json ("${baseFile}") "baselines" must be an array.`);
    }
    if (existingBase.skippedBaselines !== undefined && !Array.isArray(existingBase.skippedBaselines)) {
      throw makeError('CORRUPT_BASELINES_JSON', `baselines.json ("${baseFile}") "skippedBaselines" must be an array.`);
    }
  }

  const bbPath = blackboardFilePath(resolvedCwd, topicId);
  const bb = readJsonPlainOrThrow(bbPath, 'BLACKBOARD_JSON', 'blackboard.json');
  if (CONCLUDED_TOPIC_STATUSES.has(String(bb.status || '').toUpperCase())) {
    throw makeError(
      'TOPIC_ALREADY_CONCLUDED',
      `Topic "${topicId}" is already concluded with status "${bb.status}" and sealed read-only.`
    );
  }

  const rawPrimaryKey = String(primaryMetricKey || '').trim();
  if (rawPrimaryKey && FORBIDDEN_OBJECT_KEYS.has(rawPrimaryKey)) {
    throw makeError('INVALID_METRIC_KEY', `Forbidden reserved key "${rawPrimaryKey}" for --primary-metric.`);
  }

  const parsedBaselines = typeof baselines === 'string' ? parseJsonParam(baselines, null) : baselines;
  if (!Array.isArray(parsedBaselines)) {
    throw makeError('INVALID_BASELINES_PARAM', '--baselines must be a JSON array of open-source baseline records.');
  }
  const parsedSkippedRaw = typeof skipped === 'string' ? parseJsonParam(skipped, []) : Array.isArray(skipped) ? skipped : [];
  const parsedSkipped = parsedSkippedRaw.map((s) => (isPlainObject(s) ? sanitizePlainObject(s) : s));

  const effectiveHeadroom =
    oracleHeadroom !== undefined && oracleHeadroom !== null && oracleHeadroom !== ''
      ? requireFiniteNumber(oracleHeadroom, 'oracleHeadroom')
      : typeof existingBase?.oracleHeadroom === 'number' && Number.isFinite(existingBase.oracleHeadroom)
        ? existingBase.oracleHeadroom
        : null;

  const boolHigher =
    higherIsBetter !== undefined && higherIsBetter !== null && higherIsBetter !== ''
      ? parseStrictBoolean(higherIsBetter, 'higherIsBetter', true)
      : typeof existingBase?.higherIsBetter === 'boolean'
        ? existingBase.higherIsBetter
        : true;

  const mergedBySlug = new Map();
  const slugSet = new Set(
    (Array.isArray(project.lockedBaselines) ? project.lockedBaselines : []).filter((s) => isValidBaselineSlug(s))
  );
  if (Array.isArray(existingBase?.baselines)) {
    for (const prev of existingBase.baselines) {
      if (!isPlainObject(prev) || !isValidBaselineSlug(prev.slug)) {
        throw makeError('CORRUPT_BASELINES_JSON', `baselines.json ("${baseFile}") contains an invalid baseline record.`);
      }
      slugSet.add(prev.slug);
      mergedBySlug.set(prev.slug, {
        ...prev,
        metrics: sanitizePlainObject(prev.metrics),
      });
    }
  }

  let inferredMetricKey =
    rawPrimaryKey ||
    (mergedBySlug.size > 0 && typeof existingBase?.primaryMetricKey === 'string' && !FORBIDDEN_OBJECT_KEYS.has(existingBase.primaryMetricKey)
      ? existingBase.primaryMetricKey
      : '');

  for (const item of parsedBaselines) {
    if (!isPlainObject(item)) {
      throw makeError('INVALID_BASELINES_PARAM', 'Each baseline entry must be a JSON object.');
    }
    const rawSlug = String(item.slug ?? item.id ?? item.name ?? '').trim();
    if (
      !rawSlug ||
      /[\\/\0]/.test(rawSlug) ||
      rawSlug === '.' ||
      rawSlug === '..' ||
      rawSlug.includes('..') ||
      FORBIDDEN_OBJECT_KEYS.has(rawSlug)
    ) {
      throw makeError('INVALID_BASELINE_SLUG', `Baseline entry has an invalid or unsafe slug "${rawSlug}".`);
    }
    const bSlug = rawSlug.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!isValidBaselineSlug(bSlug)) {
      throw makeError('INVALID_BASELINE_SLUG', `Baseline entry has an invalid slug "${rawSlug}".`);
    }
    const repoUrl = String(item.repoUrl || item.repo || item.url || '').trim();
    const commit = String(item.commit || item.commitSha || '').trim();
    if (!isValidOpenSourceProvenance(repoUrl, commit)) {
      throw makeError(
        'CLOSED_OR_INVALID_BASELINE',
        `Baseline "${bSlug}" violates open-source SOTA rule: valid open-source "repoUrl" and non-placeholder "commit" are mandatory.`
      );
    }

    const rawMetricsObj = sanitizePlainObject(item.metrics);
    if (!inferredMetricKey) {
      for (const k of Object.keys(rawMetricsObj)) {
        if (!FORBIDDEN_OBJECT_KEYS.has(k) && typeof rawMetricsObj[k] === 'number' && Number.isFinite(rawMetricsObj[k])) {
          inferredMetricKey = k;
          break;
        }
      }
    }
    const pVal =
      item.primaryMetric !== undefined && item.primaryMetric !== null
        ? requireFiniteNumber(item.primaryMetric, `baseline.${bSlug}.primaryMetric`)
        : item.primary !== undefined && item.primary !== null
          ? requireFiniteNumber(item.primary, `baseline.${bSlug}.primary`)
          : item.score !== undefined && item.score !== null
            ? requireFiniteNumber(item.score, `baseline.${bSlug}.score`)
            : extractPrimaryMetricValue(rawMetricsObj, inferredMetricKey);
    const metricsObj =
      Object.keys(rawMetricsObj).length > 0
        ? rawMetricsObj
        : pVal !== null
          ? { [inferredMetricKey || 'primary']: pVal }
          : {};

    slugSet.add(bSlug);
    mergedBySlug.set(bSlug, {
      slug: bSlug,
      name: String(item.name || rawSlug),
      role: String(item.role || 'open-sota'),
      repoUrl,
      commit,
      primaryMetric: pVal,
      metrics: metricsObj,
    });
  }

  const normalizedBaselines = [...mergedBySlug.values()];
  if (normalizedBaselines.length === 0 && (effectiveHeadroom === null || effectiveHeadroom > 0)) {
    throw makeError('EMPTY_BASELINES_LIST', 'At least one open-source baseline is required when locking baselines.');
  }

  let decisionInfo = null;
  if (boolSubstituted) {
    if (findUnconsumedDecisionToken(project, { kind: 'BASELINE_SUBSTITUTION', topicId })) {
      const consumedTok = consumeApprovedDecisionToken({
        cwd: resolvedCwd,
        kind: 'BASELINE_SUBSTITUTION',
        topicId,
        slug,
      });
      if (consumedTok) {
        project.approvedDecisionTokens = readProjectManifestStrict(projPath, slug).approvedDecisionTokens || [];
      }
    } else {
      decisionInfo = requestOrRecordDecision({
        cwd: resolvedCwd,
        kind: 'BASELINE_SUBSTITUTION',
        topicId,
        roundId: 'R0',
        title: `替换故障开源基线并锁定裁判底座 (${topicId})`,
        originalPlan: '使用开题原定的首选开源仓库完成地基轮基线校准',
        empiricalFinding:
          parsedSkipped.length > 0
            ? '原定开源基线存在环境或代码缺失故障，拟顺延采用跑通冒烟的同档官方开源替补基线'
            : '拟替换原定对比基线并锁定当前实测跑通的开源基线仓库',
        throwOnLock: true,
      });
    }
  }

  for (const b of normalizedBaselines) {
    // Ensure `work/baselines/<bSlug>/UPSTREAM_LOCK.json` exists inside confined baseline directory
    const bDir = path.join(resolvedCwd, 'work', 'baselines', b.slug);
    fs.mkdirSync(bDir, { recursive: true });
    const lockFile = path.join(bDir, 'UPSTREAM_LOCK.json');
    if (!safeLstat(lockFile)) {
      atomicWriteJson(lockFile, {
        slug: b.slug,
        role: String(b.role || 'open-sota'),
        repoUrl: b.repoUrl,
        commit: b.commit,
        lockedAt: new Date().toISOString(),
      });
    }
  }

  // Also include any pre-existing valid subdirectories in `work/baselines/` that have valid UPSTREAM_LOCK.json
  const bRoot = path.join(resolvedCwd, 'work', 'baselines');
  const bRootStat = safeLstat(bRoot);
  if (bRootStat && !bRootStat.isSymbolicLink() && bRootStat.isDirectory()) {
    for (const d of fs.readdirSync(bRoot, { withFileTypes: true })) {
      if (!d.isSymbolicLink() && d.isDirectory() && isValidBaselineSlug(d.name)) {
        const lockSt = safeLstat(path.join(bRoot, d.name, 'UPSTREAM_LOCK.json'));
        if (lockSt && !lockSt.isSymbolicLink() && lockSt.isFile()) {
          slugSet.add(d.name);
        }
      }
    }
  }

  const mergedSkipped = Array.isArray(existingBase?.skippedBaselines)
    ? existingBase.skippedBaselines.map((s) => (isPlainObject(s) ? sanitizePlainObject(s) : s))
    : [];
  const seenSkippedKeys = new Set(mergedSkipped.map((s) => JSON.stringify(s)));
  for (const sk of parsedSkipped) {
    const key = JSON.stringify(sk);
    if (!seenSkippedKeys.has(key)) {
      seenSkippedKeys.add(key);
      mergedSkipped.push(sk);
    }
  }

  let bestOpenSota = null;
  for (const b of normalizedBaselines) {
    if (typeof b.primaryMetric !== 'number' || !Number.isFinite(b.primaryMetric)) continue;
    if (
      bestOpenSota === null ||
      (boolHigher ? b.primaryMetric > bestOpenSota.primaryMetric : b.primaryMetric < bestOpenSota.primaryMetric)
    ) {
      bestOpenSota = { slug: b.slug, name: b.name, primaryMetric: b.primaryMetric, metrics: b.metrics };
    }
  }

  const now = new Date().toISOString();
  const baseRecord = {
    schemaVersion: '1.1',
    topicId,
    locked: true,
    oracleHeadroom: effectiveHeadroom,
    primaryMetricKey: inferredMetricKey || 'primary',
    higherIsBetter: boolHigher,
    bestOpenSota,
    baselines: normalizedBaselines,
    skippedBaselines: mergedSkipped,
    updatedAt: now,
  };
  atomicWriteJson(baseFile, baseRecord);

  bb.baselineLocked = true;
  bb.oracleHeadroom = effectiveHeadroom;
  bb.bestOpenSota = bestOpenSota;
  bb.higherIsBetter = boolHigher;
  bb.primaryMetricKey = inferredMetricKey || 'primary';
  if (!(Number(bb.completedRounds) > 0)) {
    bb.recommendedNextFocus =
      effectiveHeadroom !== null && effectiveHeadroom <= 0
        ? 'ORACLE_NO_HEADROOM detected in R0: conclude topic early with --early-reason ORACLE_NO_HEADROOM.'
        : 'Start R01 minimal core mechanism targeting top dev-split bottleneck.';
  }
  const explorationAdvisor = computeExplorationBalanceAdvisor({
    topicId,
    blackboard: bb,
    rounds: readTopicRoundsJsonl(resolvedCwd, topicId),
    candidates: readTopicCandidatesJsonlSafe(resolvedCwd, topicId),
    portfolio,
  });
  bb.explorationAdvisor = explorationAdvisor;
  bb.updatedAt = now;
  atomicWriteJson(bbPath, bb);

  // Persist `DATA_MANIFEST.json -> invariants` (`canonicalTestCount`, `canonicalTestIdsSha256`) before locking `work/data/**`
  const dataManifestPath = path.join(resolvedCwd, 'work', 'data', 'DATA_MANIFEST.json');
  let manifestInvariants = {
    canonicalTestCount: validatedTestCount !== undefined ? validatedTestCount : null,
    canonicalTestIdsSha256: validatedTestIdsSha !== undefined ? validatedTestIdsSha : null,
  };
  if (safeLstat(dataManifestPath) || validatedTestCount !== undefined || validatedTestIdsSha !== undefined) {
    const existingManifest = safeLstat(dataManifestPath)
      ? readJsonPlainOrThrow(dataManifestPath, 'DATA_MANIFEST', 'DATA_MANIFEST.json')
      : {
          schemaVersion: '1.2',
          mode: project.mode || 'greenfield',
          mountedReadOnlySources: project.mountedReadOnlyPaths || [],
          splits: {
            train: 'work/data/splits/train',
            dev: 'work/data/splits/dev',
            test: 'work/data/splits/test',
            smoke: 'work/data/smoke',
          },
          antiTestSnooping: true,
          createdAt: now,
        };
    const prevInv = isPlainObject(existingManifest.invariants) ? sanitizePlainObject(existingManifest.invariants) : {};
    manifestInvariants = {
      allowTestRowDrop: false,
      allowTestLabelMutation: false,
      transductiveGraphDeclared: false,
      ...prevInv,
      canonicalTestCount:
        validatedTestCount !== undefined ? validatedTestCount : (prevInv.canonicalTestCount ?? null),
      canonicalTestIdsSha256:
        validatedTestIdsSha !== undefined ? validatedTestIdsSha : (prevInv.canonicalTestIdsSha256 ?? null),
    };
    existingManifest.schemaVersion = '1.2';
    existingManifest.invariants = manifestInvariants;
    existingManifest.updatedAt = now;
    atomicWriteJson(dataManifestPath, existingManifest);
  }

  project.baselineLocked = true;
  project.lockedBaselines = [...slugSet];
  project.updatedAt = now;
  atomicWriteJson(projPath, project);
  writeDecisionGovernanceSeal(resolvedCwd, project, slug);

  return attachLivePortalMeta(
    {
      ok: true,
      topicId,
      baselineLocked: true,
      lockedBaselines: project.lockedBaselines,
      bestOpenSota,
      baselines: normalizedBaselines,
      skippedBaselines: mergedSkipped,
      invariants: manifestInvariants,
      explorationAdvisor,
      ...(decisionInfo ? { decisionId: decisionInfo.decisionId, decisionStatus: decisionInfo.status } : {}),
    },
    resolvedCwd,
    topicId
  );
}

function normalizeParentRef(rawParent, currentRound) {
  const s = String(rawParent ?? 'R0').trim();
  if (!s || /^r?0$/i.test(s) || /^baseline$/i.test(s)) return 'R0';
  const m = /^r?(\d{1,2})$/i.exec(s);
  if (!m) {
    throw makeError('INVALID_PARENT_ROUND', `Invalid --parent "${rawParent}" (expected "R0" or "r01".."r10").`);
  }
  const pNum = Number(m[1]);
  if (pNum < 1 || pNum >= currentRound) {
    throw makeError(
      'INVALID_PARENT_ROUND',
      `Parent round "r${String(pNum).padStart(2, '0')}" must precede current round ${currentRound}.`
    );
  }
  return `r${String(pNum).padStart(2, '0')}`;
}

function normalizeDataParentRef(rawDataParent, currentRound) {
  const s = String(rawDataParent ?? '').trim();
  if (!s || /^r?0$/i.test(s) || /^baseline$/i.test(s) || /^v0(?:-base)?$/i.test(s)) return 'R0';
  const m = /^r?(\d{1,2})$/i.exec(s);
  if (!m) {
    throw makeError('INVALID_DATA_PARENT_ROUND', `Invalid --data-parent "${rawDataParent}" (expected "R0" or "r01".."r10").`);
  }
  const pNum = Number(m[1]);
  if (pNum < 1 || pNum > currentRound) {
    throw makeError(
      'INVALID_DATA_PARENT_ROUND',
      `Data parent round "r${String(pNum).padStart(2, '0')}" must be between r01 and current round r${String(currentRound).padStart(2, '0')}.`
    );
  }
  return `r${String(pNum).padStart(2, '0')}`;
}

export function memoryRecordRound({
  cwd = process.cwd(),
  topic,
  round,
  parent = 'R0',
  dataParent,
  dataPipeline = '',
  site,
  modality = 'code-plugin',
  kind = 'explore',
  roundMode,
  mode,
  contributionType,
  winner,
  selectedBranch,
  complementary,
  operator,
  layer,
  donors,
  cost,
  experienceItems,
  experienceUpdates,
  perSampleEnvelope,
  checklistItems,
  prune,
  beatSota,
  metrics = {},
  summary = '',
  deadEnd = '',
  strict = false,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  assertUserGovernanceClear(resolvedCwd, pluginSlug());
  const { project, portfolio, projPath, portPath } = readOrEnsureProjectAndPortfolio(resolvedCwd, topic || 'T1');
  const topicId = validateTopicId(topic || portfolio.activeTopic || project.activeTopic || 'T1');

  const bbPath = blackboardFilePath(resolvedCwd, topicId);
  if (!safeLstat(bbPath)) {
    throw makeError('UNKNOWN_TOPIC', `Topic "${topicId}" is not initialized in memory. Run "memory add-topic" or "project-init".`);
  }
  const bb = readJsonPlainOrThrow(bbPath, 'BLACKBOARD_JSON', 'blackboard.json');
  if (CONCLUDED_TOPIC_STATUSES.has(String(bb.status || '').toUpperCase())) {
    throw makeError(
      'TOPIC_ALREADY_CONCLUDED',
      `Topic "${topicId}" is already concluded with status "${bb.status}" and sealed read-only.`
    );
  }
  const roundsPerTopic = Number(bb.roundsPerTopic || portfolio.roundsPerTopic || project.roundsPerTopic || 10);

  const rawRound = requireNonNegativeFinite(round, 'round');
  const numRound = Math.floor(rawRound);
  if (numRound < 1 || numRound > roundsPerTopic || numRound !== rawRound) {
    throw makeError(
      'INVALID_ROUND_NUMBER',
      `--round must be an integer between 1 and ${roundsPerTopic} (got "${round}").`
    );
  }
  const roundId = `r${String(numRound).padStart(2, '0')}`;

  if (
    perSampleEnvelope !== undefined &&
    perSampleEnvelope !== null &&
    perSampleEnvelope !== '' &&
    parseStrictBoolean(perSampleEnvelope, 'per-sample-envelope') === true
  ) {
    throw makeError(
      'POST_HOC_ENVELOPE_FORBIDDEN',
      'Post-hoc per-sample oracle envelope across branches cannot be recorded as a single method score.'
    );
  }

  const rawWinnerArg = winner ?? selectedBranch ?? '';
  let normWinner = '';
  if (rawWinnerArg !== undefined && rawWinnerArg !== null && String(rawWinnerArg).trim() !== '') {
    const wTrim = String(rawWinnerArg).trim().toLowerCase();
    normWinner = wTrim === 'none' ? 'none' : validateBranchId(wTrim);
  } else {
    const topManPath = path.join(resolvedCwd, 'work', 'topics', topicId, 'methods', roundId, 'manifest.json');
    const topManSt = safeLstat(topManPath);
    if (topManSt && !topManSt.isSymbolicLink() && topManSt.isFile()) {
      try {
        const tm = JSON.parse(fs.readFileSync(topManPath, 'utf8'));
        if (isPlainObject(tm) && typeof tm.selectedBranch === 'string' && /^b[1-9]\d*$/i.test(tm.selectedBranch.trim())) {
          normWinner = tm.selectedBranch.trim().toLowerCase();
        }
      } catch {
        /* ignore malformed optional manifest */
      }
    }
  }
  const compIds = parseCsvList(complementary).map((b) => validateBranchId(b));

  let harvested = harvestRoundBranchesSnapshot({
    resolvedCwd,
    topicId,
    roundNum: numRound,
    roundId,
    winner: normWinner || 'none',
    complementary: compIds,
  });

  if (compIds.length === 0 && harvested.priorComplementary.length > 0) {
    for (const pc of harvested.priorComplementary) {
      if (!compIds.includes(pc)) compIds.push(pc);
    }
  }
  if (!normWinner && harvested.priorWinner) {
    normWinner = String(deadEnd || '').trim() !== '' ? 'none' : harvested.priorWinner;
  }
  if (!normWinner) {
    if (String(deadEnd || '').trim() !== '') {
      normWinner = 'none';
    } else if (harvested.sortedBranches.length === 1 && !compIds.includes(harvested.sortedBranches[0])) {
      normWinner = harvested.sortedBranches[0];
    } else if (harvested.sortedBranches.length >= 2) {
      throw makeError(
        'MISSING_WINNER_BRANCH',
        `Multiple branches (${harvested.sortedBranches.join(', ')}) exist in "${topicId}/${roundId}"; pass --winner <b1..bk|none> explicitly before recording round.`
      );
    }
  }

  const needsReharvest =
    (normWinner && normWinner !== 'none' && harvested.branchRecords.every((b) => b.disposition !== 'WINNER')) ||
    compIds.some((c) => harvested.branchRecords.find((b) => b.branchId === c)?.disposition !== 'COMPLEMENTARY_DONOR');
  if (needsReharvest) {
    harvested = harvestRoundBranchesSnapshot({
      resolvedCwd,
      topicId,
      roundNum: numRound,
      roundId,
      winner: normWinner || 'none',
      complementary: compIds,
    });
  }

  const winRecord =
    normWinner && normWinner !== 'none'
      ? harvested.branchRecords.find((b) => b.branchId === normWinner) || null
      : null;

  const normParent = normalizeParentRef(parent || winRecord?.parent || 'R0', numRound);

  const normSite = String(site ?? winRecord?.site ?? '').trim();
  if (!normSite || FORBIDDEN_OBJECT_KEYS.has(normSite)) {
    throw makeError('MISSING_INTERVENTION_SITE', 'A non-empty --site "<intervention-site>" is required for record-round.');
  }

  const normModality = String(modality || winRecord?.modality || 'code-plugin').trim().toLowerCase();
  if (!VALID_METHOD_MODALITIES.has(normModality)) {
    throw makeError(
      'INVALID_MODALITY',
      `--modality must be one of [${[...VALID_METHOD_MODALITIES].join(', ')}] (got "${modality}").`
    );
  }

  const normKind = String(kind || 'explore').trim().toLowerCase();
  if (!VALID_ROUND_KINDS.has(normKind)) {
    throw makeError(
      'INVALID_ROUND_KIND',
      `--kind must be explore, lean-down, ablation, stress, scaling, or multiseed (got "${kind}").`
    );
  }

  const normRoundMode = normalizeRoundMode(
    roundMode ?? mode,
    normKind === 'explore' ? 'search' : 'evidence'
  );
  const normContribType = normalizeContributionType(contributionType, bb.contributionType || null);
  const normOperator = String(operator || winRecord?.operator || 'local_mutation').trim().toLowerCase();
  if (!VALID_EVOLUTION_OPERATORS.has(normOperator)) {
    throw makeError(
      'INVALID_EVOLUTION_OPERATOR',
      `--operator must be local_mutation, compatible_crossover, simplify_replace, or novel_exploration (got "${operator}").`
    );
  }
  const normLayer = String(layer || winRecord?.layer || 'L3').trim().toUpperCase();
  const donorList = donors !== undefined && donors !== null && donors !== ''
    ? parseCsvList(donors)
    : Array.isArray(winRecord?.donors)
      ? winRecord.donors
      : [];
  const parsedCost = parseRationalBigInt(cost, '1/1');

  const boolBeatSota = parseStrictBoolean(beatSota, 'beat-sota');
  const rawParsedMetrics = typeof metrics === 'string' ? parseJsonParam(metrics, {}) : metrics;
  if (!isPlainObject(rawParsedMetrics)) {
    throw makeError('INVALID_METRICS_JSON', '--metrics must be a JSON object.');
  }
  let parsedMetrics = sanitizePlainObject(rawParsedMetrics);
  if (Object.keys(parsedMetrics).length === 0 && isPlainObject(winRecord?.metrics)) {
    parsedMetrics = sanitizePlainObject(winRecord.metrics);
  }

  if (hasForbiddenEnvelopeFlag(parsedMetrics)) {
    throw makeError(
      'POST_HOC_ENVELOPE_FORBIDDEN',
      'Post-hoc per-sample oracle envelope across branches cannot be recorded as a single method score.'
    );
  }

  const existingRounds = readTopicRoundsJsonl(resolvedCwd, topicId);
  if (existingRounds.some((r) => Number(r.round) === numRound)) {
    throw makeError('DUPLICATE_ROUND_RECORD', `Round ${roundId} is already recorded for topic "${topicId}".`);
  }

  // Validate branch-level `raw/b*/metrics.json` before pruning so no branch can smuggle envelope/leakage/row-drop
  const branchDiskMetrics = harvested.branchRecords.map((b) => b.metrics).filter(isPlainObject);
  for (const bm of branchDiskMetrics) {
    if (hasForbiddenEnvelopeFlag(bm)) {
      throw makeError('POST_HOC_ENVELOPE_FORBIDDEN', 'Branch metrics contain forbidden post-hoc per-sample envelope.');
    }
    if (hasBatchLeakageMarker(bm)) {
      throw makeError('BATCH_STAT_LEAKAGE_DETECTED', `Branch metrics in ${topicId}/${roundId} failed batch leakage canary.`);
    }
  }

  // Inspect optional on-disk `raw/metrics.json` & enforce `DATA_MANIFEST.json -> invariants` anti-row-drop guards
  const rawMetricsAbs = path.join(resolvedCwd, 'work', 'experiments', topicId, roundId, 'raw', 'metrics.json');
  let diskMetrics = null;
  let diskMetricsParseFailed = false;
  const rawMetricsStat = safeLstat(rawMetricsAbs);
  if (rawMetricsStat) {
    if (rawMetricsStat.isSymbolicLink() || !rawMetricsStat.isFile()) {
      throw makeError(
        'CORRUPT_RAW_METRICS',
        `On-disk raw metrics "${rawMetricsAbs}" cannot be a symbolic link or non-file.`
      );
    }
    try {
      const dm = JSON.parse(fs.readFileSync(rawMetricsAbs, 'utf8'));
      if (isPlainObject(dm)) diskMetrics = sanitizePlainObject(dm);
      else diskMetricsParseFailed = true;
    } catch {
      diskMetricsParseFailed = true;
    }
    if (diskMetricsParseFailed) {
      throw makeError(
        'CORRUPT_RAW_METRICS',
        `On-disk raw metrics "${rawMetricsAbs}" contains invalid JSON or non-object root.`
      );
    }
  }

  if (hasForbiddenEnvelopeFlag(diskMetrics)) {
    throw makeError(
      'POST_HOC_ENVELOPE_FORBIDDEN',
      `On-disk raw metrics in ${topicId}/${roundId} contain forbidden post-hoc per-sample oracle envelope (CLI --metrics cannot mask on-disk raw metrics).`
    );
  }

  if (hasBatchLeakageMarker(parsedMetrics) || hasBatchLeakageMarker(diskMetrics)) {
    throw makeError(
      'BATCH_STAT_LEAKAGE_DETECTED',
      `Round ${topicId}/${roundId} failed the 10ms single-sample transform_eval canary (test-batch statistic leakage detected).`
    );
  }

  // v1.4 Objective Skepticism on Positive Claims: reject unfair SOTA gain (`fairnessAuditFailed` / `uncontrolledComputeInflation`)
  // and reject claiming `--beat-sota true` when `--winner none` is passed.
  const unfairGainDetected =
    hasUnfairGainFlag(parsedMetrics) ||
    hasUnfairGainFlag(diskMetrics) ||
    Boolean(harvested.priorTopUnfairGain) ||
    Boolean(winRecord?.unfairGain) ||
    hasUnfairGainFlag(winRecord) ||
    hasUnfairGainFlag(winRecord?.metrics) ||
    (normWinner === 'none' && branchDiskMetrics.some((bm) => hasUnfairGainFlag(bm)));
  if (boolBeatSota && (unfairGainDetected || normWinner === 'none')) {
    throw makeError(
      'UNFAIR_GAIN_REJECTED',
      normWinner === 'none' && !unfairGainDetected
        ? `Round ${topicId}/${roundId} cannot claim --beat-sota true when --winner is "none".`
        : `Round ${topicId}/${roundId} claims --beat-sota true, but metrics report fairnessAuditFailed or uncontrolledComputeInflation; unfair SOTA gains cannot be crowned champion.`
    );
  }

  const dmPath = path.join(resolvedCwd, 'work', 'data', 'DATA_MANIFEST.json');
  const dmStat = safeLstat(dmPath);
  if (dmStat) {
    const dmObj = readJsonPlainOrThrow(dmPath, 'DATA_MANIFEST', 'DATA_MANIFEST.json');
    const invCheck = parseDataManifestInvariantsStrict(dmObj);
    if (!invCheck.ok) {
      throw makeError('CORRUPT_DATA_MANIFEST', invCheck.detail);
    }
    const { canonicalTestCount, canonicalTestIdsSha256 } = invCheck;

    if ((canonicalTestCount !== null && canonicalTestCount > 0) || canonicalTestIdsSha256) {
      if (diskMetricsParseFailed) {
        throw makeError(
          'CORRUPT_RAW_METRICS',
          `On-disk raw metrics "${rawMetricsAbs}" contains invalid JSON under locked DATA_MANIFEST invariants.`
        );
      }
    }

    if (canonicalTestCount !== null && canonicalTestCount > 0) {
      for (const bRec of harvested.branchRecords) {
        if (typeof bRec.primaryMetric === 'number' && !isPlainObject(bRec.metrics)) {
          throw makeError(
            'TEST_SAMPLE_COUNT_MISMATCH',
            `Branch "${bRec.branchId}" in ${topicId}/${roundId} reports primaryMetric without verifiable metrics/n_test under locked DATA_MANIFEST.`
          );
        }
      }
      for (const checkObj of [diskMetrics, ...branchDiskMetrics]) {
        if (checkObj !== null) {
          const diskN = extractRawNTest(checkObj);
          if (typeof diskN !== 'number' || !Number.isSafeInteger(diskN) || diskN !== canonicalTestCount) {
            throw makeError(
              'TEST_SAMPLE_COUNT_MISMATCH',
              `On-disk raw metrics test sample count mismatch in ${topicId}/${roundId}: n_test=${JSON.stringify(diskN)} !== canonicalTestCount=${canonicalTestCount} (CLI --metrics cannot mask on-disk raw metrics).`
            );
          }
        }
      }
      const cliN = extractRawNTest(parsedMetrics);
      if (typeof cliN !== 'number' || !Number.isSafeInteger(cliN) || cliN !== canonicalTestCount) {
        throw makeError(
          'TEST_SAMPLE_COUNT_MISMATCH',
          `Test sample count mismatch or missing integer n_test in ${topicId}/${roundId}: n_test=${JSON.stringify(cliN)} !== canonicalTestCount=${canonicalTestCount} (dropping difficult test samples, omitting n_test, or non-integer coercion is strictly forbidden).`
        );
      }
    }

    if (canonicalTestIdsSha256) {
      for (const checkObj of [diskMetrics, ...branchDiskMetrics]) {
        if (checkObj !== null) {
          const diskSha = extractRawTestSha(checkObj);
          if (
            typeof diskSha !== 'string' ||
            !diskSha.trim() ||
            normalizeSha256Token(diskSha) !== normalizeSha256Token(canonicalTestIdsSha256)
          ) {
            throw makeError(
              'TEST_IDS_TAMPERED',
              `On-disk raw metrics test sample IDs SHA-256 mismatch or missing in ${topicId}/${roundId}: got ${JSON.stringify(diskSha)}, expected "${canonicalTestIdsSha256}".`
            );
          }
        }
      }
      const cliSha = extractRawTestSha(parsedMetrics);
      if (
        typeof cliSha !== 'string' ||
        !cliSha.trim() ||
        normalizeSha256Token(cliSha) !== normalizeSha256Token(canonicalTestIdsSha256)
      ) {
        throw makeError(
          'TEST_IDS_TAMPERED',
          `Test sample IDs SHA-256 mismatch or missing in ${topicId}/${roundId}: got ${JSON.stringify(cliSha)}, expected "${canonicalTestIdsSha256}".`
        );
      }
    }
  }

  // Parse optional experience items BEFORE mutating disk so invalid items fail atomically
  const rawExpItems = experienceItems ?? experienceUpdates;
  const parsedExpItems =
    rawExpItems !== undefined && rawExpItems !== null && rawExpItems !== ''
      ? typeof rawExpItems === 'string'
        ? parseJsonParam(rawExpItems, [])
        : rawExpItems
      : null;
  if (parsedExpItems !== null && !Array.isArray(parsedExpItems)) {
    throw makeError('INVALID_EXPERIENCE_ITEMS', '--experience-items must be a JSON array of experience objects.');
  }
  if (parsedExpItems !== null) {
    const willPromoteRaw =
      normWinner &&
      normWinner !== 'none' &&
      fs.existsSync(path.join(resolvedCwd, 'work', 'experiments', topicId, roundId, 'raw', normWinner, 'metrics.json'))
        ? `work/experiments/${topicId}/${roundId}/raw/metrics.json`
        : '';
    validateExperienceItemsPreWrite(resolvedCwd, parsedExpItems, willPromoteRaw);
  }

  // Auto-prune eliminated branch folders (`methods/rXX/b*`, `raw/b*`) & heavy `artifacts/**` BEFORE `Round-Seal`!
  const hasV13Flag = [
    roundMode,
    mode,
    contributionType,
    winner,
    selectedBranch,
    complementary,
    operator,
    layer,
    donors,
    cost,
    experienceItems,
    experienceUpdates,
    perSampleEnvelope,
  ].some((v) => v !== undefined && v !== null && v !== '');
  const shouldAutoPrune =
    prune !== undefined && prune !== null && prune !== ''
      ? parseStrictBoolean(prune, 'prune')
      : hasV13Flag || harvested.sortedBranches.length > 0;

  let pruneResult = null;
  if (shouldAutoPrune) {
    pruneResult = pruneRoundCore({
      cwd: resolvedCwd,
      topic: topicId,
      round: numRound,
      winner: normWinner,
      complementary: compIds,
      dryRun: false,
    });
  }

  // Resolve orthogonal `dataParent` & `dataPipeline` axis
  const methodManifestAbs = path.join(resolvedCwd, 'work', 'topics', topicId, 'methods', roundId, 'manifest.json');
  let methodManifest = null;
  const mmStat = safeLstat(methodManifestAbs);
  if (mmStat && !mmStat.isSymbolicLink() && mmStat.isFile()) {
    try {
      const mm = JSON.parse(fs.readFileSync(methodManifestAbs, 'utf8'));
      if (isPlainObject(mm)) methodManifest = sanitizePlainObject(mm);
    } catch {
      /* ignore optional manifest.json parse */
    }
  }

  const rawPipelineStr = String(dataPipeline || methodManifest?.dataPipeline || '').trim();
  let normDataParent = 'R0';
  if (dataParent !== undefined && dataParent !== null && String(dataParent).trim() !== '') {
    normDataParent = normalizeDataParentRef(dataParent, numRound);
  } else if (methodManifest?.dataParent !== undefined && methodManifest?.dataParent !== null && String(methodManifest.dataParent).trim() !== '') {
    normDataParent = normalizeDataParentRef(methodManifest.dataParent, numRound);
  } else if (rawPipelineStr) {
    const relPipeMatch = /\.\.\/(r\d{1,2})\//i.exec(rawPipelineStr);
    if (/^(?:v0|v0-base|base_pipeline)/i.test(rawPipelineStr)) {
      normDataParent = 'R0';
    } else if (relPipeMatch) {
      normDataParent = normalizeDataParentRef(relPipeMatch[1], numRound);
    } else if (rawPipelineStr.startsWith('./') || /data_pipeline/i.test(rawPipelineStr)) {
      normDataParent = roundId;
    }
  } else if (normModality === 'data-pipeline') {
    normDataParent = roundId;
  } else if (normParent !== 'R0') {
    const parentRec = existingRounds.find((r) => r.roundId === normParent);
    normDataParent = parentRec?.dataParent ? String(parentRec.dataParent) : 'R0';
  }

  const effectiveDataPipeline =
    rawPipelineStr ||
    (normDataParent === 'R0'
      ? 'v0'
      : normDataParent === roundId
        ? './data_pipeline.py'
        : `../${normDataParent}/data_pipeline.py`);

  const higherIsBetter = bb.higherIsBetter !== false;
  const primaryMetric = extractPrimaryMetricValue(parsedMetrics, bb.primaryMetricKey || '');
  const cleanSummary = String(summary || '').replace(/\r?\n+/g, ' ').trim();
  const cleanDeadEnd = String(deadEnd || '').replace(/\r?\n+/g, ' ').trim();
  const methodRelPath = `./methods/${roundId}`;
  const workspaceMethodPath = `work/topics/${topicId}/methods/${roundId}`;
  const now = new Date().toISOString();

  const prevProtocolRev = Number(bb.protocolRevision || 1);
  const nextProtocolRevision = normRoundMode === 'correction' ? prevProtocolRev + 1 : prevProtocolRev;
  const groupId = `g${nextProtocolRevision}`;

  const roundEntry = {
    topicId,
    round: numRound,
    roundId,
    roundMode: normRoundMode,
    protocolRevision: nextProtocolRevision,
    groupId,
    selectedBranch: normWinner || (harvested.sortedBranches.length === 1 ? harvested.sortedBranches[0] : 'b1'),
    complementary: compIds,
    layer: normLayer,
    operator: normOperator,
    donors: donorList,
    costRational: parsedCost.str,
    parent: normParent,
    dataParent: normDataParent,
    dataPipeline: effectiveDataPipeline,
    site: normSite,
    modality: normModality,
    kind: normKind,
    beatSota: boolBeatSota,
    primaryMetric,
    metrics: parsedMetrics,
    methodPath: methodRelPath,
    workspaceMethodPath,
    rawMetricsPath: `work/experiments/${topicId}/${roundId}/raw/metrics.json`,
    summary: cleanSummary,
    deadEnd: cleanDeadEnd || null,
    ...(!shouldAutoPrune && prune === undefined ? { legacyV12Unpruned: true } : {}),
    timestamp: now,
  };

  fs.appendFileSync(roundsFilePath(resolvedCwd, topicId), JSON.stringify(roundEntry) + '\n', 'utf8');

  // Append full candidate DAG lineage (`candidates.jsonl`, retaining eliminated/pruned branches!) & `events.jsonl`
  const candFile = candidatesFilePath(resolvedCwd, topicId);
  const evFile = eventsFilePath(resolvedCwd, topicId);
  const onDiskRawRel = `work/experiments/${topicId}/${roundId}/raw/metrics.json`;
  const hasRawOnDisk = fs.existsSync(path.join(resolvedCwd, 'work', 'experiments', topicId, roundId, 'raw', 'metrics.json'));

  if (harvested.branchRecords.length > 0) {
    for (const bRec of harvested.branchRecords) {
      const isWin = normWinner && normWinner !== 'none' ? bRec.branchId === normWinner : false;
      const isComp = compIds.includes(bRec.branchId);
      const bStatus = isWin ? 'WINNER' : isComp ? 'COMPLEMENTARY' : 'ELIMINATED';
      const bScore = isWin && primaryMetric !== null ? primaryMetric : bRec.primaryMetric;
      const effLayer = bRec.layer || (isWin ? normLayer : 'L3');
      const effOp = bRec.operator || (isWin ? normOperator : 'local_mutation');
      const effMod = bRec.modality || (isWin ? normModality : 'code-plugin');
      const effSite = bRec.site || normSite;
      const effParent = bRec.parent || (isWin ? normParent : 'R0');
      const effDonors = Array.isArray(bRec.donors) ? bRec.donors : isWin ? donorList : [];
      const candObj = {
        candidateId: `${topicId}-${roundId}-${bRec.branchId}`,
        topicId,
        round: numRound,
        roundId,
        branchId: bRec.branchId,
        roundMode: normRoundMode,
        protocolRevision: nextProtocolRevision,
        groupId,
        layer: effLayer,
        operator: effOp,
        modality: effMod,
        site: effSite,
        parent: effParent,
        dataParent: bRec.dataParent || normDataParent,
        donors: effDonors,
        hypothesis: bRec.hypothesis || cleanSummary,
        counterfactual: bRec.counterfactual || '',
        primaryMetric: bScore,
        metrics: isWin ? parsedMetrics : bRec.metrics,
        beatSota: isWin ? boolBeatSota : false,
        status: bStatus,
        prunedCode: !isWin,
        timestamp: now,
      };
      fs.appendFileSync(candFile, JSON.stringify(candObj) + '\n', 'utf8');

      if (typeof bScore === 'number' && Number.isFinite(bScore)) {
        const evObj = {
          eventId: `${topicId}-${roundId}-${bRec.branchId}`,
          topicId,
          round: numRound,
          roundId,
          branchId: bRec.branchId,
          roundMode: normRoundMode,
          protocolRevision: nextProtocolRevision,
          groupId,
          source: 'real',
          status: 'completed',
          axis: effMod === 'data-pipeline' ? 'data' : 'algorithm',
          modality: effMod,
          site: effSite,
          operator: effOp,
          parent: effParent,
          parentType: effParent === 'R0' ? 'baseline' : effDonors.length > 0 ? 'crossover-donor' : 'champion',
          donors: effDonors,
          costNum: parsedCost.num.toString(),
          costDen: parsedCost.den.toString(),
          costRational: parsedCost.str,
          costTier: deriveCostTier(parsedCost),
          score: bScore,
          beatSota: isWin ? boolBeatSota : false,
          evidenceRefs: hasRawOnDisk ? [onDiskRawRel] : [],
          timestamp: now,
        };
        fs.appendFileSync(evFile, JSON.stringify(evObj) + '\n', 'utf8');
      }
    }
  } else {
    const singleBranchId = normWinner && normWinner !== 'none' ? normWinner : 'b1';
    fs.appendFileSync(
      candFile,
      JSON.stringify({
        candidateId: `${topicId}-${roundId}-${singleBranchId}`,
        topicId,
        round: numRound,
        roundId,
        branchId: singleBranchId,
        roundMode: normRoundMode,
        protocolRevision: nextProtocolRevision,
        groupId,
        layer: normLayer,
        operator: normOperator,
        modality: normModality,
        site: normSite,
        parent: normParent,
        dataParent: normDataParent,
        donors: donorList,
        hypothesis: cleanSummary,
        primaryMetric,
        metrics: parsedMetrics,
        beatSota: boolBeatSota,
        status: cleanDeadEnd ? 'ELIMINATED' : 'WINNER',
        prunedCode: false,
        timestamp: now,
      }) + '\n',
      'utf8'
    );
    if (typeof primaryMetric === 'number' && Number.isFinite(primaryMetric)) {
      fs.appendFileSync(
        evFile,
        JSON.stringify({
          eventId: `${topicId}-${roundId}-${singleBranchId}`,
          topicId,
          round: numRound,
          roundId,
          branchId: singleBranchId,
          roundMode: normRoundMode,
          protocolRevision: nextProtocolRevision,
          groupId,
          source: 'real',
          status: 'completed',
          axis: normModality === 'data-pipeline' ? 'data' : 'algorithm',
          modality: normModality,
          site: normSite,
          operator: normOperator,
          parent: normParent,
          parentType: normParent === 'R0' ? 'baseline' : donorList.length > 0 ? 'crossover-donor' : 'champion',
          donors: donorList,
          costNum: parsedCost.num.toString(),
          costDen: parsedCost.den.toString(),
          costRational: parsedCost.str,
          costTier: deriveCostTier(parsedCost),
          score: primaryMetric,
          beatSota: boolBeatSota,
          evidenceRefs: hasRawOnDisk ? [onDiskRawRel] : [],
          timestamp: now,
        }) + '\n',
        'utf8'
      );
    }
  }

  // Update `blackboard.json` O(1) snapshot
  const siteTracker = Object.create(null);
  if (isPlainObject(bb.siteTracker)) {
    for (const [k, v] of Object.entries(bb.siteTracker)) {
      if (!FORBIDDEN_OBJECT_KEYS.has(k) && isPlainObject(v)) siteTracker[k] = { ...v };
    }
  }
  const prevSite = siteTracker[normSite] || {
    tries: 0,
    nonSotaTries: 0,
    beatSotaCount: 0,
    status: 'ACTIVE',
    rounds: [],
  };
  const countSearchTry = normRoundMode === 'search';
  const nextSite = {
    tries: (Number(prevSite.tries) || 0) + (countSearchTry ? 1 : 0),
    nonSotaTries: (Number(prevSite.nonSotaTries) || 0) + (countSearchTry && !boolBeatSota ? 1 : 0),
    beatSotaCount: (Number(prevSite.beatSotaCount) || 0) + (boolBeatSota ? 1 : 0),
    status: prevSite.status === 'EXHAUSTED' ? 'EXHAUSTED' : 'ACTIVE',
    rounds: [...(Array.isArray(prevSite.rounds) ? prevSite.rounds : []), roundId],
  };

  const roundWarnings = [];
  if (nextSite.nonSotaTries >= 3 && nextSite.beatSotaCount === 0) {
    nextSite.status = 'EXHAUSTED';
    roundWarnings.push(
      `SITE_EXHAUSTED: Intervention site "${normSite}" has ${nextSite.nonSotaTries} unsuccessful attempts without beating open-source SOTA — switch to an orthogonal site!`
    );
  }
  siteTracker[normSite] = nextSite;

  // 3-Mode `stagnationCounter` (`evidence` & `correction` freeze patience counter!)
  let minSignificantDelta = 0.005;
  if (fs.existsSync(budgetFilePath(resolvedCwd))) {
    try {
      const bObj = JSON.parse(fs.readFileSync(budgetFilePath(resolvedCwd), 'utf8'));
      if (Number.isFinite(Number(bObj?.convergence?.minSignificantDelta))) {
        minSignificantDelta = Number(bObj.convergence.minSignificantDelta);
      }
    } catch {
      /* fallback 0.005 */
    }
  }

  let nextStagnationCounter = Number(bb.stagnationCounter || 0);
  if (normRoundMode === 'correction') {
    nextStagnationCounter = 0;
  } else if (normRoundMode === 'search') {
    const prevChampMetric =
      isPlainObject(bb.champion) && typeof bb.champion.primaryMetric === 'number' ? bb.champion.primaryMetric : null;
    const improvedOverChamp =
      prevChampMetric !== null && primaryMetric !== null
        ? higherIsBetter
          ? primaryMetric - prevChampMetric >= minSignificantDelta
          : prevChampMetric - primaryMetric >= minSignificantDelta
        : false;
    const firstTimeBeatSota = boolBeatSota && !Boolean(bb.evidenceChecklist?.beatSota);
    if ((prevChampMetric === null && boolBeatSota) || firstTimeBeatSota || improvedOverChamp) {
      nextStagnationCounter = 0;
    } else {
      nextStagnationCounter += 1;
    }
    if (nextStagnationCounter >= 3) {
      roundWarnings.push(
        `STAGNATION_PATIENCE_REACHED: ${nextStagnationCounter} consecutive search rounds without significant gain — allocate a novel_exploration slot in the next round!`
      );
    }
  }

  // Champion maintenance: never let degraded rounds, dead-ends, `winner=none`, or ablation/stress/scaling sweeps clobber best round!
  let nextChampion = isPlainObject(bb.champion) ? { ...bb.champion } : null;
  const canCompeteForChampion =
    !cleanDeadEnd &&
    !unfairGainDetected &&
    normWinner !== 'none' &&
    (harvested.sortedBranches.length === 0 || Boolean(normWinner)) &&
    (['explore', 'lean-down', 'multiseed'].includes(normKind) || normRoundMode === 'correction');
  if (canCompeteForChampion) {
    const candidateChampion = {
      round: numRound,
      roundId,
      selectedBranch: roundEntry.selectedBranch,
      groupId,
      protocolRevision: nextProtocolRevision,
      parent: normParent,
      dataParent: normDataParent,
      dataPipeline: effectiveDataPipeline,
      methodPath: methodRelPath,
      workspaceMethodPath,
      configPath: `${workspaceMethodPath}/config.json`,
      site: normSite,
      modality: normModality,
      operator: normOperator,
      kind: normKind,
      beatSota: boolBeatSota,
      primaryMetric,
      metrics: parsedMetrics,
      summary: cleanSummary,
    };

    if (!nextChampion || normRoundMode === 'correction') {
      nextChampion = candidateChampion;
    } else if (boolBeatSota && !nextChampion.beatSota) {
      nextChampion = candidateChampion;
    } else if (!boolBeatSota && nextChampion.beatSota) {
      // Never overwrite a SOTA-beating champion with a non-SOTA round
    } else if (primaryMetric !== null && typeof nextChampion.primaryMetric === 'number') {
      const allowTieUpdate = normKind === 'lean-down' || normKind === 'multiseed';
      const isBetter = higherIsBetter
        ? allowTieUpdate
          ? primaryMetric >= nextChampion.primaryMetric
          : primaryMetric > nextChampion.primaryMetric
        : allowTieUpdate
          ? primaryMetric <= nextChampion.primaryMetric
          : primaryMetric < nextChampion.primaryMetric;
      if (isBetter) {
        nextChampion = candidateChampion;
      } else if (normKind === 'multiseed' && boolBeatSota) {
        nextChampion = {
          ...nextChampion,
          multiseedRoundId: roundId,
          multiseedMetrics: parsedMetrics,
        };
      }
    }
  }

  // Update Complementary Archive (`<= 6` empirical donor pool)
  const slug = pluginSlug();
  let compArchive = Array.isArray(bb.complementaryArchive)
    ? bb.complementaryArchive.filter(isPlainObject).map(sanitizePlainObject)
    : [];
  for (const cId of compIds) {
    const cRec = harvested.branchRecords.find((b) => b.branchId === cId);
    const donorId = `${topicId}-${roundId}-${cId}`;
    compArchive = compArchive.filter((d) => d.donorId !== donorId);
    compArchive.push({
      donorId,
      topicId,
      round: numRound,
      roundId,
      branchId: cId,
      donorPath: `.${slug}/memory/topics/${topicId}/donors/${donorId}`,
      site: cRec?.site || normSite,
      modality: cRec?.modality || normModality,
      operator: cRec?.operator || normOperator,
      primaryMetric: cRec?.primaryMetric ?? null,
      metrics: cRec?.metrics || null,
      addedAt: now,
    });
  }
  if (compArchive.length > MAX_COMPLEMENTARY_POOL_SIZE) {
    compArchive = compArchive.slice(-MAX_COMPLEMENTARY_POOL_SIZE);
  }

  // Dual-track transition (`explore-sites` -> `paper-evidence`) & `evidenceChecklist`
  const checklist = {
    ...(isPlainObject(bb.evidenceChecklist) ? sanitizePlainObject(bb.evidenceChecklist) : {}),
    beatSota: Boolean(bb.evidenceChecklist?.beatSota),
    leanDown: Boolean(bb.evidenceChecklist?.leanDown),
    ablation: Boolean(bb.evidenceChecklist?.ablation),
    stress: Boolean(bb.evidenceChecklist?.stress),
    scaling: Boolean(bb.evidenceChecklist?.scaling),
    multiseed: Boolean(bb.evidenceChecklist?.multiseed),
  };
  let nextTrack = bb.currentTrack || 'explore-sites';
  if (boolBeatSota) {
    checklist.beatSota = true;
    if (nextTrack === 'explore-sites') {
      nextTrack = 'paper-evidence';
    }
  }
  if (normKind === 'lean-down') checklist.leanDown = true;
  if (normKind === 'ablation') checklist.ablation = true;
  if (normKind === 'stress') checklist.stress = true;
  if (normKind === 'scaling') checklist.scaling = true;
  if (normKind === 'multiseed') checklist.multiseed = true;
  if (checklistItems !== undefined && checklistItems !== null && checklistItems !== '') {
    for (const cKey of parseCsvList(checklistItems)) {
      if (!FORBIDDEN_OBJECT_KEYS.has(cKey)) checklist[cKey] = true;
    }
  }

  // Dead-end blacklist tracking
  const deadEndList = Array.isArray(bb.deadEndBlacklist) ? [...bb.deadEndBlacklist] : [];
  if (cleanDeadEnd) {
    deadEndList.push({
      topicId,
      round: numRound,
      roundId,
      site: normSite,
      summary: cleanSummary,
      reason: cleanDeadEnd,
    });
  } else if (
    nextSite.status === 'EXHAUSTED' &&
    !deadEndList.some((d) => d.site === normSite && /exhausted/i.test(String(d.reason || '')))
  ) {
    deadEndList.push({
      topicId,
      round: numRound,
      roundId,
      site: normSite,
      summary: cleanSummary,
      reason: `Site "${normSite}" exhausted after ${nextSite.nonSotaTries} attempts without beating open-source SOTA`,
    });
  }

  const completedRounds = existingRounds.length + 1;
  let recommendedNextFocus = '';
  if (completedRounds >= roundsPerTopic) {
    recommendedNextFocus = 'All rounds completed: run novelty-check (final) and memory conclude-topic.';
  } else if (nextTrack === 'paper-evidence') {
    if (!checklist.leanDown) recommendedNextFocus = 'RUN_LEAN_DOWN: compress latency/memory overhead and prune weak branches.';
    else if (!checklist.ablation) recommendedNextFocus = 'RUN_ABLATION: strip core components one-by-one via config-override.';
    else if (!checklist.stress) recommendedNextFocus = 'RUN_STRESS_TEST: evaluate high-skew, OOD, or adaptive attack boundary.';
    else if (!checklist.scaling) recommendedNextFocus = 'RUN_SCALING_SENSITIVITY: sweep hyperparameter sensitivity and scale curve.';
    else if (!checklist.multiseed) recommendedNextFocus = 'RUN_MULTISEED: lock >=3 random seeds on final champion.';
    else recommendedNextFocus = 'EVIDENCE_COMPLETE: verify final multiseed and clean-room reproduction.';
  } else if (nextSite.status === 'EXHAUSTED') {
    recommendedNextFocus = `SWITCH_ORTHOGONAL_SITE: site "${normSite}" is EXHAUSTED; diagnose dev buckets and attack an orthogonal site.`;
  } else if (completedRounds === roundsPerTopic - 1) {
    recommendedNextFocus = 'FINAL_ROUND_R10: run >=3 random seeds on best configuration.';
  } else {
    recommendedNextFocus = 'EXPLORE_SITES: iterate on dev-split bottleneck toward beating all open-source SOTA baselines.';
  }

  const mergedWarnings = [...(Array.isArray(bb.warnings) ? bb.warnings : [])];
  for (const w of roundWarnings) {
    if (!mergedWarnings.includes(w)) mergedWarnings.push(w);
  }

  // Single-writer versioned `experience-board.md` publication
  let expPublication = null;
  if (parsedExpItems !== null || hasV13Flag || harvested.sortedBranches.length > 0) {
    const autoItems =
      parsedExpItems !== null
        ? parsedExpItems
        : hasRawOnDisk
          ? [
              {
                status: cleanDeadEnd ? 'challenged' : 'supported',
                factKind: 'measured',
                scope: `${normModality} @ ${normSite} (${groupId})`,
                claim:
                  cleanSummary ||
                  `Round ${roundId} (${normRoundMode}) observed primaryMetric=${primaryMetric ?? 'n/a'} on ${normSite}.`,
                evidenceRefs: [onDiskRawRel],
              },
            ]
          : [
              {
                status: 'unverified',
                factKind: 'measured',
                scope: `${normModality} @ ${normSite} (${groupId})`,
                claim:
                  cleanSummary ||
                  `Round ${roundId} (${normRoundMode}) recorded primaryMetric=${primaryMetric ?? 'n/a'} on ${normSite}.`,
                evidenceRefs: [],
              },
            ];
    expPublication = publishExperienceBoard({
      resolvedCwd,
      topicId,
      roundId,
      prevRevision: Number(bb.experienceRevision || 0),
      champion: nextChampion,
      complementaryArchive: compArchive,
      newItems: autoItems,
    });
  }

  bb.completedRounds = completedRounds;
  bb.currentTrack = nextTrack;
  bb.roundMode = normRoundMode;
  bb.protocolRevision = nextProtocolRevision;
  bb.groupId = groupId;
  bb.stagnationCounter = nextStagnationCounter;
  bb.contributionType = normContribType;
  bb.champion = nextChampion;
  bb.complementaryArchive = compArchive;
  if (expPublication) {
    bb.experienceRevision = expPublication.experienceRevision;
    bb.experienceSha256 = expPublication.experienceSha256;
  }
  bb.siteTracker = siteTracker;
  bb.deadEndBlacklist = deadEndList;
  bb.evidenceChecklist = checklist;
  bb.warnings = mergedWarnings;
  bb.recommendedNextFocus =
    nextStagnationCounter >= 3 && nextTrack !== 'paper-evidence'
      ? `NOVEL_EXPLORATION_REQUIRED: ${nextStagnationCounter} stagnant search rounds; allocate a novel_exploration branch on an orthogonal L1..L4 layer.`
      : recommendedNextFocus;
  const explorationAdvisor = computeExplorationBalanceAdvisor({
    topicId,
    blackboard: bb,
    rounds: [...existingRounds, roundEntry],
    candidates: readTopicCandidatesJsonlSafe(resolvedCwd, topicId),
    portfolio,
  });
  bb.explorationAdvisor = explorationAdvisor;
  bb.updatedAt = now;
  atomicWriteJson(bbPath, bb);

  // Round-Seal Hard Immutability Lock: immediately seal `work/topics/<T>/methods/rXX` in `project.json`!
  if (project.mode !== 'fast-track') {
    fs.mkdirSync(path.join(resolvedCwd, 'work', 'topics', topicId, 'methods', roundId), { recursive: true });
  }
  const sealedSet = new Set(Array.isArray(project.sealedPaths) ? project.sealedPaths : []);
  sealedSet.add(workspaceMethodPath);
  project.sealedPaths = [...sealedSet];
  project.updatedAt = now;
  atomicWriteJson(projPath, project);
  writeDecisionGovernanceSeal(resolvedCwd, project, pluginSlug());

  // Sync `completedRounds` in `portfolio.json`
  if (Array.isArray(portfolio.topics)) {
    const tObj = portfolio.topics.find((t) => t.topicId === topicId);
    if (tObj) tObj.completedRounds = completedRounds;
    portfolio.updatedAt = now;
    atomicWriteJson(portPath, portfolio);
  }

  return attachLivePortalMeta(
    {
      ok: true,
      topicId,
      round: numRound,
      roundId,
      roundMode: normRoundMode,
      protocolRevision: nextProtocolRevision,
      groupId,
      stagnationCounter: nextStagnationCounter,
      sealedPath: workspaceMethodPath,
      currentTrack: nextTrack,
      champion: nextChampion,
      complementaryArchive: compArchive,
      experienceRevision: bb.experienceRevision ?? 0,
      experienceSha256: bb.experienceSha256 ?? null,
      experienceBoard: expPublication,
      pruneResult,
      siteStatus: nextSite,
      evidenceChecklist: checklist,
      warnings: roundWarnings,
      recommendedNextFocus: bb.recommendedNextFocus,
      explorationAdvisor,
      blackboard: bb,
    },
    resolvedCwd,
    topicId
  );
}

function bottleneckRelevanceScore(candidateBottleneck, exposedTokens) {
  const target = String(candidateBottleneck || '').toLowerCase().trim();
  if (!target) return 0;
  let hits = 0;
  for (const tok of exposedTokens) {
    if (tok.length >= 3 && target.includes(tok)) hits++;
  }
  return hits > 0 ? 20 + hits : 5;
}

export function memoryConcludeTopic({
  cwd = process.cwd(),
  topic,
  reproPassed,
  noveltyClear,
  earlyReason = 'NONE',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const slug = pluginSlug();
  assertUserGovernanceClear(resolvedCwd, slug);
  const { project, portfolio, projPath, portPath } = readOrEnsureProjectAndPortfolio(resolvedCwd, topic || 'T1');
  const topicId = validateTopicId(topic || portfolio.activeTopic || project.activeTopic || 'T1');
  const bbPath = blackboardFilePath(resolvedCwd, topicId);
  const bb = readJsonPlainOrThrow(bbPath, 'BLACKBOARD_JSON', 'blackboard.json');

  const normEarly = String(earlyReason || 'NONE').trim().toUpperCase();
  if (!VALID_EARLY_REASONS.has(normEarly)) {
    throw makeError(
      'INVALID_EARLY_REASON',
      `--early-reason must be NONE, ORACLE_NO_HEADROOM, ALL_MECHANISMS_COLLIDED, MISSING_REQUIRED_HARDWARE, or VERIFIED_DEAD_END (got "${earlyReason}").`
    );
  }

  if (normEarly === 'VERIFIED_DEAD_END') {
    assertVerifiedEarlyStop(resolvedCwd, topicId, bb);
  }

  const roundsPerTopic = Number(bb.roundsPerTopic || portfolio.roundsPerTopic || project.roundsPerTopic || 10);
  const completedRounds = Number(bb.completedRounds || 0);

  if (normEarly === 'NONE' && completedRounds < roundsPerTopic) {
    throw makeError(
      'PREMATURE_TOPIC_CONCLUSION',
      `Cannot conclude topic "${topicId}" at round ${completedRounds}/${roundsPerTopic} when --early-reason is NONE. Complete all ${roundsPerTopic} rounds first!`
    );
  }

  const boolRepro =
    reproPassed !== undefined && reproPassed !== null && reproPassed !== ''
      ? parseStrictBoolean(reproPassed, 'repro-passed')
      : Boolean(bb.reproPassed);
  const defaultNoveltyOk = ['CLEAR', 'OVERLAP_ADDED_BASELINE'].includes(String(bb.noveltyStatus?.latest || ''));
  const boolNovelty =
    noveltyClear !== undefined && noveltyClear !== null && noveltyClear !== ''
      ? parseStrictBoolean(noveltyClear, 'novelty-clear')
      : defaultNoveltyOk;

  const cl = bb.evidenceChecklist || {};
  let isSucceeded = false;
  if (normEarly === 'NONE') {
    if (bb.contributionType) {
      const adaptive = evaluateAdaptiveChecklist({
        contributionType: bb.contributionType,
        checklist: cl,
        noveltyStatus: { latest: boolNovelty ? 'CLEAR' : 'NONE' },
        reproPassed: boolRepro,
        champion: bb.champion,
      });
      isSucceeded = adaptive.readyForSucceeded;
    } else {
      isSucceeded =
        Boolean(cl.multiseed) &&
        Boolean(cl.ablation) &&
        Boolean(cl.beatSota) &&
        boolRepro &&
        boolNovelty;
    }
  }

  const verdict = isSucceeded
    ? 'SUCCEEDED'
    : normEarly === 'NONE'
      ? 'PIVOTED_AFTER_10'
      : normEarly === 'VERIFIED_DEAD_END'
        ? 'PIVOTED_EARLY_VERIFIED'
        : 'PIVOTED_EARLY';
  const now = new Date().toISOString();

  bb.reproPassed = boolRepro;
  bb.status = verdict;
  bb.verdict = verdict;
  bb.earlyReason = normEarly;
  bb.explorationAdvisor = computeExplorationBalanceAdvisor({
    topicId,
    blackboard: bb,
    rounds: readTopicRoundsJsonl(resolvedCwd, topicId),
    candidates: readTopicCandidatesJsonlSafe(resolvedCwd, topicId),
    portfolio,
  });
  bb.updatedAt = now;
  atomicWriteJson(bbPath, bb);

  const topics = Array.isArray(portfolio.topics) ? portfolio.topics : [];
  const currentTopicEntry = topics.find((t) => t.topicId === topicId);
  if (currentTopicEntry) {
    currentTopicEntry.status = verdict;
    currentTopicEntry.verdict = verdict;
    currentTopicEntry.completedRounds = completedRounds;
  }

  let activatedNextTopic = null;

  // Permanently seal `work/topics/<T>` for BOTH `SUCCEEDED` and `PIVOTED_*` so concluded topics cannot be mutated
  const sealedSet = new Set(Array.isArray(project.sealedPaths) ? project.sealedPaths : []);
  sealedSet.add(`work/topics/${topicId}`);
  project.sealedPaths = [...sealedSet];

  if (!isSucceeded) {
    // Merge dead-end blacklist & exposed bottlenecks into `portfolio.json`
    const globalBlacklist = Array.isArray(portfolio.globalDeadEndBlacklist) ? [...portfolio.globalDeadEndBlacklist] : [];
    for (const item of Array.isArray(bb.deadEndBlacklist) ? bb.deadEndBlacklist : []) {
      const exists = globalBlacklist.some(
        (g) => g.topicId === topicId && g.roundId === item.roundId && g.reason === item.reason
      );
      if (!exists) globalBlacklist.push({ ...item, topicId });
    }
    portfolio.globalDeadEndBlacklist = globalBlacklist;

    const exposedSet = new Set(Array.isArray(portfolio.exposedBottlenecks) ? portfolio.exposedBottlenecks : []);
    for (const siteKey of Object.keys(bb.siteTracker || {})) exposedSet.add(siteKey);
    if (currentTopicEntry?.bottleneckTarget) exposedSet.add(currentTopicEntry.bottleneckTarget);
    portfolio.exposedBottlenecks = [...exposedSet];

    const exposedTokens = [...exposedSet]
      .flatMap((s) => String(s).toLowerCase().split(/[^a-z0-9\u4e00-\u9fa5]+/))
      .filter(Boolean);
    for (const d of Array.isArray(bb.deadEndBlacklist) ? bb.deadEndBlacklist : []) {
      for (const tok of `${d.site || ''} ${d.reason || ''} ${d.summary || ''}`
        .toLowerCase()
        .split(/[^a-z0-9\u4e00-\u9fa5]+/)) {
        if (tok) exposedTokens.push(tok);
      }
    }

    // 3. Select & activate next candidate topic:
    //    Priority 1: Same `sharedHarness` (zero-cost evaluator + open-source SOTA baseline reuse!)
    //    Priority 2: Matches exposed bottleneck from T1
    const curHarness = currentTopicEntry?.sharedHarness || 'default';
    const candidates = topics
      .map((t, idx) => ({ t, idx }))
      .filter(({ t }) => t.topicId !== topicId && ['QUEUED', 'CANDIDATE', 'PENDING'].includes(t.status));

    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        const harnessA = (a.t.sharedHarness || 'default') === curHarness ? 100 : 0;
        const harnessB = (b.t.sharedHarness || 'default') === curHarness ? 100 : 0;
        if (harnessA !== harnessB) return harnessB - harnessA;
        const botA = bottleneckRelevanceScore(a.t.bottleneckTarget, exposedTokens);
        const botB = bottleneckRelevanceScore(b.t.bottleneckTarget, exposedTokens);
        if (botA !== botB) return botB - botA;
        return a.idx - b.idx;
      });
    }

    const candidateWinner = candidates.length > 0 ? candidates[0].t : null;
    const reusedHarness = candidateWinner ? (candidateWinner.sharedHarness || 'default') === curHarness : false;
    const switchTok = consumeApprovedDecisionToken({ cwd: resolvedCwd, kind: 'TOPIC_SWITCH', topicId, slug });
    if (switchTok) {
      project.approvedDecisionTokens = readProjectManifestStrict(projPath, slug).approvedDecisionTokens || [];
    }

    const activateWinnerHelper = (winner, allowHarnessReuse) => {
      winner.status = 'ACTIVE';
      portfolio.activeTopic = winner.topicId;
      project.activeTopic = winner.topicId;
      activatedNextTopic = winner.topicId;

      const srcBaseFile = baselinesFilePath(resolvedCwd, topicId);
      const dstBaseFile = baselinesFilePath(resolvedCwd, winner.topicId);
      const dstBbFile = blackboardFilePath(resolvedCwd, winner.topicId);

      if (fs.existsSync(dstBbFile)) {
        const dstBb = readJsonPlainOrThrow(dstBbFile, 'BLACKBOARD_JSON', 'blackboard.json');
        dstBb.status = 'ACTIVE';
        if (allowHarnessReuse && reusedHarness && fs.existsSync(srcBaseFile)) {
          const srcBase = readJsonPlainOrThrow(srcBaseFile, 'BASELINES_JSON', 'baselines.json');
          if (srcBase.locked === true) {
            atomicWriteJson(dstBaseFile, {
              ...srcBase,
              topicId: winner.topicId,
              reusedFromTopic: topicId,
              updatedAt: now,
            });
            dstBb.baselineLocked = true;
            dstBb.bestOpenSota = srcBase.bestOpenSota;
            dstBb.primaryMetricKey = srcBase.primaryMetricKey;
            dstBb.higherIsBetter = srcBase.higherIsBetter;
            dstBb.reusedHarnessFrom = topicId;
            dstBb.recommendedNextFocus = `Start R01 on "${winner.topicId}" directly reusing locked shared harness and open-source SOTA baselines from "${topicId}".`;
          }
        }
        dstBb.updatedAt = now;
        atomicWriteJson(dstBbFile, dstBb);
      }
    };

    if (switchTok) {
      const tokChoice = String(switchTok.choice || 'A').trim().toUpperCase();
      if (tokChoice === 'C' || !candidateWinner) {
        portfolio.activeTopic = null;
        activatedNextTopic = null;
      } else {
        activateWinnerHelper(candidateWinner, tokChoice !== 'B');
      }
    } else if ((project.interactionMode || 'autonomous') === 'interactive') {
      portfolio.activeTopic = null;
      project.updatedAt = now;
      portfolio.updatedAt = now;
      atomicWriteJson(projPath, project);
      atomicWriteJson(portPath, portfolio);
      writeDecisionGovernanceSeal(resolvedCwd, project, slug);

      const decRes = requestOrRecordDecision({
        cwd: resolvedCwd,
        kind: 'TOPIC_SWITCH',
        topicId,
        roundId: completedRounds > 0 ? `r${String(completedRounds).padStart(2, '0')}` : 'R0',
        title: candidateWinner
          ? `课题 ${topicId} 未达目标，确认是否切换至备选题 ${candidateWinner.topicId}`
          : `课题 ${topicId} 未达目标并已封存，确认后续结题方式`,
        originalPlan: `在课题 ${topicId} 突破开源基线并完成验证`,
        empiricalFinding: `课题 ${topicId} 已封存（结论：${
          verdict === 'PIVOTED_AFTER_10' ? '跑满轮次未超越最强开源基线' : '实测确认当前切口无净提升空间'
        }）`,
        context: {
          alreadyConcluded: true,
          candidateNextTopicId: candidateWinner ? candidateWinner.topicId : null,
          reusedHarness,
        },
      });

      return attachLivePortalMeta(
        {
          ok: true,
          topicId,
          verdict,
          earlyReason: normEarly,
          completedRounds,
          roundsPerTopic,
          reproPassed: boolRepro,
          noveltyClear: boolNovelty,
          evidenceChecklist: cl,
          sealedPaths: project.sealedPaths,
          nextActiveTopic: null,
          candidateNextTopic: candidateWinner ? candidateWinner.topicId : null,
          userDecisionRequired: Boolean(decRes.userDecisionRequired),
          decisionId: decRes.decisionId,
          decisionStatus: decRes.status,
          pendingUserDecision: decRes.pendingUserDecision || null,
          briefPath: DECISION_BRIEF_REL_PATH,
          portfolio,
        },
        resolvedCwd,
        topicId
      );
    } else {
      requestOrRecordDecision({
        cwd: resolvedCwd,
        kind: 'TOPIC_SWITCH',
        topicId,
        roundId: completedRounds > 0 ? `r${String(completedRounds).padStart(2, '0')}` : 'R0',
        title: candidateWinner
          ? `课题 ${topicId} 未达目标，自动切换至备选题 ${candidateWinner.topicId}`
          : `课题 ${topicId} 未达目标并已封存`,
        originalPlan: `在课题 ${topicId} 突破开源基线并完成验证`,
        empiricalFinding: `课题 ${topicId} 已封存（结论：${
          verdict === 'PIVOTED_AFTER_10' ? '跑满轮次未超越最强开源基线' : '实测确认当前切口无净提升空间'
        }）`,
        context: {
          alreadyConcluded: true,
          candidateNextTopicId: candidateWinner ? candidateWinner.topicId : null,
          reusedHarness,
        },
      });
      if (candidateWinner) {
        activateWinnerHelper(candidateWinner, true);
      } else {
        portfolio.activeTopic = null;
      }
    }
  }

  project.updatedAt = now;
  portfolio.updatedAt = now;
  atomicWriteJson(projPath, project);
  atomicWriteJson(portPath, portfolio);
  writeDecisionGovernanceSeal(resolvedCwd, project, slug);

  return attachLivePortalMeta(
    {
      ok: true,
      topicId,
      verdict,
      earlyReason: normEarly,
      completedRounds,
      roundsPerTopic,
      reproPassed: boolRepro,
      noveltyClear: boolNovelty,
      evidenceChecklist: cl,
      sealedPaths: project.sealedPaths,
      nextActiveTopic: activatedNextTopic,
      portfolio,
    },
    resolvedCwd,
    activatedNextTopic || topicId
  );
}

function readJsonPlainOptional(filePath, code, label) {
  const lst = safeLstat(filePath);
  if (!lst) return null;
  if (lst.isSymbolicLink() || !lst.isFile()) {
    throw makeError(`CORRUPT_${code}`, `${label} ("${filePath}") cannot be a symbolic link or non-file.`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    throw makeError(`CORRUPT_${code}`, `Invalid JSON in ${label} ("${filePath}"): ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!isPlainObject(parsed)) {
    throw makeError(`CORRUPT_${code}`, `${label} ("${filePath}") must be a JSON object.`);
  }
  return parsed;
}

export function memoryQuery({
  cwd = process.cwd(),
  mode = 'brief',
  type = '',
  topic = '',
  contributionType = '',
  allTopics = false,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const normMode = String(type || mode || 'brief').trim().toLowerCase();
  if (!VALID_MEMORY_QUERIES.has(normMode)) {
    throw makeError(
      'INVALID_MEMORY_QUERY',
      `Unknown memory query "${type || mode}" (expected brief, best, blacklist, matrix, checklist, donors, or experience).`
    );
  }

  const slug = pluginSlug();
  const canonicalCwd = resolveCanonicalProjectRoot(resolvedCwd, slug);
  const memDir = path.join(canonicalCwd, `.${slug}`, 'memory');
  const topicMemPath = (tId, fileName) => path.join(memDir, 'topics', validateTopicId(tId), fileName);

  const portPath = path.join(memDir, 'portfolio.json');
  const portfolio = readJsonPlainOrThrow(portPath, 'PORTFOLIO_MEMORY', 'portfolio.json');
  const topicId = validateTopicId(topic || portfolio.activeTopic || portfolio.topics?.[0]?.topicId || 'T1');
  const bb = readJsonPlainOrThrow(topicMemPath(topicId, 'blackboard.json'), 'BLACKBOARD_JSON', 'blackboard.json');

  const exhaustedSites = Object.entries(bb.siteTracker || {})
    .filter(([, s]) => isPlainObject(s) && s.status === 'EXHAUSTED')
    .map(([name, s]) => ({ site: name, tries: s.tries, nonSotaTries: s.nonSotaTries }));

  if (normMode === 'brief') {
    const openChallenges = Array.isArray(bb.openChallenges)
      ? bb.openChallenges
      : readOpenChallengesCore(canonicalCwd, topicId);
    const currentQueuedTopics = Array.isArray(portfolio?.topics)
      ? portfolio.topics
          .filter(
            (t) =>
              isPlainObject(t) &&
              typeof t.topicId === 'string' &&
              t.topicId.trim() &&
              t.topicId.trim() !== topicId &&
              ['QUEUED', 'CANDIDATE', 'PENDING'].includes(String(t.status || '').trim().toUpperCase())
          )
          .map((t) => t.topicId.trim())
      : [];
    const cachedAdv = isPlainObject(bb.explorationAdvisor) ? bb.explorationAdvisor : null;
    const cachedSig = isPlainObject(cachedAdv?.signals) ? cachedAdv.signals : null;
    const cachedValid =
      Boolean(cachedAdv && cachedSig) &&
      Number(cachedSig.completedRounds) === Number(bb.completedRounds || 0) &&
      String(cachedSig.status || '').toUpperCase() === String(bb.verdict || bb.status || 'ACTIVE').toUpperCase() &&
      Number(cachedSig.stagnationCounter ?? 0) === Number(bb.stagnationCounter || 0) &&
      Boolean(cachedSig.hasVerifiedCeilingOrNoHeadroom) ===
        Boolean(
          (typeof bb.oracleHeadroom === 'number' && bb.oracleHeadroom <= 0) ||
            bb.earlyStopAuthorized === true ||
            openChallenges.some((c) => isPlainObject(c) && String(c.kind || '').toUpperCase() === 'CEILING_LOCKED')
        ) &&
      Array.isArray(cachedSig.queuedCandidateTopics) &&
      cachedSig.queuedCandidateTopics.length === currentQueuedTopics.length &&
      cachedSig.queuedCandidateTopics.every((id, i) => id === currentQueuedTopics[i]);
    const explorationAdvisor = cachedValid
      ? cachedAdv
      : computeExplorationBalanceAdvisor({
          topicId,
          blackboard: { ...bb, openChallenges },
          rounds: readTopicRoundsJsonl(canonicalCwd, topicId),
          candidates: readTopicCandidatesJsonlSafe(canonicalCwd, topicId),
          portfolio,
        });
    return {
      ok: true,
      query: 'brief',
      topicId,
      title: bb.title,
      status: bb.status,
      completedRounds: bb.completedRounds,
      roundsPerTopic: bb.roundsPerTopic,
      currentTrack: bb.currentTrack,
      baselineLocked: bb.baselineLocked,
      bestOpenSota: bb.bestOpenSota,
      champion: bb.champion,
      livingHypothesisRevision: Number(bb.livingHypothesisRevision || 0),
      activeTacticalPivot: bb.activeTacticalPivot || null,
      earlyStopAuthorized: Boolean(bb.earlyStopAuthorized === true),
      openChallenges,
      exhaustedSites,
      siteTracker: bb.siteTracker,
      deadEndCount: Array.isArray(bb.deadEndBlacklist) ? bb.deadEndBlacklist.length : 0,
      deadEndBlacklist: bb.deadEndBlacklist || [],
      evidenceChecklist: bb.evidenceChecklist,
      noveltyStatus: bb.noveltyStatus,
      warnings: bb.warnings || [],
      recommendedNextFocus: bb.recommendedNextFocus,
      explorationAdvisor,
    };
  }

  if (normMode === 'best') {
    return {
      ok: true,
      query: 'best',
      topicId,
      bestOpenSota: bb.bestOpenSota,
      hasChampion: Boolean(bb.champion),
      champion: bb.champion,
    };
  }

  if (normMode === 'blacklist') {
    if (Boolean(allTopics)) {
      const combinedDeadEnds = [...(Array.isArray(portfolio.globalDeadEndBlacklist) ? portfolio.globalDeadEndBlacklist : [])];
      const seenDeadEndKeys = new Set(combinedDeadEnds.map((g) => `${g.topicId}\0${g.roundId}\0${g.reason}`));
      const combinedSkipped = [];
      for (const t of Array.isArray(portfolio.topics) ? portfolio.topics : []) {
        let tBb = t.topicId === topicId ? bb : null;
        if (!tBb) {
          tBb = readJsonPlainOptional(topicMemPath(t.topicId, 'blackboard.json'), 'BLACKBOARD_JSON', 'blackboard.json');
        }
        if (tBb) {
          for (const item of Array.isArray(tBb.deadEndBlacklist) ? tBb.deadEndBlacklist : []) {
            const dk = `${t.topicId}\0${item.roundId}\0${item.reason}`;
            if (!seenDeadEndKeys.has(dk)) {
              seenDeadEndKeys.add(dk);
              combinedDeadEnds.push({ ...item, topicId: t.topicId });
            }
          }
        }
        const tBase = readJsonPlainOptional(topicMemPath(t.topicId, 'baselines.json'), 'BASELINES_JSON', 'baselines.json');
        if (tBase) {
          for (const sk of Array.isArray(tBase.skippedBaselines) ? tBase.skippedBaselines : []) {
            combinedSkipped.push({ topicId: t.topicId, ...(isPlainObject(sk) ? sk : { entry: sk }) });
          }
        }
      }
      return {
        ok: true,
        query: 'blacklist',
        topicId,
        allTopics: true,
        deadEndBlacklist: combinedDeadEnds,
        exhaustedSites,
        skippedBaselines: combinedSkipped,
      };
    }

    const baseData = readJsonPlainOptional(topicMemPath(topicId, 'baselines.json'), 'BASELINES_JSON', 'baselines.json') || {
      skippedBaselines: [],
    };
    return {
      ok: true,
      query: 'blacklist',
      topicId,
      allTopics: false,
      deadEndBlacklist: bb.deadEndBlacklist || [],
      exhaustedSites,
      skippedBaselines: baseData.skippedBaselines || [],
    };
  }

  if (normMode === 'matrix') {
    const baseData = readJsonPlainOptional(topicMemPath(topicId, 'baselines.json'), 'BASELINES_JSON', 'baselines.json') || {
      baselines: [],
      bestOpenSota: null,
    };
    const rounds = readTopicRoundsJsonl(canonicalCwd, topicId);
    return {
      ok: true,
      query: 'matrix',
      topicId,
      primaryMetricKey: baseData.primaryMetricKey || bb.primaryMetricKey || 'primary',
      bestOpenSota: baseData.bestOpenSota,
      baselines: baseData.baselines || [],
      rounds,
      champion: bb.champion,
    };
  }

  if (normMode === 'donors') {
    return {
      ok: true,
      query: 'donors',
      topicId,
      champion: bb.champion,
      complementaryCount: Array.isArray(bb.complementaryArchive) ? bb.complementaryArchive.length : 0,
      complementaryArchive: bb.complementaryArchive || [],
    };
  }

  if (normMode === 'experience') {
    const expPath = experienceBoardFilePath(resolvedCwd, topicId);
    const markdown = fs.existsSync(expPath) ? fs.readFileSync(expPath, 'utf8') : '';
    return {
      ok: true,
      query: 'experience',
      topicId,
      experienceRevision: Number(bb.experienceRevision || 0),
      experienceSha256: bb.experienceSha256 || null,
      markdown,
    };
  }

  if (normMode === 'challenges') {
    const challenges = readTopicChallenges(resolvedCwd, topicId);
    const openChallenges = challenges.filter((c) => String(c.status || '').toUpperCase() === 'OPEN');
    return {
      ok: true,
      query: 'challenges',
      topicId,
      openCount: openChallenges.length,
      totalCount: challenges.length,
      openChallenges,
      challenges,
    };
  }

  // `checklist` (100% legacy compatible when contributionType is unset; adaptive 5-contribution-type bridge when set)
  const cl = bb.evidenceChecklist || {};
  const effectiveContrib = contributionType || bb.contributionType || null;
  const evalRes = evaluateAdaptiveChecklist({
    contributionType: effectiveContrib,
    checklist: cl,
    noveltyStatus: bb.noveltyStatus,
    reproPassed: Boolean(bb.reproPassed),
    champion: bb.champion,
  });

  return {
    ok: true,
    query: 'checklist',
    topicId,
    ...(evalRes.contributionType
      ? { contributionType: evalRes.contributionType, requiredChecks: evalRes.requiredChecks }
      : {}),
    completedRounds: bb.completedRounds,
    roundsPerTopic: bb.roundsPerTopic,
    currentTrack: bb.currentTrack,
    evidenceChecklist: cl,
    noveltyStatus: bb.noveltyStatus,
    reproPassed: Boolean(bb.reproPassed),
    missingItems: evalRes.missingItems,
    readyForSucceeded: evalRes.readyForSucceeded,
  };
}

export function checkNoveltyAudit({
  cwd = process.cwd(),
  topic,
  stage = 'init',
  file,
  status = 'CLEAR',
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const slug = pluginSlug();
  const { project, portfolio } = readOrEnsureProjectAndPortfolio(resolvedCwd, topic || 'T1');
  if (isUserDecisionPending(project)) {
    assertUserGovernanceClear(resolvedCwd, slug);
  }
  const topicId = validateTopicId(topic || portfolio.activeTopic || project.activeTopic || 'T1');

  const normStage = String(stage || 'init').trim().toLowerCase();
  if (!VALID_NOVELTY_STAGES.has(normStage)) {
    throw makeError('INVALID_NOVELTY_STAGE', `--stage must be init, method, or final (got "${stage}").`);
  }
  const normStatus = String(status || 'CLEAR').trim().toUpperCase();
  if (!VALID_NOVELTY_STATUSES.has(normStatus)) {
    throw makeError(
      'INVALID_NOVELTY_STATUS',
      `--status must be CLEAR, OVERLAP_ADDED_BASELINE, or COLLISION_SWITCH (got "${status}").`
    );
  }

  const targetRel = file ? String(file).trim() : `work/literature/novelty-${topicId}.md`;
  const safeFile = resolveInsideWorkspace(resolvedCwd, targetRel, 'novelty file');
  const errors = [];

  if (!fs.existsSync(safeFile.absPath)) {
    return {
      ok: false,
      code: 'NOVELTY_FILE_MISSING',
      topicId,
      stage: normStage,
      status: normStatus,
      file: safeFile.relPosix,
      errors: [`Novelty synthesis file "${safeFile.relPosix}" does not exist on disk.`],
    };
  }

  let content = '';
  try {
    const lst = fs.lstatSync(safeFile.absPath);
    if (lst.isSymbolicLink() || !lst.isFile() || lst.size === 0) {
      errors.push(`Novelty file "${safeFile.relPosix}" is empty or a symbolic link.`);
    } else {
      content = fs.readFileSync(safeFile.absPath, 'utf8');
    }
  } catch {
    errors.push(`Unable to read novelty file "${safeFile.relPosix}".`);
  }

  if (content.trim().length < 80) {
    errors.push(`Novelty file "${safeFile.relPosix}" is too short (${content.trim().length} chars) — rubber-stamp stubs are rejected.`);
  }

  // 1. De-jargoned 4-Element Structural Decomposition check
  const missingElements = [];
  if (!/(?:输入统计|统计量|输入特征|观测信号|观测输入|input\s*stat|input\s*signal|input\s*dist|workload\s*stat|feature\s*stat)/i.test(content)) {
    missingElements.push('input-statistic (输入统计量)');
  }
  if (!/(?:原语|数据结构|数学操作|算子|计算原语|primitive|operator|data\s*structure|sketch|queue|hash|tree|matrix|kernel)/i.test(content)) {
    missingElements.push('primitive (底层原语)');
  }
  if (!/(?:位点|作用位置|挂载层|切入层|干预位置|intervention\s*site|hook\s*point|\bsite\b|\blayer\b)/i.test(content)) {
    missingElements.push('site (具体作用位点)');
  }
  if (!/(?:退化|失效边界|边界条件|极端情况|极端场景|degenerat|boundary|failure\s*mode|worst[-\s]*case|edge\s*case)/i.test(content)) {
    missingElements.push('degeneration-boundary (退化边界)');
  }
  if (missingElements.length > 0) {
    errors.push(`Missing de-jargoned 4-element decomposition fields: ${missingElements.join(', ')}.`);
  }

  // 2. Multi-channel search record including forward Citing-Graph filtering
  const hasCitingGraph =
    /(?:施引|正向引用|引用图谱|被引文献|citing\s*papers?|citation\s*graph|forward\s*cit|cited\s*by)/i.test(content);
  const channelHits = [
    /(?:标准术语|领域术语|domain\s*term|channel\s*1|通道\s*[1一①])/i,
    /(?:原语检索|数学原语|primitive\s*search|channel\s*2|通道\s*[2二②])/i,
    /(?:教材|经典理论|textbook|classic|channel\s*3|通道\s*[3三③])/i,
    /(?:arxiv|openreview|github|近半年|preprint|channel\s*4|通道\s*[4四④])/i,
    hasCitingGraph ? /.+/ : /$^/,
  ].filter((re) => re.test(content)).length;

  if (!hasCitingGraph || channelHits < 2) {
    errors.push(
      'Missing multi-channel retrieval logs or mandatory SOTA forward citing-papers graph filtering (施引图谱过滤).'
    );
  }

  // 3. Concrete literature citation identifier (`arXiv`, `DOI`, `http(s)`, or `Venue 20XX`)
  const hasRealCitation =
    /\barxiv\s*[:/]\s*\d{4}\.\d{4,5}/i.test(content) ||
    /\b10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i.test(content) ||
    /https?:\/\/[a-z0-9.-]+\.[a-z]{2,}\/[^\s)]+/i.test(content) ||
    /\b(?:OSDI|SOSP|NSDI|SIGMOD|VLDB|FAST|EuroSys|ASPLOS|ISCA|MICRO|PLDI|POPL|OOPSLA|ICSE|FSE|ASE|CCS|USENIX|NDSS|NeurIPS|ICML|ICLR|CVPR|ACL|EMNLP|KDD|AAAI|STOC|FOCS|SODA|CHI|UIST)[\s'’-]*20\d{2}\b/i.test(
      content
    );
  const hasPlaceholderCitation = /\barxiv\s*:\s*x{4}\.x{4,5}\b/i.test(content);
  if (!hasRealCitation || hasPlaceholderCitation) {
    errors.push(
      'Missing concrete literature identifiers (must cite verifiable arXiv IDs, DOIs, URLs, or Conference+Year records).'
    );
  }

  if (errors.length > 0) {
    return {
      ok: false,
      code: 'NOVELTY_RUBBER_STAMP_REJECTED',
      topicId,
      stage: normStage,
      status: normStatus,
      file: safeFile.relPosix,
      errors,
    };
  }

  const bbPath = blackboardFilePath(resolvedCwd, topicId);
  if (!fs.existsSync(bbPath)) {
    memoryAddTopic({ cwd: resolvedCwd, topic: topicId });
  }
  const bb = readJsonPlainOrThrow(bbPath, 'BLACKBOARD_JSON', 'blackboard.json');
  const now = new Date().toISOString();
  const prevNov = isPlainObject(bb.noveltyStatus) ? bb.noveltyStatus : {};
  bb.noveltyStatus = {
    init: normStage === 'init' ? normStatus : prevNov.init ?? null,
    method: normStage === 'method' ? normStatus : prevNov.method ?? null,
    final: normStage === 'final' ? normStatus : prevNov.final ?? null,
    latest: normStatus,
    latestStage: normStage,
    file: safeFile.relPosix,
    updatedAt: now,
  };
  bb.updatedAt = now;
  atomicWriteJson(bbPath, bb);

  let decRes = null;
  if (normStatus === 'COLLISION_SWITCH' || normStatus === 'OVERLAP_ADDED_BASELINE') {
    if (!consumeApprovedDecisionToken({ cwd: resolvedCwd, kind: 'NOVELTY_COLLISION', topicId, slug })) {
      decRes = requestOrRecordDecision({
        cwd: resolvedCwd,
        kind: 'NOVELTY_COLLISION',
        topicId,
        title:
          normStatus === 'COLLISION_SWITCH'
            ? `文献查重检出路线撞车 (${topicId})`
            : `文献查重检出局部重叠需增补基线 (${topicId})`,
        originalPlan: `按课题 ${topicId} 原定核心切口与基线清单推进`,
        empiricalFinding:
          normStatus === 'COLLISION_SWITCH'
            ? '多通道查重与施引图谱检出核心思路已被近期论文覆盖，需调整切口或切换备选题'
            : '检出高相关近期开源工作存在局部机制重叠，需增补为新对比基线并明确差异',
        evidenceRefs: [safeFile.relPosix],
        allowDuringKickoff: true,
      });
    }
  }

  return {
    ok: true,
    topicId,
    stage: normStage,
    status: normStatus,
    file: safeFile.relPosix,
    noveltyStatus: bb.noveltyStatus,
    ...(decRes
      ? {
          decisionId: decRes.decisionId,
          decisionStatus: decRes.status,
          userDecisionRequired: Boolean(decRes.userDecisionRequired),
          pendingUserDecision: decRes.pendingUserDecision || null,
          briefPath: DECISION_BRIEF_REL_PATH,
        }
      : {}),
  };
}

function isForbiddenPaperKitHeadingTitle(rawTitle) {
  let s = String(rawTitle || '')
    .replace(/\s+#+\s*$/, '')
    .replace(/[*_`~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return false;
  s = s
    .replace(
      /^(?:(?:part|section|chapter|sec\.?|第)\s*[0-9一二三四五六七八九十百IVXLCDM]+(?:\.[0-9]+)*\s*[章节部分篇.、:：)—–-]*\s*|(?:[([（【]?\s*[0-9IVXLCDM]+(?:\.[0-9]+)*\s*[)\]）】.、:：)—–-]+)\s*)/i,
      ''
    )
    .trim();
  if (!s) return false;

  if (
    /^(?:abstract|introduction|background\s+and\s+motivation|related\s+works?|literature\s+reviews?|prior\s+works?)(?:\s*$|(?:\s*(?:and|&|\+|\/|:|—|--|-|\(|\[|，|：))|\s+(?:motivation|background|overview|survey|summary|preliminaries)\b)/i.test(
      s
    )
  ) {
    return true;
  }
  if (/^(?:摘要|引言|绪论|研究背景|相关工作|文献综述|国内外研究现状)(?:\s*$|(?:与|和|及|综述|概述|回顾|背景|[（([/|:：—–-]))/i.test(s)) {
    return true;
  }
  return false;
}

function inspectPaperKitDraftStructure(absPath, relPosix) {
  const issues = [];
  const raw = fs.readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  const nonFenceLines = [];

  let inFence = false;
  let fenceChar = '';
  let openFenceLen = 0;
  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i];
    const lineNo = i + 1;
    const fenceInfo = parseCommonMarkFenceLine(lineText);
    if (!inFence && fenceInfo && fenceInfo.canOpen) {
      inFence = true;
      fenceChar = fenceInfo.ch;
      openFenceLen = fenceInfo.len;
      continue;
    }
    if (inFence && fenceInfo && fenceInfo.ch === fenceChar && fenceInfo.len >= openFenceLen && fenceInfo.canClose) {
      inFence = false;
      fenceChar = '';
      openFenceLen = 0;
      continue;
    }
    if (inFence) continue;

    nonFenceLines.push({ lineNo, text: lineText });

    // 1. ATX headings (`#` .. `######`)
    const atxMatch = /^\s{0,3}#{1,6}(?:\s+|$)(.*)$/.exec(lineText);
    if (atxMatch && isForbiddenPaperKitHeadingTitle(atxMatch[1])) {
      issues.push({
        file: relPosix,
        rule: 'FORBIDDEN_PAPER_KIT_SECTION',
        line: lineNo,
        heading: lineText.trim(),
        detail: `"${relPosix}:${lineNo}" contains forbidden standalone boilerplate section "${lineText.trim()}" (paper-kit draft must omit Introduction / Related Work / Abstract and write ONLY Method + Experiments & Conclusion).`,
      });
      continue;
    }

    // 2. Setext underlined headings (`Heading\n===` or `Heading\n---`)
    if (/^\s{0,3}(?:={3,}|-{3,})\s*$/.test(lineText) && nonFenceLines.length >= 2) {
      const prev = nonFenceLines[nonFenceLines.length - 2];
      if (prev.lineNo === lineNo - 1 && prev.text.trim() && !/^\s{0,3}(?:[-*+]\s|>\s|\|)/.test(prev.text)) {
        if (isForbiddenPaperKitHeadingTitle(prev.text)) {
          issues.push({
            file: relPosix,
            rule: 'FORBIDDEN_PAPER_KIT_SECTION',
            line: prev.lineNo,
            heading: prev.text.trim(),
            detail: `"${relPosix}:${prev.lineNo}" contains forbidden standalone Setext boilerplate section "${prev.text.trim()}" (paper-kit draft must omit Introduction / Related Work / Abstract and write ONLY Method + Experiments & Conclusion).`,
          });
        }
      }
    }
  }

  const prose = nonFenceLines.map((x) => x.text).join('\n');
  const hasMethodHeading = /^\s{0,3}#{1,6}\s+.*(?:方法|Method|Methodology|Proposed|Approach|形式化|核心机制|假说)/im.test(prose);
  const hasExperimentsHeading = /^\s{0,3}#{1,6}\s+.*(?:实验|Experiment|Evaluation|Empirical|结果分析|实证|Results)/im.test(prose);
  const hasConclusionAnchor = /(?:结论|Conclusion|Takeaways?)/i.test(prose);

  if (!hasMethodHeading || !hasExperimentsHeading || !hasConclusionAnchor) {
    const missingParts = [];
    if (!hasMethodHeading) missingParts.push('Method (方法描述)');
    if (!hasExperimentsHeading) missingParts.push('Experiments (实验与结果分析)');
    if (!hasConclusionAnchor) missingParts.push('Conclusion (核心结论)');
    issues.push({
      file: relPosix,
      rule: 'MISSING_DRAFT_REQUIRED_SECTION',
      line: 1,
      detail: `"${relPosix}" is missing required core sections: ${missingParts.join(', ')}.`,
    });
  }

  const missingPillars = [];
  if (!/(?:支撑依据|实证依据|证据支撑|Supporting\s+Evidence|\bEvidence\b)/i.test(prose)) {
    missingPillars.push('支撑依据 (Evidence)');
  }
  if (!/(?:适用条件|成立边界|适用边界|有效性边界|Applicable\s+Conditions|Validity\s+Threats)/i.test(prose)) {
    missingPillars.push('适用条件 (Applicable Conditions)');
  }
  if (!/(?:未决问题|开放问题|后续验证|Open\s+Questions|Open\s+Problems)/i.test(prose)) {
    missingPillars.push('未决问题 (Open Questions)');
  }
  if (missingPillars.length > 0) {
    issues.push({
      file: relPosix,
      rule: 'MISSING_CONCLUSION_PILLARS',
      line: 1,
      detail: `"${relPosix}" conclusion is missing mandatory 3-pillar elements: ${missingPillars.join(', ')}.`,
    });
  }

  return issues;
}

export function initHumanDocs({
  cwd = process.cwd(),
  topic = '',
} = {}) {
  const slug = pluginSlug();
  const resolvedCwd = path.resolve(cwd);
  fs.mkdirSync(resolvedCwd, { recursive: true });

  const projState = readProjectConfig(resolvedCwd, slug);
  if (projState.exists && projState.corrupt) {
    throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
  }
  const project = projState.project || null;
  const effectiveMode = project?.mode || 'greenfield';
  const csDomain = project?.csDomain || 'general-cs';
  const mountedReadOnlyPaths = Array.isArray(project?.mountedReadOnlyPaths) ? project.mountedReadOnlyPaths : [];
  const roundsPerTopic = Number(project?.roundsPerTopic || 10);

  const createdFiles = [];
  const existingFiles = [];

  if (effectiveMode !== 'fast-track') {
    const dpRel = 'work/data/DATA_PROFILE.md';
    const dpAbs = path.join(resolvedCwd, 'work', 'data', 'DATA_PROFILE.md');
    const dpStat = safeLstat(dpAbs);
    if (dpStat) {
      if (dpStat.isSymbolicLink() || !dpStat.isFile()) {
        throw makeError('SYMLINK_FORBIDDEN_IN_DOCS', `Human report "${dpRel}" cannot be a symbolic link or non-file.`);
      }
      existingFiles.push(dpRel);
    } else {
      fs.mkdirSync(path.dirname(dpAbs), { recursive: true });
      fs.writeFileSync(
        dpAbs,
        renderInitialDataProfileMd({ mode: effectiveMode, csDomain, mountedReadOnlyPaths }),
        'utf8'
      );
      createdFiles.push(dpRel);
    }
  }

  const targetTopics = [];
  if (topic && String(topic).trim()) {
    targetTopics.push(validateTopicId(topic));
  } else if (project?.activeTopic) {
    targetTopics.push(validateTopicId(project.activeTopic));
  }

  for (const tId of targetTopics) {
    const relTopicMd = `work/topics/${tId}/TOPIC.md`;
    const absTopicMd = path.join(resolvedCwd, 'work', 'topics', tId, 'TOPIC.md');
    const tStat = safeLstat(absTopicMd);
    if (tStat) {
      if (tStat.isSymbolicLink() || !tStat.isFile()) {
        throw makeError('SYMLINK_FORBIDDEN_IN_DOCS', `Human report "${relTopicMd}" cannot be a symbolic link or non-file.`);
      }
      existingFiles.push(relTopicMd);
    } else {
      fs.mkdirSync(path.join(resolvedCwd, 'work', 'topics', tId, 'rounds'), { recursive: true });
      fs.writeFileSync(
        absTopicMd,
        renderInitialTopicMd({ topicId: tId, title: `Topic ${tId}`, roundsPerTopic }),
        'utf8'
      );
      createdFiles.push(relTopicMd);
    }
  }

  return {
    ok: true,
    mode: effectiveMode,
    createdFiles,
    existingFiles,
  };
}

export function checkHumanDocs({
  cwd = process.cwd(),
  topic = '',
  requireTopicDoc = true,
  checkDeliverables = true,
  requirePaperKit = false,
  requirePaperDraft = false,
  requireDataProfile = false,
  requireRetroReport = false,
  targetFile = '',
} = {}) {
  const slug = pluginSlug();
  const resolvedCwd = path.resolve(cwd);
  const violations = [];
  const checkedFiles = [];
  const pushDocSymlink = (relPosix) => {
    if (violations.some((v) => v.file === relPosix && v.rule === 'SYMLINK_FORBIDDEN_IN_DOCS')) {
      return;
    }
    violations.push({
      file: relPosix,
      rule: 'SYMLINK_FORBIDDEN_IN_DOCS',
      line: 1,
      detail: `Human report path "${relPosix}" cannot be a symbolic link or directory junction.`,
    });
  };

  const workStat = safeLstat(path.join(resolvedCwd, 'work'));
  if (workStat && workStat.isSymbolicLink()) {
    pushDocSymlink('work');
    return { ok: false, checkedFiles, violationCount: violations.length, violations };
  }

  const projState = readProjectConfig(resolvedCwd, slug);
  if (projState.exists && projState.corrupt) {
    violations.push({
      file: `.${slug}/project.json`,
      rule: 'CORRUPT_PROJECT_JSON',
      line: 1,
      detail: projState.reason,
    });
  }
  const isFastTrack = projState.exists && !projState.corrupt && projState.project?.mode === 'fast-track';

  // v1.2 `work/data/DATA_PROFILE.md` <=80-line, <=8-line code block, zero-jargon & anti-symlink check
  if (!isFastTrack || Boolean(requireDataProfile)) {
    const dataDirStat = safeLstat(path.join(resolvedCwd, 'work', 'data'));
    if (dataDirStat && dataDirStat.isSymbolicLink()) {
      pushDocSymlink('work/data');
    } else {
      const dpRel = 'work/data/DATA_PROFILE.md';
      const dpAbs = path.join(resolvedCwd, 'work', 'data', 'DATA_PROFILE.md');
      const dpStat = safeLstat(dpAbs);
      if (dpStat) {
        if (dpStat.isSymbolicLink()) {
          pushDocSymlink(dpRel);
        } else if (dpStat.isFile()) {
          checkedFiles.push(dpRel);
          violations.push(...inspectSingleHumanMarkdown(dpAbs, dpRel, 80, 8));
        }
      } else if (Boolean(requireDataProfile)) {
        violations.push({
          file: dpRel,
          rule: 'MISSING_DATA_PROFILE',
          line: 1,
          detail: `Required human data profile "${dpRel}" was not found on disk.`,
        });
      }
    }
  }

  const portfolioMd = path.join(resolvedCwd, 'work', 'PORTFOLIO.md');
  const portStat = safeLstat(portfolioMd);
  if (portStat) {
    if (portStat.isSymbolicLink()) {
      pushDocSymlink('work/PORTFOLIO.md');
    } else if (portStat.isFile()) {
      checkedFiles.push('work/PORTFOLIO.md');
      violations.push(...inspectSingleHumanMarkdown(portfolioMd, 'work/PORTFOLIO.md', 80, 8));
    }
  }

  let canonicalDocRoot = resolvedCwd;
  try {
    canonicalDocRoot = resolveCanonicalProjectRoot(resolvedCwd, slug);
  } catch {
    canonicalDocRoot = resolvedCwd;
  }
  const localBriefMd = path.join(resolvedCwd, 'work', 'plan', 'DECISION_BRIEF.md');
  const mainBriefMd = path.join(canonicalDocRoot, 'work', 'plan', 'DECISION_BRIEF.md');
  const localBriefStat = safeLstat(localBriefMd);
  const decisionBriefMd = localBriefStat ? localBriefMd : mainBriefMd;
  const decisionBriefStat = localBriefStat || (canonicalDocRoot !== resolvedCwd ? safeLstat(mainBriefMd) : null);
  if (decisionBriefStat) {
    if (decisionBriefStat.isSymbolicLink()) {
      pushDocSymlink(DECISION_BRIEF_REL_PATH);
    } else if (decisionBriefStat.isFile()) {
      checkedFiles.push(DECISION_BRIEF_REL_PATH);
      violations.push(
        ...inspectSingleHumanMarkdown(
          decisionBriefMd,
          DECISION_BRIEF_REL_PATH,
          DECISION_BRIEF_MAX_LINES,
          DECISION_BRIEF_MAX_CODE_LINES
        )
      );
    }
  }

  const normTargetFile = String(targetFile || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^(?:\.\/)+/, '');
  const mustHaveRetroReport = Boolean(requireRetroReport) || normTargetFile === RETRO_REPORT_REL_PATH;
  const localRetroMd = path.join(resolvedCwd, 'work', 'plan', 'RETRO_REPORT.md');
  const mainRetroMd = path.join(canonicalDocRoot, 'work', 'plan', 'RETRO_REPORT.md');
  const localRetroStat = safeLstat(localRetroMd);
  const retroReportMd = localRetroStat ? localRetroMd : mainRetroMd;
  const retroReportStat = localRetroStat || (canonicalDocRoot !== resolvedCwd ? safeLstat(mainRetroMd) : null);
  if (retroReportStat) {
    if (retroReportStat.isSymbolicLink()) {
      pushDocSymlink(RETRO_REPORT_REL_PATH);
    } else if (retroReportStat.isFile()) {
      checkedFiles.push(RETRO_REPORT_REL_PATH);
      violations.push(
        ...inspectSingleHumanMarkdown(
          retroReportMd,
          RETRO_REPORT_REL_PATH,
          RETRO_REPORT_MAX_LINES,
          RETRO_REPORT_MAX_CODE_LINES
        )
      );
      const retroLines = fs.readFileSync(retroReportMd, 'utf8').replace(/\r\n/g, '\n').split('\n');
      for (let i = 0; i < retroLines.length; i++) {
        for (const re of RETRO_EXTRA_JARGON_PATTERNS) {
          const jm = re.exec(retroLines[i]);
          if (jm) {
            violations.push({
              file: RETRO_REPORT_REL_PATH,
              rule: 'MACHINE_JARGON_FORBIDDEN',
              term: jm[0],
              line: i + 1,
              detail: `"${RETRO_REPORT_REL_PATH}:${i + 1}" contains forbidden internal retro jargon "${jm[0]}".`,
            });
          }
        }
      }
    }
  } else if (mustHaveRetroReport) {
    violations.push({
      file: RETRO_REPORT_REL_PATH,
      rule: 'MISSING_RETRO_REPORT',
      line: 1,
      detail: `Required experience retro report "${RETRO_REPORT_REL_PATH}" was not found on disk.`,
    });
  }

  const topicsRoot = path.join(resolvedCwd, 'work', 'topics');
  const topicsRootStat = safeLstat(topicsRoot);
  if (topicsRootStat && topicsRootStat.isSymbolicLink()) {
    pushDocSymlink('work/topics');
    return { ok: false, checkedFiles, violationCount: violations.length, violations };
  }

  const topicIds = [];
  if (topic && String(topic).trim()) {
    topicIds.push(validateTopicId(topic));
  } else if (topicsRootStat && topicsRootStat.isDirectory()) {
    for (const entry of fs.readdirSync(topicsRoot, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) {
        pushDocSymlink(`work/topics/${entry.name}`);
      } else if (entry.isDirectory()) {
        topicIds.push(entry.name);
      }
    }
  }

  for (const tId of topicIds) {
    const topicDir = path.join(resolvedCwd, 'work', 'topics', tId);
    const topicDirStat = safeLstat(topicDir);
    if (topicDirStat && topicDirStat.isSymbolicLink()) {
      pushDocSymlink(`work/topics/${tId}`);
      continue;
    }

    const topicMd = path.join(topicDir, 'TOPIC.md');
    const relTopicMd = `work/topics/${tId}/TOPIC.md`;
    const topicMdStat = safeLstat(topicMd);
    if (topicMdStat) {
      if (topicMdStat.isSymbolicLink()) {
        pushDocSymlink(relTopicMd);
      } else if (topicMdStat.isFile()) {
        checkedFiles.push(relTopicMd);
        violations.push(...inspectSingleHumanMarkdown(topicMd, relTopicMd, 100, 8));
      }
    } else if (Boolean(requireTopicDoc) && topic && String(topic).trim()) {
      violations.push({
        file: relTopicMd,
        rule: 'MISSING_TOPIC_DOC',
        line: 1,
        detail: `Required human report "${relTopicMd}" was not found on disk.`,
      });
    }

    const roundsDir = path.join(topicDir, 'rounds');
    const roundsDirStat = safeLstat(roundsDir);
    if (roundsDirStat) {
      if (roundsDirStat.isSymbolicLink()) {
        pushDocSymlink(`work/topics/${tId}/rounds`);
      } else if (roundsDirStat.isDirectory()) {
        const roundEntries = fs
          .readdirSync(roundsDir, { withFileTypes: true })
          .sort((a, b) => a.name.localeCompare(b.name));
        for (const rf of roundEntries) {
          const absRf = path.join(roundsDir, rf.name);
          const relRf = `work/topics/${tId}/rounds/${rf.name}`;
          if (rf.isSymbolicLink()) {
            pushDocSymlink(relRf);
          } else if (rf.isFile() && /^round-.*\.md$/i.test(rf.name)) {
            checkedFiles.push(relRf);
            violations.push(...inspectSingleHumanMarkdown(absRf, relRf, 100, 8));
          }
        }
      }
    }
  }

  // v1.2 Deliverables & `work/deliverables/paper-kit/` 4-Component + Focused 2-Chapter Draft Gate
  if (checkDeliverables !== false) {
    const delivRoot = path.join(resolvedCwd, 'work', 'deliverables');
    const delivStat = safeLstat(delivRoot);
    if (delivStat && delivStat.isSymbolicLink()) {
      pushDocSymlink('work/deliverables');
    } else if (delivStat && delivStat.isDirectory()) {
      walkWorkspaceSubtree(delivRoot, 'work/deliverables', (entry, full, rel) => {
        if (entry.isSymbolicLink()) {
          pushDocSymlink(rel);
          return;
        }
        if (entry.isFile() && /\.md$/i.test(entry.name)) {
          checkedFiles.push(rel);
          // Lift 100-line & 8-line code block caps on deliverables while enforcing zero machine jargon & closed fences
          violations.push(...inspectSingleHumanMarkdown(full, rel, Infinity, Infinity));
        }
      });
    }

    const pkRel = 'work/deliverables/paper-kit';
    const pkAbs = path.join(resolvedCwd, 'work', 'deliverables', 'paper-kit');
    const pkStat = safeLstat(pkAbs);
    const pkEntries = pkStat && !pkStat.isSymbolicLink() && pkStat.isDirectory() ? fs.readdirSync(pkAbs) : [];
    const isLineageStagingOnly =
      !Boolean(requirePaperKit) &&
      !Boolean(requirePaperDraft) &&
      pkEntries.length === 1 &&
      pkEntries[0] === 'results' &&
      fs.existsSync(path.join(pkAbs, 'results', 'evolution_series.json'));
    if (pkStat && pkStat.isSymbolicLink()) {
      pushDocSymlink(pkRel);
    } else if (Boolean(requirePaperKit) || Boolean(requirePaperDraft) || (pkStat && pkStat.isDirectory() && !isLineageStagingOnly)) {
      if (!pkStat || !pkStat.isDirectory()) {
        violations.push({
          file: pkRel,
          rule: 'MISSING_PAPER_KIT_COMPONENT',
          line: 1,
          detail: `Required paper-kit directory "${pkRel}/" does not exist on disk.`,
        });
      } else {
        for (const reqDir of ['code', 'results']) {
          const subAbs = path.join(pkAbs, reqDir);
          const subRel = `${pkRel}/${reqDir}`;
          const subStat = safeLstat(subAbs);
          if (!subStat) {
            violations.push({
              file: subRel,
              rule: 'MISSING_PAPER_KIT_COMPONENT',
              line: 1,
              detail: `Missing required paper-kit directory "${subRel}/".`,
            });
          } else if (subStat.isSymbolicLink()) {
            pushDocSymlink(subRel);
          } else if (!subStat.isDirectory() || !hasNonEmptyArtifact(subAbs)) {
            violations.push({
              file: subRel,
              rule: 'MISSING_PAPER_KIT_COMPONENT',
              line: 1,
              detail: `Required paper-kit directory "${subRel}/" must contain at least one non-empty file.`,
            });
          }
        }

        const resultsDirAbs = path.join(pkAbs, 'results');
        const resultsDirStat = safeLstat(resultsDirAbs);
        if (Boolean(requirePaperKit) && resultsDirStat && !resultsDirStat.isSymbolicLink() && resultsDirStat.isDirectory()) {
          const exploreAbs = path.join(resultsDirAbs, 'explore.html');
          const exploreRel = `${pkRel}/results/explore.html`;
          let exploreStat = safeLstat(exploreAbs);
          const rawCallerRole =
            typeof process.env.EUREKA_SWARM_ROLE === 'string'
              ? process.env.EUREKA_SWARM_ROLE.trim().replace(/^@+/, '').replace(/-\d+$/, '')
              : '';
          const canSynthesizeDeliverables =
            !rawCallerRole || /^(?:res-synthesizer|res-specialist|coordinator|user-liaison)$/i.test(rawCallerRole);
          if (!exploreStat && canSynthesizeDeliverables) {
            try {
              buildProjectPortal({
                cwd: resolvedCwd,
                includeDeliverables: true,
                focusTopic: topic ? String(topic).trim() : '',
              });
            } catch {
              /* fall through to strict exploreStat enforcement below */
            }
            exploreStat = safeLstat(exploreAbs);
          }
          if (!exploreStat) {
            violations.push({
              file: exploreRel,
              rule: 'MISSING_PAPER_KIT_COMPONENT',
              line: 1,
              detail: `Missing required offline interactive experiment explorer "${exploreRel}".`,
            });
          } else if (exploreStat.isSymbolicLink()) {
            pushDocSymlink(exploreRel);
          } else if (!exploreStat.isFile() || exploreStat.size === 0) {
            violations.push({
              file: exploreRel,
              rule: 'MISSING_PAPER_KIT_COMPONENT',
              line: 1,
              detail: `"${exploreRel}" must be a non-empty regular file.`,
            });
          }
        }

        const manifestAbs = path.join(pkAbs, 'MANIFEST.md');
        const manifestRel = `${pkRel}/MANIFEST.md`;
        const manifestStat = safeLstat(manifestAbs);
        if (!manifestStat) {
          violations.push({
            file: manifestRel,
            rule: 'MISSING_PAPER_KIT_COMPONENT',
            line: 1,
            detail: `Missing required evidence mapping manifest "${manifestRel}".`,
          });
        } else if (manifestStat.isSymbolicLink()) {
          pushDocSymlink(manifestRel);
        } else if (!manifestStat.isFile() || manifestStat.size === 0) {
          violations.push({
            file: manifestRel,
            rule: 'MISSING_PAPER_KIT_COMPONENT',
            line: 1,
            detail: `"${manifestRel}" must be a non-empty regular file.`,
          });
        }

        const refsAbs = path.join(pkAbs, 'refs.bib');
        const refsRel = `${pkRel}/refs.bib`;
        const refsStat = safeLstat(refsAbs);
        if (!refsStat) {
          violations.push({
            file: refsRel,
            rule: 'MISSING_PAPER_KIT_COMPONENT',
            line: 1,
            detail: `Missing required bibliography file "${refsRel}".`,
          });
        } else if (refsStat.isSymbolicLink()) {
          pushDocSymlink(refsRel);
        } else if (!refsStat.isFile() || refsStat.size === 0) {
          violations.push({
            file: refsRel,
            rule: 'MISSING_PAPER_KIT_COMPONENT',
            line: 1,
            detail: `"${refsRel}" must be a non-empty regular file.`,
          });
        }

        const draftAbs = path.join(pkAbs, 'method_and_experiments_draft.md');
        const draftRel = `${pkRel}/method_and_experiments_draft.md`;
        const draftStat = safeLstat(draftAbs);
        if (!draftStat) {
          if (Boolean(requirePaperDraft)) {
            violations.push({
              file: draftRel,
              rule: 'MISSING_PAPER_KIT_COMPONENT',
              line: 1,
              detail: `Missing required core draft "${draftRel}".`,
            });
          }
        } else if (draftStat.isSymbolicLink()) {
          pushDocSymlink(draftRel);
        } else if (!draftStat.isFile() || draftStat.size === 0) {
          violations.push({
            file: draftRel,
            rule: 'MISSING_PAPER_KIT_COMPONENT',
            line: 1,
            detail: `"${draftRel}" must be a non-empty regular file.`,
          });
        } else {
          violations.push(...inspectPaperKitDraftStructure(draftAbs, draftRel));
        }
      }
    }
  }

  return {
    ok: violations.length === 0,
    checkedFiles,
    violationCount: violations.length,
    violations,
  };
}

const KNOWN_CLI_BOOLEAN_FLAGS = new Set([
  'json',
  'force',
  'strict',
  'all-topics',
  'promote-next',
  'external-blocker',
  'deliverables',
  'paper-kit',
  'with-paper-draft',
  'require-paper-draft',
  'data-profile',
  'per-sample-envelope',
  'prune',
  'require-kickoff',
  'auto-approve-kickoff',
  'sanity-checked',
  'sanity',
  'q1-impl-clean',
  'q2-fairness-checked',
  'q3-sunk-cost-checked',
  'q1',
  'q2',
  'q3',
  'reopen-kickoff',
  'substituted',
  'transfer',
  'auto',
  'to-plugin',
  'retro-report',
  'disable',
  'rotate-token',
  'no-deliverables',
  'no-web-sync',
]);

const KNOWN_POSITIONAL_CMDS = new Set([
  'init',
  'project-init',
  'kickoff',
  'decision',
  'retro',
  'portal',
  'layout-check',
  'evolution',
  'memory',
  'novelty-check',
  'doc',
  'budget',
  'smoke-gate',
  'schedule-approve',
  'slot-release',
  'queue-status',
  'ledger',
  'cache',
]);

const KNOWN_POSITIONAL_SUBS = new Set([
  'status',
  'approve',
  'request',
  'policy',
  'propose',
  'freeze-matrix',
  'challenge',
  'audit-challenge',
  'init',
  'add-topic',
  'lock-baselines',
  'record-round',
  'conclude-topic',
  'query',
  'replay',
  'export-lineage',
  'check-novelty',
  'check',
  'consume',
  'append',
  'summary',
  'fingerprint',
  'lookup',
  'record-success',
  'record-failure',
  'tree',
  'harvest',
  'validate',
  'apply',
  'vote',
  'rollback',
  'export',
  'import',
  'promote',
  'host-config',
  'config',
  'build',
  'serve',
]);

function parseCliPositionalsAndFlags(argv) {
  const positionals = [];
  const flagTokens = [];
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (typeof tok === 'string' && tok.startsWith('--')) {
      const eqIdx = tok.indexOf('=');
      if (eqIdx > 2) {
        flagTokens.push(tok.slice(0, eqIdx), tok.slice(eqIdx + 1));
        continue;
      }
      const key = tok.slice(2);
      const next = argv[i + 1];
      flagTokens.push(tok);
      const isUpcomingPositional =
        next !== undefined &&
        ((positionals.length === 0 && KNOWN_POSITIONAL_CMDS.has(next)) ||
          (positionals.length === 1 && KNOWN_POSITIONAL_SUBS.has(next)) ||
          (positionals.length === 2 &&
            positionals[0] === 'memory' &&
            positionals[1] === 'query' &&
            VALID_MEMORY_QUERIES.has(next.toLowerCase())));
      if (
        next !== undefined &&
        !next.startsWith('--') &&
        (!KNOWN_CLI_BOOLEAN_FLAGS.has(key) || /^(?:true|false|1|0|yes|no)$/i.test(next) || !isUpcomingPositional)
      ) {
        flagTokens.push(next);
        i++;
      }
    } else if (typeof tok === 'string') {
      positionals.push(tok);
    }
  }
  return { positionals, flags: parseSafeFlags(flagTokens) };
}

const isMain = isDirectExecution(import.meta.filename);
if (isMain) {
  const { positionals, flags } = parseCliPositionalsAndFlags(process.argv.slice(2));
  const [cmd, sub, arg3] = positionals;
  let asJson = flags.json === true || /^(?:true|1|yes)$/i.test(String(flags.json ?? ''));
  const cwd = flags.cwd ? String(flags.cwd) : process.cwd();

  try {
    asJson = parseStrictBoolean(flags.json, 'json', false);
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
        maxActiveSlots: flags['max-active-slots'] ?? 2,
        minSignificantDelta: flags['min-delta'] ?? 0.005,
        diminishingReturnsLimit: flags['diminishing-limit'] ?? 3,
        overwrite: parseStrictBoolean(flags.force, 'force', false),
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `LEDGER_INIT: ${res.budgetPath}`);
    } else if (cmd === 'project-init') {
      const res = initProjectWorkspace({
        cwd,
        mode: flags.mode || 'auto',
        csDomain: flags.domain || 'general-cs',
        preset: flags.preset || 'standard',
        entryType: flags.entry || 'C',
        roundsPerTopic: flags['rounds-per-topic'] ?? 10,
        mountPaths: flags['mount-paths'] || '',
        mountData: flags['mount-data'] || '',
        mountCode: flags['mount-code'] || '',
        topic: flags.topic || 'T1',
        topics: flags.topics || '',
        title: flags.title || 'Primary Research Topic',
        maxRounds: flags['max-rounds'],
        maxGpuHours: flags['max-gpu-hours'] ?? 8,
        maxWallMinutes: flags['max-wall-minutes'] ?? 240,
        maxApiUsd: flags['max-api-usd'] ?? 20,
        maxTokens: flags['max-tokens'] ?? 2000000,
        maxActiveSlots: flags['max-active-slots'] ?? 2,
        minSignificantDelta: flags['min-delta'] ?? 0.005,
        diminishingReturnsLimit: flags['diminishing-limit'] ?? 0,
        requireKickoff: flags['require-kickoff'],
        kickoffGate: flags['kickoff-gate'] || '',
        autoApproveKickoff: flags['auto-approve-kickoff'],
        interactionMode: flags['interaction-mode'] || 'autonomous',
        retroMode: flags['retro-mode'] || '',
        force: parseStrictBoolean(flags.force, 'force', false),
      });
      promoteRecentWorkspaceStickySession(cwd, { source: 'ledger:project-init' });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `PROJECT_INIT: mode=${res.mode} interactionMode=${res.interactionMode} retroMode=${res.retroMode} domain=${res.csDomain} activeTopic=${res.activeTopic} kickoffApproved=${res.project.kickoffApproved} (${res.projectPath})`
      );
    } else if (cmd === 'decision' && (sub === 'status' || !sub)) {
      const res = decisionStatus({ cwd });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `DECISION_STATUS: ${res.status} (interactionMode=${res.interactionMode} pending=${
              res.pendingUserDecision ? `${res.pendingUserDecision.decisionId}:${res.pendingUserDecision.kind}` : 'none'
            })`
      );
    } else if (cmd === 'decision' && sub === 'request') {
      const res = requestOrRecordDecision({
        cwd,
        kind: flags.kind || '',
        topic: flags.topic,
        round: flags.round,
        title: flags.title || '',
        originalPlan: flags['original-plan'] || flags.plan || '',
        finding: flags.finding || flags['empirical-finding'] || '',
        evidenceRefs: flags['evidence-refs'] ?? flags['evidence-ref'] ?? flags.evidence ?? '',
        options: flags.options,
        recommended: flags.recommended || 'A',
        targetSlug: flags['target-slug'] || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `DECISION_${res.status}: ${res.decisionId} kind=${res.kind} mode=${res.interactionMode}${
              res.userDecisionRequired ? ` brief=${res.briefPath}` : ''
            }`
      );
    } else if (cmd === 'decision' && sub === 'approve') {
      const res = approveDecision({
        cwd,
        id: flags.id || flags['decision-id'] || '',
        choice: flags.choice || '',
        note: flags.note || '',
        switchMode: flags['switch-mode'] || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `DECISION_APPROVED: ${res.decisionId} choice=${res.choice} mode=${res.interactionMode}${
              res.activatedNextTopic ? ` nextTopic=${res.activatedNextTopic}` : ''
            }`
      );
    } else if (cmd === 'decision' && sub === 'policy') {
      const res = setDecisionPolicy({
        cwd,
        mode: flags.mode || flags['interaction-mode'] || '',
        note: flags.note || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `DECISION_POLICY_UPDATED: ${res.previousMode} -> ${res.interactionMode} (${res.decisionId})`
      );
    } else if (cmd === 'kickoff' && (sub === 'status' || !sub)) {
      const res = kickoffStatus({ cwd });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `KICKOFF_STATUS: ${res.status} (kickoffRequired=${res.kickoffRequired} kickoffApproved=${res.kickoffApproved} brief=${res.briefPath})`
      );
    } else if (cmd === 'kickoff' && sub === 'approve') {
      const res = kickoffApprove({
        cwd,
        note: flags.note || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `KICKOFF_APPROVED: brief=${res.briefPath} tacticsLocked=${res.tacticsLocked} ledger=${res.ledgerEntryId}`
      );
    } else if (cmd === 'layout-check') {
      const res = checkWorkspaceLayout({ cwd, strict: parseStrictBoolean(flags.strict, 'strict', false) });
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.ok) {
        console.log(`LAYOUT_CHECK: PASS (${res.checkedDir})`);
      } else {
        console.error(
          `LAYOUT_CHECK: FAIL (${res.violationCount} violation(s))\n` +
            res.violations.map((v) => `  - [${v.rule}] ${v.detail}`).join('\n')
        );
      }
      process.exit(res.ok ? 0 : 2);
    } else if (cmd === 'evolution' && sub === 'propose') {
      const res = evolutionPropose({
        cwd,
        topic: flags.topic || 'T1',
        round: flags.round ?? 1,
        branch: flags.branch || 'b1',
        layer: flags.layer || 'L3',
        operator: flags.operator || 'local_mutation',
        modality: flags.modality || 'code-patch',
        site: flags.site || '',
        parent: flags.parent || 'R0',
        dataParent: flags['data-parent'] || '',
        donors: flags.donors || '',
        hypothesis: flags.hypothesis || '',
        counterfactual: flags.counterfactual,
        predictedMetrics: flags['predicted-metrics'] ?? null,
        mechanisms: flags.mechanisms || '',
        innovationCount: flags['innovation-count'],
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `EVOLUTION_PROPOSED: ${res.topicId}/${res.roundId}/${res.branchId} op=${res.proposal.operator} (${res.proposalPath})`
      );
    } else if (cmd === 'evolution' && sub === 'freeze-matrix') {
      const res = evolutionFreezeMatrix({
        cwd,
        topic: flags.topic || 'T1',
        round: flags.round ?? 1,
        mode: flags.mode || flags['round-mode'] || 'search',
        feedbackSummary: flags['feedback-summary'] || flags.feedback || '',
        waves: flags.waves,
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `EVOLUTION_MATRIX_FROZEN: ${res.topicId}/${res.roundId} mode=${res.roundMode} branches=${res.branchCount} (${res.matrixPath})`
      );
    } else if (cmd === 'evolution' && sub === 'challenge') {
      const res = evolutionChallenge({
        cwd,
        topic: flags.topic || 'T1',
        round: flags.round,
        role: flags.role || '',
        kind: flags.kind || '',
        claim: flags.claim || '',
        evidenceRefs: flags['evidence-refs'] ?? flags['evidence-ref'] ?? flags.evidence ?? '',
        sanityChecked: flags['sanity-checked'] ?? flags.sanity,
        proposedAction: flags['proposed-action'] || flags.action || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `EVOLUTION_CHALLENGE_FILED: ${res.challengeId} (${res.topicId}/${res.roundId} kind=${res.kind} role=${res.role})`
      );
    } else if (cmd === 'evolution' && sub === 'audit-challenge') {
      const res = evolutionAuditChallenge({
        cwd,
        topic: flags.topic || 'T1',
        challengeId: flags['challenge-id'] || flags.challenge || flags.id || '',
        verdict: flags.verdict || '',
        q1ImplClean: flags['q1-impl-clean'] ?? flags.q1,
        q2FairnessChecked: flags['q2-fairness-checked'] ?? flags.q2,
        q3SunkCostChecked: flags['q3-sunk-cost-checked'] ?? flags.q3,
        reviewerRef: flags['reviewer-ref'] || flags.reviewer || '',
        reopenKickoff: flags['reopen-kickoff'],
        rationale: flags.rationale || flags.reason || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `EVOLUTION_CHALLENGE_AUDITED: ${res.challengeId} verdict=${res.verdict} status=${res.status}`
      );
    } else if (cmd === 'memory' && (sub === 'add-topic' || sub === 'init')) {
      const res = memoryAddTopic({
        cwd,
        topic: sub === 'init' ? flags.topic || 'T1' : flags.topic,
        title: flags.title || '',
        sharedHarness: flags['shared-harness'] || 'default',
        bottleneckTarget: flags['bottleneck-target'] || '',
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : `MEMORY_TOPIC_ADDED: ${res.topicId} (${res.status})`);
    } else if (cmd === 'memory' && sub === 'lock-baselines') {
      const res = memoryLockBaselines({
        cwd,
        topic: flags.topic,
        baselines: flags.baselines,
        skipped: flags.skipped || '[]',
        oracleHeadroom: flags['oracle-headroom'],
        primaryMetricKey: flags['primary-metric'] || '',
        higherIsBetter: flags['higher-is-better'],
        canonicalTestCount: flags['canonical-test-count'],
        canonicalTestIdsSha256: flags['canonical-test-ids-sha256'],
        substituted: flags.substituted,
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `MEMORY_BASELINES_LOCKED: topic=${res.topicId} locked=[${res.lockedBaselines.join(', ')}]`
      );
    } else if (cmd === 'memory' && sub === 'record-round') {
      const res = memoryRecordRound({
        cwd,
        topic: flags.topic,
        round: flags.round,
        parent: flags.parent || 'R0',
        dataParent: flags['data-parent'],
        dataPipeline: flags['data-pipeline'] || '',
        site: flags.site,
        modality: flags.modality || 'code-plugin',
        kind: flags.kind || 'explore',
        beatSota: flags['beat-sota'],
        metrics: flags.metrics || '{}',
        summary: flags.summary || '',
        deadEnd: flags['dead-end'] || '',
        strict: parseStrictBoolean(flags.strict, 'strict', false),
        roundMode: flags['round-mode'] || flags.mode,
        contributionType: flags['contribution-type'],
        winner: flags.winner ?? flags['selected-branch'],
        complementary: flags.complementary,
        operator: flags.operator,
        layer: flags.layer,
        donors: flags.donors,
        cost: flags.cost,
        experienceItems: flags['experience-items'] ?? flags['experience-updates'],
        perSampleEnvelope: flags['per-sample-envelope'],
        checklistItems: flags['checklist-items'],
        prune: flags.prune !== undefined ? flags.prune : true,
      });
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        const warnSuffix = res.warnings.length > 0 ? `\nWARNINGS:\n  - ${res.warnings.join('\n  - ')}` : '';
        console.log(
          `MEMORY_ROUND_RECORDED: ${res.topicId}/${res.roundId} track=${res.currentTrack} sealed=${res.sealedPath}${warnSuffix}`
        );
      }
    } else if (cmd === 'memory' && sub === 'conclude-topic') {
      const res = memoryConcludeTopic({
        cwd,
        topic: flags.topic,
        reproPassed: flags['repro-passed'],
        noveltyClear: flags['novelty-clear'],
        earlyReason: flags['early-reason'] || 'NONE',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `TOPIC_CONCLUDED: ${res.topicId} verdict=${res.verdict}${res.nextActiveTopic ? ` nextTopic=${res.nextActiveTopic}` : ''}`
      );
    } else if (cmd === 'memory' && sub === 'query') {
      const qMode = arg3 || flags.type || flags.mode || 'brief';
      const res = memoryQuery({
        cwd,
        mode: qMode,
        type: flags.type || '',
        topic: flags.topic || '',
        allTopics: parseStrictBoolean(flags['all-topics'], 'all-topics', false),
        contributionType: flags['contribution-type'] || '',
      });
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.query === 'brief') {
        const champTxt = res.champion ? `${res.champion.roundId} (${res.champion.methodPath})` : 'none';
        console.log(
          `MEMORY_BRIEF [${res.topicId}]: rounds=${res.completedRounds}/${res.roundsPerTopic} track=${res.currentTrack} champion=${champTxt} focus="${res.recommendedNextFocus}"`
        );
      } else if (res.query === 'best') {
        console.log(
          res.champion
            ? `MEMORY_BEST [${res.topicId}]: ${res.champion.roundId} path=${res.champion.methodPath} metric=${res.champion.primaryMetric}`
            : `MEMORY_BEST [${res.topicId}]: none`
        );
      } else {
        console.log(JSON.stringify(res, null, 2));
      }
    } else if (cmd === 'memory' && sub === 'replay') {
      const res = memoryReplay({
        cwd,
        topic: flags.topic || 'T1',
        budget: flags.budget ?? flags['max-cost'],
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `MEMORY_REPLAY [${res.topicId}]: status=${res.status} completedRounds=${res.completedRounds}`
      );
    } else if (cmd === 'memory' && sub === 'export-lineage') {
      const res = memoryExportLineage({
        cwd,
        topic: flags.topic || 'T1',
        outDir: flags['out-dir'] || flags.out || 'work/deliverables/paper-kit/results',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `LINEAGE_EXPORTED [${res.topicId}]: candidates=${res.candidatesCount} csv=${res.csvPath} series=${res.seriesPath}`
      );
    } else if (cmd === 'novelty-check' || (cmd === 'memory' && sub === 'check-novelty')) {
      const res = checkNoveltyAudit({
        cwd,
        topic: flags.topic,
        stage: flags.stage || 'init',
        file: flags.file,
        status: flags.status || 'CLEAR',
      });
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.ok) {
        console.log(`NOVELTY_CHECK: PASS (${res.topicId} stage=${res.stage} status=${res.status})`);
      } else {
        console.error(`NOVELTY_CHECK: FAIL (${res.code})\n  - ${res.errors.join('\n  - ')}`);
      }
      process.exit(res.ok ? 0 : 2);
    } else if (cmd === 'doc' && sub === 'init') {
      const res = initHumanDocs({
        cwd,
        topic: flags.topic || '',
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `DOC_INIT: created=${res.createdFiles.length} existing=${res.existingFiles.length}`
      );
    } else if (cmd === 'doc' && sub === 'check') {
      const boolPaperKit = parseStrictBoolean(flags['paper-kit'], 'paper-kit', false);
      const boolPaperDraft =
        flags['with-paper-draft'] !== undefined
          ? parseStrictBoolean(flags['with-paper-draft'], 'with-paper-draft', false)
          : parseStrictBoolean(flags['require-paper-draft'], 'require-paper-draft', false);
      const boolDataProfile = parseStrictBoolean(flags['data-profile'], 'data-profile', false);
      const boolRetroReport = parseStrictBoolean(flags['retro-report'], 'retro-report', false);
      const targetDocFile = flags.file ? String(flags.file) : '';
      const explicitDeliverables =
        flags.deliverables !== undefined ? parseStrictBoolean(flags.deliverables, 'deliverables', true) : undefined;
      const res = checkHumanDocs({
        cwd,
        topic: flags.topic || '',
        requireTopicDoc:
          !boolPaperKit &&
          !boolPaperDraft &&
          !Boolean(explicitDeliverables) &&
          !boolDataProfile &&
          !boolRetroReport &&
          !targetDocFile,
        checkDeliverables: explicitDeliverables !== false,
        requirePaperKit: boolPaperKit,
        requirePaperDraft: boolPaperDraft,
        requireDataProfile: boolDataProfile,
        requireRetroReport: boolRetroReport,
        targetFile: targetDocFile,
      });
      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
      } else if (res.ok) {
        console.log(`DOC_CHECK: PASS (${res.checkedFiles.length} file(s) verified)`);
      } else {
        console.error(
          `DOC_CHECK: FAIL (${res.violationCount} violation(s))\n` +
            res.violations.map((v) => `  - [${v.rule}] ${v.detail}`).join('\n')
        );
      }
      process.exit(res.ok ? 0 : 2);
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
          ? JSON.stringify(
              {
                status: res.status,
                maxRatio: res.maxRatio,
                ratios: res.ratios,
                consumed: res.consumed,
                ...(res.decisionId
                  ? {
                      decisionId: res.decisionId,
                      decisionStatus: res.decisionStatus,
                      userDecisionRequired: res.userDecisionRequired,
                      pendingUserDecision: res.pendingUserDecision,
                      briefPath: res.briefPath,
                    }
                  : {}),
              },
              null,
              2
            )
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
        priority: flags.priority ?? 0,
        slotCost: flags['slot-cost'] ?? 1,
      });
      console.log(asJson ? JSON.stringify(res, null, 2) : res.statusLine + (res.reason ? ` (${res.reason})` : ''));
      process.exit(res.ok ? 0 : 3);
    } else if (cmd === 'slot-release') {
      const res = releaseSlot({
        cwd,
        round: flags.round ?? 1,
        route: flags.route || 'main',
        promoteNext: parseStrictBoolean(flags['promote-next'], 'promote-next', false),
      });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `SLOT_RELEASED: ${res.key} (released=${res.released}, nextReady=${res.nextReady ? res.nextReady.key : 'none'})`
      );
    } else if (cmd === 'queue-status') {
      const res = getQueueStatus({ cwd });
      console.log(
        asJson
          ? JSON.stringify(res, null, 2)
          : `QUEUE_STATUS: active=${res.activeSlotsUsed}/${res.maxActiveSlots === 0 ? 'unlimited' : res.maxActiveSlots}, queued=${res.queueLength}, nextReady=${res.nextReady ? res.nextReady.key : 'none'}`
      );
    } else if (cmd === 'ledger' && sub === 'append') {
      const res = appendLedgerEntry({
        cwd,
        entryId: flags.id,
        round: flags.round ?? 1,
        parentId: flags.parent ?? null,
        routeId: flags.route || 'main',
        csDomain: flags.domain || 'general-cs',
        hypothesis: flags.hypothesis || '',
        rationale: flags.rationale || '',
        atomicChange: flags.change || '',
        dataVersion: flags['data-version'] || '',
        selectionRationale: flags['selection-rationale'] || '',
        cost: flags.cost ?? null,
        costGpuHours: flags['cost-gpu-hours'],
        costWallMinutes: flags['cost-wall-minutes'],
        costApiUsd: flags['cost-api-usd'],
        costTokens: flags['cost-tokens'],
        configFingerprint: flags.fingerprint || '',
        smokePassed: flags['smoke-passed'] ?? true,
        metrics: flags.metrics || '{}',
        deltaFromParent: flags.delta ?? 0,
        outcomeType: flags.outcome || 'POSITIVE',
        reviewVerdict: flags.verdict || 'PASS',
        evolveDecision: flags.decision || 'KEEP',
        debugDepth: flags['debug-depth'],
        evidencePaths: flags.evidence || '',
        externalBlocker: parseStrictBoolean(flags['external-blocker'], 'external-blocker', false),
        topic: flags.topic || '',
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
    } else if (cmd === 'retro') {
      const wisdomDirFlag = flags['wisdom-dir'] || flags.wisdom || undefined;
      const homeDirFlag = flags.home || flags['home-dir'] || undefined;
      const nowDateFlag = flags.now || flags['now-date'] || undefined;

      if (sub === 'init') {
        const res = ensureWisdomInitialized({
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_WISDOM_READY: ${res.wisdomDir} (gen=${res.generation} M=${res.methodologyCount} KB=${res.cardCount})`
        );
      } else if (sub === 'status' || !sub) {
        const res = getRetroStatus({
          cwd,
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_STATUS: healthy=${res.wisdom.healthy} gen=${res.wisdom.generation || 'uninitialized'} M=${res.wisdom.methodologyCount} KB=${res.wisdom.cardCount} stale=${res.wisdom.staleCardCount}${
                res.project
                  ? ` projectMode=${res.project.retroMode} pending=${res.project.pendingRetroApproval ? res.project.pendingRetroApproval.retroId : 'none'}`
                  : ''
              }`
        );
      } else if (sub === 'tree') {
        const res = renderWisdomTree({
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          domain: flags.domain || '',
          nowDate: nowDateFlag,
        });
        console.log(asJson ? JSON.stringify(res, null, 2) : res.formatted);
      } else if (sub === 'query') {
        const qStr = arg3 || flags.query || flags.q || '';
        const res = queryWisdom({
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          domain: flags.domain || '',
          topicFamily: flags['topic-family'] || flags.topic || '',
          query: qStr,
          phase: flags.phase || '',
          role: flags.role || '',
          transfer: parseStrictBoolean(flags.transfer, 'transfer', false),
          limit: flags.limit ?? 5,
          freshnessDays: flags['freshness-days'],
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_QUERY (${res.elapsedMs}ms, gen=${res.generation}, transfer=${res.transfer}):\n${res.formatted || '(no matching entries)'}`
        );
      } else if (sub === 'harvest') {
        const res = harvestSessionSignals({
          cwd,
          topicId: flags.topic || '',
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_HARVESTED [${res.harvest.topicId}]: userDecisions=${res.harvest.contrastivePairA.userDecisionCount} wins=${res.harvest.contrastivePairB.breakthroughRounds.length} fails=${res.harvest.contrastivePairB.failedOrDeadEndRounds.length} (${res.harvestPath})`
        );
      } else if (sub === 'validate') {
        const propFile = flags['proposal-file'] || flags.file || '';
        const propObj = propFile
          ? readRetroProposalFileSafe(cwd, String(propFile))
          : parseJsonParam(flags.proposal, null);
        const res = validateRetroProposal({
          proposal: propObj,
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_PROPOSAL_VALID: ops=${res.opCount} baseGen=${res.currentGeneration}`
        );
      } else if (sub === 'propose') {
        const propFile = flags['proposal-file'] || flags.file || '';
        const propObj = propFile ? null : parseJsonParam(flags.proposal, null);
        const res = proposeRetro({
          cwd,
          proposal: propObj,
          proposalFile: propFile ? String(propFile) : '',
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_PROPOSED: ${res.retroId} status=${res.status} mode=${res.retroMode} ops=${res.opCount} report=${res.reportPath}`
        );
      } else if (sub === 'apply') {
        const res = applyRetro({
          cwd,
          choice: flags.choice || 'A',
          onlyIds: flags['only-ids'] || flags.only || '',
          note: flags.note || '',
          auto: parseStrictBoolean(flags.auto, 'auto', false),
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_${res.status}: ${res.retroId} choice=${res.choice} applied=${res.appliedCount}${res.generation ? ` gen=${res.generation}` : ''}`
        );
      } else if (sub === 'vote') {
        const res = voteWisdom({
          cwd,
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          id: flags.id || '',
          vote: flags.vote || 'up',
          topicId: flags.topic || '',
          note: flags.note || '',
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_VOTE: ${res.id} action=${res.action} updatedAt=${res.updatedAt}`
        );
      } else if (sub === 'rollback') {
        const res = rollbackWisdom({
          cwd,
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          toGen: flags['to-gen'] || flags.to || flags.gen || arg3 || '',
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_ROLLBACK: restored=${res.restoredGeneration} M=${res.methodologyCount} KB=${res.cardCount}`
        );
      } else if (sub === 'policy') {
        const res = setRetroPolicy({
          cwd,
          mode: flags.mode || flags['retro-mode'] || arg3 || '',
          note: flags.note || '',
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_POLICY_UPDATED: ${res.previousMode} -> ${res.retroMode} (${res.retroId})`
        );
      } else if (sub === 'export') {
        const res = exportWisdomBundle({
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          outPath: flags.out || flags['out-path'] || '',
          domain: flags.domain || '',
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_EXPORTED: M=${res.methodologyCount} KB=${res.cardCount} deprecated=${res.deprecatedCount}${res.outPath ? ` -> ${res.outPath}` : ''}`
        );
      } else if (sub === 'import') {
        const res = importWisdomBundle({
          cwd,
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          inPath: flags.in || flags['in-path'] || flags.file || '',
          nowDate: nowDateFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_IMPORTED: gen=${res.generation} importedM=${res.importedMethodology} importedKB=${res.importedCards} mergedKB=${res.mergedCards} skippedDeprecated=${res.skippedDeprecated.length}`
        );
      } else if (sub === 'promote') {
        const res = promoteMethodologyToPlugin({
          cwd,
          wisdomDir: wisdomDirFlag,
          homeDir: homeDirFlag,
          id: flags.id || arg3 || '',
          pluginDir: flags['plugin-dir'] || '',
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `RETRO_PROMOTED: ${res.id} -> ${res.targetPath} (total=${res.totalPromoted})`
        );
      } else {
        throw makeError(
          'UNKNOWN_RETRO_SUBCOMMAND',
          `Unknown retro subcommand "${sub}" (expected init, status, tree, query, harvest, validate, propose, apply, vote, rollback, policy, export, import, or promote).`
        );
      }
    } else if (cmd === 'portal') {
      if (sub === 'host-config') {
        const disableFlag = parseStrictBoolean(flags.disable, 'disable', false);
        const enabledFlag =
          flags.enabled !== undefined ? parseStrictBoolean(flags.enabled, 'enabled', true) : !disableFlag;
        const res = configurePortalHost({
          ...(flags['base-url'] !== undefined ? { baseUrl: String(flags['base-url']) } : {}),
          ...(flags['web-root'] !== undefined ? { webRoot: String(flags['web-root']) } : {}),
          ...(flags.prefix !== undefined ? { prefix: String(flags.prefix) } : {}),
          enabled: enabledFlag,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `PORTAL_HOST_CONFIG: enabled=${res.enabled} baseUrl=${res.baseUrl || 'none'} webRoot=${res.webRoot || 'none'} prefix=${res.prefix}`
        );
      } else if (sub === 'config') {
        const rotateToken = parseStrictBoolean(flags['rotate-token'], 'rotate-token', false);
        const rawTokenFlag = flags.token ?? flags['token-mode'];
        const tokenMode =
          rawTokenFlag !== undefined && rawTokenFlag !== true ? String(rawTokenFlag) : '';
        const res = ensureProjectPortalConfig(cwd, {
          slugName: flags.slug ? String(flags.slug) : '',
          tokenMode,
          rotateToken,
        });
        const refreshed = autoRefreshProjectPortalSafe(cwd, { includeDeliverables: false });
        const out = {
          ok: true,
          configPath: res.configPath,
          projectSlug: res.projectSlug,
          tokenMode: res.tokenMode,
          token: res.token,
          projectUrlKey: res.projectUrlKey,
          portalUrl: refreshed?.portalUrl ?? res.urls.portalUrl,
          topicUrls:
            refreshed?.topicUrls && Object.keys(refreshed.topicUrls).length > 0
              ? refreshed.topicUrls
              : res.urls.topicUrls,
          isolatedTopicUrls:
            refreshed?.isolatedTopicUrls && Object.keys(refreshed.isolatedTopicUrls).length > 0
              ? refreshed.isolatedTopicUrls
              : res.urls.isolatedTopicUrls,
          ...(refreshed?.controlPortalPath ? { controlPortalPath: refreshed.controlPortalPath } : {}),
          ...(refreshed?.webProjectDir ? { webProjectDir: refreshed.webProjectDir } : {}),
        };
        console.log(
          asJson
            ? JSON.stringify(out, null, 2)
            : `PORTAL_CONFIG: key=${out.projectUrlKey} tokenMode=${out.tokenMode} url=${out.portalUrl || 'local-only'}`
        );
      } else if (sub === 'build') {
        const noDeliverables = parseStrictBoolean(flags['no-deliverables'], 'no-deliverables', false);
        const includeDeliverables =
          flags.deliverables !== undefined
            ? parseStrictBoolean(flags.deliverables, 'deliverables', true)
            : !noDeliverables;
        const noWebSync = parseStrictBoolean(flags['no-web-sync'], 'no-web-sync', false);
        const res = buildProjectPortal({
          cwd,
          includeDeliverables,
          focusTopic: flags.topic ? String(flags.topic) : '',
          syncWeb: !noWebSync,
        });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `PORTAL_BUILT: topics=[${res.topicIds.join(', ')}] control=${res.controlPortalPath}${
                res.deliverablePortalPath ? ` deliverables=${res.deliverablePortalPath}` : ''
              }${res.portalUrl ? ` url=${res.portalUrl}` : ''}`
        );
      } else if (sub === 'status' || !sub) {
        const res = getPortalStatus({ cwd });
        console.log(
          asJson
            ? JSON.stringify(res, null, 2)
            : `PORTAL_STATUS: key=${res.project?.projectUrlKey || 'uninitialized'} url=${res.project?.portalUrl || 'none'} webRoot=${res.host.webRoot || 'none'}`
        );
      } else if (sub === 'serve') {
        startPortalHttpServer({
          webRoot: flags['web-root'] ? String(flags['web-root']) : '',
          host: flags.host ? String(flags.host) : '127.0.0.1',
          port: flags.port !== undefined ? flags.port : 8788,
          ...(flags.prefix !== undefined ? { prefix: String(flags.prefix) } : {}),
        })
          .then((srv) => {
            const payload = {
              ok: true,
              host: srv.host,
              port: srv.port,
              prefix: srv.prefix,
              webRoot: srv.webRoot,
              baseUrl: srv.baseUrl,
            };
            console.log(
              asJson
                ? JSON.stringify(payload)
                : `PORTAL_SERVING: ${srv.baseUrl}/ -> ${srv.webRoot} (read-only GET/HEAD, autoindex=off)`
            );
            const shutdown = () => {
              srv.close().then(() => process.exit(0));
            };
            process.once('SIGINT', shutdown);
            process.once('SIGTERM', shutdown);
          })
          .catch((srvErr) => {
            recordUnexpectedCliException(cwd, 'research-ledger-cli.mjs', srvErr);
            const code = srvErr?.code || 'PORTAL_SERVE_ERROR';
            const message = srvErr instanceof Error ? srvErr.message : String(srvErr);
            if (asJson) {
              console.log(JSON.stringify({ ok: false, code, error: message }, null, 2));
            } else {
              console.error(message);
            }
            process.exit(2);
          });
      } else {
        throw makeError(
          'UNKNOWN_PORTAL_SUBCOMMAND',
          `Unknown portal subcommand "${sub}" (expected host-config, config, build, status, or serve).`
        );
      }
    } else {
      console.log(
        'Commands: project-init | kickoff <status|approve> | decision <status|request|approve|policy> | retro <init|status|tree|query|harvest|validate|propose|apply|vote|rollback|policy|export|import|promote> | portal <host-config|config|build|status|serve> | layout-check | evolution <propose|freeze-matrix|challenge|audit-challenge> | memory <init|add-topic|lock-baselines|record-round|conclude-topic|query|replay|export-lineage|check-novelty> | novelty-check | doc <init|check> | init | budget <status|consume> | smoke-gate | schedule-approve | slot-release | queue-status | ledger <append|summary> | cache <fingerprint|lookup|record-success|record-failure>'
      );
      process.exit(cmd ? 2 : 0);
    }
  } catch (err) {
    recordUnexpectedCliException(cwd, 'research-ledger-cli.mjs', err);
    const code = err?.code || 'LEDGER_ERROR';
    const message = err instanceof Error ? err.message : String(err);
    if (asJson) {
      if (isPlainObject(err?.details)) {
        console.log(JSON.stringify(err.details, null, 2));
      } else {
        console.log(JSON.stringify({ ok: false, code, error: message }, null, 2));
      }
    } else {
      console.error(message);
    }
    process.exit(2);
  }
}
