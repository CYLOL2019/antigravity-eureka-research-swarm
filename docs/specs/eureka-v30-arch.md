# Eureka Research Swarm `v3.0.0` 系统技术架构与零冲突研发契约规范（System Architecture Specification）

> **文档状态**：`APPROVED FOR WAVE 2 PARALLEL IMPLEMENTATION & WAVE 3 VERIFICATION`  
> **目标版本**：`v3.0.0`（演进自 `v2.9.1`，`15 → 17` 内置专家角色 + `@user-liaison` 双环协同，`33 → 34` 单向无环 Hook 模块 `CYCLES: []`）  
> **技术架构负责人**：`@architect`（依据 `gstack-plan-eng-review` 零静默失败、高内聚低耦合、显式单向边界原则编制）  
> **上游对齐真源**：
> - 产品需求规范（PRD）：`docs/specs/eureka-v30-spec.md`（`@pm-ceo`）
> - 视觉与交互设计真源（Visual SSOT）：`DESIGN.md`（`@ux-designer`）
> - 并行文件锁真源（Swarm Lock SSOT）：`.gstack/swarm-ownership.json`（`@architect`）

---

## 一、高内聚低耦合模块分层架构与单向无环依赖校验（Acyclic Kernel Layering）

### 1.1 四层单向无环依赖拓扑（`34` Hook Modules · `CYCLES: []`）

为严守全局开发规范（高内聚、低耦合、显式模块边界、杜绝 God File 膨胀）及 `scripts/validate-plugin.mjs` 的三色 DFS 零环审计（`validateHooksArchitectureContract`），`v3.0.0` 将全部科研图表静态门禁高内聚收敛至全新的 **Layer 1 基础模块 `plugin/hooks/lib-figure-lint.mjs`**。上层状态守卫（`stop-gate.mjs`、`lib-workspace-layout.mjs`）与 CLI 门面（`research-ledger-cli.mjs`）仅通过 **5~15 行薄委托调用**接入，确保零破行数天花板。

```mermaid
flowchart TD
    subgraph L3["Layer 3 · TOP_LEVEL_HOOK_ENTRYPOINTS & CLI Facades (严禁被 lib-*.mjs 反向导入)"]
        SG["stop-gate.mjs (2051 -> ~2082 / <=2100L)\nStop 状态机 + Anti-Impersonation + 薄委托图表门禁"]
        RLC["research-ledger-cli.mjs (1243 -> ~1268 / <=1300L)\n新增 viz-check 子命令 + 公共符号重导出"]
        FAC["forge-agent-cli.mjs (<=650L)\n动态铸造守卫 (保留 ext-plotter 决策门兼容)"]
        PTW["pre-tool-write.mjs / pre-tool-command.mjs\n零信任写锁与命令沙箱入口"]
        SMS["swarm-mcp-server.mjs\n跨宿主 stdio MCP 服务"]
    end

    subgraph L2["Layer 2 · HIGHER_LAYER_HOOK_MODULES (领域编排与观测台渲染)"]
        LWL["lib-workspace-layout.mjs (2451 -> ~2476 / <=2500L)\n工作区结构/目录创建 + 5行薄委托 lintWorkspaceFigures"]
        LPC["lib-portal-collector.mjs (2794 -> ~2930 / <=3800L)\n多格式图束聚合 + figure-manifest + 4图型采集"]
        LPR["lib-portal-renderer.mjs (3130 -> ~3550 / <=3800L)\nDistill.pub × Nature 零CDN学术观测台渲染器"]
        LBS["lib-board-store.mjs\n看板存储与插件版本回退常量 (3.0.0)"]
    end

    subgraph L1["Layer 1 · FOUNDATION_HOOK_MODULES (仅允许导入 node:* 与 ./lib-swarm-scope.mjs)"]
        LFL["NEW: lib-figure-lint.mjs (<=900L)\nEureka-Nature-Baseline 9大静态门禁核心引擎"]
        LWP["lib-workspace-policy.mjs (611 -> ~619 / <=650L)\n17角色声明式沙箱分区 SSOT (CANONICAL_ROLE_PARTITIONS)"]
        LEP["lib-evidence-policy.mjs (289 / <=300L)\n保持不动，严禁塞入图表校验逻辑"]
    end

    subgraph L0["Layer 0 · KERNEL TCB ROOT (仅允许导入 node:*)"]
        LSS["lib-swarm-scope.mjs (3056 -> ~3110 / <=3800L)\n17角色身份谓词 + 双向物理隔离硬不变量"]
    end

    subgraph PY["Domain A · Python & Vector Dual-Engine (plugin/skills/eureka-research-swarm/scripts/)"]
        MPL["styles/eureka-nature.mplstyle\nNature 1:1 印刷令牌 (Type 42 / L型轴 / Okabe-Ito)"]
        EVZ["eureka_viz.py\ndef plot_*(ax, ...) -> ax 7类出版图原语 + 三级无头Draw.io/SVG导出"]
        PEV["plot_evolution.py\n100% 向下兼容 CLI + 委托 eureka_viz / Nature 纯标准库 SVG"]
    end

    SG --> LFL
    SG --> LWP
    SG --> LSS
    RLC --> LFL
    RLC --> LWL
    RLC --> LPR
    LWL --> LFL
    LWL --> LSS
    LPR --> LPC
    LPC --> LSS
    LWP --> LSS
    LFL --> LSS
    PTW --> LWP
    PTW --> LSS
    PEV --> EVZ
    EVZ --> MPL
```

### 1.2 行数天花板预算与单向依赖硬门禁核验表

`scripts/validate-plugin.mjs` 对每个 Hook 模块、主控 `SKILL.md`、专家 `SKILL.md` 与 `plugin/rules/AGENTS.md` 执行字节/行数级静态门禁。Wave 2 各切片必须严格控制在以下预算内：

| 目标文件 | 归属切片 | 既有行数 (`v2.9.1`) | 门禁上限 (`validate-plugin.mjs`) | `v3.0.0` 目标区间 | 防膨胀高内聚策略 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `plugin/hooks/lib-figure-lint.mjs` *(新增)* | `be-dev-2` | `0` | **`<= 900`** *(注册入 `HOOK_MODULE_LINE_CEILINGS`)* | `520..780` 行 | 收拢全部 PDF Type 3、SVG `<text>`/安全、Draw.io XML/保留 `id`、`figure-contract`、`figure-manifest`、`*_gray.png` 审计逻辑；**仅导入 `node:fs`、`node:path` 与 `./lib-swarm-scope.mjs`**。 |
| `plugin/hooks/stop-gate.mjs` | `be-dev-2` | `2051` | **`<= 2100`** *(仅余 49 行！)* | `2076..2092` 行 | **严禁在 `stop-gate.mjs` 内写正则扫图代码**！仅增：① `TERMINAL_ROLE_STATUS_RE` 扩展 `ART_VERDICT`（同1行改写）；② `impersonatingArtCritic` 1个分支（~6行）；③ `expectedSuffixesForWorkerRole` / `hasExpectedRoleArtifactOnDisk` 2行映射；④ `ROLE_CONTRACTS.visualizer` 与 `ROLE_CONTRACTS['art-critic']` 薄调用 `verifyVisualizerTurnArtifacts()` / `verifyArtCriticTurnArtifacts()`（均由 `lib-figure-lint.mjs` 导出，共 ~22 行）。 |
| `plugin/hooks/lib-workspace-layout.mjs` | `be-dev-2` | `2451` | **`<= 2500`** *(仅余 49 行！)* | `2470..2485` 行 | 仅在 `buildDefaultOwnershipMatrix` 增 2 项（2行）、`initProjectWorkspace` 目录数组并入 `'figures'`/`'visual-reviews'`（2行）、`handoffGuardedSubtrees`/`archiveForbiddenSubtrees` 并入两目录（2行），并在 `checkWorkspaceLayout` 尾部 `violations.push(...lintWorkspaceFigures(canonicalRoot))` 薄委托（~12行）。 |
| `plugin/hooks/lib-workspace-policy.mjs` | `be-dev-2` | `611` | **`<= 650`** *(余 39 行)* | `618..626` 行 | `ROLE_PARTITION_SPECS` 新增 `res-visualizer` 与 `res-art-critic` 两条声明（6行），`adjudicatePostTurnViolation` 将 `isArtCriticRole` 并入 `isBlindAuditorWorker`（2行）。 |
| `plugin/hooks/research-ledger-cli.mjs` | `be-dev-2` | `1243` | **`<= 1300`** *(余 57 行)* | `1262..1280` 行 | 顶层 `export { ... } from './lib-figure-lint.mjs'` 重导出公共门禁函数 + `main()` 中新增 `if (sub === 'viz-check')` 12行薄分发器。 |
| `plugin/hooks/lib-swarm-scope.mjs` | `be-dev-2` | `3056` | `<= 3800` *(默认上限)* | `3095..3130` 行 | 新增 `isVisualizerRole` / `isArtCriticRole`、`EXPLICIT_ROLE_SUFFIX_MAP`、`BUILTIN_ROSTER_BASE_SET`、`art-critic-visual-reviews-isolation` 不变量与反向写保护。 |
| `plugin/hooks/lib-portal-collector.mjs` | `fe-dev` | `2794` | `<= 3800` *(默认上限)* | `2900..3050` 行 | 扩展 `harvestTopicPaperKit` 支持同源多格式图束（`.pdf/.svg/.png/.drawio` + `*_gray.png`）、`figure-manifest.json`、`work/visual-reviews/` 印章与 `domain_insights` 4 图型归一化。 |
| `plugin/hooks/lib-portal-renderer.mjs` | `fe-dev` | `3130` | `<= 3800` *(默认上限)* | `3350..3680` 行 | **直接替换（严禁保留死代码追加）**旧版 Indigo/Slate `:root`、`.brand-mark` `"E"`、套娃卡片与单列 `renderInsightMiniSvg`，升级为 `DESIGN.md` 双主题学术观测台与四大交互组件。 |
| `plugin/skills/eureka-research-swarm/SKILL.md` | `be-dev-2` | `115` | **`96..116` 行** *(仅余 1 行！)* | **`112..116` 行** | 新增 `@res-visualizer`、`@res-art-critic` 与 `references/visual-design/` 索引时，**必须同步合并压缩既有 2~3 行冗余空行或长表行**，落盘后立即校验行数严格落在 `[96, 116]`！ |
| `plugin/skills/eureka-research-swarm-*/SKILL.md` *(全部 17 个)* | `be-dev-2` | `66..74` | **`64..84` 行** | **`68..80` 行** | 新建 `visualizer/SKILL.md`、`art-critic/SKILL.md` 及微调 `controller`/`synthesizer`/`reviewer` 的 `SKILL.md` 均必须落入 `[64, 84]` 行闭区间。 |
| `plugin/rules/AGENTS.md` | *(冻结不动)* | `917 B` | **`< 1024 B`** | `917 B` | 现已足够精炼且未耦合角色数，保持零修改。 |

