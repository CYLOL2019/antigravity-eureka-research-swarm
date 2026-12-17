# `<=35/55/80/100` 行清爽简报/决策卡/经验报告模板与 `paper-kit/` 纯两章及零 CDN 交互面板交付手册（Pure Report & Paper-Kit Templates · v2.6）

本手册定义 Eureka Research Swarm `v2.6.0` 的**计划外变更一页大白话决策卡（`work/plan/DECISION_BRIEF.md <=35` 行）**、**`@res-curator` 一页大白话科研经验蒸馏提案（`work/plan/RETRO_REPORT.md <=55` 行）**、**开题调研与过程纯干货报告契约**（`PORTFOLIO.md`、`TOPIC.md`、`round-01..10.md`、`DATA_PROFILE.md`）与**终局「论文素材弹药包 `work/deliverables/paper-kit/`」四大组件、零 CDN 离线交互面板（`results/explore.html` & `work/deliverables/portal/index.html`）及纯干货核心两章初稿模板**。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、双层纯净门禁契约（`doc check` 过程简报/决策卡/经验报告 vs. `paper-kit/` 终局交付）

所有 AI 内部思考草稿与机器控制字段严格留存于 `work/plan/**` 与 `.eureka-research-swarm/memory/`；人类阅读文档（含存在时的 `work/plan/DECISION_BRIEF.md` 与 `work/plan/RETRO_REPORT.md`）通过 `doc check` 自动执行分层校验：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--topic <T>] [--deliverables] [--paper-kit] [--json]
```

1. **过程简报、用户决策卡与经验蒸馏报告层（`DECISION_BRIEF.md <=35` 行 / `RETRO_REPORT.md <=55` 行 / `PORTFOLIO.md <=80` 行 / `DATA_PROFILE.md <=80` 行 / `TOPIC.md <=100` 行 / `round-01..10.md <=100` 行）**：
   - **硬行数与代码块上限**：`work/plan/DECISION_BRIEF.md` 严格 **`<= 35` 行**（代码块 `<= 6` 行）；`work/plan/RETRO_REPORT.md` 严格 **`<= 55` 行**（代码块 `<= 6` 行）；其余过程简报严守各自总行数上限、单段代码块 **`<= 8` 行**，零软链接；
   - **零内部机器黑话拦截（`BANNED_DOC_JARGON_PATTERNS`）**：严禁在人读文档中出现 `passedGuardrails`、`configFingerprint`、`mechanismId`、`effectiveRounds`、`DIMINISHING_RETURNS`、`att1..3`、`STAGE: SCOPED`、`Gate N1..N3`、`HARD_COLLISION`、`Tier-1..4`、`Skeleton(I,O,L,B)`，`donorRefs`、`complementaryArchive`、`experienceRevision`、`epistemicFocus`、`protocolRevision`、`predictedMetrics`、`costTier`、`kickoffApproved`、`challengeId`、`auditVerdict`、`sanityChecked`、`earlyStopAuthorized`，**`v2.1/v2.2` 内部变量 `pendingUserDecision`、`interactionMode`、`decisionId`、`approvedDecisionTokens`、`awaitingTurnYield`、`pendingRetroApproval`、`retroMode`、`relationalSignature`、`isomorphicCards`**（一律转化为自然直白的同行中文表达）；
   - **锁死相对链接**：`TOPIC.md` 内写 `./methods/rXX/`、`./rounds/round-XX.md`、`../../baselines/<slug>/`；`round-XX.md` 内写 `../methods/rXX/`、`../../../experiments/<T>/rXX/raw/metrics.json`（及 `branches-summary.json`）。
2. **终局交付层与按需演化折线图（`work/deliverables/paper-kit/`）**：
   - **零黑话、零软链、零垃圾文件名**：严禁在 `work/deliverables/` 内使用软链接或 `*_v0 / *_v2 / *_final` 后缀；**解除核心初稿的 100 行上限与 8 行代码块上限**，支持完整算法伪代码与多维实验大表；
   - **一刀砍掉空洞场面话章节**：机械拦截 `method_and_experiments_draft.md` 出现独立的 `Abstract / 摘要`、`Introduction / 引言 / 研究背景`、`Related Work / 相关工作 / 文献综述` 标题！强制核验四大件非空及结论三要素锚点；
   - **平时每轮 `0` Token 自动刷新实时门户，结题按需生成 1~2 张演化折线图与零 CDN 离线交互面板**：
     ```bash
     node "<plugin-root>/hooks/research-ledger-cli.mjs" memory export-lineage --cwd <dir> --topic <T> --out-dir work/deliverables/paper-kit/results
     python "<plugin-root>/skills/eureka-research-swarm/scripts/plot_evolution.py" --cwd <dir> --topic <T> --out-dir work/deliverables/paper-kit/results/figures
     node "<plugin-root>/hooks/research-ledger-cli.mjs" portal build --cwd <dir> --topic <T>
     ```

---

## 二、标准模板 0a/0b：计划外决策卡 `DECISION_BRIEF.md`（`<= 35` 行）与经验蒸馏提案 `RETRO_REPORT.md`（`<= 55` 行）

### 模板 0a：一页大白话计划外变更决策卡 `work/plan/DECISION_BRIEF.md`（`<= 35` 行）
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
请直接回复 **`A` / `B` / `C`**，或输入您的自定义新思路（若希望后续常规改道自动推进，可顺带说“后面切低交互自动跑”）。
```

