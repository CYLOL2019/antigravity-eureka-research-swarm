# Eureka Research Swarm `v3.0` 产品需求与可执行验收规范（Executable PRD）

> **文档状态**：`APPROVED FOR WAVE 1/2 EXECUTION`  
> **目标版本**：`v3.0.0`（基于 `v2.9.1` 演进升级，100% 向下兼容既有工作区与 CLI 契约）  
> **产品负责人**：`@pm-ceo`（遵循 `gstack-office-hours` 需求溯源与 `gstack-plan-ceo-review` 零静默失败准则编制）  
> **下游消费方**：`@ux-designer`（`DESIGN.md`）、`@architect`（`docs/specs/eureka-v30-arch.md` & `.gstack/swarm-ownership.json`）、Wave 2 并行研发（`@be-dev-1` / `@be-dev-2` / `@fe-dev`）、Wave 3 质量与安全验收（`@test-designer` / `@qa-tester` / `@reviewer-cso`）

---

## 0. CEO 产品诊断、前提挑战与 12 个月演进愿景（Office Hours & CEO Review Preflight）

### 0.1 痛点真相与现状三大结构性病根（Demand Reality & Status Quo）
`eureka-research-swarm`（`v2.9.1`）已具备跨 9 大 CLI/IDE 宿主的五层零信任架构、双环多轮协同（`@user-liaison <-> @res-controller <-> 14 专家`）及双层科学家认知中枢（`~/.eureka-research-swarm/wisdom/`）。然而在**出版级科研图表产出**与**实验观测门户审美**两个面向科研人员最直观的交付界面上，仍存在三个代码级结构病根：

1. **绘图引擎极端简陋且存在顶刊退稿隐患**：
   - 全仓仅靠 120 行脚本 `plugin/skills/eureka-research-swarm/scripts/plot_evolution.py` 出图。
   - **违规内嵌标题与闭合框**：原生 SVG 在 `y=28` 硬编码 `15px bold` 顶置标题与四面 `#cbd5e1` 封闭边框，且缺失纵轴刻度值，仅靠刺眼红蓝 `#dc2626 / #2563eb` 单通道编码。
   - **静默产出拒稿重灾区 `Type 3` 字体**：Matplotlib 分支（L105-L113）仅 5 行裸代码，未设置 `pdf.fonttype = 42` / `ps.fonttype = 42`（Matplotlib 默认输出 ACM TAPS / IEEE ScholarOne 明令拒收的 `Type 3` PostScript 字体），且使用任意 `7.5 × 4.2 in` 画布，缩入论文单双栏后字号与线宽严重失真。
2. **角色编制存在「三不管真空」与动态铸造摩擦**：
   - `@res-specialist` 仅负责实验与 `raw/metrics.json`；`@res-synthesizer`（67 行薄技能）专注代码展平与表格打包，无概念架构图工具链、无多子图同尺度契约（Panel Contract）、无视觉审美自修闭环；`@res-reviewer` 聚焦防数据泄漏与统计公平，无人专职通过多模态视觉挑刺文字重叠、裁切、色盲失真或黑白打印坍缩。
   - 若靠 `@role-foundry` 动态铸造 `ext-figure-stylist`，在 `interactive` 档会触发 `UNPLANNED_ROLE_FORGE` 决策门打断用户，且铸出的是缺乏精确色值/字号/线宽基线的 70 行通用空壳。
3. **观测台门户 UI 陷入「AI 后台套娃感」**：
   - `lib-portal-renderer.mjs` 堆叠 7+ 层同质 `#e2e8f0` 细框白卡片、纯色方块单字母标 `"E"` 与高频 Emoji（`🏆/❌/⚠️`）。
   - 演化主图缺少 `±1 SD` 置信带、祖先血缘链高亮、线性/对数切换与无损 Nature 净版 `.svg` 导出；`renderInsightMiniSvg`（L2188）退化为单列粗横条，无法表达多序列分组误差柱、消融瀑布、Pareto 前沿或棒棒糖对比图；表格缺少 `booktabs` 双行 `Mean/Std`（`\multirow`）LaTeX 导出；图片查看器缺少一键黑白打印灰度模拟（B&W Print Check）。

### 0.2 第一性原理挑战与历史经验复用（Premises & Prior Learnings Applied）
- **Premise 1（单刊硬基线优于多刊摇摆）**：首版科研图若同时混列 Nature / Science / IEEE / ACM / Cell / PNAS 六套冲突规则（如 `(a)` vs `A` vs `a`、`89 mm` vs `85 mm`），会导致 LLM 制图风格漂移。**决策**：首版科研图 100% 锁定 **Springer Nature 官方出版标准（`Eureka-Nature-Baseline`，`--style nature` 默认）**，同时保留 `--style` 配置槽供后续具体投稿换肤。
- **Premise 2（探索期零 Token 损耗）**：探索轮（`R0..R09`）频繁变更假说，若每轮拉起制图与审图 Agent 将浪费巨额 Token 与时间。**决策**：探索期坚持 **0-Token**，由 `lib-portal-renderer.mjs` 确定性实时渲染高水准交互图；仅在结题 `COMPLETED`（与 `@fw-reproducer` 并行）或用户显式点名画图时启动 `@res-visualizer <-> @res-art-critic`。
- **Premise 3（跨平台无头零崩溃与零个人路径污染）**：科研算力机常为无 GUI 的 Linux 容器，未安装桌面版 Draw.io 或完整 TeXLive。**决策**：弃用 `SciencePlots` 默认 `text.usetex=True`，构建「本机 Draw.io CLI 自动探测 $\rightarrow$ Clean Academic SVG + 矢量转换器 $\rightarrow$ 纯标准库保底」三级无头降级链；**严禁任何 `C:\Users\...`、`/Users/...`、`/home/...`、`D:\Program Files\...` 个人路径进入 `plugin/**`**。
- **Prior Learnings Applied（`gstack learnings-search` 命中项）**：
  - `Prior learning applied: [claude-gemini-thin-shell-slug] (confidence 10/10, 2026-12-06)` —— 新增钩子与 CLI 门禁（`lib-figure-lint.mjs`、`viz-check`）在解析插件根目录与工作区状态目录时统一复用 `lib-swarm-scope.mjs` 的 `pluginSlug()`，兼容 Claude `.claude-plugin/plugin.json` 与 Gemini `gemini-extension.json` 薄壳。
  - `Prior learning applied: [esm-ismain-junction-realpath] (confidence 10/10, 2026-12-06)` —— 所有 ESM CLI 入口守卫统一使用 `fs.realpathSync` 兜底比对，防止 Windows NTFS Junction 或 POSIX 软链薄壳下 CLI 自检静默跳过。

### 0.3 演进路线图（Dream State Mapping）
```text
  CURRENT STATE (v2.9.1)                 THIS PLAN (v3.0.0)                        12-MONTH IDEAL
  • 15 内置角色，制图/审图职责真空   --->  • 17 内置角色 (+visualizer/+art-critic)  --->  • 全投稿周期多刊一键换肤
  • 120L 玩具脚本，Type 3 退稿隐患         • Eureka-Nature-Baseline 12 条硬标准          (--style nature|icml|cvpr|ieee)
  • AI 后台卡片套娃 UI + 单列粗横条        • 双擎绘图底座 + viz-check 零依赖门禁        • 图表—正文—代码修改全自动增量重绘
                                         • Distill.pub × Nature 学术观测台门户         • 零人工修图的顶刊 Camera-Ready 直出
```

---

## 一、角色扩容（`15 → 17` 内置角色）与两段式按需触发机制

### 1.1 新增双岗角色契约与物理隔离零信任沙箱（Disjoint TCB Sandboxes）
在保持五层跨宿主零信任架构、主控 `SKILL.md` `96..116` 行、各专家 `SKILL.md` `64..84` 行、`plugin/rules/AGENTS.md < 1024B` 与 `CYCLES: []` 单向依赖铁律不变的前提下，将内置专家角色由 `15` 扩容至 `17`（连同前台 `@user-liaison` 共 `17 + 1` 体系），借鉴 Google Research `PaperBanana` (`PaperVizAgent`) 与 THUNLP `MatPlotAgent` 架构建立**制图—盲审物理隔离对抗闭环**：

| 维度 | 角色 #16：专职科研制图师 | 角色 #17：独立视觉美学盲审官 |
| :--- | :--- | :--- |
| **Roster 角色名** | `res-visualizer` | `res-art-critic` |
| **技能目录** | `plugin/skills/eureka-research-swarm-visualizer/SKILL.md`（`64..84` 行） | `plugin/skills/eureka-research-swarm-art-critic/SKILL.md`（`64..84` 行） |
| **核心职责** | 1. 绘图前先签署多面板同尺度契约 `figure-contract.json`；<br>2. 用 Draw.io Raw XML / Clean Academic SVG 绘制概念系统架构、Pipeline、ISO 5807 控制流与 2D slab 神经网络图；<br>3. 调用 `eureka_viz.py`（`eureka-nature.mplstyle`）绘制定量实验图；<br>4. 同步导出真矢量 `.pdf/.svg`、`600 dpi` 彩色 `.png`、灰度验证图 `*_gray.png` 与 `figure-manifest.json`，并自跑 `viz-check` 静态门禁。 | 1. **内核级双向只读锁（`readonly: true`）**：严禁碰触任何图源或代改代码；<br>2. 通过多模态 `read_file` **同时直视高清彩色 `.png` 与去色灰度 `*_gray.png`**；<br>3. 对照 `Eureka-Nature-Baseline` 12 条硬标准与 `figure-contract.json` 逐项盲审（查图内标题、字号失真、重叠裁切、色盲/黑白混淆、缺散点/误差定义）；<br>4. 出具 `<= 25` 行像素/元素级精修盲审单。 |
| **独占写白名单 (`Allow`)** | `work/figures/**`<br>固定标准分层：`work/figures/<T>/{contracts,src,preview,export}/` | **仅 `work/visual-reviews/**`**<br>（与 `@res-reviewer` 的 `work/reviews/**` **100% 物理隔离**，严禁互相写或互相顶替磁盘验收！） |
| **内核硬禁区 (`Deny`)** | `work/data/**`, `work/experiments/**/raw/**`, `work/topics/**/methods/**`, `work/baselines/**`, `work/framework/**`, `work/reviews/**`, `work/visual-reviews/**`, `work/repro-reports/**`, `work/deliverables/**`, `.eureka-research-swarm/**` | `work/figures/**`, `work/data/**`, `work/experiments/**`, `work/topics/**`, `work/baselines/**`, `work/framework/**`, `work/reviews/**`, `work/repro-reports/**`, `work/deliverables/**`, `.eureka-research-swarm/**` |
| **文件命名硬约束** | 全小写语义化序号命名：`fig1_<descriptive_slug>.{pdf,svg,png,drawio}` 及 `fig1_<descriptive_slug>_gray.png`；**严禁 `*_final`、`*_v0`、`*_new`、大写或含空格文件名**（严格服从垃圾文件名守卫）。 | `work/visual-reviews/<T>-round-<k>.md`（或 `<T>-strike-<1..3>.md`），单份报告严格 **`<= 25` 行**，零寒暄套话。 |
| **`Stop` 必填状态码** | `VISUAL_STATUS: (READY_FOR_CRITIQUE\|REVISED\|BLOCKED)` | `ART_VERDICT: (PASS\|REVISE_LAYOUT\|REVISE_PALETTE\|REVISE_TYPOGRAPHY)` |
| **`stop-gate.mjs` 磁盘防幻觉强验** | 当状态为 `READY_FOR_CRITIQUE` 或 `REVISED` 时：<br>1. `work/figures/<T>/contracts/figure-contract.json` 存在且合法；<br>2. `work/figures/<T>/export/` 下至少存在 1 套非空真矢量（`.pdf` 或 `.svg`）+ 彩色 `.png` + `*_gray.png`；<br>3. `work/figures/<T>/export/figure-manifest.json` 存在且字段完整；<br>4. `lib-figure-lint.mjs`（`viz-check --strict`）零错误通过。 | 1. `work/visual-reviews/` 下存在本回合新增/更新的非空盲审报告且行数 `<= 25` 行；<br>2. 报告内显式记录彩色图与 `*_gray.png` 灰度双检结论；<br>3. 若为 `REVISE_*`，必须列出具体违规规则编号（`Rule #1..#12`）与坐标/组件级修改指令。 |

