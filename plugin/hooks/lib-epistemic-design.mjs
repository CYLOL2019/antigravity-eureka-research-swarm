/**
 * Eureka Research Swarm v2.9.1 — Epistemic Design, 3-Tier Thinking Gear-Shift & 6-Bridge Completeness Engine.
 * High-cohesion Layer-1 domain module (zero external npm dependencies, Node.js >= 20; imports ONLY node:* and ./lib-swarm-scope.mjs).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS, atomicWriteJson, hasWindowsAdsStream, isPlainObject,
  isTrustedSystemSymlink, pluginSlug, resolveCanonicalProjectRoot, safeOwnGet, sanitizePlainManifest,
} from './lib-swarm-scope.mjs';

export const VALID_THINKING_MODES = Object.freeze(new Set(['lite', 'standard', 'ultra']));
export const VALID_CONTRIBUTION_TYPES = Object.freeze(new Set(['theory', 'benchmark', 'data', 'systems', 'learning-method']));

export const INSPIRATION_ARCHETYPES = Object.freeze([
  'analytic_residual', 'removable_supervision', 'interface_bridge',
  'critical_path_reorder', 'data_4d_surgery', 'feedback_4stage', 'objective_reframe',
]);

export const INSPIRATION_ARCHETYPE_LABELS = Object.freeze({
  analytic_residual: '解析闭合+只学残差（已知确定性规律由公式/协议精确计算，仅将高阶非线性残差交给自适应模块）',
  removable_supervision: '离线借锚点+部署零开销撤除（训练或编译期引入高维监督/静态分析锚点，线上运行时零额外延迟撤除）',
  interface_bridge: '冻结成熟专长+轻量接口桥接（不重造底座轮子，仅在跨模块信息损耗最大的接口处设计低维校准桥）',
  critical_path_reorder: '无损重排关键路径（利用代数等价变换、预计算或异步流水移出热路径阻塞项，不伤精度降延迟）',
  data_4d_surgery: '输入与负载四维正交手术（去伪捷径、补齐边界坏例、重平衡长尾配比、重组样本或请求粒度）',
  feedback_4stage: '闭环反馈四阶定点破局（低开销可观测信号提取 → 误差归因定位 → 有界纠偏动作 → 防振荡收敛）',
  objective_reframe: '掀翻失真代理目标（改写与真实效用脱节的损失函数、约束形式或系统契约，直击问题本质）',
});

export const TOPIC_BRAINSTORM_LENSES = Object.freeze([
  'Q1_metric_action_gap',
  'Q2_shortcut_audit',
  'Q3_cost_interface_shift',
  'Q4_ood_ambiguity',
]);

export const TOPIC_BRAINSTORM_LENS_LABELS = Object.freeze({
  Q1_metric_action_gap: '指标与真实行动脱节核查（刷高现有代理指标是否真能改善下游核心决策或系统吞吐？）',
  Q2_shortcut_audit: '捷径与背景泄露审计（抹除核心输入或同义改写后，基线是否靠表面统计相关性虚高？）',
  Q3_cost_interface_shift: '全周期成本与部署接口错位（计入预热/建索引/通信恢复开销后，真实接口下是否划算？）',
  Q4_ood_ambiguity: '分布外退化与病态边界（高偏斜负载、极端长尾或歧义输入下原有规律是否失效乃至反转？）',
});

export const TRANSFER_FOUR_PREMISES = Object.freeze([
  Object.freeze({
    id: 'target_unit_alignment',
    title: '目标与量纲对齐',
    question: '原领域方程优化的守恒量或目标函数，与当前课题核心指标的量纲和优劣单调方向真的一致吗？',
    failureTrap: '原机制旨在抹平高频涨落求稳态，硬搬过来却把当前任务赖以判别的关键高频边缘特征一并抹掉。',
  }),
  Object.freeze({
    id: 'deploy_observable_info',
    title: '部署期状态可观测性',
    question: '原方法依赖的状态变量、分布先验或全局图结构，在线上推理或真实系统运行那一刻真的拿得到吗？',
    failureTrap: '离线推导默认拥有全局上帝视角或未来窗口统计量，一上真实流式部署就因信息缺失直接失灵。',
  }),
  Object.freeze({
    id: 'cascade_error_bound',
    title: '级联近似误差有界性',
    question: '把借入模块嵌进现有多步流水线后，上游近似截断误差在下游迭代中是有界收敛还是会被指数放大？',
    failureTrap: '单步玩具算例看似收敛，串进多轮循环或高并发反馈链路后微小数值误差累积导致发散崩盘。',
  }),
  Object.freeze({
    id: 'lifecycle_budget_breakeven',
    title: '全生命周期成本回本',
    question: '把建索引、矩阵分解预热、额外显存/内存和异常恢复全算进总账后，净收益还能跑赢同预算调优的简单基线吗？',
    failureTrap: '主循环单步看似提速或涨分，但前期预处理与常驻内存开销翻倍，端到端全周期总账反而倒亏。',
  }),
]);

function makeError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function collapseNorm(raw) {
  return String(raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function cleanLine(raw, maxLen = 220) {
  const s = String(raw ?? '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length <= maxLen ? s : `${s.slice(0, maxLen - 1).trimEnd()}…`;
}

function sanitizeValueDeep(val) {
  if (Array.isArray(val)) {
    return val
      .map((item) => sanitizeValueDeep(item))
      .filter((item) => !(typeof item === 'string' && FORBIDDEN_OBJECT_KEYS.has(item)));
  }
  if (isPlainObject(val)) return sanitizePlainManifest(val);
  if (typeof val === 'string' && FORBIDDEN_OBJECT_KEYS.has(val.trim())) return '';
  return val;
}

function verifySymlinkFreeCanonicalTarget(cwd, relSegments, slug) {
  if (typeof cwd !== 'string' || !cwd.trim() || cwd.includes('\0') || hasWindowsAdsStream(cwd)) {
    throw makeError('INVALID_WORKSPACE_PATH', `Unsafe or empty workspace path "${cwd}".`);
  }
  const absCwd = path.resolve(cwd);
  let cwdSt;
  try {
    cwdSt = fs.lstatSync(absCwd);
  } catch {
    throw makeError('WORKSPACE_NOT_FOUND', `Workspace directory "${absCwd}" does not exist.`);
  }
  if ((cwdSt.isSymbolicLink() && !isTrustedSystemSymlink(absCwd, cwdSt)) || !cwdSt.isDirectory()) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WORKSPACE', `Workspace root "${absCwd}" cannot be a symbolic link or non-directory.`);
  }

  const canonicalRoot = resolveCanonicalProjectRoot(absCwd, slug);
  let rootSt;
  try {
    rootSt = fs.lstatSync(canonicalRoot);
  } catch {
    throw makeError('WORKSPACE_NOT_FOUND', `Canonical project root "${canonicalRoot}" does not exist.`);
  }
  if ((rootSt.isSymbolicLink() && !isTrustedSystemSymlink(canonicalRoot, rootSt)) || !rootSt.isDirectory()) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WORKSPACE', `Canonical project root "${canonicalRoot}" cannot be a symbolic link or non-directory.`);
  }

  let cur = canonicalRoot;
  for (let i = 0; i < relSegments.length; i++) {
    const seg = relSegments[i];
    if (!seg || seg === '.' || seg === '..' || seg.includes('\0') || FORBIDDEN_OBJECT_KEYS.has(seg)) {
      throw makeError('INVALID_WORKSPACE_PATH', `Unsafe relative path segment "${seg}".`);
    }
    cur = path.join(cur, seg);
    if (hasWindowsAdsStream(seg, cur)) {
      throw makeError('INVALID_WORKSPACE_PATH', `NTFS Alternate Data Stream forbidden in "${cur}".`);
    }
    let st = null;
    try {
      st = fs.lstatSync(cur);
    } catch (err) {
      if (err && err.code === 'ENOENT') continue;
      throw err;
    }
    const isLeaf = i === relSegments.length - 1;
    if (st.isSymbolicLink() || (!isLeaf && !st.isDirectory()) || (isLeaf && !st.isFile())) {
      throw makeError('SYMLINK_FORBIDDEN_IN_WORKSPACE', `Refusing to read or write through symbolic link or non-regular path "${cur}".`);
    }
  }
  return { canonicalRoot, recordPath: cur, recordRelPath: relSegments.join('/') };
}

export function buildTransferPremiseChecklist(queryContext = {}) {
  const ctx = isPlainObject(queryContext) ? sanitizePlainManifest(queryContext) : {};
  const sourceDomain = cleanLine(safeOwnGet(ctx, 'sourceDomain') || '待借用源领域', 80);
  const targetDomain = cleanLine(safeOwnGet(ctx, 'targetDomain') || '当前目标课题', 80);
  const mechanism = cleanLine(safeOwnGet(ctx, 'mechanism') || safeOwnGet(ctx, 'query') || '跨界候选机制', 120);

  const premises = TRANSFER_FOUR_PREMISES.map((p, idx) => ({
    index: idx + 1,
    id: p.id,
    title: p.title,
    question: p.question,
    failureTrap: p.failureTrap,
    checkPrompt: `${idx + 1}. 【${p.title}】从「${sourceDomain}」迁移「${mechanism}」到「${targetDomain}」时：${p.question}`,
  }));

  const markdown = [
    `### 跨领域借招四前提核查（${sourceDomain} → ${targetDomain}）`,
    ...premises.map((p) => `- **${p.title}**：${p.question}（防踩坑：${p.failureTrap}）`),
  ].join('\n');

  return { sourceDomain, targetDomain, mechanism, premises, markdown };
}

export function normalizeThinkingMode(mode, fallback = 'standard') {
  const cleanFallback = typeof fallback === 'string' && fallback.trim() ? fallback.trim().toLowerCase() : '';
  if (!VALID_THINKING_MODES.has(cleanFallback)) {
    throw makeError('INVALID_THINKING_MODE', `Invalid fallback thinking mode "${fallback}" (expected "lite", "standard", or "ultra").`);
  }
  if (mode === undefined || mode === null) return cleanFallback;
  if (typeof mode !== 'string') {
    throw makeError('INVALID_THINKING_MODE', `--thinking-mode must be "lite", "standard", or "ultra" (got non-string ${typeof mode}).`);
  }
  const trimmed = mode.trim().toLowerCase();
  if (!trimmed) return cleanFallback;
  if (!VALID_THINKING_MODES.has(trimmed)) {
    throw makeError('INVALID_THINKING_MODE', `Unknown thinking mode "${mode}" (expected "lite", "standard", or "ultra").`);
  }
  return trimmed;
}

export function computeThinkingGearShiftAdvisor(rawOpts = {}) {
  const opts = isPlainObject(rawOpts) ? rawOpts : {};
  const currentMode = normalizeThinkingMode(safeOwnGet(opts, 'thinkingMode'), 'standard');
  const rawStag = Number(safeOwnGet(opts, 'stagnationCount') ?? 0);
  const stagnationCount = Number.isFinite(rawStag) && rawStag > 0 ? Math.floor(rawStag) : 0;
  const rawRounds = Number(safeOwnGet(opts, 'roundCount') ?? 0);
  const roundCount = Number.isFinite(rawRounds) && rawRounds > 0 ? Math.floor(rawRounds) : 0;
  const beatSota = Boolean(safeOwnGet(opts, 'beatSota'));

  if (currentMode === 'lite') {
    const suggestShift = !beatSota && stagnationCount >= 3;
    return {
      currentMode,
      explorationProfile: 'maximum_freedom',
      recommendUltraUpgrade: suggestShift,
      suggestedNextMode: suggestShift ? 'ultra' : null,
      reason: beatSota
        ? '当前 lite 模式已跑出破基线正向信号，可继续保持轻装快跑，也可按需切入 standard 补齐完备对照。'
        : suggestShift
          ? `当前 lite 轻装多探索模式已连续 ${stagnationCount} 轮未破基线${roundCount > 0 ? `（累计 ${roundCount} 轮）` : ''}，可继续留在 lite 自由试错，或按需切至 standard / ultra 换角度破局。`
          : `当前处于 lite 高自由度多探索模式（连续停滞 ${stagnationCount} 轮 < 3 轮），鼓励多路大胆试错，负结果亦是正常科研信号。`,
      promptHint: beatSota
        ? '已跑出突破信号：你可以留在 lite 继续自由拓展，或切至 standard（--thinking-mode standard）补齐对照实验。'
        : suggestShift
          ? '温和建议（完全自愿）：你可以继续留在 lite 自由探索新点子，也可以切到 standard 稳步排查，或尝试 ultra 借跨学科灵感破局。'
          : '保持 lite 轻装自由探索：多试不同路线、不怕失败，零前置繁文缛节。',
    };
  }
  if (currentMode === 'standard' && !beatSota && stagnationCount >= 2) {
    return {
      currentMode,
      explorationProfile: 'balanced_phased',
      recommendUltraUpgrade: true,
      suggestedNextMode: 'ultra',
      reason: `当前 standard 模式已连续停滞 ${stagnationCount} 轮${roundCount > 0 ? `（累计探索 ${roundCount} 轮）` : ''}且尚未突破基线，常规同层改良已逼近局部上限，建议升档至 ultra 模式启动数学与跨学科硬理论破局。`,
      promptHint: '常规方法迭代已接近局部上限，是否切入 ultra 模式（--thinking-mode ultra）启动跨学科源头理论破局？',
    };
  }
  if (currentMode === 'ultra') {
    return {
      currentMode,
      explorationProfile: 'reality_first_cross_domain',
      recommendUltraUpgrade: false,
      suggestedNextMode: null,
      realityFirstPrinciple: 'THEORY_GUIDES_EMPIRICAL_DECIDES',
      reason: beatSota
        ? '当前处于 ultra 模式（理论引路，实测为王）且真实实验已突破基线：以实测结果为准，请如实记录实际与理想定理假设的偏差并进入六座证据桥收敛。'
        : '当前处于 ultra 模式（理论引路，实测为王）：跨学科理论假设仅负责引导破局灵感，最终去留以 microProbe 微探针与真实跑分实测结果为准。',
      promptHint: beatSota
        ? '理论引路，实测为王：实测已破基线，哪怕离散实现与原定理理想假设存在偏差也大胆保留并如实记录，按六座证据桥补齐 E1/A2/R2。'
        : 'ultra 模式（理论引路，实测为王）：先过 5 分钟 microProbe 微探针与真实跑分——实测有效绝不因纸面假设近似而否定，实测无效则果断转向。',
    };
  }
  return {
    currentMode,
    explorationProfile: 'balanced_phased',
    recommendUltraUpgrade: false,
    suggestedNextMode: null,
    reason: beatSota
      ? '当前 standard 模式已成功突破基线，无需升档 ultra，优先激活六座证据桥补齐顶会审稿证据闭环。'
      : `当前 standard 模式推进正常（连续停滞 ${stagnationCount} 轮 < 2 轮），早期探索放开手脚，先做最小病根诊断再选正交改法。`,
    promptHint: beatSota
      ? '已破基线：激活六座证据桥雷达，依次补齐 E1 同条件增强基线、A2 等容量消融、E2 全周期成本与 R2 反转边界。'
      : '保持 standard 模式前松后实；若后续连续 2~3 轮常规改良见顶可随时切至 ultra 或 lite 模式。',
  };
}

export function validateThreeWayCounterfactual(rawOpts = {}) {
  const opts = isPlainObject(rawOpts) ? rawOpts : {};
  const cleanHyp = cleanLine(safeOwnGet(opts, 'hypothesis'), 500);
  const rawCf = safeOwnGet(opts, 'counterfactual');
  const cleanCf = rawCf !== undefined && rawCf !== null ? cleanLine(rawCf, 500) : '';
  const cleanSupports = cleanLine(safeOwnGet(opts, 'ifSupports'), 400);
  const cleanFalsifies = cleanLine(safeOwnGet(opts, 'ifFalsifies'), 400);
  const cleanShared = cleanLine(safeOwnGet(opts, 'sharedZone'), 400);
  const cleanBottleneck = cleanLine(safeOwnGet(opts, 'bottleneckEvidence'), 400);
  const cleanCompeting = cleanLine(safeOwnGet(opts, 'competingExplanation'), 400);
  const strict = safeOwnGet(opts, 'strict') === true;

  if (cleanCf.length > 0 && cleanHyp.length > 0 && collapseNorm(cleanCf) === collapseNorm(cleanHyp)) {
    throw makeError(
      'TRIVIAL_COUNTERFACTUAL_COPY_FORBIDDEN',
      'Counterfactual cannot simply copy or whitespace-reformat the hypothesis; state a genuine falsification outcome and next pivot.'
    );
  }

  if (cleanSupports || cleanFalsifies || strict) {
    if (!cleanFalsifies) {
      throw makeError(
        'MISSING_FALSIFICATION_ROUTE',
        'Structured 3-way counterfactual requires a non-empty "ifFalsifies" route explaining what negative evidence rules out and where to pivot next.'
      );
    }
    if (
      (cleanHyp && collapseNorm(cleanFalsifies) === collapseNorm(cleanHyp)) ||
      (cleanSupports && collapseNorm(cleanFalsifies) === collapseNorm(cleanSupports))
    ) {
      throw makeError('MISSING_FALSIFICATION_ROUTE', '"ifFalsifies" must be genuinely distinct from both "hypothesis" and "ifSupports".');
    }
    const parts = [];
    if (cleanSupports) parts.push(`若支持：${cleanSupports}`);
    parts.push(`若证伪：${cleanFalsifies}`);
    if (cleanShared) parts.push(`共同预测区加测：${cleanShared}`);
    return {
      counterfactualText: cleanCf || parts.join('；'),
      ifSupports: cleanSupports,
      ifFalsifies: cleanFalsifies,
      sharedZone: cleanShared,
      bottleneckEvidence: cleanBottleneck,
      competingExplanation: cleanCompeting,
      hasStructuredCounterfactual: true,
    };
  }

  return {
    counterfactualText: cleanCf || '待P2实测判别（若未达预期则排除当前层假设并转向正交层）',
    ifSupports: '',
    ifFalsifies: '',
    sharedZone: cleanShared,
    bottleneckEvidence: cleanBottleneck,
    competingExplanation: cleanCompeting,
    hasStructuredCounterfactual: false,
  };
}

const MINOR_SITE_SUFFIX_RE =
  /^(.*?)(?:[-_./:]+(?:v\d+(?:\.\d+)?|ver\d+|lr\d*(?:\.\d+)?(?:e-?\d+)?|w\d+(?:\.\d+)?|weight\d*|alpha\d*(?:\.\d+)?|beta\d*(?:\.\d+)?|gamma\d*(?:\.\d+)?|tau\d*(?:\.\d+)?|temp\d*(?:\.\d+)?|eps\d*(?:\.\d+)?|k\d+|seed\d+|try\d+|alt\d*|var(?:iant)?\d*|tweak\d*|tune\d*|patch\d*|b\d+|\d+))$/i;

export function normalizeInterventionSiteStem(rawSite) {
  let s = String(rawSite ?? '').trim().toLowerCase().replace(/[\\/]+/g, '/');
  if (!s) return '';
  while (true) {
    const m = MINOR_SITE_SUFFIX_RE.exec(s);
    if (!m || !m[1] || m[1].trim().length < 2) break;
    s = m[1].trim();
  }
  return s.replace(/[-_\s]+/g, '_').replace(/^_+|_+$/g, '');
}

export function detectSearchBranchHomogeneity(proposals = [], { roundMode = 'search', thinkingMode = 'standard' } = {}) {
  const normMode = String(roundMode || 'search').trim().toLowerCase();
  const normThinking = normalizeThinkingMode(thinkingMode, 'standard');
  const list = Array.isArray(proposals) ? proposals.filter(isPlainObject) : [];
  if (normMode !== 'search' || list.length < 2) return { homogeneous: false, code: null, reason: null };

  const layers = new Set();
  const operators = new Set();
  const siteStems = new Set();
  const archetypes = [];

  for (const p of list) {
    const layer = String(safeOwnGet(p, 'layer') || '').trim().toUpperCase();
    const operator = String(safeOwnGet(p, 'operator') || '').trim().toLowerCase();
    const stem = normalizeInterventionSiteStem(safeOwnGet(p, 'site'));
    const arch = String(safeOwnGet(p, 'inspirationArchetype') || safeOwnGet(p, 'archetype') || '').trim().toLowerCase();
    if (layer) layers.add(layer);
    if (operator) operators.add(operator);
    siteStems.add(stem);
    archetypes.push(arch);
  }

  if (layers.size !== 1 || siteStems.size !== 1) return { homogeneous: false, code: null, reason: null };
  const [onlyLayer] = [...layers];
  const [onlySiteStem] = [...siteStems];
  if (!onlySiteStem) return { homogeneous: false, code: null, reason: null };

  const nonEmptyArchetypes = archetypes.filter(Boolean);
  const distinctArchetypes = new Set(nonEmptyArchetypes);

  const rejectHomog = (reason) => ({
    homogeneous: true,
    code: 'HOMOGENEOUS_SEARCH_BRANCHES_REJECTED',
    clusteredLayer: onlyLayer,
    siteStem: onlySiteStem,
    reason,
  });

  if (normThinking === 'lite') {
    if (operators.size === 1 && nonEmptyArchetypes.length === list.length && distinctArchetypes.size === 1) {
      const [onlyOp] = [...operators];
      const [onlyArch] = [...distinctArchetypes];
      return rejectHomog(
        `lite 模式下并行分支出现完全重复（同一机制层 ${onlyLayer}、同一算子 "${onlyOp}"、同一位点主干 "${onlySiteStem}" 且同一原型 "${onlyArch}"）；请至少微调算子、位点或机制原型以区分并行实验。`
      );
    }
    return { homogeneous: false, code: null, reason: null };
  }

  if (nonEmptyArchetypes.length === list.length && distinctArchetypes.size === 1) {
    const [onlyArch] = [...distinctArchetypes];
    return rejectHomog(
      `并行 search 分支全部扎堆在同一机制层 ${onlyLayer}、同一作用位点主干 "${onlySiteStem}" 且共享同一启发原型 "${onlyArch}"；请至少分出一条跨层、不同核心位点或不同机制原型的正交分支。`
    );
  }
  if (distinctArchetypes.size >= 2) return { homogeneous: false, code: null, reason: null };

  if (operators.size === 1) {
    const [onlyOp] = [...operators];
    return rejectHomog(
      `并行 search 分支全部扎堆在同一机制层 ${onlyLayer}、同一演化算子 "${onlyOp}" 与同一位点主干 "${onlySiteStem}"（仅做后缀换皮微调）；请拆分为跨层、不同位点或不同机制原型的正交实验分支。`
    );
  }
  return { homogeneous: false, code: null, reason: null };
}

export function formatSalvageBoxMarkdown(discarded = []) {
  const entries = [];
  for (const item of Array.isArray(discarded) ? discarded : []) {
    if (typeof item === 'string' && item.trim() && !FORBIDDEN_OBJECT_KEYS.has(item.trim())) {
      entries.push({ title: cleanLine(item, 72), reason: '当前阶段算力或前提优先级暂缓' });
    } else if (isPlainObject(item)) {
      const title = cleanLine(
        safeOwnGet(item, 'title') || safeOwnGet(item, 'idea') || safeOwnGet(item, 'name') || safeOwnGet(item, 'candidateId') || safeOwnGet(item, 'id'),
        72
      );
      const reason = cleanLine(safeOwnGet(item, 'reason') || safeOwnGet(item, 'why') || '受限于当前阶段复杂度或前提约束暂缓', 96);
      if (title) entries.push({ title, reason });
    }
  }

  const header = '### 废案打捞箱（本次筛掉的激进脑洞与原因）';
  const footer = '> 如看好以上暂缓脑洞，可随时一句话指定打捞重审或跑 5 分钟微探针实测。';
  if (entries.length === 0) {
    return [header, '- 本轮暂无被筛掉的激进废案（候选思路均已并入主实验路线或保留池）。', footer].join('\n');
  }
  if (entries.length <= 3) {
    return [header, ...entries.map((e) => `- **${e.title}**：${e.reason}`), footer].join('\n');
  }
  const topTwo = entries.slice(0, 2).map((e) => `- **${e.title}**：${e.reason}`);
  const restTitles = entries.slice(2, 5).map((e) => e.title).join(' / ');
  return [header, ...topTwo, `- **其余 ${entries.length - 2} 项暂缓脑洞（${restTitles}）**：${entries[2].reason}`, footer].join('\n');
}

export function recordTopicBrainstormCore({
  cwd = process.cwd(),
  topicId = null,
  scope = 'topic',
  thinkingMode = 'standard',
  lenses = [],
  candidates = [],
  selected = [],
  discarded = [],
} = {}) {
  const normScope = String(scope ?? '').trim().toLowerCase();
  if (normScope !== 'topic' && normScope !== 'method') {
    throw makeError('INVALID_BRAINSTORM_SCOPE', `Brainstorm scope must be "topic" or "method" (got "${scope}").`);
  }
  const normMode = normalizeThinkingMode(thinkingMode, 'standard');

  let cleanTopicId = null;
  if (topicId !== null && topicId !== undefined && String(topicId).trim() !== '') {
    const rawTid = String(topicId).trim();
    if (!/^T\d+$/.test(rawTid)) {
      throw makeError('INVALID_TOPIC_ID', `Invalid topicId "${topicId}" (expected /^T\\d+$/, e.g. "T1").`);
    }
    cleanTopicId = rawTid;
  }

  const isNonEmptyEntry = (v) => (typeof v === 'string' ? v.trim().length > 0 : isPlainObject(v) && Object.keys(v).length > 0);
  const cleanCandidates = (Array.isArray(candidates) ? candidates : []).map(sanitizeValueDeep).filter(isNonEmptyEntry);
  if (cleanCandidates.length < 2) {
    throw makeError('INSUFFICIENT_BRAINSTORM_CANDIDATES', `Brainstorm requires at least 2 candidate routes before selection (got ${cleanCandidates.length}).`);
  }

  const cleanSelected = (Array.isArray(selected) ? selected : []).map(sanitizeValueDeep).filter(isNonEmptyEntry);
  if (cleanSelected.length < 1) {
    throw makeError('MISSING_SELECTED_CANDIDATE', 'Brainstorm requires at least 1 selected route.');
  }

  const cleanLenses = (Array.isArray(lenses) ? lenses : [])
    .map((l) => (typeof l === 'string' ? l.trim() : ''))
    .filter((l) => l.length > 0 && !FORBIDDEN_OBJECT_KEYS.has(l));
  const cleanDiscarded = (Array.isArray(discarded) ? discarded : []).map(sanitizeValueDeep).filter(isNonEmptyEntry);

  const slug = pluginSlug();
  const relSegments = cleanTopicId
    ? [`.${slug}`, 'memory', 'topics', cleanTopicId, 'brainstorm-method.json']
    : [`.${slug}`, 'memory', normScope === 'method' ? 'brainstorm-method.json' : 'brainstorm-topic.json'];

  const { recordPath, recordRelPath } = verifySymlinkFreeCanonicalTarget(cwd, relSegments, slug);
  const salvageBoxMarkdown = formatSalvageBoxMarkdown(cleanDiscarded);
  const summary = `${normMode} 模式${cleanTopicId ? `课题 ${cleanTopicId} 方法` : '开题'}脑暴已归档：比较 ${cleanCandidates.length} 条候选，选定 ${cleanSelected.length} 条主攻路线，暂缓 ${cleanDiscarded.length} 条进废案打捞箱。`;

  atomicWriteJson(recordPath, {
    schemaVersion: '2.9.0',
    scope: cleanTopicId ? 'method' : normScope,
    topicId: cleanTopicId,
    thinkingMode: normMode,
    lenses: cleanLenses,
    candidates: cleanCandidates,
    selected: cleanSelected,
    discarded: cleanDiscarded,
    salvageBoxMarkdown,
    summary,
    recordedAt: new Date().toISOString(),
  });

  return { ok: true, recordPath, recordRelPath, salvageBoxMarkdown, summary };
}

const BRIDGE_GUIDANCE_BY_TYPE = Object.freeze({
  theory: Object.freeze({
    B1: { criteria: '形式化命题直击真实计算矛盾且排除退化恒等式捷径（Q1/Q2）', action: '核查定理前提在非平凡实例上可满足，确认结论非平凡重言式或定义同义反复。' },
    B2: { criteria: '在同等宽松假设下与最强既有上下界逐项同台对比（E1）', action: '将既有文献最强定理换算至同一参数度量下做紧致度对比，不靠收紧假设制造虚假改进。' },
    B3: { criteria: '逐一放松前提构造紧致反例或引理必要性证明（A1/A2，绝不套用删神经网络层消融）', action: '为每个核心假设补充去掉该假设即失效的构造性反例，隔离各引理的独立因果贡献。' },
    B4: { criteria: '完整形式化证明/机械化脚本核验通过且无未决质疑（R1）', action: '完成全链路符号推导或极小数值反例穷举复核，清零所有打开的严谨性质疑单。' },
    B5: { criteria: '显式核算隐含常数因子、预计算与条件数代价（E2/E4）', action: '披露渐近界背后的常数项、病态条件数敏感度与构造步骤总复杂度。' },
    B6: { criteria: '标出界紧致成立、退化持平与结论反转的参数相变边界（E3/R2）', action: '给出优势成立—消失—反转的精确参数临界线（如维度、稀疏度或噪声阈值）。' },
  }),
  benchmark: Object.freeze({
    B1: { criteria: '通过抹除关键输入与同义改写防捷径探针（Q1/Q2）', action: '运行遮蔽核心上下文与改写题面探针，确认高分必须依赖目标能力而非表面格式泄露。' },
    B2: { criteria: '代表性开源基线享有同等提示/采样/解码预算（E1）', action: '给被测基线对齐同等上下文窗口、重试预算与后处理规则后再评判区分度。' },
    B3: { criteria: '新增评测维度独立区分贡献隔离且无冷门能力误伤（A1/A2/A3）', action: '验证新子集提供既有榜单无法覆盖的排名增益，并核查筛题规则未误删真实长尾难题。' },
    B4: { criteria: '跨随机种子排名稳定性、锁定题量零缩水且零未决质疑（R1）', action: '在完整锁定评测集（n_test === canonicalTestCount）上做多籽重测，确认模型排名一致且零未决质疑。' },
    B5: { criteria: '核算全套评测执行耗时、裁判开销与多预算档公平性（E2/E4）', action: '报告完整跑榜墙钟耗时与硬件/API 成本，并区分固定预算对比与放开预算上限对比。' },
    B6: { criteria: '剖析最弱能力切片与榜单区分度饱和/反转边界（E3/R2）', action: '披露最难子群切片得分分布，标出评测集在何种规模或领域偏移下失去区分力。' },
  }),
  data: Object.freeze({
    B1: { criteria: '严格防测试集污染与表面重复捷径核查（Q1/Q2）', action: '完成训练/测试近重复去重与污染扫描，确认下游涨分来自真实数据质量而非泄露。' },
    B2: { criteria: '同条件基础清洗配方同步喂给基线数据管线（E1）', action: '对基线数据集同等施加通用格式清洗与长度过滤，确认核心数据手术仍有净增益。' },
    B3: { criteria: '等token/等样本预算随机对照与稀缺子群零旁损审计（A1/A2/A3）', action: '对比同等训练预算的随机采样管线，并核查筛样未把高价值长尾稀缺子群误当噪声删掉。' },
    B4: { criteria: '固定下游测试集零缩水、多随机种子复训稳定且零未决质疑（R1）', action: '在完整锁定下游测试集（n_test === canonicalTestCount）上完成多随机种子训练均值与方差核验。' },
    B5: { criteria: '计入数据清洗、合成与打分筛样全周期回本账（E2/E4）', action: '把造数据与筛数据的 GPU/API 开销折算进总训练预算，确认跑赢同总算力直接多训基线。' },
    B6: { criteria: '披露最弱下游子群与配比失衡反转边界（E3/R2）', action: '报告最差子任务切片表现，标出合成比例或过滤率过高导致收益消失乃至反转的拐点。' },
  }),
  systems: Object.freeze({
    B1: { criteria: '真实端到端争用负载剖析而非空载微基准假象（Q1/Q2）', action: '先用端到端分段计时锁定占 70% 以上耗时的真实热路径瓶颈，排除空载缓存命中假象。' },
    B2: { criteria: '最近开源系统基线享有同等编译优化、预热与内存池预算（E1）', action: '给对比系统开启同等编译优化级别、批大小调优、连接/线程池与预热窗口后再比吞吐延迟。' },
    B3: { criteria: '保持同等资源配额的策略热替换隔离与尾延迟无旁损（A1/A2/A3，严禁做拆毁系统模块的伪消融）', action: '在相同内存与并发配额下将新调度/索引策略平滑替换为标准基线策略，确认 P99 尾延迟无退化旁损。' },
    B4: { criteria: '完整请求集零丢包缩水、多轮压测方差受控且零未决质疑（R1）', action: '在完整请求轨迹规模（n_test === canonicalTestCount）上完成多轮独立压测并清零未决质疑。' },
    B5: { criteria: '计入预热、建索引、GC/故障恢复全周期成本与重调参公平性（E2/E4）', action: '把冷启动建索引、状态迁移与故障恢复耗时计入端到端回本线，对比同硬件重调优后的基线。' },
    B6: { criteria: '高偏斜/突发争用最差负载切片与吞吐反转拐点（E3/R2）', action: '压测高偏斜读写与突发流量最惨切片，诚实标出新机制优势成立—持平—反转的负载临界点。' },
  }),
  'learning-method': Object.freeze({
    B1: { criteria: '10分钟病根探针锚定坏例且排除标签/评估捷径（Q1/Q2）', action: '基于开发集坏例分桶确认主攻病根，并通过防捷径核查确认增益非指标投机。' },
    B2: { criteria: '通用数据增强与训练超参配方同等喂给最近开源基线（E1）', action: '构建 E1 同条件增强基线（把新增训练技巧/数据预处理同等给最近基线），证明核心机制仍有净胜出。' },
    B3: { criteria: '等参数/等算力平滑替代消融（A2）、竞争解释拆解（A1）与子群零旁损（A3）', action: '用等参数/等 FLOPs 平滑模块替代硬删层伪消融，排除额外容量解释并确认未伤及其他子群。' },
    B4: { criteria: '多随机种子（>=3 seeds）统计显著、测试集零缩水且零未决质疑（R1）', action: '在完整锁定测试集（n_test === canonicalTestCount）上跑满 >=3 个随机种子并清零未决质疑。' },
    B5: { criteria: '计入预热/额外显存/训练推理全周期成本并区分重调超参公平性（E2/E4）', action: '核算全周期训练+推理时长与峰值显存回本账，并与同等预算重新调优超参的基线公平对比。' },
    B6: { criteria: '披露最弱子群切片（E3）与收益成立—消失—反转分布边界（R2）', action: '报告最差 5%~10% 子群切片得分，并测试噪声/分布偏移下方法收益从成立到消失乃至反转的边界。' },
  }),
});

export function evaluateSixBridgeCompletenessRadar({
  contributionType = 'learning-method',
  beatSota = false,
  rounds = [],
  baselines = {},
  topicMeta = {},
  openChallenges = [],
} = {}) {
  const rawType =
    contributionType === undefined || contributionType === null || String(contributionType).trim() === ''
      ? 'learning-method'
      : String(contributionType).trim().toLowerCase();
  if (!VALID_CONTRIBUTION_TYPES.has(rawType)) {
    throw makeError('INVALID_CONTRIBUTION_TYPE', `Invalid contributionType "${contributionType}" (expected theory, benchmark, data, systems, or learning-method).`);
  }

  const hasBeatSota = Boolean(beatSota);
  const phase = hasBeatSota ? 'convergence' : 'exploration';
  const safeRounds = Array.isArray(rounds) ? rounds.filter(isPlainObject) : [];
  const safeBaselines = isPlainObject(baselines) ? baselines : {};
  const safeMeta = isPlainObject(topicMeta) ? topicMeta : {};
  const checklist = isPlainObject(safeOwnGet(safeMeta, 'evidenceChecklist')) ? safeMeta.evidenceChecklist : {};
  const explicitBridges = isPlainObject(safeOwnGet(safeMeta, 'bridges')) ? safeMeta.bridges : {};

  const rawChallenges = Array.isArray(openChallenges)
    ? openChallenges
    : Array.isArray(safeOwnGet(safeMeta, 'openChallenges'))
      ? safeMeta.openChallenges
      : [];
  const activeChallenges = rawChallenges.filter(
    (c) => isPlainObject(c) && String(safeOwnGet(c, 'status') || 'OPEN').trim().toUpperCase() === 'OPEN'
  );
  const hasEvalFlawOpen = activeChallenges.some(
    (c) => String(safeOwnGet(c, 'kind') || '').trim().toUpperCase() === 'EVAL_FLAW'
  );

  const bridgeFlag = (id, key) =>
    safeOwnGet(explicitBridges, id) === true ||
    safeOwnGet(explicitBridges, key) === true ||
    safeOwnGet(checklist, id) === true ||
    safeOwnGet(checklist, key) === true ||
    safeOwnGet(safeMeta, key) === true ||
    safeRounds.some(
      (r) =>
        (Array.isArray(r.bridgesVerified) && (r.bridgesVerified.includes(id) || r.bridgesVerified.includes(key))) ||
        safeOwnGet(r, key) === true
    );

  const canonicalCountRaw = safeOwnGet(safeMeta, 'canonicalTestCount') ?? safeOwnGet(safeBaselines, 'canonicalTestCount');
  let testCountParityOk = true;
  if (canonicalCountRaw !== undefined && canonicalCountRaw !== null && canonicalCountRaw !== '') {
    const canonicalCount = Number(canonicalCountRaw);
    const observedCounts = [];
    const metaNTest = safeOwnGet(safeMeta, 'n_test') ?? safeOwnGet(safeMeta, 'nTest');
    if (metaNTest !== undefined && metaNTest !== null) observedCounts.push(Number(metaNTest));
    for (const r of safeRounds) {
      const rn = safeOwnGet(r, 'n_test') ?? safeOwnGet(r, 'nTest') ?? safeOwnGet(r.metrics, 'n_test');
      if (rn !== undefined && rn !== null) observedCounts.push(Number(rn));
    }
    testCountParityOk =
      Number.isFinite(canonicalCount) &&
      canonicalCount > 0 &&
      observedCounts.length > 0 &&
      observedCounts.every((n) => Number.isFinite(n) && n === canonicalCount);
  } else if (safeOwnGet(safeMeta, 'testCountLocked') === false) {
    testCountParityOk = false;
  }

  const b1Verified =
    !hasEvalFlawOpen &&
    (bridgeFlag('B1', 'problem_and_antishortcut') ||
      safeOwnGet(safeMeta, 'antiShortcutVerified') === true ||
      safeOwnGet(safeMeta, 'q2AntiShortcutVerified') === true ||
      safeOwnGet(safeMeta, 'diagnosticVerified') === true ||
      safeOwnGet(checklist, 'shortcutProbeQ2') === true ||
      safeOwnGet(checklist, 'q2AntiShortcutVerified') === true ||
      safeOwnGet(safeBaselines, 'antiShortcutVerified') === true ||
      safeOwnGet(safeBaselines, 'calibrated') === true ||
      safeRounds.some(
        (r) =>
          safeOwnGet(r, 'antiShortcutVerified') === true ||
          safeOwnGet(r, 'q2AntiShortcutVerified') === true ||
          safeOwnGet(r, 'diagnosticProbe') === true ||
          safeOwnGet(r.metrics, 'shortcutProbePassed') === true ||
          safeOwnGet(r.metrics, 'antiShortcutVerified') === true ||
          safeOwnGet(r.metrics, 'q2AntiShortcutVerified') === true
      ));

  const b2Verified =
    bridgeFlag('B2', 'enhanced_baseline_parity') ||
    safeOwnGet(safeMeta, 'e1EnhancedBaselineVerified') === true ||
    safeOwnGet(safeBaselines, 'enhancedParityVerified') === true ||
    safeOwnGet(safeBaselines, 'e1EnhancedBaseline') === true ||
    safeOwnGet(checklist, 'enhancedBaselineParity') === true ||
    safeOwnGet(checklist, 'e1EnhancedBaselineVerified') === true ||
    safeRounds.some(
      (r) =>
        safeOwnGet(r, 'enhancedBaselineParity') === true ||
        safeOwnGet(r, 'e1Verified') === true ||
        safeOwnGet(r, 'e1EnhancedBaselineVerified') === true ||
        safeOwnGet(r.metrics, 'e1EnhancedBaselineVerified') === true
    ) ||
    (rawType === 'theory' && safeOwnGet(safeBaselines, 'strongestPriorBoundCompared') === true);

  const a2MarkerOk =
    (safeOwnGet(safeMeta, 'a2IsoCapacityAblationVerified') === true && safeOwnGet(safeMeta, 'a3CollateralClean') !== false) ||
    (safeOwnGet(checklist, 'a2IsoCapacityAblationVerified') === true && safeOwnGet(checklist, 'a3CollateralClean') !== false) ||
    safeRounds.some(
      (r) =>
        (safeOwnGet(r, 'a2IsoCapacityAblationVerified') === true ||
          safeOwnGet(r.metrics, 'a2IsoCapacityAblationVerified') === true) &&
        safeOwnGet(r, 'a3CollateralClean') !== false &&
        safeOwnGet(r.metrics, 'a3CollateralClean') !== false
    );

  const b3Verified =
    bridgeFlag('B3', 'causal_isolation_ablation') ||
    a2MarkerOk ||
    safeOwnGet(checklist, 'isoCapacityAblation') === true ||
    safeOwnGet(checklist, 'competitiveAblation') === true ||
    safeOwnGet(safeMeta, 'isoCapacityAblation') === true ||
    (rawType === 'theory' &&
      (safeOwnGet(checklist, 'lemmaNecessity') === true ||
        safeOwnGet(safeMeta, 'counterexampleVerified') === true ||
        safeRounds.some((r) => safeOwnGet(r.metrics, 'counterexampleVerified') === true))) ||
    (rawType === 'systems' &&
      (safeOwnGet(checklist, 'mechanismToggleIsolation') === true ||
        safeOwnGet(safeMeta, 'pathwayIsolationVerified') === true ||
        safeRounds.some((r) => safeOwnGet(r, 'pathwayIsolationVerified') === true))) ||
    (rawType === 'data' && safeOwnGet(checklist, 'matchedRandomControl') === true && safeOwnGet(checklist, 'rareSubgroupCollateral') === true) ||
    safeRounds.some((r) => safeOwnGet(r, 'isoCapacityAblation') === true || safeOwnGet(r, 'causalIsolationVerified') === true);

  const multiSeedOrProofOk =
    rawType === 'theory'
      ? safeOwnGet(checklist, 'formalProofOrCounterexample') === true ||
        safeOwnGet(checklist, 'proofVerified') === true ||
        safeOwnGet(safeMeta, 'proofVerified') === true ||
        safeRounds.some((r) => safeOwnGet(r, 'proofVerified') === true || safeOwnGet(r.metrics, 'proofVerified') === true)
      : safeOwnGet(checklist, 'multiseed') === true ||
        safeOwnGet(safeMeta, 'multiseed') === true ||
        Number(safeOwnGet(safeMeta, 'seedCount') || 0) >= 3 ||
        safeRounds.some(
          (r) =>
            safeOwnGet(r, 'multiseed') === true ||
            Number(safeOwnGet(r, 'seedCount') || (Array.isArray(r.seeds) ? r.seeds.length : 0)) >= 3 ||
            Number(safeOwnGet(r.metrics, 'seedCount') || (Array.isArray(r.metrics?.seeds) ? r.metrics.seeds.length : 0)) >= 3
        );

  const b4Verified =
    activeChallenges.length === 0 && testCountParityOk && (bridgeFlag('B4', 'statistical_robustness') || multiSeedOrProofOk);

  const b5Verified =
    bridgeFlag('B5', 'lifecycle_cost_fairness') ||
    safeOwnGet(safeMeta, 'lifecycleCostVerified') === true ||
    safeOwnGet(safeMeta, 'e2LifecycleCostVerified') === true ||
    safeOwnGet(checklist, 'lifecycleCostFairness') === true ||
    safeOwnGet(checklist, 'e2LifecycleCostVerified') === true ||
    (rawType === 'theory' && safeOwnGet(safeMeta, 'complexityConstantsAccounted') === true) ||
    safeRounds.some(
      (r) =>
        safeOwnGet(r, 'lifecycleCostVerified') === true ||
        safeOwnGet(r, 'e2LifecycleCostVerified') === true ||
        safeOwnGet(r.metrics, 'e2LifecycleCostVerified') === true ||
        (safeOwnGet(r, 'setupCostAccounted') === true && safeOwnGet(r, 'budgetFairnessVerified') === true)
    );

  const b6Verified =
    bridgeFlag('B6', 'slice_and_reversal_boundary') ||
    safeOwnGet(safeMeta, 'reversalBoundaryVerified') === true ||
    safeOwnGet(safeMeta, 'r2ReversalBoundaryVerified') === true ||
    safeOwnGet(checklist, 'reversalBoundary') === true ||
    safeOwnGet(checklist, 'r2ReversalBoundaryVerified') === true ||
    (rawType === 'theory' && safeOwnGet(checklist, 'assumptionTightness') === true) ||
    (rawType === 'systems' && safeOwnGet(checklist, 'loadInversionBoundary') === true) ||
    safeRounds.some(
      (r) =>
        safeOwnGet(r, 'reversalBoundaryVerified') === true ||
        safeOwnGet(r, 'r2ReversalBoundaryVerified') === true ||
        safeOwnGet(r.metrics, 'r2ReversalBoundaryVerified') === true ||
        (safeOwnGet(r, 'worstSliceReported') === true && safeOwnGet(r, 'reversalBoundaryMapped') === true)
    );

  const guide = BRIDGE_GUIDANCE_BY_TYPE[rawType];
  const rawDefs = [
    { id: 'B1', key: 'problem_and_antishortcut', code: 'Q1/Q2', title: '问题效度与防捷径底线', verified: b1Verified },
    { id: 'B2', key: 'enhanced_baseline_parity', code: 'E1', title: '同条件增强最近基线', verified: b2Verified },
    { id: 'B3', key: 'causal_isolation_ablation', code: 'A1/A2/A3', title: '因果隔离与零旁损消融', verified: b3Verified },
    { id: 'B4', key: 'statistical_robustness', code: 'R1', title: '统计稳健性与测试集零缩水', verified: b4Verified },
    { id: 'B5', key: 'lifecycle_cost_fairness', code: 'E2/E4', title: '全周期回本成本与预算公平', verified: b5Verified },
    { id: 'B6', key: 'slice_and_reversal_boundary', code: 'E3/R2', title: '最弱子群与收益反转边界', verified: b6Verified },
  ];

  const bridges = rawDefs.map((d) => {
    const requiredNow = phase === 'convergence' ? true : d.id === 'B1';
    const status = d.verified ? 'verified' : requiredNow ? 'missing' : 'deferred_exploration';
    return {
      id: d.id,
      key: d.key,
      code: d.code,
      title: d.title,
      criteria: guide[d.id].criteria,
      verified: d.verified,
      requiredNow,
      status,
      nextAction: guide[d.id].action,
    };
  });

  const connectedCount = bridges.filter((b) => b.verified).length;
  const missingBridges = bridges.filter((b) => b.status === 'missing').map((b) => b.id);
  const deferredBridges = bridges.filter((b) => b.status === 'deferred_exploration').map((b) => b.id);
  const nextEvidenceActions = bridges
    .filter((b) => b.status === 'missing')
    .map((b) => `【${b.id} ${b.title} (${b.code})】${b.nextAction}`);

  const claimRangeAdvice =
    phase === 'exploration'
      ? b1Verified
        ? '当前处于未破基线探索期（B1 防捷径底线已守住，B2~B6 暂缓）：轻装冲刺主实验突破，暂不对外做有效性定论。'
        : '当前处于早期探索期且 B1 防捷径/病根效度尚未闭合：请先用 10 分钟微探针确认真病根并排除评测捷径。'
      : missingBridges.length === 0
        ? '六座证据桥（B1~B6）已全部连通：论文主张可覆盖实测验证的数据/负载区间，并按 B6 诚实标注收益消失与反转边界。'
        : `已突破基线进入收敛期（已连通 ${connectedCount}/6 座桥，待补 ${missingBridges.join('/')}）：结题前必须补齐缺失证据桥或严格收窄论文主张射程，严禁将未做同条件增强对比或未测反转边界的结果夸大为普适因果优势。`;

  return {
    contributionType: rawType,
    phase,
    beatSota: hasBeatSota,
    connectedCount,
    totalBridges: 6,
    allComplete: hasBeatSota && connectedCount === 6,
    bridges,
    missingBridges,
    deferredBridges,
    nextEvidenceActions,
    claimRangeAdvice,
  };
}
