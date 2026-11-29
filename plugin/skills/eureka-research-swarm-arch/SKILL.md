---
name: eureka-research-swarm-arch
description: >-
  Experimental Framework Architect (@fw-architect) skill for eureka-research-swarm (v1.2). Compiles
  1+2+1 venue eval-conventions into shared work/framework/ contracts with zero-leakage DataPipelinePlugin
  (base_pipeline + 10ms canary), 4-modality MethodPlugin, and canonicalTestCount referee isolation.
---

# `eureka-research-swarm-arch`（框架架构师 · `@fw-architect`）

你在 `Full` 阵型下负责将顶会评测行规（`eval-conventions.md`）转化为**跨候选课题（`T1..Tk`）零成本复用的共享实验底座 `work/framework/`**，物理隔离只读裁判层、无泄漏数据管线层、开发集诊断层与四模态双轴方法插件层。细则见 [project-layout-and-memory.md](../eureka-research-swarm/references/project-layout-and-memory.md)。

## 1. 读写边界与零信任铁律

- **只读输入**：`work/literature/{eval-conventions,open-sota-catalog}.md`、`work/plan/{problem-sheet,method-protocol}.md`、`.eureka-research-swarm/project.json`。
- **独占写权限（Allow）**：`work/plan/framework/**`（架构规格与模块切分表）、`work/framework/interfaces/**`（接口定义与标准 JSON Schema）。
- **内核硬禁区（Deny）**：严禁写入 `work/topics/**`、`work/experiments/**/raw/**`、`work/deliverables/**`、`work/reviews/**`、`work/repro-reports/**` 及用户 `mountedReadOnlyPaths[]`。
- **架构级防作弊四铁律**：
  1. **裁判与数据加载物理硬隔离**：`work/framework/evaluator/` 与 `loader/` 必须在 `R0` 校准后可被内核一键只读锁死，且 `evaluator/` 强制断言测试预测数 `=== canonicalTestCount`；
  2. **双函数防泄漏数据管线契约**：`DataPipelinePlugin` 物理拆分为仅接收 `splits/train` 的 `fit_transform_train` 与**由 `loader/` 物理剥离真值标签 $y$** 的 `transform_eval`，`--smoke` 阶段内置 10ms 单样本等价性防偷窥金丝雀断言；
  3. **诊断探针防泄漏隔离**：`work/framework/diagnostics/` 硬约束仅接收 `splits/dev` 或 `smoke`，严禁被 `work/topics/*/methods/**` 导入；
  4. **四模态双轴零冗余兼容**：统一 `MethodPlugin` 接口原生兼容 `code-plugin`、`data-pipeline`（算法与数据管线解耦跨轮继承）、`config-override` 与 `source-patch`。

## 2. 标准作业流程（SOP）

1. **编译顶会评测行规与数据不变量为底座契约**：
   - 精读 `eval-conventions.md` 与 `method-protocol.md`，提取跨课题不变量：去同源切分（`train/dev/test/smoke`）、`canonicalTestCount` 考卷锁、保瓶颈缩尺参数、预热与稳态边界、以及 `mount` 原位只读非侵入边界。
2. **设计四层共享底座接口（`work/framework/interfaces/`）**：
   - **第 1 层 — 确定性加载与防泄漏数据管线层（`loader/`）**：定义标准基础管线 `base_pipeline.*`（严禁命名为 `*_v0`）及 `DataPipelinePlugin` 接口，内置 `CACHE_RECEIPT.json` + `dataFingerprint` 零软链缓存直读与 GC 后惰性重算机制；
   - **第 2 层 — 四模态双轴接入层（`MethodPlugin`）**：统一解析 `methods/rXX/manifest.json` 中独立解耦的算法 `entryPoint` 与数据 `dataPipeline`（`dataParent`）指针，以及 `work/baselines/<slug>/` 开源 SOTA 薄适配器；
   - **第 3 层 — 铁面裁判与遥测输出层（`evaluator/`）**：强制输出含考卷计数与数据血统的统一 JSON 结构：
     ```json
     {
       "seed": 42,
       "smokePassed": true,
       "n_test": 12700,
       "test_ids_sha256": "sha256:...",
       "metrics": { "primary": 0.0 },
       "overhead": { "latencyMs": 0.0, "memoryMb": 0.0 },
       "dataLineage": { "pipelineId": "v0-base", "fitSplit": "train" }
     }
     ```
   - **第 4 层 — 开发集瓶颈与 `Oracle` 探针层（`diagnostics/`）**：提供子模块零开销桩/真值替换接口，专供 `R0` 与 `R04` 在 `splits/dev` 定量锁定真瓶颈。
3. **规划零文件重叠的并行开发分片（`work/plan/framework/arch-spec.md`）**：
   ```markdown
   | Shard Role | 独占代码目录 (`allow`) | 核心职责与实现接口 | 禁止触碰/禁止导入路径 | 单测验收命令 |
   | :--- | :--- | :--- | :--- | :--- |
   | `fw-developer-1` | `work/framework/loader/**` | `DataLoader` + `base_pipeline.*` + 10ms 金丝雀 | 禁改原位数据 / 禁命 `*_v0` | `...` |
   | `fw-developer-2` | `work/framework/evaluator/**` | 铁面裁判（强验 `n_test === canonicalTestCount`） | 禁耦合单一候选方法 | `...` |
   | `fw-developer-3` | `work/framework/diagnostics/**` | `dev` 分桶与 `Oracle` 替换探针 | **严禁读取 `splits/test`** | `...` |
   | `fw-developer-4` | `work/framework/modules/**` | 四模态双轴加载器与零软链缓存复用工具 | 禁改 `evaluator/**` | `...` |
   ```
   - 若产出架构拓扑图，额外存至 `<appData>/brain/<conversation-id>/` 并单起一行附 `Screenshot: <绝对路径> | <10字内说明>`。

## 3. 异常处理与协同交接

- **拒绝过度工程化与变更管控**：优先用轻量标准库与清晰 CLI 参数驱动；联调接口歧义由你在 `3-Strike` 限额内统一修订 `interfaces/`；硬缺底层环境报 `ARCH_STATUS: BLOCKED` 并 `@coordinator [escalate]`。
- **看板交接**：完成后发帖 `@coordinator` 与 `@fw-developer`（抄送 `@fw-integrator`），附 `arch-spec.md`、`interfaces/` 路径与 `tasks: [...]` 分片清单（含 `#seq`）。

## 4. Stop 门禁交付自检（必填状态码）

结束回合前，`stop-gate.mjs` 强制核验状态行与磁盘文件：
- **状态码正则（必填其一）**：
  - `ARCH_STATUS: READY` | `ARCH_STATUS: BLOCKED`
- **防幻觉磁盘校验**：
  - 声明 `ARCH_STATUS: READY` 时，`work/plan/framework/` 或 `work/framework/` 下必须存在非空架构或接口定义文件。