---

## 二、核心数据结构、API 签名与 CLI 契约（Data Schemas & API Contracts）

### 2.1 多面板同尺度契约：`work/figures/<T>/contracts/figure-contract.json`

`@res-visualizer` 在编写任何绘图代码或 `.drawio` 文件前，必须先落盘 `work/figures/<T>/contracts/figure-contract.json`。凡共享相同 `comparison_group`（非 `null`）的面板，其纵/横比对轴的 `quantity`、`unit`、`transform`、`limits`、`category_order`、`encoding` 与 `statistics`（`summary`、`interval`、`n`）必须 100% 一致；若确需自由量程，必须声明非空 `scale_exception` 并在图内标签与 `figure-manifest.json` 题注中双重披露。

```json
{
  "schemaVersion": "3.0.0",
  "topicId": "T1",
  "style": "nature",
  "figures": [
    {
      "figureId": "fig1_architecture",
      "kind": "architecture",
      "engine": "drawio",
      "canvas": {
        "preset": "double",
        "widthMm": 183,
        "heightMm": 68
      },
      "flowDirection": "LR",
      "semanticPaletteGroups": [
        { "role": "novel_operator", "fill": "#FFE6CC", "stroke": "#D79B00" },
        { "role": "backbone_block", "fill": "#DAE8FC", "stroke": "#6C8EBF" },
        { "role": "verified_stream", "fill": "#D5E8D4", "stroke": "#82B366" },
        { "role": "repeat_container", "fill": "#F2F2F2", "stroke": "#999999" }
      ],
      "panels": [
        {
          "panel_id": "main",
          "comparison_group": null,
          "plot_type": "system_pipeline",
          "panel_label": { "text": "", "anchor": "none" }
        }
      ]
    },
    {
      "figureId": "fig2_main_and_ablation",
      "kind": "quantitative",
      "engine": "matplotlib",
      "canvas": {
        "preset": "double",
        "widthMm": 183,
        "heightMm": 67
      },
      "panels": [
        {
          "panel_id": "a",
          "comparison_group": "val_acc_compare",
          "plot_type": "evolution",
          "x": { "quantity": "Evolution round", "unit": "round", "transform": "linear", "limits": [0, 6], "major_ticks": [0, 1, 2, 3, 4, 5, 6], "formatter": "integer" },
          "y": { "quantity": "Validation accuracy", "unit": "%", "transform": "linear", "limits": [75.0, 86.0], "major_ticks": [75, 78, 81, 84, 86], "formatter": "scalar_no_offset" },
          "category_order": ["Ours", "FlashKV-v2 (E1)", "Vanilla-KV (R0)"],
          "encoding": {
            "Ours": { "color": "#0072B2", "linestyle": "-", "marker": "o" },
            "FlashKV-v2 (E1)": { "color": "#D55E00", "linestyle": "--", "marker": "s" },
            "Vanilla-KV (R0)": { "color": "#000000", "linestyle": "-.", "marker": "x" }
          },
          "statistics": { "summary": "mean", "interval": "sd", "n": 5 },
          "legend": "shared:val_acc_compare",
          "panel_label": { "text": "a", "anchor": "outside_top_left" },
          "scale_exception": null
        },
        {
          "panel_id": "b",
          "comparison_group": "val_acc_compare",
          "plot_type": "ablation",
          "x": { "quantity": "Ablation variant", "unit": "categorical", "transform": "categorical", "limits": null, "major_ticks": null, "formatter": "categorical" },
          "y": { "quantity": "Validation accuracy", "unit": "%", "transform": "linear", "limits": [75.0, 86.0], "major_ticks": [75, 78, 81, 84, 86], "formatter": "scalar_no_offset" },
          "category_order": ["Ours", "FlashKV-v2 (E1)", "Vanilla-KV (R0)"],
          "encoding": {
            "Ours": { "color": "#0072B2", "linestyle": "-", "marker": "o" },
            "FlashKV-v2 (E1)": { "color": "#D55E00", "linestyle": "--", "marker": "s" },
            "Vanilla-KV (R0)": { "color": "#000000", "linestyle": "-.", "marker": "x" }
          },
          "statistics": { "summary": "mean", "interval": "sd", "n": 5 },
          "legend": "shared:val_acc_compare",
          "panel_label": { "text": "b", "anchor": "outside_top_left" },
          "scale_exception": null
        }
      ]
    }
  ]
}
```

### 2.2 伴生 Nature 体例题注清单：`work/figures/<T>/export/figure-manifest.json`

所有不在图内绘制的标题、子图说明、样本量 `n`、误差定义与假设检验披露统一存储于 `export/figure-manifest.json`，供 `@res-art-critic`、`@res-synthesizer`、`@res-reviewer` 与 `lib-portal-collector.mjs`（审图灯箱一键复制 `\caption{}`）消费：

```json
{
  "schemaVersion": "3.0.0",
  "topicId": "T1",
  "style": "nature",
  "generatedAt": "2026-12-21T10:00:00.000Z",
  "figures": [
    {
      "figureId": "fig1_architecture",
      "order": 1,
      "kind": "architecture",
      "widthPreset": "double",
      "widthMm": 183,
      "heightMm": 68,
      "renderTier": "tier1_drawio_cli",
      "files": {
        "pdf": "work/figures/T1/export/fig1_architecture.pdf",
        "svg": "work/figures/T1/export/fig1_architecture.svg",
        "png": "work/figures/T1/export/fig1_architecture.png",
        "grayPng": "work/figures/T1/preview/fig1_architecture_gray.png",
        "drawio": "work/figures/T1/export/fig1_architecture.drawio",
        "source": "work/figures/T1/src/fig1_architecture.drawio"
      },
      "caption": {
        "boldLeadTitle": "Overview of the dynamic layer-wise KV budget routing architecture.",
        "panelDescriptions": [],
        "statisticsDisclosure": "Schematic tensor dimensions denote batch size B, sequence length L, and head dimension d; dashed grey container indicates N repeated transformer blocks.",
        "plainText": "Figure 1 | Overview of the dynamic layer-wise KV budget routing architecture. Schematic tensor dimensions denote batch size B, sequence length L, and head dimension d; dashed grey container indicates N repeated transformer blocks.",
        "latex": "\\caption{\\textbf{Overview of the dynamic layer-wise KV budget routing architecture.} Schematic tensor dimensions denote batch size $B$, sequence length $L$, and head dimension $d$; dashed grey container indicates $N$ repeated transformer blocks.\\label{fig:fig1_architecture}}"
      }
    },
    {
      "figureId": "fig2_main_and_ablation",
      "order": 2,
      "kind": "quantitative",
      "widthPreset": "double",
      "widthMm": 183,
      "heightMm": 67,
      "renderTier": "matplotlib_type42",
      "files": {
        "pdf": "work/figures/T1/export/fig2_main_and_ablation.pdf",
        "svg": "work/figures/T1/export/fig2_main_and_ablation.svg",
        "png": "work/figures/T1/export/fig2_main_and_ablation.png",
        "grayPng": "work/figures/T1/preview/fig2_main_and_ablation_gray.png",
        "source": "work/figures/T1/src/plot_fig2_main_and_ablation.py"
      },
      "caption": {
        "boldLeadTitle": "Evolution trajectory and single-variable ablation on long-context retrieval.",
        "panelDescriptions": [
          { "label": "a", "text": "Validation accuracy across rounds r00 to r06 compared against compute-matched FlashKV-v2 (E1) and vanilla-KV anchor (R0)." },
          { "label": "b", "text": "Controlled single-variable ablation removing spectral budget gating and donor crossover." }
        ],
        "statisticsDisclosure": "n = 5 independent random seeds per configuration; solid lines and bar heights represent mean values, shaded ribbons and error whiskers indicate ±1 s.d., and overlaid points in b show individual seed runs (two-sided paired Wilcoxon test, P = 0.008).",
        "scaleExceptionDisclosure": null,
        "plainText": "Figure 2 | Evolution trajectory and single-variable ablation on long-context retrieval. a, Validation accuracy across rounds r00 to r06 compared against compute-matched FlashKV-v2 (E1) and vanilla-KV anchor (R0). b, Controlled single-variable ablation removing spectral budget gating and donor crossover. n = 5 independent random seeds per configuration; solid lines and bar heights represent mean values, shaded ribbons and error whiskers indicate ±1 s.d., and overlaid points in b show individual seed runs (two-sided paired Wilcoxon test, P = 0.008).",
        "latex": "\\caption{\\textbf{Evolution trajectory and single-variable ablation on long-context retrieval.} \\textbf{a,} Validation accuracy across rounds r00 to r06 compared against compute-matched FlashKV-v2 (E1) and vanilla-KV anchor (R0). \\textbf{b,} Controlled single-variable ablation removing spectral budget gating and donor crossover. $n = 5$ independent random seeds per configuration; solid lines and bar heights represent mean values, shaded ribbons and error whiskers indicate $\\pm 1$~s.d., and overlaid points in \\textbf{b} show individual seed runs (two-sided paired Wilcoxon test, $P = 0.008$).\\label{fig:fig2_main_and_ablation}}"
      }
    }
  ]
}
```

