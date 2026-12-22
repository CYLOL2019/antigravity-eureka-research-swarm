# Eureka Research Swarm `v3.1.0` 系统技术架构与零冲突研发契约规范（System Architecture Specification）
## —— 论文灵魂全览图智能体（`@res-illustrator`）× `nature-gigapath` 六风格解耦编译器 × 第三方中转站强制提醒门禁 × 结题专属触发状态机 × 门户 `Layer 1.5` 交互工作台

> **文档状态**：`APPROVED FOR v3.1.0 WAVE 2 PARALLEL IMPLEMENTATION & WAVE 3 VERIFICATION`  
> **目标版本**：`v3.1.0`（演进自 `v3.0.0`，`17 → 18` 内置专家角色 + `@user-liaison` 共 `19` 席，`35 → 38` 单向无环 Hook 模块 `CYCLES: []`）  
> **技术架构负责人**：`@architect`（依据 `gstack-plan-eng-review` 零静默失败、高内聚低耦合、显式单向边界与防 God File 膨胀原则编制）  
> **上游对齐真源**：
> - 产品需求规范（PRD）：`docs/specs/eureka-v31-spec.md`（`@pm-ceo`）
> - 视觉与交互设计真源（Visual SSOT）：`DESIGN.md` Domain C & Domain B Component ⑤（`@ux-designer`）
> - 并行文件锁真源（Swarm Lock SSOT）：`.gstack/swarm-ownership.json`（`@architect`）
> - 路径洁净硬红线：本文档及 Wave 2/3 一切代码、配置、手册与测试严禁包含任何个人本机路径；运行期家目录统一经 `os.homedir()` / `stateRoot()` 动态解析。

---

## 一、高内聚低耦合模块分层架构与行数天花板精确防膨胀设计

### 1.1 四层单向无环依赖拓扑（`35 → 38` Hook Modules · `CYCLES: []`）

经对现有 `v3.0.0` 内核逐文件实测行数审计，`stop-gate.mjs` 已达 **`2093 / 2100` 行**（仅余 7 行）、`lib-figure-lint.mjs` 已达 **`824 / 900` 行**、`research-ledger-cli.mjs` 已达 **`1259 / 1300` 行**、`lib-portal-renderer.mjs` 已达 **`3708` 行**、`lib-portal-collector.mjs` 已达 **`3268` 行**。为严守高内聚、低耦合、单一职责全局开发规范，严禁向上述临界文件硬塞业务逻辑，**强制拆分为 3 个新建高内聚模块 + 1 个独立 Python 双锚点编译器**：

1. **`plugin/hooks/lib-image-provider.mjs`（新增 `FOUNDATION_HOOK_MODULES`，上限 `<= 400L`）**：仅导入 `node:*` 与 `./lib-swarm-scope.mjs`。专职本机 `<user-home>/.eureka-research-swarm/image-provider.json`（`0600`）私密凭据读写、`sk-****` 强制掩码脱敏、三级环境变量优先级解析、第三方中转站 URL `/v1` 幂等归一化、连通性微探针、单课题非机密策略文件 `overview-policy.json` 读写，以及结题 `IMAGE_PROVIDER_REMINDER_REQUIRED` 零静默跳过判定。
2. **`plugin/hooks/lib-hero-overview-lint.mjs`（新增 `FOUNDATION_HOOK_MODULES`，上限 `<= 550L`）**：仅导入 `node:*`、`./lib-swarm-scope.mjs` 与同层 `./lib-figure-lint.mjs`。专职 `work/overview/<T>/` 8 条二值静态硬门禁（`runHeroVizCheck`）、6 套可插拔风格预设名校验、`codeAnchor` 真实源码行号与符号核验、整图 `vtracer` 碎路径假文字封杀、`lintWorkspaceHeroOverviews` 与 `verifyIllustratorTurnArtifacts`（使 `lib-figure-lint.mjs` 保持 `824 / 900L` **零膨胀**！）。
3. **`plugin/hooks/lib-portal-hero-studio.mjs`（新增门户子域模块，上限 `<= 950L`）**：仅导入 `node:*` 与 `./lib-swarm-scope.mjs`。高内聚收拢 `harvestTopicHeroOverview`（`1.5 MiB` 独立字节预算、SVG 白名单与危险 URI 净化、28 行真实源码脱敏截取）及 `renderLayer1_5HeroStudio` 客户端/服务端模板构建助手，供 `lib-portal-collector.mjs` 与 `lib-portal-renderer.mjs` 各用 ~15 行薄委托接入，彻底防止门户模块突破 3800 行退化为巨型 God File。

```mermaid
flowchart TD
    subgraph L3["Layer 3 · TOP_LEVEL_HOOK_ENTRYPOINTS & CLI Facades (严禁被 lib-*.mjs 反向导入)"]
        SG["stop-gate.mjs (2093 -> ~2075 / <=2100L)\n归并重复样板 -25L + 薄接入 illustrator (+12L)"]
        RLC["research-ledger-cli.mjs (1259 -> ~1284 / <=1300L)\n薄挂载 image-config 与 hero-viz-check + 符号重导出"]
        SMS["swarm-mcp-server.mjs (1819 / <=1950L)\n便携看板 MCP 服务"]
        PTW["pre-tool-write.mjs (265L)\n零信任写锁 (拦截非结题期写 work/overview/**)"]
    end

    subgraph L2["Layer 2 · HIGHER_LAYER_HOOK_MODULES & Portal Domain Modules"]
        LSR["lib-swarm-reactor.mjs (1927 -> ~1962 / <=2000L)\nroleToSkillFolderName 18角色补齐 + HERO_OVERVIEW_RESERVED_FOR_FINALIZATION"]
        LWL["lib-workspace-layout.mjs (2473 -> ~2486 / <=2500L)\nwork/overview 目录注册 + 薄委托 lintWorkspaceHeroOverviews"]
        LHA["lib-hook-adapter.mjs (1142 -> ~1152L)\nSUFFIX_TO_CANONICAL_ROLE 18角色补齐"]
        LPC["lib-portal-collector.mjs (3268 -> ~3288L)\n薄委托 harvestTopicHeroOverview"]
        LPR["lib-portal-renderer.mjs (3708 -> ~3736L)\n薄挂载 Layer 1.5 Hero Overview Interactive Studio"]
        LPHS["NEW: lib-portal-hero-studio.mjs (<=950L)\n全览图只读采集净化 + Layer 1.5 五态交互工作台引擎"]
    end

    subgraph L1["Layer 1 · FOUNDATION_HOOK_MODULES (严禁导入 Layer 2 / Layer 3)"]
        LIP["NEW: lib-image-provider.mjs (<=400L)\n0600 中转站私密配置 + URL归一化 + 连通探针 + 提醒门禁"]
        LHOL["NEW: lib-hero-overview-lint.mjs (<=550L)\n8大静态硬门禁 + codeAnchor源码强验 + 碎路径拦截"]
        LFL["lib-figure-lint.mjs (824 / <=900L · 0膨胀)\n导出基础 PDF/SVG/Draw.io 校验原语供同层复用"]
        LWP["lib-workspace-policy.mjs (616 -> ~619 / <=650L)\n18角色沙箱分区 SSOT (+res-illustrator -> work/overview/**)"]
    end

    subgraph L0["Layer 0 · KERNEL TCB ROOT (仅导入 node:*)"]
        LSS["lib-swarm-scope.mjs (3265 -> ~3305 / <=3800L)\nisIllustratorRole + work/overview/** 双向硬隔离不变量"]
    end

    subgraph PY["Domain C · Dual-Anchor Hero Overview Compiler (plugin/skills/eureka-research-swarm/scripts/)"]
        EOC["NEW: eureka_overview_composer.py\nSubstance×Style 解耦 + 6风格预设 (nature-gigapath 默认 5大3D/矩阵原语)\n+ RelayImageClient 四重容错 & 四角Flood-Fill抠图 + 6层 .svg/.drawio/.pdf 导出"]
    end

    SG --> LHOL
    SG --> LFL
    SG --> LSS
    RLC --> LIP
    RLC --> LHOL
    LSR --> LIP
    LSR --> LHOL
    LSR --> LSS
    LWL --> LHOL
    LPC --> LPHS
    LPR --> LPHS
    LPHS --> LSS
    LHOL --> LFL
    LHOL --> LSS
    LIP --> LSS
    LWP --> LSS
```

### 1.2 临界文件精确行数预算与 `stop-gate.mjs` 瘦身手术指南

