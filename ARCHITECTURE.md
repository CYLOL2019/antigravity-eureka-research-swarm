# Eureka Research Swarm `v1.3.0` Architecture & Antigravity `/swarm` Specification

本文档定义 **`antigravity-eureka-research-swarm` v1.3.0** 在 Google Antigravity 2.0 原生 `/swarm` 运行时之上的四层系统架构、认识论与多分支演化双引擎、四象限净室工作区拓扑、`13+1` 角色零信任矩阵及零依赖控制面 CLI 契约（历史规范归档见 [`docs/specs/`](./docs/specs/)）。

---

## 1. Four-Layer System Architecture（四层零信任科研架构）

```text
+-----------------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)              |
|   - Lexical Reuse-Before-Forge gate; mints 65~85 line custom-skills/ext-<slug>/         |
|   - Atomically merges 4-quadrant ownership.json + Screenshot & @res-reviewer loop       |
+-----------------------------------------------------------------------------------------+
| Layer 3: Epistemological Brain & 14-Role SOP Plane (plugin/skills/ + rules/AGENTS.md)   |
|   - Built-in research-design/ (Q1..T2 rules, L1~L4 layers, 5 cards, 16 full-CS cases)   |
|   - P1 1-Wave Dedup -> P2 Multi-GPU Sharded Execution -> P3 Audit & Clean-Room Prune    |
|   - Focused paper-kit/ (2-Section Core Draft + on-demand plot_evolution.py SVG/PDF/PNG) |
+-----------------------------------------------------------------------------------------+
| Layer 2: Evolutionary Ledger, Replay & Physical Steward CLI Plane (Zero npm deps)       |
|   - research-ledger-cli.mjs (+ lib-evolution-core.mjs): project-init, layout-check,     |
|     evolution propose/freeze-matrix, dual-pool memory, R04+ BigInt replay, doc check    |
|   - resource-steward-cli.mjs: probe, recommend-branches (k=auto 1..3), allocate,        |
|     run-managed, 3-tier auto-GC, round-end prune-round & zero-collateral cleanup-sweep  |
+-----------------------------------------------------------------------------------------+
| Layer 1: Zero-Trust Kernel Hook Engine (lib-swarm-scope / pre-tool-write / stop-gate)   |
|   - ~1ms coexistence fast-path skip for unrelated chats and external Swarms             |
|   - Bidirectional review/repro locks, unsealed b1..bk isolation & Round-Seal immutability|
|   - Stop Gate enforcing status codes, unpruned branch/heavy-file blocks & doc purity    |
+-----------------------------------------------------------------------------------------+
| Layer 0: Google Antigravity 2.0 Native /swarm Runtime                                   |
|   - swarm(add/status/model/kill/title), post_message, read_board, swarm_wait,           |
|     tasks[] sharding, workspace: "inherit" | "share" | "branch", swarm_pane             |
+-----------------------------------------------------------------------------------------+
```

---

## 2. Core Fusion Architecture: `research-design` × Multi-Branch Evolution（双核协同设计）

### 2.1 渐进式认识论大脑（`references/research-design/` · 单次按需注入 `<1.2K tokens`）
1. **结构化知识库（纯 ASCII 命名，共 8 份文件）**：`00-routing-index.md`（决策路由与迁移四前提）、`01-problem-framing.md`（`Q1..Q4` 与 `Q2` 去关键输入捷径探针）、`02-method-innovation.md`（`L1~L4` 四层切口与 `M1..M7`）、`03-main-experiments.md`（`E1` 增强最近基线与 `E2..E4` 成本/部署切片）、`04-ablation-mechanisms.md`（`A1~A3` 竞争解释分歧对照与数据稀有子群旁损分离）、`05-result-interpretation.md`（`R1..R3` 六座证据桥与三态反事实转向）、`06-domain-adaptation.md`（五类主贡献专属验收桥与 `T1/T2`）、`case-cards.md`（原版 `01..13` + 新增 `14` 系统尾延迟、`15` 程序修复语义捷径、`16` 安全梯度掩码 = **16 张 16 行案例卡**）。
2. **后台内隐建卡、前台纯粹好读（零散乱文件膨胀）**：5 张认识论卡片 `1:1` 寄宿于 `work/plan/{problem-sheet,method-protocol,claim-matrix,evolution/round-XX-spec}.md` 与 `blackboard.json -> epistemicFocus`；前台 `TOPIC.md` 与 `rounds/round-01..10.md` 严守 `<=100` 行自然学术语言。

