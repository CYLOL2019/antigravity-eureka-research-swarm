# Eureka Research Swarm `v3.1.0` 产品需求与可执行验收规范（Executable PRD）
## —— 论文灵魂全览图专职角色（`@res-illustrator`）× `nature-gigapath` 旗舰与 6 大可插拔风格 × 第三方中转站强制提醒 × 结题专属触发 × 门户交互式全览工作台

> **文档状态**：`APPROVED FOR v3.1.0 WAVE 1/2/3 EXECUTION`  
> **目标版本**：`v3.1.0`（在 `v3.0.0` `17 + 1` 角色、双擎绘图底座与观测台 UI 之上无损演进，100% 向下兼容既有工作区与全部回归门禁）  
> **产品负责人**：`@pm-ceo`（遵循 `gstack-office-hours` 第一性原理拆解与 `gstack-plan-ceo-review` 零静默失败准则编制）  
> **下游消费方**：`@ux-designer`（`DESIGN.md` Domain C & Domain B Layer 1.5）、`@architect`（`docs/specs/eureka-v31-arch.md` & `.gstack/swarm-ownership.json`）、Wave 2 并行研发（`@be-dev-1` / `@be-dev-2` / `@fe-dev`）、Wave 3 质量与安全验收（`@test-designer` / `@qa-tester` / `@reviewer-cso`）

---

## 0. CEO 产品诊断、三大拍板决策与架构红线（Office Hours & CEO Review Preflight）

### 0.1 核心矛盾：为什么 `v3.0` 定量图已达标，但论文最关键的 `Figure 1` 灵魂全览图仍需专职破局？
在 `v3.0.0` 中，`@res-visualizer`（`eureka_viz.py` + 原生 `.drawio`）与 `@res-art-critic` 已彻底解决 `Figure 2..N` 定量实验图与局部模块框图的出版规范问题。但对于**决定顶刊/顶会审稿人前 30 秒第一印象的灵魂配图——`Figure 1: Hero Method / System Overview`（全篇方法/系统技术路线全览图）**，业界长期困在两难死胡同：
- **死胡同 A（纯 AI 位图直出 / 整图 `vtracer` 转曲）**：单张 `gpt-image` 整图虽有空间韵律，但物理分辨率仅 `~213 DPI`（双栏 `183 mm` 下发虚），微小数学上下标必糊成乱码，多于 5 个模块必出现捏造残差跳线等学术幻觉；若再整图跑 `vtracer`，会把文字粉碎成 `10,000~45,000` 个不可双击编辑的锯齿 `<path>` 色块，框线与箭头粘连撕裂。
- **死胡同 B（纯手搓基础方框 / 独立拼贴 AI 小图）**：纯 `Mermaid` / 基础矩形框缺乏 *Nature* / CVPR / ICLR 顶刊全览图特有的**「宏观端到端流水线 + 微观双虚线视锥放大 + 等轴测 3D 张量魔方/薄片栈 + 像素级稀疏注意力矩阵 + 具象输入微图元」**叙事张力；而逐模块独立调 AI 生图再硬拼又会导致透视、光影与色温严重割裂。

### 0.2 用户正式拍板的三大铁律（100% 刚性兑现，零妥协）
1. **铁律一：6 套顶刊全览图风格全量保留，系统全局 `DEFAULT` 锁定 `nature-gigapath`（`Style-15 Prov-GigaPath × Style-03 MasaCtrl` 混血旗舰）**：
   - 遵循 `Substance`（代码事实拓扑）× `Style`（视觉版式与色盘）彻底解耦，`< 1s` 零代码改动支持 `--overview-style` 在 6 套风格间秒切；
   - 默认 `nature-gigapath` 取 `15_Prov-GigaPath`（*Nature* 2024）的**全篇端到端宏微全览视野、莫兰迪低饱和配色、双虚线放大视锥**，融合 `03_MasaCtrl`（ICCV 2023）与同血统真迹（`AQuA-Net`、`scFoundation`、`Morpheus`、`PromptIR`、`Restormer`、`Diamond`、`Pangu-Weather`、`Aurora`、`MeshHeart`、`DeepPrep`）的**顶部阶段刻度标尺、等轴测 3D 张量魔方串/薄片栈/沙漏梯形与像素级结构化矩阵网格**；默认采用 **`15-SubA`（上下 `46:54` T 型：上通栏全流程 `a` + 下双虚线视锥微观拆解 `b, c`）**，并原生支持 **`15-SubB`（左右 `50:50` L 型：左多尺度主干 + 右半透明彩色视锥）**。
2. **铁律二：第三方 OpenAI 兼容生图中转站（`baseUrl` + `apiKey`）一等公民支持 + 未配置强制提醒门禁（彻底废除“无 Key 静默跳过”！）**：
   - 私密凭据仅以 `0600` 权限持久化于用户本机家目录 `~/.eureka-research-swarm/image-provider.json`（一次配置跨课题永久复用，绝对零入库、零上看板、零进门户 HTML）；
   - 内置 `RelayImageClient` 四重容错（URL `/v1` 幂等归一化、`b64_json` / 临时签名 `url` 双解码、`/edits` 参数逐级降级、**中转站吞透明通道返回白底/假棋盘格时自动执行 8-邻域四边界连通域 Flood-Fill Alpha 抠图拯救**）；
   - **零静默降级**：结题预检发现未配置或连通失败且未获本课题显式授权时，必须返回 `IMAGE_PROVIDER_REMINDER_REQUIRED`，由前台 `@user-liaison` 弹窗/卡片提醒用户三选一（A 立即配置中转站 / B 本次显式授权纯参数化 `nature-gigapath` 矢量直出 / C 使用本地 `assets/import/` 素材）。
3. **铁律三：严格锁死唯一触发窗口 —— 仅在唯一胜出课题正式结题交付论文素材包 / 论文写作（`COMPLETED`）时运行 `1` 次**：
   - `Phase 0`（开题）、`Phase 1`（`R0` 基线）、`Phase 2`（`r01..r10` `MILESTONE_READY` 日常迭代）及所有中途止损/切题淘汰课题（`PIVOTED_*`）上，`@res-illustrator` **100% 物理休眠（`0-Token`、`0` 生图开销）**；探索期任何提前派单或写盘直接触发内核硬拦截 `HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`。

### 0.3 零个人路径与高内聚低耦合硬约束
- **零个人路径铁律**：全仓 `plugin/**`、`scripts/**`、`tests/**`、`docs/**`、`DESIGN.md`、`ARCHITECTURE.md` 中**严禁写入任何个人本机路径**（包括但不限于用户主目录绝对路径、盘符安装目录或外部私有工作区路径）；所有运行期家目录统一通过 `os.homedir()` / `stateRoot()` 动态解析。
- **高内聚模块化与零破行数天花板**：新建 `lib-image-provider.mjs`、`lib-hero-overview-lint.mjs`、`lib-portal-hero-studio.mjs` 三个职责单一的低耦合模块，确保 `lib-figure-lint.mjs`（`824/900L`）零膨胀、`stop-gate.mjs`（`<= 2100L`）与 `research-ledger-cli.mjs`（`<= 1300L`）稳居安全水位，全仓 Hook 依赖图维持 `CYCLES: []`。

---

