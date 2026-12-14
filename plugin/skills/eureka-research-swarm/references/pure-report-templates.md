# `<=35/80/100` 行清爽简报/决策卡模板与 `paper-kit/` 纯两章交付手册（Pure Report & Paper-Kit Templates · v2.1）

本手册定义 Eureka Research Swarm `v2.1.0` 的**计划外变更一页大白话决策卡（`work/plan/DECISION_BRIEF.md <=35` 行）**、**开题调研与过程纯干货报告契约**（`PORTFOLIO.md`、`TOPIC.md`、`round-01..10.md`、`DATA_PROFILE.md`）与**终局「论文素材弹药包 `work/deliverables/paper-kit/`」四大组件、按需演化图及纯干货核心两章初稿模板**。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、双层纯净门禁契约（`doc check` 过程简报/决策卡 vs. `paper-kit/` 终局交付）

所有 AI 内部思考卡片与机器控制字段严格留存于 `work/plan/**` 与 `.eureka-research-swarm/memory/`；人类阅读文档（含存在时的 `work/plan/DECISION_BRIEF.md`）通过 `doc check` 自动执行分层校验：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--topic <T>] [--deliverables] [--paper-kit] [--json]
```

1. **过程简报与用户决策卡层（`DECISION_BRIEF.md <=35` 行 / `PORTFOLIO.md <=80` 行 / `DATA_PROFILE.md <=80` 行 / `TOPIC.md <=100` 行 / `round-01..10.md <=100` 行）**：
   - **硬行数与代码块上限**：`work/plan/DECISION_BRIEF.md` 严格 **`<= 35` 行**、单段代码块 **`<= 6` 行**；其余过程简报严守各自总行数上限、单段代码块 **`<= 8` 行**（仅放 1~2 行核心公式或复跑命令，禁贴终端长日志），零软链接；
   - **零内部机器黑话拦截（`BANNED_DOC_JARGON_PATTERNS`）**：严禁在人读文档中出现 `passedGuardrails`、`configFingerprint`、`mechanismId`、`effectiveRounds`、`DIMINISHING_RETURNS`、`att1..3`、`STAGE: SCOPED`、`Gate N1..N3`、`HARD_COLLISION`、`Tier-1..4`、`Skeleton(I,O,L,B)`，`v1.3/v1.4` 内部字段 `donorRefs`、`complementaryArchive`、`experienceRevision`、`epistemicFocus`、`protocolRevision`、`predictedMetrics`、`costTier`、`kickoffApproved`、`challengeId`、`auditVerdict`、`sanityChecked`、`earlyStopAuthorized`，以及 **`v2.1` 决策门内部变量 `pendingUserDecision`、`interactionMode`、`decisionId`、`approvedDecisionTokens`、`awaitingTurnYield`**（内部规则代号 `Q1..T2` 亦应转化为同行自然学术语言）；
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

## 二、标准模板 0：一页大白话计划外变更决策卡 `work/plan/DECISION_BRIEF.md`（`<= 35` 行）与全平台原生交互

默认高交互档（及双档遇开题大前提崩塌）触发 7 类计划外偏离时，底层自动生成以下 4 段式大白话决策卡（零内部机器黑话）：

```markdown
# 科研路线决策请示：<一句话直白说明需要拍板的事>

## 1. 原定计划
原本打算在 `<课题/轮次>` 采用 `<原定技术路线、基线或评测口径>` 提升 `<目标指标>`。

## 2. 实测发生了什么
实测发现 `<1~2句大白话说明瓶颈错位、天花板已满、查重撞车或基线故障>`（实测依据见 `work/<真实证据路径>`）。

## 3. 可选方案与利弊
- **方案 A（推荐）**：<直白动作描述> —— **利**：<核心收益>；**弊**：<代价或风险>。
- **方案 B**：<备选动作描述，如切换备选课题或增补对照基线> —— **利**：<收益>；**弊**：<代价>。
- **方案 C**：<保守/收尾动作，如封存当前证据输出诚实负结果报告> —— **利**：<零额外算力消耗>；**弊**：<停止继续刷分>。