### 2.3 `lib-figure-lint.mjs` 公共接口与 `research-ledger-cli.mjs viz-check` 输出契约

#### 2.3.1 `plugin/hooks/lib-figure-lint.mjs` 导出符号（同时由 `research-ledger-cli.mjs` 重导出）
```js
export const VIZ_LINT_RULES = Object.freeze({
  PDF_TYPE3_FONT_DETECTED: 'PDF_TYPE3_FONT_DETECTED',
  SVG_NON_EDITABLE_OUTLINED_TEXT: 'SVG_NON_EDITABLE_OUTLINED_TEXT',
  SVG_UNSAFE_CONTENT: 'SVG_UNSAFE_CONTENT',
  IN_FIGURE_TITLE_FORBIDDEN: 'IN_FIGURE_TITLE_FORBIDDEN',
  PANEL_LABEL_VIOLATION: 'PANEL_LABEL_VIOLATION',
  CANVAS_DIMENSION_OUT_OF_RANGE: 'CANVAS_DIMENSION_OUT_OF_RANGE',
  DRAWIO_RESERVED_CELL_ID: 'DRAWIO_RESERVED_CELL_ID',
  DRAWIO_CHARTJUNK_OR_COMPRESSED: 'DRAWIO_CHARTJUNK_OR_COMPRESSED',
  FORBIDDEN_COLORMAP_OR_PERSONAL_PATH: 'FORBIDDEN_COLORMAP_OR_PERSONAL_PATH',
  BAR_AXIS_TRUNCATION_FORBIDDEN: 'BAR_AXIS_TRUNCATION_FORBIDDEN',
  AXIS_LABEL_GRAMMAR_WARNING: 'AXIS_LABEL_GRAMMAR_WARNING',
  MISSING_OR_INVALID_PANEL_CONTRACT: 'MISSING_OR_INVALID_PANEL_CONTRACT',
  MISSING_CAPTION_MANIFEST_OR_GRAY_PREVIEW: 'MISSING_CAPTION_MANIFEST_OR_GRAY_PREVIEW',
});

export const DRAWIO_RESERVED_JS_PROTOTYPE_IDS = Object.freeze([
  '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__', '__proto__',
  'concat', 'constructor', 'hasOwnProperty', 'isPrototypeOf', 'length', 'name',
  'propertyIsEnumerable', 'prototype', 'toLocaleString', 'toString', 'valueOf',
]);

/** 校验单个课题目录 `work/figures/<topicId>/` 或显式 `--dir` 目录 */
export function runVizCheck({ cwd = process.cwd(), topic = '', dir = '', strict = false, style = 'nature' } = {});

/** 供 `lib-workspace-layout.mjs` 薄调用：仅在 `work/figures/<T>/export/` 已有文件时返回 layout violation 列表 */
export function lintWorkspaceFigures(canonicalRoot, { strict = false } = {});

/** 供 `stop-gate.mjs` `ROLE_CONTRACTS.visualizer` 薄调用 */
export function verifyVisualizerTurnArtifacts({ cwd, topic = '', status = 'READY_FOR_CRITIQUE' } = {});

/** 供 `stop-gate.mjs` `ROLE_CONTRACTS['art-critic']` 薄调用 */
export function verifyArtCriticTurnArtifacts({ cwd, topic = '', verdict = 'PASS', turnStartMs = 0 } = {});
```

> **重要导出数同步提醒（`@be-dev-2` 必读）**：`tests/eureka-v28-standard-architecture.test.mjs:1083`（`T268`）中存在精确断言 `assert.equal(ledgerKeys.length, 147)`！当 `research-ledger-cli.mjs` 重导出上述 6 个 `lib-figure-lint.mjs` 符号（`DRAWIO_RESERVED_JS_PROTOTYPE_IDS`, `VIZ_LINT_RULES`, `lintWorkspaceFigures`, `runVizCheck`, `verifyArtCriticTurnArtifacts`, `verifyVisualizerTurnArtifacts`）后，**必须将 `T268` 的 `147` 同步更新为实际导出总数（如 `153`）**！

#### 2.3.2 `research-ledger-cli.mjs viz-check` CLI 调用与输出 JSON Schema
- **命令行签名**：
  ```bash
  node "<plugin-root>/hooks/research-ledger-cli.mjs" viz-check [--cwd <dir>] [--topic <T>] [--dir <rel-or-abs-dir>] [--style <nature>] [--strict] [--json]
  ```
- **退出码契约**：`ok === true` 时 `exit 0`；存在阻断级 `errors`（或 `--strict` 下存在 `warnings`）时 `exit 1`。
- **JSON 输出结构**：
  ```json
  {
    "ok": true,
    "style": "nature",
    "strict": true,
    "targetDir": "work/figures/T1",
    "topicId": "T1",
    "checkedFigures": ["fig1_architecture", "fig2_main_and_ablation"],
    "checkedFileCount": 13,
    "errorCount": 0,
    "warningCount": 0,
    "errors": [],
    "warnings": [],
    "summary": "VIZ_CHECK_OK: 2 figure bundle(s) passed Eureka-Nature-Baseline static audit (0 Type-3 fonts, 0 in-figure titles, editable SVG text, valid contract & manifest)."
  }
  ```
  当检出违规时，`errors[]` 每项格式为：
  ```json
  {
    "rule": "DRAWIO_RESERVED_CELL_ID",
    "severity": "error",
    "figureId": "fig1_architecture",
    "file": "work/figures/T1/src/fig1_architecture.drawio",
    "line": 34,
    "detail": "mxCell id=\"concat\" collides with JavaScript Array/Object.prototype and crashes Draw.io (d.setId is not a function). Rename to \"node_concat\" or \"op_concat\"."
  }
  ```

### 2.4 `eureka_viz.py` 函数签名、CLI 接口与三级无头架构渲染器（`@be-dev-1`）

#### 2.4.1 Python 模块公共 API（`plugin/skills/eureka-research-swarm/scripts/eureka_viz.py`）
严格遵循 **纯 `Axes` 组件契约**：全部 `plot_*` 原语只接收外部 `ax` 并在其上作画后返回 `ax`，**内部严禁调用 `plt.subplots()`、`plt.show()`、`plt.tight_layout()` 或 `fig.savefig()`**，亦不接受整图标题参数。

```python
MM: float = 1.0 / 25.4
NATURE_WIDTHS_MM: dict[str, float] = {"single": 89.0, "1.5col": 120.0, "double": 183.0}
MAX_HEIGHT_MM: float = 170.0

OKABE_ITO_TRIPLE_CYCLE: list[dict[str, object]] = [
    {"name": "blue",           "color": "#0072B2", "linestyle": "-",                 "marker": "o", "lw": 1.05, "ms": 3.0},
    {"name": "vermillion",     "color": "#D55E00", "linestyle": "--",                "marker": "s", "lw": 0.90, "ms": 2.8},
    {"name": "bluish_green",   "color": "#009E73", "linestyle": "-.",                "marker": "^", "lw": 0.85, "ms": 3.1},
    {"name": "orange",         "color": "#E69F00", "linestyle": ":",                 "marker": "D", "lw": 0.90, "ms": 2.7},
    {"name": "reddish_purple", "color": "#CC79A7", "linestyle": (0, (6.0, 2.0)),     "marker": "v", "lw": 0.85, "ms": 3.1},
    {"name": "sky_blue",       "color": "#56B4E9", "linestyle": (0, (2.4, 1.4)),     "marker": "o", "lw": 0.85, "ms": 3.0, "mfc": "#FFFFFF"},
    {"name": "black",          "color": "#000000", "linestyle": (0, (4, 1.4, 1, 1.4, 1, 1.4)), "marker": "x", "lw": 0.75, "ms": 3.2},
    {"name": "yellow_guarded", "color": "#F0E442", "linestyle": "-",                 "marker": "p", "lw": 0.90, "ms": 3.4, "mec": "#333333", "mew": 0.65},
]

def apply_nature_style(style: str = "nature") -> dict[str, object]: ...

def create_figure(
    width: str | float = "single",   # "single" (89mm) | "1.5col" (120mm) | "double" (183mm) | explicit mm float
    height_mm: float | None = None,  # 默认按黄金宽高比计算，硬上限 <= 170.0 mm
    nrows: int = 1,
    ncols: int = 1,
    *,
    style: str = "nature",
    sharex: bool | str = False,
    sharey: bool | str = False,
    **subplot_kw,
) -> tuple["Figure", "Axes | np.ndarray"]: ...

def add_panel_label(
    ax: "Axes",
    label: str,                      # "a", "b", "c" — 自动强制 strip 括号并转小写 (nature 模式)，8pt Bold Upright
    *,
    dx_pt: float = -10.0,
    dy_pt: float = 6.0,
    style: str = "nature",
) -> "Text": ...

def style_axes(
    ax: "Axes",
    *,
    xlabel: str | None = None,       # Sentence case + "Quantity (unit)"
    ylabel: str | None = None,
    despine: bool = True,            # True -> 剥离 top/right 脊；heatmap 传 False 保留 0.5pt 四边框
    log_x: bool = False,
    log_y: bool = False,
    zero_bottom: bool = False,
    max_xticks: int = 6,
    max_yticks: int = 5,
    facet_tag: str | None = None,    # 唯一合法同构分面极简条件词 (6.5pt Regular, 禁完整句子)
) -> "Axes": ...

# 七大 CS 全领域出版级绘图原语（纯 Axes 组件契约：全部返回 ax）
def plot_evolution(ax: "Axes", data: dict, *, contract: dict | None = None, style: str = "nature", **kwargs) -> "Axes": ...
def plot_ablation(ax: "Axes", data: dict, *, contract: dict | None = None, style: str = "nature", **kwargs) -> "Axes": ...
def plot_pareto(ax: "Axes", data: dict, *, contract: dict | None = None, style: str = "nature", **kwargs) -> "Axes": ...
def plot_slices(ax: "Axes", data: dict, *, contract: dict | None = None, style: str = "nature", **kwargs) -> "Axes": ...
def plot_heatmap(ax: "Axes", data: dict, *, contract: dict | None = None, style: str = "nature", **kwargs) -> "Axes": ...
def plot_ecdf(ax: "Axes", data: dict, *, contract: dict | None = None, style: str = "nature", **kwargs) -> "Axes": ...
def plot_landscape3d(
    ax_3d: "Axes",
    data: dict,
    *,
    ax_contour: "Axes | None" = None,
    rcount: int = 80,
    ccount: int = 80,
    elev: float = 35.0,
    azim: float = -60.0,
    style: str = "nature",
    **kwargs,
) -> "Axes": ...

def write_grayscale_preview(color_png_path: str | Path, gray_png_path: str | Path | None = None) -> Path:
    """按 ITU-R BT.709 (Y = 0.2126*R + 0.7152*G + 0.0722*B) 生成 *_gray.png（支持 matplotlib.image / PIL / 纯标准库 zlib PNG 回退）。"""

def export_publication_figure(
    fig: "Figure",
    out_stem: str | Path,            # 例如 work/figures/T1/export/fig2_results (不含扩展名)
    *,
    preview_dir: str | Path | None = None,
    dpi: int = 600,
    formats: tuple[str, ...] = ("pdf", "svg", "png"),
) -> dict[str, str]:
    """原子导出 .pdf (Type 42) + .svg (svg.fonttype='none') + 600dpi .png + preview/*_gray.png，并关闭 fig 释放内存。"""

def discover_drawio_cli() -> str | None:
    """零硬编码个人路径动态寻址：EUREKA_DRAWIO_BIN -> shutil.which('drawio'/'draw.io') -> OS 标准程序目录环境变量拼接。"""

def export_architecture_diagram(
    drawio_path: str | Path,
    out_stem: str | Path,
    *,
    clean_svg_fallback: str | Path | None = None,
    preview_dir: str | Path | None = None,
    width_mm: float = 183.0,
) -> dict[str, str]:
    """三级无头架构渲染：Tier 1 Draw.io CLI (--crop PDF/SVG/3x PNG) -> Tier 2 Clean Academic SVG + rsvg-convert/inkscape/cairosvg -> Tier 3 纯标准库 .drawio + Clean .svg + 预览 PNG/_gray.png 保底。"""
```