### 1.2 `work/figures/<T>/` 规范化四子目录职责
```text
work/figures/<T>/
├── contracts/
│   └── figure-contract.json        # 多面板同尺度契约：comparison_group / 轴量程 / 类别序 / 三重编码 / 统计口径
├── src/
│   ├── fig1_architecture.drawio    # 未压缩 mxGraphModel Raw XML 源文件 (compressed="false")
│   └── plot_fig2_results.py        # 调用 eureka_viz.py 的可复现绘图源码
├── preview/
│   ├── fig1_architecture.png       # 600 dpi (或 3x scale) 彩色视觉检查预览图
│   ├── fig1_architecture_gray.png  # ITU-R BT.709 灰度脱色双活验证图（@res-art-critic 必读）
│   ├── fig2_results.png
│   └── fig2_results_gray.png
└── export/
    ├── fig1_architecture.pdf       # 终稿真矢量 PDF (RGB, Type 42 TrueType, --crop)
    ├── fig1_architecture.svg       # 终稿可编辑 <text> 真矢量 SVG
    ├── fig1_architecture.png       # 600 dpi 高清归档 PNG
    ├── fig1_architecture.drawio    # 伴生可二次编辑矢量源
    ├── fig2_results.pdf
    ├── fig2_results.svg
    ├── fig2_results.png
    └── figure-manifest.json        # Nature 体例自包含题注、面板映射、统计量 n/误差定义与校验指纹
```

### 1.3 两段式按需触发状态机与 `<= 3`-Strike 闭环协同流
```text
[Phase 2: R0..R09 探索迭代期 (MILESTONE_READY)]
  @res-specialist ──(raw/metrics.json)──> research-ledger-cli record-round
                                                 │
                                                 ▼ (0 Agent Token · <50ms 确定性直出)
                                    lib-portal-renderer.mjs 实时刷新观测台
                                    (±1 SD 置信带 / 血缘链高亮 / 4 类微图 / 三线表)

[Phase 3: 显式结题期 (COMPLETED) 或 用户中途点名画图]
  @res-controller ──┬── [并行轨 A] ──> @fw-reproducer (洁净室无权重盲测 -> work/repro-reports/**)
                    │
                    └── [并行轨 B] ──> @res-visualizer (签 contract -> 双擎绘矢量+彩色/灰度PNG -> 过 viz-check)
                                            │  VISUAL_STATUS: READY_FOR_CRITIQUE
                                            ▼
                                       @res-art-critic (多模态直视 .png + _gray.png 盲审 -> work/visual-reviews/**)
                                            │
                       ┌────────────────────┴────────────────────┐
                       │ ART_VERDICT: REVISE_LAYOUT /            │ ART_VERDICT: PASS
                       │ REVISE_PALETTE / REVISE_TYPOGRAPHY      │ (或满 3-Strike 降级披露)
                       ▼ (Strike 1..2 点对点打回，不唤醒主控)       ▼
                @res-visualizer 像素级改源重导             @res-synthesizer 只读合入 paper-kit/results/figures/
                (VISUAL_STATUS: REVISED)                   并写入 method_and_experiments_draft.md & MANIFEST.md
                                                                 │
                                                                 ▼
                                                           @res-reviewer 科学严谨性 + 图文符号/数值 1:1 终审
                                                           (独占写 work/reviews/** -> VERDICT: PASS)
```

- **触发时机契约**：
  1. **探索期静默（0-Token）**：在 `R0` 至 `R09` 常规机制搜索与消融期间，`@res-controller` **严禁**主动拉起 `@res-visualizer` 或 `@res-art-critic`。
  2. **结题并行启动（`COMPLETED` 默认触发）**：当课题满足结题条件进入终局打包前，`@res-controller` 同时并行派发 `@fw-reproducer` 与 `@res-visualizer`，最大化压缩端到端结题墙钟时间（Wall-Clock Latency）。
  3. **用户显式点名触发（On-Demand Point Trigger）**：任何阶段只要用户在对话中明确指示“画架构图 / 生成当前论文级配图 / 出 Nature 图”，`@res-controller` 立即对指定课题 `<T>` 按需启动 `@res-visualizer <-> @res-art-critic` 闭环，无需等待全部 10 轮结束。
- **`<= 3`-Strike 收敛防死锁契约**：
  - `@res-art-critic` 与 `@res-visualizer` 之间采用点对点唤醒交接（打回时仅 `@res-visualizer`，不抄送唤醒 `@res-controller`），最多允许 **3 轮盲审（3-Strike Cap）**。
  - 若第 1、2 轮返回 `REVISE_LAYOUT | REVISE_PALETTE | REVISE_TYPOGRAPHY`，`@res-visualizer` 必须修改 `.py` / `.drawio` / `.svg` 源文件并重跑导出与 `viz-check`，以 `VISUAL_STATUS: REVISED` 重新提交（**严禁在 PDF/PNG 上直接涂改像素**）。
  - 若第 3 轮（Strike 3）仍未获 `PASS`：凡 `viz-check --strict` 硬件门禁已通过（零 Type 3、零图内标题、矢量完整）但仅剩主观构图微瑕，`@res-art-critic` 须在盲审单标注 `[ADVISORY_AFTER_3_STRIKES]` 并放行交由 `@res-synthesizer` 合入，同时在 `MANIFEST.md` 披露待人工微调项；若 `viz-check` 硬门禁本身失败（如持续报 `VISUAL_STATUS: BLOCKED`），则立即唤醒 `@res-controller` 升级排障，杜绝无限循环烧毁配额。

---

## 二、首版科研图默认硬标准：`Eureka-Nature-Baseline`（12 条硬规则验收清单）

依据 Springer Nature 官方 **《Nature Formatting Guide》**、**《Nature Portfolio Guide to Designing Figures / Final Artwork》** 及 ***Nature Methods* "Points of View"**（Wong `nmeth.1618`、Krzywinski & Altman `nmeth.2659` / `nmeth.2837`），Eureka 首版科研图统一锁定 `--style nature` 默认标准。以下 **12 条硬规则**同时作为 `eureka-nature.mplstyle`、`eureka_viz.py`、Draw.io/SVG 母版、`lib-figure-lint.mjs` 静态门禁与 `@res-art-critic` 盲审量表的唯一验收真源：

