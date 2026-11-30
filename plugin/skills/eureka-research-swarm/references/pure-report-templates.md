# `<=100` 行过程简报模板与 `paper-kit/` 论文素材包纯两章交付手册（Pure Report & Paper-Kit Templates · v1.3）

本手册定义 Eureka Research Swarm `v1.3.0` 的**过程纯干货报告契约**（`PORTFOLIO.md`、`TOPIC.md`、`round-01..10.md`、`DATA_PROFILE.md`）与**终局「论文素材弹药包 `work/deliverables/paper-kit/`」四大组件、按需演化图及纯干货核心两章初稿模板**。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、双层纯净门禁契约（`doc check` 过程简报 vs. `paper-kit/` 终局交付）

所有 AI 内部思考卡片与机器控制字段严格留存于 `work/plan/**` 与 `.eureka-research-swarm/memory/`；人类阅读文档通过 `doc check` 自动执行分层校验：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--topic <T>] [--deliverables] [--paper-kit] [--json]
```

1. **过程简报层（`PORTFOLIO.md <=80` 行 / `DATA_PROFILE.md <=80` 行 / `TOPIC.md <=100` 行 / `round-01..10.md <=100` 行）**：
   - **硬行数与代码块上限**：严守各自总行数上限，单段代码块 **`<= 8` 行**（仅放 1~2 行核心公式或复跑命令，禁贴终端长日志），零软链接；
   - **零内部机器黑话拦截**：严禁在人读文档中出现 `passedGuardrails`、`configFingerprint`、`mechanismId`、`effectiveRounds`、`DIMINISHING_RETURNS`、`att1..3`、`STAGE: SCOPED`、`Gate N1..N3`、`HARD_COLLISION`、`Tier-1..4`、`Skeleton(I,O,L,B)`，以及 `v1.3` 内部字段 `donorRefs`、`complementaryArchive`、`experienceRevision`、`epistemicFocus`、`protocolRevision`、`predictedMetrics`、`costTier`（内部规则代号 `Q1..T2` 亦应转化为同行自然学术语言）；
   - **锁死相对链接**：`TOPIC.md` 内写 `./methods/rXX/`、`./rounds/round-XX.md`、`../../baselines/<slug>/`；`round-XX.md` 内写 `../methods/rXX/`、`../../../experiments/<T>/rXX/raw/metrics.json`（及 `branches-summary.json`）。
2. **终局交付层与按需演化折线图（`work/deliverables/paper-kit/`）**：
   - **零黑话、零软链、零垃圾文件名**：严禁在 `work/deliverables/` 内使用软链接或 `*_v0 / *_v2 / *_final` 后缀；**解除核心初稿的 100 行上限与 8 行代码块上限**，支持完整算法伪代码与多维实验大表；
   - **一刀砍掉空洞场面话章节**：机械拦截 `method_and_experiments_draft.md` 出现独立的 `Abstract / 摘要`、`Introduction / 引言 / 研究背景`、`Related Work / 相关工作 / 文献综述` 标题！强制核验四大件非空及结论三要素锚点；
   - **平时每轮不画图，破纪录或结题按需生成 1~2 张演化折线图**：仅在突破开源 SOTA 里程碑或组装 `paper-kit/` 时调用：
     ```bash
     node "<plugin-root>/hooks/research-ledger-cli.mjs" memory export-lineage --cwd <dir> --topic <T> --out-dir work/deliverables/paper-kit/results
     python "<plugin-root>/skills/eureka-research-swarm/scripts/plot_evolution.py" --cwd <dir> --topic <T> --out-dir work/deliverables/paper-kit/results/figures
     ```

---

## 二、标准模板 1：多课题全局概览 `work/PORTFOLIO.md`（`<= 80` 行，多课题模式启用）

```markdown
# 候选课题全局演进总览（Research Portfolio）

- **研究领域与总目标**：<1~2 句话说明目标方向、核心指标要求与本地硬件/数据条件>
- **共享实验底座**：数据体检与切分见 [`./data/DATA_PROFILE.md`](./data/DATA_PROFILE.md) ｜ 评测裁判见 [`./framework/evaluator/`](./framework/evaluator/) ｜ 已校准开源 SOTA 共 `<k>` 个