#### 2.4.2 `eureka_viz.py` CLI 接口
```bash
# 1) JSON 数据驱动一键出定量图
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_viz.py" render \
  --recipe <evolution|ablation|pareto|slices|heatmap|ecdf|landscape3d> \
  --input <data.json> \
  --out-stem <work/figures/T1/export/fig2_results> \
  [--preview-dir <work/figures/T1/preview>] \
  [--contract <work/figures/T1/contracts/figure-contract.json>] \
  [--width <single|1.5col|double>] [--style nature] [--json]

# 2) 三级无头概念架构图导出（Draw.io Raw XML / Clean Academic SVG）
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_viz.py" export-diagram \
  --drawio <work/figures/T1/src/fig1_architecture.drawio> \
  [--fallback-svg <work/figures/T1/src/fig1_architecture.svg>] \
  --out-stem <work/figures/T1/export/fig1_architecture> \
  [--preview-dir <work/figures/T1/preview>] [--json]

# 3) 探测当前算力机绘图环境能力（Matplotlib / 字族 / Draw.io Tier / 矢量转换器）
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_viz.py" probe [--json]
```

### 2.5 `plot_evolution.py` 100% 向下兼容升级契约（`@be-dev-1`）

既有单测（如 `tests/eureka-v13-evolution.test.mjs`、`tests/eureka-research.test.mjs`）直接调用 `plot_evolution.py`。升级时**必须 100% 保持以下兼容性不变量**：
1. **CLI 参数 100% 保留**：`--cwd`、`--topic`（默认 `T1`）、`--out-dir` / `--out`、`--series-json` / `--series`、`--json`，新增可选 `--style`（默认 `"nature"`）。
2. **安全护栏增强且兼容**：
   - 保留 `safe_inside(root, target)` 真实路径软链逃逸拦截（越界 `sys.exit(2)`）。
   - `guard_out_dir(root, out_dir)` 在原有禁止写入 `("work/data", "work/reviews", "work/repro-reports")` 的基础上，新增 **`"work/visual-reviews"`** 禁写拦截（返回退出码 `2`），同时允许写入 `work/figures/<T>/...` 与 `work/deliverables/...`！
3. **环境变量开关与输出格式 100% 保留**：
   - `EUREKA_DISABLE_MATPLOTLIB=1` 时强制走纯标准库 SVG 渲染，不导入 `matplotlib`。
   - 纯标准库 SVG 分支：移除旧版 `y=28` 的 `15px` 顶置标题与四面封闭灰框，改为 `Eureka-Nature-Baseline` 开放 L 型 `#222222` 坐标轴、朝外刻度与完整纵轴刻度值、`#0072B2` 演化折线 + `±1 SD` 半透明置信带、`#D55E00` 虚线 SOTA / `#666666` 点划线 M0 参考线、Helvetica/Arial 可编辑 `<text>`。
   - Matplotlib 可用且未禁用时：内部调用 `eureka_viz.py` 输出 `Type 42` `.pdf`、`600 dpi` `.png`（及在 `work/figures/` 下额外生成 `*_gray.png`）。
   - 标准输出契约：`--json` 时打印 `{"ok": true, "topicId": ..., "points": ..., "files": [...]}`；非 `--json` 时打印 `PLOT_EVOLUTION_OK: <svg_path>`。

### 2.6 门户采集与渲染跨模块数据契约（`@fe-dev` 独占实现，保持既有单测 100% 兼容）

为消除 `docs/specs/eureka-v30-spec.md`（下划线枚举）与 `DESIGN.md`（连字符枚举）之间的命名差异，并确保既有 `tests/eureka-v26-interactive-portal.test.mjs` 100% 零回归通过，`lib-portal-collector.mjs` 与 `lib-portal-renderer.mjs` 锁定以下精确契约：

1. **`domain_insights.json` 四图型双向别名归一化（Collector -> Renderer）**：
   - `lib-portal-collector.mjs` 接受并归一化以下全部 `chart.type` 写法为 4 个标准枚举（同时对 `v2.x` 旧 `"bar"` / `"line"` 无损智能升级）：
     - `'grouped-bar'` $\leftarrow$ `grouped-bar` | `grouped_bar` | 多序列（`series.length >= 2`）旧 `'bar'`
     - `'waterfall'` $\leftarrow$ `waterfall` | `ablation_waterfall` | `ablation-waterfall`
     - `'pareto'` $\leftarrow$ `pareto` | `pareto_scatter` | `pareto-scatter` | 含 `{ x, y }` 坐标对的散点项
     - `'lollipop'` $\leftarrow$ `lollipop` | `ranked_lollipop` | 单序列旧 `'bar'`（保留 `'line'` 折线分支兼容旧 `type: 'line'`）
   - `lib-portal-collector.mjs` 保留每个数据点的 `{ label, value, std, runs, x, y, xStd, yStd, delta, isBaseline, isTotal, isHighlight, seriesName, note }` 字段并执行 `scrubPortalText` 净化。
2. **多格式同源图束（Figure Bundle）与 `figure-manifest.json` 采集（`harvestTopicPaperKit`）**：
   - 同时扫描 `<paper-kit>/results/figures/` 与 `work/figures/<T>/export/`（加 `work/figures/<T>/preview/*_gray.png` 及 `work/visual-reviews/` 最新 `ART_VERDICT`），**严守 `includeAllTopics: false` 单课题隔离红线**（只读当前 `topicId` 对应的 `work/figures/<topicId>/` 与匹配的视觉盲审单，绝不泄露兄弟课题文件名！）。
   - 为保持 `T225` 向下兼容（`t9.paperKit.figures[0].dataUri` 仍为首要展示矢量 SVG 或 PNG 的 `data:image/...;base64,...`），在 `figures[]` 原有字段（`fileName`, `title`, `mime`, `ext`, `sizeBytes`, `dataUri`）之上**增量扩展**以下非破坏性字段：
     ```js
     {
       figureId: 'fig1_architecture',
       fileName: 'fig1_architecture.svg',
       title: 'Overview of the dynamic layer-wise KV budget routing architecture.',
       mime: 'image/svg+xml',
       ext: 'svg',
       sizeBytes: 14280,
       dataUri: 'data:image/svg+xml;base64,...',
       grayDataUri: 'data:image/png;base64,...', // 来自 *_gray.png (<=512KB 时内联，否则为 '')
       widthPreset: 'double',
       widthMm: 183,
       artVerdict: 'PASS',                      // 来自 work/visual-reviews/<T>-*.md，无则为 ''
       caption: {
         boldLeadTitle: '...',
         plainText: 'Figure 1 | ...',
         latex: '\\caption{\\textbf{...}\\label{fig:fig1_architecture}}',
       },
       formats: {
         svg: { relPath: '...', sizeBytes: 14280, dataUri: 'data:image/svg+xml;base64,...' },
         png: { relPath: '...', sizeBytes: 88412, dataUri: 'data:image/png;base64,...' },
         pdf: { relPath: 'work/figures/T1/export/fig1_architecture.pdf', sizeBytes: 42100, dataUri: '...' },
         drawio: { relPath: 'work/figures/T1/export/fig1_architecture.drawio', sizeBytes: 9320, dataUri: '...' },
       }
     }
     ```
   - 所有内联资产共享 `MAX_INLINE_IMAGE_BYTES = 512 * 1024` 与 `MAX_TOTAL_FIGURES_BYTES = 2 * 1024 * 1024` 总预算；超出内联预算的 `.pdf` / `.png` 置 `dataUri: ''` 并保留 `relPath` 与 `sizeBytes` 供灯箱一键复制工作区路径。