| 规则 ID | 规范维度 | `Eureka-Nature-Baseline` 硬性指标与允许例外 | 机械落地与门禁错误码 |
| :---: | :--- | :--- | :--- |
| **Rule 1** | **严禁任何图内标题**<br>*(No In-Figure Title)* | • **硬性要求**：整图顶部与单子图顶部**严禁出现任何标题框或标题句**（严禁 `ax.set_title(...)`、`fig.suptitle(...)`、Draw.io 顶部标题栏 `y:0-40` 或 `"Figure 1: ..."` 字样）。图表标题只属于图下方 `\caption{}` 的粗体首句。<br>• **唯一合法例外**：同构分面（Small Multiples）允许在各分面子图上方用 `6–7 pt` Regular 普通字重标注极简变化条件词（如数据集名 `WikiText-103` 或噪声率 `p = 0.2`），严禁写完整句子。 | `eureka_viz.py` 不暴露大标题参数；`lib-figure-lint.mjs` 检出违规顶置标题报 `IN_FIGURE_TITLE_FORBIDDEN`；`@res-art-critic` 见标题直判 `REVISE_TYPOGRAPHY`。 |
| **Rule 2** | **子图面板标号**<br>*(Panel Labels)* | • **硬性要求**：含 `>= 2` 个面板的多面板图，统一使用 **`8 pt` Helvetica/Arial Bold 正体（Upright，严禁斜体）小写无括号字母 `a`, `b`, `c`, `d`**，锚定在各面板左上角（Y 轴与数据矩形外侧上方对齐，按阅读顺序排列）。<br>• **严禁写法**：严禁写 `(a)`、`A`、斜体 `*a*` 或置于子图正下方；**单面板独立图（`panels = 1`）严禁标注 `a`**。 | `eureka_viz.add_panel_label(ax, 'a')` 统一按物理英寸偏移锁定左上外侧锚点；门禁检出 `(a)` / 大写 / 单图 `a` 报 `PANEL_LABEL_VIOLATION`。 |
| **Rule 3** | **物理原寸画布**<br>*(1:1 Print Width)* | • **硬性要求**：严格按 `MM = 1 / 25.4` 1:1 锁定 Nature 物理印刷栏宽创建画布：<br>  - **单栏（`single`）**：`89 mm`（`3.504 in`）<br>  - **1.5 栏（`1.5col`）**：`120 mm`（`4.724 in`）<br>  - **双栏全宽（`double`）**：`183 mm`（`7.205 in`）<br>  - **最大高度上限**：`<= 170 mm`（`6.693 in`，为 `247 mm` 版心预留题注空间）。<br>• **严禁行为**：严禁先建 `10×6 in` 大画布再缩入论文导致字号跌破 `5 pt` 印刷下限。 | `eureka_viz.create_figure(width='single'\|'1.5col'\|'double')` 自动换算英寸并预激活 `layout='constrained'`；超限报 `CANVAS_DIMENSION_OUT_OF_RANGE`。 |
| **Rule 4** | **统一无衬线字体与 `5–7 pt` 窄带**<br>*(Sans-Serif & 5–7 pt Band)* | • **硬性要求**：全图唯一无衬线字体回退链：**`Helvetica -> Arial -> Liberation Sans -> DejaVu Sans`**（严禁混用 Times 等衬线体或装饰彩色字）。<br>• **终稿原寸四级字号**：面板标号 **`8 pt Bold`**；坐标轴标题 **`7 pt Regular`**；刻度数字 / 图例 / 图内注释 **`6 pt Regular`**；绝对印刷硬下限 **`>= 5 pt`**（彻底杜绝 AI 默认 12–14 pt 粗笨大字）。 | `eureka-nature.mplstyle` 全局锁死字族与 `6–7 pt` 层级；Draw.io 画布若按 `2.0x` 放大绘制，字号严格按 `12–16 px` 锁定导出缩放比。 |
| **Rule 5** | **Sentence case 与 `Quantity (unit)` 语法**<br>*(Axis Label & Math Grammar)* | • **硬性要求**：坐标轴标题与图例统一用 **Sentence case**（仅首词首字母与专有名词/缩写如 `GPU`、`BLEU` 大写；严禁 `Inference Latency` 首字母全大写）。<br>• **单位与数学排版**：强制采用 **`Quantity (unit)`** 圆括号格式（如 `Inference latency (ms)`、`Accuracy (%)`；禁写 `Latency / ms`、`Latency, ms` 或裸符号 `t`）。数学变量用斜体（`$x_i$`、`$\lambda$`），单位与数字用正体（`$\mathrm{ms}$`），数值与单位间留薄空格 `\,`（`$5\,\mathrm{mm}$`）。<br>• **禁用角标偏移**：强制关闭 `ScalarFormatter` 轴角 `+1e3` 偏移记号（`useOffset=False`）。 | `eureka_viz.style_axes()` 自动设 `useOffset=False` 与 `MaxNLocator`；`lib-figure-lint.mjs` 抽检 Title Case 或斜杠单位报 `AXIS_LABEL_GRAMMAR_WARNING`。 |
| **Rule 6** | **开放 L 型坐标轴、朝外刻度与无网格净底**<br>*(Open Spines & Gridless)* | • **硬性要求**：**默认剥离顶部与右侧轴脊（Despine top & right）**，仅保留左、下两条 `#222222` 开放 L 型轴（热图/混淆矩阵/定性图像网格除外）；**主次刻度一律朝外（`direction='out'`，主刻度长 `2.5 pt`、宽 `0.5 pt`）**，不刺入数据区；**纯白 `#FFFFFF` 或透明净底，默认关闭背景网格线（`axes.grid = False`）**。<br>• **纠偏 SciencePlots**：显式修正 `SciencePlots` `nature.mplstyle` 继承的四面闭合黑框、朝内刻度及无 TeX 必崩的 `text.usetex=True`。仅宽幅精确读数图确需辅助时可显式开启 `0.4 pt #EAEAEA` 极淡水平线并置于最底层。 | `eureka-nature.mplstyle` 锁死 `axes.spines.top: False`、`axes.spines.right: False`、`xtick/ytick.direction: out`、`axes.grid: False`、`text.usetex: False`。 |
| **Rule 7** | **纤细精准三级线宽**<br>*(0.5–1.0 pt Strokes)* | • **硬性要求**：严守 Nature `0.25–1.0 pt` 精致线宽带：<br>  - **一级主线**（主数据曲线 / 主信息流箭头）：`1.0–1.1 pt`<br>  - **二级结构线**（坐标轴脊 / 刻度 / 误差棒 / 模块框描边）：`0.5–0.6 pt`<br>  - **三级辅助线**（基线参考虚线）：`0.6 pt`（特批淡网格 `0.4 pt`）<br>• **禁忌**：**硬禁 `< 0.25 pt` 发丝线（印刷消失）**与 **`> 1.8 pt` 粗笨线条**；全图同类信息流只用单一实心经典三角箭头，严禁混用箭头粗细或双头箭头表非双向流。 | `.mplstyle` 与 Draw.io 组件样式常量统一锁死；门禁扫描极端 `stroke-width` 越界。 |
| **Rule 8** | **Okabe-Ito 色盲安全板、三重编码与灰度双活**<br>*(CVD & B&W Dual Safe)* | • **硬性要求**：<br>  - **分类曲线/序列**：强制使用 **Okabe-Ito 8 色板**（`#000000`, `#E69F00`, `#56B4E9`, `#009E73`, `#F0E442`, `#0072B2`, `#D55E00`, `#CC79A7`）；胜出主方案（Ours/Champion）赋予高辨识主色（深海蓝 `#0072B2` 或朱砂橙 `#D55E00`），基线用克制色或中性灰，且**必须叠加「颜色 + 线型（`-, --, :, -.`）+ Marker 形状（`o, s, ^, D, v`，`ms=3 pt`）」三重编码**。<br>  - **架构图模块盒**：采用 **浅色 Tint 填充 + 同色相更深描边 + `#333333` 正文灰**（7 组标准配对如蓝 `#DAE8FC/#6C8EBF`、橙 `#FFE6CC/#D79B00`、绿 `#D5E8D4/#82B366`、紫 `#E1D5E7/#9673A6`、粉 `#F8CECC/#B85450`、黄 `#FFF2CC/#D6B656`、容器底板灰 `#F5F5F5/#999999` 置于 z-order 最底层；严禁纯黑 `#000000` 描浅填框）。<br>  - **连续/发散色图**：顺序用 `viridis` / `cividis`（可选 `batlow`），发散用 `RdBu_r` / `coolwarm`（可选 `vik`）并强制 `TwoSlopeNorm(vcenter=0)` 钉死零中点。<br>• **硬禁**：**严禁 `jet` / `rainbow` / `hsv`**、红绿语义对比、阴影（`shadow=1`）、渐变、3D 立体柱、手绘风（`sketch=1`）。每次出图自动生成 `*_gray.png` 供灰度可辨性检验。 | `lib-figure-lint.mjs` 拦截 `jet/rainbow/hsv`、`shadow=1`、`sketch=1`、缺失 `*_gray.png`（报 `FORBIDDEN_COLORMAP_OR_PALETTE` / `DRAWIO_CHARTJUNK_STYLE` / `MISSING_GRAYSCALE_PREVIEW`）。 |
| **Rule 9** | **小样本真实个体散点叠加**<br>*(Individual Data Points)* | • **硬性要求**：柱状图 Y 轴**必须从 `0` 起**（`ylim(bottom=0)`，严禁截断扭曲比例）；遵循 *Nature Methods* (*Kick the bar chart habit*, `nmeth.2837`)，当多随机种子/独立重复运行次数 **`3 <= n <= 15`** 时，柱状图与箱线/小提琴图**默认自动叠加半透明微抖动单次运行真实散点（jittered strip overlay）+ 误差棒**，严禁用光秃秃的均值柱掩盖小样本方差！`n > 15` 时用箱线（`1.5×IQR` whisker）或内嵌四分位小提琴图（`inner='quart'`）。 | `eureka_viz.plot_slices()` / `plot_ablation()` 传入原始 runs 数组且 `3 <= n <= 15` 时自动叠加个体散点层；柱图非零底报 `BAR_AXIS_TRUNCATION_FORBIDDEN`。 |
| **Rule 10** | **无框紧凑图例与同映射唯一共享**<br>*(Frameless Shared Legend)* | • **硬性要求**：`legend.frameon = False`（零边框、零灰底遮罩，`legend.numpoints = 1`）。`2–3` 条明显分离的曲线优先采用尾部直接文字标注；多面板图若各面板共享同一方法/类别映射（同一 `comparison_group`），全图**只允许保留唯一一份共享图例**置于面板网格外侧，严禁每格重复贴图例。 | `.mplstyle` 默认锁死 `legend.frameon: False`；`figure-contract.json` 通过 `legend: "shared:<group>"` 约束。 |
| **Rule 11** | **RGB 可编辑真矢量与零 `Type 3` 字体**<br>*(Editable Vector & Zero Type 3)* | • **硬性要求**：统一 **RGB 色彩空间**导出真矢量 **`.pdf` + `.svg`**（伴生 `600 dpi` `.png` 与 `*_gray.png`）。Matplotlib 强制锁死 **`pdf.fonttype = 42`**、**`ps.fonttype = 42`**（内嵌 TrueType Type 42 轮廓字体，**绝对零 `Type 3`**）以及 **`svg.fonttype = 'none'`**（保留可编辑可选中的 `<text>` 标签，严禁把文字全部转死为 `<path>` 曲线而违背 Nature 可编辑矢量规范）。<br>• **混合栅格化特例**：3D 曲面（`plot_surface`）或 `>= 10,000` 点散点/`pcolormesh` 仅对重数据层设 `rasterized=True`（配 `savefig(dpi=600)`），坐标轴、刻度、文字与 colorbar 必须保持 100% 纯矢量。 | `lib-figure-lint.mjs` 二进制扫描 `.pdf` 检出 `/Subtype /Type3` 报 `PDF_TYPE3_FONT_DETECTED`；扫描 `.svg` 检出全路径死字或空文件报 `SVG_NON_EDITABLE_OUTLINED_TEXT`。 |
| **Rule 12** | **伴生 Nature 体例自包含题注清单**<br>*(Caption Metadata Manifest)* | • **硬性要求**：所有不在图内展示的标题与统计说明统一结构化写入 `work/figures/<T>/export/figure-manifest.json`。每张图的题注必须符合 Nature 官方三段体例：<br>  1. **`**Brief declarative/titular title.**`**（粗体简明名词短语或客观陈述标题，严禁 `"showing the superiority of our method"` 等吹嘘句）；<br>  2. **`a, b,`** 按阅读顺序逐面板说明视觉编码与符号定义；<br>  3. **统计透明披露**：写明独立样本量/种子数 `n`、中心统计量（`mean` / `median`）、误差棒/置信带定义（`s.d.` / `95% CI` / `1.5×IQR`）、假设检验名称与单双侧 $p$ 值，以及任何自由尺度（`scale_exception`）或逐面板归一化的双重披露。 | `lib-figure-lint.mjs` 与 `stop-gate.mjs` 强制校验 `figure-manifest.json` 必填字段与禁吹嘘词（缺失报 `MISSING_CAPTION_MANIFEST`）。 |

