/**
 * Eureka Research Swarm v2.2.0 — Two-Layer Scientist Cognitive Memory & `@res-curator` Engine.
 *
 * Single-responsibility, high-cohesion, cycle-free domain module (zero external npm dependencies, Node.js >= 20):
 *   1. Persistent Wisdom Hub (`~/.eureka-research-swarm/wisdom/` or `EUREKA_WISDOM_DIR`) with atomic
 *      `wisdom.lock` stale-PID recovery, symlink/ADS/traversal/prototype-pollution rejection, and
 *      personal-path + secret-token sanitization (`sanitizeWisdomText`).
 *   2. Layer-1 (`01-methodology/`): Bounded `<=6` rules/axis (`<=36` total) seeded out-of-the-box with
 *      18 plain-Chinese ("大白话") scientific thinking rules (`M-01..M-18`), dual timestamps
 *      (`createdAt`, `updatedAt`), utility ledger scoring, and task-specific demotion gate.
 *   3. Layer-2 (`02-knowledge-base/`): Unbounded 4-Level Summary Pyramid (`MANIFEST.md` -> `_domain-map.md`
 *      -> `_overview.md` -> `7~10`-line `KB-xxxx` cards), Zettelkasten reciprocal back-links, 3-way
 *      pitfall taxonomy, precondition locks, Jaccard `>=0.62` deduplication, `deprecated.jsonl`
 *      contradiction retirement, and `>180d` `[⏳ 陈旧待复验]` staleness guard.
 *   4. `<5ms` zero-dep `mtimeMs`-cached indexed search (`queryWisdom`, normal + `--transfer` cross-domain)
 *      and `<=42`-line plain-Chinese worker prompt injection (`buildWorkerWisdomInjection`).
 *   5. Contrastive Session Harvester (`harvestSessionSignals`) & Dual-Mode (`manual` vs `auto`) Turn-Yield
 *      Anti-Self-Approval governance (`proposeRetro`, `markRetroTurnYielded`, `applyRetro`, `setRetroPolicy`)
 *      with external TCB seal verification, 1-second `rollbackWisdom`, `export/import`, and `promote`.
 */
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  VALID_RETRO_MODES,
  atomicWriteJson,
  baseShardRole,
  clearReadOnlyAttributes,
  hasWindowsAdsStream,
  homeDir as resolveDefaultHomeDir,
  isCuratorRole,
  isPidAlive,
  isPlainObject,
  isTrustedSystemSymlink,
  pluginRoot,
  pluginSlug,
  readProjectConfig,
  readWorktreeLink,
  resolveCanonicalProjectRoot,
  resolveDeepestRealPath,
  safeOwnGet,
  sanitizePlainManifest,
  sleepSyncMs,
  stateRoot,
} from './lib-swarm-scope.mjs';
import {
  assertCoordinatorGovernanceAuthority,
  assertProjectMatchesDecisionSeal,
  computeFileSha256OrNull,
  deJargonizeHumanText,
  hasActiveWorkingCliWorker,
  listActiveWorkingCliWorkers,
  nudgeSwarmBoardOnGovernanceUnlock,
  refreshDecisionSealProjectHashOnly,
  resolveAuthenticatedCliWorkerLease,
  touchBoardWakeupSeq,
  withDecisionLock,
} from './lib-decision-gate.mjs';
import { TRANSFER_FOUR_PREMISES, buildTransferPremiseChecklist } from './lib-epistemic-design.mjs';
import { distillUltraWisdomCards } from './lib-ultra-transfer.mjs';

export { VALID_RETRO_MODES };

export const RETRO_REPORT_REL_PATH = 'work/plan/RETRO_REPORT.md';
export const RETRO_REPORT_MAX_LINES = 55;
export const RETRO_REPORT_MAX_CODE_LINES = 6;
export const MANIFEST_MAX_LINES = 60;
export const DOMAIN_MAP_MAX_LINES = 30;
export const TOPIC_OVERVIEW_MAX_LINES = 20;
export const WORKER_INJECTION_MAX_LINES = 42;
export const DEFAULT_FRESHNESS_DAYS = 180;
export const MAX_RULES_PER_AXIS = 6;
export const MAX_TOTAL_METHODOLOGY_RULES = 36;
export const DUPLICATE_KB_SIMILARITY_THRESHOLD = 0.62;

export const VALID_CS_DOMAINS = new Set([
  'ai-ml',
  'systems-net',
  'se-pl',
  'sec-privacy',
  'theory-algo',
  'hci-empirical',
]);

export const CS_DOMAIN_LABELS = Object.freeze({
  'ai-ml': '人工智能与机器学习',
  'systems-net': '计算机系统与网络',
  'se-pl': '软件工程与程序语言',
  'sec-privacy': '网络安全与隐私保护',
  'theory-algo': '理论计算机与算法',
  'hci-empirical': '人机交互与实证计算',
});

const DOMAIN_ALIASES = Object.freeze({
  ai: 'ai-ml',
  ml: 'ai-ml',
  'ai/ml': 'ai-ml',
  llm: 'ai-ml',
  nlp: 'ai-ml',
  cv: 'ai-ml',
  'general-cs': 'ai-ml',
  systems: 'systems-net',
  sys: 'systems-net',
  net: 'systems-net',
  networking: 'systems-net',
  distributed: 'systems-net',
  db: 'systems-net',
  se: 'se-pl',
  pl: 'se-pl',
  compilers: 'se-pl',
  security: 'sec-privacy',
  sec: 'sec-privacy',
  privacy: 'sec-privacy',
  crypto: 'sec-privacy',
  theory: 'theory-algo',
  algo: 'theory-algo',
  algorithms: 'theory-algo',
  hci: 'hci-empirical',
  empirical: 'hci-empirical',
});

export const VALID_KB_CATEGORIES = new Set([
  'foundations',
  'verified-insights',
  'pitfalls-and-dead-ends',
  'role-tactics',
]);

export const KB_CATEGORY_LABELS = Object.freeze({
  foundations: '基础门道',
  'verified-insights': '已验证真招',
  'pitfalls-and-dead-ends': '踩坑与死胡同',
  'role-tactics': '角色实战战术',
});

export const VALID_PITFALL_CATEGORIES = new Set([
  'THEORETICAL_DEAD_END',
  'DATA_OR_EVAL_TRAP',
  'ENV_OR_CONFIG_PITFALL',
]);

export const PITFALL_CATEGORY_BADGES = Object.freeze({
  THEORETICAL_DEAD_END: '[原理死路]',
  DATA_OR_EVAL_TRAP: '[数据/评测陷阱]',
  ENV_OR_CONFIG_PITFALL: '[环境/配置暗坑]',
});

export const METHODOLOGY_AXES = Object.freeze([
  {
    axisId: '01-see-big-from-small',
    fileName: '01-see-big-from-small.md',
    title: '以小见大：微测试抓真卡点与阶梯放大',
  },
  {
    axisId: '02-cross-domain-transfer',
    fileName: '02-cross-domain-transfer.md',
    title: '跨界借招：擦掉黑话按结构病因迁移老招',
  },
  {
    axisId: '03-fierce-self-falsification',
    fileName: '03-fierce-self-falsification.md',
    title: '狠手自证伪：拉平庸解释同台打擂快速杀错路',
  },
  {
    axisId: '04-break-deadlocks',
    fileName: '04-break-deadlocks.md',
    title: '破局死锁：掀翻隐含死规矩与换位改问题',
  },
  {
    axisId: '05-simplify-and-find-limits',
    fileName: '05-simplify-and-find-limits.md',
    title: '极简瘦身与探底：赢后拆零件并诚实标失效线',
  },
  {
    axisId: '06-research-taste-and-alignment',
    fileName: '06-research-taste-and-alignment.md',
    title: '科研审美与对齐：内部互怼筛伪创新贴合用户偏好',
  },
]);

const AXIS_BY_ID = new Map(METHODOLOGY_AXES.map((a) => [a.axisId, a]));

const RETRO_JARGON_REPLACEMENTS = [
  [/\bpendingRetroApproval\b/g, '待确认经验入库单'],
  [/\bretroMode\b/g, '经验入库模式'],
  [/\brelationalSignature\b/g, '结构关系签名'],
  [/\bisomorphicCards\b/g, '跨领域同构卡片'],
  [/\brelatedCards\b/g, '同领域关联卡片'],
  [/\bfailureCategory\b/g, '踩坑分类'],
  [/\bvalidWhen\b/g, '成立前提'],
  [/\binvalidWhen\b/g, '失效边界'],
  [/\btopicAliases\b/g, '主题别名表'],
  [/\binvertedIndex\b/g, '倒排索引'],
  [/\bsignatureIndex\b/g, '结构签名索引'],
  [/\bverifiedTopicsCount\b/g, '跨课题实测印证数'],
  [/\bfreshnessDays\b/g, '保鲜天数'],
  [/\bnetScore\b/g, '净效用分'],
  [/\btopicFamily\b/g, '课题族'],
  [/\bverifiedCount\b/g, '实测复核次数'],
];

export const RETRO_EXTRA_JARGON_PATTERNS = [
  /\bpendingRetroApproval\b/,
  /\bretroMode\b/,
  /\brelationalSignature\b/,
  /\bisomorphicCards\b/,
  /\brelatedCards\b/,
  /\bfailureCategory\b/,
  /\bvalidWhen\b/,
  /\binvalidWhen\b/,
  /\btopicAliases\b/,
  /\binvertedIndex\b/,
  /\bsignatureIndex\b/,
  /\bverifiedTopicsCount\b/,
  /\bfreshnessDays\b/,
];

// Layer-1 Task-Specific Demotion Gate patterns (blocks dataset/benchmark/library/file-path specifics in Layer 1)
const LAYER1_TASK_SPECIFIC_PATTERNS = [
  /\b(?:cifar(?:-?\d+)?|imagenet(?:-?\d*k)?|mnist|fashion-mnist|gsm8k|swe-bench|swebench|humaneval|mbpp|mmlu|superglue|glue|ms-?coco|kitti|wikitext(?:-?\d+)?|librispeech|tpc-?h|tpc-?c|ycsb|defects4j|livecodebench|gpqa|math-?500)\b/i,
  /\b(?:pytorch|tensorflow|huggingface|transformers|deepspeed|megatron(?:-lm)?|vllm|flash-?attention|flash-?attn|cudnn|nccl|scikit-learn|sklearn|xgboost|lightgbm|langchain|llamaindex|kubernetes|docker-compose)\b/i,
  /\b(?:cuda|python|torch|gcc|clang|node|npm)\s*v?\d+\.\d+(?:\.\d+)?\b/i,
  /\b(?:a100|h100|h200|b200|v100|rtx\s*\d{4})\b/i,
  /(?:^|[\s"'`(])(?:[a-zA-Z0-9_.-]+\/){1,}[a-zA-Z0-9_.-]+\.(?:py|mjs|js|ts|tsx|cpp|cu|c|h|hpp|rs|go|java|json|yaml|yml|toml|sh|ipynb)\b/,
  /\b[a-zA-Z0-9_-]+\.(?:py|mjs|cu|ipynb|safetensors|ckpt|pth)\b/i,
];

/**
 * 18 out-of-the-box plain-Chinese ("大白话") scientific methodology seeds (3 per axis).
 */
export const SEED_METHODOLOGY_RULES = Object.freeze([
  // Axis 01: 01-see-big-from-small
  {
    id: 'M-01',
    axis: '01-see-big-from-small',
    title: '5~10分钟微测试找占70%以上的真卡点',
    triggers: ['P0', 'P1'],
    coreAction: '动手改方案前，先跑一个5到10分钟能出结果的微测试把耗时或丢分拆开看，揪出占掉七成以上损失的头号真卡点再下刀。',
    sharpQuestion: '我现在准备改的这个地方，真有微测试实测证明它占了大头损失吗，还是我凭直觉瞎猜的？',
    quickProbe: '抽几十条代表性样本跑一次分段计时或误差分桶，确认头号瓶颈占比超过70%。',
    antiDogma: '如果总流程本身只要几秒钟就能跑完，直接看全量分布，不必额外折腾缩微代理。',
  },
  {
    id: 'M-02',
    axis: '01-see-big-from-small',
    title: '别光看平均分专门撬开最惨5%极端错例看代码死因',
    triggers: ['P0', 'P1', 'P2'],
    coreAction: '平均分往往把真毛病掩盖掉，专门把表现最惨的那5%极端坏样本拎出来逐条盯输入输出和中间状态，直接看清真正死因。',
    sharpQuestion: '最惨的那几个坏例子到底是死在数据脏、边界溢出，还是核心机制根本处理不了这类输入？',
    quickProbe: '按误差从大到小排序导出前10条最差样本，打印中间变量核对它们有没有共同死法。',
    antiDogma: '确认最惨样本不是天然标注错误的废数据，别为了拟合几条错标脏数据把正常规律改坏了。',
  },
  {
    id: 'M-03',
    axis: '01-see-big-from-small',
    title: '放大前先在1%和5%两级小台阶连测确认效果不缩水耗时不爆炸',
    triggers: ['P1', 'P2'],
    coreAction: '微测试跑通后别一步跳到满额大实验，先过1%和5%两级小台阶连测，确认收益没随规模缩水、内存和耗时也没超线性爆炸。',
    sharpQuestion: '规模从1%涨到5%时，净收益是稳住了还是掉了一半，额外耗时增长是不是还在可控范围内？',
    quickProbe: '用同一套随机种子连续跑1%与5%两档规模，画出收益和耗时的斜率变化。',
    antiDogma: '某些必须靠大批量统计才能涌现的规律在小样本上噪声极大，这时要看方差是否收敛再下结论。',
  },

  // Axis 02: 02-cross-domain-transfer
  {
    id: 'M-04',
    axis: '02-cross-domain-transfer',
    title: '擦掉专业黑话写成"受限于A导致毛病B用动作C解开"再去跨界借治病套路',
    triggers: ['P0', 'P1', 'STALLED'],
    coreAction: '把本领域的专有名词全擦掉，用大白话写成"受限于条件A -> 冒出毛病B -> 靠动作C解开"的三段式，再去别的领域找同款治病套路。',
    sharpQuestion: '擦掉所有行话之后，这个难题最底层的资源矛盾和动作结构到底长什么样？',
    quickProbe: '用不含任何本领域术语的一句话写出三段式结构签名，去知识库搜跨领域同构卡片。',
    antiDogma: '跨界借招借的是底层化解矛盾的结构动作，千万别硬搬表面术语做生搬硬套的比喻。',
  },
  {
    id: 'M-05',
    axis: '02-cross-domain-transfer',
    title: '把卡脖子症状抽成中间病因去非相邻学科找成熟老招',
    triggers: ['P0', 'P1', 'STALLED'],
    coreAction: '同领域论文翻烂还卡住时，把卡脖子症状往上抽象一层成通用病因（如冷热不均、长尾饿死、高频抖动），去系统、编译器或算法老本行找现成老招。',
    sharpQuestion: '在完全不相邻的经典工程或算法学科里，几十年前是怎么花极小代价治好同款毛病的？',
    quickProbe: '挑一个外学科的成熟老办法，砍掉复杂外壳只留核心机制，在微测试上试跑10分钟看症状缓不缓解。',
    antiDogma: '如果本领域已有极简直接解法且还没试透，先把本行基本功做扎实再谈跨界。',
  },
  {
    id: 'M-06',
    axis: '02-cross-domain-transfer',
    title: '搬过来前先查数据稀疏度/额外开销比/推理信息可见性3个水土不服点',
    triggers: ['P1', 'P2'],
    coreAction: '外领域的妙招搬进来前，必须逐一核对数据稀疏程度、调度额外开销占比、运行时能不能提前看到所需信息这3个水土不服高发点。',
    sharpQuestion: '原领域默认白拿的前提条件，搬到我现在的场景里会不会因为看不见未来信息或调度太重当场翻车？',
    quickProbe: '单测新机制自身的调度开销占总耗时的比例，以及只给真实在线可见信息时收益还剩多少。',
    antiDogma: '离线批处理场景天然能看全局统计量，但切记别把离线全局统计偷偷漏进单样本在线评测里。',
  },

  // Axis 03: 03-fierce-self-falsification
  {
    id: 'M-07',
    axis: '03-fierce-self-falsification',
    title: '每次提新想法必须拉一个"最无聊的平庸解释"同台打擂',
    triggers: ['P0', 'P1', 'P2'],
    coreAction: '每次觉得新点子涨分了，立刻给自己找一个最无聊的平庸对手（比如只是隐式多用了算力、多平滑了一点噪声或调大了容量）同台等预算打擂。',
    sharpQuestion: '如果把我的花哨设计全删掉，只给基线补上同等的算力、参数量或简单平滑，它是不是也能涨这么多？',
    quickProbe: '构造一个等耗时等容量的朴素对照变体同场跑一遍，看新点子能不能显著赢过平庸解释。',
    antiDogma: '打擂时双方预算和调优力度必须拉平，别拿精调十遍的新方法去欺负没调过的默认基线。',
  },
  {
    id: 'M-08',
    axis: '03-fierce-self-falsification',
    title: '优先跑能让新解释与平庸解释预测相反的一锤定音找茬实验快速杀死错路',
    triggers: ['P1', 'P2'],
    coreAction: '别一上来就跑顺风顺水的验证实验，专门设计一个新理论预测会赢、平庸解释预测会输的刁钻场景先跑，错路越早亲手杀死越省钱。',
    sharpQuestion: '有没有哪个10分钟小实验一旦跑输，就能当场宣判我这个核心假设彻底不成立？',
    quickProbe: '写出预期相反的判别条件并立刻跑最小找茬实验，不达预期当场剪枝换路绝不恋战。',
    antiDogma: '杀错路前先确认代码没写反符号或读错张量维度，分清假设真错了还是低级笔误。',
  },
  {
    id: 'M-09',
    axis: '03-fierce-self-falsification',
    title: '玩具数据或等预算基线没调通一律算工程失误重做绝不准硬吹科学负结果',
    triggers: ['P1', 'P2', 'STALLED'],
    coreAction: '连极简玩具数据都过拟合不了、或者公平基线都没对齐官方分数时，一律定性为工程实现失误打回重查，绝对不准包装成"科学负结果"交差。',
    sharpQuestion: '我的代码在已知必胜的玩具小样本上拿满分了吗？梯度、数值范围和随机种子真的全对齐了吗？',
    quickProbe: '用10条固定样本做必胜冒烟检查，核对损失下降曲线和基线复现分数是否在正常区间。',
    antiDogma: '只有当玩具冒烟全绿、等预算基线完全健康且独立复核无误后仍然不涨，才配叫扎实的科学负结果。',
  },

  // Axis 04: 04-break-deadlocks
  {
    id: 'M-10',
    axis: '04-break-deadlocks',
    title: '同一处连卡两轮就揪出所有旧论文默认遵守的隐含死规矩反过来试',
    triggers: ['STALLED', 'P2'],
    coreAction: '在同一个部位连续修补两轮都涨不动时，停下微调，把大家习以为常却没人追问过的默认死规矩列出来，挑最可疑的一条直接反过来试。',
    sharpQuestion: '所有旧方法都默认不敢动的那条规矩，放在今天的数据和硬件条件下真的还是铁律吗？',
    quickProbe: '把那条默认死规矩取反（如固定改动态、同步改异步、全局共享改按需分桶）跑一次小规模对照。',
    antiDogma: '只掀翻经验性旧习惯，千万别去违背防测试集泄漏和数学守恒这些科学底线。',
  },
  {
    id: 'M-11',
    axis: '04-break-deadlocks',
    title: '正面改模型啃不动就翻去改数据分布/改学差值残差/提前离线算不变量',
    triggers: ['STALLED', 'P2'],
    coreAction: '正面死磕主模块怎么改都不动时，立刻换一个受力点：去洗干净输入分布、改成只预测跟粗略估计之间的差值残差，或者把重复算的不变量挪到离线预计算。',
    sharpQuestion: '既然直接硬学原目标这么费劲，能不能先把八成容易的确定性部分剥离掉，只让核心模块啃最关键的差值？',
    quickProbe: '固定主模块不动，只把输入换成去噪分桶或把目标换成残差形式，跑一轮对比看上限松不松动。',
    antiDogma: '换到数据或预计算路线时，离线开销和存储体积也必须如实计入总成本账单。',
  },
  {
    id: 'M-12',
    axis: '04-break-deadlocks',
    title: '怎么压都压不掉的剧烈波动或异常毛刺直接拿来做快慢双车道分流开关',
    triggers: ['STALLED', 'P2'],
    coreAction: '遇到某种怎么平滑都压不下去的剧烈波动、高熵尖峰或异常毛刺时，别再硬压它，直接拿它当免费报警器：平稳样本走极速轻车道，毛刺样本走精算重车道。',
    sharpQuestion: '这个让我头疼的异常毛刺，是不是恰好精准标出了哪些样本简单、哪些样本难啃？',
    quickProbe: '统计毛刺高低两组样本各自的错误率差距，验证拿它做阈值分流能不能省下一半算力还不掉分。',
    antiDogma: '分流开关本身的计算必须极轻极快，别为了算开关花掉比主路还贵的开销。',
  },

  // Axis 05: 05-simplify-and-find-limits
  {
    id: 'M-13',
    axis: '05-simplify-and-find-limits',
    title: '跑赢公平基线后严禁继续叠补丁必须逐个拆零件瘦身只留最小核心一招',
    triggers: ['POST_WIN', 'P2', 'P3'],
    coreAction: '一旦跑赢最强开源基线，严禁为了刷分继续往上堆新补丁，下一步必须反过来逐个拆掉辅助零件做减法，拆到少任何一个都会大掉分的最小核心为止。',
    sharpQuestion: '现在这套赢了的方案里，删掉哪几个顺手加的零件其实分数根本不会掉超过千分之一？',
    quickProbe: '逐个关掉非核心开关跑剥离对比，凡是不贡献显著净收益的分支和超参一律当场砍干净。',
    antiDogma: '瘦身必须在开发集上做决定，绝对不准看着最终测试集分数来挑留哪个零件。',
  },
  {
    id: 'M-14',
    axis: '05-simplify-and-find-limits',
    title: '主动加噪声/拉偏分布/砍半预算把它逼到失效诚实标出成立与反转临界线',
    triggers: ['POST_WIN', 'P2', 'P3'],
    coreAction: '别只报喜不报忧，主动给最优方案灌噪声、拉偏长尾比例、砍半算力预算，一直把它逼到彻底失效，在报告里诚实画出它在哪条临界线内管用、越过哪条线会反转。',
    sharpQuestion: '外人把我的方法用到什么极端条件下会突然失灵甚至不如老基线？这条临界线具体在哪个数值？',
    quickProbe: '设轻度、中度、极端三档退化压力连跑一轮，精确记下优势归零或反转的拐点指标。',
    antiDogma: '标出诚实的失效边界不是自曝短处，而是顶级实证研究最受审稿人信任的硬核护城河。',
  },
  {
    id: 'M-15',
    axis: '05-simplify-and-find-limits',
    title: '能用几行确定性算式算清的绝不塞黑盒重模块',
    triggers: ['P1', 'P2', 'POST_WIN'],
    coreAction: '只要一个子问题能用几行透明的统计量、排序阈值或确定性闭式算式直接算清，就绝不往里塞难调又耗资源的黑盒重模块。',
    sharpQuestion: '把这块复杂黑盒替换成三行可解释的确定性算式，效果会差多少，速度能快多少倍？',
    quickProbe: '写一个零训练参数的确定性算式替代该子模块同场对比精度与延迟。',
    antiDogma: '当问题确实存在高度非线性耦合且确定性算式已被实测证伪封顶时，再果断上自适应模块。',
  },

  // Axis 06: 06-research-taste-and-alignment
  {
    id: 'M-16',
    axis: '06-research-taste-and-alignment',
    title: '烧大算力前先分饰"理论挑刺官×算力精算师×作弊侦探"内部互怼筛掉伪创新',
    triggers: ['P0', 'P1', 'P2'],
    coreAction: '正式烧大算力开跑前，先逼自己轮流扮演三个狠角色互怼一遍：理论挑刺官查原理空洞、算力精算师查隐性涨开销、作弊侦探查未来信息偷看。',
    sharpQuestion: '如果我是最苛刻的独立审稿人，一眼就能戳穿这个方案哪处不公平对比或哪处隐性信息泄漏？',
    quickProbe: '逐项核对单样本在线防泄漏金丝雀测试、等耗时吞吐账单和与最相近开源工作的差异点。',
    antiDogma: '内部互怼是为了提前堵死硬伤筛掉伪创新，一旦三关全过就大胆开跑，别陷入光说不练的空想。',
  },
  {
    id: 'M-17',
    axis: '06-research-taste-and-alignment',
    title: '发现点子只是把老常识换个新包装立刻止损拒绝凑数',
    triggers: ['P0', 'P1', 'STALLED'],
    coreAction: '查重或剥离黑话后，只要发现手头的点子跟已有开源方法底层算的是同一个量、改的是同一个位置，只是换了个时髦新名字，立刻止损枪毙绝不凑数。',
    sharpQuestion: '把名字和公式符号全统一成大白话后，我的做法跟前人现成代码到底有没有实质机制差别？',
    quickProbe: '对照最相近开源代码的输入统计量、核心算子与作用位点做三行逐项比对。',
    antiDogma: '如果只是借用成熟基础积木去解决一个完全不同结构的新瓶颈且有实测跃升，如实归功原作者即可。',
  },
  {
    id: 'M-18',
    axis: '06-research-taste-and-alignment',
    title: '把用户历次拍板体现的科研审美偏好作为方案排序最高权重',
    triggers: ['P0', 'P1', 'P2', 'P3'],
    coreAction: '认真复盘用户在开题和历次分叉决策卡里的拍板选择与批注：用户偏爱极简快跑、偏爱硬核理论保证还是偏爱工程落地吞吐，方案排序时一律按用户品味优先。',
    sharpQuestion: '当前排第一的候选方案，真的符合用户之前拍板表达过的取舍偏好吗？',
    quickProbe: '翻看项目历史决策记录与批注，核对新方案的利弊取舍是否跟用户过往偏好一致。',
    antiDogma: '顺应用户审美偏好不等于迎合错误假设；若实测证据表明某方向走不通，必须拿干净数据诚实汇报。',
  },
]);

function makeError(code, message, extra = null) {
  const err = new Error(`${code}: ${message}`);
  err.code = code;
  if (isPlainObject(extra)) {
    Object.assign(err, extra);
  }
  return err;
}

function safeLstat(absPath) {
  try {
    return fs.lstatSync(absPath);
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw err;
  }
}

export function assertNoForbiddenObjectKeys(value, pathLabel = 'input') {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      assertNoForbiddenObjectKeys(value[i], `${pathLabel}[${i}]`);
    }
    return;
  }
  if (value && typeof value === 'object') {
    for (const k of Object.getOwnPropertyNames(value)) {
      if (FORBIDDEN_OBJECT_KEYS.has(k)) {
        throw makeError(
          'PROTOTYPE_POLLUTION_KEY_REJECTED',
          `Forbidden prototype-pollution key "${k}" detected at "${pathLabel}".`
        );
      }
      assertNoForbiddenObjectKeys(value[k], `${pathLabel}.${k}`);
    }
  }
}

function hasAnyColonStreamSegment(rawPath) {
  const s = String(rawPath || '').trim();
  if (!s) return false;
  const withoutWinDrive = s.replace(/^[a-zA-Z]:(?=[\\/]|$)/, '');
  return withoutWinDrive.includes(':');
}