| 目标文件 | 归属切片 | 当前行数 (`v3.0.0`) | `validate-plugin.mjs` 天花板 | `v3.1.0` 目标区间 | 强制防超限工程指令 |
| :--- | :---: | ---: | ---: | :---: | :--- |
| `plugin/hooks/lib-image-provider.mjs` *(新建)* | `be-dev-2` | `0` | **`<= 400`** *(注册入 `FOUNDATION` & `CEILINGS`)* | `240..340` 行 | 仅引 `node:fs`、`node:path`、`node:os`、`node:http`、`node:https`、`node:crypto` 与 `./lib-swarm-scope.mjs`。 |
| `plugin/hooks/lib-hero-overview-lint.mjs` *(新建)* | `be-dev-2` | `0` | **`<= 550`** *(注册入 `FOUNDATION` & `CEILINGS`)* | `360..490` 行 | 仅引 `node:fs`、`node:path`、`./lib-swarm-scope.mjs` 与 `./lib-figure-lint.mjs`。 |
| `plugin/hooks/lib-portal-hero-studio.mjs` *(新建)* | `fe-dev` | `0` | **`<= 950`** *(由 `be-dev-2` 预注册入 `CEILINGS`)* | `580..860` 行 | **不放入 `FOUNDATION_HOOK_MODULES`**（避免 `fe-dev` 触碰 `validate-plugin.mjs`；`validate-plugin.mjs:298` 仅在模块存在时校验 `950L` 上限并自动纳入三色 DFS 零环扫描）；仅引 `node:*` 与 `./lib-swarm-scope.mjs`。 |
| **`plugin/hooks/stop-gate.mjs`** *(高度临界！)* | `be-dev-2` | **`2093`** | **`<= 2100`** *(仅余 7 行！)* | **`2065..2085` 行** | **必做瘦身 + 薄接入手术**：<br>① 提取 10 行公共辅助函数 `readStopGateRecord(gateFile)` 合并 `evaluatePortableStopContract`（`L1648-1665`）与 `evaluateStopContract`（`L1985-2002`）中完全重复的 36 行 JSON 状态读取代码（净省 ~22 行）；<br>② 可选提取 `makeSimpleDirContract(re, missingMsg, relDirs, hint)` 归并 `librarian`/`methodologist`/`dev`/`integrator` 重复模板（再省 ~24 行）；<br>③ 随后薄接入 `illustrator`（`hasExpectedRoleArtifactOnDisk` +2L、`ROLE_CONTRACTS.illustrator` +9L、`expectedSuffixesForWorkerRole` +1L、`evalContractWithStageGuard` 防伪造 `HERO_VISUAL_STATUS:` +3L），总行数稳控在 `<= 2085` 行！ |
| `plugin/hooks/research-ledger-cli.mjs` | `be-dev-2` | `1259` | **`<= 1300`** *(余 41 行)* | `1278..1290` 行 | 顶层单行重导出 `lib-image-provider.mjs` 与 `lib-hero-overview-lint.mjs` 核心符号（+4L），`main()` 新增 `else if (cmd === 'image-config')` 调用 `runImageConfigCliCommand({ sub, flags, cwd, asJson })`（+6L）与 `else if (cmd === 'hero-viz-check')`（+10L）——把参数解析细节封装在 `lib-image-provider.mjs` / `lib-hero-overview-lint.mjs` 内！ |
| `plugin/hooks/lib-figure-lint.mjs` | `be-dev-2` | `824` | **`<= 900`** | `824..836` 行 | 最多仅增加 `export` 暴露既有内部纯函数（如 `ensureSafeInsideRoot`、`parseLengthToMm`），**0 行新增业务逻辑**。 |
| `plugin/hooks/lib-workspace-policy.mjs` | `be-dev-2` | `616` | **`<= 650`** | `618..622` 行 | `ROLE_PARTITION_SPECS` 新增 1 条 `['res-illustrator', ['work/overview/**'], false]`。 |
| `plugin/hooks/lib-workspace-layout.mjs` | `be-dev-2` | `2473` | **`<= 2500`** *(余 27 行)* | `2482..2490` 行 | `buildDefaultOwnershipMatrix` +1L、`initProjectWorkspace` 目录列表加 `'overview'`（同行合入 +0L）、`handoffGuardedSubtrees`/`archiveForbiddenSubtrees` 同行加 `'work/overview'`（+0L）、`checkWorkspaceLayout` 尾部 `violations.push(...lintWorkspaceHeroOverviews(canonicalRoot))`（+4L）。 |
| `plugin/hooks/lib-swarm-reactor.mjs` | `be-dev-2` | `1927` | **`<= 2000`** *(余 73 行)* | `1955..1975` 行 | `roleToSkillFolderName` 补齐 `'res-visualizer'`, `'res-art-critic'`, `'res-illustrator'`（+3L）；`parseWorkerAddSpecsAndCheckGovernance` 接入 `assertIllustratorFinalizationAndProviderReady`（+22L）。 |
| **`plugin/skills/eureka-research-swarm/SKILL.md`** | `be-dev-2` | **`112`** | **`96..116` 行** *(仅余 4 行！)* | **`113..115` 行** | 权属表新增 1 行 `res-illustrator`（+1L），Phase 3 结题段句内并入 `image-config` 提醒与 `@res-illustrator` 三路并行描述（+1~2L），写完立即校验总行数严格在 `96..116` 闭区间！ |
| `plugin/skills/eureka-research-swarm-*/SKILL.md` *(18 个)* | `be-dev-2` | `66..74` | **`64..84` 行** | **`67..78` 行** | 新建 `illustrator/SKILL.md`（目标 `72..76` 行）并同步微调 `controller`、`art-critic`、`synthesizer`、`reviewer` 的 `SKILL.md`，全部严守 `64..84` 行。 |

---

## 二、核心数据结构、模块 API 与 CLI 契约（Data Schemas & API Contracts）

### 2.1 `Substance × Style` 正交解耦蓝图与清单契约（`work/overview/<T>/`）

#### 2.1.1 `Substance` 科学拓扑真源：`work/overview/<T>/blueprint/overview-blueprint.json`
**硬契约**：只描述从唯一胜出代码 `work/topics/<T>/methods/**`（及 `work/framework/**`）提取的真实模块、源码锚点、张量流与数学公式，**严禁包含任何硬编码颜色 HEX 值或阴影装饰属性**，确保 `--overview-style` 切换时 `< 1s` 零拓扑重写直出新风格：

```json
{
  "schemaVersion": "3.1.0",
  "topicId": "T1",
  "figureId": "fig1_method_overview",
  "title": "Dynamic spectral KV budget routing with dual-stage contrastive reconstruction",
  "canvas": {
    "preset": "double",
    "widthMm": 183,
    "heightMm": 108,
    "primaryFlow": "LR"
  },
  "macroStages": [
    { "stageId": "st_1", "label": "Stage 1: Sequence Tiling" },
    { "stageId": "st_2", "label": "Stage 2: Local 3D Token Stream" },
    { "stageId": "st_3", "label": "Stage 3: Spectral Router (Ours)" },
    { "stageId": "st_4", "label": "Stage 4: Calibrated Output" }
  ],
  "macroZones": [
    { "zoneId": "zone_trunk", "panelId": "a", "stageSpan": ["st_1", "st_4"], "role": "macro_pipeline", "label": "End-to-End Inference & Training Trunk" },
    { "zoneId": "zone_zoom_op", "panelId": "b", "zoomFromModuleId": "mod_spectral_gate", "role": "micro_operator_callout", "label": "Spectral Subspace Eviction Mechanics" },
    { "zoneId": "zone_zoom_loss", "panelId": "c", "zoomFromModuleId": "mod_loss_hub", "role": "micro_loss_callout", "label": "Dual-Stage Contrastive & Reconstruction Objective" }
  ],
  "modules": [
    {
      "moduleId": "mod_input_tiler",
      "zoneId": "zone_trunk",
      "stageId": "st_1",
      "semanticRole": "input_tiling",
      "label": "Long-Context Chunk Tiler",
      "sublabel": "Sliding stride s = 256",
      "tensorOut": "X ∈ ℝ^(B×L×d)",
      "formulaLatex": "",
      "isFocal": false,
      "codeAnchor": {
        "file": "work/topics/T1/methods/spectral_router.py",
        "symbol": "ChunkTiler.partition",
        "lineStart": 14,
        "lineEnd": 38
      },
      "geometryPrimitive": {
        "kind": "perspective_input_plane",
        "params": { "skewDeg": -18, "gridRows": 8, "gridCols": 8, "unrollSlices": 5 }
      },
      "visualSlot": {
        "slotId": "slot_input_texture",
        "policy": "optional-relay-icon",
        "promptCore": "minimalist flat scientific schematic of layered sequence wave slices, zero text, zero numbers"
      }
    },
    {
      "moduleId": "mod_spectral_gate",
      "zoneId": "zone_trunk",
      "stageId": "st_3",
      "semanticRole": "novel_operator",
      "label": "Spectral KV Eviction Gate",
      "sublabel": "Dilated band + top-k sink",
      "tensorOut": "K̃, Ṽ ∈ ℝ^(B×k×d)",
      "formulaLatex": "s_i = \\|\\mathbf{U}_r^\\top \\mathbf{k}_i\\|_2^2 / \\tau",
      "isFocal": true,
      "codeAnchor": {
        "file": "work/topics/T1/methods/spectral_router.py",
        "symbol": "SpectralKVGate.select_top_k",
        "lineStart": 54,
        "lineEnd": 112
      },
      "geometryPrimitive": {
        "kind": "structured_matrix_grid",
        "params": { "order": 16, "pattern": "dilated_band", "dilation": 2, "globalSinkCols": 2 }
      }
    },
    {
      "moduleId": "mod_loss_hub",
      "zoneId": "zone_zoom_loss",
      "stageId": "st_4",
      "semanticRole": "loss_objective",
      "label": "Spectral Alignment Objective",
      "tensorOut": "ℒ_total",
      "formulaLatex": "\\mathcal{L} = \\mathcal{L}_{\\mathrm{task}} + \\lambda_1 \\mathcal{L}_{\\mathrm{spec}} + \\lambda_2 \\mathcal{L}_{\\mathrm{rec}}",
      "isFocal": false,
      "codeAnchor": {
        "file": "work/topics/T1/methods/spectral_router.py",
        "symbol": "compute_spectral_alignment_loss",
        "lineStart": 115,
        "lineEnd": 146
      },
      "geometryPrimitive": {
        "kind": "isometric_tensor",
        "params": { "variant": "latent_slab_03", "slabs": 4 }
      }
    }
  ],
  "edges": [
    {
      "edgeId": "edge_tile_to_gate",
      "source": "mod_input_tiler",
      "target": "mod_spectral_gate",
      "portOut": "east",
      "portIn": "west",
      "kind": "forward_tensor",
      "style": "solid",
      "label": "B×L×d"
    },
    {
      "edgeId": "edge_gate_to_loss",
      "source": "mod_spectral_gate",
      "target": "mod_loss_hub",
      "portOut": "south",
      "portIn": "north",
      "kind": "loss_feedback",
      "style": "dashed",
      "label": "stop-grad"
    }
  ]
}
```