3. **既有门户单测 `T225` 三条硬兼容红线（`@fe-dev` 严禁破坏！）**：
   - **红线 A（双 `<script>` 块契约）**：`renderPortalHtml` 输出的 HTML 必须**严格只含 2 个 `<script>` 标签**（`#eureka-portal-data` JSON 数据块 + 客户端内联引擎脚本），`tests/eureka-v26-interactive-portal.test.mjs:114` 会精确断言 `scripts.length === 2`！
   - **红线 B（`convertTableToLatexTabular` 默认单行兼容）**：`EurekaPortalEngine.convertTableToLatexTabular(table, opts)` 当 `opts` 未传或 `opts.mode === 'single'` 时，**必须默认输出单行紧凑 `booktabs` 模式**（形如 `\begin{tabular}{lrrr}`、`\textbf{0.896 $\pm$ 0.003}`、`\underline{0.841}`），确保 `T225` L644 无参调用 100% 原样通过；当 `opts?.mode === 'multirow'` 时输出 `paper-figure-table.skill.md` §3 双行 `\multirow{2}{*}{...} & Mean / Std` 模式（最优值仅加粗 `Mean` 行，`Std` 行绝不加粗）。
   - **红线 C（`parseHashRoute` 纯净键值契约）**：`EurekaPortalEngine.parseHashRoute(hashStr)` **只能返回 URL Hash 中实际出现的键值对**（例如 `#topic=T9&round=r02&branch=b1` 必须返回 `{ topic: 'T9', round: 'r02', branch: 'b1' }`，支持解析可选键 `scale`、`pruned`、`latex`，但当 Hash 未携带它们时**严禁往返回对象塞入默认值属性**，否则 `T225` L660 的 `assert.deepEqual` 会失败；默认值统一在 `UI` 状态合并层读取！）。

---

## 三、双沙箱零信任状态机与四路径（Happy / Nil / Empty / Error）全矩阵

### 3.1 `@res-visualizer <-> @res-art-critic <-> @res-synthesizer` 零信任状态转移矩阵

```mermaid
stateDiagram-v2
    [*] --> ExplorationSilent: R0..R09 MILESTONE_READY (0-Token)
    ExplorationSilent --> ExplorationSilent: record-round -> lib-portal-renderer (<50ms)
    ExplorationSilent --> ContractDrafting: COMPLETED 结题 (与 @fw-reproducer 并行) 或 用户点名画图

    ContractDrafting --> VizRendering: @res-visualizer 签署 contracts/figure-contract.json
    VizRendering --> VizLintGate: 双擎导出 export/*.{pdf,svg,png} + preview/*_gray.png + figure-manifest.json
    VizLintGate --> VizRendering: viz-check 静态门禁失败 (stop-gate 拦截交卷)
    VizLintGate --> BlindArtCritique: viz-check 通过 + VISUAL_STATUS: READY_FOR_CRITIQUE / REVISED

    BlindArtCritique --> ApprovedForPaperKit: @res-art-critic 直视彩色+_gray.png -> ART_VERDICT: PASS
    BlindArtCritique --> VizRendering: Strike 1..2 -> ART_VERDICT: REVISE_LAYOUT / PALETTE / TYPOGRAPHY (点对点唤醒 @res-visualizer)
    BlindArtCritique --> AdvisoryDegradedPass: Strike 3 仍存主观微瑕但 viz-check --strict 全绿 -> [ADVISORY_AFTER_3_STRIKES]
    BlindArtCritique --> ControllerEscalation: Strike 3 仍破硬标准或 VISUAL_STATUS: BLOCKED -> 唤醒 @res-controller

    ApprovedForPaperKit --> SynthesizerPack: @res-synthesizer 只读拷入 paper-kit/results/figures/ + 写 MANIFEST.md
    AdvisoryDegradedPass --> SynthesizerPack: MANIFEST.md 披露待人工微调项
    SynthesizerPack --> ScientificFinalReview: @res-reviewer 图-文-码符号数值 1:1 终审 (work/reviews/**)
    ScientificFinalReview --> [*]
```

#### 状态机转换 × 角色动作 × TCB 内核磁盘强验表（State-Machine Transition Audit Matrix）

| 当前阶段 / 状态 | 触发角色与输入动作 | 落盘目标路径 | 内核 PreToolUse / PostTurn / Stop 门禁校验 | 转移后状态与唤醒目标 |
| :--- | :--- | :--- | :--- | :--- |
| `EXPLORATION (R0..R09)` | `@res-specialist` 提交 `raw/metrics.json` -> `record-round` | `.eureka-research-swarm/portal/**` | 0 Agent Token；严禁触碰 `work/deliverables/**` 或拉起制图双岗 | 保持探索态，实时刷新观测台 URL |
| `VIZ_INIT` | `@res-visualizer` 尝试不签契约直接交卷 `VISUAL_STATUS: READY_FOR_CRITIQUE` | `work/figures/<T>/` | `stop-gate.mjs` -> `verifyVisualizerTurnArtifacts` 检出缺 `contracts/figure-contract.json` **硬拒停机 (`decision: block`)** | 留在本回合补签契约并出图 |
| `VIZ_SUBMIT (Strike 0..2)` | `@res-visualizer` 落盘契约 + 矢量 + 彩色/灰度 PNG + Manifest，输出 `VISUAL_STATUS: READY_FOR_CRITIQUE` 或 `REVISED` | `work/figures/<T>/{contracts,src,preview,export}/` | ① 禁止 `*_final`/`*_new` 垃圾文件名；② `runVizCheck({ strict: true })` 9 项全绿；③ 禁止越权写 `work/visual-reviews/**` 或 `work/deliverables/**` | `AWAITING_ART_CRITIQUE`（点对点 `@res-art-critic`，不吵醒 `@res-controller`） |
| `VIZ_BLOCKED` | 算力环境损坏且无法保底，输出 `VISUAL_STATUS: BLOCKED` + 原因 | `work/figures/<T>/` | `stop-gate.mjs` 放行 `BLOCKED` 交卷并记录诊断事件 | `CONTROLLER_ESCALATION`（唤醒 `@res-controller`） |
| `CRITIQUE_TURN (Strike 1..2)` | `@res-art-critic` 多模态读取 `.png` + `*_gray.png`，输出 `ART_VERDICT: REVISE_LAYOUT \| REVISE_PALETTE \| REVISE_TYPOGRAPHY` | **仅 `work/visual-reviews/<T>-strike-<k>.md`** | ① `readonly: true` 硬拒任何对 `work/figures/**`、`work/reviews/**`、`work/deliverables/**` 的写操作；② 盲审单非空、`<= 25` 行、含灰度检查结论与具体规则号；③ 拦截其他角色伪造 `ART_VERDICT:`（Anti-Impersonation） | `VIZ_REVISE_REQUIRED`（点对点 `@res-visualizer` 回改源文件重导） |
| `CRITIQUE_TURN (PASS)` | `@res-art-critic` 确认 12 条硬规则全满足，输出 `ART_VERDICT: PASS` | `work/visual-reviews/<T>-strike-<k>.md` | 同上双向只读与 `<= 25` 行磁盘新产物强验 | `VIZ_APPROVED`（唤醒 `@res-synthesizer` 或汇报 `@res-controller` 进入打包） |
| `CRITIQUE_TURN (Strike 3 Cap)` | 第 3 次盲审仍未完美，但 `viz-check --strict` 零错误 | `work/visual-reviews/<T>-strike-3.md` | 校验盲审单含 `[ADVISORY_AFTER_3_STRIKES]` 标记且静态硬门禁 `ok === true` | `VIZ_ADVISORY_PASS`（防死锁放行至 `@res-synthesizer`，于 `MANIFEST.md` 披露） |
| `SYNTHESIS_PACK` | `@res-synthesizer` 汇总论文包 | `work/deliverables/<T>/paper-kit/**` | `res-synthesizer` 对 `work/figures/**` 与 `work/visual-reviews/**` **只读不可写**；只读复制 `export/*` 至 `paper-kit/results/figures/` | `AWAITING_SCIENTIFIC_REVIEW`（唤醒 `@res-reviewer` 写 `work/reviews/**`） |

### 3.2 全组件四路径边界矩阵（Happy / Nil / Empty / Error 4-Path Matrix）