---

## 三、双擎出版级科研绘图底座与 `viz-check` 静态门禁

### 3.1 定量数据图引擎：`eureka-nature.mplstyle` + `eureka_viz.py` + `plot_evolution.py` 兼容升级

#### 3.1.1 `plugin/skills/eureka-research-swarm/scripts/styles/eureka-nature.mplstyle`
- 零外部 TeX 依赖（`text.usetex : False`，`mathtext.fontset : dejavusans`），确保在无 TeXLive 的 Windows / macOS / Linux 容器中 100% 免崩运行。
- 预置 `89 mm × 67 mm`（单栏黄金紧凑比）默认 `figure.figsize`、`Helvetica, Arial, Liberation Sans, DejaVu Sans` 字体链、`font.size : 6.5`、`axes.labelsize : 7`、`xtick/ytick.labelsize : 6`、`legend.fontsize : 6`、`axes.spines.top : False`、`axes.spines.right : False`、`xtick/ytick.direction : out`、`axes.grid : False`、`axes.linewidth : 0.55`、`lines.linewidth : 1.0`、`lines.markersize : 3.0`、`legend.frameon : False`、`pdf.fonttype : 42`、`ps.fonttype : 42`、`svg.fonttype : none`、`savefig.dpi : 600` 及 Okabe-Ito `axes.prop_cycle`。

#### 3.1.2 `plugin/skills/eureka-research-swarm/scripts/eureka_viz.py`（7 类 CS 出版图配方库）
- **高内聚组件化函数契约**：所有图型函数严格遵循 **`def plot_<recipe>(ax, data, *, contract=None, style="nature", **kwargs) -> ax`**——只对外部传入的 `Axes` 作画并返回 `ax`，内部**绝不调用** `plt.subplots()`、`plt.show()` 或 `fig.savefig()`，既可单面板独立出图，又可零摩擦拼装进 `plt.subplots(sharex=..., sharey=...)`、`GridSpec`、`subplot_mosaic` 或 `fig.subfigures()`，天然保障同 `comparison_group` 多面板尺度 100% 对齐。
- **底座基础设施函数**：
  - `create_figure(width="single"|"1.5col"|"double", height_mm=None, nrows=1, ncols=1, *, style="nature", **subplot_kw) -> (fig, axes)`：精确按 `89 / 120 / 183 mm`（高度 `<= 170 mm`）创建 `layout='constrained'` 画布。
  - `add_panel_label(ax, label: str, *, style="nature")`：`--style nature` 下强制渲染 `8 pt Bold` 正体小写无括号 `a, b, c` 于左上外侧固定物理偏移锚点。
  - `style_axes(ax, *, xlabel=None, ylabel=None, despine=True, log_y=False, zero_bottom=False)`：统一关闭 `ScalarFormatter` offset（`useOffset=False`），控制刻度密度（`MaxNLocator(nbins=5)`）。
  - `export_publication_figure(fig, out_stem, *, preview_dir=None, dpi=600) -> dict`：原子导出真矢量 `.pdf` + `.svg` + `600 dpi` 彩色 `.png`，并按 ITU-R BT.709 亮度公式（$Y = 0.2126 R + 0.7152 G + 0.0722 B$）自动生成伴生灰度验证图 `*_gray.png`。
- **开箱内置 7 类 CS 全领域高频出版图原语**：
  1. **`plot_evolution`（多轮演化与收敛轨迹）**：主线三重编码 + `fill_between` 半透明误差置信带（`±1 SD` 或 `95% CI`，`alpha=0.18, lw=0`）+ 评测协议变更垂直断线 + `M0` 基线与 `Open-Source SOTA` 水平参考虚线 + 胜出点克制标注。
  2. **`plot_ablation`（单变量受控消融图）**：强制同组共享 Y 轴（`sharey=True`），清晰绘制 Full Model / Baseline 水平参考虚线，不变量置中性灰、被消融核心组件用 Okabe-Ito 主色高亮，自动标注相对净变化 `Δ`，并在 `3 <= n <= 15` 时叠加微抖动个体种子散点。
  3. **`plot_pareto`（精度—延迟/显存/算力 Pareto 前沿图）**：自动计算并绘制非支配 Pareto 最优包络折线/阶梯线，区分前沿解与被支配基线，支持双向误差十字（`xerr`, `yerr`）及防重叠直接文字尾标。
  4. **`plot_slices`（总体 vs 最弱长尾子群分组对比 / 分布图）**：`3 <= n <= 15` 时输出 Y 轴从 `0` 起的分组误差柱状图 + **半透明真实单次运行散点叠加（jittered strip）**；`n > 15` 时支持切换 `1.5×IQR` 箱线图或内嵌四分位线（`inner='quart'`）小提琴图。
  5. **`plot_heatmap`（行归一混淆矩阵 & 零中点发散热图）**：混淆矩阵锁死 `true=行(y), pred=列(x)` 按行归一化（对角线即各类 Recall）并按背景明度自动反白/反黑格内数值；发散差值矩阵强制 `TwoSlopeNorm(vcenter=0)` 居中对齐 `0`；必配带 `Quantity (unit)` 标签的细边框 `colorbar`。
  6. **`plot_ecdf`（系统尾延迟 ECDF & Dolan-Moré Performance Profile）**：`[0, 1]` 单调阶梯分布曲线，支持 `p50/p95/p99` 分位辅助标尺或性能比 $\tau$（`log2` 轴），严格区分 solver-dependent Performance Profile 与 solver-independent Data Profile，三重编码（颜色+线型）。
  7. **`plot_landscape3d`（3D 损失/基准地形 + 2D 等高线并排混合矢量图）**：左面板 `mplot3d` `plot_surface(..., rcount=N, ccount=N, linewidth=0, antialiased=True, rasterized=True)`（`computed_zorder=False`，`view_init(elev=35, azim=-60)`）+ 右面板 `contourf` 2D 填充等高线与全局最优点 `*` 标记 + `shrink=0.6` 标注 colorbar；表面层 `600 dpi` 栅格防 PDF 体积爆炸，轴/刻度/文字 100% 保持可检索矢量。
- **活模型计算图按需配方（写入 `03-python-data-plots.md`）**：收录 `torchview.draw_graph(..., device='meta')` 零显存导出 PyTorch 模型真矢量 PDF/SVG 的可选配方（仅在环境已装 `torchview` + `graphviz` 且课题需算子级计算图时按需调用，绝不作硬依赖）。

#### 3.1.3 `plot_evolution.py` 100% 向下兼容无损升级
- **接口与安全护栏 100% 兼容**：完整保留 `--cwd`、`--topic`、`--out-dir` / `--out`、`--series-json` / `--series`、`--json` 参数（新增可选 `--style nature` 默认值）、`EUREKA_DISABLE_MATPLOTLIB=1` 纯标准库 SVG 回退开关、`safe_inside()` 软链与越界拦截、`guard_out_dir()` 保护目录拦截（同步将 `work/visual-reviews` 加入禁写保护列表），以及 stdout 输出契约（`--json` 输出 `{"ok": true, "topicId": ..., "files": [...]}`，普通模式输出 `PLOT_EVOLUTION_OK: <svg_path>`）。
- **视觉质量一步升至 `Eureka-Nature-Baseline`**：
  - 纯标准库 SVG 分支：彻底删除旧版 `L75` 违规 `15px` 顶置粗体大标题与四面封闭灰框，升级为开放 L 型 `#222222` 坐标轴、朝外刻度线与完整 Y 轴数值刻度、`Quantity (unit)` 轴标、Okabe-Ito 深海蓝 `#0072B2` 主线 + `±1 SD` 半透明置信色带 + 朱砂橙 `#D55E00` SOTA / `#666666` M0 参考虚线。
  - Matplotlib 分支：直接委托 `eureka_viz.py` 输出 `89 mm / 183 mm` 原寸、零 `Type 3` 字体（`pdf.fonttype=42`）的 `.pdf` 与 `600 dpi` `.png`。

### 3.2 概念与系统架构矢量双通道：Draw.io Raw XML + Clean Academic SVG 跨平台三级无头渲染
- **工具职责硬边界**：凡概念总览（Teaser）、系统架构 Pipeline（单一主流向 `L->R` 或 `T->B`）、ISO 5807 算法控制流图（起止胶囊 `arcSize=40`、处理矩形、唯一多出口带 `Yes/No` 标签的判定菱形、配 `parallelogramPerimeter` 的 I/O 平行四边形）、手绘神经网络结构图（允许计算图 `B->T`；特征图采用 **2D 堆叠薄矩形 slab** 并在框外下方标 `H×W×C` 维度；重复模块画一次配 `#F5F5F5` 最底层圆角容器与外置纯文本 `N×`；逐元素相加/相乘用 `⊕`/`⊗` 小圆算子），**严禁用 Matplotlib 拼 patch**，一律走矢量架构双通道。
- **跨平台三级无头渲染管线（0 个人硬编码路径、0 崩溃保底）**：
  1. **Tier 1 — 本机 Draw.io CLI 动态寻址导出**：按序探测环境变量 `EUREKA_DRAWIO_BIN` $\rightarrow$ 系统 `PATH`（`drawio` / `draw.io`）$\rightarrow$ 操作系统标准安装目录动态探测（macOS `/Applications/draw.io.app/Contents/MacOS/draw.io`、Linux `/usr/bin/drawio` [无 `$DISPLAY` 时自动尝试 `xvfb-run -a drawio --no-sandbox --disable-gpu`]、Windows 通过 `process.env.ProgramFiles` / `process.env['ProgramFiles(x86)']` 动态拼接 `draw.io/draw.io.exe`——**源码与文档中绝对禁止出现任何 `C:\Users\...` 或 `D:\Program Files\...` 硬编码字面量**）。探测命中时直接导出 `--export --format pdf --crop -b 8` 真矢量 PDF、`--format svg --embed-svg-fonts` 矢量 SVG 与 `--format png --scale 3 --border 12` 高清预览（并转出 `*_gray.png`）。
  2. **Tier 2 — 无头算力机 Clean Academic SVG + 矢量 PDF 转换器回退**：当 Linux 服务器/容器未安装 Draw.io 时，`@res-visualizer` 同步产出标准未压缩可编辑 `.drawio` 源文件（供用户下载后二次微调）**以及**同网格坐标、同 Pale-Fill 配色的零依赖 **Clean Academic SVG（`.svg`）**；若本机存在 `rsvg-convert`、`inkscape` 或 Python `cairosvg`，自动无损转换为真矢量 `.pdf`。
  3. **Tier 3 — 纯净容器零依赖保底**：即便容器内无任何外部矢量转换器，仍保证 100% 落盘合规可编辑 `.drawio` + Nature 标准真矢量 `.svg`（门户与现代排版链原生可读）+ 预览 `.png` / `*_gray.png`，绝不因缺失桌面 GUI 导致结题崩溃。