#### 2.1.2 `Style` 视觉令牌真源：`work/overview/<T>/blueprint/style-dna.json`
由 `eureka_overview_composer.py` 根据 `--overview-style <preset>`（默认 **`nature-gigapath`**）与 `--sub-layout <auto|15-SubA|15-SubB>` 自动实例化落盘（精确色值 1:1 遵循 `DESIGN.md` §C.1–§C.2）：

```json
{
  "schemaVersion": "3.1.0",
  "stylePreset": "nature-gigapath",
  "subLayout": "15-SubA",
  "showStageRuler": true,
  "gridSplitRatio": [0.46, 0.54],
  "typography": {
    "fontFamily": "Helvetica, Arial, 'Liberation Sans', 'DejaVu Sans', sans-serif",
    "panelLabelPt": 8.0,
    "moduleTitlePt": 7.0,
    "sublabelPt": 6.0,
    "minPrintFloorPt": 5.0
  },
  "strokesPt": {
    "tensorEdge": 0.55,
    "matrixInnerGrid": 0.35,
    "moduleBorder": 0.75,
    "frustumAndRuler": 0.85
  },
  "isometricShading": {
    "frontDeltaL": 0.0,
    "topDeltaL": 0.08,
    "rightDeltaL": -0.11
  },
  "palette": {
    "canvas": "#FFFFFF",
    "inkPrimary": "#18181B",
    "inkSecondary": "#333333",
    "connector": "#333333",
    "zones": ["#F4D0D2", "#CBD0E4", "#CADBE9", "#EEF6EC"],
    "modulePairs": {
      "input_tiling": { "fill": "#EED6D6", "stroke": "#222222" },
      "backbone_encoder": { "fill": "#DCEBFA", "stroke": "#6C9BD2" },
      "temporal_closed_loop": { "fill": "#DCF0DC", "stroke": "#76B578" },
      "novel_operator": { "fill": "#FFECC8", "stroke": "#DF9F28", "accent": "#F4C29F" },
      "loss_objective": { "fill": "#CADBE9", "stroke": "#4A90B8" }
    },
    "matrixAccents": ["#6C5B9E", "#B87B9B", "#4A90B8", "#F4C29F"]
  },
  "relayPromptSuffix": "flat scientific schematic vector icon, Morandi muted academic palette (#F4D0D2, #CBD0E4, #DCEBFA, #FFECC8), crisp 0.75pt dark charcoal outlines, zero text, zero letters, zero numbers, isolated on transparent background"
}
```

### 2.2 `lib-image-provider.mjs` 接口契约、无密钥污染设计与 `image-config` CLI（`@be-dev-2`）

> **核心防冲突设计（避免破坏 `project.json` 的 `decisionSeal` SHA-256 签名）**：
> 经审计 `plugin/hooks/lib-decision-gate.mjs:376`，外部 TCB 决策封条会对 `<cwd>/.eureka-research-swarm/project.json` 计算整文件 `projectSha256`！因此：
> 1. **本机全局私密凭据**仅存于用户家目录 **`<stateRoot>/image-provider.json`**（默认 `~/.eureka-research-swarm/image-provider.json`，文件权限 `0o600`）；
> 2. **单课题非机密全览图授权状态**独立存于 **`<mainRoot>/.eureka-research-swarm/memory/topics/<T>/overview-policy.json`**（绝不触碰 `project.json` 字节，且 `0` 密钥字面量！），同时在 `lib-swarm-scope.mjs` `enforceHardControlFileLocks` 中锁死禁止 Worker 直接用 `write_file` 伪造 `overview-policy.json`！

#### 2.2.1 `plugin/hooks/lib-image-provider.mjs` 导出符号（由 `research-ledger-cli.mjs` 重导出）
```js
export const OVERVIEW_IMAGE_POLICIES = Object.freeze(['relay', 'tier3-approved', 'local-import']);

/** 返回 `<stateRoot>/image-provider.json` 路径（受 `EUREKA_USER_HOME` / `SWARM_STATE_ROOT` 沙箱重定向保护，便于单测隔离） */
export function resolveImageProviderConfigPath();

/** 强制掩码 API Key：如 `"sk-proj-abcdef123456"` -> `"sk-****3456"`；短串或空串绝不回显原文 */
export function maskApiKey(rawKey);

/** 幂等归一化任意第三方中转站 Base URL -> `{ baseOrigin, v1BaseUrl, generationsUrl, editsUrl }` */
export function normalizeRelayBaseUrl(rawBaseUrl);

/** 按三级优先级 (1: EUREKA_IMAGE_* env -> 2: image-provider.json -> 3: OPENAI_* env) 解析当前生效配置 */
export function resolveEffectiveImageProvider({ includeSecret = false, env = process.env } = {});

/** 原子 0600 写入/更新 image-provider.json（返回脱敏状态，绝不含明文 apiKey） */
export function saveImageProviderConfig({ baseUrl, apiKey, model = 'gpt-image-1.5', wireFormat = 'auto', providerName = 'custom-openai-relay', timeoutMs = 90000 } = {});

/** 清除本机 image-provider.json */
export function clearImageProviderConfig();

/** 发送快速连通性/鉴权探针并更新 lastVerifiedAt / lastVerifyStatus */
export async function probeImageProviderConnectivity({ prompt = '', quick = false, timeoutMs = 15000 } = {});

/** 读写单课题非机密结题全览图策略 `.eureka-research-swarm/memory/topics/<T>/overview-policy.json` */
export function readTopicOverviewPolicy(cwd, topicId, slug = pluginSlug());
export function setTopicOverviewPolicy(cwd, { topic, policy, overviewStyle = 'nature-gigapath', note = '' } = {}, slug = pluginSlug());

/**
 * 结题启动 `@res-illustrator` 前的双重守卫判定：
 *   1. 若课题未达结题态或属于 PIVOTED_* -> 返回 `{ ok: false, code: 'HERO_OVERVIEW_RESERVED_FOR_FINALIZATION', ... }`
 *   2. 若未配置中转站（或探针失败）且课题未显式登记 `tier3-approved | local-import` -> 返回 `{ ok: false, code: 'IMAGE_PROVIDER_REMINDER_REQUIRED', reminderCard, ... }`
 *   3. 放行时返回 `{ ok: true, topicId, imageMode: 'relay'|'tier3-approved'|'local-import', overviewStyle, providerSummary }`
 */
export function evaluateIllustratorLaunchGate(cwd, { topic = '', slug = pluginSlug() } = {});

/** CLI 薄入口，供 research-ledger-cli.mjs `cmd === 'image-config'` 6 行代码直接委托 */
export async function runImageConfigCliCommand({ sub, flags, cwd, asJson = false } = {});
```