## 一、角色扩容（`17 → 18` 内置专家 + `@user-liaison` 共 `19` 席）与结题专属触发状态机

### 1.1 第 18 个内置专家角色 `@res-illustrator` 与 `@res-visualizer` 的正交边界
在保持主控 `SKILL.md` `96..116` 行、全部 18 个专家 `SKILL.md` `64..84` 行、`plugin/rules/AGENTS.md < 1024B` 不变的前提下，新增 `#18 @res-illustrator`：

| 契约维度 | **新增 `#18 @res-illustrator`（论文灵魂全览图架构师）** | **既有 `#16 @res-visualizer`（定量实验与局部图制图师）** | **既有 `#17 @res-art-critic`（独立视觉美学盲审官）** |
| :--- | :--- | :--- | :--- |
| **Roster 名称** | `res-illustrator` | `res-visualizer` | `res-art-critic` |
| **技能目录** | `plugin/skills/eureka-research-swarm-illustrator/SKILL.md` (`64..84L`) | `plugin/skills/eureka-research-swarm-visualizer/SKILL.md` (`64..84L`) | `plugin/skills/eureka-research-swarm-art-critic/SKILL.md` (`64..84L`) |
| **职责分工** | **每篇论文唯一一张灵魂全览图（`Figure 1: Hero Method / System Overview`）**：从胜出代码提取 `overview-blueprint.json`，融合 6 大风格预设（默认 `nature-gigapath`）与中转站透明视觉图元，编译 6 层语义可编辑 `.svg` + `.drawio` + `.pdf` + `.png` + `*_gray.png`。 | **`Figure 2..N` 定量实验图集与局部单模块/消融对照图**：签署 `figure-contract.json`，用 `eureka_viz.py` / 原生 `.drawio` 绘制演化、消融、Pareto、切片、热图、ECDF、3D 地形图。 | **`readonly: true` 内核级双向只读盲审**：多模态同时直视彩色 `.png` 与 `*_gray.png`，分别对 `Figure 1`（全览图美学+3秒视觉动线）与 `Figure 2..N`（Nature 12 条标准）出具 `<=25L` 盲审单。 |
| **独占写沙箱 (`Allow`)** | **`work/overview/**`**<br>标准分层：`work/overview/<T>/{blueprint,drafts,assets,preview,export}/` | **`work/figures/**`**<br>标准分层：`work/figures/<T>/{contracts,src,preview,export}/` | **`work/visual-reviews/**`**<br>（含 `<T>-overview-strike-<1..3>.md` 与 `<T>-strike-<1..3>.md`） |
| **内核硬禁区 (`Deny`)** | `work/figures/**`, `work/visual-reviews/**`, `work/reviews/**`, `work/repro-reports/**`, `work/deliverables/**`, `work/topics/**`, `work/experiments/**`, `work/data/**`, `work/baselines/**`, `work/framework/**`, `.eureka-research-swarm/**` | `work/overview/**`, `work/visual-reviews/**`, `work/reviews/**`, `work/deliverables/**` 等全部非 `work/figures/**` 区域 | 全工作区除 `work/visual-reviews/**` 外 100% 禁写（与 `@res-reviewer` 的 `work/reviews/**` 物理隔离） |
| **静态门禁 CLI** | `research-ledger-cli.mjs hero-viz-check --strict` | `research-ledger-cli.mjs viz-check --strict` | `stop-gate.mjs` 强验 `<=25L` 结构化盲审单 |
| **`Stop` 必填状态码** | `HERO_VISUAL_STATUS: (READY_FOR_CRITIQUE\|REVISED\|BLOCKED)` | `VISUAL_STATUS: (READY_FOR_CRITIQUE\|REVISED\|BLOCKED)` | `ART_VERDICT: (PASS\|REVISE_LAYOUT\|REVISE_PALETTE\|REVISE_TYPOGRAPHY)` |

### 1.2 `work/overview/<T>/` 标准五子目录结构
```text
work/overview/<T>/
├── blueprint/
│   ├── overview-blueprint.json         # Substance 真源：macroStages/macroZones/modules(必带 codeAnchor)/microCallouts/edges/formulaLatex
│   └── style-dna.json                  # Style 真源：--overview-style 预设名、subLayout(15-SubA|15-SubB)、精确色盘 HEX、字体与线宽令牌
├── drafts/
│   └── stage1_style_master.png         # (可选 Tier-1) 1536×1024 全局构图韵律/色温参考母版（严禁切字，严禁整图 vtracer！）
├── assets/
│   ├── import/                         # (可选选择 C) 用户本地放入的领域素材图
│   └── slot_<id>.png                   # (2~5 个槽位) 经透明通道核验或四角 Flood-Fill Alpha 抠图净化的无字微图元
├── preview/
│   ├── fig1_method_overview.png        # 600 dpi 彩色高清审阅图
│   └── fig1_method_overview_gray.png   # ITU-R BT.709 灰度脱色双活验证图（@res-art-critic 必读）
└── export/
    ├── fig1_method_overview.svg        # 6 层语义 <g> 100% 原生 <text> 可编辑真矢量 SVG（门户 Layer 1.5 直载）
    ├── fig1_method_overview.drawio     # 未压缩 compressed="false" mxGraphModel 可拖拽连线源文件
    ├── fig1_method_overview.pdf        # RGB 零 Type-3 (Type 42 TrueType) 顶刊 Overleaf 直插真矢量 PDF
    ├── fig1_method_overview.png        # 600 dpi 出版归档位图
    └── overview-manifest.json          # Nature 三段式自包含题注、模块<->源码行号索引表、使用风格预设与生图后端审计摘要
```

### 1.3 严格结题专属触发状态机与内核硬锁（`HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`）
为 100% 贯彻**“仅在唯一胜出课题正式结题交付论文素材包 / 论文写作时调用 1 次”**的用户指令，实行双层物理封锁：

| 生命周期阶段 | 集群 / 课题状态 | `@res-illustrator` 准入裁决 | 内核强制拦截行为（`swarm-mcp-server.mjs` / `pre-tool-write.mjs` / `lib-hero-overview-lint.mjs`） |
| :--- | :--- | :---: | :--- |
| **Phase 0 开题** | `KICKOFF_READY` | ⛔ **禁止 (`0-Token`)** | 拒绝派发 `res-illustrator` 并拒绝写 `work/overview/**`，报 `HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`。 |
| **Phase 1 基线** | `BASELINE_LOCKED` (`R0`) | ⛔ **禁止 (`0-Token`)** | 尚无胜出方法代码，同上硬拒。 |
| **Phase 2 探索迭代** | `r01..r10` (`MILESTONE_READY`) | ⛔ **禁止 (`0-Token`)** | 探索轮（哪怕已 `beatSota` 但尚未进入正式结题封板）严禁拉起 `@res-illustrator`；主控与用户日常看进展仅走门户 0-Token 实时渲染。 |
| **中途淘汰/切题课题** | `PIVOTED_EARLY*` / `PIVOTED_AFTER_10` | ⛔ **永久跳过 (`0-Token`)** | 已淘汰候选课题严禁消耗生图中转站额度或全览图编译周期。 |
| **Phase 3 正式结题交付** | **唯一胜出课题进入 `finalizing / COMPLETED` 封板态** | ✅ **唯一合法窗口（精确 1 次闭环）** | 1. 主控预检 `image-config status --probe-quick`（未配置且未获显式降级授权则触发 `IMAGE_PROVIDER_REMINDER_REQUIRED` 弹窗提醒用户三选一）；<br>2. 获准后**三路无锁并行**：`@fw-reproducer`（`work/repro-reports/**`）∥ `@res-illustrator`（`work/overview/<T>/**`）∥ `@res-visualizer`（`work/figures/<T>/**`）；<br>3. `@res-illustrator <-> @res-art-critic` 完成 `<=3`-Strike 盲审获 `ART_VERDICT: PASS`；<br>4. `@res-synthesizer` 只读将 `work/overview/<T>/export/fig1_method_overview.*` 归档入 `work/deliverables/paper-kit/results/figures/`（及 `overview/` 元数据）并刷新门户；<br>5. `@res-reviewer` 对照 `paper-kit/code/method/` 执行 1:1 源码同构终审签发 `VERDICT: PASS`。 |