### 3.3 纯 Node 零依赖静态门禁：`plugin/hooks/lib-figure-lint.mjs`（`research-ledger-cli.mjs viz-check`）
- **架构归属与行数天花板保护**：`lib-figure-lint.mjs` 放入 `FOUNDATION_HOOK_MODULES`，仅允许导入 `node:*` 与 `./lib-swarm-scope.mjs`（维持单向无环 `CYCLES: []`）。所有图表静态审计逻辑高内聚收拢于该模块，`stop-gate.mjs`（`<= 2100` 行上限）与 `lib-workspace-layout.mjs`（`<= 2500` 行上限）仅通过几行薄委托调用接入。
- **CLI 命令契约**：
  ```bash
  node "<plugin-root>/hooks/research-ledger-cli.mjs" viz-check [--topic <T>] [--dir <rel-or-abs-dir>] [--strict] [--json]
  ```
- **9 项毫秒级静态硬校验清单**：
  1. `PDF_TYPE3_FONT_DETECTED`：二进制扫描 `.pdf` 字节流，检出 `/Subtype /Type3`（或 `/Type3` 字体对象）立即阻断。
  2. `SVG_NON_EDITABLE_OUTLINED_TEXT` / `SVG_UNSAFE_CONTENT`：校验 `.svg` 非空、含有效 `viewBox`、含可编辑 `<text>` 节点（拒绝把全部标签转曲为死 `<path>` 且零 `<text>` 的伪可编辑图），并阻断 `<script>`、内联 `on*=` 事件与外部 `http(s)://` 资源引用。
  3. `IN_FIGURE_TITLE_FORBIDDEN`：扫描 `src/*.py`、`.drawio` 与 `.svg`，拦截 `suptitle(`、未标 `# facet-condition-ok` 的 `set_title(`、以及顶置 `"Figure 1:"` / `"Fig. 1:"` 标题文本块。
  4. `PANEL_LABEL_VIOLATION`：`--style nature` 下拦截带括号 `(a)/(b)` 面板标号、大写 `A/B` 面板标号，以及 `figure-contract.json` 中 `panels.length === 1` 却标注 `a` 的单图冗余标号。
  5. `DRAWIO_RESERVED_CELL_ID`：解析 `.drawio` 中所有 `mxCell id="..."`，精准拦截 `concat`、`constructor`、`length`、`name`、`prototype`、`toString`、`valueOf`、`hasOwnProperty`、`__proto__` 等 JS 原型保留名（规避 Draw.io `d.setId is not a function` 整图打不开崩溃坑）。
  6. `DRAWIO_CHARTJUNK_OR_COMPRESSED`：拦截 `compressed="true"`（base64 不可审计密文）、`shadow=1` / `shadow="1"`、`sketch=1` / `sketch="1"`、`glass=1`、非空 `gradientColor` 及 `mxGraphModel` 内违规 XML 注释 `<!-- -->`。
  7. `FORBIDDEN_COLORMAP_OR_PERSONAL_PATH`：扫描拦截 `jet` / `rainbow` / `hsv` 彩虹色图，以及任何硬编码个人/本机绝对路径（`C:\Users\...`、`/Users/...`、`/home/...`、`D:\Program Files\...`）。
  8. `MISSING_OR_INVALID_PANEL_CONTRACT`：校验 `contracts/figure-contract.json` 存在且同 `comparison_group` 面板的 `quantity`、`unit`、`transform`、`limits`、`category_order`、`encoding`、`statistics`（`summary`, `interval`, `n`）完全一致；若声明 `scale_exception`，强制核验图内与 `figure-manifest.json` 双重披露。
  9. `MISSING_CAPTION_MANIFEST_OR_GRAY_PREVIEW`：校验 `export/figure-manifest.json` 覆盖全部导出图、包含粗体首句标题 + 面板说明 + `n`/误差定义、不含违规宣传词（如 `superiority` / `dramatically better`），且每张图均存在非空 `*_gray.png` 灰度预览。

---

## 四、`Distill.pub × Nature` 学术观测台门户 UI 全部交互功能点规范

### 4.1 总体架构红线与视觉去模板味准则（Editorial Observatory Identity）
1. **四大工程底线 100% 保持**：
   - **零外部 CDN / 零运行时第三方前端包**：不引入 `@observablehq/plot`、D3、Chart.js 或 Google Fonts 外链，全部采用原生内联 SVG 引擎与离线安全字体栈。
   - **单 HTML 文件 `< 50ms` 离线秒开**：严控内联单图 `<= 512 KB`、总内联图体积 `<= 2 MB`（`MAX_INLINE_IMAGE_BYTES` / `MAX_TOTAL_FIGURES_BYTES`）。
   - **严格 CSP 与防 XSS 注入**：SVG 净化（`sanitizeSvgContent`）、原型链污染键剥离（`__proto__`, `constructor`, `prototype`）与密钥/个人主目录自动脱敏（`scrubPortalText`）100% 保留。
   - **单课题分享绝对隐私隔离**：`includeAllTopics: false` 时彻底抹除兄弟候选课题的 ID、标题与对比线索。
2. **`Distill.pub × Nature` 界面退隐与编辑部质感（吸收 `app-screens.md` 8 定律 + `impeccable` `Operate + Read` 模式）**：
   - **双主题精确色板**：
     - 浅色默认 **Archival Warm Paper**：`#FAF9F6` 典藏暖纸底 + `#FFFFFF` 纯净图表画布 + `#18181B` 石墨主墨色 + `#52525B` 次级说明墨色 + `1px #E4E4E7` 极细分割线（**零卡片阴影**）。
     - 深色观测 **Deep Observatory**：`#090D16` 深空底 + `#0F1624` 画布层 + `#F4F4F5` 高对比墨色 + `1px #1E293B` 细线。
   - **全屏彩色墨水预算 `<= 4%`（Colour goes on data, not chrome）**：导航栏、按钮、标签胶囊一律退隐为中性石墨/纸灰阶；高饱和色彩严留给 **Okabe-Ito 实验数据序列**与核心实证印章。
   - **字体三明治体系**：课题大标题与章节标题采用学术衬线栈（`"Source Serif 4", Charter, "Bitstream Charter", Georgia, "Noto Serif CJK SC", serif`）；交互控件采用干净无衬线栈；**一切实验指标、误差、轮次编号、哈希与表格数值强制开启 `font-variant-numeric: tabular-nums` 等宽数字对齐**。
   - **去 AI 模板味三刀**：① 砍掉 7 层套娃细框白卡片，改用水平通栏细分割线与呼吸留白组织章节；② 废除廉价纯色方块字母 `"E"` 图标，替换为极简几何矢量科研观测徽标；③ 清退满屏 `🏆/❌/⚠️` Emoji，首屏 KPI 改为**无框杂志级大字指标带（KPIs are type, not tiles）**。
   - **导师打印洁净样式（`@media print`）**：一键浏览器打印/存 PDF 时自动强制切换暖白纸底白底黑字、隐藏顶部筛选栏/灯箱开关等交互壳、展开核心三线表与主图并避免跨页断图（`break-inside: avoid`）。

### 4.2 四大核心交互可视化与表格功能点验收清单（100% 必达）

#### 功能点 1：演化主画布升级（`Evolution Trajectory Observatory`）
| 子功能 | 交互行为与渲染细节 | 边界与降级处理（Zero Silent Failures） |
| :--- | :--- | :--- |
| **① `±1 SD` 半透明置信带**<br>*(Confidence Ribbon)* | 当轮次记录含有效 `std > 0` 时，沿胜出主干轨迹自动渲染 `primaryMetric ± std` 半透明 Okabe-Ito 置信色带（`<path>` / `<polygon>`，`fill-opacity: 0.16`，`stroke: none`），叠加各节点垂直误差须线。 | `std === null` 或 `std === 0`（如单次确定性评测）时不画伪色带，仅渲染精确均值轨迹并在图注如实标明单次运行。 |
| **② 祖先血缘链点亮高亮**<br>*(Ancestor Lineage Highlight)* | 鼠标悬停（Hover）或点击（Click 锁定/再点解除）任意尝试节点 `rXX-bY` 时，沿 `parent`（及 `donors[]` 互补供体、`dataParent` 数据管线父代）向回追溯至 `R0`，**高亮整条祖先血缘连线与祖先节点（`opacity: 1.0`，加粗连线与脉冲外环）**，其余无关旁支自动退隐至 `opacity: 0.18`。 | 若旧工作区某历史节点缺失 `parent` 字段，优雅回退锚定至 `R0` 或前一胜出轮，绝不抛空指针或死循环（内置 `visited` 集合防环）。 |
| **③ 线性 / 对数轴一键切换**<br>*(Linear / Log Scale Toggle)* | 画布右上角提供 `Linear \| Log10` 分段开关。切换 `Log10` 时按 $\log_{10}(y)$ 重映射纵轴与 `M0`/`SOTA` 参考线，并生成规范 `10^k` 或对数主刻度。 | **非正数安全守卫**：当数据序列或误差下界含 `<= 0` 值（如负收益或零误差）时，`Log10` 自动采用对称对数 `symlog` 或禁用纯对数并给出清晰提示气泡（`"Contains ≤ 0 values; using linear/symlog scale"`），杜绝 `NaN` / `-Infinity` 崩坏 SVG 坐标！ |
| **④ 淘汰分支显隐开关**<br>*(Pruned Branches Toggle)* | 提供 `显示全部探索分支 / 仅看晋级主干`（`Show Pruned \| Trunk Only`）一键开关：开启时完整展示 `PRUNED`、`DEAD_END`、`COMPLEMENTARY` 分支点位与裁剪原因；关闭时收拢至清爽胜出主干轨迹。 | 课题仅有主干节点（无淘汰旁支）时开关显示计数 `(0)` 并保持幂等可用。 |
| **⑤ 一键无损导出 Nature 净版 `.svg`**<br>*(Lossless Nature `.svg` Export)* | 点击 `导出 Nature .svg`（`Export Nature .svg`）按钮，在前端直接序列化生成一张**严格符合 `Eureka-Nature-Baseline` 的独立纯净 `.svg` 文件**（纯白/透明净底、**自动剥离一切网页交互按钮与图内标题**、`89 mm` 或 `183 mm` 标准物理尺寸、开放 L 型 `#222222` 坐标轴、朝外刻度、Helvetica/Arial 可编辑 `<text>`、Okabe-Ito 配色 + 线型 + Marker 三重编码），触发浏览器无损下载 `<topicId>_evolution_nature.svg`。 | `0` 轮空课题时按钮置灰并提示 `"待首个实验轮次完成后可导出"`，不导出空白坏文件。 |