#### 2.2.2 `research-ledger-cli.mjs image-config` CLI 子命令契约
```bash
# 1) 保存第三方中转站 Base URL + API Key (0600 落盘，回显强制脱敏 sk-****)
node "<plugin-root>/hooks/research-ledger-cli.mjs" image-config set \
  --base-url "https://relay.example.com" --api-key "<KEY>" [--model "gpt-image-1.5"] [--wire-format auto] [--json]

# 2) 查询配置状态与结题提醒判定 (可选 --probe-quick 与 --topic <T>)
node "<plugin-root>/hooks/research-ledger-cli.mjs" image-config status [--cwd <dir>] [--topic <T>] [--probe-quick] [--json]

# 3) 实测第三方中转站鉴权与生图解码连通性
node "<plugin-root>/hooks/research-ledger-cli.mjs" image-config test [--timeout-ms 20000] [--json]

# 4) 记录用户在提醒卡片上的显式选择 (A: relay | B: tier3-approved | C: local-import) 并解锁结题全览图
node "<plugin-root>/hooks/research-ledger-cli.mjs" image-config set-policy \
  --cwd <dir> --topic <T> --policy <relay|tier3-approved|local-import> [--overview-style nature-gigapath] [--json]

# 5) 擦除本机中转站配置
node "<plugin-root>/hooks/research-ledger-cli.mjs" image-config clear [--json]
```

### 2.3 `lib-hero-overview-lint.mjs` 8 条二值硬门禁与 `hero-viz-check` CLI（`@be-dev-2`）

#### 2.3.1 导出符号（同步由 `research-ledger-cli.mjs` 重导出）
```js
export const OVERVIEW_STYLE_PRESETS = Object.freeze([
  'nature-gigapath',          // [SYSTEM DEFAULT] Style-15 Prov-GigaPath × Style-03 MasaCtrl
  'clean-swimlane-3d',        // 01_TRELLIS × 05_SAM2
  'systems-layered-stack',    // 06_Mooncake × 25_DeepPrep
  'agentic-code-loop',        // 07_Eureka × 08_AFlow × 09_Co-STORM
  'contrast-teaser-route',    // 10_Self-RAG × 11_HippoRAG
  'algebraic-matrix-duality', // 12_Mamba-2 × 13_MatterGen × 21_Diamond
]);

export const DEFAULT_OVERVIEW_STYLE = 'nature-gigapath';

export const HERO_VIZ_LINT_RULES = Object.freeze({
  HERO_MISSING_OR_INVALID_BLUEPRINT: 'HERO_MISSING_OR_INVALID_BLUEPRINT',
  HERO_CODE_ANCHOR_BROKEN: 'HERO_CODE_ANCHOR_BROKEN',
  HERO_SVG_SEMANTIC_LAYER_MISSING: 'HERO_SVG_SEMANTIC_LAYER_MISSING',
  HERO_SHREDDED_PATH_PSEUDO_TEXT: 'HERO_SHREDDED_PATH_PSEUDO_TEXT',
  HERO_CONTAINER_NOT_PRIMITIVE: 'HERO_CONTAINER_NOT_PRIMITIVE',
  HERO_INHERITED_NATURE_BASELINE: 'HERO_INHERITED_NATURE_BASELINE',
  HERO_UNDECLARED_CONTAINER_COLLISION: 'HERO_UNDECLARED_CONTAINER_COLLISION',
  HERO_MISSING_GRAY_OR_CAPTION_MANIFEST: 'HERO_MISSING_GRAY_OR_CAPTION_MANIFEST',
});

export function runHeroVizCheck({ cwd = process.cwd(), topic = '', dir = '', strict = false } = {});
export function lintWorkspaceHeroOverviews(canonicalRoot, { strict = false } = {});
export function verifyIllustratorTurnArtifacts({ cwd, topic = '', status = 'READY_FOR_CRITIQUE' } = {});
```

#### 2.3.2 8 条静态门禁精确判定算法
1. **`HERO_MISSING_OR_INVALID_BLUEPRINT`**：校验 `blueprint/overview-blueprint.json` 与 `blueprint/style-dna.json` 存在且非软链；`overview-blueprint.json` 不得含裸 `#RRGGBB` 视觉硬编码（保持 `Substance` 纯净）；`style-dna.json` 的 `stylePreset` 必须属于 `OVERVIEW_STYLE_PRESETS`；画布宽度匹配 `89 / 120 / 183 mm`（`±1.5 mm`）、高度 `<= 170 mm`；`modules.length >= 2`、`edges.length >= 1`。
2. **`HERO_CODE_ANCHOR_BROKEN`**：对每个 `modules[i].codeAnchor`：
   - 校验 `file` 位于工作区安全相对路径（`work/topics/<T>/methods/**`、`work/framework/**` 或归档后 `work/deliverables/**`），在磁盘上为非空普通文件且无软链逃逸；
   - 读取源码校验 `1 <= lineStart <= lineEnd <= totalLines`；
   - 提取标识符末段（如 `"SpectralKVGate.select_top_k"` 取 `"SpectralKVGate"` 与 `"select_top_k"`）核验目标源码确实定义了该符号！
3. **`HERO_SVG_SEMANTIC_LAYER_MISSING`**：扫描 `export/fig1_method_overview.svg`，强制存在全部 6 个顶层语义图层 ID（`layer_01_zones`, `layer_02_containers`, `layer_03_illustrations`, `layer_04_connectors`, `layer_05_typography_and_math`, `layer_06_panel_annotations`）；**硬禁 `<foreignObject`**；每个蓝图 `moduleId` 必须存在 `data-module-id="<moduleId>"` 节点，每条 `edgeId` 必须存在 `data-edge-id="<edgeId>"` 且带 `data-source` / `data-target`。
4. **`HERO_SHREDDED_PATH_PSEUDO_TEXT`**：统计 SVG 中非空 `<text>` 节点数必须 `>= modules.length`；整图 `<path` 总数必须 **`<= 1,200`**；每个 `<symbol` 内部 `<path` 数必须 **`<= 120`**（1ms 彻底封杀整图 `vtracer` 转曲伪装矢量图的作弊路径）。
5. **`HERO_CONTAINER_NOT_PRIMITIVE`**：校验 `layer_02_containers` 下每个 `<g class="overview-module" ...>` 内必须包含原生几何容器标签（`<rect`、`<polygon`、`<ellipse` 或段数 `<= 12` 的规则参数化 `<path`）。
6. **`HERO_INHERITED_NATURE_BASELINE`**：复用 `lib-figure-lint.mjs` 核查：SVG 零 `<script>`/零 `on*=`/零外链 `http(s)://`、零 `<feDropShadow` / `shadow=1` / `sketch=1`、零 `"Figure 1:"` 顶置总标题、多面板 `a, b, c` 合规（单面板无 `a`）、`export/fig1_method_overview.pdf` 零 `/Subtype /Type3`、`export/fig1_method_overview.drawio` `compressed="false"` 且零 `DRAWIO_RESERVED_JS_PROTOTYPE_IDS`、全目录零个人路径与零 `sk-` 密钥字面量。
7. **`HERO_UNDECLARED_CONTAINER_COLLISION`**：若蓝图或提取出的同 `zoneId` 兄弟模块 `bbox: [x, y, w, h]` 之间存在未在 `allowOverlapWith` 双向声明的正面积交叠（`overlapW > 1 && overlapH > 1`），立即阻断。
8. **`HERO_MISSING_GRAY_OR_CAPTION_MANIFEST`**：校验 `preview/fig1_method_overview_gray.png` 非空存在，且 `export/overview-manifest.json` 含非空 `boldLeadTitle`（无吹嘘词）、`statisticsOrNotationDisclosure`、`stylePreset`、`imageMode` 与 `moduleCodeIndex[]`。

### 2.4 `eureka_overview_composer.py` 路线 C 编译器与 `RelayImageClient` 签名（`@be-dev-1`）

文件路径：`plugin/skills/eureka-research-swarm/scripts/eureka_overview_composer.py`（配套规范手册：`plugin/skills/eureka-research-swarm/references/visual-design/04-hero-overview-studio.md`）。