---

## 二、6 套全保留可插拔全览图风格预设（`--overview-style`）与 `nature-gigapath` 默认旗舰引擎

### 2.1 `Substance × Style` 物理解耦与 `< 1s` 一键换肤契约
- **`Substance`（`overview-blueprint.json`）**：仅承载从胜出源码 `work/topics/<T>/methods/**` 提取的客观科学结构——宏观阶段列（`macroStages[]`）、功能分区（`macroZones[]`）、模块列表与**磁盘真实源码锚点 `codeAnchor: { file, symbol, lineStart, lineEnd }`**、输入输出张量形状（`tensorOut`）、微观算子/损失放大拆解区（`microCallouts[]`）、有向连接边（`edges[]`）与 LaTeX 公式（`formulaLatex`）。**严禁在 `overview-blueprint.json` 内硬编码具体颜色 HEX**。
- **`Style`（`style-dna.json` <- `--overview-style <preset>`）**：承载版式网格分配器、语义色盘映射、3D 投影参数、连线曲率/线宽与 AI 透明微图元风格后缀词。
- **秒级换肤 CLI**：
  ```bash
  python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" compile \
    --blueprint "work/overview/<T>/blueprint/overview-blueprint.json" \
    --overview-style <nature-gigapath|clean-swimlane-3d|systems-layered-stack|agentic-code-loop|contrast-teaser-route|algebraic-matrix-duality> \
    [--sub-layout <auto|15-SubA|15-SubB>] \
    --out-dir "work/overview/<T>/export"
  ```
  不改一行科研源码或拓扑蓝图，`< 1s` 本地重编译即可在 6 套风格间无损切换。

### 2.2 6 套顶刊/顶会全览图风格预设完整注册表（`OVERVIEW_STYLE_PRESETS`）

| 预设 ID (`--overview-style`) | 系统角色 & 顶刊真迹血统 | 宏观版式拓扑与分栏黄金比例 | 标准学术色盘令牌（容器浅填 / 模块框 / 焦点强调） | 参数化矢量 vs AI 透明微图元配比 | 首选适用学科与方法形态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 🌟 **`nature-gigapath`** | **`[SYSTEM DEFAULT]`**<br>*Nature* `Prov-GigaPath` (`15`) × ICCV `MasaCtrl` (`03`) 及 `16..25` *Nature* 家族真迹 | • **默认主构图 `15-SubA`（上下 `46:54` T 型宏微一体）**：顶栏可选 `03` 式阶段刻度尺；上半通栏 `a` 画全篇端到端 `Input -> 3D 张量流 -> 核心编码器 -> Output`；下半并列双虚线放大框 `b, c` 由半透明+双虚线视锥从 `a` 核心模块投射展开，拆解核心创新算子与训练损失方程。<br>• **可选子构图 `15-SubB`（左右 `50:50` L 型紧凑视锥）**：左多尺度 3D 薄片主干 + 左下微图例卡，右两道无框半透明彩色几何视锥横向放大算子与矩阵（复刻 `PromptIR` / `Restormer`）。 | **莫兰迪低饱和正刊色盘**：<br>• 容器浅填：烟熏玫瑰 `#F4D0D2` / `#EED6D6`、雾霾紫蓝 `#CBD0E4`、静谧灰青 `#CADBE9`、雾冰蓝 `#DCEBFA`（描边 `#6C9BD2`）、鼠尾草绿 `#DCF0DC`（描边 `#76B578`）<br>• 核心创新焦点：暖杏 `#FFECC8` / `#F4C29F`（描边 `#DF9F28` / `#D79B00`）<br>• 矩阵/算子强调：梅子紫 `#B87B9B`、深紫罗兰 `#6C5B9E`、孔雀蓝 `#4A90B8`<br>• 结构线墨：`0.55–0.85pt #222222` + `#18181B/#333333` 字 | **75% 参数化精细 SVG 几何**（5 大内置原语） + **25% 透明底具象微图元**（Tier-3 下 100% 纯矢量自足） | **全领域默认通吃**：深度学习、大模型/多模态、CV、NLP、AI4Science、时空/图建模及绝大多数端到端方法创新论文。 |
| **`clean-swimlane-3d`** | CVPR `TRELLIS` (`01`) × ICLR `SAM 2` (`05`) | **零黑框马卡龙双层圆角泳道（`rx=14px, stroke=none`）**：上层表征编码通道 `L->R`，下层 2~3 段圆角卡片解码/生成推演通道 `L->R`。 | • 泳道极浅填：冰蓝 `#F5FAFD`、丁香 `#F5F2F8`、暖杏 `#FDF8F3`、冷雾灰 `#E3E7ED`<br>• 零描边算子块：`#CBE6FC`, `#DCE0FA`, `#FDD7DC`, `#D7F8D7`；输出胶囊 `#3A414A` | **65% SVG 泳道与半透明算子水印**（$\mathcal{E},\mathcal{D},\mathcal{G}$）+ **35% 多阶段等轴测状态演进微图元** | 3D 视觉/图形学、生成式模型（Diffusion / Flow Matching）、视频与世界模型。 |
| **`systems-layered-stack`** | FAST Best Paper `Mooncake` (`06`) × *Nat. Methods* `DeepPrep` (`25`) | **自顶向下（`T->B`）四层全栈严格两端对齐横梁**：① 上游生态层 $\to$ ② 核心抽象支柱层 $\to$ ③ 红/钢蓝虚线放大核心调度引擎（API 横梁 + 并列驱动立柱） $\to$ ④ 底层多机 `CPU/GPU/RDMA/NVMe` 硬件总线拓扑层。 | • 分层浅填：暖桃 `#F6CBB7`、清脆绿 `#B7E1C1`、冰湖蓝 `#C1E4F4`、冰雾蓝 `#EAF0F7`<br>• 协议总线色：放大框红 `#C00000`、吞吐橙 `#C55A11`、RDMA 蓝 `#46A0D8`、TCP 紫 `#BF8AD9` | **90% 像素级对齐横梁/叠层硬件卡/正交多协议粗细总线** + **10% 极简扁平硬件线标** | 操作系统/分布式网络（OSDI/SOSP/FAST/NSDI）、大模型推理/训练系统、数据库、编译器与安全架构。 |
| **`agentic-code-loop`** | ICLR `Eureka` (`07`) × ICLR Oral `AFlow` (`08`) × ACL `Co-STORM` (`09`) | **左上下文双卡馈入 + 中四象限/宽圆环顺时针自演化闭环 + 右涌现工作流 DAG（原生带 `§3.x` 章节号锚点）**。 | • 卡片浅填：薄荷青 `#D9FEF0`、暖杏 `#F8E5D2`、柔黄 `#FFFBE0`、纯白代码底 `#FFFFFF`<br>• 循环语义边：采样紫 `#9B51E0`、反思蓝 `#2F80ED`、环境绿 `#27AE60`、性能青柠 `#BDD732` | **80% `1px` 彩边真实等宽源码卡片 + 顺时针宽弧大箭头 + 微缩搜索树** + **20% 环境/角色扁平微图元** | LLM Agent、程序合成与自动修复、强化学习、NAS/工作流自动搜索、软件工程与 HCI 协同。 |
| **`contrast-teaser-route`** | ICLR Oral `Self-RAG` (`10`) × NeurIPS `HippoRAG` (`11`) | **`37 : 63` 左右非对称痛点破题分栏**：左窄栏以红波浪线/批注气泡/`?` 直观暴击传统基线失效机理；右宽栏分 `Step 1..3` 铺开本文破局机制与 `✓` 闭环验证。 | • 底板：冷灰条 `#EFEFEF`、靛蓝图谱底 `#5B76A8`<br>• 判决色：支持绿 `#B8E986/#1E8449`、警示红 `#E08283/#C0392B`、部分橙 `#F5B041`、高亮路径明黄 `#F6D57A` | **75% 中轴分栏、批注气泡、语法控制 Token 徽章与权重衰减图谱** + **25% 跨学科灰阶科学机理插画** | RAG/知识推理、大模型对齐与防幻觉、安全攻防对比、新任务定义及 `ultra` 跨学科理论迁移论文。 |
| **`algebraic-matrix-duality`** | ICML `Mamba-2` (`12`) × *Nature* `MatterGen` (`13`) × *Nat. Mach. Intell.* `Diamond` (`21`) | **纯白无框数学对偶与矩阵恒等式画布**：按核心代数恒等式（如 $(Q K^\top) \odot L = M$）或马尔可夫转移算子链排布，以单一紫/琥珀金细框锁定理论突破点。 | • 零值浅底：暖米 `#FCFDC7` / `#FFF5EB`、灰豆绿 `#CEE1D7`<br>• 精确科学色阶：Viridis / Cividis / Spectral 数值映射 + 聚焦细框 `#7B3294` / `#F5A623` | **85%~100% 由真实 Python 函数计算的矢量矩阵热力格 `<rect>` 与 `latex+dvisvgm` 公式**（纯理论 `0%` 位图） | 理论计算机与优化（ICML/COLT/NeurIPS Theory）、新型注意力/SSM 线性算子、矩阵分解、物理/化学科学生成。 |