#### 功能点 2：`domain_insights.json` 四图型原生 SVG 渲染引擎
彻底重写原 `renderInsightMiniSvg`（仅能画单列粗横条），升级 `lib-portal-collector.mjs` 与 `lib-portal-renderer.mjs` 完整支持 **4 类学术微图**（同时对旧版 `"type": "bar" | "line"` 100% 向下兼容映射）：

1. **多序列分组误差柱状图（`type: "grouped_bar"`）**：
   - 支持 `labels[]` × 多 `series[{ name, values[], stds[], runs[] }]`；Y 轴强制从 `0` 起（若含负值则显式绘制 `y = 0` 实基准轴）；采用 Okabe-Ito 定性色区分序列（Ours 高亮主色，基线克制灰蓝），绘制工字型 `±SD` 误差棒；若提供小样本 `runs`（`3 <= n <= 15`）同步叠加微抖动真实散点；顶置无框共享图例。
2. **单变量消融净增减瀑布图（`type: "ablation_waterfall"`）**：
   - 展示从 `Baseline (M0)` 到 `Full Champion`（或逐个剥离组件 `- w/o X`）的阶梯累积/剥离净贡献：绘制虚线连接阶梯与首尾基准锚线，正向净增益块用深海蓝 `#0072B2`、负向退化块用朱砂橙 `#D55E00`、基准总柱用石墨色 `#3F3F46`，每级柱顶/底直接标注带正负号的 `tabular-nums` `Δ` 值。
3. **精度—开销 Pareto 前沿散点图（`type: "pareto_scatter"`）**：
   - 支持每点 `{ label, x, y, xStd, yStd, isHighlight }`（`x` 为延迟/显存/参数量/FLOPs，`y` 为主指标，自动按 `xLowerIsBetter: true` 与 `higherIsBetter` 判定支配方向）；前端自动求解并绘制 **Pareto 最优前沿包络虚线/阶梯线**，为 Ours/前沿点赋予高亮双环或星标，支持双向误差十字与防重叠标签微调。
4. **水平棒棒糖对比图（`type: "lollipop"`，单序列旧 `"bar"` 默认升级体验）**：
   - 以 `1.2px` 纤细水平茎线 + `3.5px` 实心圆点替代笨重粗黑横条（大幅提升 Tufte Data-Ink Ratio），支持水平 `±SD` 误差须线、基线垂直参考虚线、高亮胜出项（`#0072B2`）与右侧右对齐 `tabular-nums` 精确读数。

#### 功能点 3：Booktabs 学术三线表 + `2px` 微缩数据条 + 单行/双行 `\multirow` LaTeX 一键切换
- **Booktabs 纯净排版**：表头顶线 `1.5px solid`、表头底线 `1px solid`、表尾底线 `1.5px solid`，**零竖线、零斑马纹底色**；首列方法/场景左对齐，全部数值列右对齐（`tabular-nums`）；按列方向（`higherIsBetter` / `lowerIsBetter`）自动将最优值**加粗**、次优值加细下划线，支持点击列头排序。
- **`2px` 微缩量级条（Micro Magnitude Bar）**：在主指标数值单元格底部内衬一条高仅 **`2px`**、不抢文字对比度的极淡比例色条（胜出项用淡化主色，其余用淡中性灰），一眼扫出量级差距且不产生后台进度条廉价感。
- **`Copy LaTeX` 单行 / 双行 `\multirow` 双模式切换器**：
  - 在每个实验表右上角提供 **`LaTeX 格式：[单行 Mean±Std | 双行 Mean/Std (\multirow)]`** 切换开关 + `复制 LaTeX (Copy LaTeX)` 按钮：
  - **模式 A（单行紧凑制 `Mean ± Std`）**：输出标准 `booktabs` 代码，单元格形如 `\textbf{84.20} \pm 0.31`（解析 `"84.20 ± 0.31"` 或 `84.20 (0.31)`）。
  - **模式 B（双行 `\multirow` 制，源自 `paper-figure-table.skill.md` §3 L75-106）**：自动引入 `Stat.` 列，每个方法/场景用 `\multirow{2}{*}{<Name>}` 拆为 `Mean` 与 `Std` 两行，**最优值仅在 `Mean` 行加粗（`\textbf{...}`），`Std` 行保持普通字重绝不加粗**，逻辑组之间自动插入 `\addlinespace`，并在注释头提示 `% Requires: \usepackage{booktabs,multirow}`。当某表不含标准差时，优雅退化为单行净值并提示。

#### 功能点 4：审图灯箱（Figure Inspector Lightbox）
点击任意科研配图卡片打开全屏高对比学术审图灯箱，必须完整包含以下 4 项能力：
1. **一键黑白打印灰度模拟开关（`B&W Print Check`）**：
   - 灯箱顶部显眼提供 `彩色原图 (Color) | 黑白打印检查 (B&W Print Check)` 切换按钮。
   - 开启时：若采集器已关联伴生 `*_gray.png` 则零失真展示实算灰度图，否则立即对矢量 SVG / PNG 施加标准亮度灰度滤镜（`filter: grayscale(100%)`），让作者在投稿前 1 秒验证去色后曲线、柱块与架构模块是否依然层次分明。
2. **多格式同源分组下载栏（`.pdf / .svg / .png / .drawio`）**：
   - `lib-portal-collector.mjs` 自动将同前缀图源（如 `fig1_architecture.{pdf,svg,png,drawio}`，覆盖 `paper-kit/results/figures/` 与 `work/figures/<T>/export/`）聚合为同一逻辑图项（Figure Bundle）。
   - 灯箱提供分格式下载胶囊按钮：已内联的 `.svg` / `.png`（及体积合规的 `.drawio` / `.pdf`）支持一键离线 Blob 下载；超出单文件内联上限的大体积 `.pdf` 显示精确文件大小与相对工作区路径一键复制。
3. **Nature 体例 `\caption` 预览与一键复制（`Copy \caption`）**：
   - 读取并展示 `figure-manifest.json` 中对应的 Nature 体例题注（粗体标题首句 + `a, b,` 面板说明 + `n`/误差定义），提供 `复制纯文本题注` 与 `复制 LaTeX \begin{figure}...\caption{...}\label{fig:...}\end{figure}` 两个快捷按钮。
4. **视觉盲审印章联动**：若 `work/visual-reviews/` 已有 `@res-art-critic` 结论，在灯箱角标展示最新 `ART_VERDICT` 状态徽章（如 `ART_VERDICT: PASS`）。

---

## 五、全链路异常与边界救援矩阵（CEO Zero-Silent-Failure Rescue Map）

| 流程 / 模块 | 异常触发场景（Nil / Empty / Upstream Error） | 确定性拦截 / 降级处理器 | 用户与下游可见结果 | 必测回归点 |
| :--- | :--- | :--- | :--- | :--- |
| **Matplotlib 导出** | 宿主未装 TeXLive / `dvipng`，或缺少商业 Helvetica 字体 | `eureka-nature.mplstyle` 锁死 `text.usetex: False`，字族自动沿 `Helvetica -> Arial -> Liberation Sans -> DejaVu Sans` 无缝回退，内置 `mathtext` 渲染公式 | 0 崩溃产出真矢量 `Type 42` PDF + 可编辑 `<text>` SVG | `tests/eureka-v30-nature-viz-engine.test.mjs` |
| **Draw.io 无头导出** | Linux 算力容器无桌面 Draw.io，也无 `rsvg-convert` | 三级无头降级：Tier 1 探测未命中 $\rightarrow$ Tier 2/3 输出标准未压缩 `.drawio` + 同网格 Clean Academic `.svg` + 预览 `.png`/`_gray.png` | 100% 交付可编辑矢量源与门户可渲染 SVG，明确日志记录降级层级 | 无 Draw.io 模拟环境单测 |
| **Draw.io XML 解析** | LLM 误写 `id="concat"` 或 `id="length"` 导致 Draw.io 报 `d.setId is not a function` | `lib-figure-lint.mjs` (`viz-check`) 静态扫描拦截 `DRAWIO_RESERVED_CELL_ID`，`stop-gate.mjs` 拒绝 `@res-visualizer` 交卷并提示改名（如 `node_concat`） | 坏文件绝不流入盲审与 `paper-kit/` | `tests/eureka-v30-roles-and-lint.test.mjs` |
| **盲审双岗隔离** | `@res-art-critic` 试图偷改 `work/figures/**`，或写进 `work/reviews/**` 冒充终审 | `lib-workspace-policy.mjs` + `pre-tool-write.mjs` `readonly: true` 内核硬拒；`stop-gate.mjs` 分别独立校验 `work/visual-reviews/**` 与 `work/reviews/**` | 越权写立即 `BLOCKED`，科学终审与视觉盲审零串扰 | 双沙箱越权写阻断测试 |
| **演化图对数轴切换** | 实验指标含 `0` 或负数（如相对增益 `-2.4%`）时用户点 `Log10` | 前端检测 `minVal <= 0`，自动启用保号 `symlog` 变换或温和锁定并弹出无损提示，不执行裸 `Math.log10(<=0)` | SVG 坐标永不出现 `NaN` / `-Infinity`，界面丝滑响应 | `tests/eureka-v30-portal-observatory.test.mjs` |
| **三线表双行 LaTeX** | 某张补充表只有点估计数值、无 `± std` 列或括号标准差 | 双行 `\multirow` 导出器逐格解析：有 `mean ± std` 拆两行，纯点估计行 `Std` 行填 `—`（或全表无 `std` 时自动提示并输出单行 `booktabs`） | 复制出的 LaTeX 100% 可直接通过 `pdflatex` 编译，零断列 | 双模式 LaTeX 语法断言测试 |
| **旧版工作区兼容** | 打开 `v2.6 ~ v2.9.1` 历史课题（无 `work/figures/`、旧 `domain_insights.json` `type: "bar"`） | 采集器对缺失目录静默返回空集；旧 `type: "bar"` 单序列自动映射至精致 `lollipop`、多序列映射至 `grouped_bar` | 历史课题零迁移成本直享新观测台 UI | 旧 fixture 回归测试 |