### 模板 0b：一页大白话科研经验蒸馏提案 `work/plan/RETRO_REPORT.md`（`<= 55` 行，由 `@res-curator` 生成）
```markdown
# 本次科研经验复盘与双层认知入库提案（共 <N> 条精选更新）

## 1. 本次成败反差与核心收获
- **用户品味对齐**：您在本课题拍板倾向于 `<大白话总结用户选了什么、否了什么花架子>`。
- **实战破局 vs 碰壁反差**：前期在 `<弯路>` 连卡 `<k>` 轮，最终靠 `<真招>` 破局（依据见 `work/<真实路径>`）。

## 2. 第一层：通用科研思考招式提案（跨领域通用 · 每轴最多 6 条）
- **[新增/更新] `M-19`（死局换维 · 创建 `YYYY-MM-DD` / 更新 `YYYY-MM-DD`）**：<一句大白话讲清遇到什么卡点、该怎么换角度想、怎么花 10 分钟做小实验验真、什么时候别硬套>。

## 3. 第二层：本领域知识与避坑卡提案（归入 `<领域>/<课题族>`）
- **[新增真招] `KB-0012`（创建 `YYYY-MM-DD` / 更新 `YYYY-MM-DD`）**：<直白总结管用招式> —— **生效前提**：`<满足什么条件管用>`；**失效边界**：`<什么情况下别用>`。
- **[新增避坑 · `[原理死路 | 数据/评测陷阱 | 环境/配置暗坑]`] `KB-0013`**：<直白写清踩了什么坑及为什么不通，防下次重踩>。
- **[合并/退役/续期] `KB-0004`**：<与既有旧卡合并刷新更新时间 / 因被新实测推翻移入废止库 / 复验超半年老卡仍成立予以续期>。

## 4. 请你审核拍板
- **选项 A（推荐）**：全部采纳入库（自动留存历史快照，随时可一键回滚）。
- **选项 B**：仅采纳您指定的条目编号（如回复“B，只留 KB-0012 和 KB-0013”）。
- **选项 C**：本次跳过，不修改跨项目认知库。
```

- **全平台总控呈交与交还话筒硬规（严禁同回合自调 `decision approve` 或 `retro apply`）**：**Google Antigravity** 调 `ask_question`、**Claude Code CLI** 调原生 **`AskUserQuestion`**、**OpenAI Codex CLI / Gemini CLI / IDEs** 调 `request_user_input` 或打印上述 `A / B / C` 卡片后**立即结束当前回合交还提示符**；下一回合凭用户回复调 `decision approve` 或 `retro apply --cwd <dir> --choice <A|B|C>` 解锁！

---

## 三、标准模板 1：开题调研与 Swarm 作战简报 / 多课题总览 `work/PORTFOLIO.md`（`<= 80` 行）