### 2.3 默认旗舰 `nature-gigapath` 必配 5 大零依赖参数化 SVG 几何原语
`eureka_overview_composer.py` 必须以纯 Python 数学坐标原生实现以下 5 个高辨识度矢量组件（确保即便在 `0-API` 纯矢量模式下也具备正统 *Nature* 视觉质感）：
1. **`draw_perspective_input_plane`（三维透视倾斜输入切片栈 + 蛇形序列化器）**：支持 $\alpha = -18^\circ$ SVG 仿射斜切平行四边形承载面（`matrix(1, 0, -0.325, 0.72, tx, ty)`）+ `<clipPath>` 顶层 $G_r \times G_c$ 细分网格 + `#B85450` `0.6pt` 双投影线连接底部 $1 \times K$ 蛇形展开切片序列。
2. **`draw_isometric_tensor`（单 HEX 自动 HSL 三面明度推导的等轴测 3D 张量库）**：输入任意单基准色 $C_{\text{base}}$，自动在 HSL 空间计算无渐变纯色三面——**正面 $L$、顶面 $\min(0.97, L + 0.08)$、右侧面 $\max(0.18, L - 0.11)$** + `0.55pt` 利落轮廓线（灰度打印三面明度天然可分！）；内置三种形态：`voxel_cube_chain`（`15/22/23` 分段 3D 体素魔方串）、`latent_slab_03`（`03/16/19` 潜变量 3D 薄片栈 + `2.5D` 错位叠柱）、`hourglass_enc_dec_03`（`03/24` 编码解码对称沙漏梯形）。
3. **`draw_structured_matrix_grid`（像素级 $N \times N$ 稀疏/结构化注意力矩阵 `<rect>` 生成器）**：默认 $16 \times 16$ 零间隙矢量方格，内置 6 种科研矩阵模式——`dilated_band`（`15` 膨胀跳跃带状）、`causal_lower`（因果下三角）、`sliding_window_sink`（滑窗+全局 Sink）、`block_diagonal`（块对角 MoE 路由）、`semiseparable_decay`（`12` 指数衰减半可分）、`custom_weights`（直读胜出代码导出的真实小权重矩阵）。
4. **`draw_stage_timeline_ruler`（`03` 式顶部阶段刻度标尺，可选开关）**：在画布顶边 `y = 10..24` 绘制 `0.85pt #222222` 水平基准轴与各 `macroStages[]` 列分界短竖线，居中标注 `6.5pt` 阶段名（严格作为列坐标标尺，绝不写 `"Figure 1:"` 违规图内总标题）。
5. **`draw_macro_to_micro_zoom_frustum`（`15/19` 半透明投影锥面 + 双虚线宏微放大视锥）**：底层绘制 `fill-opacity="0.16"` 同色系极淡梯形投影锥面 `<polygon>`，两侧配 `0.85pt` `stroke-dasharray="4 3"` 精确投射虚线（`15-SubB` 支持切换无描边纯半透明彩色视锥），无缝衔接带 `8pt Bold` 小写无括号 `b, c` 标号的微观算子/损失拆解面板（支持像 `18_Morpheus` 一样将带彩色下划线的核心损失公式作为拓扑枢纽）。

---

## 三、第三方中转站（`baseUrl` + `apiKey`）全兼容架构与未配置强制提醒门禁

### 3.1 本机全局私密存储、三级优先级与 `image-config` CLI（零凭据泄漏）
1. **私密存储位置与权限**：
   - 唯一落盘路径：**`<user-home>/.eureka-research-swarm/image-provider.json`**（由 `plugin/hooks/lib-image-provider.mjs` 统一通过 `os.homedir()` / `stateRoot()` 解析，原子写入 `mode: 0o600`）。
   - **绝对安全红线**：严禁将 `apiKey` 写入课题工作区 `<cwd>/.eureka-research-swarm/`、`work/**`、Git 跟踪文件、看板 `post_message`、任务 `brief` 或门户 HTML！所有 CLI 状态查询、日志与报错信息必须强制掩码为 `sk-****...<last4>`。
2. **三级配置解析优先级（由高到低）**：
   - **Priority 1**：专用环境变量 `EUREKA_IMAGE_BASE_URL` + `EUREKA_IMAGE_API_KEY`（+ 可选 `EUREKA_IMAGE_MODEL`）；
   - **Priority 2**：本机持久化配置文件 `~/.eureka-research-swarm/image-provider.json`；
   - **Priority 3**：通用环境变量 `OPENAI_BASE_URL`（缺省 `https://api.openai.com/v1`）+ `OPENAI_API_KEY`。
