# Eureka Research Swarm v1.2 Architecture & Antigravity `/swarm` Specification

本文档定义 **`antigravity-eureka-research-swarm` v1.2.0** 在 Google Antigravity 2.0 原生 `/swarm` 运行时之上的四层系统架构、四象限工作区隔离拓扑、13+1 角色双平面零信任矩阵、十重内核级防作弊硬不变量、以及三大零依赖控制面 CLI 协议。完整 v1.2 设计规范归档见 [`docs/specs/eureka-v1.2-spec.md`](./docs/specs/eureka-v1.2-spec.md)（v1.1 历史规范见 [`docs/specs/eureka-v1.1-spec.md`](./docs/specs/eureka-v1.1-spec.md)）。

---

## 1. Four-Layer System Architecture & Four-Quadrant Workspace（四层控制面与四象限物理隔离）

```text
+---------------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)            |
|   - Smart Reuse-Before-Forge gate; generates 65~85 line custom-skills/ext-<slug>/     |
|   - Atomically updates 4-quadrant ownership.json + Screenshot & @res-reviewer loop    |
+---------------------------------------------------------------------------------------+
| Layer 3: v1.2 CS Methodology & 14-Role SOP Plane (plugin/skills/ + rules/AGENTS.md)   |
|   - R0 Dirty-RAW Profiling (DATA_PROFILE.md) + base_pipeline (10ms leak canary)       |
|   - 4-Modality Algorithm x Data Iteration + 5-Channel De-Jargoned Novelty Check       |
|   - Focused paper-kit/ (2-Section Core Draft) + 13 Crisp Role Skills (63~88 lines)    |
+---------------------------------------------------------------------------------------+
| Layer 2: Dual-Memory, Layout & Physical Resource Steward CLI Plane                    |
|   - research-ledger-cli.mjs: project-init, layout-check (canonicalTestCount),         |
|     <5ms memory (champion + dataParent), novelty-check, doc check (--deliverables)    |
|   - resource-steward-cli.mjs: CPU/RAM/GPU/disk probe, 3-tier auto-GC, 6-preset        |
|     multi-GPU/CPU allocator, run-managed PID tracking & zero-collateral cleanup-sweep |
+---------------------------------------------------------------------------------------+
| Layer 1: Zero-Trust Kernel Hook Engine (lib-swarm-scope / pre-tool / stop-gate)       |
|   - ~1ms fast-path coexistence skip for unrelated chats and external Swarms           |
|   - 6 Role Isolation Invariants + 4 Dynamic Seal Locks (incl. full work/data/** lock) |
|   - Multi-turn Stop Gate (CLEANUP_DONE, paper-kit purity, 13 roles + dynamic ext-*)   |
+---------------------------------------------------------------------------------------+
| Layer 0: Google Antigravity 2.0 Native /swarm Runtime                                 |
|   - swarm(add/status/model/kill/title), post_message, read_board, swarm_wait,         |
|     tasks[] sharding, workspace: "inherit" | "share" | "branch", swarm_pane           |
+---------------------------------------------------------------------------------------+
```