### 2.2 自适应多分支演化、双池记忆与每轮净室双清（`Pre-Round → P1 → P2 → P3`）
- **自适应分支数 `k = auto (1..3)`**：`Lite` 或 `correction` 固定 `k=1`；空闲达标 GPU `>=3` 张或轻量 CPU 任务跑 `k=3`；双卡跑 `k=2`；单 GPU 跑 `heavy-train` 自动收为 `k=1` 防排队拖慢 3 倍单轮时间。
- **`P1` 仅 `1` 波集中去重**：`search` 轮各分片提交 `methods/rXX/b1..bk/proposal.json`（强制 `predictedMetrics: null`），由 `@res-methodologist` 执行 **1 波**去重（拦 `DUPLICATE_BRANCH_MECHANISM`）与亮点互鉴后运行 `evolution freeze-matrix`（`evidence / correction` 轮 **0 波**直跑）。
- **双池选留与 `R04+` Dream-RSI 回放**：维护 `champion`（算法+`dataParent` 双指针）与切片互补池 `complementaryArchive[] <= 6`（硬拦跨分支逐测试样本取最高分包络 `POST_HOC_ENVELOPE_FORBIDDEN`）；单写者更新 `experience-board.md`；`R04+` 由 `memory replay` 基于 `BigInt` 精确有理数成本在特征桶 `(axis, operator, parentType, costTier)` 上零幻觉、零未来偷看地评估历史性价比（`automaticPromotion: false`）。
- **每轮封板前净室物理双清（`prune-round`）**：在触发 `Round-Seal` 之前，自动汇总全分支纯文本摘要至 `raw/branches-summary.json`、将胜出源码平铺提拔至 `methods/rXX/`、将互补供体 `<=256KB` 纯代码备份至 `memory/topics/<T>/donors/<donorId>/`、**物理删除全部未胜出分支目录 `methods/rXX/b*/`**，并**无条件清空 `experiments/<T>/rXX/artifacts/**` 下所有模型权重与大体积结果文件**！

---

## 3. Role Contracts & Kernel Hard Invariants（角色门禁与内核硬锁）

### 3.1 `13 + 1` 角色 `Stop` 门禁与防幻觉磁盘校验矩阵

| 技能标识 | Roster 角色名 | 必填状态码正则 | 磁盘防幻觉、净室与纯净度校验 |
| :--- | :--- | :--- | :--- |
| `lead` / `librarian` | `res-lead` / `res-librarian` | `(?:LEAD\|PLAN)_STATUS: (READY\|CONCLUDE\|NEEDS_INPUT)` ｜ `LIT_STATUS: (READY\|BLOCKED)` | `ownership.json` + `work/plan/` 非空 + `doc check` ｜ `work/literature/` 非空 |
| `methodologist` | `res-methodologist` | `METHOD_STATUS: (READY\|BLOCKED)` | `work/plan/` 协议或 `rXX-matrix.json` 非空 |
| `specialist` | `res-specialist` (`-1..k`) | `(?:EXPERIMENT\|DELIVERABLE)_STATUS: (READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)` | `work/experiments/`（或 `Lite` 下 `deliverables/`）非空、紧凑文本合规、`doc check` |
| `synthesizer` | `res-synthesizer` | `(?:SYNTHESIS\|DELIVERABLE)_STATUS: (READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)` | `paper-kit/` 四大件齐备非空、零黑话、禁独立 Intro/Related Work、含三要素 |
| `reviewer` | `res-reviewer` | `(?:RES_REVIEW_)?VERDICT: (PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)` | 双向锁死仅写 `work/reviews/` 且评审报告非空 |
| `evolver` | `res-evolver` | `(?:RES_)?EVOLVE_DECISION: (KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)` | `ledger.jsonl` 或 `plan/evolution/` 非空；已封存轮零残留 `b*/` 与重型 `artifacts/`；过 `doc check` |
| `scheduler` | `res-scheduler` | `SCHEDULE_STATUS: (APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|CLEANUP_DONE\|BLOCKED)` | `CLEANUP_DONE` 强验 `cleanup-report.md` 与 `resource-state.json` 非空；其余验 `budget.json` |
| `arch` / `dev` / `integrator` | `fw-{architect,developer,integrator}` | `ARCH_STATUS: READY` / `DEV_STATUS: READY_FOR_INTEGRATION` / `INTEGRATION_STATUS: PIPELINE_READY` | `work/plan/framework/` 或 `work/framework/` 对应源码/流水线非空 |
| `reproducer` / `foundry` | `fw-reproducer` / `role-foundry` | `REPRO_VERDICT: (REPRODUCIBLE\|NON_REPRODUCIBLE)` ｜ `FOUNDRY_STATUS: (FORGED\|REUSED_EXISTING\|BLOCKED)` | 双向锁死 `work/repro-reports/` 非空 ｜ `ownership.json` + `custom-skills/` 非空 |