3. **`research-ledger-cli.mjs image-config` 四大子命令契约**：
   - `image-config set --base-url <url> --api-key <key> [--model <gpt-image-1.5|...>] [--wire-format <auto|openai-images|chat-completions>] [--json]`：校验并 `0600` 保存配置，输出脱敏摘要。
   - `image-config status [--probe-quick] [--json]`：返回 `{ configured, source, baseUrl, model, maskedKey, lastVerifiedAt, lastVerifyStatus, probeOk, reminderRequired }`（严禁含明文 `apiKey`）。
   - `image-config test [--prompt <safe_minimal_prompt>] [--json]`：发起最小无字几何图标探针请求，实测鉴权、URL 归一化与响应解码，更新 `lastVerifiedAt` / `lastVerifyStatus`。
   - `image-config clear [--json]`：安全擦除本机保存的中转站凭据文件。

### 3.2 `RelayImageClient` 第三方中转站四重容错协议适配层
针对 NewAPI、OneAPI、VoAPI、LiteLLM、OpenRouter 等第三方聚合网关代理 `gpt-image` 时的常见协议差异，`eureka_overview_composer.py` 必须内置以下四重确定性适配：
1. **URL `/v1` 幂等规范化**：无论用户填入 `https://relay.example.com`、`https://relay.example.com/`、`https://relay.example.com/v1` 还是完整 `/v1/images/generations`，自动幂等解析出精确的 `/v1/images/generations` 与 `/v1/images/edits` 端点，杜绝 `//v1` 或漏 `/v1` 引起的 `404`。
2. **双载荷自适应解码与魔数校验（`b64_json` ⇄ 临时签名 `url`）**：默认不强传易引发部分中转站 `400 unknown parameter` 的 `response_format`；响应解析器自动兼容 `data[0].b64_json`、`data:image/...;base64,` 内联串与 OSS/R2 临时签名 `https://...` URL（流式拉取后强制校验 PNG `89 50 4E 47` / WebP `RIFF....WEBP` 魔数头，严防网关 HTML 报错页伪装成坏图片落盘）。
3. **端点与参数渐进降级重试（Progressive Fallback）**：生成局部透明微图元时优先调 `/v1/images/edits`（绑定 `stage1_style_master.png` + `input_fidelity="high"`）；若中转站报 `400` 不识别 `input_fidelity`，自动剥离该字段重试；若中转站未实现 `/v1/images/edits`（报 `404/405/501`），无缝回退 `/v1/images/generations` 并自动拼入 `style-dna.json` 的精确莫兰迪色盘 HEX 锁定提示词。
4. **“白底 / 假棋盘格返回”自动 8-邻域四边界连通域 Alpha 抠图兜底（Border Flood-Fill Alpha Matting）**：
   - 当第三方中转站吞掉 `background="transparent"` 返回不透明纯白底、纯浅灰底或灰白双色假透明棋盘格 PNG 时，本地纯 Python（`Pillow + numpy/scipy`，**严禁调用 Windows 易与 `System32\convert.exe` 冲突的裸 `convert` 命令**）自动执行拯救：
     1. 检测四角 $8 \times 8$ 像素块 Alpha：若已真透明（$\alpha < 10$），直接 `getbbox()` 紧致裁边；
     2. 若四角不透明：估计背景主色（或双色棋盘格模式），从画布**四条外边界像素出发执行 8-邻域连通域泛洪（Border-Connected Flood-Fill）**——**仅剥离与外边界相连的背景区域，100% 保护图元主体内部合法的白色高光/空腔不被误抠穿孔**；
     3. 在前景交界 `1.5 px` 抗锯齿带执行色度距离线性 Alpha 斜坡过渡与前景去白边反预乘（Color Decontamination），使贴入莫兰迪浅色容器（如 `#F4D0D2` / `#CBD0E4`）时边缘丝滑零白框！

### 3.3 未配置或连接失效时的强制提醒门禁（`IMAGE_PROVIDER_REMINDER_REQUIRED`）
- **硬拦截条件**：当唯一胜出课题进入 `COMPLETED` 正式结题准备启动 `@res-illustrator` 时，若 `image-config status --probe-quick` 检出未配置（`configured: false`）或连通失败（`401/402/403/404/Timeout`），且当前课题未登记用户显式降级授权（`overviewImagePolicy` 未设为 `"tier3-approved"` 或 `"local-import"`），**严禁静默降级至纯代码画图**！
- **前台 `@user-liaison` 标准三选一交互卡片**：
  - **`(Recommended) A · 立即配置第三方生图中转站（输入 Base URL 与 API Key）`**：调用 `image-config set && image-config test` 存入 `~/.eureka-research-swarm/image-provider.json`（`0600`），以后所有课题自动复用，启用 AI 透明微图元 + 6 层可编辑矢量 SVG 混合旗舰管线；
  - **`B · 本次暂不配置，显式确认使用纯参数化 nature-gigapath 矢量引擎直出`**：将本课题 `overviewImagePolicy` 记为 `"tier3-approved"`，零外部请求直接用内置 5 大等轴测 3D 张量/稀疏矩阵原语 + 24 类 CS 学术矢量组件产出 100% 纯矢量全览图；
  - **`C · 使用本地已准备的图片素材（work/overview/<T>/assets/import/）`**：记为 `"local-import"`，读取用户本地素材经自动抠图装槽合成 6 层可编辑矢量全览图。

---

## 四、路线 C 双锚点合成、6 层语义 `.svg/.drawio`、`hero-viz-check` 8 条硬门禁、双盲审校与门户 `Layer 1.5` 验收标准

### 4.1 路线 C 双锚点合成与 6 层语义真可编辑矢量规范
1. **正向双锚点（拒绝路线 A 拼贴漂移，封杀路线 B 整图 `vtracer` 碎路径假矢量）**：
   - **锚点 I（代码真源骨架）**：由 `overview-blueprint.json` 100% 决定模块数量、层级包裹、端口正交圆角避障连线（Channel Orthogonal Routing，零穿字零穿框）、原生 `<text>` 标签与 `latex + dvisvgm`（无 TeX 环境自动回退 `matplotlib.mathtext` `svg.fonttype='none'`）矢量数学公式。
   - **锚点 II（全局韵律与局部无字透明微图元）**：`stage1_style_master.png` 仅用于锁定空间留白与 `input_fidelity="high"` 参考锚定，**绝不切其文字或框线像素**；全图至多为 `2~5` 个核心隐喻槽位生成无字透明图元（`<=8` 色纯扁平小图标在有 `vtracer` 时可局部转为 `<=120` 路径的干净 `<symbol>`，否则及连续场图像以 `>=300–600 DPI` 无损 RGBA `<image>` 嵌入）。