```python
OVERVIEW_STYLE_PRESETS: tuple[str, ...] = (
    "nature-gigapath",          # [SYSTEM DEFAULT] 15-SubA (46:54 T-shape) | 15-SubB (50:50 L-shape)
    "clean-swimlane-3d",
    "systems-layered-stack",
    "agentic-code-loop",
    "contrast-teaser-route",
    "algebraic-matrix-duality",
)
DEFAULT_OVERVIEW_STYLE: str = "nature-gigapath"

# --- 1. nature-gigapath 五大零依赖参数化 SVG 几何原语 ---
def derive_isometric_hsl_faces(base_hex: str) -> tuple[str, str, str]:
    """返回 (front_hex, top_hex, right_hex): L_front=L, L_top=min(0.97, L+0.08), L_right=max(0.18, L-0.11)。"""

def draw_perspective_input_plane(bbox: tuple[float, float, float, float], *, skew_deg: float = -18.0, grid: tuple[int, int] = (8, 8), unroll_slices: int = 5, asset_data_uri: str = "", palette: dict | None = None) -> str: ...
def draw_isometric_tensor(bbox: tuple[float, float, float, float], *, base_hex: str = "#EED6D6", variant: str = "voxel_cube_chain", count: int = 4, stroke_pt: float = 0.55) -> str: ...
def draw_structured_matrix_grid(bbox: tuple[float, float, float, float], *, order: int = 16, pattern: str = "dilated_band", weights: list[list[float]] | None = None, accents: list[str] | None = None) -> str: ...
def draw_stage_timeline_ruler(stages: list[dict], *, y_top: float = 10.0, stroke_pt: float = 0.85) -> str: ...
def draw_macro_to_micro_zoom_frustum(src_bbox: tuple[float, float, float, float], dst_bbox: tuple[float, float, float, float], *, sub_layout: str = "15-SubA", tint_hex: str = "#CBD0E4", alpha: float = 0.16) -> str: ...

# --- 2. 第三方中转站四重容错客户端与四角连通域 Alpha 抠图 ---
def border_flood_fill_alpha_matting(png_bytes: bytes, *, feather_px: float = 1.5) -> bytes:
    """
    8-邻域四边界连通域泛洪抠图（纯 Python Pillow/numpy，严禁调用 Windows convert 命令！）：
    - 若四角 8x8 已真透明 (alpha < 10)，直接紧致裁边返回；
    - 若中转站返回纯白/浅灰或灰白棋盘格不透明底：仅剥离与四条外边界 8-连通的背景像素，
      100% 保护图标内部白色空腔/高光不穿孔，并对 1.5px 交界带做去白边反预乘 Alpha 平滑过渡。
    """

class RelayImageClient:
    """
    读取三级优先级配置 (EUREKA_IMAGE_* -> ~/.eureka-research-swarm/image-provider.json -> OPENAI_*)：
    1) URL /v1 幂等归一化；
    2) 默认免传易致 400 的 response_format，自动双解码 b64_json / data URI / 签名 https URL (强验 PNG/WebP 魔数头)；
    3) /v1/images/edits (input_fidelity='high') -> 剥离 input_fidelity 重试 -> 回退 /v1/images/generations + HEX 色盘锚词；
    4) 返回图像自动过 border_flood_fill_alpha_matting()，绝不在日志/异常中打印明文 apiKey。
    """

# --- 3. Substance × Style 双源编译器 (6层语义 .svg + 未压缩 .drawio + Type-42 .pdf + 600dpi .png + *_gray.png) ---
def build_style_dna(style_preset: str = DEFAULT_OVERVIEW_STYLE, *, sub_layout: str = "auto", blueprint: dict | None = None) -> dict: ...

def compile_hero_overview(
    blueprint_path: str | Path,
    *,
    overview_style: str = DEFAULT_OVERVIEW_STYLE,
    sub_layout: str = "auto",
    image_mode: str = "auto",        # "auto" | "relay" | "tier3-only" | "local-import"
    work_overview_dir: str | Path | None = None,
    out_dir: str | Path | None = None,
) -> dict[str, object]: ...
```

**CLI 子命令契约**：
```bash
# 1) 编译（或 <1s 切换 --overview-style 重编译）论文 Figure 1 全览图全套产物
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" compile \
  --blueprint "work/overview/T1/blueprint/overview-blueprint.json" \
  [--overview-style <nature-gigapath|clean-swimlane-3d|systems-layered-stack|agentic-code-loop|contrast-teaser-route|algebraic-matrix-duality>] \
  [--sub-layout <auto|15-SubA|15-SubB>] \
  [--image-mode <auto|relay|tier3-only|local-import>] \
  [--out-dir "work/overview/T1/export"] [--json]

# 2) 从胜出方法源码目录扫描 AST 符号生成合法初始蓝图骨架（辅助 @res-illustrator 零幻觉锚定真实行号）
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" init-blueprint \
  --cwd "<workspace>" --topic "T1" --out "work/overview/T1/blueprint/overview-blueprint.json" [--json]

# 3) 单独对一张白底/中转站返回图执行四角 Flood-Fill Alpha 抠图净化
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" matte-icon \
  --in "raw_icon.png" --out "work/overview/T1/assets/slot_1.png" [--json]

# 4) 探测本机排版能力 (Pillow / fontTools / latex+dvisvgm / fitz / vtracer / Relay 配置状态)
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" probe [--json]
```

### 2.5 `lib-portal-hero-studio.mjs` 门户 `Layer 1.5` 采集与渲染契约（`@fe-dev`）

1. **独立字节预算与只读安全净化（`harvestTopicHeroOverview(canonicalRoot, topicId, topicStatus, options)`）**：
   - 独立预算常量：`export const MAX_HERO_STUDIO_BYTES = Math.floor(1.5 * 1024 * 1024)`（单内联位图 `<= 384 KB`，绝不扣减 `Layer 3` 定量图画廊的 `2 MiB` `MAX_TOTAL_FIGURES_BYTES`）。
   - **单课题分享隔离红线**：`isolatedMode === true` 时仅读取目标 `topicId` 的 `work/overview/<topicId>/`（或 `work/deliverables/<topicId>/paper-kit/results/overview/`）与匹配 `<topicId>-overview-*.md` 的视觉盲审结论，零兄弟课题信息泄露。
   - **SVG 白名单与 XSS 净化（`sanitizeHeroOverviewSvg`）**：剥离一切 `<script>`、`<foreignObject>`、`<iframe>`、`<object>`、`on*=` 事件处理器、`javascript:` / 外部 `http(s)://` URI（`<image href>` 仅允许 `data:image/(png|webp|jpeg);base64,...`），保留 `id`、`class`、`data-module-id`、`data-edge-id`、`data-source`、`data-target`、`data-code-*`、`data-latex`、`data-layer-label` 供前端安全交互绑定，并执行个人主目录路径与密钥正则脱敏。
   - **真实源码片段截取**：对每个 `module.codeAnchor` 只读截取 `[lineStart, min(lineEnd, lineStart + 27)]`（最多 `28` 行）源码，脱敏后写入 `heroOverview.modules[i].codeExcerpt`，同时与已采集的 `ablation_study` 表按模块名/符号做轻量匹配以填充 `ablationDelta`。
   - **未结题探索态元数据**：当课题处于 `ACTIVE` 探索期且尚无 `work/overview/<T>/export/fig1_method_overview.svg` 时，返回 `{ state: 'dormant_exploration', topicId }`（若课题为 `PIVOTED_*` 淘汰态则返回 `null` 完全隐藏），供前端渲染 `DESIGN.md` 定义的 `38px` 低打扰静默横幅。
2. **`T225` 既有门户单测三条硬兼容红线（`@fe-dev` 100% 必守！）**：
   - **红线 1**：生成的离线 HTML 总 `<script>` 标签数必须**严格等于 `2`**（`#eureka-portal-data` JSON 数据块 + 单一内联客户端脚本块，`lib-portal-hero-studio.mjs` 导出的客户端辅助函数以字符串/函数源码拼入现有的第 2 个 `<script>` IIFE 内，**严禁新增第 3 个 `<script>` 标签**！）；
   - **红线 2**：`EurekaPortalEngine.convertTableToLatexTabular(table)` 无参默认保持单行 `booktabs` 输出；
   - **红线 3**：`EurekaPortalEngine.parseHashRoute(hash)` 仅返回 URL Hash 中显式存在的键（如可选 `#topic=T1&heroMod=mod_spectral_gate`，未出现时绝不注入默认键）。

---

## 三、结题专属触发、强制中转站提醒与四路径（Happy / Nil / Empty / Error）状态机

### 3.1 结题专属触发与第三方中转站提醒状态转移图

```mermaid
stateDiagram-v2
    [*] --> DormantExploration: Phase 0 Kickoff / Phase 1 R0 / Phase 2 r01..r10 MILESTONE_READY (0-Token)
    DormantExploration --> HardBlockedEarly: 探索期或 PIVOTED_* 淘汰课题尝试派发 @res-illustrator / 写 work/overview/**
    HardBlockedEarly --> DormantExploration: 内核硬拒 HERO_OVERVIEW_RESERVED_FOR_FINALIZATION

    DormantExploration --> FinalizationProviderCheck: 用户拍板唯一胜出课题进入 COMPLETED 结题交付论文包
    FinalizationProviderCheck --> MandatoryUserReminder: 未配置中转站 (或探针失败) 且未登记 tier3-approved / local-import
    MandatoryUserReminder --> RelayConfiguredReady: 用户选 A -> image-config set & test (0600 落盘永久复用)
    MandatoryUserReminder --> ParametricApprovedReady: 用户选 B -> image-config set-policy --policy tier3-approved
    MandatoryUserReminder --> LocalImportReady: 用户选 C -> image-config set-policy --policy local-import
    FinalizationProviderCheck --> RelayConfiguredReady: 已配置中转站且连通正常

    RelayConfiguredReady --> ParallelFinalizationTriad: 三路无锁并行 (@fw-reproducer || @res-illustrator || @res-visualizer)
    ParametricApprovedReady --> ParallelFinalizationTriad
    LocalImportReady --> ParallelFinalizationTriad

    ParallelFinalizationTriad --> HeroVizLintGate: @res-illustrator 编译 6层 .svg/.drawio/.pdf/*_gray.png
    HeroVizLintGate --> ParallelFinalizationTriad: hero-viz-check --strict 8项任一失败 (stop-gate 阻断)
    HeroVizLintGate --> BlindArtCritique: HERO_VISUAL_STATUS: READY_FOR_CRITIQUE / REVISED

    BlindArtCritique --> ParallelFinalizationTriad: Strike 1..2 ART_VERDICT: REVISE_* (<1s 0-Token 本地 recompose)
    BlindArtCritique --> SynthesizerArchive: ART_VERDICT: PASS (或满 3-Strike 硬件全绿披露放行)
    SynthesizerArchive --> ReviewerIsomorphismAudit: @res-synthesizer 归档 fig1_method_overview.* + 刷新门户 Layer 1.5
    ReviewerIsomorphismAudit --> [*]: @res-reviewer 1:1 源码计算图同构终审 VERDICT: PASS
```