### 3.2 内核级零信任不变量（`lib-swarm-scope.mjs` & `stop-gate.mjs`）
1. **双向防自审与规划层隔离**：非评审禁写 `reviews/`、非复现禁写 `repro-reports/`；`res-lead / methodologist / scheduler` 硬拦用写工具触碰代码、实验与交付区，物理清盘仅限经 `resource-steward-cli.mjs` 白名单执行。
2. **分片写隔离与四把动态封存锁**：未封存轮允许 `@res-specialist` 写 `methods/rXX/b1..bk/` 与 `experiments/<T>/rXX/{raw,artifacts}/b1..bk/`；`raw/**` 只增禁覆写；`mountedReadOnlyPaths[]` 原位保护；`baselineLocked` 锁死整棵 `work/data/**`、裁判与开源基线；`Round-Seal` 锁死已入账 `methods/rXX` 只读。
3. **考卷守恒、反软链与净室门禁**：`layout-check` 强验 `n_test === canonicalTestCount`、`test_ids_sha256`、`BATCH_STAT_LEAKAGE_DETECTED`、零软链/Junction，以及封存轮零 `UNPRUNED_BRANCH_DIR`、零 `UNPRUNED_HEAVY_ARTIFACT`、零 `OVERSIZED_OR_BINARY_RAW_FILE`。

---

## 4. Native Zero-Dependency CLI & Tooling Contracts（控制面协议总览）

1. **`plugin/hooks/resource-steward-cli.mjs`**：
   - `probe`、`recommend-branches`（`k=auto 1..3`）、`allocate`（含 `--shards auto` 与低磁盘三级渐进 `gc`）、`run-managed`（注入 `EUREKA_SWARM_WORKSPACE_HASH` 防误杀）、`release`、`prune-round`（轮末删淘汰分支与清零 `artifacts/**` 大文件）、`cleanup-sweep --scope <topic|final>`。
2. **`plugin/hooks/research-ledger-cli.mjs`（挂载高内聚内核 `lib-evolution-core.mjs`）**：
   - `project-init`、`layout-check [--strict]`、`doc init / check`（拦新旧机器黑话与 `paper-kit/` 套话标题）；
   - `evolution propose`（强验 `predictedMetrics: null`）与 `evolution freeze-matrix`（`1` 波去重冻结）；
   - `memory init / add-topic / lock-baselines / check-novelty / record-round`（含 `--round-mode`、`--contribution-type`、`--winner`、`--complementary`、`--experience-items`，联动 `prune-round` 与 `Round-Seal`）、`memory query`（含五类主贡献 `--type checklist --contribution-type`）、`memory replay`（`R04+` 特征桶历史复盘）、`memory export-lineage`、`memory conclude-topic`。
3. **按需绘图与角色铸造**：
   - `plugin/skills/eureka-research-swarm/scripts/plot_evolution.py`（`<=120` 行只读脚本，按 `groupId` 自动断线输出矢量 `.svg` 及可选 `.pdf/.png`）；
   - `plugin/hooks/forge-agent-cli.mjs`（`check-reuse / forge / validate / list`）与 `scripts/validate-plugin.mjs`（全量官方规范与行数健康门禁：13 个岗位 `SKILL.md` 严控 `64..84` 行，总控 `SKILL.md` `85..108` 行，`AGENTS.md < 1024` bytes）。