## 4. 请你拍板
请直接回复 **`A` / `B` / `C`**，或输入您的自定义新思路（若希望后续常规改道由团队核查后自动推进，可顺带说“后面切低交互自动跑”）。
```

- **全平台总控呈交与交还话筒硬规（严禁同回合自调 `decision approve`）**：
  - **Google Antigravity**：展示上述 4 点核心摘要，调用 `ask_question` 单选卡片（或清爽 `A / B / C` 聊天选项）后**立即结束当前回合**；
  - **Claude Code CLI (`claude`)**：展示 4 点摘要，优先调用原生方向键交互菜单 **`AskUserQuestion`**（或清爽 `A / B / C` 提示）后**立即结束当前回合**，由 `Stop` 钩子完成交接盖章；
  - **OpenAI Codex CLI (`codex` / GPT) & Gemini CLI / IDEs**：若当前会话支持 `request_user_input` 则调用原生终端选择框，否则直接打印该 `<=35` 行 `A / B / C` 决策卡并**立即结束当前回合交还终端提示符**（绝不在同回合再调 `swarm_wait` 或自批！）。

---

## 三、标准模板 1：开题调研与 Swarm 作战简报 / 多课题总览 `work/PORTFOLIO.md`（`<= 80` 行）

Phase 0 由 `@res-lead` 汇总 `@res-librarian` 与 `@res-methodologist` 摸底产出本文件（报 `LEAD_STATUS: KICKOFF_READY` 供用户确认；跑进 Phase 2~3 后原位刷新课题进度）：

```markdown
# 开题调研与 Swarm 作战简报（Research Portfolio）

- **总目标与裁判指标**：围绕 `<具体科研目标>`，以固定测试集 `<主指标 ↑ / 最弱子群指标 ↑ / 开销上限 ↓>` 为唯一客观裁判。
- **活路线声明（防计划绑架）**：**本简报仅锁定研究大目标与评测裁判标准；下方具体方法仅为未见实测数据前的初始猜想，后续一律以真实实验证据为准，实测证伪时随时推翻重来！**

## 1. 初步论文与官方开源 SOTA 摸底
- **近两年研究进展与痛点**：主流顶会工作已在 `<标准场景>` 达到 `<水平>`，但在 `<具体边界/脏数据/长尾分布>` 下普遍存在 `<核心短板>`（文献溯源见 [`./literature/eval-conventions.md`](./literature/eval-conventions.md)）。
- **拟对比官方开源基线**：选定 `<经典锚点>` + `<开源 SOTA 1>`、`<开源 SOTA 2>`（清单见 [`./literature/open-sota-catalog.md`](./literature/open-sota-catalog.md)，跑不通 15 分钟冒烟时按协作档位请示或顺延替补基线）。

## 2. 头脑风暴候选课题与首轮试探思路
| 课题编号 | 候选切入点与首轮试探猜想 | 当前进度 | 参比开源 SOTA | 最优实测 | 状态与实证结论 | 课题详情 |
| :-: | :--- | :-: | :---: | :---: | :--- | :-: |
| **`T1`** | **<主推切口：如修复某层信息瓶颈 + 训练集去噪>** | `待开跑 / 第X轮` | `待R0锁分` | `—` | 首轮并行试探 `<2~3>` 个互补方向 | [TOPIC.md](./topics/T1/TOPIC.md) |
| `T2` | <备选切口：若 T1 天花板锁死则切入的新路径> | `候补就绪` | `共享底座` | `—` | 若 `T1` 经独立审查证实死路则提请止损切入 | — |

