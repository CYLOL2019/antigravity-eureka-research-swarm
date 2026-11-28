# Eureka Research Swarm v1.0 Architecture & Antigravity `/swarm` Specification

本文档定义 **`antigravity-eureka-research-swarm` v1.0** 在 Google Antigravity 2.0 原生 `/swarm` 运行时之上的四层系统架构、13+1 角色零撞名拓扑、内核级防作弊硬不变量、双原生 CLI 状态机协议以及多 Swarm 插件共存规范。

---

## 1. Four-Layer System Architecture（四层职责边界）

Eureka 不重复发明底层多智能体通信轮子，而是在 Antigravity 原生 `/swarm` 之上构建四层零信任科研控制面：

```text
+-----------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)        |
|   - Reuse-Before-Forge gate; generates 60~90 line custom-skills/ext-<slug>/SKILL  |
|   - Atomically updates .eureka-research-swarm/ownership.json + @res-reviewer loop |
+-----------------------------------------------------------------------------------+
| Layer 3: CS Scientific Orchestration & 14-Role SOP Plane (plugin/skills/ + rules) |
|   - Entry A/B/C routing, Lite/Standard/Full presets, CS 6-domain playbooks        |
|   - 1 Orchestrator Skill + 4 Reference Guides + 13 Crisp Role Skills (60~95 lines)|
+-----------------------------------------------------------------------------------+
| Layer 2: Evolution Ledger, Budget & Stage 2 Cache Plane (research-ledger-cli.mjs) |
|   - budget.json (80% soft / 100% hard ceiling + SMOKE_TEST_PASSED gate)           |
|   - ledger.jsonl (AIDE/BFTS hypothesis DAG, debugDepth <= 3, 4 stop criteria)     |
|   - cache-index.json (SHA-256 canonical fingerprint dedup + 3-way fault routing)  |
+-----------------------------------------------------------------------------------+
| Layer 1: Zero-Trust Kernel Hook Engine (lib-swarm-scope / pre-tool / stop-gate)   |
|   - ~1ms fast-path coexistence skip for unrelated chats and external Swarms       |
|   - Hard Kernel Invariants evaluated BEFORE ownership.json + raw/ immutability    |
|   - Multi-turn Stop Gate for 13 built-in roles, 3 legacy aliases & dynamic ext-*  |
+-----------------------------------------------------------------------------------+
| Layer 0: Google Antigravity 2.0 Native /swarm Runtime                             |
|   - swarm(add/status/model/kill/title), post_message, read_board, swarm_wait,     |
|     tasks[] sharding, workspace: "inherit" | "share" | "branch", swarm_pane       |
+-----------------------------------------------------------------------------------+
```

---

## 2. Zero-Collision `13 + 1` Role Topology & Stop Contracts（零撞名角色与门禁矩阵）

### 2.1 命名空间防撞铁律
当同一台机器同时启用软件工程套件（如 `gstack-swarm`，其内置全局守卫拦截 `/^(pm-|qa-|reviewer)/i`）与其他垂直插件时，Eureka 所有角色严格使用四组互不重叠的语义前缀（且角色名总长 `<= 24` 字符）：
- **总控（1）**：`coordinator`（加载 `skills/eureka-research-swarm/SKILL.md`）
- **科研核心组（8）**：`res-lead`、`res-librarian`、`res-methodologist`、`res-specialist`（支持 `tasks` 分片 `-1..k`）、`res-synthesizer`、`res-reviewer`、`res-evolver`、`res-scheduler`
- **实验底座框架组（4，按需启用）**：`fw-architect`、`fw-developer`（支持分片 `-1..k` 与 `workspace: "share"`）、`fw-integrator`、`fw-reproducer`
- **元角色与动态扩展组（1 + N）**：`role-foundry` 及其原子铸造出的 `ext-<slug>`（正则 `/^ext-[a-z0-9][a-z0-9-]{1,19}$/`）
- **底盘向后兼容别名（3）**：内核同时保留 `planner` / `producer` / `verifier` 规则映射，确保脚手架衍生插件与回归测试无缝兼容。

### 2.2 全角色 `Stop` 门禁状态码与物理防幻觉核验表