2. **强制 6 层语义 `<g>` 图层树（Illustrator / Inkscape / Figma / 门户工作台一键分层操控）**：
   - `layer_01_zones`：宏观阶段底板分区、顶部阶段刻度尺与宏微放大视锥底面；
   - `layer_02_containers`：1:1 绑定代码的模块几何外框（`<g id="module_<id>" class="overview-module" data-module-id="<id>" data-code-file="..." data-code-symbol="..." data-code-lines="L1-L2">`，外框必须为原生 `<rect>` / `<polygon>` / `<ellipse>`）；
   - `layer_03_illustrations`：解耦挂载的透明微图元或参数化 3D 张量/稀疏矩阵组件；
   - `layer_04_connectors`：带 `data-edge-id`、`data-source`、`data-target` 的正交圆角避障数据流与虚线梯度/视锥边；
   - `layer_05_typography_and_math`：100% 原生可编辑 `<text>`（`Helvetica, Arial, Liberation Sans, DejaVu Sans`，`5–7 pt`）与带 `data-latex="..."` 源码回溯的独立矢量公式组 `<g class="overview-math">`（**硬禁 `<foreignObject>`**）；
   - `layer_06_panel_annotations`：多面板 `8 pt Bold` 正体小写无括号 `a, b, c`（单面板禁标 `a`）与无框紧凑微图例。
3. **同源未压缩 `.drawio` 与零 Type-3 `.pdf` 同步交付**：
   - 同源编译 `export/fig1_method_overview.drawio`（`compressed="false"`, `shadow="0"`, 固定边界连接点 `exitX/entryX`，拖动模块时连线自动跟随，且零 JS 原型保留字 ID）与 `export/fig1_method_overview.pdf`（RGB，零 `/Subtype /Type3`）及 BT.709 `preview/fig1_method_overview_gray.png`。

### 4.2 `hero-viz-check --strict` 8 条二值静态硬门禁（`plugin/hooks/lib-hero-overview-lint.mjs`）
CLI 契约：`node "<plugin-root>/hooks/research-ledger-cli.mjs" hero-viz-check [--topic <T>] [--dir <dir>] [--strict] [--json]`。`@res-illustrator` 交卷时 `stop-gate.mjs` 强制核验以下 8 条硬规则全绿：
1. **`HERO_MISSING_OR_INVALID_BLUEPRINT`**：校验 `overview-blueprint.json` 与 `style-dna.json` 合法存在，`stylePreset` 属于 6 套注册预设之一，画布符合 `89 / 120 / 183 mm`（高度 `<= 170 mm`），`modules.length >= 2` 且 `edges.length >= 1`。
2. **`HERO_CODE_ANCHOR_BROKEN`（核心反幻觉铁闸）**：逐一核验每个 `module.codeAnchor`——目标 `file` 必须位于工作区合法源码路径（`work/topics/<T>/methods/**` 或 `work/framework/**`）、真实存在且非软链；`1 <= lineStart <= lineEnd <= 文件总行数`；且源码内真实存在 `codeAnchor.symbol` 标识符。**任何凭空捏造的无源码模块 1ms 直接打回！**
3. **`HERO_SVG_SEMANTIC_LAYER_MISSING`**：校验 `export/fig1_method_overview.svg` 完整具备语义图层（`layer_01_zones`、`layer_02_containers`、`layer_04_connectors`、`layer_05_typography_and_math` 等），**严禁 `<foreignObject>`**，且每个蓝图 `moduleId` 与 `edgeId` 在 SVG DOM 中 1:1 存在对应 `data-module-id` / `data-edge-id` 节点。
4. **`HERO_SHREDDED_PATH_PSEUDO_TEXT`（封杀整图 `vtracer` 碎路径假文字）**：可编辑 `<text>` 节点数必须 `>= modules.length`；整图 `<path>` 总数必须 `<= 1,200` 且单个 `<symbol>` 内 `<path>` 数 `<= 120`；文字锚点区若检出密集碎路径簇而无 `<text>` 或合法 `data-latex` 公式组，立即硬拦截。
5. **`HERO_CONTAINER_NOT_PRIMITIVE`**：校验 `layer_02_containers` 内每个模块外框均为原生几何原语（`<rect>` / `<polygon>` / `<ellipse>` 或 `<=12` 段的规范参数化路径），禁止不规则追踪样条充当模块框。
6. **`HERO_INHERITED_NATURE_BASELINE`**：委托 `lib-figure-lint.mjs` 复核 `Eureka-Nature-Baseline` 全套底线——SVG 零 `<script>`/零 `on*=`/零外链 URL、零阴影/手绘抖动（`shadow=1`/`sketch=1`）、零 `"Figure 1:"` 图内总标题、面板标号合规、`.pdf` 零 `/Subtype /Type3`、`.drawio` 未压缩且零 `concat/length/constructor/name` 等 JS 保留字 ID、全目录零个人本机路径泄露。
7. **`HERO_UNDECLARED_CONTAINER_COLLISION`**：对同层级兄弟模块 `bbox` 执行 AABB 包围盒碰撞检测，未显式声明嵌套/允许重叠而发生交叠越界直接报错。
8. **`HERO_MISSING_GRAY_OR_CAPTION_MANIFEST`**：强验 `preview/fig1_method_overview_gray.png` 非空存在，且 `export/overview-manifest.json` 含零吹嘘词的 Nature 三段式题注、预设名与模块—源码映射表。

### 4.3 双盲审校闭环（`@res-art-critic` 美学双检 × `@res-reviewer` 源码 1:1 同构终审）
1. **`@res-art-critic`（`<= 3`-Strike 像素级美学盲审）**：
   - 多模态 `read_file` 同时直视 `preview/fig1_method_overview.png` 与 `preview/fig1_method_overview_gray.png`，在 `work/visual-reviews/<T>-overview-strike-<1..3>.md`（`<= 25` 行）核查：① 3 秒主次叙事动线与创新焦点框视觉权重；② 零穿字箭头、零文字溢出裁切与公式呼吸留白；③ 灰度打印下 3D 张量三面明度、矩阵网格与虚线视锥依然清晰可辨。
   - **低成本秒级返修**：90% 的排版/字号/布线打回只需 `@res-illustrator` 修改蓝图 JSON 本地 `< 1s` `0-Token` 重编译 SVG（`recompose`），仅当单个微图元有瑕疵时才定点重生成该单槽位。
2. **`@res-reviewer`（计算图 1:1 零幻觉科学终审）**：
   - 在终审 `paper-kit/` 时，核对 `Figure 1` 全览图每个模块、每条前向/残差/停梯度流向及数学符号（如 $\tau, k, \mathcal{L}$）与 `paper-kit/code/method/` 最终胜出活跃代码、`ablation_study.csv` 消融组件名及 `MANIFEST.md` 1:1 严格同构（严禁将已切除废案或 `enabled=False` 分支画入全览图）。

### 4.4 观测台门户 `Layer 1.5 · Hero Overview Interactive Studio` 与 Showcase `v3.1.0`（19 角色）验收标准
由新建高内聚模块 `plugin/hooks/lib-portal-hero-studio.mjs` 承载，供 `lib-portal-collector.mjs` 与 `lib-portal-renderer.mjs` 薄调用，严守**零外部 CDN、单离线 HTML `<50ms` 秒开、严格 CSP（`default-src 'none'; img-src 'self' data:`）、独立 `1.5 MiB` 字节预算（不挤占 Layer 3 画廊 `2 MiB` 预算）与既有门户三条兼容红线（双 `<script>` 结构、默认单行 `booktabs`、纯净 `parseHashRoute`）**：