### 四象限工作区物理契约（`project-init`）
1. **象限 1 · AI 隐身控制与毫秒级快查记忆区（`.eureka-research-swarm/`）**：托管 `project.json`、`ownership.json`、`resource-state.json`（真实硬件规格、显存软租约与受管 PID 注册表）、`budget.json`、`ledger.jsonl`、`cache-index.json` 与 `memory/{portfolio.json, topics/<T>/{baselines.json, rounds.jsonl, blackboard.json}}`。
2. **象限 2 · 跨课题共享地基区（`work/{data, literature, framework, baselines}/`）**：`R0` 阶段完成脏数据扫描（`DATA_PROFILE.md <=80` 行）、去同源切分（锁死 `canonicalTestCount`）、标准无泄漏管线 `work/framework/loader/base_pipeline.*`（含 10ms 批次防偷窥金丝雀）、铁面裁判与官方开源 SOTA 实测；调用 `memory lock-baselines` 后整棵 `work/data/**`、裁判与已锁基线一键只读，供 `T1..Tk` 零成本复用。
3. **象限 3 · 多课题主干区（`work/topics/<T>/`）**：存放 `<=100` 行零机器黑话过程简报（`TOPIC.md` + `rounds/round-01..10.md`）与**四模态双轴轻量源码包**（`methods/r01..r10/`：`code-plugin | data-pipeline | config-override | source-patch`），每轮记账触发 `Round-Seal` 永久只读封存。
4. **象限 4 · 重型产物、审计与 `paper-kit/` 交付区（`work/{experiments, reviews, repro-reports, extensions, deliverables}/`）**：`experiments/**/raw/**` 只增存证（含 `n_test` 与 `dataLineage`），权重与 `processed-data/` 大缓存入 `artifacts/` 供资源管家安全回收，标准终局交付收拢于 `work/deliverables/paper-kit/{code/, results/, method_and_experiments_draft.md, MANIFEST.md, refs.bib}`。

---

## 2. Zero-Collision `13 + 1` Role Topology & Stop Contracts（零撞名角色与门禁矩阵）

### 2.1 命名空间防撞与零新增角色原则
Eureka 严格采用互不冲突的四组角色前缀（`<= 24` 字符，与 `gstack-swarm` 等多插件零碰撞）：`coordinator`（1）+ 科研核心组 `res-{lead,librarian,methodologist,specialist,synthesizer,reviewer,evolver,scheduler}`（8，其中 `res-scheduler` 在 v1.2 原位升级为物理资源管家与环境清道夫）+ 框架组 `fw-{architect,developer,integrator,reproducer}`（4）+ 元铸造组 `role-foundry -> ext-<slug>`（1+N），并保留底盘兼容别名 `planner / producer / verifier`。

### 2.2 全角色 `Stop` 门禁状态码与物理防幻觉核验表