## 3. 后续各 Agent 分工排期
- **阶段 1（底座锁死）**：框架与专项组做原始数据体检、防评测捷径探针与开源 SOTA 15 分钟验活，锁死测试集样本数只读；
- **阶段 2（活路线演化）**：按显卡空闲每轮并行 `1~3` 个互补思路，独立评审防虚报涨分与代码甩锅，遇计划外改道出具一页决策卡供您拍板，轮末清零淘汰代码与权重；
- **阶段 3（盲测交付）**：洁净室无预存权重从零复跑核验，交付 [`./deliverables/paper-kit/`](./deliverables/paper-kit/) 四大件（或诚实负结果报告）。

## 4. 潜在风险预案与跨课题认知沉淀
- **风险与转弯预案**：若开发集上限探针证实无净空间或某子课题被反例实锤证伪，不硬凑满 10 轮，出具 `A/B/C` 决策方案请您拍板切入 `T2`（低交互挂机档自动留痕推进；数据集本身硬伤必停表请示）。
- **阶段性沉淀（运行中更新）**：**支撑依据**：`<实测归因>` ｜ **适用条件**：`<生效边界>` ｜ **未决问题**：`<开放方向>`。
```

---

## 四、标准模板 2：单课题纯干货总报告 `work/topics/<T>/TOPIC.md`（`<= 100` 行）

```markdown
# <课题名称：直白点明研究问题与所提核心方法>

- **当前状态**：已打通（10/10 轮完成，3 随机种子稳超增强基线与全部开源 SOTA） *(或：进行中 第 X/10 轮 / 经独立复核实锤天花板锁死已在第 X 轮止损封存)*
- **一句话核心结论**：针对 <具体场景与核心痛点>，提出 <方法直白名称>，在固定测试集考卷上将 <主指标> 从最强开源 SOTA 的 `<A>` 提升至 **`<B> (+C%)`**，最弱部署切片保持正向增益，关键开销控制在 `<D>` 以内。

## 1. 原始数据痛点、现有方法瓶颈与核心设计（含活路线演进）
- **数据与现有方法卡在哪**：原始数据存在 `<概述 DATA_PROFILE 异常>`，主流开源方案在开发集 `<具体失效桶>` 上因 `<机理矛盾>` 严重退化（去捷径探针已排除题面漏洞；若中途推翻了开题旧猜想，用 1 句话大白话说明实测暴露的真病根与拍板选择）。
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

## 4. 演进与验证全脉络
| 轮次 | 本轮探索或验证重点 | 胜出/验证动作简述 | 主指标 `<↑>` | 本轮结论 | 单轮报告 |
| :-: | :--- | :--- | :---: | :--- | :-: |
| R01~R03 | 多分支互补探索与开题猜想实测检验 | 锁定真瓶颈算子与无旁损清洗管线 | ... | 确立主线（或完成拍板改道） | [round-01](./rounds/round-01.md)..`03` |
| R04~R09 | 跨分支亮点融合 / 增强基线对照 / 分歧消融 / 极端压测 | 验证因果归属与长尾稳健区间 | ... | 证据链闭合 | `round-04..09` |
| R10 | 最优完整版 3 随机种子分卡统测与洁净室盲测复现 | 锁定统计显著性 | **`... ± ...`** | **终局核验通过** | [round-10](./rounds/round-10.md) |

## 5. 因果对照实锤、支撑依据、适用条件与未决问题
- **支撑依据**：分歧对照与剥离消融证实核心增益来自 `<机理 A>` 而非单纯算力/容量增加或删样本偏差，稀有子群无旁损。
- **适用条件与未决问题**：在 `<成立边界与负载反转阈值>` 外收益收窄至 `<...>`；后续待在 `<未决方向>` 上进一步验证。
```

---

## 五、标准模板 3：单轮纯干货简报 `work/topics/<T>/rounds/round-01..10.md`（`<= 100` 行）

```markdown
# 第 <XX> 轮：<一句话写清本轮互补探索主题、改道验证或因果对照目标>