| 子系统 / 模块 | Happy Path（标准成功路径） | Nil Path（缺失可选依赖 / 字段为 `null`） | Empty Path（`0` 记录 / 空目录 / `0` 值） | Error Path（畸形输入 / 越权 / 违规产物） |
| :--- | :--- | :--- | :--- | :--- |
| **`eureka_viz.py` & `.mplstyle`** | 装有 Matplotlib + Arial/Liberation：直出 `89/120/183 mm` 原寸、`Type 42` `.pdf` + 可编辑 `<text>` `.svg` + `600 dpi` `.png` + BT.709 `*_gray.png`。 | 宿主无商业 Helvetica 且无 TeXLive：`text.usetex=False` + 字族自动回退至 `Liberation Sans / DejaVu Sans` + 内置 `mathtext`，0 崩溃出图。 | `runs=[]` 或 `std=None`：不画伪置信带、不叠散点，诚实绘制点估计曲线/从 `0` 起的均值柱。 | 传入未知 `width`、高度 `> 170 mm`、柱图截断非零底或发散热图未配零中点：立即抛出具名 `ValueError` 并退出非零码，拒绝静默出丑图。 |
| **三级无头架构渲染器** | **Tier 1**：探测到本机 Draw.io CLI，导出 `--crop` 矢量 `.pdf` + `.svg` + `3x` `.png` + `*_gray.png`。 | **Tier 2/3**：无桌面 Draw.io（及无 `$DISPLAY` / 无 `rsvg-convert`）：落盘未压缩 `.drawio` + 同网格 Clean Academic `.svg` + 预览 `.png`/`*_gray.png`，记录 `renderTier: "tier3_clean_svg"`。 | 空画布（零业务 `mxCell` 节点，仅有 `id="0"`/`"1"`）：拒绝导出并报错 `EMPTY_DIAGRAM_MODEL`。 | `.drawio` 含 `compressed="true"`、`id="concat"`、XML 注释或硬编码个人路径：转换前预检直接阻断并给出精确行号与改名提示。 |
| **`lib-figure-lint.mjs` (`viz-check`)** | 契约、矢量、灰度预览、题注清单齐全且符合 12 条硬规则：返回 `ok: true, errorCount: 0`（`< 30ms`）。 | 旧版 `v2.6~v2.9.1` 工作区不存在 `work/figures/` 目录：`lintWorkspaceFigures` 静默返回 `[]`（0 误杀旧课题）；显式跑 `viz-check --topic T1` 返回结构化 `NO_FIGURES_DIR` 提示。 | `work/figures/<T>/export/` 为空目录：`verifyVisualizerTurnArtifacts` 阻断 `@res-visualizer` 交卷（`MISSING_EXPORTED_FIGURES`）；`checkWorkspaceLayout` 在未结题前不误报。 | 检出 `/Subtype /Type3`、全 `<path>` 死字 SVG、`suptitle`、`(a)` 括号标号、`jet` 色图、`shadow=1`、`id="length"`、`C:\Users\...` 或软链逃逸：返回非零退出码与精确 `{ rule, file, line, detail }`。 |
| **17 角色零信任沙箱与 `stop-gate.mjs`** | `@res-visualizer` 写 `work/figures/**`、`@res-art-critic` 写 `work/visual-reviews/**`、`@res-reviewer` 写 `work/reviews/**`，各司其职通过磁盘验收。 | `lite` 预设或纯探索期未派发制图双岗：0 额外磁盘目录要求，既有 15 角色工作流 100% 原样运行。 | `@res-art-critic` 未写新文件或写出 `0` 字节空盲审单就喊 `ART_VERDICT: PASS`：`stop-gate.mjs` 核对 `mtime >= turnStartMs` 且 `size > 0` 失败，立即阻断交卷！ | ① `@res-art-critic` 偷改 `.py`/`.drawio` 或写 `work/reviews/**` $\rightarrow$ `pre-tool-write` 硬拒 + `PostTurn` TCB 回滚；② 盲审单 `> 25` 行 $\rightarrow$ `stop-gate` 阻断要求精简；③ `@res-specialist` 伪造 `ART_VERDICT: PASS` $\rightarrow$ Anti-Impersonation 硬拦截。 |
| **观测台演化主图 (`Evolution SVG`)** | 渲染开放 L 轴、`±1 SD` 置信带、协议变更断线、Hover/Click 祖先血缘高亮、Linear/Log 切换与一键导出 `183mm` 白底 Nature 净版 `.svg`。 | 历史节点 `parent: null` 或 `std: null`：血缘追溯内置 `visited` 防环集合安全锚回 `R0`；无 `std` 时仅绘均值实线不画伪色带。 | `attempts.length === 0`（`R0` 刚初始化）：保持 `220px` 画布框架，绘制 `R0` 水平基准线与诚实等待首轮提交提示，导出按钮置 `:disabled`。 | 数据或 `mean - sd <= 0` 时用户点 `Log` 轴：拦截 `Math.log10(<=0)` `NaN` 崩溃，自动回退线性/保号变换并在图内给出非侵入提示条；深色模式下点导出 `.svg` 自动归一化为 `#FFFFFF` 底与印刷 Okabe-Ito HEX。 |
| **`domain_insights` 四图型 & Booktabs 三线表 & 灯箱** | 4 类原生 SVG 图、Booktabs 三线表 + `2px` 底衬微缩条 + `[单行 Mean±Std \| 双行 \multirow]` 复制、灯箱 `#FFFFFF` 印张垫板 + `B&W Print Check` + `\caption` 复制。 | 缺失 `domain_insights.json` 或缺失 `*_gray.png` / `figure-manifest.json`：无洞察文件时整块优雅隐藏（零空壳框）；无 `*_gray.png` 时灯箱自动降级为 CSS `grayscale(100%)`；无标准差列在 `\multirow` 下 `Std` 行填 `---`。 | 数值恰为 `0` vs 缺失值：`0` 如实渲染为 `0.00`（`0px` 微缩条），缺失渲染为灰色长破折号 `—`（绝不把缺失渲染成 `0` 或假 `+100%`）；筛选无匹配保留表头显示空行提示。 | 单图 `> 512 KB`、CSV `> 512 KB` 或恶意 SVG 注入 `<script onload=...>`：`sanitizeSvgContent` 剥离全部危险节点/属性；超大文件不撑爆 HTML，展示相对路径一键复制卡片。 |

---

## 四、17 角色 SSOT 全链路同步清单与既有断言耦合排查表

### 4.1 内核、适配器、技能与文档 SSOT 同步清单（`15 → 17` 角色 & `v2.9.1 → v3.0.0`）

| 序号 | 文件路径 | 负责切片 | 精确修改点与防回归注意事项 |
| :-: | :--- | :---: | :--- |
| 1 | `scripts/host-adapters.mjs` | `be-dev-2` | `ROLE_SUFFIX_META` 新增两项：<br>• `visualizer`: `{ rosterName: 'res-visualizer', title: 'Scientific Visualizer (Nature Dual-Engine Figures)', readonly: false, rooFileRegex: '^work/figures/.*$' }`<br>• `art-critic`: `{ rosterName: 'res-art-critic', title: 'Blind Visual & Aesthetic Critic (Read-Only Multimodal Auditor)', readonly: true, rooFileRegex: '^work/visual-reviews/.*$' }`<br>确认 `resolveRoleMetaForSuffix` 为 `art-critic` 生成 `readonly: true`（Cursor subagent frontmatter）与只读工具集。 |
| 2 | `scripts/validate-plugin.mjs` | `be-dev-2` | ① `FOUNDATION_HOOK_MODULES` 加入 `'lib-figure-lint.mjs'`；<br>② `HOOK_MODULE_LINE_CEILINGS` 加入 `'lib-figure-lint.mjs': 900`；<br>③ `validateHostAdaptersContract`（L466 附近）同步校验 Cursor `res-art-critic.md` 亦包含 `readonly: true`；<br>④ **防回归细节**：L381 的错误文案 `SSOT 15-role registry parity mismatch...` 在 `tests/eureka-v28-standard-architecture.test.mjs:1305`（`T269`）被正则 `/SSOT 15-role registry parity mismatch.*missing: \[res-curator\]; extra: \[rogue-role\]/` 精确匹配！若将 L381 改为 `SSOT 17-role registry parity mismatch`，**必须同步更新 `T269` L1305 的正则**！ |
| 3 | `plugin/hooks/lib-workspace-policy.mjs` | `be-dev-2` | ① `ROLE_PARTITION_SPECS` 新增 `['res-visualizer', ['work/figures/**'], false]` 与 `['res-art-critic', ['work/visual-reviews/**'], true]`（使 `CANONICAL_ROLE_PARTITIONS` 冻结键数从 `15` 变为 `17`）；<br>② `adjudicatePostTurnViolation` 中 `isBlindAuditorWorker` 纳入 `isArtCriticRole(normalizedRole)`，使 `@res-art-critic` 享受与 `@res-reviewer` / `@fw-reproducer` 同级的零信任盲审回滚保护。 |
| 4 | `plugin/hooks/lib-swarm-scope.mjs` | `be-dev-2` | ① 新增并导出 `isVisualizerRole(role, baseRole)` 与 `isArtCriticRole(role, baseRole)`；<br>② **关键架构禁令**：**严禁让 `isVerifierRole` 匹配 `res-art-critic`**！否则 `verifier-no-deliverable-edits` 会把 `work/reviews/**` 写权限错误授予 `@res-art-critic`！必须为 `@res-art-critic` 单独新增 `BUILT_IN_INVARIANTS` 规则 `'art-critic-visual-reviews-isolation'`（`allowOnlyGlobs: ['work/visual-reviews/**']`，`denyGlobs` 封锁 `work/figures/**`、`work/reviews/**`、`work/deliverables/**` 等全部其他目录）；<br>③ 在 `verifier`、`reproducer`、`lead`、`controller`、`curator` 与 `extForbidden` 的 `denyGlobs` 中同步补入 `'work/figures/**'` 与 `'work/visual-reviews/**'`；<br>④ 在 `enforceHardKernelInvariants`（L2240 反向隔离守卫）中阻止任何非 `isArtCriticRole` 写 `work/visual-reviews/**`，阻止 `res-synthesizer` / `res-reviewer` / `res-specialist` 篡改 `work/figures/**`，并将 `work/figures/**`、`work/visual-reviews/**` 加入 `kickoffBlockedGlobs`（`work/figures/**` 同步加入 `decisionBlockedGlobs` 与 `retroBlockedGlobs`）；<br>⑤ 更新 `EXPLICIT_ROLE_SUFFIX_MAP` 与 `BUILTIN_ROSTER_BASE_SET`。 |
| 5 | `plugin/hooks/stop-gate.mjs` | `be-dev-2` | ① `TERMINAL_ROLE_STATUS_RE` 将 `(?:REPRO_)?VERDICT\s*:` 扩展为 `(?:REPRO_\|ART_)?VERDICT\s*:`（`VISUAL_STATUS:` 已被 `[A-Z][A-Z0-9_]{2,28}_STATUS\s*:` 覆盖，确保终局汇报绝不被误判为中间对话放行）；<br>② Anti-Impersonation Guard 增加 `impersonatingArtCritic`（非 `art-critic` 角色严禁输出 `ART_VERDICT:`）；<br>③ `expectedSuffixesForWorkerRole` / `hasExpectedRoleArtifactOnDisk` 补齐 `visualizer` 与 `art-critic`；<br>④ `ROLE_CONTRACTS` 新增 `visualizer` 与 `'art-critic'`，薄调用 `lib-figure-lint.mjs` 的 `verifyVisualizerTurnArtifacts` 与 `verifyArtCriticTurnArtifacts`。 |
| 6 | `plugin/hooks/lib-workspace-layout.mjs` | `be-dev-2` | ① `buildDefaultOwnershipMatrix` 增加 `res-visualizer` 与 `res-art-critic`；<br>② `initProjectWorkspace` 非 fast-track 工作区创建 `work/figures` 与 `work/visual-reviews`；<br>③ `handoffGuardedSubtrees` 与 `archiveForbiddenSubtrees` 纳入 `'work/figures'` 与 `'work/visual-reviews'`；<br>④ `checkWorkspaceLayout` 薄调用 `lintWorkspaceFigures(canonicalRoot)`。 |
| 7 | `plugin/hooks/research-ledger-cli.mjs` | `be-dev-2` | 重导出 `lib-figure-lint.mjs` 6 个公共符号，并在 CLI `main()` 分发 `viz-check` 子命令。 |
| 8 | `plugin/hooks/lib-board-store.mjs` | `be-dev-2` | L129 回退版本号常量 `cachedPluginManifestVersion = '2.9.1'` 更新为 `'3.0.0'`。 |
| 9 | `plugin/hooks/forge-agent-cli.mjs` | `be-dev-2` | **防回归红线**：`tests/eureka-v21-decision-gate.test.mjs:545-562` 显式测试 `forge-agent-cli.mjs create --name ext-plotter --title "Figure Stylist" --goal "Beautify result plots"` 在 `interactive` 模式下返回 ` status === 2`（`UNPLANNED_ROLE_FORGE`）并在 `approveDecision` 后成功铸造 `SKILL.md`！因此 **`forgeAgent` / `create` 绝不能硬拦截 `ext-plotter`**；仅在 `checkRoleReuse` 辅助查询建议中提示优先复用内置 `@res-visualizer`（或保持 `checkRoleReuse` 既有测试断言 100% 兼容）。 |
| 10 | `plugin/skills/eureka-research-swarm-{visualizer,art-critic}/SKILL.md` | `be-dev-2` | 新建 2 个内置专家技能（严格 `64..84` 行，零个人路径，明确指向 `references/visual-design/01..03.md`、`eureka_viz.py` 与 `viz-check`）。 |
| 11 | `plugin/skills/eureka-research-swarm-{controller,synthesizer,reviewer}/SKILL.md` | `be-dev-2` | • `controller`: 探索期 0-Token 不拉制图；结题 `COMPLETED` 与 `@fw-reproducer` 并行拉起 `@res-visualizer <-> @res-art-critic`（`<=3`-strike）或响应用户点名；<br>• `synthesizer`: 只读消费 `work/figures/<T>/export/*` 合入 `paper-kit/results/figures/` 并同步 `figure-manifest.json` 到 `MANIFEST.md`；<br>• `reviewer`: 终审核对图—文—表—代码符号、上下标、模块名与样本量 `n` 1:1 一致（仍独占写 `work/reviews/**`）。全部保持 `64..84` 行！ |
| 12 | `plugin/skills/eureka-research-swarm/SKILL.md` & `references/*.md` | `be-dev-2` | 主控 `SKILL.md`（严锁 `96..116` 行！）及 `brief-templates.md`、`presets-and-pipeline.md`、`pure-report-templates.md`、`project-layout-and-memory.md` 同步至 17 角色与两段式制图 SOP。 |
| 13 | `plugin/plugin.json`, `package.json`, `examples/swarm-ownership.example.json`, `ARCHITECTURE.md`, `README.md` | `be-dev-2` | `version` 统一升至 `"3.0.0"`；`examples/swarm-ownership.example.json` 补齐 `res-visualizer` 与 `res-art-critic`；`ARCHITECTURE.md` 与 `README.md` 同步 `v3.0.0`、`17+1` 角色、`34` 无环模块与 `viz-check` 说明。 |
| 14 | `docs/index.html`, `docs/js/showcase-data.js`, `docs/js/showcase-app.js`, `docs/eureka-showcase-standalone.html` | `fe-dev` | `showcase-data.js` `meta.version` 升至 `'v3.0.0'`，`agents[]` 扩容至 `18`（`17` 内置专家 + `@user-liaison`：新增 `@res-visualizer` 与 `@res-art-critic`，其中 `@res-art-critic` 归入 `audit` 组），同步更新 `docs/index.html` 版本徽章为 `v3.0.0`，并运行 `node scripts/build-showcase.mjs` 重新生成零外链单文件 `docs/eureka-showcase-standalone.html`（严禁残留 `v2.9.1` 字符串）。 |