Phase 0 由 `@res-lead` 汇总 `@res-librarian` 与 `@res-methodologist` 摸底产出本文件（报 `LEAD_STATUS: KICKOFF_READY` 供用户确认；跑进 Phase 2~3 后原位刷新课题进度）：

```markdown
# 开题调研与 Swarm 作战简报（Research Portfolio）

- **总目标与裁判指标**：围绕 `<具体科研目标>`，以固定测试集 `<主指标 ↑ / 最弱子群指标 ↑ / 开销上限 ↓>` 为唯一客观裁判。
- **活路线声明（防计划绑架）**：**本简报仅锁定研究大目标与评测裁判标准；下方具体方法仅为未见实测数据前的初始猜想，后续一律以真实实验证据为准，实测证伪时随时推翻重来！**

## 1. 初步论文、历史经验库与官方开源 SOTA 摸底
- **近两年研究进展与痛点**：主流顶会工作已在 `<标准场景>` 达到 `<水平>`，但在 `<具体边界/脏数据/长尾分布>` 下普遍存在 `<核心短板>`（文献溯源见 [`./literature/eval-conventions.md`](./literature/eval-conventions.md)；超半年历史经验卡已对照最新文献核验）。
- **拟对比官方开源基线**：选定 `<经典锚点>` + `<开源 SOTA 1>`、`<开源 SOTA 2>`（清单见 [`./literature/open-sota-catalog.md`](./literature/open-sota-catalog.md)，跑不通 15 分钟冒烟时按协作档位请示或顺延替补基线）。

## 2. 头脑风暴候选课题与首轮试探思路
| 课题编号 | 候选切入点与首轮试探猜想 | 当前进度 | 参比开源 SOTA | 最优实测 | 状态与实证结论 | 课题详情 |
| :-: | :--- | :-: | :---: | :---: | :--- | :-: |
| **`T1`** | **<主推切口：如修复某层信息瓶颈 + 训练集去噪>** | `待开跑 / 第X轮` | `待R0锁分` | `—` | 首轮并行试探 `<2~3>` 个互补方向 | [TOPIC.md](./topics/T1/TOPIC.md) |
| `T2` | <备选切口：若 T1 天花板锁死则切入的新路径> | `候补就绪` | `共享底座` | `—` | 若 `T1` 经独立审查证实死路则提请止损切入 | — |

## 3. 后续各 Agent 分工排期
- **阶段 1（底座锁死）**：框架与专项组做原始数据体检、防评测捷径探针与开源 SOTA 15 分钟验活，锁死测试集样本数只读；
- **阶段 2（活路线演化）**：按显卡空闲每轮并行 `1~3` 个互补思路，独立评审防虚报涨分与代码甩锅，遇计划外改道出具一页决策卡供您拍板，轮末清零淘汰代码与权重；
- **阶段 3（盲测交付与经验蒸馏）**：洁净室无预存权重复跑核验，交付 [`./deliverables/paper-kit/`](./deliverables/paper-kit/) 四大件，并由馆长提炼双层科研经验供审核沉淀。

## 4. 潜在风险预案与跨课题认知沉淀
- **风险与转弯预案**：若开发集上限探针证实无净空间或某子课题被反例实锤证伪，不硬凑满 10 轮，出具 `A/B/C` 决策方案请您拍板切入 `T2`（低交互挂机档自动留痕推进；数据集本身硬伤必停表请示）。
- **阶段性沉淀（运行中更新）**：**支撑依据**：`<实测归因>` ｜ **适用条件**：`<生效边界>` ｜ **未决问题**：`<开放方向>`。
```

---

## 四、标准模板 2 & 3：单课题总报告 `TOPIC.md`（`<= 100` 行）与单轮简报 `round-01..10.md`（`<= 100` 行）