### 3.2 全链路四路径边界矩阵（Happy / Nil / Empty / Error 4-Path Matrix）

| 子系统 / 模块 | Happy Path（标准成功路径） | Nil Path（缺失可选依赖 / 未配中转站） | Empty Path（探索休眠 / 空槽位 / `PIVOTED_*`） | Error Path（畸形输入 / 越权 / 幻觉与转曲作弊） |
| :--- | :--- | :--- | :--- | :--- |
| **`lib-image-provider.mjs` & 提醒门禁** | `~/.eureka-research-swarm/image-provider.json`（`0600`）或 `EUREKA_IMAGE_*` 已配置且探针 `200 OK`：返回脱敏 `sk-****` 摘要，放行混合旗舰生图。 | 结题时未配置任何 Key 且未设 `overview-policy.json`：**绝不静默降级**，立即返回 `IMAGE_PROVIDER_REMINDER_REQUIRED` 触发 `@user-liaison` A/B/C 提醒卡片。 | 用户显式选 `B (tier3-approved)` 或 `--image-mode tier3-only`：`0` 网络调用直通 `nature-gigapath` 5 大 3D/矩阵几何原语编译纯矢量全览图。 | ① 中转站 `401/403/Timeout` $\rightarrow$ 更新 `lastVerifyStatus: "ERROR"` 并触发提醒门禁；② Worker 试图直写 `overview-policy.json` 或回显明文 Key $\rightarrow$ 内核硬拒并脱敏。 |
| **`RelayImageClient` & 四角抠图** | 中转站支持 `/v1/images/edits` 原生透明 RGBA PNG：魔数校验通过后紧致裁边嵌入 `layer_03_illustrations`。 | 中转站不支持 `/edits` 或不认 `input_fidelity` / `response_format`：自动剥离字段重试或回退 `/v1/images/generations` + 色盘 HEX 锚词；支持 OSS 签名 `url` 流式下载。 | 蓝图 `visualSlot: null`（如 `algebraic-matrix-duality` 纯数学模式）：跳过所有 API 请求，100% 走精确数学矩阵与公式矢量生成。 | ① 中转站吞透明通道返回纯白底或灰白棋盘格 $\rightarrow$ **8-邻域四边界 Flood-Fill Alpha 抠图**剥净外底且不穿孔内部白区；② 网关返回 HTML 报错页伪装 200 $\rightarrow$ PNG/WebP 魔数头校验直接拦截报错。 |
| **`eureka_overview_composer.py`** | 本机含 `Pillow + fontTools + latex + dvisvgm`：`< 1s` 编译 `nature-gigapath`（或其余 5 套预设）6 层 `.svg` + 未压缩 `.drawio` + 零 Type-3 `.pdf` + `*_gray.png`。 | 容器无 `latex/dvisvgm` 或无 `vtracer`：公式无缝回退 `matplotlib.mathtext`（`svg.fonttype='none'`），微图元以 `600 DPI` RGBA `<image>` 无损入槽，严禁调 Windows `convert`。 | 单面板构图（无 `microCallouts`）：自动省略面板标号 `a`（严守 Nature 单图不标 `a` 铁律），全幅铺开端到端主干。 | 非法 `--overview-style`、画布高 `> 170 mm`、蓝图硬编码颜色 HEX 或空模块列表：抛出具名异常并以非零码退出。 |
| **`lib-hero-overview-lint.mjs` (`hero-viz-check`)** | 8 项静态门禁全绿（真实 `codeAnchor`、6 层 `<g>`、原生 `<text>`、`<path> <= 1200`、零碰撞、零 Type-3、零保留字 ID）：`< 25ms` 返回 `ok: true`。 | 历史 `v2.x / v3.0.0` 课题无 `work/overview/` 目录：`lintWorkspaceHeroOverviews` 返回 `[]`（零误杀既有工作区）。 | `work/overview/<T>/export/` 为空：`verifyIllustratorTurnArtifacts` 在 `stop-gate.mjs` 阻断 `@res-illustrator` 交卷。 | ① 捏造源码不存在的函数/行号越界 $\rightarrow$ `HERO_CODE_ANCHOR_BROKEN`；② 整图 `vtracer` 碎路径 `> 1200` 或含 `<foreignObject>` $\rightarrow$ `HERO_SHREDDED_PATH_PSEUDO_TEXT` / `HERO_SVG_SEMANTIC_LAYER_MISSING`；③ 兄弟框重叠 $\rightarrow$ `HERO_UNDECLARED_CONTAINER_COLLISION`。 |
| **结题专属触发与 18 角色沙箱** | 唯一赢家进入 `COMPLETED`：三路无锁并行（`@fw-reproducer` $\parallel$ `@res-illustrator` $\parallel$ `@res-visualizer`），物理目录零交集。 | `Lite` 预设显式结题：支持轻量 `tier3-approved` 快速产出纯矢量全览图，`@res-art-critic` 与 `@res-reviewer` 仍独立只读把关。 | `Phase 0 ~ Phase 2 (MILESTONE_READY)` 与 `PIVOTED_*` 淘汰课题：`@res-illustrator` `0-Token` 物理休眠。 | ① 探索期或淘汰课题调 `swarm add --name res-illustrator` $\rightarrow$ `HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`；② 非 `@res-illustrator` 写 `work/overview/**` 或 `@res-illustrator` 写 `work/figures/**` $\rightarrow$ `pre-tool-write` 硬拒 + `PostTurn` 回滚。 |
| **门户 `Layer 1.5` (`lib-portal-hero-studio.mjs`)** | `#FCFBF9` 印张展台（深浅双主题保真）+ 4 防伪徽章 + 点击模块展开 `Code-Truth & Math Drawer` + 拉帘滑块 + `B&W` + 6 层开关 + `X-Ray` + `figure*` 复制。 | 纯参数化 `Tier-3` 无 `stage1_style_master.png`：自动隐藏 `Draft ⇄ Vector` 拉帘控件（零失效空按钮），展示 `Pure Parametric Vector Mode` 状态签。 | 探索期未结题课题：折叠为 `38px` 单行静默提示条；`PIVOTED_*` 淘汰课题彻底隐藏 `Layer 1.5`。 | SVG 含恶意 `<script onload>` 或超大 `> 1.5 MiB`：白名单净化剥离危险节点，超预算资产转相对路径一键复制卡片，绝不连累 `Layer 1/2/3` 渲染。 |

---

## 四、18 角色 SSOT 全链路同步清单与既有测试断言耦合防回归表

### 4.1 内核、适配器、技能与文档 18 角色 SSOT 同步清单（`17 → 18` 专家 & `v3.0.0 → v3.1.0`）