---

## 六、第六章参考资料实读核验与取舍对照表（Reference Audit & Disposition Ledger）

> [!IMPORTANT]
> **零个人路径硬红线（Path-Hygiene Mandate）**：本章所列 `G:\vscode\FlowCopilot\...`、`C:\Users\...` 等路径仅作为本次 PRD 编制的**外部参考溯源审计记录**。在写入 `plugin/**`、`scripts/**`、`tests/**`、`examples/**`、`ARCHITECTURE.md` 及运行时产物的任何代码、配置、测试与技能手册中，**严禁出现任何 `C:\Users\...`、`/Users/...`、`/home/...`、`D:\Program Files\...` 或外部工作区私有路径**！`validate-plugin.mjs` 与 `lib-figure-lint.mjs` 必须对此执行自动化扫描阻断。

### 6.1 本地参考技能文件逐行实读核验与取舍台账（`@pm-ceo` 已亲自 `read_file` 逐段核实）

| 实读参考文件（总行数） | 亲自 `read_file` 核验的行号与核心条款 | 吸收进 Eureka `v3.0` PRD 的精华条款 | 明确纠偏、改写或剔除的糟粕 / 下游耦合项 | Eureka `v3.0` 落地模块 |
| :--- | :--- | :--- | :--- | :--- |
| **`figure-design-standard.skill.md`**<br>*(共 1,705 行 · L1-1705 全量实读)* | • **L17-38 (§0)**：WHAT/WHY 定位与多面板先签 `panel contract` 再画铁律<br>• **L47-162 (§1)**：6 条铁律（Clarity>art、Vector-first、Unify、一义一色、自解释、B&W 双活）；Nature `89/183 mm`（主刊页 `90/180 mm`）栏宽、深 `<=170 mm`、强制 RGB、`5–7 pt` Helvetica/Arial、`8 pt bold` 正体小写 `a, b, c`、禁 outline 文字、禁 PDF `Type 3`<br>• **L174-373 (§2)**：四问配色决策树；Okabe-Ito 8 色精确 HEX（L199-209：`#000000 #E69F00 #56B4E9 #009E73 #F0E442 #0072B2 #D55E00 #CC79A7`）；Transformer 实测 7 组浅填+同色相深描 HEX（L285-294）；`#333333` 正文灰；禁红绿与 `jet/rainbow` 三罪（L327-337）<br>• **L389-566 (§3)**：`1.0 / 0.5 / 0.5 pt` 三级线宽、禁 `<0.25 pt` 发丝线、单一实心三角箭头、变量斜体/单位正体/`Quantity (unit)`、三重编码、禁 6 类 chartjunk（渐变/阴影/3D/手绘/网纹/暗网格）<br>• **L579-873 (§4–§5)**：`box+框外维度`、2D 堆叠薄矩形 slab 优于 3D cube（通道厚度不按比例）、`⊕/⊗` 小圆算子、重复块画一次标 `N×`、`#F5F5F5` 浅灰圆角容器置 z-order 最底、模块名与正文 1:1 一致<br>• **L886-1174 (§6)**：单一主流向（`L->R` / `T->B`，计算图特例 `B->T`）、隐形网格对齐、`comparison_group` 与 `panel contract` YAML 13 字段（L978-993）、自由尺度 `scale_exception` 图内+题注双重披露（L1045-1056）<br>• **L1187-1450 (§7)**：16 类图选型与红线（柱从 0、箱线 `1.5×IQR`、t-SNE/UMAP 去刻度报超参、混淆矩阵 `true=行/pred=列` 按行归一、Performance vs Data Profile 区分、消融共享 Y 轴标 `Δ`）<br>• **L1474-1687 (§8)**：L1476-1481 **图内禁嵌标题（标题只放 `\caption`）**、L1482-1494 Nature 题注三段式与禁吹嘘句、L1562-1573 全小写无空格 `figN_descriptive.pdf` 命名、L1610-1622 Nature `8 pt bold` 小写 `a, b, c` | 1. 完整提炼为第二章 **`Eureka-Nature-Baseline` 12 条硬规则**；<br>2. 将 §6.6 `panel contract` 实例化为 `@res-visualizer` 必签的 `contracts/figure-contract.json`；<br>3. 精确采纳 L199-209 Okabe-Ito 8 色与 L285-294 浅填深描 7 组 HEX；<br>4. 将 16 类图定量红线编码入 `eureka_viz.py` 7 大原语与 `lib-figure-lint.mjs`。 | 1. **收敛多刊冲突分叉**：剔除首版出图时对 Science (`5.7 cm` / 大写 `A`)、IEEE (`(a)` 置底 / Times 字体)、Cell (`85 mm` / Arial only)、PNAS (斜体 `A`) 的多头摇摆，统一锁定 `--style nature` 默认值；<br>2. **剔除未逐位核实近似色值**：跳过原文 L252/L266 自注未核对 Zenodo 原表的 Crameri 端点近似 HEX，改由 Matplotlib 内置精确 `viridis/cividis/RdBu_r`（或已装 `cmcrameri` 原表）直出；<br>3. **剥离下游 LaTeX 正文交叉引用语法**（L1532-1560 `Figure~\ref{}`），留归论文排版阶段。 | 第二章 12 条硬标准、`01-nature-figure-standard.md`、`eureka-nature.mplstyle`、`lib-figure-lint.mjs`、`art-critic/SKILL.md` |
| **`paper-figure-table.skill.md`**<br>*(共 538 行 · L1-538 全量实读)* | • **L75-106 (§3)**：`booktabs` `\toprule/\midrule/\bottomrule` 零竖线三线表；**均值与标准差采用 `Mean / Std` 两行 `\multirow{2}{*}{...}` + `Stat.` 列制**，最优值仅在 `Mean` 行 `\textbf{}` 加粗，块间 `\addlinespace` 分隔，SD/SE/CI 严格按实命名<br>• **L321-333 (§7.1)**：研究问题 $\to$ 图型选择映射表（收敛速度/分布稳健性/预算达标 ECDF/排序热图/消融轨迹），全文 CD 图 `<= 2` 张<br>• **L352-357 (§8)**：所有图表与正文、公式、伪代码逐项核对符号、上下标、模块名、指标方向；不一致必须回改图源重导出 | 1. 第四章门户三线表 `Copy LaTeX` 原生新增 **双行 `Mean / Std` (`\multirow` + `Stat.` 列) 与单行 `Mean ± Std` 一键切换**；<br>2. 将 §7.1 研究问题到图型映射融入 `@res-visualizer` 选型指南；<br>3. 将 §8 图—文—码符号与数值 1:1 核对写入 `@res-reviewer` 终审职责。 | **明确剔除 ~75% 下游 LaTeX 宏包耦合与演化计算专属条款**：<br>1. 剔除 L26-73 (§0.5–§2) 与 L394-517 (§10–§11) 的 Elsevier CAS `[pos=htbp]` / `\cormark` / `\ead` 署名块、IEEEtran `\thanks`、`\FloatBarrier` 浮动栏栅；<br>2. 剔除 L108-215 (§4) `sidewaystable` / `longtable` / `pdflscape` 跨页长表排版；<br>3. **彻底剔除 L217-316 (§5–§6) `CEC2017` / `CEC2022` / `JADE` / `SHADE` / `L-SHADE` 群智能专属套件与附录逐函数横排条款**，保持 CS 全学科通用性！ | `lib-portal-renderer.mjs`（双模 LaTeX 导出器）、`reviewer/SKILL.md` |
| **`drawio-figures.skill.md`**<br>*(共 692 行 · L1-692 全量实读)* | • **L33, L541, L583, L620**：写死本机路径 `D:\Program Files\draw.io\draw.io.exe`<br>• **L43-70 (§1)**：手写 Raw XML 像素级控制，禁点 `Arrange -> Layout` 重写坐标<br>• **L115-142 (§3)**：`compressed="false"` 明文 `mxGraphModel`、`shadow="0"`、`id="0"`/`id="1"` 固定根层<br>• **L149-266 (§4–§5)**：Style 速查、`parallelogramPerimeter` 防悬空、HTML 实体转义 `&lt;sub&gt;`（规避 L396 CLI MathJax SVG 丢公式 bug）、禁 XML 注释<br>• **L286-398 (§6–§7)**：`exitX/entryX` 固定边界连接点 + `orthogonalEdgeStyle`、`swimlane` 子节点相对坐标、L367 CLI 忽略 `visible=0` 须真删草稿层陷阱<br>• **L457-532 (§9)**：Pipeline（L458 含违规 `y:0-40` 标题区）、L481-485 2D 堆叠薄矩形特征图 XML、L498-511 ISO 5807 形状映射、L524 多面板等分公式 `panelW=(W-2m-(n-1)g)/n`（L526 写了 `(a)(b)(c)`）<br>• **L539-682 (§10–§13)**：导 PNG 读图改 XML 闭环、`--crop` 矢量 PDF、**L648-650 禁 `concat/constructor/length/name` 等 JS 原型名作 `mxCell id` 防 `d.setId is not a function` 崩盘** | 1. 概念架构/流程/手绘 NN 图划归 Draw.io XML + Clean Academic SVG 双通道；<br>2. 吸收 `compressed="false"`、`shadow="0"`、固定连接点、HTML 转义上下标、2D 薄矩形 slab XML 与多面板等分公式；<br>3. 将 **L648-650 JS 保留字 `mxCell id` 防崩红线**直接编码进 `lib-figure-lint.mjs` (`DRAWIO_RESERVED_CELL_ID`)！ | 1. **彻底清剿硬编码个人路径**：严禁将 L33/L541/L583/L620 的 `D:\Program Files\draw.io\draw.io.exe` 带入仓库，改为跨平台动态寻址 + 无头服务器 Clean Academic SVG 三级回退；<br>2. **纠偏顶置标题与括号标号**：砍掉 L458 预留的 `y:0-40` 顶部标题区，并将 L526 `(a)(b)(c)` 统一纠偏为 Nature `8 pt bold` 无括号小写 `a, b, c`。 | `02-drawio-svg-architecture.md`、`lib-figure-lint.mjs`、`visualizer/SKILL.md` |
| **`python-figures.skill.md`**<br>*(共 2,288 行 · 核心区间全量实读)* | • **L61-143 (§1)**：Python vs Draw.io 职责第一刀；L128 Plotly WebGL/3D 导出退化为内嵌位图陷阱<br>• **L165-427 (§2)**：`MM = 1/25.4` `figsize` 锁印刷物理英寸、L190 SciencePlots 默认 `text.usetex=True` 无 LaTeX 崩溃坑、`savefig.dpi=600`、`layout='constrained'`（禁混用 `tight_layout()`）、**L357-365 `pdf.fonttype=42` / `ps.fonttype=42` / `svg.fonttype='none'`**<br>• **L721-1200 (§4–§6)**：`def plot_x(ax, data, ...) -> ax` 纯 Axes 组件契约（L721-746）、`ScalarFormatter(useOffset=False)`（L784-786）、Seaborn v0.13 `inner='quart'`（L1048/L1081）、`SubFigure`（L1115-1124）；注意 L300/L1110/L1120 含 `set_title`/`suptitle('(a)...')`<br>• **L1794-2266 (§8–§11)**：L1794-1805 `torchview` `device='meta'` 零显存导矢量 PDF/SVG；L1852-1960 3D `plot_surface(..., rasterized=True)` 混合矢量+栅格导出（L1948/L1955/L2105 含 `set_title`）；L2035-2202 `pdffonts` Type 3 核验 | 1. 浓缩沉淀为开箱即用的 **`eureka_viz.py` + `eureka-nature.mplstyle`**；<br>2. 100% 采纳 `def plot_*(ax)` 纯组件签名、`pdf/ps.fonttype=42`、`svg.fonttype='none'`、`useOffset=False`、3D/重散点局部 `rasterized=True` 保矢量轴字；<br>3. 在 `03-python-data-plots.md` 收录 `torchview` (`device='meta'`) 可选活模型导图配方。 | 1. **纠偏示例中的违规图内标题与括号标号**：彻底剔除原文 L300、L1110、L1120、L1948、L1955、L2105 代码中的 `set_title` 与 `suptitle('(a) Module A')`，改用 `add_panel_label(ax, 'a')` 无括号小写标号；<br>2. **剥离重型脆弱第三方依赖**：不引入 Kaleido+Chrome、Bokeh+Selenium、Mayavi/VTK、Orange3 或停更的 `tikzplotlib`，确保纯 Python + Matplotlib 100% 跑通。 | `eureka_viz.py`、`eureka-nature.mplstyle`、`plot_evolution.py`、`03-python-data-plots.md` |
| **`design-taste-frontend/references/app-screens.md`** & **`impeccable/SKILL.md`**<br>*(实读 L1-120 & L1-80)* | • **`app-screens.md` L17-32**：23 款真实产品界面像素实测 8 定律（① 色彩归数据不归壳 `~3%, <=5%`；② `KPIs are type, not tiles` 禁圆底图标与迷你火柴图；③ 平面无阴影 `1px` 分割；④ 无巨型 Hero 标题；⑤ 图表极简零冗余框；⑥ 导航退隐；⑦ 表格靠线条与右对齐数字、零斑马纹；⑧ 诚实空/零状态）<br>• **`app-screens.md` L56-83**：赋予产品专属面孔，**严禁黑/彩色方块配单字母 Logo**，主数据序列赋予核心主色<br>• **`impeccable/SKILL.md` L12, L30-40**：`Operate` + `Read` 模式以精准与克制压倒装饰表达，让科研产物本身领衔首屏 | 1. 全量转化为第四章学术观测台 UI 设计准则：暖白纸感底 `#FAF9F6` / 深空底 `#090D16`、彩色墨水 `<= 4%` 严留给 Okabe-Ito 实验数据；<br>2. 首屏 KPI 改为无框杂志级大字指标带；<br>3. 替换廉价方块 `"E"` Logo、砍掉 7 层套娃卡片与斑马纹表格。 | 不引入外部有头浏览器截图检查脚本（`draw.mjs` / `inspect.mjs` 需外部 Chromium 进程），将其视觉测量铁律直接内化为 `lib-portal-renderer.mjs` 的零依赖 CSS Tokens 与原生内联 SVG 引擎。 | `DESIGN.md`（供 `@ux-designer` 深化）、`lib-portal-renderer.mjs` |