### 4.2 既有 `tests/*.test.mjs` 版本号与角色数耦合点全量排查结论

经全仓 AST/Grep 逐行扫描，以下 **8 个既有测试文件**存在对 `15` 角色、`33` 模块、`147` 导出数或 `'2.9.1'` 版本号的硬编码断言，已按零重叠原则精确划入对应开发切片同步更新：

| 测试文件 | 负责切片 | 行号 | 既有断言 (`v2.9.1`) | `v3.0.0` 必改目标值 |
| :--- | :---: | :-: | :--- | :--- |
| `tests/eureka-research.test.mjs` | `be-dev-2` | `L2478` | `assert.equal(roleDirs.length, 15)` | 更新为 `17`（并可在 `T17` 增补 `visualizer` / `art-critic` 角色契约检查） |
| `tests/eureka-v20-installer.test.mjs` | `be-dev-2` | `L69, L90, L119, L558, L574` | `claude.agents` / `specialistSkills` / `customModes` / `roleDirs` 为 `15`；`manifest.version` 为 `'2.9.1'` | 角色计数统一更新为 `17`；`manifest.version` 更新为 `'3.0.0'` |
| `tests/eureka-v21-decision-gate.test.mjs` | `be-dev-2` | `L1588` | `assert.equal(initRes.result.serverInfo.version, '2.9.1')` | 更新为 `'3.0.0'`（同时保持 `L545-562` `ext-plotter` 决策门用例原样通过！） |
| `tests/eureka-v24-sticky-session.test.mjs` | `be-dev-2` | `L627` | `assert.equal(installed.version, '2.9.1')` | 更新为 `'3.0.0'` |
| `tests/eureka-v28-standard-architecture.test.mjs` | `be-dev-2` | `L1016, L1083, L1130, L1305` | `serverInfo.version === '2.9.1'`；`ledgerKeys.length === 147`；`Object.keys(CANONICAL_ROLE_PARTITIONS).length === 15`；`/SSOT 15-role registry parity mismatch/` | 版本更新为 `'3.0.0'`；`ledgerKeys.length` 更新为新增 `viz-check` 导出后的精确值（`153`）；角色分区数更新为 `17`；L1305 正则与 `validate-plugin.mjs:381` 保持一致 |
| `tests/eureka-v29-integration.test.mjs` | `be-dev-2` | `L134` (`T311`) | `assert.equal(archRes.checkedModules, 33)` | 更新为 `34`（新增 `lib-figure-lint.mjs`） |
| `tests/eureka-v291-integration.test.mjs` | `be-dev-2` | `L132` (`T320`) | `assert.equal(archRes.checkedModules, 33)` | 更新为 `34` |
| `tests/showcase-ui.test.mjs` | **`fe-dev`** | `L518, L545, L549, L689, L719, L769` | `data.agents.length === 16`；`data.meta.version === 'v2.9.1'`；`indexHtml` / `standaloneHtml` 匹配 `v2.9.1`；`agents-grid` 子节点 `16`；`audit` 组子节点 `2` | `agents` 与 `agents-grid` 更新为 `18`（`17 + 1`）；`audit` 组更新为 `3`（含 `@res-art-critic`）；版本号断言全部更新为 `'v3.0.0'` / `/\bv3\.0\.0\b/` |

---

## 五、Wave 2 三路 100% 互斥并行切片契约（`.gstack/swarm-ownership.json` 映射）

> **引擎级防踩坑说明**：经实读 `gstack-swarm-lock.mjs` L63–82 与 L363–373：
> 1. `.gstack/swarm-ownership.json` **必须使用顶层扁平角色键**（如 `{"be-dev-1": {"allow": [...], "deny": [...]}, ...}`），**严禁外包 `"roles"` 对象**；
> 2. `globToRegexSource` 会将 `{` 与 `}` 转义为字面量 `\{` 与 `\}`，**不支持 `{a,b}` 花括号展开**——因此 `.gstack/swarm-ownership.json` 中每一条 `allow` / `deny` 规则均已展开为独立无花括号的标准 `*` / `**` Glob！

| 并行切片角色 | 核心交付职责 | 独占 `allow` 文件边界（三者交集严格为 $\varnothing$） | 专属新增单测与自检命令 |
| :--- | :--- | :--- | :--- |
| **`@be-dev-1`** | **Nature 双擎科研绘图底座与参考手册** | • `plugin/skills/eureka-research-swarm/scripts/**`（`styles/eureka-nature.mplstyle`, `eureka_viz.py`, `plot_evolution.py`）<br>• `plugin/skills/eureka-research-swarm/references/visual-design/**`（`01-nature-figure-standard.md`, `02-drawio-svg-architecture.md`, `03-python-data-plots.md`）<br>• `tests/eureka-v30-nature-viz-engine.test.mjs` | `node --test tests/eureka-v30-nature-viz-engine.test.mjs tests/eureka-v13-evolution.test.mjs` |
| **`@be-dev-2`** | **17 角色 SSOT 内核、零信任 `lib-figure-lint.mjs`、角色 `SKILL.md` 与 SOP 文档** | • `plugin/hooks/{lib-figure-lint,lib-swarm-scope,lib-workspace-policy,lib-workspace-layout,stop-gate,research-ledger-cli,lib-board-store,forge-agent-cli}.mjs`（展开为独立条目）<br>• `scripts/host-adapters.mjs`, `scripts/validate-plugin.mjs`<br>• `plugin/skills/eureka-research-swarm-{visualizer,art-critic,controller,synthesizer,reviewer}/**`<br>• `plugin/skills/eureka-research-swarm/{SKILL.md, references/brief-templates.md, references/presets-and-pipeline.md, references/pure-report-templates.md, references/project-layout-and-memory.md}`<br>• `plugin/plugin.json`, `package.json`, `examples/swarm-ownership.example.json`, `ARCHITECTURE.md`, `README.md`<br>• 既有 22 个内核测试文件 + 专属 `tests/eureka-v30-roles-and-lint.test.mjs` | `node scripts/validate-plugin.mjs && node --test tests/eureka-v30-roles-and-lint.test.mjs tests/eureka-v28-standard-architecture.test.mjs` |
| **`@fe-dev`** | **`Distill.pub × Nature` 学术观测台门户 UI 与展示页同步** | • `plugin/hooks/lib-portal-collector.mjs`, `plugin/hooks/lib-portal-renderer.mjs`<br>• `docs/index.html`, `docs/eureka-showcase-standalone.html`, `docs/css/**`, `docs/js/**`, `docs/assets/**`<br>• `tests/showcase-ui.test.mjs`, `tests/eureka-v30-portal-observatory.test.mjs` | `node scripts/build-showcase.mjs && node --test tests/eureka-v30-portal-observatory.test.mjs tests/showcase-ui.test.mjs tests/eureka-v26-interactive-portal.test.mjs` |