| 序号 | 文件路径 | 负责切片 | 精确修改契约与防踩坑要点 |
| :-: | :--- | :---: | :--- |
| 1 | `scripts/host-adapters.mjs` | `be-dev-2` | `ROLE_SUFFIX_META` 新增第 18 项：<br>`illustrator: { rosterName: 'res-illustrator', title: 'Hero Method Overview Illustrator (Dual-Anchor Editable SVG & 6-Style Studio)', readonly: false, rooFileRegex: '^work/overview/.*$' }`（确保 9 大宿主自动派生 `res-illustrator` 代理/模式配置）。 |
| 2 | `scripts/validate-plugin.mjs` | `be-dev-2` | ① `FOUNDATION_HOOK_MODULES` 新增 `'lib-image-provider.mjs'` 与 `'lib-hero-overview-lint.mjs'`；<br>② `HOOK_MODULE_LINE_CEILINGS` 新增 `'lib-image-provider.mjs': 400`、`'lib-hero-overview-lint.mjs': 550`、`'lib-portal-hero-studio.mjs': 950`；<br>③ L385 错误消息 `SSOT 17-role registry parity mismatch...` 更新为 `SSOT 18-role registry parity mismatch...`（**同步更新 `tests/eureka-v28-standard-architecture.test.mjs:1305` 正则**！）。 |
| 3 | `plugin/hooks/lib-workspace-policy.mjs` | `be-dev-2` | `ROLE_PARTITION_SPECS` 新增 `['res-illustrator', ['work/overview/**'], false]`（使 `CANONICAL_ROLE_PARTITIONS` 冻结键数从 `17` 变为 `18`）。 |
| 4 | `plugin/hooks/lib-swarm-scope.mjs` | `be-dev-2` | ① 新增并导出 `isIllustratorRole(role, baseRole)`；<br>② `EXPLICIT_ROLE_SUFFIX_MAP` 新增 `['illustrator', 'res-illustrator']`、`['res-illustrator', 'res-illustrator']`；`BUILTIN_ROSTER_BASE_SET` 新增 `'res-illustrator'`；<br>③ `BUILT_IN_INVARIANTS` 新增 `'illustrator-overview-sandbox-isolation'`（`allowOnlyGlobs: ['work/overview/**']`），并在 `verifier`、`art-critic`、`visualizer`、`reproducer`、`lead`、`controller`、`curator`、`extForbidden` 的 `denyGlobs` 中补入 `'work/overview/**'`；<br>④ `enforceHardKernelInvariants` 增加反向隔离守卫：`work/overview/**` 仅允许 `isIllustratorRole` 写入（且当课题未处于结题放行态、或处于 `kickoffBlockedGlobs` / `decisionBlockedGlobs` / `retroBlockedGlobs` 时一律硬拒写 `work/overview/**`，报 `HERO_OVERVIEW_RESERVED_FOR_FINALIZATION` 或对应治理锁码）；<br>⑤ `enforceHardControlFileLocks` 保护 `.eureka-research-swarm/memory/topics/*/overview-policy.json` 免遭 Worker 直接用文件工具篡改。 |
| 5 | `plugin/hooks/lib-hook-adapter.mjs` | `be-dev-2` | L635 `SUFFIX_TO_CANONICAL_ROLE` 补齐 `visualizer`/`res-visualizer`、`art-critic`/`res-art-critic`、`illustrator`/`res-illustrator`；L667 `DIRECT_EUREKA_ROSTER_ROLES` 补齐 `'res-visualizer'`、`'res-art-critic'`、`'res-illustrator'`。 |
| 6 | `plugin/hooks/lib-swarm-reactor.mjs` | `be-dev-2` | ① L408 `roleToSkillFolderName` 补齐 `'res-visualizer': 'visualizer'`、`'res-art-critic': 'art-critic'`、`'res-illustrator': 'illustrator'`；<br>② `isFrozenReactorExecutionWorker` / `isAddBlockedOnDecisionWorker` / `isAddBlockedOnRetroWorker` 纳入 `res-illustrator`（及 `res-visualizer`）；<br>③ `parseWorkerAddSpecsAndCheckGovernance` 对 `res-illustrator` 调用 `evaluateIllustratorLaunchGate` 强制执行 **`HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`** 与 **`IMAGE_PROVIDER_REMINDER_REQUIRED`**！ |
| 7 | `plugin/hooks/stop-gate.mjs` | `be-dev-2` | 先按 `§1.2` 归并 `readStopGateRecord` 省出 ~22 行，再接入 `illustrator`（`HERO_VISUAL_STATUS: READY_FOR_CRITIQUE\|REVISED\|BLOCKED` + `evalContractWithStageGuard` 防其他角色伪造 `HERO_VISUAL_STATUS:` + 薄调用 `verifyIllustratorTurnArtifacts`），严控总行数 `<= 2085 / 2100` 行！ |
| 8 | `plugin/hooks/lib-workspace-layout.mjs` | `be-dev-2` | `buildDefaultOwnershipMatrix` 增加 `res-illustrator: ['work/overview/**']`；工作区初始化与受保护子树列表并入 `work/overview`；`checkWorkspaceLayout` 薄调用 `lintWorkspaceHeroOverviews(canonicalRoot)`。 |
| 9 | `plugin/hooks/research-ledger-cli.mjs` | `be-dev-2` | 重导出 `lib-image-provider.mjs` 与 `lib-hero-overview-lint.mjs` 公共符号，薄挂载 `image-config` 与 `hero-viz-check` 两个顶层命令（严控总行数 `<= 1290 / 1300` 行）。 |
| 10 | `plugin/hooks/lib-board-store.mjs` | `be-dev-2` | L129 `cachedPluginManifestVersion` 由 `'3.0.0'` 更新为 `'3.1.0'`。 |
| 11 | `plugin/skills/eureka-research-swarm-illustrator/SKILL.md` 及关联技能 | `be-dev-2` | 新建 `illustrator/SKILL.md`（`72..76` 行，命中 `64..84L`）；同步微调 `controller`（结题 `image-config` 预检提醒 + 三路并行）、`art-critic`（全览图 3 秒动线/零穿字/灰度 3D 明度双审）、`synthesizer`（只读合入 `work/overview/<T>/export/fig1_method_overview.*`）、`reviewer`（`Figure 1 <-> code/method/` 1:1 计算图同构终审）；主控 `SKILL.md` 严锁 `96..116` 行！ |
| 12 | `plugin/plugin.json`, `package.json`, `examples/swarm-ownership.example.json`, `ARCHITECTURE.md`, `README.md` | `be-dev-2` | 版本号统一升至 `"3.1.0"`；`examples/swarm-ownership.example.json` 增加 `res-illustrator`；`ARCHITECTURE.md` 与 `README.md` 同步 `v3.1.0`、`18+1`（19）角色、`38` 无环模块、`--overview-style` 6 预设与 `image-config` / `hero-viz-check` 文档。 |
| 13 | `plugin/hooks/lib-portal-{hero-studio,collector,renderer}.mjs` & `docs/**` | `fe-dev` | 实现 `lib-portal-hero-studio.mjs` 并薄接入 collector/renderer；升级 `docs/js/showcase-data.js`（`version: 'v3.1.0'`, `agents` `18 → 19` 新增 `@res-illustrator`）、`docs/index.html` 版本徽章，运行 `node scripts/build-showcase.mjs` 重新生成 `docs/eureka-showcase-standalone.html`。 |

### 4.2 既有 `tests/*.test.mjs` 耦合行号全量排查与并行兼容断言指南

> **⚡ Wave 2 并行工作树模块计数防冲突技巧（`@be-dev-2` 必看）**：
> 在 Wave 2 并行开发期间，`@be-dev-2` 新增 2 个 Hook 模块（`35 + 2 = 37`），`@fe-dev` 新增 1 个 Hook 模块 `lib-portal-hero-studio.mjs`（合流后 `35 + 3 = 38`）。为确保 `@be-dev-2` 在合流前独立跑单测与 Wave 3 三路合流后跑全量 `npm test` **100% 双态全绿**，在 `T311`、`T320`、`T3001` 及新测试中断言 `checkedModules` 时统一采用动态存在性表达式：
> ```js
> const expectedHookModules = fs.existsSync(path.join(PLUGIN_DIR, 'hooks', 'lib-portal-hero-studio.mjs')) ? 38 : 37;
> assert.equal(archRes.checkedModules, expectedHookModules);
> ```

| 测试文件 | 负责切片 | 精确行号 | `v3.0.0` 既有硬编码断言 | `v3.1.0` 必改目标值 |
| :--- | :---: | :-: | :--- | :--- |
| `tests/eureka-research.test.mjs` | `be-dev-2` | `L2478` | `assert.equal(roleDirs.length, 17)` | 更新为 `18` |
| `tests/eureka-v20-installer.test.mjs` | `be-dev-2` | `L69, L92, L123, L562, L578` | `claude.agents` / `specialistSkills` / `customModes` / `roleDirs` 为 `17`；`manifest.version === '3.0.0'` | 角色计数统一更新为 `18`（并补 `assert.ok(cfg.claude.agents['res-illustrator.md'])`）；版本更新为 `'3.1.0'` |
| `tests/eureka-v21-decision-gate.test.mjs` | `be-dev-2` | `L1588` | `assert.equal(initRes.result.serverInfo.version, '3.0.0')` | 更新为 `'3.1.0'`（保留 `L545-562` `ext-plotter` 用例不动） |
| `tests/eureka-v24-sticky-session.test.mjs` | `be-dev-2` | `L627` | `assert.equal(installed.version, '3.0.0')` | 更新为 `'3.1.0'` |
| `tests/eureka-v28-standard-architecture.test.mjs` | `be-dev-2` | `L1016, L1083, L1130, L1305` | `serverInfo.version === '3.0.0'`；`ledgerKeys.length === 153`；`CANONICAL_ROLE_PARTITIONS` 键数 `17`；`/SSOT 17-role registry parity mismatch/` | 版本 `'3.1.0'`；`ledgerKeys.length` 同步为重导出 `lib-image-provider` + `lib-hero-overview-lint` 后的精确导出数；分区键数 `18`；L1305 正则更新为 `18-role` |
| `tests/eureka-v29-integration.test.mjs` | `be-dev-2` | `L134` (`T311`) | `assert.equal(archRes.checkedModules, 35)` | 改为 `expectedHookModules`（`37` / 合流后 `38`） |
| `tests/eureka-v291-integration.test.mjs` | `be-dev-2` | `L132` (`T320`) | `assert.equal(archRes.checkedModules, 35)` | 改为 `expectedHookModules`（`37` / 合流后 `38`） |
| `tests/eureka-v30-roles-and-lint.test.mjs` | `be-dev-2` | `L217, L245, L260, L275` (`T3001`) | `checkedModules === 35`；`roleSkillDirs.length === 17`；`hostRoleNames.length === 17`；`Object.keys(ledgerMod).length === 153` | `checkedModules` 改为 `expectedHookModules`；角色数更新为 `18`；`ledgerMod` 导出数与 `T268` 同步一致 |
| `tests/showcase-ui.test.mjs` | **`fe-dev`** | `L518, L547, L552, L689, L772` | `data.agents.length === 18`（17+1）；`data.meta.version === 'v3.0.0'`；`indexHtml`/`standaloneHtml` 匹配 `v3.0.0`；`agents-grid` 子节点 `18` | `agents` 与 `agents-grid` 更新为 `19`（`18 + 1 @user-liaison`）；对应角色分组计数 +1；版本断言全部更新为 `'v3.1.0'` / `/\bv3\.1\.0\b/`（并禁残留 `v3.0.0` 旧徽章） |