### 6.2 外部开源项目与 *Nature* 一手规范溯源映射表

| 溯源类别 | 权威项目 / 官方规范 | 核心吸收机制 | 明确规避 / 纠偏项 | Eureka `v3.0` 落点 |
| :--- | :--- | :--- | :--- | :--- |
| **双岗制图对抗** | **Google Research `PaperBanana` (`PaperVizAgent`)** | `Contract -> Visualizer -> Blind Critic` 职责物理拆解，杜绝自画自审放行瑕疵 | 不依赖外部闭源生图 API 或在线检索库，坚持离线零成本确定性真矢量输出 | `@res-visualizer` $\leftrightarrow$ `@res-art-critic`、`stop-gate.mjs` |
| **多模态读图闭环** | **THUNLP `MatPlotAgent`** *(ACL 2024)* | 代码出矢量同时导高清 PNG，由 VLM 多模态直视挑刺改码重绘（`<= 3`-strike） | 禁止裸脚本自由发挥样式，强制垫入 `eureka-nature.mplstyle` 基座 | `visualizer/SKILL.md`、`art-critic/SKILL.md` |
| **可编辑矢量架构** | **ResearAI `AutoFigure-Edit`** *(ICLR)* | 系统架构图产出语义分层 `.drawio` XML 与 Clean `.svg`，支持学者无损二次编辑 | 不挂载重型 Web 画布服务端，保持纯 CLI 轻量化 | `02-drawio-svg-architecture.md`、`lib-figure-lint.mjs` |
| **薄技能模块化** | **K-Dense-AI `scientific-agent-skills`** | `64..84` 行薄 `SKILL.md` + `references/visual-design/` 速查卡 + Python 原语脚本分层 | 剔除生物/化学专属包，聚焦 CS 六大学科方向 | `plugin/skills/eureka-research-swarm*/` |
| **期刊样式表纠偏** | **`garrettj403/SciencePlots`** | 借鉴 `7–8 pt` 字号层级、`0.5/1.0 pt` 线宽比与无框图例 | **纠偏 `text.usetex=True` 崩溃坑与四面闭合黑框**，按 Nature 原典改为开放 L 型轴 + 朝外刻度 | `eureka-nature.mplstyle` |
| **顶刊一手标准** | **Springer Nature Formatting & Artwork Guide + *Nat. Methods* Points of View** (`nmeth.1618`, `nmeth.2659`, `nmeth.2837`) | 第二章全部 12 条硬指标源头（禁图内标题、`a, b, c`、`89/183 mm`、Okabe-Ito、`3<=n<=15` 叠散点、题注披露 `n`/误差） | 不强制专有商业 `.ai` 格式，采用跨平台通用 `.pdf + .svg + .drawio` | 第二章 & 第三章全链路 |
| **感知均匀色阶** | **Fabio Crameri *Scientific Colour Maps*** (`10.1038/s41467-020-19160-7`) | 封杀 `jet/rainbow` 伪边界失真；顺序用 `viridis/cividis`，发散钉死 `0` 中点 | 不强求必装 `cmcrameri` 包，未安装时无缝采用 Matplotlib 内置同级感知均匀色图 | `eureka_viz.py`、`lib-figure-lint.mjs` |
| **可探索学术门户** | **`Distill.pub` & `Observable Plot`** | 学术衬线标题 + `tabular-nums` 等宽实验数 + 暖纸净底 + 置信带 + 一键导出净版 `.svg` | 零 CDN / 零 npm 外部脚本，纯原生内联 SVG 实现同级质感并严守离线 CSP | `lib-portal-renderer.mjs` |

---

## 七、Wave 1 ~ Wave 3 跨岗位验收总闸门（Definition of Done）

1. **角色与薄技能门禁（`@be-dev-2` 负责，`validate-plugin.mjs` 强验）**：
   - `17` 个内置专家角色在 `lib-swarm-scope.mjs`、`lib-workspace-policy.mjs`、`stop-gate.mjs`、`lib-workspace-layout.mjs`、`host-adapters.mjs`、`validate-plugin.mjs`、`examples/swarm-ownership.example.json`、`ARCHITECTURE.md`、`plugin/plugin.json`（版本号升至 `3.0.0`）及既有测试断言中 **100% SSOT 对齐**。
   - 主控 `SKILL.md` 严控 `96..116` 行，全部 17 个专家 `SKILL.md` 严控 `64..84` 行，`plugin/rules/AGENTS.md < 1024B`，Hook 模块依赖图 `CYCLES: []`，且任何模块不突破既有行数上限（`stop-gate.mjs <= 2100`、`lib-workspace-layout.mjs <= 2500`、`lib-workspace-policy.mjs <= 650`、`research-ledger-cli.mjs <= 1300`）。
2. **双擎科研图与 `viz-check` 门禁（`@be-dev-1` & `@be-dev-2` 负责）**：
   - `eureka_viz.py` 7 类图原语全部跑通真实导出，产出的 `.pdf` 零 `/Subtype /Type3`、`.svg` 保留可编辑 `<text>`、零图内标题、伴生 `*_gray.png` 与 `figure-manifest.json` 100% 通过 `research-ledger-cli.mjs viz-check --strict`。
   - `plot_evolution.py` 保持全部旧 CLI 参数与路径安全守卫 100% 向下兼容，且输出升级为无顶置标题的 `Eureka-Nature-Baseline` 开放 L 型图。
   - Draw.io XML / Clean Academic SVG 三级无头降级在无 Draw.io 环境下 0 崩溃产出可编辑矢量。
3. **学术观测台 UI 门户（`@ux-designer` 设计、`@fe-dev` 实现）**：
   - 完整兑现演化图 5 项交互（`±1 SD` 置信带、血缘链高亮、线性/对数安全切换、淘汰分支开关、一键无损导出 Nature `.svg`）、`domain_insights` 4 类 SVG 图型、Booktabs 三线表 + `2px` 微缩条 + 单行/双行 `\multirow` LaTeX 切换、审图灯箱一键 B&W 黑白打印检查 + 多格式下载 + `\caption` 复制，以及 `@media print` 打印样式；`docs/index.html` 与 `docs/eureka-showcase-standalone.html` 同步更新至 `v3.0.0`（`17 + 1` 角色体系）。
4. **全量自动化测试与零个人路径洁净度（`@test-designer` / `@qa-tester` / `@reviewer-cso` 验收）**：
   - `node scripts/validate-plugin.mjs`、`npm test` 全绿通过；全仓 `plugin/**`、`scripts/**`、`tests/**`、`docs/index.html` 零 `C:\Users\...` / `/Users/...` / `/home/...` / `D:\Program Files\...` 个人路径残留。