[stop-gate.mjs](./plugin/hooks/stop-gate.mjs) 跨 `swarm_wait` 多轮持久追踪 Worker 已加载的技能路径（含 `plugin/skills/<slug>-<suffix>/SKILL.md` 与工作区 `.eureka-research-swarm/custom-skills/ext-<slug>/SKILL.md`），同时检查 `PLANNER_RESPONSE` 与 `post_message` 参数以及磁盘真实产物：

| 技能后缀 / 标识 | Roster 角色名 | 必填状态码正则（不区分大小写） | 磁盘非空防幻觉校验（当 `cwd` 已知且非阻塞态时） |
| :--- | :--- | :--- | :--- |
| `lead` | `res-lead` | `/(?:LEAD_STATUS\|PLAN_STATUS):\s*(READY\|CONCLUDE\|NEEDS_INPUT)/i` | `READY`: `ownership.json` 存在且 `work/plan/` 非空；`CONCLUDE`: `work/plan/` 非空或 `ledger.jsonl` 存在 |
| `librarian` | `res-librarian` | `/LIT_STATUS:\s*(READY\|BLOCKED)/i` | `work/literature/` 存在非空文件 |
| `methodologist` | `res-methodologist` | `/METHOD_STATUS:\s*(READY\|BLOCKED)/i` | `work/plan/` 存在非空文件 |
| `specialist` | `res-specialist` | `/(?:EXPERIMENT_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `work/experiments/` 或 `work/deliverables/`（兼容 `Lite`）非空 |
| `synthesizer` | `res-synthesizer` | `/(?:SYNTHESIS_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `work/deliverables/` 或 `work/drafts/` 非空 |
| `reviewer` | `res-reviewer` | `/(?:RES_REVIEW_)?VERDICT:\s*(PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)/i` | `work/reviews/` 存在非空评审报告 |
| `evolver` | `res-evolver` | `/(?:RES_)?EVOLVE_DECISION:\s*(KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)/i` | `.eureka-research-swarm/ledger.jsonl` 非空或 `work/plan/evolution/` 非空 |
| `scheduler` | `res-scheduler` | `/SCHEDULE_STATUS:\s*(APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|BLOCKED)/i` | `.eureka-research-swarm/budget.json` 存在 |
| `arch` | `fw-architect` | `/ARCH_STATUS:\s*(READY\|BLOCKED)/i` | `work/plan/framework/` 或 `work/framework/` 非空 |
| `dev` | `fw-developer` | `/DEV_STATUS:\s*(READY_FOR_INTEGRATION\|REVISED\|BLOCKED)/i` | `work/framework/` 存在非空文件 |
| `integrator` | `fw-integrator` | `/INTEGRATION_STATUS:\s*(PIPELINE_READY\|REVISED\|BLOCKED)/i` | `work/framework/` 存在非空文件 |
| `reproducer` | `fw-reproducer` | `/REPRO_VERDICT:\s*(REPRODUCIBLE\|NON_REPRODUCIBLE)/i` | `work/repro-reports/` 存在非空复现报告 |
| `foundry` | `role-foundry` | `/FOUNDRY_STATUS:\s*(FORGED\|REUSED_EXISTING\|BLOCKED)/i` | `FORGED`: `ownership.json` 存在且 `custom-skills/`（或插件 `*-ext-*`）非空 |
| `ext-*`（动态） | `ext-<slug>` | `/EXT_DELIVERABLE_STATUS:\s*(READY_FOR_REVIEW\|READY\|REVISED\|BLOCKED)/i` | `work/extensions/<extRoleName>/`（或 `ownership.json` 首个 `allow` 目录）非空 |

---

## 3. Hard Kernel Invariants（优先于 `ownership.json` 的内核级科研双向防作弊锁）

在 [lib-swarm-scope.mjs](./plugin/hooks/lib-swarm-scope.mjs) 与 [stop-gate.mjs](./plugin/hooks/stop-gate.mjs) 中，为防止规划角色写错 `.eureka-research-swarm/ownership.json` 或执行角色冒充审稿人自审自过，**7 条内核硬不变量先于 `ownership.json` 强制执行**：

1. **`verifier-no-deliverable-edits`（独立评审禁改生产目录）**：`res-reviewer` / `auditor` / `*-verifier` **仅允许写入 `work/reviews/**`**，硬拦截对任何实验、代码、计划、扩展与交付目录的写操作。
2. **`reverse-review-isolation-guard`（反向防自审硬锁）**：任何非评审角色尝试写入 `work/reviews/**` 均被内核直接拒绝（`Zero-Trust Review Isolation Guard`），且 `stop-gate.mjs` 硬拦截非评审角色加载评审技能冒领 `VERDICT: PASS`。
3. **`reproducer-cleanroom-isolation` & `reverse-repro-isolation-guard`（Clean-Room 双向隔离）**：`fw-reproducer` **仅允许写入 `work/repro-reports/**`**，且任何非复现角色尝试向 `work/repro-reports/**` 伪造复现报告或冒用复现契约均被内核硬拒绝（`Zero-Trust Repro Isolation Guard`）。
4. **`planner-lead-no-raw-or-deliverable-edits`（规划与执行分离）**：`res-lead` / `res-methodologist` / `res-scheduler` 硬拦截直接写入 `work/experiments/**`、`work/deliverables/**`、`work/drafts/**`、`work/reviews/**`、`work/repro-reports/**`（同时兼容 `Lite` 阵型下 `res-lead` 写 `work/literature/**` 与 `work/plan/**`）。
5. **`raw-experiment-immutability-guard`（原始实验记录只增防篡改锁）**：仅 `res-specialist`（含分片 `res-specialist-1..k`）可向 `work/experiments/**/raw/**` 写入；且一旦某原始记录文件在磁盘上非空存在，内核硬拦截一切 `edit_file` 与非 `Append: true` 的覆写调用！
6. **`ext-role-mandatory-sandbox`（动态扩展角色默认拒绝沙箱）**：任何 `ext-*` 角色硬拦截触碰 `.eureka-research-swarm/**`、`work/reviews/**`、`work/repro-reports/**`、`work/experiments/**/raw/**` 与 `work/deliverables/**`；若未在 `ownership.json` 中显式注册，一律 **Fail-Closed** 拒绝写入。

---

## 4. Native Zero-Dependency CLI Protocols（两大核心控制面 CLI）

工作区运行态拆分为四份正交文件（位于 `<workspace>/.eureka-research-swarm/`），由零依赖 Node.js 原生脚本通过临时文件原子重命名（`atomicWriteJson`）或只追加（JSONL）安全维护：

### 4.1 `plugin/hooks/forge-agent-cli.mjs`（第 14 角色 `role-foundry` 铸造协议）
- **Smart Reuse-Before-Forge Gate（`check-reuse`）**：结合特种能力词法识别（配图美化/排版、Lean4/Coq/SMT、Fuzzing、IRB脱敏、硬件/eBPF 等自动判定 `FORGE_ELIGIBLE`）与 `--unique-toolchain` / `--distinct-artifact` 开关；常规文献检索或普通实验任务返回 `REUSE_EXISTING`（exit `3`）防角色膨胀。
- **Atomic 7-Point Minting（`forge` / `validate` / `list`）**：
  1. 强校验 `/^ext-[a-z0-9][a-z0-9-]{1,19}$/` 角色名与所有 `--mcps` 的 `eureka-research-swarm-` 前缀；
  2. 生成标准 65~85 行 `.eureka-research-swarm/custom-skills/ext-<slug>/SKILL.md`（内置可视化配图 `Screenshot:` 时间线指引）；
  3. 校验现有 `ownership.json` 完整性（损坏时 Fail-Closed 报 `CORRUPT_OWNERSHIP_MANIFEST`），原子注入独占 `allow`（默认 `work/extensions/ext-<slug>/**`）与强制 `deny` 黑名单；
  4. 落盘 `work/plan/foundry/ext-<slug>-spec.md` 并生成首行带 `[swarm:eureka-research-swarm]`、强制交接 `@res-reviewer` 的自包含派单 `brief`，供总控调用 `swarm{action: "add"}` 实际拉起并经 `@res-synthesizer` 合入。

### 4.2 `plugin/hooks/research-ledger-cli.mjs`（百轮因果账本、Stage 2 槽位队列与缓存协议）
1. **`budget.json` & Stage 2 并发槽位队列（`smoke-gate` / `schedule-approve` / `slot-release` / `queue-status`）**：追踪轮次（支持 `50~100+` 轮或 `--max-rounds 0` 不限轮数）、GPU 小时、墙钟分钟、API 美元与 Token 五维配额（`>= 80%` `SOFT_WARN_80`，`>= 100%` `BUDGET_EXHAUSTED`）；维护 `limits.maxActiveSlots`、`activeRuns` 与优先级 `readyQueue`——冒烟通过但并发槽位满载时真实返回 `SCHEDULE_STATUS: QUEUED`，路线跑完调用 `slot-release` 释放槽位并返回队首 `nextReady` 驱动 CPU/GPU 异构并行流水线。
2. **`ledger.jsonl`（AIDE/BFTS 跨轮因果与数据溯源树）**：每条有效节点记录 `parentId`、`rationaleFromPrev`（`--rationale` 依据上轮什么结果做下一步）、`atomicChange`、`dataProvenance: { dataVersion, selectionRationale }`（数据/特征筛选取舍依据与版本）、`roundCost`（本轮实际消耗）、`outcomeType`、`reviewVerdict`、`evolveDecision` 与 `debugDepth <= 3`；**硬拦截将 `IMPL_ERROR` 或 `TRANSIENT_INFRA` 标记为 `PASS`**。`ledger summary` 导出含完整因果链列的 Markdown 表格，并在全部活跃待验路线达到 `diminishingReturnsLimit`（默认 `3`）或达成结题/预算上限时输出 `shouldConclude`。
3. **`cache-index.json`（Stage 2 规范化指纹与三分类容错）**：对 `(codeHash, datasetVersion, methodParams, envSpec, seed)` 做递归键排序 SHA-256 哈希；`cache lookup` 实时校验磁盘物理产物防悬空（缺失自动降级 `STALE_MISSING`）；`cache record-failure` 将 `TRANSIENT` 限制在 `<= 2` 次指数退避重试，`IMPL_BUG` 零重试转入轨道一 `3-Strike` 修复，`SCIENTIFIC_NEGATIVE` 零重试原样封存为一等公民证据。

---

## 5. Official Antigravity Plugin Spec & Coexistence Checklist（官方规范与多插件共存清单）

`npm run validate`（[scripts/validate-plugin.mjs](./scripts/validate-plugin.mjs)）自动执行以下全部校验：
1. **`plugin.json` 白名单**：仅保留 `name`、`displayName`、`version`、`description`、`logo`、`suggestedPrompts`（`<= 3` 条）、`author`、`homepage`、`repository`、`disabled`。
2. **`rules/AGENTS.md` 极简常驻规则**：纯 Markdown（**严禁 YAML frontmatter**），严格控制在 `< 1 KB` 以保护全局共享的 `20,000 tokens` 规则预算；仅在 `/swarm` 激活且匹配 CS 科研语义时路由，遇到 `gstack-swarm` 等插件主动让权。
3. **`hooks.json` 结构与 ~1ms 短路**：位于插件根目录，`PreToolUse` 采用 `{ matcher, hooks }` 分组、`Stop` 采用扁平数组；无关会话既无会话锁、又无 `.eureka-research-swarm/ownership.json` 且转录不含 `[swarm:eureka-research-swarm]` 时在 ~1ms 内放行。
4. **MCP 全局前缀**：`mcp_config.json` 与 `mcp_config.example.json` 中所有服务键名强制以 `eureka-research-swarm-` 开头；插件内严禁出现任何个人主目录硬编码路径。
5. **`Stop` 防死循环五重安全阀**：当 `continuationActive === true`、`terminationReason !== 'NO_TOOL_CALL'`、`fullyIdle === false`、本轮调用了 `ask_question` / `swarm_wait`、或回复含问号 / `NEEDS_INPUT` / `BLOCKED` / `[escalate]` 时立即放行，且每个 `(lastWakeIdx, loadedSkill)` 最多触发 1 次补写续跑。