---

## 五、Wave 2 三路 100% 互斥并行切片矩阵（`.gstack/swarm-ownership.json` 映射）

> **零花括号扁平顶层锁保证**：`.gstack/swarm-ownership.json` 已按顶层扁平角色键落盘，全部 `allow` / `deny` 规则均展开为无 `{a,b}` 花括号的标准 Glob，三路开发者的可写集合两两交集严格为 $\varnothing$。

| 并行切片角色 | 核心研发交付物 | 独占可写路径（`allow`） | 专属验收自检命令 |
| :--- | :--- | :--- | :--- |
| **`@be-dev-1`** | **路线 C 全览图双锚点编译器、6 大风格预设、`nature-gigapath` 5 大几何原语、`RelayImageClient` + 四角 Flood-Fill 抠图、`04` 视觉手册** | • `plugin/skills/eureka-research-swarm/scripts/**`（新建 `eureka_overview_composer.py`，保持 `eureka_viz.py` / `plot_evolution.py` 兼容）<br>• `plugin/skills/eureka-research-swarm/references/visual-design/**`（新建 `04-hero-overview-studio.md`）<br>• `tests/eureka-v31-hero-overview-composer.test.mjs`（及 `tests/eureka-v30-nature-viz-engine.test.mjs`） | `node --test tests/eureka-v31-hero-overview-composer.test.mjs tests/eureka-v30-nature-viz-engine.test.mjs` |
| **`@be-dev-2`** | **18 角色 SSOT 内核、`lib-image-provider.mjs`、`lib-hero-overview-lint.mjs`、结题专属触发硬锁、`image-config` & `hero-viz-check` CLI、`illustrator/SKILL.md` 与 `v3.1.0` 文档/断言同步** | • `plugin/hooks/lib-image-provider.mjs`, `lib-hero-overview-lint.mjs`, `lib-figure-lint.mjs`, `lib-swarm-scope.mjs`, `lib-workspace-policy.mjs`, `lib-workspace-layout.mjs`, `lib-hook-adapter.mjs`, `lib-swarm-reactor.mjs`, `stop-gate.mjs`, `research-ledger-cli.mjs`, `swarm-mcp-server.mjs`, `lib-board-store.mjs`, `forge-agent-cli.mjs`<br>• `scripts/host-adapters.mjs`, `scripts/validate-plugin.mjs`<br>• `plugin/skills/eureka-research-swarm-{illustrator,visualizer,art-critic,controller,synthesizer,reviewer}/**`<br>• `plugin/skills/eureka-research-swarm/{SKILL.md, references/*.md}`<br>• `plugin/plugin.json`, `package.json`, `examples/swarm-ownership.example.json`, `ARCHITECTURE.md`, `README.md`<br>• 既有 23 个内核测试文件 + 专属 `tests/eureka-v31-illustrator-and-relay.test.mjs` | `node scripts/validate-plugin.mjs && node --test tests/eureka-v31-illustrator-and-relay.test.mjs tests/eureka-v30-roles-and-lint.test.mjs tests/eureka-v28-standard-architecture.test.mjs` |
| **`@fe-dev`** | **门户 `lib-portal-hero-studio.mjs` + `Layer 1.5 · Hero Overview Interactive Studio` 接入 + Showcase `v3.1.0`（19 角色）升级** | • `plugin/hooks/lib-portal-hero-studio.mjs`, `plugin/hooks/lib-portal-collector.mjs`, `plugin/hooks/lib-portal-renderer.mjs`<br>• `docs/index.html`, `docs/eureka-showcase-standalone.html`, `docs/css/**`, `docs/js/**`, `docs/assets/**`<br>• `tests/showcase-ui.test.mjs`, `tests/eureka-v30-portal-observatory.test.mjs`, `tests/eureka-v31-portal-hero-studio.test.mjs` | `node scripts/build-showcase.mjs && node --test tests/eureka-v31-portal-hero-studio.test.mjs tests/eureka-v30-portal-observatory.test.mjs tests/showcase-ui.test.mjs tests/eureka-v26-interactive-portal.test.mjs` |

---

## 六、技术参考技能、15 大开源项目与 25 张顶刊真迹架构映射表

| 参考类别与来源 | 实读 / 核验范围 | 固化至 `v3.1.0` 架构的核心工程机制 | 明确封禁的反模式与工程陷阱 | 代码与门禁落点 |
| :--- | :--- | :--- | :--- | :--- |
| **`ppt-redesign-image.skill.md`** | `L27-185` | 视觉层与事实层绝对剥离（生图模型禁画文字/公式/拓扑）；前置封存 `Style DNA`；`Pillow + fontTools` 字体预检与未声明重叠碰撞硬失败；`recompose` `0-Token` `<1s` 本地排版返修。 | 剔除扁平 `1920×1080` 栅格页与固定顶栏坐标锁，升级为 6 层语义可编辑 `.svg` + `.drawio`。 | `eureka_overview_composer.py`, `HERO_UNDECLARED_CONTAINER_COLLISION` |
| **`pdf-to-ppt-vision-0728.skill.md`** | `L15-90` | 先建源码证据矩阵再分配模块槽位（无代码实证模块直接删减绝不凑数）；图文表三模态分治（公式强制走 `latex+dvisvgm` / `mathtext` 矢量编译）。 | 剔除 20 页 `.pptx` 模板页序耦合，改为从胜出 `methods/` 源码正向绑定 `codeAnchor`。 | `HERO_CODE_ANCHOR_BROKEN`, `illustrator/SKILL.md` |
| **15 大 GitHub 高赞开源项目** | `excalidraw`, `mermaid`, `diagrams`, `next-ai-draw-io`, `d2`, `PlotNeuralNet`, `penrose`, `svgedit`, `vtracer`, `PaperBanana`, `AutoFigure-Edit`, `DeTikZify`, `SVGDreamer` 等 | `penrose` `Substance × Style` 正交解耦；`diagrams` 确定性拓扑 + 透明图元槽；`d2` 嵌套容器与通道正交避障布线；`next-ai-draw-io` 未压缩 `.drawio` 双源输出；`SVGDreamer` / `svgedit` 6 层 `<g>` 隔离与显隐透视。 | 硬禁 `mermaid` `<foreignObject>` 丢字陷阱；硬禁 `PlotNeuralNet` 伪 3D 遮挡；硬禁整图 `vtracer` 碎路径假文字（`>1200` `<path>`）；硬禁抢占实验显存的重型本地 `SAM/OCR/diffvg` 模型与 Windows 裸 `convert` 同名命令陷阱。 | `lib-hero-overview-lint.mjs` (8 大门禁), `lib-portal-hero-studio.mjs` |
| **25 张顶刊全览图真迹 (`01..25`)** | `15_Prov-GigaPath` (*Nature* 2024) × `03_MasaCtrl` (ICCV 2023) + `16..25` *Nature* 家族 + `01..14` 五大流派 | 提炼 **6 套全保留可插拔预设**，锁定 `nature-gigapath` 为系统全局 `DEFAULT`（`15-SubA` `46:54` T 型 & `15-SubB` `50:50` L 型、莫兰迪色盘、HSL 三面无渐变等轴测 3D 张量、`16×16` `<rect>` 稀疏矩阵、顶部阶段标尺、半透明+双虚线放大视锥）。 | 剔除含大面积实验柱状图拼盘的半架构图与纯照片拼贴，保持 100% 纯方法技术路线全览叙事。 | `OVERVIEW_STYLE_PRESETS`, `DESIGN.md` Domain C, `04-hero-overview-studio.md` |