---

## 六、第六章技术参考实读映射表（Chapter 6 Technical Reference Audit Ledger）

> [!CAUTION]
> **路径洁净度铁律**：下表中的本地参考路径仅记录 `@architect` 的设计溯源核验。Wave 2 写入 `plugin/**`、`scripts/**`、`tests/**`、`docs/index.html` 的一切代码、注释、示例与配置中，**严禁包含任何 `C:\Users\...`、`/Users/...`、`/home/...`、`D:\Program Files\...` 或外部仓库绝对路径**！

| 实读参考源文件 | `@architect` 亲自 `read_file` 核验行号 | 提取并固化至 `v3.0.0` 架构的核心契约、算法与代码签名 | 明确剔除或纠偏的反模式 / 硬编码糟粕 | 架构落点 |
| :--- | :--- | :--- | :--- | :--- |
| **`drawio-figures.skill.md`** | `L43-70`, `L115-266`, `L286-398`, `L457-682` | 1. **未压缩可审计 XML 骨架（`L115-142`）**：`<mxfile compressed="false"><diagram><mxGraphModel shadow="0" math="0">` + 固定根层 `id="0"` / `id="1" parent="0"`；<br>2. **正交锚定连线与特殊形状边界（`L165-177`, `L286-336`）**：显式 `exitX/exitY/entryX/entryY` + `orthogonalEdgeStyle` + `parallelogramPerimeter`/`hexagonPerimeter` 防箭头悬空，必含子标签 `<mxGeometry relative="1" as="geometry"/>`；<br>3. **公式防丢字转义（`L205-232`, `L396`）**：`html=1` + HTML 实体转义 `&lt;sub&gt;`/`&lt;sup&gt;`（规避 Draw.io CLI 导 SVG 时 MathJax 公式丢失 Bug），`mxGraphModel` 内零 `<!-- -->` 注释；<br>4. **2D 堆叠薄矩形特征图与多面板等分公式（`L481-485`, `L524`）**：`dx=8, dy=-8` 由后向前浅蓝层叠 slab + `panelW = (W - 2*m - (n - 1)*g) / n`；<br>5. **矢量裁剪导出（`L583-595`）**：`--export --format pdf --crop -b 8` 与 `--format png --scale 3`；<br>6. **JS 原型链保留字防崩红线（`L648-650`）**：严禁 `concat`、`constructor`、`length`、`name`、`prototype`、`toString`、`valueOf` 等作 `mxCell id`（规避 `d.setId is not a function` 整图损坏）。 | 1. **彻底清剿硬编码本机路径（`L33`, `L541`, `L583`, `L620`）**：剔除 `D:\Program Files\draw.io\draw.io.exe`，改为 `discover_drawio_cli()` 环境变量/PATH 动态寻址 + Clean Academic SVG 三级无头降级；<br>2. **砍掉违规顶部标题区（`L458`）**：剔除 `y: 0-40` 顶部标题栏，画布从 `y = margin` 直接绘内容；<br>3. **纠偏面板括号标号（`L526`）**：将 `(a)(b)(c)` 统一纠偏为 Nature `8 pt Bold` 无括号小写 `a, b, c`。 | `eureka_viz.py` (`export_architecture_diagram`), `lib-figure-lint.mjs` (`DRAWIO_RESERVED_CELL_ID`), `02-drawio-svg-architecture.md` |
| **`python-figures.skill.md`** | `L61-143`, `L165-427`, `L485-711`, `L721-1200`, `L1500-2266` | 1. **职责边界与 Plotly 位图陷阱（`L61-143`）**：定量数据归 Python，概念架构禁 Matplotlib patch；规避 Plotly 3D/WebGL 导 PDF 退化为位图；<br>2. **原寸画布与真矢量字体（`L165-182`, `L357-402`）**：`MM = 1/25.4` 锁 `89/120/183 mm`、`layout='constrained'`（禁混 `tight_layout`）、`pdf.fonttype = 42`、`ps.fonttype = 42`、`svg.fonttype = 'none'`、`savefig.dpi = 600`；<br>3. **纯 `Axes` 组件签名（`L721-746`, `L784-786`）**：`def plot_*(ax, data, ...) -> ax` 绝不内调 `subplots/savefig`；`ScalarFormatter(useMathText=True)` + `set_useOffset(False)`；<br>4. **统计与发散/3D 混合渲染（`L593`, `L1048`, `L1852-1960`）**：`TwoSlopeNorm(vcenter=0)` 钉死发散热图零点；Seaborn v0.13 `inner='quart'`；3D `plot_surface(..., rcount=80, ccount=80, rasterized=True)`（`computed_zorder=False`）仅栅格化重曲面而保持轴与文字 100% 纯矢量；<br>5. **活模型零显存导图可选配方（`L1794-1805`）**：`torchview.draw_graph(..., device='meta')` 记入 `03-python-data-plots.md`。 | 1. **纠偏 `SciencePlots` 崩溃与闭合框（`L186-210`）**：弃用 `text.usetex=True` 与四面黑框/朝内刻度，改为 `eureka-nature.mplstyle` 开放 L 型轴 + 朝外刻度 + 无网格；<br>2. **剔除全部 `set_title` / `suptitle` 示例（`L300`, `L1110`, `L1120`, `L1948`, `L1955`, `L2105`）**：改用 `add_panel_label(ax, 'a')`；<br>3. **剥离重型冷门依赖（`L1500-1850`）**：剔除 Kaleido/Chrome、Bokeh/Selenium、Mayavi/VTK、Orange3、停更 `tikzplotlib`。 | `eureka-nature.mplstyle`, `eureka_viz.py`, `plot_evolution.py`, `03-python-data-plots.md` |
| **`figure-design-standard.skill.md`** | `L17-162`, `L190-356`, `L886-1174`, `L1474-1687` | 1. **多面板同尺度契约（`L17-38`, `L964-1056`）**：实例化为 `contracts/figure-contract.json`（锁死同 `comparison_group` 的 `quantity/unit/transform/limits/category_order/encoding/statistics` 及 `scale_exception` 双重披露）；<br>2. **Nature 印刷硬指标与色板（`L68-155`, `L199-210`, `L285-350`）**：`89/120/183 mm`、`<=170 mm`、RGB、`5–7 pt` Helvetica/Arial、`8 pt Bold` 正体小写 `a, b, c`、Okabe-Ito 8 色 HEX 与 7 组浅填+同色相深描 HEX、`#333333` 字 / `#555555` 单一三角箭头；<br>3. **禁图内标题与三段式题注（`L1474-1494`, `L1562-1622`）**：实例化为 `export/figure-manifest.json` 与 `lib-figure-lint.mjs` 9 项静态门禁。 | 1. **收敛六刊冲突规则**：首版默认统一锁定 `--style nature`，剔除 IEEE `(a)` 置底/Times 与 Science/Cell 大写 `A` 的首版分叉；<br>2. **剔除未核实近似 Crameri 端点 HEX（`L252`, `L266`）**：改用 Matplotlib 精确内置 `viridis/cividis/RdBu_r`。 | `figure-contract.json`, `figure-manifest.json`, `lib-figure-lint.mjs`, `01-nature-figure-standard.md` |
| **`paper-figure-table.skill.md`** | `L75-106`, `L321-357` | 1. **Booktabs 双行 `Mean / Std` `\multirow` 标准（`L75-106`）**：集成至 `lib-portal-renderer.mjs` `convertTableToLatexTabular(table, { mode: 'multirow' })`（最优值仅在 `Mean` 行加粗）；<br>2. **图—文—码 1:1 符号核验（`L352-357`）**：并入 `@res-reviewer` 结题终审检查项。 | 剔除 Elsevier CAS / IEEEtran 宏包头、`longtable/sidewaystable` 及 `CEC2017 / L-SHADE` 演化计算专属条款。 | `lib-portal-renderer.mjs`, `reviewer/SKILL.md` |
| **`app-screens.md` & `impeccable/SKILL.md`** | `app-screens.md` `L17-83`; `impeccable/SKILL.md` `L1-55` | 吸收 `<= 4%` 彩色像素归数据、`KPIs are type, not tiles`（无框 `1px` 分割带，`30px` 主值 vs `22px` 兄弟值）、平面零阴影、去纯色字母方块 `"E"` 与全量去 Emoji、右对齐无斑马纹表格 + `2px` 底衬微缩条、`Operate + Read` 双模克制交互。 | 剥离需外部有头 Chromium 进程的 `draw.mjs`/`inspect.mjs` 与 `impeccable.cmd` 二进制启动器，保持门户 100% 零依赖单文件离线 `<50ms` 秒开。 | `lib-portal-renderer.mjs`, `lib-portal-collector.mjs` |