- **`work/topics/<T>/TOPIC.md`（`<= 100` 行）**：包含当前状态与一句话核心结论、`## 1. 原始数据痛点、现有方法瓶颈与核心设计（含活路线演进）`、`## 2. 实验设置与开源 SOTA 主结果对比`（测试集样本数守恒 + 同条件增强最近基线 + `>=3` 种子 `均值 ± 标准差`）、`## 3. 与最相近工作的本质区别`（链向 `../../literature/novelty-<T>.md`）、`## 4. 演进与验证全脉络`、`## 5. 因果对照实锤、支撑依据、适用条件与未决问题`。
- **`work/topics/<T>/rounds/round-01..10.md`（`<= 100` 行）**：包含出发基准与本轮核心结论、`## 1. 针对的具体问题与本轮方案设计`（链向 `../methods/rXX/`、`../../../experiments/<T>/rXX/raw/metrics.json` 与 `branches-summary.json`）、`## 2. 本轮各分支与基线实测对比微表`（大白话写清各分支试了啥、主指标、最弱切片、开销与留淘原因）、`## 3. 机理剖析、客观自省与下一轮计划`。

---

## 五、终局 `work/deliverables/` 多课题交互总门户、`paper-kit/` 四大组件与纯两章模板（供 `@res-synthesizer`）

```text
work/deliverables/
├── portal/
│   └── index.html                           # 全项目多课题零 CDN 离线交互总门户（T1..Tn 秒切、演化散点图、A/B 尝试 Diff、一键复制 LaTeX tabular）
└── paper-kit/
    ├── code/                                # (a) 展平自包含源码包（method/ + data_pipeline/ + framework/ + clean.patch[mount] + reproduce.{sh,ps1}）
    ├── results/                             # (b) 双格式结果表（main_comparison / ablation_study / data_pipeline_variants / boundary_and_overhead /
    │   ├── explore.html                     #     单课题零 CDN 离线交互式结果面板（memory export-lineage / portal build 自动生成，doc check --paper-kit 强验，严禁手搓 HTML！）
    │   ├── domain_insights.json             #     [可选 <=40 行] @res-synthesizer 产出的学科专属因果洞察与定制微图结构化数据
    │   └── figures/                         #     all_candidates_lineage.{csv,md} + evolution_overview.{svg,pdf,png} 按需断线演化图）
    ├── method_and_experiments_draft.md      # (c) 纯干货核心两章初稿（严禁写 Abstract / Introduction / Related Work 场面话章节！）
    └── MANIFEST.md & refs.bib               # (d) 主张—证据审计映射单（含 E1 对齐与三要素）+ 真实核验 BibTeX 引文库
```

- **可选 `results/domain_insights.json`（`<= 40` 行，供 `@res-synthesizer` 注入学科专属故事线与微图，替代手写 HTML）**：
  ```json
  {
    "summary": "一句话学科专属因果主线：明确哪个核心机制消除了哪类场景瓶颈及其统计/系统根因。",
    "highlights": [
      {
        "title": "最弱短板子群破局",
        "detail": "在高偏斜长尾切片上相对同算力增强基线提升 +4.2%，归因于局部方差重标定消除了激活饱和。",
        "evidence": "results/ablation_study.md"
      }
    ],
    "charts": [
      {
        "title": "各负载切片吞吐对比",
        "type": "bar",
        "unit": "req/s",
        "labels": ["8k", "32k", "64k"],
        "series": [
          { "name": "同算力增强基线", "values": [142, 61, 24] },
          { "name": "本课题胜出方案", "values": [148, 94, 53] }
        ]
      }
    ]
  }
  ```

- **`method_and_experiments_draft.md` 固定两章骨架**：**`## 1. 方法描述`**（1.1 问题形式化、无泄漏约束 $x'=T(x;\theta_{\text{train}})$ 与符号表；1.2 端到端数据-算法协同流程；1.3 核心模块数学公式、完整算法伪代码与复杂度）+ **`## 2. 实验设置、结果分析与核心结论`**（2.1 `DATA_PROFILE.md` 清洗流程、硬件规格与 `E1` 增强开源基线设置；2.2 主结果与部署切片剖析；2.3 竞争解释分歧消融、`A3` 数据变体旁损与极端压测分析；2.4 核心结论——强制写清**支撑依据、适用条件与成立边界、未决问题**；若全部假设被干净实验证伪，实事求是按五要素输出负结果/反例边界报告）。