## 1. 候选课题队列与 10 轮攻关状态
| 课题编号 | 课题核心切入点 | 迭代进度 | 最强开源 SOTA | 本课题最优结果 | 最终状态与切换原因 | 课题报告 |
| :-: | :--- | :-: | :---: | :---: | :--- | :-: |
| `T1` | <方向一简述> | `10 / 10 轮` | `0.742` | `0.739 (-0.4%)` | 多切口探索证实受限于带宽下界，已清扫切 `T2` | [TOPIC.md](./topics/T1/TOPIC.md) |
| **`T2`** | **<方向二简述（直击真瓶颈）>** | **`10 / 10 轮`** | **`0.742`** | **`0.798 (+7.5%)`** | **3 种子稳超增强基线与开源 SOTA，已出 `paper-kit/`** | [**TOPIC.md**](./topics/T2/TOPIC.md) |

## 2. 跨课题关键科学认知与避坑结论
- **支撑依据**：<总结胜出课题中算法与数据处理协同成立的实测证据与因果对照>。
- **适用条件**：<总结前序课题证伪假设、收益反转临界点与成立边界>。
- **未决问题**：<列出当前规模或理论边界下留待后续验证的开放问题>。
```

---

## 三、标准模板 2：单课题纯干货总报告 `work/topics/<T>/TOPIC.md`（`<= 100` 行）

```markdown
# <课题名称：直白点明研究问题与所提核心方法>

- **当前状态**：已打通（10/10 轮完成，3 随机种子稳超增强基线与全部开源 SOTA） *(或：进行中 第 X/10 轮 / 满 10 轮未破局已封存)*
- **一句话核心结论**：针对 <具体场景与核心痛点>，提出 <方法直白名称>，在固定测试集考卷上将 <主指标> 从最强开源 SOTA 的 `<A>` 提升至 **`<B> (+C%)`**，最弱部署切片保持正向增益，关键开销控制在 `<D>` 以内。

## 1. 原始数据痛点、现有方法瓶颈与核心设计
- **数据与现有方法卡在哪**：原始数据存在 `<概述 DATA_PROFILE 异常>`，主流开源方案在开发集 `<具体失效桶>` 上因 `<机理矛盾>` 严重退化（去捷径探针已排除题面漏洞）。
- **核心创新设计**：
  1. **<核心模块 / 无泄漏数据管线 1>**：<1~2 句同行大白话讲透输入什么、怎么算、为何能解上述瓶颈>；
  2. **<核心模块 / 互补机制融合 2>**：<1~2 句讲清如何补齐长尾边界短板，全方案新增关键超参 `<=2` 个>。

## 2. 实验设置与开源 SOTA 主结果对比
- **公平对齐设置**：测试集样本数锁死不变，统计量仅在训练集拟合；将相同训练/数据可移植增强同步赋给最近开源基线同场对比（汇报 `>=3` 种子 `均值 ± 标准差`）。

| 对比方法 | 来源与实验配置 | 主指标 `<名称 ↑>` | 最弱切片 `<名称 ↑>` | 关键开销 `<延迟/显存 ↓>` | 相对最强开源 SOTA |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `<经典基础方法>` | 标准默认实现（[`代码`](../../baselines/<slug>/)） | ... | ... | ... | ... |
| `<最近开源 SOTA（含同条件增强）>` | `<会议'年份>` 官方仓 + 同数据管线 | ... | ... | ... | `+...%` |
| **本文方法（最优版 `R10`）** | **本工作（[`源码入口`](./methods/r10/)）** | **`... ± ...`** | **`... ± ...`** | **`...`** | **`+...%`** |

## 3. 与最相近工作的本质区别（供作者写 Related Work 参考）
- **对比 `<相近工作 1>`**：对方依赖 `<静态假设>`，本方法通过 `<核心差异>` 消除退化（五通道查重见 [`novelty-<T>.md`](../../literature/novelty-<T>.md)）。

## 4. 10 轮演进与验证全脉络
| 轮次 | 本轮探索或验证重点 | 胜出/验证动作简述 | 主指标 `<↑>` | 本轮结论 | 单轮报告 |
| :-: | :--- | :--- | :---: | :--- | :-: |
| R01~R03 | 多分支互补探索（算法结构与训练集清洗） | 锁定核心算子与无旁损清洗管线 | ... | 确立主线与备选亮点 | [round-01](./rounds/round-01.md)..`03` |
| R04~R09 | 跨分支亮点融合 / 增强基线对照 / 分歧消融 / 极端压测 | 验证因果归属与长尾稳健区间 | ... | 证据链闭合 | `round-04..09` |
| R10 | 最优完整版 3 随机种子分卡统测与洁净室盲测复现 | 锁定统计显著性 | **`... ± ...`** | **终局核验通过** | [round-10](./rounds/round-10.md) |