- **出发基准**：主线算法基于第 `<k>` 轮，数据管线基于 `<基础标准管线 / 第 m 轮管线>`
- **本轮核心结论**：<1~2 句话直白总结本轮并行验证了哪几个思路（或对照项），在相同测试集考卷上谁胜出更新为主线（淘汰分支代码与大体积权重缓存已清理，完整纯文本记录已归档）>。

## 1. 针对的具体问题与本轮方案设计
- **待解短板与关键未知**：出发版本在开发集 `<具体子集>` 暴露 `<定量瓶颈>`；本轮从不同切口设计对照方案验证原因假设。
- **胜出方案与原始记录跳转**：保留源码见 [`../methods/rXX/`](../methods/rXX/) ｜ 胜出指标见 [`metrics.json`](../../../experiments/<T>/rXX/raw/metrics.json) ｜ 全分支纯文本记录见 [`branches-summary.json`](../../../experiments/<T>/rXX/raw/branches-summary.json)。

## 2. 本轮各分支与基线实测对比微表
| 分支 / 对照项 | 尝试的具体改法（大白话） | 主指标 `<↑>` | 最弱切片 `<↑>` | 关键开销 `<↓>` | 选留结果与原因 |
| :--- | :--- | :---: | :---: | :---: | :--- |
| 最强开源 SOTA / 出发主线 | 锁定对照基准 | ... | ... | ... | 参比基线 |
| **分支 1（本轮胜出保留）** | **<改法 1 简述>** | **`...`** | **`...`** | **`...`** | **提拔为主线：公平预算下总分与长尾双升** |
| 分支 2（备选亮点备份） | <改法 2 简述> | ... | `...` | ... | 仅备份轻量代码：高偏斜子集占优，待后续融合 |
| 分支 3（证伪已删代码） | <改法 3 简述> | ... | ... | ... | 淘汰删夹：与随机筛选无异，已排除该假设 |

## 3. 机理剖析、客观自省与下一轮计划
- **为什么成 / 为什么败**：实测区分了 `<竞争解释>`，确认生效边界为 `<适用条件>`（若本轮基于实测证据推翻了早期局部猜想，在此如实说明改道依据）。
- **下一轮动作**：第 `<XX+1>` 轮将 `<融合备选亮点 / 固定版本补齐增强基线与分歧消融 / 按拍板方向切换更高层切口>`。
```

---

## 六、终局 `work/deliverables/paper-kit/` 四大组件与纯两章模板（供 `@res-synthesizer`）

```text
work/deliverables/paper-kit/
├── code/                                    # (a) 展平自包含源码包（method/ + data_pipeline/ + framework/ + clean.patch[mount] + reproduce.{sh,ps1}）
├── results/                                 # (b) 双格式结果表（main_comparison / ablation_study / data_pipeline_variants / boundary_and_overhead /
│   └── figures/                             #     all_candidates_lineage.{csv,md} + evolution_overview.{svg,pdf,png} 按需断线演化图）
├── method_and_experiments_draft.md          # (c) 纯干货核心两章初稿（严禁写 Abstract / Introduction / Related Work 场面话章节！）
└── MANIFEST.md & refs.bib                   # (d) 主张—证据审计映射单（含 E1 对齐与三要素）+ 真实核验 BibTeX 引文库
```

- **`method_and_experiments_draft.md` 固定两章骨架**：**`## 1. 方法描述`**（1.1 问题形式化、无泄漏约束 $x'=T(x;\theta_{\text{train}})$ 与符号表；1.2 端到端数据-算法协同流程；1.3 核心模块数学公式、完整算法伪代码与复杂度）+ **`## 2. 实验设置、结果分析与核心结论`**（2.1 `DATA_PROFILE.md` 清洗流程、硬件规格与 `E1` 增强开源基线设置；2.2 主结果与部署切片剖析；2.3 竞争解释分歧消融、`A3` 数据变体旁损与极端压测分析；2.4 核心结论——强制写清**支撑依据、适用条件与成立边界、未决问题**；若全部假设被干净实验证伪，实事求是按五要素输出负结果/反例边界报告）。