1. **全宽首屏学术印张展台（位于 `Layer 1` 摘要印章正下方）**：
   - Dark Mode 下自动采用 `#FCFBF9` 暖白印张内衬垫板保真莫兰迪浅填色，支持 `100% / 150% / 200% / Fit` 无损矢量缩放；
   - 顶栏展示 4 枚防伪徽章：`CODE-ANCHORED 1:1`、`6-LAYER EDITABLE SVG`、`STYLE: <preset>`、`ART_VERDICT: <verdict>`。
2. **点击/悬停 SVG 模块联动高亮血缘与 `Code-Truth & Math Drawer`**：
   - 点击或悬停任一 `.overview-module[data-module-id]`，画布内自动高亮该模块及上下游关联 `.overview-edge` 连线（无关节点柔和退隐至 `opacity: 0.32`）；
   - 侧边/底部同步展开检视抽屉：显示脱敏后的精确源码坐标徽章（`file:Lstart-Lend · symbol` + 一键复制）、最多 `28` 行真实胜出源码片段、模块 LaTeX 数学公式、张量维度及关联的单变量消融净增益。
3. **Stage-1 AI 构图母版 `⇄` 真可编辑矢量 SVG 拉帘对比滑块 + 一键 `B&W Print Check`**：
   - 当存在 `stage1_style_master.png` 时激活原生 `<input type="range">` 分屏拉帘（`clip-path: inset(...)`），直观对比 AI 构图灵感与零幻觉刀锋矢量成图；
   - 支持一键切换 **黑白打印灰度模拟（B&W Print Check）**（优先展示实算 `*_gray.png` 或标准亮度灰度滤镜）。
4. **6 层语义 `<g>` 胶囊显隐开关 + `X-Ray` 线框透视 + 一键多格式交付栏**：
   - 6 枚胶囊独立开关 `layer_01_zones` ~ `layer_06_panel_annotations` 的显隐，并提供 `X-Ray` 线框透视检查 `<text>` 与路径锚点；
   - 一键离线下载 `.svg` / `.drawio` / `.pdf` / `.png` 及一键复制双栏 `\begin{figure*}[t]...\caption{...}\label{fig:method_overview}\end{figure*}` LaTeX 代码；
   - **完整覆盖五态 UX 与响应式**：`Loading`、`Empty-Not-Finalized`（探索期展示温和静默提示：“论文灵魂全览图将在唯一胜出课题正式结题时生成，探索期 0-Token 休眠”）、`Unconfigured-Relay-Banner`、`Error`、`Success`，并在 `375×812` 移动端零横向溢出。
5. **官方展示页 Showcase 同步升级 `v3.1.0`（`18 + 1 = 19` 角色体系）**：
   - `docs/index.html`、`docs/eureka-showcase-standalone.html`、`docs/js/showcase-data.js`、`docs/js/showcase-app.js`、`plugin/plugin.json`、`package.json`、`ARCHITECTURE.md`、`README.md` 同步更新至 `v3.1.0`，准确呈现 `18` 内置专家 + `@user-liaison` 共 `19` 角色矩阵与 `@res-illustrator` 灵魂全览图特性。

---

## 五、全链路异常与边界救援矩阵（CEO Zero-Silent-Failure Rescue Map）

| 场景分类 | 异常 / 边界触发条件 | 确定性拦截或救援机制 | 用户 / 系统可见结果 | 必测验证点 |
| :--- | :--- | :--- | :--- | :--- |
| **探索期误触发** | 主控或子代理在 `MILESTONE_READY` 探索轮尝试派发 `@res-illustrator` 或写 `work/overview/**` | 内核状态机与写守卫直接阻断，抛出 `HERO_OVERVIEW_RESERVED_FOR_FINALIZATION` | `0` API 消耗、`0` Token 浪费，提示仅结题阶段可用 | `tests/eureka-v31-illustrator-and-relay.test.mjs` |
| **未配置中转站** | 结题时无 `image-provider.json` 且无环境变量 Key，也未显式授权 `tier3-approved` | `lib-image-provider.mjs` 返回 `IMAGE_PROVIDER_REMINDER_REQUIRED`（绝不静默跳过） | `@user-liaison` 弹出 A/B/C 卡片提醒用户配置或确认纯矢量模式 | 未配置提醒状态机单测 |
| **中转站协议怪癖** | 第三方 NewAPI 填了漏 `/v1` 的 URL、只返回 OSS `url`、不支持 `/edits` 或返回纯白底无透明通道 PNG | `RelayImageClient` 自动归一化 URL、流式校验 PNG/WebP 魔数、降级 `/generations`、执行 **8-邻域四边界 Flood-Fill Alpha 抠图** | 零崩溃产出干净透明边微图元，内部白色高光不穿孔 | `tests/eureka-v31-hero-overview-composer.test.mjs` |
| **Windows 同名命令坑** | Windows 宿主未装 ImageMagick，`PATH` 中 `convert` 指向 `System32\convert.exe`；或无 `latex`/`vtracer` | 全链路严禁调 `convert` CLI（全走 `Pillow/fitz`）；无 `latex+dvisvgm` 自动回退 `matplotlib.mathtext`；无 `vtracer` 走 `600 DPI` RGBA `<image>` | Windows / Linux 无头容器 100% 稳定编译 6 层可编辑 SVG | 跨平台无外部二进制降级单测 |
| **AI 拓扑造假 / 暴力转曲** | 蓝图塞入源码中不存在的假模块名，或有人整图跑 `vtracer` 制造上万条碎 `<path>` 冒充矢量图 | `hero-viz-check --strict` 1ms 触发 `HERO_CODE_ANCHOR_BROKEN` / `HERO_SHREDDED_PATH_PSEUDO_TEXT`，`stop-gate` 拒绝交卷 | 假模块与假矢量死图 100% 被挡在盲审与 `paper-kit/` 之外 | 8 条静态门禁正反例单测 |
| **历史课题向后兼容** | 打开 `v2.x / v3.0.0` 已结题或探索中工作区（无 `work/overview/` 目录） | `harvestTopicHeroOverview` 安全返回 `null`，门户在探索态优雅展示低打扰未结题说明或折叠，绝不报错 | 既有 200+ 测试与历史门户 100% 零回归 | `tests/eureka-v31-portal-hero-studio.test.mjs` |

---

## 六、参考资料逐行实读核验与开源“取精华、去糟粕”审计台账

> [!IMPORTANT]
> **路径洁净审计声明**：本章记录的本地参考技能文件名与行号、以及 15 大开源仓库与 25 张顶刊真迹（`01..25`）全部已完成逐行/多模态实读核对；本文档及后续所有 `plugin/**`、`scripts/**`、`tests/**`、`docs/**` 产物严格执行**零个人本机路径**纪律。