| 技能后缀 / 标识 | Roster 角色名 | 必填状态码正则（不区分大小写） | 磁盘非空防幻觉与报告/交付门禁校验 |
| :--- | :--- | :--- | :--- |
| `lead` | `res-lead` | `/(?:LEAD_STATUS\|PLAN_STATUS):\s*(READY\|CONCLUDE\|NEEDS_INPUT)/i` | `READY`: `ownership.json` 存在且 `work/plan/` 非空；`CONCLUDE`: `work/plan/` 非空或 `ledger.jsonl` 存在 |
| `librarian` | `res-librarian` | `/LIT_STATUS:\s*(READY\|BLOCKED)/i` | `work/literature/` 存在非空文件 |
| `methodologist` | `res-methodologist` | `/METHOD_STATUS:\s*(READY\|BLOCKED)/i` | `work/plan/` 存在非空文件 |
| `specialist` | `res-specialist` | `/(?:EXPERIMENT_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `work/experiments/` 或 `work/deliverables/`（兼容 `Lite`）非空 |
| `synthesizer` | `res-synthesizer` | `/(?:SYNTHESIS_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `work/deliverables/` 或 `work/drafts/` 非空；存在 `paper-kit/` 时强验四大件非空、零黑话且禁含独立 Intro/Related Work 章节 |
| `reviewer` | `res-reviewer` | `/(?:RES_REVIEW_)?VERDICT:\s*(PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)/i` | `work/reviews/` 存在非空评审报告 |
| `evolver` | `res-evolver` | `/(?:RES_)?EVOLVE_DECISION:\s*(KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)/i` | `ledger.jsonl` 非空或 `work/plan/evolution/` 非空（且核验 `TOPIC.md`/`round-XX.md` 纯净度） |
| `scheduler` | `res-scheduler` | `/SCHEDULE_STATUS:\s*(APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|CLEANUP_DONE\|BLOCKED)/i` | `CLEANUP_DONE`: `work/plan/schedule/cleanup-report.md` 与 `resource-state.json` 非空；其余非 `BLOCKED`: `budget.json` 存在 |
| `arch` | `fw-architect` | `/ARCH_STATUS:\s*(READY\|BLOCKED)/i` | `work/plan/framework/` 或 `work/framework/` 非空 |
| `dev` | `fw-developer` | `/DEV_STATUS:\s*(READY_FOR_INTEGRATION\|REVISED\|BLOCKED)/i` | `work/framework/` 存在非空文件 |
| `integrator` | `fw-integrator` | `/INTEGRATION_STATUS:\s*(PIPELINE_READY\|REVISED\|BLOCKED)/i` | `work/framework/` 存在非空文件 |
| `reproducer` | `fw-reproducer` | `/REPRO_VERDICT:\s*(REPRODUCIBLE\|NON_REPRODUCIBLE)/i` | `work/repro-reports/` 存在非空复现报告 |
| `foundry` | `role-foundry` | `/FOUNDRY_STATUS:\s*(FORGED\|REUSED_EXISTING\|BLOCKED)/i` | `FORGED`: `ownership.json` 存在且 `custom-skills/` 非空 |
| `ext-*`（动态） | `ext-<slug>` | `/EXT_DELIVERABLE_STATUS:\s*(READY_FOR_REVIEW\|READY\|REVISED\|BLOCKED)/i` | `work/extensions/<extRoleName>/` 非空 |

---

## 3. Hard Kernel Invariants, Dual-Plane Isolation & Dynamic Seal Locks（十重防作弊硬锁）

在 [lib-swarm-scope.mjs](./plugin/hooks/lib-swarm-scope.mjs) 与 [stop-gate.mjs](./plugin/hooks/stop-gate.mjs) 中，6 条静态角色隔离不变量 + 4 条动态项目封存锁优先于 `ownership.json` 求值：

1. **双向独立评审与盲测复现锁（Invariants 1–3）**：双向锁死仅 `res-reviewer` 可写 `work/reviews/**`、仅 `fw-reproducer` 可写 `work/repro-reports/**`，硬拒冒用评审契约自审放行。
2. **双平面物理清盘与规划层隔离（Invariant 4）**：`res-lead / res-methodologist / res-scheduler` 硬拦截用 `write_file / edit_file` 触碰 `work/{experiments,topics/*/methods,baselines,framework,deliverables,reviews,repro-reports}/**`；`@res-scheduler` 仅获准额外写 `.eureka-research-swarm/resource-state.json` 与 `work/plan/schedule/cleanup-report.md`，磁盘缓存物理清扫仅限经受控 TCB 工具 `resource-steward-cli.mjs` 的七重禁删白名单执行。
3. **`raw/` 证据只增锁与动态 `ext-*` 沙箱锁（Invariants 5–6）**：`work/experiments/**/raw/**` 仅允许 `res-specialist` 新建或 `Append: true` 追加；未注册 `ext-*` 一律 Fail-Closed。
4. **四把动态阶段封存锁（Invariants 7–10）**：
   - `mountedReadOnlyPaths[]`：原位只读锁死用户本地数据与原仓源码；
   - `baselineLocked === true`（v1.2 扩充）：一键锁死**整棵 `work/data/**`（含 `raw/`, `splits/`, `smoke/`, `DATA_PROFILE.md`, `DATA_MANIFEST.json`）**、`work/framework/{evaluator,loader}/**` 与已锁 `work/baselines/<slug>/**`；
   - `sealedPaths[]`（`Round-Seal`）：每轮 `memory record-round` 自动封存 `work/topics/<T>/methods/rXX` 只读；
   - `resolveDeepestRealPath` + `lstatSync` 反软链/UNC 越界与 `Object.create(null)` 原型链污染防护。

---

## 4. Native Zero-Dependency CLI Protocols（三大核心控制面 CLI）

### 4.1 `plugin/hooks/resource-steward-cli.mjs`（v1.2 物理资源管家与清道夫引擎）
- **`probe [--cwd <dir>] [--json]`**：`250ms` 双采样 CPU 繁忙率（兼容 Linux cgroup 限核）+ Linux `MemAvailable`/Win `freemem` + `nvidia-smi` 多卡拓扑叠加软租约（无卡降级纯 CPU）+ `fs.statfsSync` 磁盘检测。
- **`allocate` & `gc`**：磁盘低水位时自动触发三级渐进 `gc`（Tier 1 沙箱/临时包/中途断点 -> Tier 2 淘汰轮大权重 -> Tier 3 非 `champion.dataParent` 历史 `processed-data/`），随后执行六档分配（`WAIT_CPU_RAM`［含 `latency-bench` 低噪档］、`WAIT_GPU`、`MULTI_GPU_SHARDED`、`MULTI_GPU_DDP`、`SINGLE_GPU_PINNED`、`CPU_ONLY_APPROVED`）。
- **`run-managed`、`release` & `cleanup-sweep --scope <topic|final>`**：注入 `EUREKA_SWARM_WORKSPACE_HASH` 登记 `pidRegistry`，终止前二次核验进程命令行归属 `work/` 确保 100% 零误杀外部 Python 进程，按范围清扫中间缓存并生成 `<=42` 行 `cleanup-report.md`。

### 4.2 `plugin/hooks/research-ledger-cli.mjs`（四模态双轴记忆、反删难例巡检与 `paper-kit/` 门禁）
- **`project-init` & `layout-check [--strict]`**：非 `fast-track` 开局生成 `DATA_PROFILE.md` 骨架（初始 `canonicalTestCount: null` 确保 `T1..T53` 零回归兼容；`R0` 写入正整数后激活 `TEST_SAMPLE_COUNT_MISMATCH` 与 `TEST_IDS_TAMPERED` 强校验），拦截工作区软链、垃圾命名与 `splits/test` 窥探。
- **`memory` 子命令族**：扩充第四模态 `'data-pipeline'`、`--canonical-test-count` / `--canonical-test-ids-sha256`、`--data-parent <R0|rXX>` 及 `champion.dataParent` `<5ms` 记忆追踪。
- **`novelty-check` & `doc check [--deliverables]`**：除校验过程报告 `<=100` 行与零机器黑话外，对 `work/deliverables/paper-kit/` 机械核验四大件齐备非空、拦截独立 `Introduction / Related Work` 标题并校验结论三要素锚点。

### 4.3 `plugin/hooks/forge-agent-cli.mjs`（第 14 角色 `role-foundry` 铸造协议）
- `check-reuse / forge / validate / list`：智能识别特种科研能力需求，原子生成 65~85 行 `custom-skills/ext-<slug>/SKILL.md`、无损合并 `ownership.json` 并输出带 `Screenshot:` 协议的自包含 `brief`。

---

## 5. Official Antigravity Plugin Spec & Coexistence Checklist（官方规范清单）

`npm run validate`（[scripts/validate-plugin.mjs](./scripts/validate-plugin.mjs)）自动校验：
1. `plugin.json` 仅含官方白名单字段，`suggestedPrompts <= 3` 条，版本号 `"1.2.0"`。
2. `rules/AGENTS.md` 纯 Markdown 零 YAML frontmatter 且 `< 1 KB`。
3. `hooks.json` 位于插件根目录，`PreToolUse` 分组、`Stop` 扁平数组，无关会话 ~1ms 短路放行。
4. 全部 13 个岗位 `SKILL.md` 严格控制在 `63..88` 行精炼窗口（总控 `SKILL.md` `95..115` 行），MCP 键名全带 `eureka-research-swarm-` 前缀，零个人主目录硬编码路径、零裸 `PLUGIN_ROOT` 变量陷阱。