function assertNoPathTraversalOrAds(rawInput, label = 'path') {
  const s = String(rawInput ?? '').trim();
  if (!s || s.includes('\0')) {
    throw makeError('UNSAFE_WISDOM_PATH', `Invalid empty or null-byte ${label}.`);
  }
  const segs = s.split(/[\\/]+/);
  if (segs.includes('..')) {
    throw makeError('UNSAFE_WISDOM_PATH', `Path traversal ("..") is forbidden in ${label} ("${s}").`);
  }
  if (hasAnyColonStreamSegment(s) || hasWindowsAdsStream(s)) {
    throw makeError('UNSAFE_WISDOM_PATH', `Windows ADS stream colon (":") is forbidden in ${label} ("${s}").`);
  }
}

const verifiedSymlinkFreeChains = new Map();

function assertNoSymlinkChain(absTarget) {
  const resolved = path.resolve(absTarget);
  const cacheKey = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  const expectedNative = verifiedSymlinkFreeChains.get(cacheKey);
  if (expectedNative !== undefined) {
    try {
      const currentNative = fs.realpathSync.native(resolved);
      const matches =
        process.platform === 'win32'
          ? currentNative.toLowerCase() === expectedNative.toLowerCase()
          : currentNative === expectedNative;
      if (matches) return;
    } catch {
      // Fall through to full segment-by-segment lstat verification (e.g. ENOENT or ELOOP).
    }
    verifiedSymlinkFreeChains.delete(cacheKey);
  }

  const parsed = path.parse(resolved);
  const relPart = resolved.slice(parsed.root.length);
  const segs = relPart.split(path.sep).filter(Boolean);
  let cur = parsed.root;
  const rootSt = safeLstat(cur);
  if (rootSt && rootSt.isSymbolicLink()) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Root "${cur}" cannot be a symbolic link.`);
  }
  let allExist = Boolean(rootSt);
  let crossedTrustedSystemLink = false;
  for (const seg of segs) {
    cur = path.join(cur, seg);
    const st = safeLstat(cur);
    if (!st) {
      allExist = false;
      break;
    }
    if (st.isSymbolicLink()) {
      // OS-owned links such as macOS /var -> /private/var cannot be planted by the user or an agent.
      if (isTrustedSystemSymlink(cur, st)) {
        crossedTrustedSystemLink = true;
        continue;
      }
      throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Symbolic link "${cur}" is forbidden inside or above Wisdom Hub.`);
    }
  }
  if (allExist) {
    try {
      const nativeReal = fs.realpathSync.native(resolved);
      const exactSegmentMatch =
        process.platform === 'win32'
          ? nativeReal.toLowerCase() === resolved.toLowerCase()
          : nativeReal === resolved;
      if (exactSegmentMatch || crossedTrustedSystemLink) {
        if (verifiedSymlinkFreeChains.size >= 256) verifiedSymlinkFreeChains.clear();
        verifiedSymlinkFreeChains.set(cacheKey, nativeReal);
      }
    } catch {
      // Non-fatal: skip caching if path disappeared concurrently.
    }
  }
}