## 5. 因果对照实锤、支撑依据、适用条件与未决问题
- **支撑依据**：分歧对照与剥离消融证实核心增益来自 `<机理 A>` 而非单纯容量增加或删样本偏差，稀有子群无旁损。
- **适用条件与未决问题**：在 `<成立边界与负载反转阈值>` 外收益收窄至 `<...>`；后续待在 `<未决方向>` 上进一步验证。
```

---

## 四、标准模板 3：单轮纯干货简报 `work/topics/<T>/rounds/round-01..10.md`（`<= 100` 行）

```markdown
# 第 <XX> 轮：<一句话写清本轮互补探索主题或因果对照验证目标>

- **出发基准**：主线算法基于第 `<k>` 轮，数据管线基于 `<基础标准管线 / 第 m 轮管线>`
- **本轮核心结论**：<1~2 句话直白总结本轮并行验证了哪几个思路（或对照项），在相同测试集考卷上谁胜出更新为主线（淘汰分支代码与大体积权重缓存已清理，完整纯文本记录已归档）>。

## 1. 针对的具体问题与本轮方案设计
- **待解短板与关键未知**：出发版本在开发集 `<具体子集>` 暴露 `<定量瓶颈>`；本轮从不同切口设计对照方案验证原因假设。
- **胜出方案与原始记录跳转**：保留源码见 [`../methods/rXX/`](../methods/rXX/) ｜ 胜出指标见 [`metrics.json`](../../../experiments/<T>/rXX/raw/metrics.json) ｜ 全分支纯文本记录见 [`branches-summary.json`](../../../experiments/<T>/rXX/raw/branches-summary.json)。

## 2. 本轮各分支与基线实测对比微表
| 分支 / 对照项 | 尝试的具体改法（大白话） | 主指标 `<↑>` | 最弱切片 `<↑>` | 关键开销 `<↓>` | 选留结果与原因 |
| :--- | :--- | :---: | :---: | :---: | :--- |
| 最强开源 SOTA / 出发主线 | 锁定对照基准 | ... | ... | ... | 参比基线 |
| **分支 1（本轮胜出保留）** | **<改法 1 简述>** | **`...`** | **`...`** | **`...`** | **提拔为主线：总分与长尾双升** |
| 分支 2（备选亮点备份） | <改法 2 简述> | ... | `...` | ... | 仅备份轻量代码：高偏斜子集占优，待后续融合 |
| 分支 3（证伪已删代码） | <改法 3 简述> | ... | ... | ... | 淘汰删夹：与随机筛选无异，已排除该假设 |

## 3. 机理剖析、适用边界与下一轮计划
- **为什么成 / 为什么败**：实测区分了 `<竞争解释>`，确认生效边界为 `<适用条件>`。
- **下一轮动作**：第 `<XX+1>` 轮将 `<融合备选亮点 / 固定版本补齐增强基线与分歧消融 / 切换新切口>`。
```

---

## 五、终局 `work/deliverables/paper-kit/` 四大组件与纯两章模板（供 `@res-synthesizer`）

```text
work/deliverables/paper-kit/
├── code/                                    # (a) 展平自包含源码包（method/ + data_pipeline/ + framework/ + clean.patch[mount] + reproduce.{sh,ps1}）
├── results/                                 # (b) 双格式结果表（main_comparison / ablation_study / data_pipeline_variants / boundary_and_overhead /
│   └── figures/                             #     all_candidates_lineage.{csv,md} + evolution_overview.{svg,pdf,png} 按需断线演化图）
├── method_and_experiments_draft.md          # (c) 纯干货核心两章初稿（严禁写 Abstract / Introduction / Related Work 场面话章节！）
└── MANIFEST.md & refs.bib                   # (d) 主张—证据审计映射单（含 E1 对齐与三要素）+ 真实核验 BibTeX 引文库
```

- **`method_and_experiments_draft.md` 固定两章骨架**：**`## 1. 方法描述`**（1.1 问题形式化、无泄漏约束 $x'=T(x;\theta_{\text{train}})$ 与符号表；1.2 端到端数据-算法协同流程；1.3 核心模块数学公式、完整算法伪代码与复杂度）+ **`## 2. 实验设置、结果分析与核心结论`**（2.1 `DATA_PROFILE.md` 清洗流程、硬件规格与 `E1` 增强开源基线设置；2.2 主结果与部署切片剖析；2.3 竞争解释分歧消融、`A3` 数据变体旁损与极端压测分析；2.4 核心结论——强制写清**支撑依据、适用条件与成立边界、未决问题**；负结果/反例完整展开五要素）。