### 6.1 本地参考技能原文实读核验台账（`@pm-ceo` 亲自 `read_file` 核实）
| 参考技能文件 | 实读行号区间 | 吸收进 `v3.1.0` 的核心工程精华 | 明确剔除 / 改写的不适配项 | `v3.1.0` 落点 |
| :--- | :--- | :--- | :--- | :--- |
| **`ppt-redesign-image.skill.md`** | `L27-185` | 1. **视觉层与事实层物理剥离**（`L37`, `L94`）：生图模型只处理不承载事实的无字视觉图元，文字/数字/公式/拓扑由本地确定性 compositor 渲染；<br>2. **前置封存 `Style DNA` 与硬拒廉价塑料 3D 图标/发光球/假数据图**（`L48-55`, `L144-147`）；<br>3. **`Pillow + fontTools` 真实字体表预检与对称重叠碰撞硬失败**（`L41-43`, `L124-125`, `L160`）；<br>4. **会话多模态字节预算控制**（`L127-135`）与 **`recompose` 零生图 Token 本地秒级返修分流**（`L165-185`）。 | 剔除其扁平 `1920×1080` 栅格 PPT 页输出与学校/赛事顶栏固定坐标锁（`L74-85`），升级为 6 层语义可编辑 `.svg` + `.drawio` + 正交避障拓扑编译器。 | `eureka_overview_composer.py`、`lib-hero-overview-lint.mjs`、`illustrator/SKILL.md` |
| **`pdf-to-ppt-vision-0728.skill.md`** | `L15-90` | 1. **先建证据矩阵再选版式槽位，无实证模块直接删减绝不补造凑数**（`L24-25`, `L54-60`）；<br>2. **命名容器安全区几何等比 `fit` 与彻底清零语义占位符**（`L71-81`）；<br>3. **图文表三模态分治**：数学公式严禁走位图截图，强制走 `latex+dvisvgm` / `mathtext` 矢量确定性编译。 | 剔除固定 20 页 `.pptx` 讲稿页序、封面/致谢保留合同（`L17-21`, `L29-50`），改为从胜出科研源码正向生成原创 `Figure 1`。 | `overview-blueprint.json` 提取规范、`HERO_CODE_ANCHOR_BROKEN` |
| **`figure-design-standard.skill.md`** & **`drawio-figures.skill.md`** | `v3.0` 已核全量基线 | 完整继承 `Eureka-Nature-Baseline` 12 条硬标准：`183 mm` 双栏原寸、`5–7 pt` Helvetica/Arial、零图内 `"Figure 1:"` 总标题、`8pt Bold` 正体小写 `a, b, c`、浅填+同色相深描、未压缩 `.drawio` 禁 JS 保留字 ID、PDF `Type 42` 零 `Type 3`、BT.709 `*_gray.png` 双活。 | 清除原技能示例中的本机硬编码执行路径，统一走跨平台动态探测与零依赖回退。 | `HERO_INHERITED_NATURE_BASELINE`、`04-hero-overview-studio.md` |

### 6.2 15 大 GitHub 高赞开源仓库 & 25 张顶刊全览真迹取舍精华汇总
- **核心吸收**：`penrose/penrose`（8.0k★，`Substance × Style` 物理解耦）、`mingrammer/diagrams`（42.9k★，确定性代码拓扑 + 透明视觉图元槽）、`terrastruct/d2`（26.3k★，嵌套分区与端口正交避障布线）、`DayuanJiang/next-ai-draw-io`（37.7k★，未压缩 `mxGraphModel` 人类精修友好性）、`excalidraw`（137.8k★，扁平稳定 ID + 端点绑定 JSON IR）、`ResearAI/AutoFigure-Edit`（4.5k★，文字免追踪保护与两阶段解耦）、`google-research/papervizagent` & `PaperBanana`（7.8k★，构图原型先行与制图/盲审分离）、`potamides/DeTikZify`（1.8k★，局部 `latex+dvisvgm` 公式编译）、`visioncortex/vtracer`（7.8k★，仅限 `<=8` 色无字扁平小图标局部矢量化）、`SVGDreamer`（语义 `<g>` 图层物理隔离）、`SVG-Edit/svgedit`（7.9k★，原生 `<g>` 图层显隐与纯净 SVG 序列化），以及 `Prov-GigaPath` (*Nature* 2024) × `MasaCtrl` (ICCV 2023) 等 25 张顶刊真迹的 6 大风格版式与莫兰迪色盘。
- **核心剔除**：严禁 `mermaid`（91.6k★）的死板框图味与易丢字 `<foreignObject>`；严禁 `PlotNeuralNet`（25.1k★）的重度伪 3D 遮挡与脆弱手算 TikZ 偏移；严禁整图 `vtracer` 制造数万碎路径假文字；严禁引入抢占科研实验 GPU 显存的本地 `SAM/OCR/StarVector/diffvg` 重型模型或 Go/Graphviz 必装二进制依赖。

---

## 七、Wave 1 ~ Wave 3 跨岗位总验收闸门（Definition of Done）

1. **18 角色 SSOT 与模块健康门禁（`@be-dev-2`）**：`host-adapters.mjs`、`lib-workspace-policy.mjs`、`lib-swarm-scope.mjs`、`stop-gate.mjs`（`<= 2100L`）、`research-ledger-cli.mjs`（`<= 1300L`）、`validate-plugin.mjs`、`plugin/plugin.json`（`3.1.0`）、`package.json`（`3.1.0`）、`examples/swarm-ownership.example.json`、`ARCHITECTURE.md`、`README.md` 完成 18 内置专家（+ `@user-liaison` 共 19 角色）同步；新增 `lib-image-provider.mjs`（`<= 400L`）与 `lib-hero-overview-lint.mjs`（`<= 550L`）保持 `CYCLES: []`；主控 `SKILL.md` `96..116L`、18 个专家 `SKILL.md` `64..84L`；探索期派单硬拒 `HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`，结题未配中转站硬触发 `IMAGE_PROVIDER_REMINDER_REQUIRED`。
2. **路线 C 双锚点全览图编译器（`@be-dev-1`）**：`eureka_overview_composer.py` + `04-hero-overview-studio.md` 完整实现 `Substance × Style` `<1s` 编译、6 套预设（默认 `nature-gigapath` 含 `15-SubA`/`15-SubB` 与 5 大 3D 张量/稀疏矩阵/刻度尺/视锥原语）、`RelayImageClient` 四重容错 + 8-邻域四边界 Flood-Fill Alpha 抠图、6 层语义 `.svg` + 未压缩 `.drawio` + 零 Type-3 `.pdf` + BT.709 `*_gray.png`，100% 通过 `hero-viz-check --strict` 8 条硬门禁。
3. **门户 `Layer 1.5` 全览图交互工作台与 Showcase `v3.1.0`（`@ux-designer` & `@fe-dev`）**：`DESIGN.md` 增量补齐 Domain C 与 Layer 1.5 规范（零删损 `v3.0` Domain A/B）；`lib-portal-hero-studio.mjs` + `lib-portal-collector.mjs` + `lib-portal-renderer.mjs` 完整实现首屏印张展台、点击模块展开 `Code-Truth & Math Drawer`、Stage-1 母版 `⇄` 矢量 SVG 拉帘滑块、一键 `B&W Print Check`、6 层 `<g>` 显隐 + X-Ray、多格式与 `figure*` LaTeX 导出（严守既有门户三条兼容红线与 CSP）；`docs/index.html` 与 `docs/eureka-showcase-standalone.html` 升级至 `v3.1.0` 19 角色展示。
4. **全量单测、真机 QA 与零个人路径审计（`@test-designer` / `@qa-tester` / `@reviewer-cso`）**：`node scripts/validate-plugin.mjs` 与 `npm test` 100% 全绿，全仓零个人本机路径、零明文凭据残留。