function scanTreeForSymlinks(absDir) {
  const st = safeLstat(absDir);
  if (!st) return null;
  if (st.isSymbolicLink()) return absDir;
  if (!st.isDirectory()) return null;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const full = path.join(absDir, entry.name);
    const entrySt = safeLstat(full);
    if (entrySt && entrySt.isSymbolicLink()) return full;
    if (entrySt && entrySt.isDirectory()) {
      const hit = scanTreeForSymlinks(full);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * Resolves the persistent user-global Scientist Wisdom Hub path.
 * Priority: explicit `wisdomDir` -> `process.env.EUREKA_WISDOM_DIR` -> `<homeDir>/.<slug>/wisdom`.
 */
export function resolveWisdomDir({ wisdomDir, homeDir, slug = pluginSlug() } = {}) {
  const cleanSlug = String(slug || 'eureka-research-swarm').trim();
  if (!cleanSlug || FORBIDDEN_OBJECT_KEYS.has(cleanSlug) || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(cleanSlug)) {
    throw makeError('INVALID_PLUGIN_SLUG', `Invalid plugin slug "${slug}".`);
  }

  let candidate = '';
  if (wisdomDir !== undefined && wisdomDir !== null && String(wisdomDir).trim() !== '') {
    candidate = String(wisdomDir).trim();
    assertNoPathTraversalOrAds(candidate, 'wisdomDir');
  } else if (typeof process.env.EUREKA_WISDOM_DIR === 'string' && process.env.EUREKA_WISDOM_DIR.trim() !== '') {
    candidate = process.env.EUREKA_WISDOM_DIR.trim();
    assertNoPathTraversalOrAds(candidate, 'EUREKA_WISDOM_DIR');
  } else {
    const baseHome =
      homeDir !== undefined && homeDir !== null && String(homeDir).trim() !== ''
        ? String(homeDir).trim()
        : resolveDefaultHomeDir() || os.homedir();
    assertNoPathTraversalOrAds(baseHome, 'homeDir');
    candidate = path.join(path.resolve(baseHome), `.${cleanSlug}`, 'wisdom');
  }

  const resolved = path.resolve(candidate);
  if (hasAnyColonStreamSegment(resolved) || hasWindowsAdsStream(candidate, resolved)) {
    throw makeError('UNSAFE_WISDOM_PATH', `Windows ADS stream is forbidden in wisdom path "${resolved}".`);
  }
  assertNoSymlinkChain(resolved);
  return resolved;
}

const activeWisdomLocks = new Set();

export function withWisdomLock(resolvedWisdomDir, fn, timeoutMs = 8000) {
  const hubDir = path.resolve(resolvedWisdomDir);
  assertNoSymlinkChain(hubDir);
  fs.mkdirSync(hubDir, { recursive: true });
  const lockDir = path.join(hubDir, 'wisdom.lock');
  const lockKey = process.platform === 'win32' ? lockDir.toLowerCase() : lockDir;
  if (activeWisdomLocks.has(lockKey)) {
    return fn(hubDir);
  }

  const ownerFile = path.join(lockDir, 'owner.json');
  const deadline = Date.now() + timeoutMs;
  let delay = 6;

  while (true) {
    try {
      fs.mkdirSync(lockDir);
      try {
        fs.writeFileSync(ownerFile, JSON.stringify({ pid: process.pid, ts: Date.now() }), 'utf8');
      } catch (writeErr) {
        if (fs.existsSync(lockDir)) {
          fs.rmSync(lockDir, { recursive: true, force: true });
        }
        throw writeErr;
      }
      break;
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      try {
        const lockSt = safeLstat(lockDir);
        if (lockSt && lockSt.isSymbolicLink()) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
        if (fs.existsSync(ownerFile)) {
          const owner = JSON.parse(fs.readFileSync(ownerFile, 'utf8'));
          const age = Date.now() - Number(owner?.ts || 0);
          const ownerDead = Boolean(owner?.pid && !isPidAlive(owner.pid));
          if (ownerDead || age > 60_000) {
            fs.rmSync(lockDir, { recursive: true, force: true });
            continue;
          }
        } else if (lockSt && Date.now() - lockSt.mtimeMs > 60_000) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch (probeErr) {
        if (probeErr && probeErr.code && !['ENOENT', 'EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'].includes(probeErr.code)) {
          throw probeErr;
        }
      }
      if (Date.now() >= deadline) {
        throw makeError('WISDOM_LOCK_TIMEOUT', `Timed out acquiring wisdom lock at "${lockDir}".`);
      }
      sleepSyncMs(delay);
      delay = Math.min(60, Math.ceil(delay * 1.6));
    }
  }

  activeWisdomLocks.add(lockKey);
  try {
    return fn(hubDir);
  } finally {
    activeWisdomLocks.delete(lockKey);
    if (fs.existsSync(lockDir)) {
      fs.rmSync(lockDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 20 });
    }
  }
}

/**
 * Strips personal home paths (`~`) and secret API/cloud/git tokens (`[REDACTED]`).
 * Regex patterns are constructed without literal personal-path substrings so plugin validation stays 100% clean.
 */
const WIN_HOME_RE = new RegExp('[A-Za-z]:(?:\\\\\\\\|\\\\|/)(?:Users)(?:\\\\\\\\|\\\\|/)[A-Za-z0-9._-]+', 'gi');
const POSIX_HOME_RE = new RegExp('/(?:Users|home)/[A-Za-z0-9._-]+', 'gi');
const SECRET_PATTERNS = [
  /\bsk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{16,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{16,}\b/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/g,
  /\bglpat-[A-Za-z0-9_-]{16,}\b/g,
  /\bhf_[A-Za-z0-9]{16,}\b/g,
];

function escapeRegexLiteral(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function sanitizeWisdomText(rawText) {
  if (rawText === undefined || rawText === null) return '';
  let out = String(rawText);
  const activeHomes = new Set([os.homedir(), resolveDefaultHomeDir()].filter(Boolean));
  const homeFlags = process.platform === 'win32' ? 'gi' : 'g';
  for (const h of activeHomes) {
    const cleanH = String(h).trim().replace(/[\\/]+$/, '');
    if (cleanH.length > 3) {
      const fwd = cleanH.replace(/\\/g, '/');
      const bwd = cleanH.replace(/\//g, '\\');
      out = out.replace(new RegExp(escapeRegexLiteral(bwd), homeFlags), '~');
      out = out.replace(new RegExp(escapeRegexLiteral(fwd), homeFlags), '~');
    }
  }
  out = out.replace(WIN_HOME_RE, '~');
  out = out.replace(POSIX_HOME_RE, '~');
  out = out.replace(/\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*/gi, 'Bearer [REDACTED]');
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out.trim();
}

export function deJargonizeRetroText(rawText) {
  let out = deJargonizeHumanText(String(rawText ?? ''));
  for (const [re, rep] of RETRO_JARGON_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out;
}

function cleanSingleLine(rawText, maxChars = 240) {
  let s = sanitizeWisdomText(rawText)
    .replace(/```+/g, '')
    .replace(/~~~+/g, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length > maxChars) {
    s = `${s.slice(0, maxChars - 1).trimEnd()}…`;
  }
  return s;
}

function isStrictCalendarDate(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const dt = new Date(`${ymd}T00:00:00.000Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === ymd;
}

const STRICT_ISO_TIMESTAMP_RE = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export function normalizeIsoDate(nowDate) {
  if (nowDate === undefined || nowDate === null || String(nowDate).trim() === '') {
    return new Date().toISOString().slice(0, 10);
  }
  if (nowDate instanceof Date) {
    if (Number.isNaN(nowDate.getTime())) {
      throw makeError('INVALID_DATE_FORMAT', 'Invalid Date object (NaN).');
    }
    return nowDate.toISOString().slice(0, 10);
  }
  const s = String(nowDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    if (!isStrictCalendarDate(s)) {
      throw makeError('INVALID_DATE_FORMAT', `Invalid calendar date "${nowDate}" (expected real YYYY-MM-DD).`);
    }
    return s;
  }
  const tsMatch = STRICT_ISO_TIMESTAMP_RE.exec(s);
  if (!tsMatch || !isStrictCalendarDate(tsMatch[1])) {
    throw makeError('INVALID_DATE_FORMAT', `Invalid date "${nowDate}" (expected strict YYYY-MM-DD or ISO-8601 timestamp).`);
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) {
    throw makeError('INVALID_DATE_FORMAT', `Invalid date "${nowDate}" (expected strict YYYY-MM-DD or ISO-8601 timestamp).`);
  }
  return parsed.toISOString().slice(0, 10);
}

function normalizeIsoTimestamp(nowDate) {
  if (nowDate === undefined || nowDate === null || String(nowDate).trim() === '') {
    return new Date().toISOString();
  }
  if (nowDate instanceof Date) {
    if (Number.isNaN(nowDate.getTime())) {
      throw makeError('INVALID_DATE_FORMAT', 'Invalid Date object (NaN).');
    }
    return nowDate.toISOString();
  }
  const s = String(nowDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    if (!isStrictCalendarDate(s)) {
      throw makeError('INVALID_DATE_FORMAT', `Invalid calendar date "${nowDate}".`);
    }
    return `${s}T00:00:00.000Z`;
  }
  const tsMatch = STRICT_ISO_TIMESTAMP_RE.exec(s);
  if (!tsMatch || !isStrictCalendarDate(tsMatch[1])) {
    throw makeError('INVALID_DATE_FORMAT', `Invalid timestamp "${nowDate}".`);
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) {
    throw makeError('INVALID_DATE_FORMAT', `Invalid timestamp "${nowDate}".`);
  }
  return parsed.toISOString();
}

export function daysBetweenDates(fromDateStr, toDateStr) {
  const d1 = normalizeIsoDate(fromDateStr);
  const d2 = normalizeIsoDate(toDateStr);
  const t1 = Date.parse(`${d1}T00:00:00.000Z`);
  const t2 = Date.parse(`${d2}T00:00:00.000Z`);
  if (!Number.isFinite(t1) || !Number.isFinite(t2)) return 0;
  return Math.max(0, Math.floor((t2 - t1) / 86_400_000));
}

export function formatStalenessBanner(updatedAtDate, ageDays) {
  return `[⏳ 陈旧待复验：上次更新于 ${updatedAtDate}（距今 ${ageDays} 天），请先查最新文献或花 5 分钟小实验核实是否已过时，切勿盲信]`;
}

export function computeUtilityNetScore(utility) {
  const up = Number(utility?.upvotes || 0);
  const down = Number(utility?.downvotes || 0);
  const topics = Number(utility?.verifiedTopicsCount || 0);
  return Number((up - down + topics * 0.5).toFixed(2));
}

function atomicWriteTextSafe(targetPath, content) {
  const dir = path.dirname(targetPath);
  assertNoSymlinkChain(dir);
  fs.mkdirSync(dir, { recursive: true });
  const preSt = safeLstat(targetPath);
  if (preSt && (preSt.isSymbolicLink() || !preSt.isFile())) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Refusing to write text through symbolic link or non-file "${targetPath}".`);
  }
  if (preSt && (preSt.mode & 0o200) === 0) {
    fs.chmodSync(targetPath, 0o666);
  }
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const normalized = content.length === 0 ? '' : content.endsWith('\n') ? content : `${content}\n`;
  fs.writeFileSync(tmpPath, normalized, 'utf8');
  try {
    try {
      fs.renameSync(tmpPath, targetPath);
    } catch {
      const curSt = safeLstat(targetPath);
      if (curSt && (curSt.isSymbolicLink() || !curSt.isFile())) {
        throw makeError(
          'SYMLINK_FORBIDDEN_IN_WISDOM',
          `Refusing to write text through symbolic link or non-file "${targetPath}".`
        );
      }
      if (curSt && (curSt.mode & 0o200) === 0) {
        fs.chmodSync(targetPath, 0o666);
      }
      fs.copyFileSync(tmpPath, targetPath);
    }
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.rmSync(tmpPath, { force: true });
    }
  }
}

function appendJsonlSafe(filePath, obj) {
  assertNoSymlinkChain(filePath);
  const st = safeLstat(filePath);
  if (st && (st.isSymbolicLink() || !st.isFile())) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `JSONL target "${filePath}" cannot be a symbolic link or non-file.`);
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const clean = sanitizePlainManifest(obj);
  fs.appendFileSync(filePath, JSON.stringify(clean) + '\n', 'utf8');
  return clean;
}

function readJsonlSafe(filePath, errCode = 'CORRUPT_WISDOM_JSONL') {
  const st = safeLstat(filePath);
  if (!st) return [];
  if (st.isSymbolicLink() || !st.isFile()) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `"${filePath}" cannot be a symbolic link or non-file.`);
  }
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) return [];
  const items = [];
  for (const [idx, line] of raw.split(/\r?\n/).entries()) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (!isPlainObject(parsed)) throw new Error('JSONL entry must be an object');
      items.push(sanitizePlainManifest(parsed));
    } catch (err) {
      throw makeError(errCode, `Corrupt JSONL at "${filePath}" line ${idx + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return items;
}

// ============================================================================
// Tokenization, Bigram/Token Jaccard Similarity & Inverted Index Builder
// ============================================================================

export function extractSimilarityTokens(rawText) {
  const text = String(rawText ?? '').toLowerCase();
  const tokens = new Set();
  const asciiMatches = text.match(/[a-z0-9][a-z0-9_-]{1,31}/g);
  if (asciiMatches) {
    for (const w of asciiMatches) tokens.add(w);
  }
  const cjkRuns = text.match(/[\u4e00-\u9fff]+/g);
  if (cjkRuns) {
    for (const run of cjkRuns) {
      if (run.length === 1) {
        tokens.add(run);
      } else {
        for (let i = 0; i < run.length - 1; i++) {
          tokens.add(run.slice(i, i + 2));
        }
      }
    }
  }
  return tokens;
}

export function computeJaccardSimilarity(textA, textB) {
  const setA = textA instanceof Set ? textA : extractSimilarityTokens(textA);
  const setB = textB instanceof Set ? textB : extractSimilarityTokens(textB);
  if (setA.size === 0 && setB.size === 0) return 0;
  let inter = 0;
  const smaller = setA.size <= setB.size ? setA : setB;
  const larger = setA.size <= setB.size ? setB : setA;
  for (const tok of smaller) {
    if (larger.has(tok)) inter++;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

function buildSearchIndexes(methodology, cards) {
  const invertedIndex = Object.create(null);
  const signatureIndex = Object.create(null);

  const addPostings = (targetMap, docId, text) => {
    for (const tok of extractSimilarityTokens(text)) {
      if (FORBIDDEN_OBJECT_KEYS.has(tok)) continue;
      if (!Object.hasOwn(targetMap, tok)) targetMap[tok] = [];
      if (!targetMap[tok].includes(docId)) targetMap[tok].push(docId);
    }
  };

  for (const m of methodology) {
    const body = `${m.title || ''} ${(m.triggers || []).join(' ')} ${m.coreAction || ''} ${m.sharpQuestion || ''} ${m.quickProbe || ''}`;
    addPostings(invertedIndex, m.id, body);
  }
  for (const c of cards) {
    const body = `${c.domain || ''} ${c.topicFamily || ''} ${c.title || ''} ${c.summary || ''} ${c.relationalSignature || ''} ${c.validWhen || ''} ${c.invalidWhen || ''}`;
    addPostings(invertedIndex, c.id, body);
    if (c.relationalSignature) {
      addPostings(signatureIndex, c.id, c.relationalSignature);
    }
  }

  return { invertedIndex, signatureIndex };
}

// ============================================================================
// Domain, Category, Pitfall, Axis & Topic Family Normalization
// ============================================================================

export function normalizeWisdomDomain(rawDomain, { allowRoleTactics = false } = {}) {
  const raw = String(rawDomain ?? '').trim().toLowerCase();
  if (!raw) return 'ai-ml';
  if (VALID_CS_DOMAINS.has(raw)) return raw;
  if (Object.hasOwn(DOMAIN_ALIASES, raw)) return DOMAIN_ALIASES[raw];
  if (allowRoleTactics && raw === 'role-tactics') return 'role-tactics';
  throw makeError(
    'INVALID_WISDOM_DOMAIN',
    `Invalid CS domain "${rawDomain}" (expected one of [${[...VALID_CS_DOMAINS].join(', ')}]).`
  );
}

export function normalizeKbCategory(rawCat) {
  const raw = String(rawCat ?? '').trim().toLowerCase();
  const aliases = {
    foundation: 'foundations',
    insight: 'verified-insights',
    insights: 'verified-insights',
    'verified-insight': 'verified-insights',
    pitfall: 'pitfalls-and-dead-ends',
    pitfalls: 'pitfalls-and-dead-ends',
    'dead-end': 'pitfalls-and-dead-ends',
    'dead-ends': 'pitfalls-and-dead-ends',
    'role-tactic': 'role-tactics',
    role: 'role-tactics',
  };
  const norm = Object.hasOwn(aliases, raw) ? aliases[raw] : raw;
  if (!VALID_KB_CATEGORIES.has(norm)) {
    throw makeError(
      'INVALID_KB_CATEGORY',
      `Invalid KB category "${rawCat}" (expected foundations, verified-insights, pitfalls-and-dead-ends, or role-tactics).`
    );
  }
  return norm;
}

export function normalizePitfallCategory(rawFailureCategory, category) {
  if (category !== 'pitfalls-and-dead-ends') {
    if (!rawFailureCategory) return null;
  }
  const s = String(rawFailureCategory ?? '').trim();
  if (!s) {
    if (category === 'pitfalls-and-dead-ends') {
      throw makeError(
        'MISSING_PITFALL_TAXONOMY',
        'Cards in "pitfalls-and-dead-ends" MUST specify failureCategory: THEORETICAL_DEAD_END ([原理死路]), DATA_OR_EVAL_TRAP ([数据/评测陷阱]), or ENV_OR_CONFIG_PITFALL ([环境/配置暗坑]).'
      );
    }
    return null;
  }
  const upper = s.toUpperCase();
  if (VALID_PITFALL_CATEGORIES.has(upper)) return upper;
  if (s.includes('原理死路') || upper === 'THEORETICAL') return 'THEORETICAL_DEAD_END';
  if (s.includes('数据') || s.includes('评测陷阱') || upper === 'DATA_TRAP' || upper === 'EVAL_TRAP') {
    return 'DATA_OR_EVAL_TRAP';
  }
  if (s.includes('环境') || s.includes('配置暗坑') || upper === 'ENV_PITFALL' || upper === 'CONFIG_PITFALL') {
    return 'ENV_OR_CONFIG_PITFALL';
  }
  throw makeError(
    'MISSING_PITFALL_TAXONOMY',
    `Invalid failureCategory "${rawFailureCategory}" (expected THEORETICAL_DEAD_END, DATA_OR_EVAL_TRAP, or ENV_OR_CONFIG_PITFALL).`
  );
}

export function normalizeMethodologyAxis(rawAxis) {
  const s = String(rawAxis ?? '').trim().toLowerCase();
  if (AXIS_BY_ID.has(s)) return s;
  const numMatch = /^0?([1-6])(?:\b|[-_])/.exec(s);
  if (numMatch) {
    const idx = Number(numMatch[1]) - 1;
    if (METHODOLOGY_AXES[idx]) return METHODOLOGY_AXES[idx].axisId;
  }
  for (const ax of METHODOLOGY_AXES) {
    if (ax.axisId.includes(s) && s.length >= 4) return ax.axisId;
  }
  throw makeError(
    'INVALID_METHODOLOGY_AXIS',
    `Invalid Layer-1 methodology axis "${rawAxis}" (expected one of [${METHODOLOGY_AXES.map((a) => a.axisId).join(', ')}]).`
  );
}

export function assertSafeWisdomSlug(rawSlug, label = 'topicFamily') {
  if (typeof rawSlug !== 'string') {
    throw makeError('UNSAFE_WISDOM_SLUG', `Wisdom ${label} must be a non-empty single-segment slug string.`);
  }
  const s = rawSlug.trim();
  if (
    !s ||
    s.length > 48 ||
    s === '.' ||
    s === '..' ||
    FORBIDDEN_OBJECT_KEYS.has(s) ||
    FORBIDDEN_OBJECT_KEYS.has(s.toLowerCase()) ||
    /^-+$/.test(s) ||
    /[/\\:\0]/.test(s) ||
    s.includes('..') ||
    !/^[a-z0-9\u4e00-\u9fff][a-z0-9\u4e00-\u9fff_-]*$/i.test(s)
  ) {
    throw makeError('UNSAFE_WISDOM_SLUG', `Unsafe or out-of-bounds wisdom ${label} slug "${rawSlug}".`);
  }
  return s;
}

export function slugifyTopicFamily(rawTopic) {
  const cleaned = sanitizeWisdomText(rawTopic)
    .toLowerCase()
    .replace(/['"`()[\]{}<>]+/g, ' ')
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  if (!cleaned || FORBIDDEN_OBJECT_KEYS.has(cleaned) || cleaned === '.' || cleaned === '..' || /^-+$/.test(cleaned)) {
    return 'general-topic';
  }
  return assertSafeWisdomSlug(cleaned, 'topicFamily');
}

function resolveOrMatchTopicFamily(rawTopicFamily, domain, category, indexObj, mutateAliases = false) {
  if (category === 'role-tactics') {
    const provided = rawTopicFamily === undefined || rawTopicFamily === null ? '' : String(rawTopicFamily).trim();
    if (!provided) return 'res-specialist';
    const strippedAt = provided.replace(/^@+/, '').trim();
    if (
      !strippedAt ||
      strippedAt === '.' ||
      strippedAt === '..' ||
      FORBIDDEN_OBJECT_KEYS.has(strippedAt) ||
      FORBIDDEN_OBJECT_KEYS.has(strippedAt.toLowerCase()) ||
      /[/\\:\0]/.test(strippedAt) ||
      strippedAt.includes('..') ||
      /^[-_]+$/.test(strippedAt)
    ) {
      throw makeError('UNSAFE_WISDOM_SLUG', `Unsafe role-tactics slug "${rawTopicFamily}".`);
    }
    const roleClean = baseShardRole(
      strippedAt
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48)
        .replace(/-+$/g, '')
    );
    return assertSafeWisdomSlug(roleClean, 'role-tactics');
  }
  const rawTrimmed = String(rawTopicFamily || '').trim();
  if (!rawTrimmed) {
    throw makeError('MISSING_TOPIC_FAMILY', 'KB card requires a non-empty "topicFamily".');
  }
  const candidateSlug = slugifyTopicFamily(rawTrimmed);
  const aliases = isPlainObject(indexObj?.topicAliases) ? indexObj.topicAliases : {};
  const aliasKey = `${domain}::${candidateSlug}`;
  const rawAliasKey = `${domain}::${rawTrimmed.toLowerCase()}`;

  if (typeof safeOwnGet(aliases, aliasKey) === 'string') {
    return assertSafeWisdomSlug(aliases[aliasKey], 'topicAliases');
  }
  if (typeof safeOwnGet(aliases, rawAliasKey) === 'string') {
    return assertSafeWisdomSlug(aliases[rawAliasKey], 'topicAliases');
  }

  const existingFamilies = new Set();
  for (const c of Array.isArray(indexObj?.cards) ? indexObj.cards : []) {
    if (c.domain === domain && c.category !== 'role-tactics' && c.topicFamily) {
      existingFamilies.add(assertSafeWisdomSlug(c.topicFamily, 'topicFamily'));
    }
  }
  if (existingFamilies.has(candidateSlug)) return candidateSlug;

  let bestFam = null;
  let bestSim = 0;
  const queryText = `${rawTrimmed} ${candidateSlug.replace(/-/g, ' ')}`;
  for (const fam of existingFamilies) {
    const famText = fam.replace(/-/g, ' ');
    const sim = Math.max(
      computeJaccardSimilarity(queryText, famText),
      computeJaccardSimilarity(candidateSlug.replace(/-/g, ' '), famText)
    );
    if (sim >= 0.5 && sim > bestSim) {
      bestSim = sim;
      bestFam = fam;
    }
  }

  const chosen = bestFam || candidateSlug;
  if (mutateAliases && isPlainObject(indexObj?.topicAliases) && chosen !== candidateSlug) {
    indexObj.topicAliases[aliasKey] = chosen;
    indexObj.topicAliases[rawAliasKey] = chosen;
  }
  return chosen;
}

export function assertLayer1TaskAgnostic(ruleFields) {
  const combined = [
    ruleFields.title,
    ruleFields.coreAction,
    ruleFields.sharpQuestion,
    ruleFields.quickProbe,
    ruleFields.antiDogma,
  ]
    .filter(Boolean)
    .join(' ');
  for (const re of LAYER1_TASK_SPECIFIC_PATTERNS) {
    const m = re.exec(combined);
    if (m) {
      throw makeError(
        'TASK_SPECIFIC_DEMOTE_TO_KB',
        `Layer-1 methodology rules must remain domain- and dataset-agnostic plain Chinese; specific term "${m[0].trim()}" belongs in Layer-2 (02-knowledge-base/).`,
        { matchedTerm: m[0].trim() }
      );
    }
  }
}

function formatGenerationId(seqNum) {
  const n = Math.max(1, Math.floor(Number(seqNum) || 1));
  return `gen-${String(n).padStart(3, '0')}`;
}

function parseGenerationSeq(genStr) {
  if (typeof genStr === 'number' && Number.isFinite(genStr)) return Math.max(1, Math.floor(genStr));
  const s = String(genStr ?? '').trim();
  const m = /^(?:gen-)?0*(\d+)$/i.exec(s);
  if (!m) return 1;
  return Math.max(1, Number(m[1]));
}

function parseExplicitGenerationId(rawToGen) {
  if (typeof rawToGen === 'number') {
    if (!Number.isInteger(rawToGen) || rawToGen < 1) {
      throw makeError('INVALID_GENERATION_ID', `Invalid --to-gen "${rawToGen}" (expected gen-001..gen-NNN).`);
    }
    return formatGenerationId(rawToGen);
  }
  const s = String(rawToGen ?? '').trim();
  const m = /^(?:gen-)?0*([1-9]\d*)$/i.exec(s);
  if (!m) {
    throw makeError('INVALID_GENERATION_ID', `Invalid --to-gen "${rawToGen}" (expected gen-001..gen-NNN).`);
  }
  return formatGenerationId(Number(m[1]));
}

// ============================================================================
// 4-Level Markdown Pyramid Rendering (`MANIFEST.md`, `01-methodology/`, `02-knowledge-base/`)
// ============================================================================

function renderMethodologyAxisMd(axisMeta, rules) {
  const lines = [
    `# ${axisMeta.title}`,
    '',
    `> 第 1 层跨课题通用科学家思维铁律（本维度上限 \`<=${MAX_RULES_PER_AXIS}\` 条，当前 \`${rules.length}/${MAX_RULES_PER_AXIS}\` 条，大白话零黑话）。`,
    '',
  ];
  for (const r of rules) {
    const net = computeUtilityNetScore(r.utility);
    const triggers = Array.isArray(r.triggers) && r.triggers.length > 0 ? r.triggers.join(', ') : 'P1, P2';
    lines.push(
      `## ${r.id} · ${r.title}`,
      `- **创建时间**：${r.createdAt} ｜ **更新时间**：${r.updatedAt} ｜ **触发时机**：\`${triggers}\` ｜ **净效用分**：\`${net}\`（👍${r.utility?.upvotes || 0} / 👎${r.utility?.downvotes || 0} / 印证课题 ${r.utility?.verifiedTopicsCount || 0}）`,
      `- **核心怎么想**：${r.coreAction}`,
      `- **逼自己先答的尖锐问题**：${r.sharpQuestion}`,
      `- **10分钟验真小实验**：${r.quickProbe}`,
      `- **什么时候别硬套**：${r.antiDogma}`,
      ''
    );
  }
  return lines.join('\n').trimEnd() + '\n';
}

function renderSingleKbCardLines(card) {
  const badge =
    card.category === 'pitfalls-and-dead-ends' && card.failureCategory
      ? `${PITFALL_CATEGORY_BADGES[card.failureCategory] || ''} `
      : '';
  const catLabel = KB_CATEGORY_LABELS[card.category] || card.category;
  const relLinks =
    Array.isArray(card.links?.relatedCards) && card.links.relatedCards.length > 0
      ? `\`${card.links.relatedCards.join('`, `')}\``
      : '无';
  const isoLinks =
    Array.isArray(card.links?.isomorphicCards) && card.links.isomorphicCards.length > 0
      ? `\`${card.links.isomorphicCards.join('`, `')}\``
      : '无';
  // Strictly 7 lines per card (8 with trailing separator) -> 7~10 line contract!
  return [
    `### ${card.id} · ${badge}${card.title}`,
    `- **归属领域与课题族**：\`${card.domain}\` / \`${card.topicFamily}\` ｜ **知识槽位**：${catLabel}`,
    `- **创建时间**：${card.createdAt} ｜ **更新时间**：${card.updatedAt} ｜ **实测复核**：${card.verifiedCount || 1} 次`,
    `- **核心结论**：${card.summary}`,
    `- **结构关系签名**：${card.relationalSignature}`,
    `- **生效前提锁**：成立条件：${card.validWhen} ｜ 失效边界：${card.invalidWhen}`,
    `- **双向关联卡片**：同域关联：${relLinks} ｜ 跨界同构：${isoLinks}`,
  ];
}

function renderTopicOverviewMd(domain, topicFamily, topicCards) {
  const sortedByCreated = [...topicCards].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const sortedByUpdated = [...topicCards].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const createdAt = sortedByCreated[0]?.createdAt || normalizeIsoDate();
  const updatedAt = sortedByUpdated[0]?.updatedAt || createdAt;

  const foundations = topicCards.filter((c) => c.category === 'foundations');
  const insights = topicCards.filter((c) => c.category === 'verified-insights');
  const pitfalls = topicCards.filter((c) => c.category === 'pitfalls-and-dead-ends');

  const lines = [
    `# 课题族全景速览：${topicFamily}（${CS_DOMAIN_LABELS[domain] || domain}）`,
    `- **创建时间**：${createdAt} ｜ **更新时间**：${updatedAt} ｜ **累计卡片**：${topicCards.length} 张（基础 ${foundations.length} / 真招 ${insights.length} / 避坑 ${pitfalls.length}）`,
    '## 核心问题与基础门道',
  ];
  if (foundations.length === 0) {
    lines.push('- 暂无基础门道卡片，待后续实测沉淀补充。');
  } else {
    for (const c of foundations.slice(0, 2)) {
      lines.push(`- \`${c.id}\` ${cleanSingleLine(c.title, 48)}：${cleanSingleLine(c.summary, 95)}`);
    }
  }

  lines.push('## 已验证真招速览');
  if (insights.length === 0) {
    lines.push('- 暂无已验证真招卡片。');
  } else {
    for (const c of insights.slice(0, 3)) {
      lines.push(`- \`${c.id}\` ${cleanSingleLine(c.title, 48)}（前提：${cleanSingleLine(c.validWhen, 60)}）`);
    }
  }

  lines.push('## 头号避坑警示');
  if (pitfalls.length === 0) {
    lines.push('- 暂无已记录死胡同与暗坑。');
  } else {
    for (const c of pitfalls.slice(0, 3)) {
      const badge = PITFALL_CATEGORY_BADGES[c.failureCategory] || '[踩坑警示]';
      lines.push(`- \`${c.id}\` ${badge} ${cleanSingleLine(c.title, 44)}：${cleanSingleLine(c.summary, 80)}`);
    }
  }

  return lines.slice(0, TOPIC_OVERVIEW_MAX_LINES).join('\n') + '\n';
}

function renderDomainMapMd(domain, domainCards, freshnessDays, todayDate) {
  const label = CS_DOMAIN_LABELS[domain] || domain;
  const byFamily = new Map();
  for (const c of domainCards) {
    if (c.category === 'role-tactics') continue;
    if (!byFamily.has(c.topicFamily)) byFamily.set(c.topicFamily, []);
    byFamily.get(c.topicFamily).push(c);
  }
  const staleCount = domainCards.filter((c) => daysBetweenDates(c.updatedAt, todayDate) > freshnessDays).length;
  const lines = [
    `# 领域知识地图：${label}（\`${domain}\`）`,
    `- **更新时间**：${todayDate} ｜ **课题族数量**：${byFamily.size} ｜ **知识卡片总数**：${domainCards.length}（待复验陈旧卡：${staleCount}）`,
    '',
    '## 已沉淀课题族索引',
  ];
  if (byFamily.size === 0) {
    lines.push('- 当前领域尚未沉淀具体课题族，首次复盘入库后自动生成目录树。');
  } else {
    const entries = [...byFamily.entries()].sort((a, b) => b[1].length - a[1].length);
    for (const [fam, list] of entries.slice(0, 22)) {
      const latest = [...list].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]?.updatedAt || todayDate;
      const fCnt = list.filter((x) => x.category === 'foundations').length;
      const iCnt = list.filter((x) => x.category === 'verified-insights').length;
      const pCnt = list.filter((x) => x.category === 'pitfalls-and-dead-ends').length;
      lines.push(`- \`${fam}/\`（${list.length} 张：基础 ${fCnt} · 真招 ${iCnt} · 避坑 ${pCnt} ｜ 最近更新 ${latest}）`);
    }
  }
  return lines.slice(0, DOMAIN_MAP_MAX_LINES).join('\n') + '\n';
}

function renderManifestMd(indexObj, todayDate) {
  const meth = Array.isArray(indexObj.methodology) ? indexObj.methodology : [];
  const cards = Array.isArray(indexObj.cards) ? indexObj.cards : [];
  const freshnessDays = Number(indexObj.freshnessDays || DEFAULT_FRESHNESS_DAYS);
  const staleTotal = cards.filter((c) => daysBetweenDates(c.updatedAt, todayDate) > freshnessDays).length;

  const lines = [
    '# Eureka 科学家双层认知智慧中枢总览（MANIFEST）',
    `- **当前代数**：\`${indexObj.generation}\` ｜ **创建时间**：${indexObj.createdAt} ｜ **更新时间**：${indexObj.updatedAt}`,
    `- **总规模**：第 1 层方法论 \`${meth.length}/${MAX_TOTAL_METHODOLOGY_RULES}\` 条 ｜ 第 2 层领域知识卡 \`${cards.length}\` 张（超 ${freshnessDays} 天待复验：\`${staleTotal}\` 张）`,
    '',
    '## 1. 第 1 层：跨课题通用科研方法论（6 大维度容量与最高分）',
  ];

  for (const ax of METHODOLOGY_AXES) {
    const axRules = meth.filter((r) => r.axis === ax.axisId);
    const sorted = [...axRules].sort((a, b) => computeUtilityNetScore(b.utility) - computeUtilityNetScore(a.utility));
    const topStr = sorted[0] ? `榜首 \`${sorted[0].id}\`(${computeUtilityNetScore(sorted[0].utility)}分)` : '暂无';
    lines.push(`- \`${ax.fileName}\`：\`${axRules.length}/${MAX_RULES_PER_AXIS}\` 条 ｜ ${ax.title} ｜ ${topStr}`);
  }

  lines.push('', '## 2. 第 2 层：6 大计算机学科领域累计课题树');
  for (const dom of VALID_CS_DOMAINS) {
    const domCards = cards.filter((c) => c.domain === dom && c.category !== 'role-tactics');
    const fams = [...new Set(domCards.map((c) => c.topicFamily))];
    const famPreview = fams.length > 0 ? fams.slice(0, 4).map((f) => `\`${f}\``).join(', ') + (fams.length > 4 ? ` 等${fams.length}个` : '') : '暂无课题族';
    lines.push(`- \`${dom}/\`（${CS_DOMAIN_LABELS[dom]}）：${domCards.length} 张卡片 ｜ 课题族：${famPreview}`);
  }
  const roleCards = cards.filter((c) => c.category === 'role-tactics');
  lines.push(`- \`role-tactics/\`（角色实战战术）：${roleCards.length} 张卡片`);

  return lines.slice(0, MANIFEST_MAX_LINES).join('\n') + '\n';
}

function syncAllWisdomMarkdownFiles(hubDir, indexObj, todayDate) {
  const methDir = path.join(hubDir, '01-methodology');
  const kbRoot = path.join(hubDir, '02-knowledge-base');
  const roleTacticsDir = path.join(kbRoot, 'role-tactics');
  fs.mkdirSync(methDir, { recursive: true });
  fs.mkdirSync(roleTacticsDir, { recursive: true });

  // 1. Write 6 Layer-1 methodology files
  for (const ax of METHODOLOGY_AXES) {
    const axRules = indexObj.methodology.filter((r) => r.axis === ax.axisId);
    atomicWriteTextSafe(path.join(methDir, ax.fileName), renderMethodologyAxisMd(ax, axRules));
  }

  // 2. Write 6 Layer-2 CS domain maps & topic family directories
  const freshnessDays = Number(indexObj.freshnessDays || DEFAULT_FRESHNESS_DAYS);
  for (const dom of VALID_CS_DOMAINS) {
    const domDir = path.join(kbRoot, dom);
    fs.mkdirSync(domDir, { recursive: true });
    const domCards = indexObj.cards.filter((c) => c.domain === dom && c.category !== 'role-tactics');
    atomicWriteTextSafe(path.join(domDir, '_domain-map.md'), renderDomainMapMd(dom, domCards, freshnessDays, todayDate));

    const activeFamilies = new Set(domCards.map((c) => assertSafeWisdomSlug(c.topicFamily, 'topicFamily')));
    // Clean up obsolete topic family dirs that have zero active cards left (e.g. after DELETE)
    for (const entry of fs.readdirSync(domDir, { withFileTypes: true })) {
      if (!entry.isSymbolicLink() && entry.isDirectory() && !activeFamilies.has(entry.name)) {
        const obsDir = path.join(domDir, entry.name);
        clearReadOnlyAttributes(obsDir);
        fs.rmSync(obsDir, { recursive: true, force: true });
      }
    }

    const absDomDir = path.resolve(domDir);
    for (const fam of activeFamilies) {
      const safeFam = assertSafeWisdomSlug(fam, 'topicFamily');
      const famDir = path.resolve(domDir, safeFam);
      if (famDir !== absDomDir && !famDir.startsWith(absDomDir + path.sep)) {
        throw makeError('UNSAFE_WISDOM_SLUG', `Topic family "${safeFam}" escaped domain root "${absDomDir}".`);
      }
      fs.mkdirSync(famDir, { recursive: true });
      const famCards = domCards.filter((c) => c.topicFamily === safeFam);
      atomicWriteTextSafe(path.join(famDir, '_overview.md'), renderTopicOverviewMd(dom, safeFam, famCards));

      for (const cat of ['foundations', 'verified-insights', 'pitfalls-and-dead-ends']) {
        const catCards = famCards.filter((c) => c.category === cat);
        const catHeader = `# ${KB_CATEGORY_LABELS[cat]}（\`${dom}/${safeFam}\`）`;
        const catBody =
          catCards.length === 0
            ? `${catHeader}\n\n- 暂无条目。\n`
            : `${catHeader}\n\n${catCards.map((c) => renderSingleKbCardLines(c).join('\n')).join('\n\n')}\n`;
        atomicWriteTextSafe(path.join(famDir, `${cat}.md`), catBody);
      }
    }
  }

  // 3. Write role-tactics/<role>.md
  const roleCards = indexObj.cards.filter((c) => c.category === 'role-tactics');
  const activeRoles = new Set(roleCards.map((c) => assertSafeWisdomSlug(c.topicFamily, 'role-tactics')));
  for (const entry of fs.readdirSync(roleTacticsDir, { withFileTypes: true })) {
    if (!entry.isSymbolicLink() && entry.isFile() && entry.name.endsWith('.md')) {
      const roleBase = entry.name.slice(0, -3);
      if (!activeRoles.has(roleBase)) {
        const obsRoleFile = path.join(roleTacticsDir, entry.name);
        clearReadOnlyAttributes(obsRoleFile);
        fs.rmSync(obsRoleFile, { force: true });
      }
    }
  }
  const absRoleDir = path.resolve(roleTacticsDir);
  for (const rName of activeRoles) {
    const safeRole = assertSafeWisdomSlug(rName, 'role-tactics');
    const roleFile = path.resolve(roleTacticsDir, `${safeRole}.md`);
    if (!roleFile.startsWith(absRoleDir + path.sep)) {
      throw makeError('UNSAFE_WISDOM_SLUG', `Role slug "${safeRole}" escaped role-tactics root.`);
    }
    const rList = roleCards.filter((c) => c.topicFamily === safeRole);
    const body = `# 角色实战战术卡：@${safeRole}\n\n${rList.map((c) => renderSingleKbCardLines(c).join('\n')).join('\n\n')}\n`;
    atomicWriteTextSafe(roleFile, body);
  }

  // 4. Write top-level MANIFEST.md (<=60 lines)
  atomicWriteTextSafe(path.join(hubDir, 'MANIFEST.md'), renderManifestMd(indexObj, todayDate));
}

// ============================================================================
// Reciprocal Zettelkasten Back-Links & Index Integrity
// ============================================================================

function normalizeCardLinkIds(rawArr, selfId = '') {
  if (!Array.isArray(rawArr)) return [];
  const out = [];
  for (const item of rawArr) {
    const id = String(item ?? '').trim().toUpperCase();
    if (/^KB-\d{4,}$/.test(id) && id !== selfId && !out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}

function enforceReciprocalZettelkastenLinks(cards) {
  const byId = new Map();
  for (const c of cards) {
    c.links = {
      relatedCards: normalizeCardLinkIds(c.links?.relatedCards, c.id),
      isomorphicCards: normalizeCardLinkIds(c.links?.isomorphicCards, c.id),
    };
    byId.set(c.id, c);
  }

  // Strip dangling links to deleted/non-existent cards and add reciprocal back-links!
  for (const c of cards) {
    c.links.relatedCards = c.links.relatedCards.filter((targetId) => byId.has(targetId));
    c.links.isomorphicCards = c.links.isomorphicCards.filter((targetId) => byId.has(targetId));
  }
  for (const c of cards) {
    for (const relId of c.links.relatedCards) {
      const peer = byId.get(relId);
      if (peer && !peer.links.relatedCards.includes(c.id)) {
        peer.links.relatedCards.push(c.id);
      }
    }
    for (const isoId of c.links.isomorphicCards) {
      const peer = byId.get(isoId);
      if (peer && !peer.links.isomorphicCards.includes(c.id)) {
        peer.links.isomorphicCards.push(c.id);
      }
    }
  }
}

// ============================================================================
// In-Memory `mtimeMs` Search Cache + Wisdom Hub Initialization & Health
// ============================================================================

const wisdomIndexMemoryCache = new Map();

function invalidateWisdomCache(hubDir) {
  const key = process.platform === 'win32' ? path.resolve(hubDir).toLowerCase() : path.resolve(hubDir);
  wisdomIndexMemoryCache.delete(key);
}

function loadPromotedMethodologyOverlay(slug = pluginSlug()) {
  try {
    const overlayPath = path.join(pluginRoot(), 'skills', slug, 'references', 'promoted-methodology.json');
    const st = safeLstat(overlayPath);
    if (!st || st.isSymbolicLink() || !st.isFile() || st.size === 0) return [];
    const raw = fs.readFileSync(overlayPath, 'utf8').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (isPlainObject(parsed) && Array.isArray(parsed.rules)) {
      return parsed.rules.filter((r) => isPlainObject(r)).map((r) => sanitizePlainManifest(r));
    }
  } catch {
    return [];
  }
  return [];
}

function buildInitialSeedIndex(todayDate, slug = pluginSlug()) {
  const methodology = SEED_METHODOLOGY_RULES.map((seed) => {
    const utility = {
      seed: true,
      upvotes: 0,
      downvotes: 0,
      verifiedTopicsCount: 0,
    };
    return {
      id: seed.id,
      axis: seed.axis,
      title: sanitizeWisdomText(seed.title),
      createdAt: todayDate,
      updatedAt: todayDate,
      triggers: [...seed.triggers],
      coreAction: sanitizeWisdomText(seed.coreAction),
      sharpQuestion: sanitizeWisdomText(seed.sharpQuestion),
      quickProbe: sanitizeWisdomText(seed.quickProbe),
      antiDogma: sanitizeWisdomText(seed.antiDogma),
      utility,
      netScore: computeUtilityNetScore(utility),
    };
  });

  let nextMethodSeq = 19;
  for (const prom of loadPromotedMethodologyOverlay(slug)) {
    try {
      const axis = normalizeMethodologyAxis(prom.axis);
      const axisRules = methodology.filter((r) => r.axis === axis);
      if (axisRules.length >= MAX_RULES_PER_AXIS || methodology.length >= MAX_TOTAL_METHODOLOGY_RULES) continue;
      if (methodology.some((r) => r.title === prom.title)) continue;
      assertLayer1TaskAgnostic(prom);
      const id = `M-${String(nextMethodSeq++).padStart(2, '0')}`;
      const utility = {
        seed: true,
        upvotes: Number(prom.utility?.upvotes || 0),
        downvotes: Number(prom.utility?.downvotes || 0),
        verifiedTopicsCount: Number(prom.utility?.verifiedTopicsCount || 0),
      };
      methodology.push({
        id,
        axis,
        title: cleanSingleLine(prom.title, 100),
        createdAt: todayDate,
        updatedAt: todayDate,
        triggers: Array.isArray(prom.triggers) ? prom.triggers.map((t) => String(t).trim().toUpperCase()).filter(Boolean) : ['P1'],
        coreAction: cleanSingleLine(prom.coreAction, 260),
        sharpQuestion: cleanSingleLine(prom.sharpQuestion, 220),
        quickProbe: cleanSingleLine(prom.quickProbe, 220),
        antiDogma: cleanSingleLine(prom.antiDogma, 220),
        utility,
        netScore: computeUtilityNetScore(utility),
      });
    } catch {
      /* skip invalid overlay rule */
    }
  }

  const { invertedIndex, signatureIndex } = buildSearchIndexes(methodology, []);
  return {
    schemaVersion: 1,
    generation: 'gen-001',
    createdAt: todayDate,
    updatedAt: todayDate,
    freshnessDays: DEFAULT_FRESHNESS_DAYS,
    nextCardSeq: 1,
    nextMethodSeq,
    methodology,
    cards: [],
    topicAliases: {},
    invertedIndex,
    signatureIndex,
  };
}

function readWisdomIndexFast(hubDir, { clone = false } = {}) {
  const indexPath = path.join(hubDir, 'index.json');
  const st = safeLstat(indexPath);
  if (!st) return null;
  if (st.isSymbolicLink() || !st.isFile()) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `index.json ("${indexPath}") cannot be a symbolic link or non-file.`);
  }
  const cacheKey = process.platform === 'win32' ? path.resolve(hubDir).toLowerCase() : path.resolve(hubDir);
  const cached = wisdomIndexMemoryCache.get(cacheKey);
  if (
    cached &&
    cached.mtimeMs === st.mtimeMs &&
    cached.ctimeMs === st.ctimeMs &&
    cached.birthtimeMs === st.birthtimeMs &&
    cached.size === st.size &&
    cached.ino === st.ino
  ) {
    return clone ? structuredClone(cached.index) : cached.index;
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  } catch (err) {
    throw makeError('CORRUPT_WISDOM_INDEX', `Corrupt wisdom index.json at "${indexPath}": ${err instanceof Error ? err.message : String(err)}`);
  }
  assertNoForbiddenObjectKeys(parsed, 'index.json');
  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1 || !Array.isArray(parsed.methodology) || !Array.isArray(parsed.cards)) {
    throw makeError('CORRUPT_WISDOM_INDEX', `Invalid schema in wisdom index.json at "${indexPath}".`);
  }
  wisdomIndexMemoryCache.set(cacheKey, {
    mtimeMs: st.mtimeMs,
    ctimeMs: st.ctimeMs,
    birthtimeMs: st.birthtimeMs,
    size: st.size,
    ino: st.ino,
    index: parsed,
  });
  return clone ? structuredClone(parsed) : parsed;
}

function saveWisdomIndexAndPyramid(hubDir, indexObj, todayDate) {
  for (const m of indexObj.methodology) {
    m.netScore = computeUtilityNetScore(m.utility);
  }
  enforceReciprocalZettelkastenLinks(indexObj.cards);
  const { invertedIndex, signatureIndex } = buildSearchIndexes(indexObj.methodology, indexObj.cards);
  indexObj.invertedIndex = invertedIndex;
  indexObj.signatureIndex = signatureIndex;
  indexObj.updatedAt = todayDate;

  const indexPath = path.join(hubDir, 'index.json');
  atomicWriteJson(indexPath, indexObj);
  syncAllWisdomMarkdownFiles(hubDir, indexObj, todayDate);
  invalidateWisdomCache(hubDir);
}

/**
 * Idempotently initializes `<wisdomDir>` with all 18 plain-Chinese Layer-1 rules,
 * 6 Layer-2 CS domain directories, `role-tactics/`, `snapshots/`, `utility-ledger.jsonl`,
 * `deprecated.jsonl`, `index.json`, and `MANIFEST.md`. Never overwrites accumulated wisdom!
 */
export function ensureWisdomInitialized({ homeDir, wisdomDir, slug = pluginSlug(), nowDate } = {}) {
  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);

  return withWisdomLock(hubDir, () => {
    const symlinkHit = scanTreeForSymlinks(hubDir);
    if (symlinkHit) {
      throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Symbolic link "${symlinkHit}" is forbidden inside Wisdom Hub.`);
    }

    fs.mkdirSync(path.join(hubDir, 'snapshots'), { recursive: true });
    fs.mkdirSync(path.join(hubDir, '01-methodology'), { recursive: true });
    fs.mkdirSync(path.join(hubDir, '02-knowledge-base', 'role-tactics'), { recursive: true });
    for (const dom of VALID_CS_DOMAINS) {
      fs.mkdirSync(path.join(hubDir, '02-knowledge-base', dom), { recursive: true });
    }

    const utilPath = path.join(hubDir, 'utility-ledger.jsonl');
    if (!fs.existsSync(utilPath)) atomicWriteTextSafe(utilPath, '');
    // Ensure truly empty 0-byte or clean newline JSONL
    if (fs.existsSync(utilPath) && fs.readFileSync(utilPath, 'utf8').trim() === '') {
      fs.writeFileSync(utilPath, '', 'utf8');
    }

    const depPath = path.join(hubDir, 'deprecated.jsonl');
    if (!fs.existsSync(depPath)) {
      fs.writeFileSync(depPath, '', 'utf8');
    }

    let existing = readWisdomIndexFast(hubDir);
    let createdFresh = false;
    if (!existing) {
      existing = buildInitialSeedIndex(todayDate, slug);
      saveWisdomIndexAndPyramid(hubDir, existing, todayDate);
      createdFresh = true;
    } else {
      // Non-destructively repair any missing markdown overview files without touching index data
      const manifestPath = path.join(hubDir, 'MANIFEST.md');
      const missingAxis = METHODOLOGY_AXES.some((ax) => !fs.existsSync(path.join(hubDir, '01-methodology', ax.fileName)));
      const missingDomainMap = [...VALID_CS_DOMAINS].some(
        (dom) => !fs.existsSync(path.join(hubDir, '02-knowledge-base', dom, '_domain-map.md'))
      );
      if (!fs.existsSync(manifestPath) || missingAxis || missingDomainMap) {
        syncAllWisdomMarkdownFiles(hubDir, existing, existing.updatedAt || todayDate);
      }
    }

    return {
      ok: true,
      createdFresh,
      wisdomDir: hubDir,
      generation: existing.generation,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
      freshnessDays: existing.freshnessDays,
      methodologyCount: existing.methodology.length,
      cardCount: existing.cards.length,
    };
  });
}

/**
 * Non-mutating health check for `install.mjs --doctor` and `retro status`.
 */
export function inspectWisdomHealth({ homeDir, wisdomDir, slug = pluginSlug(), nowDate } = {}) {
  const checks = [];
  const issues = [];
  let hubDir = '';
  try {
    hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
    checks.push({ check: 'wisdom-path-safe', ok: true, detail: hubDir });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    checks.push({ check: 'wisdom-path-safe', ok: false, detail: msg });
    issues.push(msg);
    return {
      ok: false,
      healthy: false,
      ready: false,
      initialized: false,
      wisdomDir: null,
      checks,
      issues,
    };
  }

  const todayDate = normalizeIsoDate(nowDate);
  if (!fs.existsSync(hubDir)) {
    const detail = `Wisdom Hub directory not initialized yet at "${hubDir}".`;
    checks.push({ check: 'wisdom-dir-exists', ok: false, detail });
    issues.push(detail);
    return {
      ok: false,
      healthy: false,
      ready: false,
      initialized: false,
      wisdomDir: hubDir,
      checks,
      issues,
    };
  }

  const symHit = scanTreeForSymlinks(hubDir);
  checks.push({
    check: 'wisdom-no-symlinks',
    ok: !symHit,
    detail: symHit ? `Forbidden symlink found: ${symHit}` : '0 symlinks in wisdom tree',
  });
  if (symHit) issues.push(`Forbidden symlink found: ${symHit}`);

  let idx = null;
  try {
    idx = readWisdomIndexFast(hubDir);
    const hasIdx = Boolean(idx);
    checks.push({
      check: 'wisdom-index-valid',
      ok: hasIdx,
      detail: hasIdx
        ? `schemaVersion=${idx.schemaVersion}, generation=${idx.generation}, M=${idx.methodology.length}, KB=${idx.cards.length}`
        : 'index.json missing',
    });
    if (!hasIdx) issues.push('index.json missing');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    checks.push({ check: 'wisdom-index-valid', ok: false, detail: msg });
    issues.push(msg);
  }

  if (idx) {
    const axisOverflow = METHODOLOGY_AXES.some(
      (ax) => idx.methodology.filter((r) => r.axis === ax.axisId).length > MAX_RULES_PER_AXIS
    );
    const capOk = !axisOverflow && idx.methodology.length <= MAX_TOTAL_METHODOLOGY_RULES;
    checks.push({
      check: 'methodology-capacity-bounds',
      ok: capOk,
      detail: `${idx.methodology.length}/${MAX_TOTAL_METHODOLOGY_RULES} rules across 6 axes`,
    });
    if (!capOk) issues.push('Layer-1 methodology exceeds capacity bounds (<=6/axis, <=36 total)');
  }

  const manifestPath = path.join(hubDir, 'MANIFEST.md');
  const manifestExists = fs.existsSync(manifestPath);
  const manifestLines = manifestExists ? fs.readFileSync(manifestPath, 'utf8').trimEnd().split(/\r?\n/).length : 0;
  const manifestOk = manifestExists && manifestLines > 0 && manifestLines <= MANIFEST_MAX_LINES;
  checks.push({
    check: 'manifest-budget',
    ok: manifestOk,
    detail: manifestExists ? `MANIFEST.md (${manifestLines}/${MANIFEST_MAX_LINES} lines)` : 'MANIFEST.md missing',
  });
  if (!manifestOk) issues.push('MANIFEST.md missing or exceeds 60-line cap');

  const axesOk = METHODOLOGY_AXES.every((ax) => fs.existsSync(path.join(hubDir, '01-methodology', ax.fileName)));
  checks.push({
    check: 'methodology-files-present',
    ok: axesOk,
    detail: axesOk ? 'All 6 01-methodology/*.md files present' : 'Missing 01-methodology/*.md files',
  });
  if (!axesOk) issues.push('Missing 01-methodology/*.md files');

  const domainsOk = [...VALID_CS_DOMAINS].every((dom) => {
    const p = path.join(hubDir, '02-knowledge-base', dom, '_domain-map.md');
    if (!fs.existsSync(p)) return false;
    const lc = fs.readFileSync(p, 'utf8').trimEnd().split(/\r?\n/).length;
    return lc <= DOMAIN_MAP_MAX_LINES;
  });
  checks.push({
    check: 'domain-maps-present',
    ok: domainsOk,
    detail: domainsOk ? 'All 6 _domain-map.md files present (<=30 lines)' : 'Missing or oversized _domain-map.md',
  });
  if (!domainsOk) issues.push('Missing or oversized _domain-map.md');

  let ledgersOk = true;
  try {
    readJsonlSafe(path.join(hubDir, 'utility-ledger.jsonl'));
    readJsonlSafe(path.join(hubDir, 'deprecated.jsonl'));
  } catch (err) {
    ledgersOk = false;
    issues.push(err instanceof Error ? err.message : String(err));
  }
  checks.push({
    check: 'wisdom-ledgers-valid',
    ok: ledgersOk,
    detail: ledgersOk ? 'utility-ledger.jsonl & deprecated.jsonl valid' : 'Corrupt wisdom JSONL ledger',
  });

  const freshnessDays = Number(idx?.freshnessDays || DEFAULT_FRESHNESS_DAYS);
  const staleCardCount = idx
    ? idx.cards.filter((c) => daysBetweenDates(c.updatedAt, todayDate) > freshnessDays).length
    : 0;
  const snapsDir = path.join(hubDir, 'snapshots');
  const snapshotCount = fs.existsSync(snapsDir)
    ? fs.readdirSync(snapsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && /^gen-\d{3,}$/.test(d.name)).length
    : 0;

  const allOk = checks.every((c) => c.ok);
  return {
    ok: allOk,
    healthy: allOk,
    ready: allOk,
    initialized: Boolean(idx),
    wisdomDir: hubDir,
    generation: idx?.generation || null,
    schemaVersion: idx?.schemaVersion || null,
    freshnessDays,
    methodologyCount: idx ? idx.methodology.length : 0,
    cardCount: idx ? idx.cards.length : 0,
    staleCardCount,
    snapshotCount,
    checks,
    issues,
  };
}

// ============================================================================
// Snapshots & 1-Second Atomic `rollbackWisdom`
// ============================================================================

function copyDirectoryCleanSync(srcDir, dstDir) {
  const st = safeLstat(srcDir);
  if (!st) return;
  if (st.isSymbolicLink()) {
    throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Refusing to snapshot symbolic link "${srcDir}".`);
  }
  if (!st.isDirectory()) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(dstDir, entry.name);
    const est = safeLstat(s);
    if (!est) continue;
    if (est.isSymbolicLink()) {
      throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Refusing to snapshot symbolic link "${s}".`);
    }
    if (est.isDirectory()) {
      copyDirectoryCleanSync(s, d);
    } else if (est.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

function capturePreMutationWisdomSnapshot(hubDir, currentGen) {
  const genLabel = formatGenerationId(parseGenerationSeq(currentGen));
  const snapsRoot = path.join(hubDir, 'snapshots');
  fs.mkdirSync(snapsRoot, { recursive: true });
  const targetSnapDir = path.join(snapsRoot, genLabel);
  const stagingSnapDir = `${targetSnapDir}.tmp.${process.pid}.${Date.now()}`;

  clearReadOnlyAttributes(stagingSnapDir);
  fs.rmSync(stagingSnapDir, { recursive: true, force: true });
  fs.mkdirSync(stagingSnapDir, { recursive: true });

  for (const topFile of ['index.json', 'MANIFEST.md', 'deprecated.jsonl', 'utility-ledger.jsonl']) {
    const src = path.join(hubDir, topFile);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(stagingSnapDir, topFile));
    }
  }
  for (const topDir of ['01-methodology', '02-knowledge-base']) {
    const src = path.join(hubDir, topDir);
    if (fs.existsSync(src)) {
      copyDirectoryCleanSync(src, path.join(stagingSnapDir, topDir));
    }
  }

  if (fs.existsSync(targetSnapDir)) {
    clearReadOnlyAttributes(targetSnapDir);
    fs.rmSync(targetSnapDir, { recursive: true, force: true });
  }
  fs.renameSync(stagingSnapDir, targetSnapDir);
  return { snapshotGen: genLabel, snapshotDir: targetSnapDir };
}

export function rollbackWisdom({ cwd = process.cwd(), wisdomDir, homeDir, slug = pluginSlug(), toGen } = {}) {
  assertCoordinatorGovernanceAuthority(cwd, slug);
  const explicitToGen = toGen !== undefined && toGen !== null && String(toGen).trim() !== '';
  const requestedTargetGen = explicitToGen ? parseExplicitGenerationId(toGen) : null;

  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  return withWisdomLock(hubDir, () => {
    const snapsRoot = path.join(hubDir, 'snapshots');
    if (!fs.existsSync(snapsRoot)) {
      throw makeError('SNAPSHOT_NOT_FOUND', `No wisdom snapshots directory found at "${snapsRoot}".`);
    }
    const available = fs
      .readdirSync(snapsRoot, { withFileTypes: true })
      .filter((d) => !d.isSymbolicLink() && d.isDirectory() && /^gen-\d{3,}$/.test(d.name))
      .map((d) => d.name)
      .sort((a, b) => parseGenerationSeq(a) - parseGenerationSeq(b));

    if (available.length === 0) {
      throw makeError('SNAPSHOT_NOT_FOUND', 'No wisdom snapshots exist yet to roll back to.');
    }

    const targetGen = requestedTargetGen || available[available.length - 1];

    const snapDir = path.join(snapsRoot, targetGen);
    if (!fs.existsSync(snapDir) || !fs.existsSync(path.join(snapDir, 'index.json'))) {
      throw makeError(
        'SNAPSHOT_NOT_FOUND',
        `Wisdom snapshot "${targetGen}" was not found (available: [${available.join(', ')}]).`
      );
    }

    const symHit = scanTreeForSymlinks(snapDir);
    if (symHit) {
      throw makeError('SYMLINK_FORBIDDEN_IN_WISDOM', `Symbolic link "${symHit}" detected in snapshot "${targetGen}".`);
    }

    // Preserve active un-snapshotted generation before overwriting it on rollback (`F5`)
    let currentIdx = null;
    try {
      currentIdx = readWisdomIndexFast(hubDir);
    } catch {
      currentIdx = null;
    }
    if (currentIdx?.generation) {
      const curGenLabel = formatGenerationId(parseGenerationSeq(currentIdx.generation));
      if (curGenLabel !== targetGen && !fs.existsSync(path.join(snapsRoot, curGenLabel))) {
        capturePreMutationWisdomSnapshot(hubDir, curGenLabel);
      }
    }

    for (const topDir of ['01-methodology', '02-knowledge-base']) {
      const dst = path.join(hubDir, topDir);
      const src = path.join(snapDir, topDir);
      clearReadOnlyAttributes(dst);
      fs.rmSync(dst, { recursive: true, force: true });
      if (fs.existsSync(src)) {
        copyDirectoryCleanSync(src, dst);
      }
    }
    for (const topFile of ['index.json', 'MANIFEST.md']) {
      const src = path.join(snapDir, topFile);
      if (fs.existsSync(src)) {
        const content = fs.readFileSync(src, 'utf8');
        atomicWriteTextSafe(path.join(hubDir, topFile), content);
      }
    }
    for (const ledgerFile of ['deprecated.jsonl', 'utility-ledger.jsonl']) {
      const src = path.join(snapDir, ledgerFile);
      const dst = path.join(hubDir, ledgerFile);
      if (fs.existsSync(src)) {
        const content = fs.readFileSync(src, 'utf8');
        atomicWriteTextSafe(dst, content);
      } else if (fs.existsSync(dst)) {
        atomicWriteTextSafe(dst, '');
      }
    }

    invalidateWisdomCache(hubDir);
    const restored = readWisdomIndexFast(hubDir);
    return {
      ok: true,
      restoredGeneration: restored?.generation || targetGen,
      snapshotDir: snapDir,
      methodologyCount: restored ? restored.methodology.length : 0,
      cardCount: restored ? restored.cards.length : 0,
    };
  });
}

// ============================================================================
// `<5ms` Indexed Search (`queryWisdom`) & `<=42`-Line Worker Injection
// ============================================================================

function inferPhaseTriggers(phase = '', role = '') {
  const p = String(phase || '').trim().toUpperCase();
  const r = baseShardRole(String(role || '').trim().replace(/^@+/, '').toLowerCase());
  const out = new Set();
  if (p) {
    if (p === '0' || p === 'PHASE0' || p === 'KICKOFF') out.add('P0');
    else if (p === '1' || p === 'PHASE1') out.add('P1');
    else if (p === '2' || p === 'PHASE2') out.add('P2');
    else if (p === '3' || p === 'PHASE3') out.add('P3');
    else out.add(p);
  }
  if (out.size === 0) {
    if (r === 'res-lead' || r === 'res-librarian') {
      out.add('P0');
      out.add('P1');
    } else if (r === 'res-methodologist' || r === 'fw-architect') {
      out.add('P1');
      out.add('P2');
    } else if (r === 'res-evolver') {
      out.add('STALLED');
      out.add('POST_WIN');
      out.add('P2');
    } else if (r === 'res-synthesizer' || r === 'res-reviewer' || r === 'fw-reproducer') {
      out.add('POST_WIN');
      out.add('P3');
    } else {
      out.add('P1');
      out.add('P2');
    }
  }
  return out;
}

function annotateCardFreshness(card, freshnessDays, todayDate) {
  const ageDays = daysBetweenDates(card.updatedAt, todayDate);
  const isStale = ageDays > freshnessDays;
  const stalenessBanner = isStale ? formatStalenessBanner(card.updatedAt, ageDays) : null;
  const badge =
    card.category === 'pitfalls-and-dead-ends' && card.failureCategory
      ? `${PITFALL_CATEGORY_BADGES[card.failureCategory] || ''} `
      : '';
  const displayLine = isStale
    ? `${stalenessBanner} [${card.id}] ${badge}${card.title}：${card.summary}（成立前提：${card.validWhen}；失效边界：${card.invalidWhen}）`
    : `[${card.id}] ${badge}${card.title}（更新于 ${card.updatedAt}）：${card.summary}（成立前提：${card.validWhen}；失效边界：${card.invalidWhen}）`;
  return {
    ...card,
    ageDays,
    isStale,
    ...(stalenessBanner ? { stalenessBanner } : {}),
    displayLine,
  };
}

/**
 * `<5ms` zero-dependency search across Layer-1 methodology and Layer-2 knowledge cards.
 * Supports normal domain/BM25/recency boost and `transfer: true` cross-domain isomorphic transfer!
 */
export function queryWisdom({
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  domain = '',
  topicFamily = '',
  query = '',
  phase = '',
  role = '',
  transfer = false,
  limit = 5,
  freshnessDays,
  nowDate,
} = {}) {
  const t0 = performance.now();
  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);
  const maxItems = Math.max(1, Math.min(25, Math.floor(Number(limit) || 5)));

  let idx = readWisdomIndexFast(hubDir);
  if (!idx) {
    ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
    idx = readWisdomIndexFast(hubDir);
  }

  const effFreshnessDays =
    freshnessDays !== undefined && freshnessDays !== null && Number.isFinite(Number(freshnessDays))
      ? Math.max(1, Number(freshnessDays))
      : Number(idx.freshnessDays || DEFAULT_FRESHNESS_DAYS);

  const normDomain = domain && String(domain).trim() ? normalizeWisdomDomain(domain, { allowRoleTactics: true }) : '';
  const normTopicSlug = topicFamily && String(topicFamily).trim() ? slugifyTopicFamily(topicFamily) : '';
  const normRole = role ? baseShardRole(String(role).trim().replace(/^@+/, '').toLowerCase()) : '';
  const queryTokens = extractSimilarityTokens(`${query || ''} ${topicFamily || ''}`);
  const triggers = inferPhaseTriggers(phase, normRole);
  const isTransfer = Boolean(transfer);

  // Pre-collect posting hit counts from invertedIndex / signatureIndex in O(|Q|)
  const docTokenHits = new Map();
  const sigTokenHits = new Map();
  const totalDocs = Math.max(1, idx.methodology.length + idx.cards.length);

  for (const tok of queryTokens) {
    const postings = safeOwnGet(idx.invertedIndex, tok);
    if (Array.isArray(postings) && postings.length > 0) {
      const idf = Math.log(1 + (totalDocs - postings.length + 0.5) / (postings.length + 0.5)) + 0.5;
      for (const docId of postings) {
        docTokenHits.set(docId, (docTokenHits.get(docId) || 0) + idf);
      }
    }
    const sigPostings = safeOwnGet(idx.signatureIndex, tok);
    if (Array.isArray(sigPostings) && sigPostings.length > 0) {
      const sigIdf = Math.log(1 + (Math.max(1, idx.cards.length) - sigPostings.length + 0.5) / (sigPostings.length + 0.5)) + 1.0;
      for (const docId of sigPostings) {
        sigTokenHits.set(docId, (sigTokenHits.get(docId) || 0) + sigIdf);
      }
    }
  }

  // 1. Score Layer-1 methodology rules
  const scoredMeth = idx.methodology.map((m) => {
    let score = Number(docTokenHits.get(m.id) || 0) * 2.0 + computeUtilityNetScore(m.utility) * 0.4;
    if (Array.isArray(m.triggers)) {
      for (const tr of m.triggers) {
        if (triggers.has(String(tr).toUpperCase())) score += 2.5;
      }
    }
    if (isTransfer && m.axis === '02-cross-domain-transfer') {
      score += 5.0;
    }
    const ageDays = daysBetweenDates(m.updatedAt, todayDate);
    return {
      ...m,
      ageDays,
      isStale: ageDays > effFreshnessDays,
      _score: Number(score.toFixed(4)),
    };
  });
  scoredMeth.sort((a, b) => b._score - a._score || String(a.id).localeCompare(String(b.id)));
  const methodologyMatches = scoredMeth.slice(0, Math.min(3, maxItems)).map(({ _score, ...rest }) => ({
    ...rest,
    score: _score,
  }));

  // 2. Collect isomorphic cross-domain seeds if `transfer: true`
  const isomorphicTargetIds = new Set();
  if (isTransfer) {
    for (const c of idx.cards) {
      const matchesSourceDomain = normDomain ? c.domain === normDomain : false;
      const matchesSourceTopic = normTopicSlug ? c.topicFamily === normTopicSlug : false;
      const hasQueryHit = (docTokenHits.get(c.id) || 0) > 0 || (sigTokenHits.get(c.id) || 0) > 0;
      if (matchesSourceDomain && (matchesSourceTopic || hasQueryHit || !normTopicSlug)) {
        for (const isoId of c.links?.isomorphicCards || []) {
          isomorphicTargetIds.add(isoId);
        }
      }
    }
  }

  // 3. Score Layer-2 KB cards
  const candidateCards = [];
  for (const c of idx.cards) {
    if (isTransfer && normDomain && c.domain === normDomain) {
      // Cross-domain transfer strictly looks across OTHER domains!
      continue;
    }
    let score = 0;
    const bm25Hit = Number(docTokenHits.get(c.id) || 0);
    const sigHit = Number(sigTokenHits.get(c.id) || 0);

    if (isTransfer) {
      score += sigHit * 3.5 + bm25Hit * 1.2;
      if (isomorphicTargetIds.has(c.id)) score += 12.0;
      if (Array.isArray(c.links?.isomorphicCards) && c.links.isomorphicCards.length > 0) score += 1.5;
    } else {
      score += bm25Hit * 2.5 + sigHit * 1.0;
      if (normDomain && c.domain === normDomain) score += 4.0;
      if (normTopicSlug) {
        if (c.topicFamily === normTopicSlug) score += 6.0;
        else if (c.topicFamily.includes(normTopicSlug) || normTopicSlug.includes(c.topicFamily)) score += 3.0;
      }
      if (normRole && c.category === 'role-tactics' && c.topicFamily === normRole) {
        score += 5.5;
      }
    }

    const ageDays = daysBetweenDates(c.updatedAt, todayDate);
    const recencyBoost = ageDays <= effFreshnessDays ? Math.max(0, (effFreshnessDays - ageDays) / effFreshnessDays) * 0.8 : -0.5;
    score += recencyBoost + Math.min(2.0, Number(c.verifiedCount || 1) * 0.25);

    if (queryTokens.size > 0 && !normTopicSlug && !normDomain && !normRole && bm25Hit === 0 && sigHit === 0 && !isomorphicTargetIds.has(c.id)) {
      continue;
    }
    if (isTransfer && queryTokens.size > 0 && sigHit === 0 && bm25Hit === 0 && !isomorphicTargetIds.has(c.id)) {
      continue;
    }

    candidateCards.push({
      ...annotateCardFreshness(c, effFreshnessDays, todayDate),
      score: Number(score.toFixed(4)),
    });
  }

  candidateCards.sort((a, b) => b.score - a.score || String(a.id).localeCompare(String(b.id)));
  const cardMatches = candidateCards.slice(0, maxItems);

  const formattedLines = [];
  for (const m of methodologyMatches) {
    formattedLines.push(`- [${m.id}] ${m.title}：${m.coreAction}`);
  }
  for (const c of cardMatches) {
    formattedLines.push(`- ${c.displayLine}`);
  }
  const transferPremises = isTransfer
    ? buildTransferPremiseChecklist({
        sourceDomain: '跨学科硬理论与异构领域',
        targetDomain: normDomain || '当前目标课题',
        mechanism: query || topicFamily || '跨界候选机制',
      })
    : null;
  if (transferPremises) {
    formattedLines.push(transferPremises.markdown);
  }

  const elapsedMs = Number((performance.now() - t0).toFixed(3));
  return {
    ok: true,
    wisdomDir: hubDir,
    generation: idx.generation,
    transfer: isTransfer,
    ...(transferPremises ? { transferPremises, transferFourPremises: TRANSFER_FOUR_PREMISES } : {}),
    freshnessDays: effFreshnessDays,
    elapsedMs,
    methodologyMatches,
    cardMatches,
    staleCount: cardMatches.filter((c) => c.isStale).length,
    formatted: formattedLines.join('\n'),
  };
}

/**
 * Builds a `<=42`-line plain-Chinese cognitive memory digest injected into Swarm worker prompts:
 *   - 2~3 triggered Layer-1 `M-xx` thinking rules
 *   - Matched topic `_overview.md` compact digest (if any)
 *   - Top `<=3` `KB-xxxx` cards (with `[⏳ 陈旧待复验]` banner when `updatedAt > 180` days)
 */
export function buildWorkerWisdomInjection({
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  role = '',
  phase = '',
  csDomain = '',
  topicTitle = '',
  query = '',
  nowDate,
} = {}) {
  try {
    const hasCandidatePath = Boolean(
      (wisdomDir && String(wisdomDir).trim()) ||
        (homeDir && String(homeDir).trim()) ||
        (typeof process.env.EUREKA_WISDOM_DIR === 'string' && process.env.EUREKA_WISDOM_DIR.trim()) ||
        resolveDefaultHomeDir()
    );
    if (!hasCandidatePath) return '';
    const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
    const idx = readWisdomIndexFast(hubDir);
    if (!idx) return '';

    const todayDate = normalizeIsoDate(nowDate);
    const rawDom = String(csDomain || '').trim().toLowerCase();
    const safeDomain = !rawDom
      ? ''
      : VALID_CS_DOMAINS.has(rawDom)
        ? rawDom
        : Object.hasOwn(DOMAIN_ALIASES, rawDom)
          ? DOMAIN_ALIASES[rawDom]
          : 'ai-ml';

    const searchRes = queryWisdom({
      wisdomDir: hubDir,
      slug,
      domain: safeDomain,
      topicFamily: topicTitle,
      query: `${topicTitle || ''} ${query || ''}`.trim(),
      phase,
      role,
      transfer: false,
      limit: 3,
      nowDate: todayDate,
    });

    const lines = [
      `=== 科学家历史经验与思维铁律速览（${idx.generation}）===`,
      '【第 1 层：本轮触发的大白话科研思维准则】',
    ];

    for (const m of searchRes.methodologyMatches.slice(0, 3)) {
      lines.push(`- [${m.id}] ${m.title}：${cleanSingleLine(m.coreAction, 110)}`);
      lines.push(`  ↳ 先自问：${cleanSingleLine(m.sharpQuestion, 95)}`);
    }

    // Optional matched topic `_overview.md` digest
    if (safeDomain && VALID_CS_DOMAINS.has(safeDomain) && topicTitle) {
      const matchedFam = resolveOrMatchTopicFamily(topicTitle, safeDomain, 'foundations', idx, false);
      const overviewPath = path.join(hubDir, '02-knowledge-base', safeDomain, matchedFam, '_overview.md');
      const ovSt = safeLstat(overviewPath);
      if (ovSt && !ovSt.isSymbolicLink() && ovSt.isFile()) {
        const ovLines = fs
          .readFileSync(overviewPath, 'utf8')
          .trim()
          .split(/\r?\n/)
          .filter((l) => l.trim() && !l.startsWith('## '))
          .slice(0, 4);
        if (ovLines.length > 0) {
          lines.push(`【第 2 层：课题族全景摘要（${safeDomain}/${matchedFam}）】`);
          for (const ol of ovLines) {
            lines.push(`  ${cleanSingleLine(ol, 125)}`);
          }
        }
      }
    }

    if (searchRes.cardMatches.length > 0) {
      lines.push('【第 2 层：高相关历史实测卡片与避坑前提】');
      for (const c of searchRes.cardMatches.slice(0, 3)) {
        if (c.isStale && c.stalenessBanner) {
          lines.push(`- ${c.stalenessBanner}`);
          const badge =
            c.category === 'pitfalls-and-dead-ends' && c.failureCategory
              ? `${PITFALL_CATEGORY_BADGES[c.failureCategory] || ''} `
              : '';
          lines.push(
            `  ↳ [${c.id}] ${badge}${cleanSingleLine(c.title, 55)}：${cleanSingleLine(c.summary, 95)}（前提：${cleanSingleLine(c.validWhen, 45)}；禁区：${cleanSingleLine(c.invalidWhen, 45)}）`
          );
        } else {
          const badge =
            c.category === 'pitfalls-and-dead-ends' && c.failureCategory
              ? `${PITFALL_CATEGORY_BADGES[c.failureCategory] || ''} `
              : '';
          lines.push(
            `- [${c.id} · 更新于 ${c.updatedAt}] ${badge}${cleanSingleLine(c.title, 55)}：${cleanSingleLine(c.summary, 95)}`
          );
          lines.push(
            `  ↳ 成立前提：${cleanSingleLine(c.validWhen, 58)} ｜ 失效边界：${cleanSingleLine(c.invalidWhen, 58)}`
          );
        }
      }
    }

    return lines.slice(0, WORKER_INJECTION_MAX_LINES).join('\n');
  } catch {
    return '';
  }
}

// ============================================================================
// Utility Voting & Freshness Renewal (`voteWisdom`)
// ============================================================================

export function voteWisdom({
  cwd = process.cwd(),
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  id,
  vote,
  topicId = '',
  note = '',
  nowDate,
} = {}) {
  const localCwd = path.resolve(cwd);
  verifyRetroCuratorOrCoordinatorCaller(localCwd, slug, {
    allowCoordinator: true,
    errorCode: 'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL',
    actionLabel: 'retro vote',
  });
  let canonicalRoot = localCwd;
  try {
    canonicalRoot = resolveCanonicalProjectRoot(localCwd, slug);
  } catch {
    canonicalRoot = localCwd;
  }
  const projState = readProjectConfig(canonicalRoot, slug);
  if (projState.exists && projState.corrupt) {
    throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
  }
  if (projState.exists && projState.project) {
    assertProjectMatchesRetroSeal(canonicalRoot, projState.project, slug);
    if (isPlainObject(projState.project.pendingRetroApproval)) {
      throw makeError(
        'RETRO_APPROVAL_REQUIRED',
        `Cannot run "retro vote" while "${projState.project.pendingRetroApproval.retroId}" awaits user confirmation. Settle the active proposal via "research-ledger-cli.mjs retro apply --cwd <dir> --choice <A|B|C>" first.`
      );
    }
  }

  const cleanId = String(id ?? '').trim().toUpperCase();
  if (!cleanId) {
    throw makeError('MISSING_WISDOM_ID', 'retro vote requires --id <M-xx|KB-xxxx>.');
  }
  const rawVote = String(vote ?? '').trim().toLowerCase();
  const voteMap = {
    up: 'UPVOTE',
    upvote: 'UPVOTE',
    down: 'DOWNVOTE',
    downvote: 'DOWNVOTE',
    renew: 'RENEW',
  };
  const action = safeOwnGet(voteMap, rawVote);
  if (!action) {
    throw makeError('INVALID_VOTE_KIND', `Invalid --vote "${vote}" (expected up, down, or renew).`);
  }

  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);
  const nowTs = normalizeIsoTimestamp(nowDate);

  return withWisdomLock(hubDir, () => {
    ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
    const idx = readWisdomIndexFast(hubDir, { clone: true });

    let targetItem = null;
    let layer = '';
    const mRule = idx.methodology.find((m) => m.id.toUpperCase() === cleanId);
    if (mRule) {
      targetItem = mRule;
      layer = 'methodology';
    } else {
      const kbCard = idx.cards.find((c) => c.id.toUpperCase() === cleanId);
      if (kbCard) {
        targetItem = kbCard;
        layer = 'knowledge-base';
      }
    }

    if (!targetItem) {
      throw makeError('UNKNOWN_WISDOM_ID', `Active wisdom entry "${cleanId}" was not found in index.json.`);
    }

    const previousUpdatedAt = targetItem.updatedAt;
    if (layer === 'methodology') {
      targetItem.utility = isPlainObject(targetItem.utility)
        ? targetItem.utility
        : { seed: false, upvotes: 0, downvotes: 0, verifiedTopicsCount: 0 };
      if (action === 'UPVOTE') {
        targetItem.utility.upvotes = Number(targetItem.utility.upvotes || 0) + 1;
        if (topicId && String(topicId).trim()) {
          targetItem.utility.verifiedTopicsCount = Number(targetItem.utility.verifiedTopicsCount || 0) + 1;
        }
        targetItem.updatedAt = todayDate;
      } else if (action === 'DOWNVOTE') {
        targetItem.utility.downvotes = Number(targetItem.utility.downvotes || 0) + 1;
      } else if (action === 'RENEW') {
        if (topicId && String(topicId).trim()) {
          targetItem.utility.verifiedTopicsCount = Number(targetItem.utility.verifiedTopicsCount || 0) + 1;
        }
        targetItem.updatedAt = todayDate;
      }
      targetItem.netScore = computeUtilityNetScore(targetItem.utility);
    } else {
      if (action === 'UPVOTE' || action === 'RENEW') {
        targetItem.verifiedCount = Number(targetItem.verifiedCount || 1) + 1;
        targetItem.updatedAt = todayDate;
      } else if (action === 'DOWNVOTE') {
        targetItem.downvotes = Number(targetItem.downvotes || 0) + 1;
      }
    }

    saveWisdomIndexAndPyramid(hubDir, idx, todayDate);

    const ledgerEntry = appendJsonlSafe(path.join(hubDir, 'utility-ledger.jsonl'), {
      timestamp: nowTs,
      action,
      id: targetItem.id,
      layer,
      topicId: topicId ? sanitizeWisdomText(topicId) : null,
      previousUpdatedAt,
      updatedAt: targetItem.updatedAt,
      ...(layer === 'methodology' ? { netScore: targetItem.netScore } : { verifiedCount: targetItem.verifiedCount }),
      note: sanitizeWisdomText(note || ''),
    });

    return {
      ok: true,
      id: targetItem.id,
      layer,
      action,
      createdAt: targetItem.createdAt,
      previousUpdatedAt,
      updatedAt: targetItem.updatedAt,
      ...(layer === 'methodology' ? { netScore: targetItem.netScore, utility: targetItem.utility } : { verifiedCount: targetItem.verifiedCount }),
      record: ledgerEntry,
    };
  });
}

// ============================================================================
// Proposal Normalization, Validation, Deduplication & Conflict Resolution
// ============================================================================

function normalizeRawProposalOps(rawProposal) {
  if (!isPlainObject(rawProposal)) {
    throw makeError('INVALID_RETRO_PROPOSAL', 'Retro proposal must be a plain JSON object.');
  }
  assertNoForbiddenObjectKeys(rawProposal, 'proposal');

  const combined = [];
  if (Array.isArray(rawProposal.ops)) {
    for (const item of rawProposal.ops) combined.push(item);
  }
  if (Array.isArray(rawProposal.methodologyOps)) {
    for (const item of rawProposal.methodologyOps) combined.push({ ...item, layer: 'methodology' });
  }
  if (Array.isArray(rawProposal.kbOps)) {
    for (const item of rawProposal.kbOps) combined.push({ ...item, layer: 'knowledge-base' });
  }
  if (Array.isArray(rawProposal.knowledgeOps)) {
    for (const item of rawProposal.knowledgeOps) combined.push({ ...item, layer: 'knowledge-base' });
  }

  return combined.map((rawOp, idx) => {
    if (!isPlainObject(rawOp)) {
      throw makeError('INVALID_RETRO_PROPOSAL', `Operation #${idx + 1} must be a JSON object.`);
    }
    const opKind = String(rawOp.op || rawOp.action || 'ADD').trim().toUpperCase();
    if (!['ADD', 'UPDATE', 'DELETE', 'SUPERSEDE', 'RENEW'].includes(opKind)) {
      throw makeError(
        'INVALID_RETRO_OP',
        `Unsupported retro op "${rawOp.op}" at index ${idx} (expected ADD, UPDATE, DELETE, SUPERSEDE, or RENEW).`
      );
    }
    const rawLayer = String(rawOp.layer || '').trim().toLowerCase();
    const rawTargetId = String(rawOp.id || rawOp.targetId || '').trim().toUpperCase();
    let layer = 'knowledge-base';
    if (
      rawLayer === '1' ||
      rawLayer === 'l1' ||
      rawLayer === 'methodology' ||
      rawLayer === '01-methodology' ||
      rawTargetId.startsWith('M-') ||
      (rawOp.axis && !rawOp.category && !rawOp.topicFamily)
    ) {
      layer = 'methodology';
    }
    const opId =
      typeof rawOp.opId === 'string' && /^OP-\d+$/i.test(rawOp.opId.trim())
        ? rawOp.opId.trim().toUpperCase()
        : `OP-${idx + 1}`;
    return {
      ...sanitizePlainManifest(rawOp),
      opId,
      op: opKind,
      layer,
      ...(rawTargetId ? { id: rawTargetId } : {}),
    };
  });
}

/**
 * Dry-run validates a retro proposal against active `index.json` without mutating disk:
 *   - Layer-1 `TASK_SPECIFIC_DEMOTE_TO_KB` & `<=6`/axis (`<=36` total) `AXIS_CAPACITY_EXCEEDED`
 *   - Layer-2 `MISSING_PRECONDITION_LOCK`, `MISSING_PITFALL_TAXONOMY`, and `DUPLICATE_KB_ENTRY_MUST_MERGE` (`>=0.62`)
 */
export function validateRetroProposal({
  proposal,
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  nowDate,
} = {}) {
  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);
  ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
  const idx = readWisdomIndexFast(hubDir);

  const normalizedOps = normalizeRawProposalOps(proposal);

  // Clone virtual working sets so multi-op proposals (e.g. DELETE + ADD on full axis, or SUPERSEDE) validate accurately
  const virtualMeth = idx.methodology.map((m) => ({
    ...m,
    utility: { ...(m.utility || { seed: false, upvotes: 0, downvotes: 0, verifiedTopicsCount: 0 }) },
  }));
  const virtualCards = idx.cards.map((c) => ({
    ...c,
    links: {
      relatedCards: [...(c.links?.relatedCards || [])],
      isomorphicCards: [...(c.links?.isomorphicCards || [])],
    },
  }));

  let simNextCard = Number(idx.nextCardSeq || 1);
  let simNextMeth = Number(idx.nextMethodSeq || 19);

  // Process DELETEs first when paired with ADDs in capacity simulation, while keeping stable op order in output
  const deleteFirstOrder = [
    ...normalizedOps.filter((o) => o.op === 'DELETE'),
    ...normalizedOps.filter((o) => o.op !== 'DELETE'),
  ];

  const validatedByOpId = new Map();

  for (const op of deleteFirstOrder) {
    if (op.layer === 'methodology') {
      if (op.op === 'DELETE') {
        const pos = virtualMeth.findIndex((m) => m.id === op.id);
        if (pos < 0) {
          throw makeError('UNKNOWN_WISDOM_ID', `Cannot DELETE unknown Layer-1 methodology rule "${op.id}".`);
        }
        const removed = virtualMeth.splice(pos, 1)[0];
        validatedByOpId.set(op.opId, {
          ...op,
          axis: removed.axis,
          title: removed.title,
          createdAt: removed.createdAt,
          updatedAt: todayDate,
          reason: cleanSingleLine(op.reason || '被新实测证据淘汰归档', 200),
        });
      } else if (op.op === 'RENEW') {
        const target = virtualMeth.find((m) => m.id === op.id);
        if (!target) {
          throw makeError('UNKNOWN_WISDOM_ID', `Cannot RENEW unknown Layer-1 methodology rule "${op.id}".`);
        }
        target.updatedAt = todayDate;
        validatedByOpId.set(op.opId, {
          ...op,
          axis: target.axis,
          title: target.title,
          createdAt: target.createdAt,
          updatedAt: todayDate,
        });
      } else if (op.op === 'UPDATE') {
        const target = virtualMeth.find((m) => m.id === op.id);
        if (!target) {
          throw makeError('UNKNOWN_WISDOM_ID', `Cannot UPDATE unknown Layer-1 methodology rule "${op.id}".`);
        }
        const merged = {
          title: cleanSingleLine(op.title || target.title, 110),
          coreAction: cleanSingleLine(op.coreAction || target.coreAction, 260),
          sharpQuestion: cleanSingleLine(op.sharpQuestion || target.sharpQuestion, 220),
          quickProbe: cleanSingleLine(op.quickProbe || target.quickProbe, 220),
          antiDogma: cleanSingleLine(op.antiDogma || target.antiDogma, 220),
        };
        assertLayer1TaskAgnostic(merged);
        Object.assign(target, merged, { updatedAt: todayDate });
        validatedByOpId.set(op.opId, {
          ...op,
          axis: target.axis,
          ...merged,
          triggers: Array.isArray(op.triggers)
            ? op.triggers.map((t) => String(t).trim().toUpperCase()).filter(Boolean)
            : target.triggers,
          createdAt: target.createdAt,
          updatedAt: todayDate,
        });
      } else if (op.op === 'ADD' || op.op === 'SUPERSEDE') {
        if (op.op === 'SUPERSEDE' && op.supersedes) {
          const oldIdx = virtualMeth.findIndex((m) => m.id === String(op.supersedes).trim().toUpperCase());
          if (oldIdx >= 0) virtualMeth.splice(oldIdx, 1);
        }
        const axis = normalizeMethodologyAxis(op.axis);
        const ruleFields = {
          title: cleanSingleLine(op.title, 110),
          coreAction: cleanSingleLine(op.coreAction || op.summary, 260),
          sharpQuestion: cleanSingleLine(op.sharpQuestion || '当前实测证据真的支撑这一步动作吗？', 220),
          quickProbe: cleanSingleLine(op.quickProbe || '用10分钟小规模对照实验核实净收益。', 220),
          antiDogma: cleanSingleLine(op.antiDogma || '前提条件不满足或开销失控时切勿硬套。', 220),
        };
        if (!ruleFields.title || !ruleFields.coreAction) {
          throw makeError('INVALID_RETRO_PROPOSAL', `Layer-1 ADD (${op.opId}) requires non-empty "title" and "coreAction".`);
        }
        assertLayer1TaskAgnostic(ruleFields);

        const incomingUtility = {
          seed: false,
          upvotes: Number(op.utility?.upvotes || 0),
          downvotes: Number(op.utility?.downvotes || 0),
          verifiedTopicsCount: Number(op.utility?.verifiedTopicsCount || 1),
        };
        const incomingScore =
          op.netScore !== undefined && Number.isFinite(Number(op.netScore))
            ? Number(op.netScore)
            : isPlainObject(op.utility)
              ? computeUtilityNetScore(incomingUtility)
              : 0;

        const axisRules = virtualMeth.filter((m) => m.axis === axis);
        let autoEvictId = null;
        if (axisRules.length >= MAX_RULES_PER_AXIS || virtualMeth.length >= MAX_TOTAL_METHODOLOGY_RULES) {
          const pool = axisRules.length >= MAX_RULES_PER_AXIS ? axisRules : virtualMeth;
          const sortedAsc = [...pool].sort(
            (a, b) => computeUtilityNetScore(a.utility) - computeUtilityNetScore(b.utility)
          );
          const lowest = sortedAsc[0];
          const lowestScore = lowest ? computeUtilityNetScore(lowest.utility) : Infinity;
          if (!lowest || !(lowestScore < incomingScore)) {
            throw makeError(
              'AXIS_CAPACITY_EXCEEDED',
              `Layer-1 axis "${axis}" is full (${axisRules.length}/${MAX_RULES_PER_AXIS}, total ${virtualMeth.length}/${MAX_TOTAL_METHODOLOGY_RULES}) and has no lower-scoring rule to evict (lowest netScore=${lowestScore}, incoming=${incomingScore}). Pair ADD with DELETE or downvote an obsolete rule first.`,
              { axis, lowestId: lowest?.id || null, lowestScore, incomingScore }
            );
          }
          autoEvictId = lowest.id;
          const evIdx = virtualMeth.findIndex((m) => m.id === autoEvictId);
          if (evIdx >= 0) virtualMeth.splice(evIdx, 1);
        }

        const previewId = `M-${String(simNextMeth++).padStart(2, '0')}`;
        const triggers = Array.isArray(op.triggers) && op.triggers.length > 0
          ? op.triggers.map((t) => String(t).trim().toUpperCase()).filter(Boolean)
          : ['P1', 'P2'];
        const newRule = {
          id: previewId,
          axis,
          ...ruleFields,
          triggers,
          createdAt: todayDate,
          updatedAt: todayDate,
          utility: incomingUtility,
          netScore: computeUtilityNetScore(incomingUtility),
        };
        virtualMeth.push(newRule);
        validatedByOpId.set(op.opId, {
          ...op,
          previewId,
          axis,
          ...ruleFields,
          triggers,
          createdAt: todayDate,
          updatedAt: todayDate,
          ...(autoEvictId ? { autoEvictId } : {}),
        });
      }
    } else {
      // Layer-2 (`02-knowledge-base/`)
      if (op.op === 'DELETE') {
        const pos = virtualCards.findIndex((c) => c.id === op.id);
        if (pos < 0) {
          throw makeError('UNKNOWN_WISDOM_ID', `Cannot DELETE unknown Layer-2 KB card "${op.id}".`);
        }
        const removed = virtualCards.splice(pos, 1)[0];
        validatedByOpId.set(op.opId, {
          ...op,
          domain: removed.domain,
          topicFamily: removed.topicFamily,
          category: removed.category,
          title: removed.title,
          createdAt: removed.createdAt,
          updatedAt: todayDate,
          supersededBy: op.supersededBy ? String(op.supersededBy).trim().toUpperCase() : null,
          reason: cleanSingleLine(op.reason || '已被后续反例证伪或新卡片替代', 200),
        });
      } else if (op.op === 'RENEW') {
        const target = virtualCards.find((c) => c.id === op.id);
        if (!target) {
          throw makeError('UNKNOWN_WISDOM_ID', `Cannot RENEW unknown Layer-2 KB card "${op.id}".`);
        }
        target.updatedAt = todayDate;
        validatedByOpId.set(op.opId, {
          ...op,
          domain: target.domain,
          topicFamily: target.topicFamily,
          category: target.category,
          title: target.title,
          createdAt: target.createdAt,
          updatedAt: todayDate,
        });
      } else if (op.op === 'UPDATE') {
        const target = virtualCards.find((c) => c.id === op.id);
        if (!target) {
          throw makeError('UNKNOWN_WISDOM_ID', `Cannot UPDATE unknown Layer-2 KB card "${op.id}".`);
        }
        const nextTitle = op.title ? cleanSingleLine(op.title, 110) : target.title;
        const nextSummary = op.summary ? cleanSingleLine(op.summary, 280) : target.summary;
        const nextSig = op.relationalSignature
          ? cleanSingleLine(op.relationalSignature, 180)
          : target.relationalSignature;
        const nextValidWhen = op.validWhen !== undefined ? cleanSingleLine(op.validWhen, 180) : target.validWhen;
        const nextInvalidWhen = op.invalidWhen !== undefined ? cleanSingleLine(op.invalidWhen, 180) : target.invalidWhen;
        if (!nextValidWhen || !nextInvalidWhen) {
          throw makeError(
            'MISSING_PRECONDITION_LOCK',
            `KB card UPDATE on "${target.id}" cannot strip non-empty "validWhen" or "invalidWhen" precondition locks.`
          );
        }
        const nextFailCat =
          target.category === 'pitfalls-and-dead-ends'
            ? normalizePitfallCategory(op.failureCategory || target.failureCategory, target.category)
            : null;
        Object.assign(target, {
          title: nextTitle,
          summary: nextSummary,
          relationalSignature: nextSig,
          validWhen: nextValidWhen,
          invalidWhen: nextInvalidWhen,
          ...(nextFailCat ? { failureCategory: nextFailCat } : {}),
          verifiedCount: Number(target.verifiedCount || 1) + 1,
          updatedAt: todayDate,
        });
        validatedByOpId.set(op.opId, {
          ...op,
          domain: target.domain,
          topicFamily: target.topicFamily,
          category: target.category,
          failureCategory: nextFailCat,
          title: nextTitle,
          summary: nextSummary,
          relationalSignature: nextSig,
          validWhen: nextValidWhen,
          invalidWhen: nextInvalidWhen,
          createdAt: target.createdAt,
          updatedAt: todayDate,
        });
      } else if (op.op === 'ADD' || op.op === 'SUPERSEDE') {
        let supersededOldId = null;
        if (op.op === 'SUPERSEDE' || op.supersedes) {
          supersededOldId = String(op.supersedes || op.id || '').trim().toUpperCase();
          if (!supersededOldId) {
            throw makeError('INVALID_RETRO_PROPOSAL', `SUPERSEDE op (${op.opId}) requires "supersedes" (or "id") naming the retired KB card.`);
          }
          const oldIdx = virtualCards.findIndex((c) => c.id === supersededOldId);
          if (oldIdx < 0) {
            throw makeError('UNKNOWN_WISDOM_ID', `Cannot SUPERSEDE unknown Layer-2 KB card "${supersededOldId}".`);
          }
          virtualCards.splice(oldIdx, 1);
        }

        const category = normalizeKbCategory(op.category || 'verified-insights');
        const domain = normalizeWisdomDomain(op.domain || 'ai-ml', {
          allowRoleTactics: category === 'role-tactics',
        });
        const failureCategory = normalizePitfallCategory(op.failureCategory, category);
        const validWhen = cleanSingleLine(op.validWhen, 180);
        const invalidWhen = cleanSingleLine(op.invalidWhen, 180);
        if (!validWhen || !invalidWhen) {
          throw makeError(
            'MISSING_PRECONDITION_LOCK',
            `KB card (${op.opId}) MUST include non-empty "validWhen" and "invalidWhen" precondition locks.`
          );
        }
        const title = cleanSingleLine(op.title, 110);
        const summary = cleanSingleLine(op.summary, 280);
        if (!title || !summary) {
          throw makeError('INVALID_RETRO_PROPOSAL', `KB card (${op.opId}) requires non-empty "title" and "summary".`);
        }
        const relationalSignature = cleanSingleLine(
          op.relationalSignature || `${validWhen} -> ${title} -> ${summary.slice(0, 60)}`,
          180
        );
        const matchedTopicFamily = resolveOrMatchTopicFamily(
          op.topicFamily || op.role || op.topic,
          domain,
          category,
          { cards: virtualCards, topicAliases: idx.topicAliases },
          false
        );

        // Deduplication check: Jaccard >= 0.62 within same `(domain, matchedTopicFamily, category)` -> MUST MERGE!
        const candFullText = `${title} ${summary} ${relationalSignature}`;
        const candCoreText = `${title} ${summary}`;
        for (const existing of virtualCards) {
          if (
            existing.domain === domain &&
            existing.topicFamily === matchedTopicFamily &&
            existing.category === category
          ) {
            const simFull = computeJaccardSimilarity(
              candFullText,
              `${existing.title} ${existing.summary} ${existing.relationalSignature}`
            );
            const simCore = computeJaccardSimilarity(candCoreText, `${existing.title} ${existing.summary}`);
            const maxSim = Math.max(simFull, simCore);
            if (maxSim >= DUPLICATE_KB_SIMILARITY_THRESHOLD) {
              throw makeError(
                'DUPLICATE_KB_ENTRY_MUST_MERGE',
                `Proposed KB card "${title}" overlaps existing active card "${existing.id}" in (${domain}, ${matchedTopicFamily}, ${category}) with similarity ${maxSim.toFixed(2)} >= ${DUPLICATE_KB_SIMILARITY_THRESHOLD}. Emit an UPDATE op on "${existing.id}" instead of ADD.`,
                {
                  existingId: existing.id,
                  similarity: Number(maxSim.toFixed(4)),
                  domain,
                  topicFamily: matchedTopicFamily,
                  category,
                }
              );
            }
          }
        }

        const previewId = `KB-${String(simNextCard++).padStart(4, '0')}`;
        const links = {
          relatedCards: normalizeCardLinkIds(op.links?.relatedCards || op.relatedCards, previewId),
          isomorphicCards: normalizeCardLinkIds(op.links?.isomorphicCards || op.isomorphicCards, previewId),
        };

        const newCard = {
          id: previewId,
          domain,
          topicFamily: matchedTopicFamily,
          category,
          ...(failureCategory ? { failureCategory } : {}),
          title,
          createdAt: todayDate,
          updatedAt: todayDate,
          verifiedCount: Math.max(1, Math.floor(Number(op.verifiedCount) || 1)),
          summary,
          relationalSignature,
          validWhen,
          invalidWhen,
          links,
        };
        virtualCards.push(newCard);

        validatedByOpId.set(op.opId, {
          ...op,
          previewId,
          ...(supersededOldId ? { supersedes: supersededOldId } : {}),
          domain,
          topicFamily: matchedTopicFamily,
          category,
          ...(failureCategory ? { failureCategory } : {}),
          title,
          summary,
          relationalSignature,
          validWhen,
          invalidWhen,
          links,
          createdAt: todayDate,
          updatedAt: todayDate,
          reason: op.reason ? cleanSingleLine(op.reason, 200) : undefined,
        });
      }
    }
  }

  const orderedValidatedOps = normalizedOps.map((o) => validatedByOpId.get(o.opId));
  return {
    ok: true,
    wisdomDir: hubDir,
    currentGeneration: idx.generation,
    opCount: orderedValidatedOps.length,
    ops: orderedValidatedOps,
  };
}

// ============================================================================
// External TCB Retro Governance Seal & Turn-Yield Anti-Self-Approval
// ============================================================================

function retroWorkspaceSealKey(canonicalRoot) {
  const realRoot = resolveDeepestRealPath(path.resolve(canonicalRoot)).replace(/\\/g, '/');
  const norm = process.platform === 'win32' ? realRoot.toLowerCase() : realRoot;
  return crypto.createHash('sha256').update(norm, 'utf8').digest('hex').slice(0, 20);
}

export function retroSealFilePath(canonicalRoot, slug = pluginSlug()) {
  const resolvedMain = path.resolve(canonicalRoot);
  const dir = path.join(stateRoot(), 'guards', 'retro-seals');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${retroWorkspaceSealKey(resolvedMain)}-${slug}.json`);
}

export function writeRetroGovernanceSeal(canonicalRoot, project, slug = pluginSlug()) {
  if (!isPlainObject(project)) return null;
  let resolvedMain = path.resolve(canonicalRoot);
  try {
    resolvedMain = resolveCanonicalProjectRoot(resolvedMain, slug);
  } catch {
    /* keep resolvedMain */
  }
  const projFile = path.join(resolvedMain, `.${slug}`, 'project.json');
  const historyFile = path.join(resolvedMain, `.${slug}`, 'memory', 'retro-history.jsonl');
  const proposalFile = path.join(resolvedMain, `.${slug}`, 'memory', 'retro-proposal.json');
  const harvestFile = path.join(resolvedMain, `.${slug}`, 'memory', 'retro-harvest.json');
  const reportFile = path.join(resolvedMain, 'work', 'plan', 'RETRO_REPORT.md');

  const effectiveRetroMode = resolveEffectiveRetroMode(project);
  const seal = {
    schemaVersion: '2.2',
    mainRoot: resolvedMain,
    retroMode: effectiveRetroMode,
    pendingRetroId: isPlainObject(project.pendingRetroApproval) ? project.pendingRetroApproval.retroId : null,
    pendingRetroApproval: isPlainObject(project.pendingRetroApproval)
      ? sanitizePlainManifest(project.pendingRetroApproval)
      : null,
    projectSha256: computeFileSha256OrNull(projFile),
    retroHistorySha256: computeFileSha256OrNull(historyFile),
    proposalSha256: computeFileSha256OrNull(proposalFile),
    harvestSha256: computeFileSha256OrNull(harvestFile),
    reportSha256: computeFileSha256OrNull(reportFile),
    updatedAt: new Date().toISOString(),
  };
  try {
    atomicWriteJson(retroSealFilePath(resolvedMain, slug), seal);
  } catch (err) {
    if (err && err.code && !['EACCES', 'EROFS', 'EPERM'].includes(err.code)) {
      throw err;
    }
  }
  return seal;
}

export function readRetroGovernanceSeal(canonicalRoot, slug = pluginSlug()) {
  const resolvedMain = path.resolve(canonicalRoot);
  const sealPath = retroSealFilePath(resolvedMain, slug);
  const st = safeLstat(sealPath);
  if (!st || st.isSymbolicLink() || !st.isFile() || st.size === 0) return null;
  const raw = fs.readFileSync(sealPath, 'utf8').trim();
  if (!raw.startsWith('{')) return null;
  const parsed = JSON.parse(raw);
  return isPlainObject(parsed) ? sanitizePlainManifest(parsed) : null;
}

/**
 * Verifies that on-disk `project.json` retro governance fields match the external TCB `retroSeal`,
 * blocking same-turn `awaitingTurnYield`/`retroMode`/`pendingRetroApproval` disk-flip + seal-laundering (`F10`).
 */
export function assertProjectMatchesRetroSeal(canonicalRoot, project, slug = pluginSlug()) {
  if (!isPlainObject(project)) return;
  let resolvedMain = path.resolve(canonicalRoot);
  try {
    resolvedMain = resolveCanonicalProjectRoot(resolvedMain, slug);
  } catch {
    /* keep resolvedMain */
  }
  const seal = readRetroGovernanceSeal(resolvedMain, slug);
  if (!isPlainObject(seal) || typeof seal.retroMode !== 'string') return;

  const sealPending = isPlainObject(seal.pendingRetroApproval) ? seal.pendingRetroApproval : null;
  const diskPending = isPlainObject(project.pendingRetroApproval) ? project.pendingRetroApproval : null;
  const sealRetroId = seal.pendingRetroId || sealPending?.retroId || null;
  const diskRetroId = diskPending?.retroId || null;

  if (sealPending?.awaitingTurnYield === true) {
    if (!diskPending || diskRetroId !== sealRetroId || diskPending.awaitingTurnYield !== true) {
      throw makeError(
        'SELF_APPROVAL_SAME_TURN_BLOCKED',
        `Direct disk tampering of pendingRetroApproval ("${sealRetroId}") detected before Stop-hook prompt handoff! Present "${RETRO_REPORT_REL_PATH}" and end your turn before running "retro apply".`
      );
    }
  }

  if (diskRetroId !== sealRetroId) {
    throw makeError(
      'RETRO_GOVERNANCE_TAMPERED',
      `On-disk project.json pendingRetroApproval ("${diskRetroId}") diverges from external TCB seal ("${sealRetroId}").`
    );
  }

  const diskRetroMode = resolveEffectiveRetroMode(project);
  if (diskRetroMode !== seal.retroMode) {
    throw makeError(
      'RETRO_GOVERNANCE_TAMPERED',
      `On-disk project.json retroMode ("${diskRetroMode}") diverges from external TCB seal ("${seal.retroMode}").`
    );
  }

  if (sealPending?.proposalSha256 && diskPending?.proposalSha256 !== sealPending.proposalSha256) {
    throw makeError(
      'RETRO_PROPOSAL_TAMPERED',
      `On-disk project.json proposalSha256 for "${sealRetroId}" diverges from external TCB seal.`
    );
  }
}

/**
 * Updates ONLY `harvestSha256` + `updatedAt` in the external TCB `retroSeal` so `retro harvest`
 * can never launder tampered `project.json`, `retro-history.jsonl`, `retro-proposal.json`, or `RETRO_REPORT.md` (`F10`).
 */
function updateRetroHarvestSealOnly(canonicalRoot, slug = pluginSlug()) {
  let resolvedMain = path.resolve(canonicalRoot);
  try {
    resolvedMain = resolveCanonicalProjectRoot(resolvedMain, slug);
  } catch {
    /* keep resolvedMain */
  }
  const harvestFile = path.join(resolvedMain, `.${slug}`, 'memory', 'retro-harvest.json');
  const harvestSha256 = computeFileSha256OrNull(harvestFile);
  const existing = readRetroGovernanceSeal(resolvedMain, slug);
  const nextSeal = isPlainObject(existing)
    ? {
        ...existing,
        harvestSha256,
        updatedAt: new Date().toISOString(),
      }
    : {
        schemaVersion: '2.2',
        mainRoot: resolvedMain,
        harvestSha256,
        updatedAt: new Date().toISOString(),
      };
  try {
    atomicWriteJson(retroSealFilePath(resolvedMain, slug), nextSeal);
  } catch (err) {
    if (err && err.code && !['EACCES', 'EROFS', 'EPERM'].includes(err.code)) {
      throw err;
    }
  }
  return nextSeal;
}

export function normalizeRetroMode(rawMode, interactionModeFallback = 'autonomous') {
  if (rawMode === undefined || rawMode === null || String(rawMode).trim() === '') {
    return String(interactionModeFallback || '').toLowerCase() === 'interactive' ? 'manual' : 'auto';
  }
  const m = String(rawMode).trim().toLowerCase();
  if (!VALID_RETRO_MODES.has(m)) {
    throw makeError('INVALID_RETRO_MODE', `--retro-mode must be "manual", "auto", or "off" (got "${rawMode}").`);
  }
  return m;
}

export function resolveEffectiveRetroMode(project) {
  if (isPlainObject(project) && typeof project.retroMode === 'string' && VALID_RETRO_MODES.has(project.retroMode)) {
    return project.retroMode;
  }
  const im = isPlainObject(project) ? project.interactionMode : 'autonomous';
  return im === 'interactive' ? 'manual' : 'auto';
}

export function isRetroApprovalPending(project) {
  return Boolean(isPlainObject(project) && isPlainObject(project.pendingRetroApproval));
}

// ============================================================================
// Contrastive Session Harvester (`harvestSessionSignals`)
// ============================================================================

function collectMarkdownSnippetsInDir(absDir, maxFiles = 5) {
  const st = safeLstat(absDir);
  if (!st || st.isSymbolicLink() || !st.isDirectory()) return [];
  const out = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true }).slice(0, maxFiles)) {
    if (entry.isSymbolicLink() || !entry.isFile() || !/\.(?:md|txt|json)$/i.test(entry.name)) continue;
    const filePath = path.join(absDir, entry.name);
    const fst = safeLstat(filePath);
    if (!fst || fst.isSymbolicLink() || !fst.isFile()) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    out.push({
      file: entry.name,
      excerpt: cleanSingleLine(raw, 260),
    });
  }
  return out;
}

export function harvestSessionSignals({ cwd = process.cwd(), topicId = '', slug = pluginSlug() } = {}) {
  const localCwd = path.resolve(cwd);
  verifyRetroCuratorOrCoordinatorCaller(localCwd, slug, {
    allowCoordinator: true,
    errorCode: 'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL',
    actionLabel: 'retro harvest',
  });
  const canonicalRoot = resolveCanonicalProjectRoot(localCwd, slug);
  const projState = readProjectConfig(canonicalRoot, slug);
  if (projState.exists && projState.corrupt) {
    throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
  }
  if (projState.exists && projState.project) {
    assertProjectMatchesRetroSeal(canonicalRoot, projState.project, slug);
    if (isPlainObject(projState.project.pendingRetroApproval)) {
      throw makeError(
        'RETRO_APPROVAL_REQUIRED',
        `Cannot overwrite retro-harvest.json while "${projState.project.pendingRetroApproval.retroId}" awaits user confirmation.`
      );
    }
  }
  const project = projState.project || {};
  const csDomain = project.csDomain || 'ai-ml';

  const portFile = path.join(canonicalRoot, `.${slug}`, 'memory', 'portfolio.json');
  let portfolio = null;
  if (fs.existsSync(portFile) && !safeLstat(portFile)?.isSymbolicLink()) {
    try {
      portfolio = sanitizePlainManifest(JSON.parse(fs.readFileSync(portFile, 'utf8')));
    } catch {
      portfolio = null;
    }
  }

  const effectiveTopicId = String(topicId || project.activeTopic || portfolio?.activeTopic || 'T1').trim();
  const decisions = readJsonlSafe(
    path.join(canonicalRoot, `.${slug}`, 'memory', 'decisions.jsonl'),
    'CORRUPT_DECISIONS_JSONL'
  );

  // Contrastive Pair A: Human User Feedback, Kickoff Note & Decision Choices
  const userDecisions = decisions
    .filter((d) => d.status === 'APPROVED' || d.status === 'POLICY_SWITCH')
    .map((d) => ({
      decisionId: d.decisionId,
      kind: d.kind || d.status,
      title: cleanSingleLine(d.title || '', 120),
      choice: cleanSingleLine(d.choice || d.interactionMode || '', 80),
      note: cleanSingleLine(d.note || '', 180),
      timestamp: d.timestamp || null,
    }));

  const contrastivePairA = {
    kickoffNote: cleanSingleLine(project.kickoffNote || '', 240),
    interactionMode: project.interactionMode || 'autonomous',
    retroMode: resolveEffectiveRetroMode(project),
    userDecisionCount: userDecisions.length,
    userDecisions,
  };

  // Contrastive Pair B: Failed/Challenged Trajectories vs Breakthrough/Verified Rounds
  const topicMemDir = path.join(canonicalRoot, `.${slug}`, 'memory', 'topics', effectiveTopicId);
  const rounds = readJsonlSafe(path.join(topicMemDir, 'rounds.jsonl'), 'CORRUPT_ROUNDS_JSONL');
  const challenges = readJsonlSafe(path.join(topicMemDir, 'challenges.jsonl'), 'CORRUPT_CHALLENGES_JSONL');
  const ledger = readJsonlSafe(path.join(canonicalRoot, `.${slug}`, 'ledger.jsonl'), 'CORRUPT_LEDGER_JSONL');

  let blackboard = null;
  const bbFile = path.join(topicMemDir, 'blackboard.json');
  if (fs.existsSync(bbFile) && !safeLstat(bbFile)?.isSymbolicLink()) {
    try {
      blackboard = sanitizePlainManifest(JSON.parse(fs.readFileSync(bbFile, 'utf8')));
    } catch {
      blackboard = null;
    }
  }

  const breakthroughRounds = [];
  const failedOrDeadEndRounds = [];

  for (const r of rounds) {
    const item = {
      roundId: r.roundId || `r${String(r.round || 0).padStart(2, '0')}`,
      site: cleanSingleLine(r.site || '', 80),
      kind: cleanSingleLine(r.kind || '', 40),
      beatSota: Boolean(r.beatSota),
      summary: cleanSingleLine(r.summary || '', 220),
      deadEnd: cleanSingleLine(r.deadEnd || '', 180),
    };
    if (r.beatSota || (blackboard?.champion && blackboard.champion.roundId === item.roundId)) {
      breakthroughRounds.push(item);
    } else if (r.deadEnd || String(r.kind || '').toLowerCase().includes('negative')) {
      failedOrDeadEndRounds.push(item);
    }
  }

  for (const l of ledger) {
    const outType = String(l.outcomeType || '').toUpperCase();
    const dec = String(l.evolveDecision || '').toUpperCase();
    if (outType === 'NEGATIVE' || outType === 'COUNTEREXAMPLE' || outType === 'IMPL_ERROR' || dec === 'PRUNE') {
      failedOrDeadEndRounds.push({
        entryId: l.entryId,
        round: l.round,
        outcomeType: outType,
        evolveDecision: dec,
        hypothesis: cleanSingleLine(l.hypothesis || '', 180),
        rationale: cleanSingleLine(l.selectionRationale || l.rationale || '', 180),
      });
    } else if (outType === 'POSITIVE' && (dec === 'KEEP' || dec === 'CONCLUDE')) {
      breakthroughRounds.push({
        entryId: l.entryId,
        round: l.round,
        outcomeType: outType,
        evolveDecision: dec,
        hypothesis: cleanSingleLine(l.hypothesis || '', 180),
      });
    }
  }

  const challengeSignals = challenges.map((c) => ({
    challengeId: c.challengeId,
    roundId: c.roundId,
    kind: c.kind,
    status: c.status,
    claim: cleanSingleLine(c.claim || '', 200),
    verdict: c.audit?.verdict || null,
  }));

  const reviews = collectMarkdownSnippetsInDir(path.join(canonicalRoot, 'work', 'reviews'), 6);
  const reproReports = collectMarkdownSnippetsInDir(path.join(canonicalRoot, 'work', 'repro-reports'), 4);

  const contrastivePairB = {
    topicId: effectiveTopicId,
    topicTitle: cleanSingleLine(blackboard?.title || portfolio?.topics?.[0]?.title || effectiveTopicId, 120),
    champion: blackboard?.champion ? sanitizePlainManifest(blackboard.champion) : null,
    deadEndBlacklist: Array.isArray(blackboard?.deadEndBlacklist)
      ? blackboard.deadEndBlacklist.map((d) => ({
          roundId: d.roundId || null,
          site: cleanSingleLine(d.site || '', 80),
          summary: cleanSingleLine(d.summary || d.reason || '', 180),
        }))
      : [],
    breakthroughRounds,
    failedOrDeadEndRounds,
    challenges: challengeSignals,
    reviews,
    reproReports,
  };

  const harvestedAt = new Date().toISOString();
  const ultraSessionFiles = [];
  const kickoffUltraPath = path.join(canonicalRoot, `.${slug}`, 'memory', 'ultra-kickoff.json');
  if (fs.existsSync(kickoffUltraPath) && !safeLstat(kickoffUltraPath)?.isSymbolicLink()) {
    ultraSessionFiles.push({ absPath: kickoffUltraPath, topicId: '' });
  }
  const topicsMemRoot = path.join(canonicalRoot, `.${slug}`, 'memory', 'topics');
  const topicsMemSt = safeLstat(topicsMemRoot);
  if (topicsMemSt && !topicsMemSt.isSymbolicLink() && topicsMemSt.isDirectory()) {
    for (const ent of fs.readdirSync(topicsMemRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.isSymbolicLink() || !ent.isDirectory() || !/^T\d+$/.test(ent.name)) continue;
      const uPath = path.join(topicsMemRoot, ent.name, 'ultra-transfer.json');
      const uSt = safeLstat(uPath);
      if (uSt && !uSt.isSymbolicLink() && uSt.isFile()) {
        ultraSessionFiles.push({ absPath: uPath, topicId: ent.name });
      }
    }
  }
  const ultraSessions = [];
  const ultraWisdomCards = [];
  for (const uf of ultraSessionFiles) {
    try {
      const parsedU = sanitizePlainManifest(JSON.parse(fs.readFileSync(uf.absPath, 'utf8')));
      if (!isPlainObject(parsedU)) continue;
      if (Array.isArray(parsedU.survivingCandidates)) {
        parsedU.survivingCandidates = parsedU.survivingCandidates.map((c) =>
          isPlainObject(c) && !c.targetDomain ? { ...c, targetDomain: csDomain } : c
        );
      }
      const cards = distillUltraWisdomCards(parsedU, { topicId: uf.topicId || parsedU.topicId || effectiveTopicId, nowIso: harvestedAt });
      ultraWisdomCards.push(...cards);
      ultraSessions.push({
        topicId: uf.topicId || parsedU.topicId || null,
        entryMode: cleanSingleLine(parsedU.entryMode || 'auto', 24),
        structuralProblem: cleanSingleLine(parsedU.structuralProblem || '', 200),
        survivingCount: Array.isArray(parsedU.survivingCandidates) ? parsedU.survivingCandidates.length : 0,
        distilledCardCount: cards.length,
      });
    } catch {
      /* skip unreadable optional ultra session */
    }
  }

  const harvestObj = {
    schemaVersion: '2.9.0',
    harvestedAt,
    csDomain,
    topicId: effectiveTopicId,
    contrastivePairA,
    contrastivePairB,
    contrastivePairC: {
      ultraSessionCount: ultraSessions.length,
      ultraWisdomCardCount: ultraWisdomCards.length,
      ultraSessions,
      ultraWisdomCards,
    },
    ultraWisdomCards,
  };

  const targets = [canonicalRoot];
  if (localCwd !== canonicalRoot) targets.push(localCwd);
  for (const root of targets) {
    const memDir = path.join(root, `.${slug}`, 'memory');
    assertNoSymlinkChain(memDir);
    fs.mkdirSync(memDir, { recursive: true });
    atomicWriteJson(path.join(memDir, 'retro-harvest.json'), harvestObj);
  }
  if (projState.exists && projState.project) {
    updateRetroHarvestSealOnly(canonicalRoot, slug);
  }

  return {
    ok: true,
    harvestPath: path.join(canonicalRoot, `.${slug}`, 'memory', 'retro-harvest.json'),
    harvest: harvestObj,
  };
}

// ============================================================================
// Plain-Chinese `RETRO_REPORT.md` (`<=55` lines, `<=6` code-fence lines, 0 jargon)
// ============================================================================

const OP_PLAIN_LABELS = Object.freeze({
  ADD: '新增 (ADD)',
  UPDATE: '合并更新 (UPDATE)',
  DELETE: '淘汰归档 (DELETE)',
  SUPERSEDE: '证伪替换 (SUPERSEDE)',
  RENEW: '体检续期 (RENEW)',
});

export function renderRetroReportMd({ retroId, retroMode, proposedDate, summaryTitle, ops }) {
  const cleanTitle = deJargonizeRetroText(cleanSingleLine(summaryTitle || '本轮科研经验复盘与认知沉淀提案', 72));
  const modeLabel = retroMode === 'manual' ? '人工拍板审核后入库' : '自动快照入库（支持一键回滚）';

  const l1Ops = ops.filter((o) => o.layer === 'methodology');
  const l2Ops = ops.filter((o) => o.layer !== 'methodology');

  const lines = [
    `# 科研经验复盘入库单（${retroId} · ${cleanTitle}）`,
    '',
    `- **提案日期**：${proposedDate} ｜ **入库策略**：${modeLabel} ｜ **拟执行变更**：共 \`${ops.length}\` 项（第 1 层方法论 \`${l1Ops.length}\` 项 · 第 2 层领域知识卡 \`${l2Ops.length}\` 项）`,
    '',
    '## 1. 第 1 层：跨课题通用科研思维方法论变更',
  ];

  if (l1Ops.length === 0) {
    lines.push('- 本次无第 1 层方法论变更（所有具体基准与框架经验已按规归入第 2 层领域知识库）。');
  } else {
    for (const op of l1Ops.slice(0, 8)) {
      const label = OP_PLAIN_LABELS[op.op] || op.op;
      const targetTag = op.previewId || op.id || op.opId;
      const evictHint = op.autoEvictId ? `（自动置换低分旧条 ${op.autoEvictId}）` : '';
      const desc = deJargonizeRetroText(cleanSingleLine(op.title || op.reason || '', 88));
      lines.push(
        `- **\`${op.opId}\` [${label}] \`${targetTag}\`**：${desc}${evictHint}（创建时间：${op.createdAt} ｜ 更新时间：${op.updatedAt}）`
      );
    }
    if (l1Ops.length > 8) {
      lines.push(`- …其余 ${l1Ops.length - 8} 项方法论变更详见提案清单。`);
    }
  }

  lines.push('', '## 2. 第 2 层：领域课题知识库与避坑卡片变更');
  if (l2Ops.length === 0) {
    lines.push('- 本次无第 2 层领域知识卡变更。');
  } else {
    for (const op of l2Ops.slice(0, 14)) {
      const label = OP_PLAIN_LABELS[op.op] || op.op;
      const targetTag = op.previewId || op.id || op.opId;
      const badge =
        op.category === 'pitfalls-and-dead-ends' && op.failureCategory
          ? `${PITFALL_CATEGORY_BADGES[op.failureCategory] || ''} `
          : '';
      const supHint = op.supersedes ? `（替代旧卡 ${op.supersedes}）` : '';
      const desc = deJargonizeRetroText(cleanSingleLine(op.title || op.reason || '', 78));
      lines.push(
        `- **\`${op.opId}\` [${label}] \`${targetTag}\`（\`${op.domain}/${op.topicFamily}\`）**：${badge}${desc}${supHint}（创建时间：${op.createdAt} ｜ 更新时间：${op.updatedAt}）`
      );
    }
    if (l2Ops.length > 14) {
      lines.push(`- …其余 ${l2Ops.length - 14} 项领域卡片变更详见提案清单。`);
    }
  }

  lines.push(
    '',
    '## 3. 请你拍板（A / B / C）',
    '- **方案 A（推荐 · 全部采纳入库）**：创建安全快照并将上述全部经验写入全局科学家智慧库。',
    '- **方案 B（按编号挑着入库）**：仅采纳你指定的条目编号（例如回复 `B: OP-1, OP-2`）。',
    '- **方案 C（本次跳过不入库）**：解除待审锁定，不修改全局智慧库，继续推进后续工作。'
  );

  return lines.slice(0, RETRO_REPORT_MAX_LINES).join('\n') + '\n';
}

function readRetroHistory(canonicalRoot, slug = pluginSlug()) {
  const histPath = path.join(path.resolve(canonicalRoot), `.${slug}`, 'memory', 'retro-history.jsonl');
  return readJsonlSafe(histPath, 'CORRUPT_RETRO_HISTORY_JSONL');
}

function allocateNextRetroId(history, project) {
  const used = new Set();
  for (const h of history) {
    if (typeof h.retroId === 'string' && h.retroId) used.add(h.retroId.toUpperCase());
  }
  if (isPlainObject(project?.pendingRetroApproval) && typeof project.pendingRetroApproval.retroId === 'string') {
    used.add(project.pendingRetroApproval.retroId.toUpperCase());
  }
  let seq = 1;
  while (used.has(`RETRO-${String(seq).padStart(3, '0')}`)) seq++;
  return `RETRO-${String(seq).padStart(3, '0')}`;
}

function writeRetroReportToWorkspace(canonicalRoot, localCwd, markdown) {
  const targets = [path.resolve(canonicalRoot)];
  if (localCwd && path.resolve(localCwd) !== path.resolve(canonicalRoot)) {
    targets.push(path.resolve(localCwd));
  }
  for (const root of targets) {
    const planDir = path.join(root, 'work', 'plan');
    assertNoSymlinkChain(planDir);
    fs.mkdirSync(planDir, { recursive: true });
    atomicWriteTextSafe(path.join(planDir, 'RETRO_REPORT.md'), markdown);
  }
}

// ============================================================================
// `proposeRetro`, `markRetroTurnYielded`, `applyRetro` & `setRetroPolicy`
// ============================================================================

function canonicalizeWorkerRoleCandidate(rawRole, slug = pluginSlug()) {
  if (typeof rawRole !== 'string' || !rawRole.trim()) return '';
  let tok = rawRole.trim().replace(/^@+/, '').toLowerCase();
  const normSlug = String(slug || 'eureka-research-swarm').trim().toLowerCase();
  if (tok.includes(':')) {
    const [ns, rest] = tok.split(':', 2);
    if (ns === normSlug || ns === 'ers' || ns.startsWith(`${normSlug}-`)) {
      tok = rest;
    }
  }
  if (tok.startsWith(`${normSlug}-`)) tok = tok.slice(normSlug.length + 1);
  else if (tok.startsWith('ers-')) tok = tok.slice(4);
  const shardMatch = /^(.+?)(-\d+)$/.exec(tok);
  const base = shardMatch ? shardMatch[1] : tok;
  const suffix = shardMatch ? shardMatch[2] : '';
  if (base === 'curator') return `res-curator${suffix}`;
  if (base === 'lead') return `res-lead${suffix}`;
  return `${base}${suffix}`;
}

function isAllowedCuratorOrLeadRole(roleStr) {
  if (!roleStr) return false;
  const base = baseShardRole(roleStr);
  return isCuratorRole(roleStr, base) || base === 'res-lead';
}

function verifyRetroCuratorOrCoordinatorCaller(
  cwd,
  slug,
  { allowCoordinator = true, errorCode = 'FORBIDDEN_WORKER_RETRO_PROPOSAL', actionLabel = 'retro mutation' } = {}
) {
  const resolvedCwd = path.resolve(cwd);
  const explicitWorkerRoles = [];
  const envRole = canonicalizeWorkerRoleCandidate(process.env.EUREKA_SWARM_ROLE || '', slug);
  if (envRole && envRole !== 'coordinator' && envRole !== 'orchestrator' && envRole !== 'user-liaison') {
    explicitWorkerRoles.push(envRole);
  }
  const wt = readWorktreeLink(resolvedCwd, slug);
  if (wt.isWorktree && wt.worker) {
    explicitWorkerRoles.push(canonicalizeWorkerRoleCandidate(wt.worker, slug));
  }
  const procWt = readWorktreeLink(path.resolve(process.cwd()), slug);
  if (procWt.isWorktree && procWt.worker) {
    explicitWorkerRoles.push(canonicalizeWorkerRoleCandidate(procWt.worker, slug));
  }

  for (const cand of explicitWorkerRoles) {
    if (!isAllowedCuratorOrLeadRole(cand)) {
      throw makeError(
        errorCode,
        `Worker role "@${cand}" is forbidden from executing "${actionLabel}"; only @res-curator, @res-lead, or @coordinator is authorized.`
      );
    }
  }

  const workerModeCli = String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli';
  const activeWorkers = listActiveWorkingCliWorkers(wt.mainRoot, slug);

  if (activeWorkers.length > 0) {
    // NEVER trust `EUREKA_SWARM_ROLE` alone when CLI workers are actively executing:
    // require either a TCB-bound `EUREKA_SWARM_TURN_TOKEN` lease matching `@res-curator` / `@res-lead`,
    // OR (synthetic tests without turn tokens) explicit curator/lead role AND zero active non-curator CLI workers!
    const authLease = resolveAuthenticatedCliWorkerLease(wt.mainRoot, process.env.EUREKA_SWARM_TURN_TOKEN, slug);
    if (authLease) {
      const leaseRole = canonicalizeWorkerRoleCandidate(authLease.name, slug);
      if (!isAllowedCuratorOrLeadRole(leaseRole)) {
        throw makeError(
          errorCode,
          `Active CLI worker "@${authLease.name}" (pid=${authLease.pid}) is forbidden from executing "${actionLabel}".`
        );
      }
      return { isWorker: true, role: leaseRole, authenticatedByLease: true };
    }

    const allActiveAreUnmintedCurators =
      explicitWorkerRoles.length > 0 &&
      activeWorkers.every(
        (w) => !w.tokenSha256 && isAllowedCuratorOrLeadRole(canonicalizeWorkerRoleCandidate(w.name, slug))
      );
    if (allActiveAreUnmintedCurators) {
      return { isWorker: true, role: explicitWorkerRoles[0], authenticatedByLease: false };
    }

    const blocker =
      activeWorkers.find((w) => !isAllowedCuratorOrLeadRole(canonicalizeWorkerRoleCandidate(w.name, slug))) ||
      activeWorkers[0];
    throw makeError(
      errorCode,
      `Rejected "${actionLabel}" while background CLI worker "@${blocker.name}" (pid=${blocker.pid}) is actively executing without a verified curator turn-token lease.`
    );
  }

  if (explicitWorkerRoles.length > 0) {
    return { isWorker: true, role: explicitWorkerRoles[0], authenticatedByLease: false };
  }
  if (workerModeCli) {
    throw makeError(
      errorCode,
      `Background CLI worker mode without verified curator identity is forbidden from executing "${actionLabel}".`
    );
  }
  if (!allowCoordinator) {
    throw makeError(errorCode, `Caller is not an authenticated @res-curator / @res-lead worker for "${actionLabel}".`);
  }
  return { isWorker: false, role: null, authenticatedByLease: false };
}

function assertCuratorOrCoordinatorForProposal(cwd, slug) {
  verifyRetroCuratorOrCoordinatorCaller(cwd, slug, {
    allowCoordinator: true,
    errorCode: 'FORBIDDEN_WORKER_RETRO_PROPOSAL',
    actionLabel: 'retro propose',
  });
}

function isAuthorizedAutoCuratorWorker(cwd, slug) {
  try {
    const res = verifyRetroCuratorOrCoordinatorCaller(cwd, slug, {
      allowCoordinator: false,
      errorCode: 'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL',
      actionLabel: 'retro apply --auto',
    });
    return Boolean(res && res.isWorker);
  } catch {
    return false;
  }
}

export function readRetroProposalFileSafe(cwd = process.cwd(), proposalFile = '') {
  const rawPath = String(proposalFile || '').trim();
  if (!rawPath) {
    throw makeError('INVALID_RETRO_PROPOSAL', 'Proposal file path cannot be empty.');
  }
  assertNoPathTraversalOrAds(rawPath, 'proposalFile');
  const absProp = path.resolve(cwd, rawPath);
  assertNoSymlinkChain(absProp);
  const st = safeLstat(absProp);
  if (!st || st.isSymbolicLink() || !st.isFile()) {
    throw makeError('INVALID_RETRO_PROPOSAL', `Proposal file "${proposalFile}" does not exist or is a symbolic link.`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(absProp, 'utf8'));
  } catch (err) {
    throw makeError(
      'INVALID_RETRO_PROPOSAL',
      `Invalid JSON in proposal file "${proposalFile}": ${err instanceof Error ? err.message : String(err)}`
    );
  }
  assertNoForbiddenObjectKeys(parsed, 'proposalFile');
  return parsed;
}

export function proposeRetro({
  cwd = process.cwd(),
  proposal,
  proposalFile = '',
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  nowDate,
} = {}) {
  const localCwd = path.resolve(cwd);
  assertCuratorOrCoordinatorForProposal(localCwd, slug);
  const canonicalRoot = resolveCanonicalProjectRoot(localCwd, slug);

  let rawProposal = proposal;
  if (!rawProposal && proposalFile) {
    rawProposal = readRetroProposalFileSafe(localCwd, proposalFile);
  }

  const todayDate = normalizeIsoDate(nowDate);
  const nowTs = normalizeIsoTimestamp(nowDate);
  const validation = validateRetroProposal({
    proposal: rawProposal,
    wisdomDir,
    homeDir,
    slug,
    nowDate: todayDate,
  });

  return withDecisionLock(canonicalRoot, slug, () => {
    const projState = readProjectConfig(canonicalRoot, slug);
    if (projState.exists && projState.corrupt) {
      throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
    }
    if (!projState.exists || !projState.project) {
      throw makeError('PROJECT_MANIFEST', `project.json not found at "${projState.path}". Run "project-init" first.`);
    }

    const project = projState.project;
    assertProjectMatchesRetroSeal(canonicalRoot, project, slug);
    assertProjectMatchesDecisionSeal(canonicalRoot, project, slug);
    if (isPlainObject(project.pendingRetroApproval)) {
      throw makeError(
        'RETRO_APPROVAL_REQUIRED',
        `Cannot propose or overwrite retro while "${project.pendingRetroApproval.retroId}" is pending user confirmation. Present "${RETRO_REPORT_REL_PATH}" and run "research-ledger-cli.mjs retro apply --cwd <dir> --choice <A|B|C>" first.`
      );
    }

    const retroMode = resolveEffectiveRetroMode(project);
    if (retroMode === 'off') {
      throw makeError(
        'RETRO_MODE_DISABLED',
        'Experience retro curation is currently set to "off" in project.json. Run "research-ledger-cli.mjs retro policy --mode <manual|auto>" to enable.'
      );
    }

    const history = readRetroHistory(canonicalRoot, slug);
    const retroId = allocateNextRetroId(history, project);
    const summaryTitle = cleanSingleLine(rawProposal?.title || rawProposal?.summary || '科研经验复盘入库提案', 90);

    const proposalRecord = {
      schemaVersion: '2.2',
      retroId,
      retroMode,
      proposedAt: nowTs,
      proposedDate: todayDate,
      title: summaryTitle,
      opCount: validation.ops.length,
      ops: validation.ops,
    };

    const reportMd = renderRetroReportMd({
      retroId,
      retroMode,
      proposedDate: todayDate,
      summaryTitle,
      ops: validation.ops,
    });

    // Mirror both `retro-proposal.json` and `work/plan/RETRO_REPORT.md` cleanly across canonicalRoot and localCwd
    const roots = [canonicalRoot];
    if (localCwd !== canonicalRoot) roots.push(localCwd);
    for (const root of roots) {
      const memDir = path.join(root, `.${slug}`, 'memory');
      assertNoSymlinkChain(memDir);
      fs.mkdirSync(memDir, { recursive: true });
      atomicWriteJson(path.join(memDir, 'retro-proposal.json'), proposalRecord);
    }
    writeRetroReportToWorkspace(canonicalRoot, localCwd, reportMd);
    const mainProposalPath = path.join(canonicalRoot, `.${slug}`, 'memory', 'retro-proposal.json');
    const proposalSha256 = computeFileSha256OrNull(mainProposalPath);

    let pendingObj = null;
    if (retroMode === 'manual') {
      pendingObj = {
        retroId,
        title: summaryTitle,
        proposedAt: nowTs,
        reportPath: RETRO_REPORT_REL_PATH,
        opCount: validation.ops.length,
        opIds: validation.ops.map((o) => o.opId),
        proposalSha256,
        awaitingTurnYield: true,
      };
      const updatedProject = {
        ...project,
        retroMode,
        pendingRetroApproval: pendingObj,
        updatedAt: nowTs,
      };
      atomicWriteJson(projState.path, updatedProject);
      refreshDecisionSealProjectHashOnly(canonicalRoot, updatedProject, slug);
      writeRetroGovernanceSeal(canonicalRoot, updatedProject, slug);
      touchBoardWakeupSeq(canonicalRoot, slug);
    } else {
      const updatedProject = {
        ...project,
        retroMode,
        pendingRetroApproval: null,
        updatedAt: nowTs,
      };
      atomicWriteJson(projState.path, updatedProject);
      refreshDecisionSealProjectHashOnly(canonicalRoot, updatedProject, slug);
      writeRetroGovernanceSeal(canonicalRoot, updatedProject, slug);
    }

    return {
      ok: true,
      retroId,
      retroMode,
      status: retroMode === 'manual' ? 'AWAITING_RETRO_APPROVAL' : 'PROPOSED_READY_FOR_AUTO_APPLY',
      locked: retroMode === 'manual',
      retroApprovalRequired: retroMode === 'manual',
      reportPath: RETRO_REPORT_REL_PATH,
      proposalPath: path.join(canonicalRoot, `.${slug}`, 'memory', 'retro-proposal.json'),
      opCount: validation.ops.length,
      ops: validation.ops,
      pendingRetroApproval: pendingObj,
      retroReport: reportMd,
    };
  });
}

/**
 * Certifies that the Coordinator ended its turn and yielded prompt control to the human user
 * after presenting `work/plan/RETRO_REPORT.md` (invoked by `stop-gate.mjs` after anti-spoof verification).
 */
export function markRetroTurnYielded(cwd = process.cwd(), slug = pluginSlug()) {
  if (String(process.env.EUREKA_SWARM_WORKER_MODE || '').trim().toLowerCase() === 'cli') {
    return { flipped: false, reason: 'cli-worker-mode' };
  }
  const rawRole = String(process.env.EUREKA_SWARM_ROLE || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
  if (rawRole && rawRole !== 'coordinator' && rawRole !== 'orchestrator' && rawRole !== 'user-liaison') {
    return { flipped: false, reason: 'worker-role-env' };
  }

  let canonicalRoot;
  try {
    const wt = readWorktreeLink(path.resolve(cwd), slug);
    if (wt.isWorktree) return { flipped: false, reason: 'worker-worktree' };
    const procWt = readWorktreeLink(path.resolve(process.cwd()), slug);
    if (procWt.isWorktree) return { flipped: false, reason: 'worker-process-cwd' };
    canonicalRoot = wt.mainRoot;
  } catch {
    return { flipped: false, reason: 'invalid-worktree-link' };
  }

  if (hasActiveWorkingCliWorker(canonicalRoot, slug)) {
    return { flipped: false, reason: 'cli-worker-currently-working' };
  }

  return withDecisionLock(canonicalRoot, slug, () => {
    const projState = readProjectConfig(canonicalRoot, slug);
    if (!projState.exists || projState.corrupt || !projState.project) {
      return { flipped: false, reason: 'no-project' };
    }
    const pending = projState.project.pendingRetroApproval;
    if (!isPlainObject(pending) || pending.awaitingTurnYield !== true) {
      return { flipped: false, reason: 'not-awaiting-yield' };
    }
    try {
      assertProjectMatchesRetroSeal(canonicalRoot, projState.project, slug);
      assertProjectMatchesDecisionSeal(canonicalRoot, projState.project, slug);
    } catch {
      return { flipped: false, reason: 'governance-seal-mismatch' };
    }

    const now = new Date().toISOString();
    const updatedPending = {
      ...pending,
      awaitingTurnYield: false,
      presentedAt: now,
    };
    const updatedProject = {
      ...projState.project,
      pendingRetroApproval: updatedPending,
      updatedAt: now,
    };
    atomicWriteJson(projState.path, updatedProject);
    refreshDecisionSealProjectHashOnly(canonicalRoot, updatedProject, slug);
    writeRetroGovernanceSeal(canonicalRoot, updatedProject, slug);
    return {
      flipped: true,
      retroId: updatedPending.retroId,
      presentedAt: now,
    };
  });
}

function parseRetroChoice(rawChoice, rawOnlyIds) {
  const trimmed = String(rawChoice ?? 'A').trim();
  const inlineB = /^B\s*[:：]\s*(.+)$/i.exec(trimmed);
  let choiceKey = trimmed.toUpperCase();
  let parsedOnly = [];

  const singleOptMatch = !inlineB ? /^(?:方案\s*|OPTION\s*)?([ABC])$/i.exec(trimmed) : null;
  if (inlineB) {
    choiceKey = 'B';
    parsedOnly = inlineB[1]
      .split(/[,，\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
  } else if (singleOptMatch) {
    choiceKey = singleOptMatch[1].toUpperCase();
  } else if (choiceKey === 'APPROVE_ALL' || choiceKey === 'ALL') {
    choiceKey = 'A';
  } else if (choiceKey === 'SELECTIVE') {
    choiceKey = 'B';
  } else if (choiceKey === 'SKIP') {
    choiceKey = 'C';
  } else {
    throw makeError('INVALID_RETRO_CHOICE', `Invalid retro choice "${rawChoice}" (expected A, B, or C).`);
  }

  if (Array.isArray(rawOnlyIds)) {
    for (const x of rawOnlyIds) {
      const s = String(x ?? '').trim().toUpperCase();
      if (s && !parsedOnly.includes(s)) parsedOnly.push(s);
    }
  } else if (typeof rawOnlyIds === 'string' && rawOnlyIds.trim()) {
    for (const x of rawOnlyIds.split(/[,，\s]+/)) {
      const s = x.trim().toUpperCase();
      if (s && !parsedOnly.includes(s)) parsedOnly.push(s);
    }
  }

  if (choiceKey === 'B' && parsedOnly.length === 0) {
    throw makeError('MISSING_SELECTIVE_IDS', 'Choice "B" (selective apply) requires --only <OP-1,OP-2|ID...>.');
  }
  return { choiceKey, onlySet: new Set(parsedOnly) };
}

function executeValidatedOpsOnWisdomHub({ hubDir, slug, opsToApply, todayDate, nowTs }) {
  ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
  const idx = readWisdomIndexFast(hubDir, { clone: true });

  const snapInfo = capturePreMutationWisdomSnapshot(hubDir, idx.generation);
  const depPath = path.join(hubDir, 'deprecated.jsonl');
  const utilPath = path.join(hubDir, 'utility-ledger.jsonl');

  const appliedSummary = [];
  const pendingSupersedeBackfill = new Map();

  // Execute DELETEs before ADDs so paired axis replacements never collide transiently
  const ordered = [
    ...opsToApply.filter((o) => o.op === 'DELETE'),
    ...opsToApply.filter((o) => o.op !== 'DELETE'),
  ];

  for (const op of ordered) {
    if (op.layer === 'methodology') {
      if (op.op === 'DELETE') {
        const pos = idx.methodology.findIndex((m) => m.id === op.id);
        if (pos < 0) continue;
        const removed = idx.methodology.splice(pos, 1)[0];
        appendJsonlSafe(depPath, {
          id: removed.id,
          layer: 'methodology',
          axis: removed.axis,
          title: removed.title,
          retiredAt: nowTs,
          supersededBy: op.supersededBy || null,
          reason: sanitizeWisdomText(op.reason || '淘汰归档'),
        });
        appliedSummary.push({ opId: op.opId, op: 'DELETE', layer: 'methodology', id: removed.id });
      } else if (op.op === 'RENEW') {
        const target = idx.methodology.find((m) => m.id === op.id);
        if (!target) continue;
        const prevDate = target.updatedAt;
        target.updatedAt = todayDate;
        appendJsonlSafe(utilPath, {
          timestamp: nowTs,
          action: 'RENEW',
          id: target.id,
          layer: 'methodology',
          topicId: null,
          previousUpdatedAt: prevDate,
          updatedAt: todayDate,
          netScore: computeUtilityNetScore(target.utility),
          note: sanitizeWisdomText(op.reason || '复盘体检续期'),
        });
        appliedSummary.push({ opId: op.opId, op: 'RENEW', layer: 'methodology', id: target.id });
      } else if (op.op === 'UPDATE') {
        const target = idx.methodology.find((m) => m.id === op.id);
        if (!target) continue;
        const patch = {
          title: cleanSingleLine(op.title || target.title, 110),
          coreAction: cleanSingleLine(op.coreAction || target.coreAction, 260),
          sharpQuestion: cleanSingleLine(op.sharpQuestion || target.sharpQuestion, 220),
          quickProbe: cleanSingleLine(op.quickProbe || target.quickProbe, 220),
          antiDogma: cleanSingleLine(op.antiDogma || target.antiDogma, 220),
        };
        assertLayer1TaskAgnostic(patch);
        Object.assign(target, patch, {
          triggers: Array.isArray(op.triggers) && op.triggers.length > 0 ? op.triggers : target.triggers,
          updatedAt: todayDate,
        });
        target.utility = isPlainObject(target.utility)
          ? target.utility
          : { seed: false, upvotes: 0, downvotes: 0, verifiedTopicsCount: 0 };
        target.utility.verifiedTopicsCount = Number(target.utility.verifiedTopicsCount || 0) + 1;
        target.netScore = computeUtilityNetScore(target.utility);
        appliedSummary.push({ opId: op.opId, op: 'UPDATE', layer: 'methodology', id: target.id });
      } else if (op.op === 'ADD' || op.op === 'SUPERSEDE') {
        const axis = normalizeMethodologyAxis(op.axis);
        const newId = `M-${String(idx.nextMethodSeq++).padStart(2, '0')}`;
        if (op.op === 'SUPERSEDE' && op.supersedes) {
          const oldPos = idx.methodology.findIndex((m) => m.id === String(op.supersedes).toUpperCase());
          if (oldPos >= 0) {
            const retired = idx.methodology.splice(oldPos, 1)[0];
            appendJsonlSafe(depPath, {
              id: retired.id,
              layer: 'methodology',
              axis: retired.axis,
              title: retired.title,
              retiredAt: nowTs,
              supersededBy: newId,
              reason: sanitizeWisdomText(op.reason || `被新方法论 ${newId} 替代`),
            });
          }
        }
        const axisRules = idx.methodology.filter((m) => m.axis === axis);
        const incomingUtility = {
          seed: false,
          upvotes: Number(op.utility?.upvotes || 0),
          downvotes: Number(op.utility?.downvotes || 0),
          verifiedTopicsCount: Number(op.utility?.verifiedTopicsCount || 1),
        };
        const incomingScore =
          op.netScore !== undefined && Number.isFinite(Number(op.netScore))
            ? Number(op.netScore)
            : isPlainObject(op.utility)
              ? computeUtilityNetScore(incomingUtility)
              : 0;
        if (axisRules.length >= MAX_RULES_PER_AXIS || idx.methodology.length >= MAX_TOTAL_METHODOLOGY_RULES) {
          const pool = axisRules.length >= MAX_RULES_PER_AXIS ? axisRules : idx.methodology;
          const lowest = [...pool].sort(
            (a, b) => computeUtilityNetScore(a.utility) - computeUtilityNetScore(b.utility)
          )[0];
          if (!lowest || !(computeUtilityNetScore(lowest.utility) < incomingScore)) {
            throw makeError('AXIS_CAPACITY_EXCEEDED', `Layer-1 axis "${axis}" capacity exceeded during apply.`);
          }
          const evPos = idx.methodology.findIndex((m) => m.id === lowest.id);
          const evicted = idx.methodology.splice(evPos, 1)[0];
          appendJsonlSafe(depPath, {
            id: evicted.id,
            layer: 'methodology',
            axis: evicted.axis,
            title: evicted.title,
            retiredAt: nowTs,
            supersededBy: newId,
            reason: 'AUTO_EVICTED_LOWEST_NET_SCORE',
          });
        }
        const ruleObj = {
          id: newId,
          axis,
          title: cleanSingleLine(op.title, 110),
          createdAt: todayDate,
          updatedAt: todayDate,
          triggers: Array.isArray(op.triggers) && op.triggers.length > 0 ? op.triggers : ['P1', 'P2'],
          coreAction: cleanSingleLine(op.coreAction, 260),
          sharpQuestion: cleanSingleLine(op.sharpQuestion, 220),
          quickProbe: cleanSingleLine(op.quickProbe, 220),
          antiDogma: cleanSingleLine(op.antiDogma, 220),
          utility: incomingUtility,
          netScore: computeUtilityNetScore(incomingUtility),
        };
        assertLayer1TaskAgnostic(ruleObj);
        idx.methodology.push(ruleObj);
        appliedSummary.push({ opId: op.opId, op: op.op, layer: 'methodology', id: newId });
      }
    } else {
      // Layer 2 (`02-knowledge-base/`)
      if (op.op === 'DELETE') {
        const pos = idx.cards.findIndex((c) => c.id === op.id);
        if (pos < 0) continue;
        const removed = idx.cards.splice(pos, 1)[0];
        const depRec = {
          id: removed.id,
          layer: 'knowledge-base',
          domain: removed.domain,
          topicFamily: removed.topicFamily,
          category: removed.category,
          title: removed.title,
          retiredAt: nowTs,
          supersededBy: op.supersededBy || null,
          reason: sanitizeWisdomText(op.reason || '已被后续实测反例证伪淘汰'),
        };
        pendingSupersedeBackfill.set(removed.id, depRec);
        appendJsonlSafe(depPath, depRec);
        appliedSummary.push({ opId: op.opId, op: 'DELETE', layer: 'knowledge-base', id: removed.id });
      } else if (op.op === 'RENEW') {
        const target = idx.cards.find((c) => c.id === op.id);
        if (!target) continue;
        const prevDate = target.updatedAt;
        target.updatedAt = todayDate;
        target.verifiedCount = Number(target.verifiedCount || 1) + 1;
        appendJsonlSafe(utilPath, {
          timestamp: nowTs,
          action: 'RENEW',
          id: target.id,
          layer: 'knowledge-base',
          topicId: target.topicFamily,
          previousUpdatedAt: prevDate,
          updatedAt: todayDate,
          verifiedCount: target.verifiedCount,
          note: sanitizeWisdomText(op.reason || '复盘体检续期'),
        });
        appliedSummary.push({ opId: op.opId, op: 'RENEW', layer: 'knowledge-base', id: target.id });
      } else if (op.op === 'UPDATE') {
        const target = idx.cards.find((c) => c.id === op.id);
        if (!target) continue;
        if (op.title) target.title = cleanSingleLine(op.title, 110);
        if (op.summary) target.summary = cleanSingleLine(op.summary, 280);
        if (op.relationalSignature) target.relationalSignature = cleanSingleLine(op.relationalSignature, 180);
        if (op.validWhen) target.validWhen = cleanSingleLine(op.validWhen, 180);
        if (op.invalidWhen) target.invalidWhen = cleanSingleLine(op.invalidWhen, 180);
        if (target.category === 'pitfalls-and-dead-ends' && op.failureCategory) {
          target.failureCategory = normalizePitfallCategory(op.failureCategory, target.category);
        }
        if (isPlainObject(op.links)) {
          for (const rId of normalizeCardLinkIds(op.links.relatedCards, target.id)) {
            if (!target.links.relatedCards.includes(rId)) target.links.relatedCards.push(rId);
          }
          for (const iId of normalizeCardLinkIds(op.links.isomorphicCards, target.id)) {
            if (!target.links.isomorphicCards.includes(iId)) target.links.isomorphicCards.push(iId);
          }
        }
        target.verifiedCount = Number(target.verifiedCount || 1) + 1;
        target.updatedAt = todayDate;
        appliedSummary.push({ opId: op.opId, op: 'UPDATE', layer: 'knowledge-base', id: target.id });
      } else if (op.op === 'ADD' || op.op === 'SUPERSEDE') {
        const newId = `KB-${String(idx.nextCardSeq++).padStart(4, '0')}`;
        if (op.supersedes) {
          const oldId = String(op.supersedes).toUpperCase();
          const oldPos = idx.cards.findIndex((c) => c.id === oldId);
          if (oldPos >= 0) {
            const retired = idx.cards.splice(oldPos, 1)[0];
            appendJsonlSafe(depPath, {
              id: retired.id,
              layer: 'knowledge-base',
              domain: retired.domain,
              topicFamily: retired.topicFamily,
              category: retired.category,
              title: retired.title,
              retiredAt: nowTs,
              supersededBy: newId,
              reason: sanitizeWisdomText(op.reason || `被新实测卡片 ${newId} 证伪替换`),
            });
          } else if (pendingSupersedeBackfill.has(oldId)) {
            // Update the paired DELETE record's `supersededBy` in deprecated.jsonl
            const allDep = readJsonlSafe(depPath);
            for (let i = allDep.length - 1; i >= 0; i--) {
              if (allDep[i].id === oldId && !allDep[i].supersededBy) {
                allDep[i].supersededBy = newId;
                break;
              }
            }
            atomicWriteTextSafe(depPath, allDep.map((d) => JSON.stringify(d)).join('\n'));
          }
        }

        const category = normalizeKbCategory(op.category || 'verified-insights');
        const domain = normalizeWisdomDomain(op.domain || 'ai-ml', {
          allowRoleTactics: category === 'role-tactics',
        });
        const matchedTopicFamily = resolveOrMatchTopicFamily(
          op.topicFamily,
          domain,
          category,
          idx,
          true
        );
        const failureCategory = normalizePitfallCategory(op.failureCategory, category);
        const cardObj = {
          id: newId,
          domain,
          topicFamily: matchedTopicFamily,
          category,
          ...(failureCategory ? { failureCategory } : {}),
          title: cleanSingleLine(op.title, 110),
          createdAt: todayDate,
          updatedAt: todayDate,
          verifiedCount: Math.max(1, Math.floor(Number(op.verifiedCount) || 1)),
          summary: cleanSingleLine(op.summary, 280),
          relationalSignature: cleanSingleLine(op.relationalSignature, 180),
          validWhen: cleanSingleLine(op.validWhen, 180),
          invalidWhen: cleanSingleLine(op.invalidWhen, 180),
          links: {
            relatedCards: normalizeCardLinkIds(op.links?.relatedCards, newId),
            isomorphicCards: normalizeCardLinkIds(op.links?.isomorphicCards, newId),
          },
        };
        idx.cards.push(cardObj);
        appliedSummary.push({
          opId: op.opId,
          op: op.op,
          layer: 'knowledge-base',
          id: newId,
          domain,
          topicFamily: matchedTopicFamily,
        });
      }
    }
  }

  const nextGenSeq = parseGenerationSeq(idx.generation) + 1;
  idx.generation = formatGenerationId(nextGenSeq);
  saveWisdomIndexAndPyramid(hubDir, idx, todayDate);

  return {
    snapshotGen: snapInfo.snapshotGen,
    snapshotDir: snapInfo.snapshotDir,
    newGeneration: idx.generation,
    appliedOps: appliedSummary,
    methodologyCount: idx.methodology.length,
    cardCount: idx.cards.length,
  };
}

export function applyRetro({
  cwd = process.cwd(),
  choice = 'A',
  onlyIds = '',
  note = '',
  auto = false,
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  nowDate,
} = {}) {
  const boolAuto = Boolean(auto === true || String(auto).toLowerCase() === 'true');
  const curatorAutoAllowed = boolAuto && isAuthorizedAutoCuratorWorker(cwd, slug);
  if (!curatorAutoAllowed) {
    assertCoordinatorGovernanceAuthority(cwd, slug);
  }

  const canonicalRoot = resolveCanonicalProjectRoot(cwd, slug);
  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);
  const nowTs = normalizeIsoTimestamp(nowDate);

  const out = withDecisionLock(canonicalRoot, slug, () => {
    const projState = readProjectConfig(canonicalRoot, slug);
    if (projState.exists && projState.corrupt) {
      throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
    }
    if (!projState.exists || !projState.project) {
      throw makeError('PROJECT_MANIFEST', `project.json not found at "${projState.path}". Run "project-init" first.`);
    }

    const project = { ...projState.project };
    assertProjectMatchesRetroSeal(canonicalRoot, project, slug);
    assertProjectMatchesDecisionSeal(canonicalRoot, project, slug);
    const retroMode = resolveEffectiveRetroMode(project);
    const pending = isPlainObject(project.pendingRetroApproval) ? project.pendingRetroApproval : null;

    if (retroMode !== 'auto' || pending !== null) {
      if (curatorAutoAllowed) {
        // If @res-curator attempted `retro apply --auto` while manual approval is active/required, enforce Coordinator authority first
        assertCoordinatorGovernanceAuthority(cwd, slug);
      }
    }

    if (retroMode === 'off' && pending === null) {
      throw makeError(
        'RETRO_MODE_DISABLED',
        'Experience retro curation is currently set to "off" in project.json. Run "research-ledger-cli.mjs retro policy --mode <manual|auto>" to enable.'
      );
    }

    if (boolAuto && (retroMode === 'manual' || pending !== null)) {
      throw makeError(
        'MANUAL_RETRO_APPROVAL_REQUIRED',
        'Cannot run "retro apply --auto" when project.retroMode is "manual" or a manual retro approval is pending. Present work/plan/RETRO_REPORT.md to the user, end your turn, and apply with --choice <A|B|C>.'
      );
    }

    if (retroMode === 'manual' || pending !== null) {
      if (!pending) {
        throw makeError('NO_PENDING_RETRO_APPROVAL', 'No pending retro proposal is active in project.json.');
      }
      if (pending.awaitingTurnYield === true) {
        throw makeError(
          'SELF_APPROVAL_SAME_TURN_BLOCKED',
          `Same-turn self-approval of "${pending.retroId}" is hardware-blocked! Present "${RETRO_REPORT_REL_PATH}" (options A / B / C) to the user and end your turn so the Stop hook certifies prompt handoff before running "retro apply".`
        );
      }
    }

    const proposalPath = path.join(canonicalRoot, `.${slug}`, 'memory', 'retro-proposal.json');
    const propSt = safeLstat(proposalPath);
    if (!propSt || propSt.isSymbolicLink() || !propSt.isFile()) {
      throw makeError('MISSING_RETRO_PROPOSAL', `No retro-proposal.json found at "${proposalPath}". Run "retro propose" first.`);
    }
    const liveProposalSha = computeFileSha256OrNull(proposalPath);
    const proposalDoc = sanitizePlainManifest(JSON.parse(fs.readFileSync(proposalPath, 'utf8')));
    if (pending) {
      if (!proposalDoc.retroId || String(proposalDoc.retroId) !== String(pending.retroId)) {
        throw makeError(
          'RETRO_PROPOSAL_TAMPERED',
          `retro-proposal.json retroId "${proposalDoc.retroId || ''}" does not match pending approval "${pending.retroId}".`
        );
      }
      if (pending.proposalSha256 && liveProposalSha !== pending.proposalSha256) {
        throw makeError(
          'RETRO_PROPOSAL_TAMPERED',
          `retro-proposal.json SHA-256 integrity mismatch for pending approval "${pending.retroId}" (unreviewed proposal replacement blocked).`
        );
      }
    }
    const retroId = pending?.retroId || proposalDoc.retroId || allocateNextRetroId(readRetroHistory(canonicalRoot, slug), project);
    const { choiceKey, onlySet } = parseRetroChoice(boolAuto ? 'A' : choice, onlyIds);
    const cleanNote = cleanSingleLine(note || '', 220);

    const historyPath = path.join(canonicalRoot, `.${slug}`, 'memory', 'retro-history.jsonl');

    if (choiceKey === 'C') {
      const skippedRec = appendJsonlSafe(historyPath, {
        schemaVersion: '2.2',
        retroId,
        status: 'SKIPPED',
        choice: 'C',
        retroMode,
        appliedCount: 0,
        note: cleanNote,
        timestamp: nowTs,
      });
      const updatedProject = {
        ...project,
        retroMode,
        pendingRetroApproval: null,
        updatedAt: nowTs,
      };
      atomicWriteJson(projState.path, updatedProject);
      refreshDecisionSealProjectHashOnly(canonicalRoot, updatedProject, slug);
      writeRetroGovernanceSeal(canonicalRoot, updatedProject, slug);
      return {
        ok: true,
        retroId,
        status: 'SKIPPED',
        choice: 'C',
        appliedCount: 0,
        appliedOps: [],
        pendingRetroApproval: null,
        record: skippedRec,
      };
    }

    const rawOps = Array.isArray(proposalDoc.ops) ? proposalDoc.ops : [];
    const selectedOps =
      choiceKey === 'B'
        ? rawOps.filter(
            (o) =>
              onlySet.has(String(o.opId || '').toUpperCase()) ||
              (o.previewId && onlySet.has(String(o.previewId).toUpperCase())) ||
              (o.id && onlySet.has(String(o.id).toUpperCase()))
          )
        : rawOps;

    if (choiceKey === 'B' && selectedOps.length === 0) {
      throw makeError(
        'SELECTIVE_IDS_NOT_FOUND',
        `None of the requested --only IDs [${[...onlySet].join(', ')}] matched proposal "${retroId}".`
      );
    }

    // Re-validate selected ops against live Wisdom Hub right inside `withWisdomLock` before mutating!
    const mutationRes = withWisdomLock(hubDir, () => {
      const revalidated = validateRetroProposal({
        proposal: { ops: selectedOps },
        wisdomDir: hubDir,
        slug,
        nowDate: todayDate,
      });
      return executeValidatedOpsOnWisdomHub({
        hubDir,
        slug,
        opsToApply: revalidated.ops,
        todayDate,
        nowTs,
      });
    });

    const statusLabel = boolAuto ? 'AUTO_APPLIED' : choiceKey === 'B' ? 'SELECTIVE_APPLIED' : 'APPROVED';
    const histRec = appendJsonlSafe(historyPath, {
      schemaVersion: '2.2',
      retroId,
      status: statusLabel,
      choice: choiceKey,
      retroMode,
      snapshotGen: mutationRes.snapshotGen,
      newGeneration: mutationRes.newGeneration,
      appliedCount: mutationRes.appliedOps.length,
      appliedOps: mutationRes.appliedOps,
      note: cleanNote,
      timestamp: nowTs,
    });

    const updatedProject = {
      ...project,
      retroMode,
      pendingRetroApproval: null,
      updatedAt: nowTs,
    };
    atomicWriteJson(projState.path, updatedProject);
    refreshDecisionSealProjectHashOnly(canonicalRoot, updatedProject, slug);
    writeRetroGovernanceSeal(canonicalRoot, updatedProject, slug);

    return {
      ok: true,
      retroId,
      status: statusLabel,
      choice: choiceKey,
      wisdomDir: hubDir,
      snapshotGen: mutationRes.snapshotGen,
      generation: mutationRes.newGeneration,
      appliedCount: mutationRes.appliedOps.length,
      appliedOps: mutationRes.appliedOps,
      methodologyCount: mutationRes.methodologyCount,
      cardCount: mutationRes.cardCount,
      pendingRetroApproval: null,
      record: histRec,
    };
  });

  nudgeSwarmBoardOnGovernanceUnlock(canonicalRoot, slug);
  return out;
}

export function setRetroPolicy({
  cwd = process.cwd(),
  mode,
  note = '',
  slug = pluginSlug(),
} = {}) {
  assertCoordinatorGovernanceAuthority(cwd, slug);
  const canonicalRoot = resolveCanonicalProjectRoot(cwd, slug);
  const normMode = normalizeRetroMode(mode);
  if (!mode || !String(mode).trim()) {
    throw makeError('INVALID_RETRO_MODE', '--mode <manual|auto|off> is required for "retro policy".');
  }

  const out = withDecisionLock(canonicalRoot, slug, () => {
    const projState = readProjectConfig(canonicalRoot, slug);
    if (projState.exists && projState.corrupt) {
      throw makeError('CORRUPT_PROJECT_MANIFEST', projState.reason);
    }
    if (!projState.exists || !projState.project) {
      throw makeError('PROJECT_MANIFEST', `project.json not found at "${projState.path}". Run "project-init" first.`);
    }

    const project = projState.project;
    assertProjectMatchesRetroSeal(canonicalRoot, project, slug);
    assertProjectMatchesDecisionSeal(canonicalRoot, project, slug);
    if (isPlainObject(project.pendingRetroApproval)) {
      if (project.pendingRetroApproval.awaitingTurnYield === true) {
        throw makeError(
          'SELF_APPROVAL_SAME_TURN_BLOCKED',
          `Cannot switch retro policy in the same turn while "${project.pendingRetroApproval.retroId}" has not been yielded to the user yet.`
        );
      }
      throw makeError(
        'RETRO_APPROVAL_REQUIRED',
        `Cannot switch retro policy while "${project.pendingRetroApproval.retroId}" is awaiting user confirmation. Settle the active proposal via "research-ledger-cli.mjs retro apply --cwd <dir> --choice <A|B|C>" first.`
      );
    }

    const previousMode = resolveEffectiveRetroMode(project);
    const nowTs = new Date().toISOString();
    const cleanNote = cleanSingleLine(note || '', 220);
    const historyPath = path.join(canonicalRoot, `.${slug}`, 'memory', 'retro-history.jsonl');
    const retroId = allocateNextRetroId(readRetroHistory(canonicalRoot, slug), project);

    const rec = appendJsonlSafe(historyPath, {
      schemaVersion: '2.2',
      retroId,
      status: 'POLICY_SWITCH',
      previousMode,
      retroMode: normMode,
      note: cleanNote,
      timestamp: nowTs,
    });

    const updatedProject = {
      ...project,
      retroMode: normMode,
      updatedAt: nowTs,
    };
    atomicWriteJson(projState.path, updatedProject);
    refreshDecisionSealProjectHashOnly(canonicalRoot, updatedProject, slug);
    writeRetroGovernanceSeal(canonicalRoot, updatedProject, slug);

    return {
      ok: true,
      status: 'POLICY_SWITCH',
      retroId,
      previousMode,
      retroMode: normMode,
      pendingRetroApproval: updatedProject.pendingRetroApproval || null,
      record: rec,
    };
  });

  touchBoardWakeupSeq(canonicalRoot, slug);
  return out;
}

// ============================================================================
// Status, Tree, Export, Import (Anti-Zombie Resurrection) & Plugin Promote
// ============================================================================

export function getRetroStatus({ cwd = process.cwd(), wisdomDir, homeDir, slug = pluginSlug(), nowDate } = {}) {
  const health = inspectWisdomHealth({ wisdomDir, homeDir, slug, nowDate });
  let projectInfo = null;
  try {
    const canonicalRoot = resolveCanonicalProjectRoot(cwd, slug);
    const projState = readProjectConfig(canonicalRoot, slug);
    if (projState.exists && !projState.corrupt && projState.project) {
      const p = projState.project;
      const history = readRetroHistory(canonicalRoot, slug);
      projectInfo = {
        cwd: canonicalRoot,
        retroMode: resolveEffectiveRetroMode(p),
        retroApprovalRequired: isRetroApprovalPending(p),
        pendingRetroApproval: p.pendingRetroApproval || null,
        historyCount: history.length,
        recentHistory: history.slice(-5),
      };
    }
  } catch {
    projectInfo = null;
  }

  return {
    ok: true,
    wisdom: health,
    project: projectInfo,
  };
}

export function renderWisdomTree({ wisdomDir, homeDir, slug = pluginSlug(), domain = '', nowDate } = {}) {
  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);
  ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
  const idx = readWisdomIndexFast(hubDir);
  const filterDom = domain && String(domain).trim() ? normalizeWisdomDomain(domain, { allowRoleTactics: true }) : '';

  const tree = {
    wisdomDir: hubDir,
    generation: idx.generation,
    updatedAt: idx.updatedAt,
    methodology: METHODOLOGY_AXES.map((ax) => {
      const rules = idx.methodology.filter((r) => r.axis === ax.axisId);
      return {
        axis: ax.axisId,
        title: ax.title,
        count: rules.length,
        capacity: MAX_RULES_PER_AXIS,
        rules: rules.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updatedAt, netScore: computeUtilityNetScore(r.utility) })),
      };
    }),
    domains: [...VALID_CS_DOMAINS]
      .filter((d) => !filterDom || filterDom === d)
      .map((dom) => {
        const domCards = idx.cards.filter((c) => c.domain === dom && c.category !== 'role-tactics');
        const families = [...new Set(domCards.map((c) => c.topicFamily))].sort();
        return {
          domain: dom,
          label: CS_DOMAIN_LABELS[dom],
          cardCount: domCards.length,
          topicFamilies: families.map((fam) => ({
            topicFamily: fam,
            count: domCards.filter((c) => c.topicFamily === fam).length,
          })),
        };
      }),
    roleTacticsCount: idx.cards.filter((c) => c.category === 'role-tactics').length,
  };

  const lines = [
    `Wisdom Hub (${idx.generation}, updated ${idx.updatedAt}) — ${hubDir}`,
    `├── 01-methodology/ (${idx.methodology.length}/${MAX_TOTAL_METHODOLOGY_RULES})`,
    ...tree.methodology.map((a) => `│   ├── ${a.axis}.md (${a.count}/${a.capacity})`),
    `└── 02-knowledge-base/ (${idx.cards.length} cards)`,
    ...tree.domains.map(
      (d) =>
        `    ├── ${d.domain}/ (${d.cardCount} cards${
          d.topicFamilies.length > 0 ? `: ${d.topicFamilies.map((f) => `${f.topicFamily}[${f.count}]`).join(', ')}` : ''
        })`
    ),
    `    └── role-tactics/ (${tree.roleTacticsCount} cards)`,
  ];

  return {
    ok: true,
    ...tree,
    formatted: lines.join('\n'),
  };
}

export function exportWisdomBundle({
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  outPath = '',
  domain = '',
  nowDate,
} = {}) {
  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);
  ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
  const idx = readWisdomIndexFast(hubDir);
  const filterDom = domain && String(domain).trim() ? normalizeWisdomDomain(domain, { allowRoleTactics: true }) : '';
  const deprecated = readJsonlSafe(path.join(hubDir, 'deprecated.jsonl'));

  const exportedCards = (filterDom ? idx.cards.filter((c) => c.domain === filterDom) : idx.cards).map((c) => ({
    ...c,
    title: sanitizeWisdomText(c.title),
    summary: sanitizeWisdomText(c.summary),
    relationalSignature: sanitizeWisdomText(c.relationalSignature),
    validWhen: sanitizeWisdomText(c.validWhen),
    invalidWhen: sanitizeWisdomText(c.invalidWhen),
  }));

  const exportedMethodology = idx.methodology.map((m) => ({
    ...m,
    title: sanitizeWisdomText(m.title),
    coreAction: sanitizeWisdomText(m.coreAction),
    sharpQuestion: sanitizeWisdomText(m.sharpQuestion),
    quickProbe: sanitizeWisdomText(m.quickProbe),
    antiDogma: sanitizeWisdomText(m.antiDogma),
  }));

  const activeKeys = new Set();
  for (const m of idx.methodology) {
    activeKeys.add(`methodology::${String(m.id || '').toUpperCase()}::${cleanSingleLine(m.title || '', 110)}`);
  }
  for (const c of idx.cards) {
    activeKeys.add(`knowledge-base::${String(c.id || '').toUpperCase()}::${cleanSingleLine(c.title || '', 110)}`);
  }
  const filteredDeprecated = deprecated.filter((d) => {
    if (!isPlainObject(d)) return false;
    const dId = String(d.id || '').trim().toUpperCase();
    const dLayer = d.layer || (dId.startsWith('M-') ? 'methodology' : 'knowledge-base');
    const dTitle = cleanSingleLine(d.title || '', 110);
    return !activeKeys.has(`${dLayer}::${dId}::${dTitle}`);
  });

  const bundle = {
    bundleSchemaVersion: 1,
    exportedAt: normalizeIsoTimestamp(nowDate),
    sourceGeneration: idx.generation,
    domainFilter: filterDom || null,
    methodology: exportedMethodology,
    cards: exportedCards,
    deprecated: filteredDeprecated.map((d) => ({
      ...d,
      title: sanitizeWisdomText(d.title || ''),
      reason: sanitizeWisdomText(d.reason || ''),
    })),
    topicAliases: sanitizePlainManifest(idx.topicAliases || {}),
  };

  let resolvedOut = null;
  if (outPath && String(outPath).trim()) {
    assertNoPathTraversalOrAds(outPath, 'outPath');
    resolvedOut = path.resolve(String(outPath).trim());
    assertNoSymlinkChain(resolvedOut);
    atomicWriteJson(resolvedOut, bundle);
  }

  return {
    ok: true,
    outPath: resolvedOut,
    methodologyCount: exportedMethodology.length,
    cardCount: exportedCards.length,
    deprecatedCount: bundle.deprecated.length,
    bundle,
  };
}

function clampImportedDatePair(rawCreatedAt, rawUpdatedAt, todayDate) {
  let updatedAt = rawUpdatedAt ? normalizeIsoDate(rawUpdatedAt) : todayDate;
  if (updatedAt > todayDate) updatedAt = todayDate;
  let createdAt = rawCreatedAt ? normalizeIsoDate(rawCreatedAt) : updatedAt;
  if (createdAt > todayDate) createdAt = todayDate;
  if (createdAt > updatedAt) createdAt = updatedAt;
  return { createdAt, updatedAt };
}

function clampImportedRetiredTimestamp(rawRetiredAt, todayDate) {
  const fallbackTs = normalizeIsoTimestamp(todayDate);
  if (!rawRetiredAt || !String(rawRetiredAt).trim()) return fallbackTs;
  try {
    const ts = normalizeIsoTimestamp(rawRetiredAt);
    return ts.slice(0, 10) > todayDate ? fallbackTs : ts;
  } catch {
    return fallbackTs;
  }
}

export function importWisdomBundle({
  cwd = process.cwd(),
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  inPath = '',
  bundle = null,
  nowDate,
} = {}) {
  assertCoordinatorGovernanceAuthority(cwd, slug);
  let incoming = bundle;
  if (!incoming) {
    if (!inPath || !String(inPath).trim()) {
      throw makeError('MISSING_IMPORT_PATH', 'retro import requires --in <bundle.json>.');
    }
    assertNoPathTraversalOrAds(inPath, 'inPath');
    const absIn = path.resolve(String(inPath).trim());
    assertNoSymlinkChain(absIn);
    const st = safeLstat(absIn);
    if (!st || st.isSymbolicLink() || !st.isFile()) {
      throw makeError('IMPORT_FILE_NOT_FOUND', `Import bundle "${absIn}" does not exist or is a symbolic link.`);
    }
    incoming = JSON.parse(fs.readFileSync(absIn, 'utf8'));
  }

  assertNoForbiddenObjectKeys(incoming, 'bundle');
  if (!isPlainObject(incoming) || incoming.bundleSchemaVersion !== 1) {
    throw makeError('INVALID_WISDOM_BUNDLE', 'Invalid wisdom bundle (expected bundleSchemaVersion === 1).');
  }

  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const todayDate = normalizeIsoDate(nowDate);

  return withWisdomLock(hubDir, () => {
    ensureWisdomInitialized({ wisdomDir: hubDir, slug, nowDate: todayDate });
    const idx = readWisdomIndexFast(hubDir, { clone: true });
    const snapInfo = capturePreMutationWisdomSnapshot(hubDir, idx.generation);

    const depPath = path.join(hubDir, 'deprecated.jsonl');
    const localDeprecated = readJsonlSafe(depPath);
    const incomingDeprecated = Array.isArray(incoming.deprecated) ? incoming.deprecated : [];

    // Merge incoming deprecated records first so retired entries NEVER resurrect as zombies!
    for (const d of incomingDeprecated) {
      if (!isPlainObject(d) || !d.id) continue;
      const cleanId = String(d.id).trim().toUpperCase();
      const cleanTitle = cleanSingleLine(d.title || '', 110);
      const alreadyLogged = localDeprecated.some(
        (ld) => String(ld.id).toUpperCase() === cleanId && cleanSingleLine(ld.title || '', 110) === cleanTitle
      );
      if (!alreadyLogged) {
        const addedDep = appendJsonlSafe(depPath, {
          id: cleanId,
          layer: d.layer || (cleanId.startsWith('M-') ? 'methodology' : 'knowledge-base'),
          domain: d.domain || null,
          topicFamily: d.topicFamily || null,
          title: cleanTitle,
          retiredAt: clampImportedRetiredTimestamp(d.retiredAt, todayDate),
          supersededBy: d.supersededBy || null,
          reason: cleanSingleLine(d.reason || 'Imported deprecated tombstone', 200),
        });
        localDeprecated.push(addedDep);
      }
    }

    const isDeprecatedZombie = (layer, candidateTitle, candidateId, domain = '', topicFamily = '') => {
      const upperId = String(candidateId || '').trim().toUpperCase();
      for (const dep of localDeprecated) {
        if ((dep.layer || '') && dep.layer !== layer) continue;
        if (dep.title && candidateTitle && computeJaccardSimilarity(dep.title, candidateTitle) >= 0.85) {
          if (layer === 'methodology' || (!dep.domain || dep.domain === domain)) {
            return true;
          }
        }
        if (upperId && String(dep.id || '').toUpperCase() === upperId && (!dep.title || !candidateTitle || dep.title === candidateTitle)) {
          if (layer === 'methodology' || (!dep.topicFamily || dep.topicFamily === topicFamily)) {
            return true;
          }
        }
      }
      return false;
    };

    const skippedDeprecated = [];
    let importedMethodology = 0;
    let mergedMethodology = 0;
    let importedCards = 0;
    let mergedCards = 0;

    // 1. Merge Layer-1 methodology rules
    for (const rawM of Array.isArray(incoming.methodology) ? incoming.methodology : []) {
      if (!isPlainObject(rawM)) continue;
      const title = cleanSingleLine(rawM.title, 110);
      const coreAction = cleanSingleLine(rawM.coreAction, 260);
      if (!title || !coreAction) continue;
      if (isDeprecatedZombie('methodology', title, rawM.id)) {
        skippedDeprecated.push({ layer: 'methodology', id: rawM.id || null, title });
        continue;
      }
      const existingM = idx.methodology.find(
        (m) => m.title === title || computeJaccardSimilarity(`${m.title} ${m.coreAction}`, `${title} ${coreAction}`) >= 0.72
      );
      if (existingM) {
        existingM.utility.upvotes = Math.max(Number(existingM.utility?.upvotes || 0), Number(rawM.utility?.upvotes || 0));
        existingM.utility.verifiedTopicsCount = Math.max(
          Number(existingM.utility?.verifiedTopicsCount || 0),
          Number(rawM.utility?.verifiedTopicsCount || 0)
        );
        if (rawM.updatedAt) {
          const clampedMUp = clampImportedDatePair(null, rawM.updatedAt, todayDate).updatedAt;
          if (clampedMUp > existingM.updatedAt) {
            existingM.updatedAt = clampedMUp;
          }
        }
        existingM.netScore = computeUtilityNetScore(existingM.utility);
        mergedMethodology++;
        continue;
      }

      const axis = normalizeMethodologyAxis(rawM.axis);
      const candidateRule = {
        title,
        coreAction,
        sharpQuestion: cleanSingleLine(rawM.sharpQuestion || '当前实测证据真的支撑这一步动作吗？', 220),
        quickProbe: cleanSingleLine(rawM.quickProbe || '用10分钟小规模对照核实净收益。', 220),
        antiDogma: cleanSingleLine(rawM.antiDogma || '前提不成立时切勿硬套。', 220),
      };
      assertLayer1TaskAgnostic(candidateRule);

      const axisRules = idx.methodology.filter((m) => m.axis === axis);
      if (axisRules.length >= MAX_RULES_PER_AXIS || idx.methodology.length >= MAX_TOTAL_METHODOLOGY_RULES) {
        continue;
      }
      const newMId = `M-${String(idx.nextMethodSeq++).padStart(2, '0')}`;
      const utility = {
        seed: Boolean(rawM.utility?.seed),
        upvotes: Number(rawM.utility?.upvotes || 0),
        downvotes: Number(rawM.utility?.downvotes || 0),
        verifiedTopicsCount: Number(rawM.utility?.verifiedTopicsCount || 0),
      };
      const clampedMDates = clampImportedDatePair(rawM.createdAt, rawM.updatedAt, todayDate);
      idx.methodology.push({
        id: newMId,
        axis,
        ...candidateRule,
        triggers: Array.isArray(rawM.triggers) ? rawM.triggers.map((t) => String(t).trim().toUpperCase()) : ['P1', 'P2'],
        createdAt: clampedMDates.createdAt,
        updatedAt: clampedMDates.updatedAt,
        utility,
        netScore: computeUtilityNetScore(utility),
      });
      importedMethodology++;
    }

    // 2. Merge Layer-2 KB cards with ID remapping for Zettelkasten links
    const idRemap = new Map();
    const pendingLinkPatch = [];

    for (const rawC of Array.isArray(incoming.cards) ? incoming.cards : []) {
      if (!isPlainObject(rawC)) continue;
      const category = normalizeKbCategory(rawC.category || 'verified-insights');
      const domain = normalizeWisdomDomain(rawC.domain || 'ai-ml', {
        allowRoleTactics: category === 'role-tactics',
      });
      const title = cleanSingleLine(rawC.title, 110);
      const summary = cleanSingleLine(rawC.summary, 280);
      const validWhen = cleanSingleLine(rawC.validWhen, 180);
      const invalidWhen = cleanSingleLine(rawC.invalidWhen, 180);
      if (!title || !summary || !validWhen || !invalidWhen) continue;
      const failureCategory = normalizePitfallCategory(rawC.failureCategory, category);
      const matchedTopicFamily = resolveOrMatchTopicFamily(rawC.topicFamily, domain, category, idx, true);

      if (isDeprecatedZombie('knowledge-base', title, rawC.id, domain, matchedTopicFamily)) {
        skippedDeprecated.push({ layer: 'knowledge-base', id: rawC.id || null, title });
        continue;
      }

      const relationalSignature = cleanSingleLine(
        rawC.relationalSignature || `${validWhen} -> ${title} -> ${summary.slice(0, 60)}`,
        180
      );

      let duplicateTarget = null;
      for (const existing of idx.cards) {
        if (
          existing.domain === domain &&
          existing.topicFamily === matchedTopicFamily &&
          existing.category === category
        ) {
          const sim = Math.max(
            computeJaccardSimilarity(`${title} ${summary}`, `${existing.title} ${existing.summary}`),
            computeJaccardSimilarity(
              `${title} ${summary} ${relationalSignature}`,
              `${existing.title} ${existing.summary} ${existing.relationalSignature}`
            )
          );
          if (sim >= DUPLICATE_KB_SIMILARITY_THRESHOLD) {
            duplicateTarget = existing;
            break;
          }
        }
      }

      if (duplicateTarget) {
        duplicateTarget.verifiedCount = Number(duplicateTarget.verifiedCount || 1) + Number(rawC.verifiedCount || 1);
        const incUpdated = clampImportedDatePair(null, rawC.updatedAt, todayDate).updatedAt;
        if (incUpdated > duplicateTarget.updatedAt) duplicateTarget.updatedAt = incUpdated;
        if (rawC.id) idRemap.set(String(rawC.id).toUpperCase(), duplicateTarget.id);
        pendingLinkPatch.push({ localCard: duplicateTarget, rawLinks: rawC.links });
        mergedCards++;
        continue;
      }

      const newKbId = `KB-${String(idx.nextCardSeq++).padStart(4, '0')}`;
      if (rawC.id) idRemap.set(String(rawC.id).toUpperCase(), newKbId);
      const clampedCDates = clampImportedDatePair(rawC.createdAt, rawC.updatedAt, todayDate);
      const cardObj = {
        id: newKbId,
        domain,
        topicFamily: matchedTopicFamily,
        category,
        ...(failureCategory ? { failureCategory } : {}),
        title,
        createdAt: clampedCDates.createdAt,
        updatedAt: clampedCDates.updatedAt,
        verifiedCount: Math.max(1, Math.floor(Number(rawC.verifiedCount) || 1)),
        summary,
        relationalSignature,
        validWhen,
        invalidWhen,
        links: {
          relatedCards: [],
          isomorphicCards: [],
        },
      };
      idx.cards.push(cardObj);
      pendingLinkPatch.push({ localCard: cardObj, rawLinks: rawC.links });
      importedCards++;
    }

    // Remap cross-bundle Zettelkasten links
    for (const { localCard, rawLinks } of pendingLinkPatch) {
      if (!isPlainObject(rawLinks)) continue;
      for (const rId of Array.isArray(rawLinks.relatedCards) ? rawLinks.relatedCards : []) {
        const mapped = idRemap.get(String(rId).toUpperCase()) || String(rId).toUpperCase();
        if (mapped !== localCard.id && !localCard.links.relatedCards.includes(mapped)) {
          localCard.links.relatedCards.push(mapped);
        }
      }
      for (const iId of Array.isArray(rawLinks.isomorphicCards) ? rawLinks.isomorphicCards : []) {
        const mapped = idRemap.get(String(iId).toUpperCase()) || String(iId).toUpperCase();
        if (mapped !== localCard.id && !localCard.links.isomorphicCards.includes(mapped)) {
          localCard.links.isomorphicCards.push(mapped);
        }
      }
    }

    idx.generation = formatGenerationId(parseGenerationSeq(idx.generation) + 1);
    saveWisdomIndexAndPyramid(hubDir, idx, todayDate);

    return {
      ok: true,
      wisdomDir: hubDir,
      snapshotGen: snapInfo.snapshotGen,
      generation: idx.generation,
      importedMethodology,
      mergedMethodology,
      importedCards,
      mergedCards,
      skippedDeprecated,
    };
  });
}

export function promoteMethodologyToPlugin({
  cwd = process.cwd(),
  wisdomDir,
  homeDir,
  slug = pluginSlug(),
  id,
  pluginDir,
} = {}) {
  assertCoordinatorGovernanceAuthority(cwd, slug);
  const cleanId = String(id ?? '').trim().toUpperCase();
  if (!cleanId) {
    throw makeError('MISSING_WISDOM_ID', 'retro promote requires --id <M-xx>.');
  }
  if (!cleanId.startsWith('M-')) {
    throw makeError(
      'ONLY_METHODOLOGY_CAN_PROMOTE',
      `Only Layer-1 methodology rules ("M-xx") can be promoted into the plugin seed overlay (got "${cleanId}").`
    );
  }

  const hubDir = resolveWisdomDir({ wisdomDir, homeDir, slug });
  const idx = readWisdomIndexFast(hubDir);
  if (!idx) {
    throw makeError('WISDOM_UNINITIALIZED', `Wisdom Hub is not initialized at "${hubDir}".`);
  }
  const rule = idx.methodology.find((m) => m.id.toUpperCase() === cleanId);
  if (!rule) {
    throw makeError('UNKNOWN_WISDOM_ID', `Layer-1 methodology rule "${cleanId}" was not found in active index.json.`);
  }

  const sanitizedRule = {
    id: rule.id,
    axis: rule.axis,
    title: cleanSingleLine(rule.title, 110),
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
    triggers: [...(rule.triggers || ['P1', 'P2'])],
    coreAction: cleanSingleLine(rule.coreAction, 260),
    sharpQuestion: cleanSingleLine(rule.sharpQuestion, 220),
    quickProbe: cleanSingleLine(rule.quickProbe, 220),
    antiDogma: cleanSingleLine(rule.antiDogma, 220),
    utility: {
      seed: true,
      upvotes: Number(rule.utility?.upvotes || 0),
      downvotes: Number(rule.utility?.downvotes || 0),
      verifiedTopicsCount: Number(rule.utility?.verifiedTopicsCount || 0),
    },
  };
  assertLayer1TaskAgnostic(sanitizedRule);

  const rawPluginRoot = pluginDir && String(pluginDir).trim() ? String(pluginDir).trim() : pluginRoot();
  assertNoPathTraversalOrAds(rawPluginRoot, 'pluginDir');
  const resolvedPluginDir = path.resolve(rawPluginRoot);
  assertNoSymlinkChain(resolvedPluginDir);

  const targetPath = path.join(resolvedPluginDir, 'skills', slug, 'references', 'promoted-methodology.json');
  assertNoSymlinkChain(targetPath);

  let overlay = { schemaVersion: 1, updatedAt: new Date().toISOString(), rules: [] };
  if (fs.existsSync(targetPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      if (isPlainObject(parsed) && Array.isArray(parsed.rules)) {
        overlay = sanitizePlainManifest(parsed);
      }
    } catch {
      /* overwrite malformed */
    }
  }

  const existingPos = overlay.rules.findIndex((r) => r.id === sanitizedRule.id || r.title === sanitizedRule.title);
  if (existingPos >= 0) {
    overlay.rules[existingPos] = sanitizedRule;
  } else {
    overlay.rules.push(sanitizedRule);
  }
  overlay.updatedAt = new Date().toISOString();
  atomicWriteJson(targetPath, overlay);

  return {
    ok: true,
    id: sanitizedRule.id,
    targetPath,
    totalPromoted: overlay.rules.length,
    rule: sanitizedRule,
  };
}
