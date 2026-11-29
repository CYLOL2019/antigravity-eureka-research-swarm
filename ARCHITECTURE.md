# Eureka Research Swarm v1.1 Architecture & Antigravity `/swarm` Specification

本文档定义 **`antigravity-eureka-research-swarm` v1.1.0** 在 Google Antigravity 2.0 原生 `/swarm` 运行时之上的四层系统架构、四象限工作区隔离拓扑、13+1 角色零撞名矩阵、十重内核级防作弊硬不变量、以及双轨记忆与纯干货报告控制面 CLI 协议。完整科研方法论细节归档见 [`docs/specs/eureka-v1.1-spec.md`](./docs/specs/eureka-v1.1-spec.md)。

---

## 1. Four-Layer System Architecture & Four-Quadrant Workspace（四层控制面与四象限物理隔离）

Eureka 不重复发明底层多智能体通信轮子，而是在 Antigravity 原生 `/swarm` 之上构建四层零信任科研控制面，并在开局第 0 步（`project-init`）将科研工作区划分为四个互不污染的物理象限：

```text
+---------------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)            |
|   - Smart Reuse-Before-Forge gate; generates 65~85 line custom-skills/ext-<slug>/     |
|   - Atomically updates 4-quadrant ownership.json + Screenshot & @res-reviewer loop    |
+---------------------------------------------------------------------------------------+
| Layer 3: v1.1 CS Methodology & 14-Role SOP Plane (plugin/skills/ + rules/AGENTS.md)   |
|   - 1+2+1 Venue LaTeX/AE Harness Extraction + Pure Open-Source SOTA (15m --smoke)     |
|   - Fixed 10-Round Dual-Posture Cadence + 5-Channel De-Jargoned Novelty Check         |
|   - 1 Orchestrator Skill + 7 Reference Manuals + 13 Crisp Role Skills (62~92 lines)   |
+---------------------------------------------------------------------------------------+
| Layer 2: Dual-Memory, Layout & Budget CLI Plane (research-ledger-cli.mjs)             |
|   - project-init (greenfield | mount | fast-track) & 10ms layout-check [--strict]     |
|   - .eureka-research-swarm/memory/ (<5ms memory query brief|best|blacklist|matrix)    |
|   - novelty-check (anti-rubber-stamp), doc check (<=100 lines, 0 machine jargon)      |
|   - budget.json (Stage 2 slot queue), ledger.jsonl (causal DAG), cache-index.json     |
+---------------------------------------------------------------------------------------+
| Layer 1: Zero-Trust Kernel Hook Engine (lib-swarm-scope / pre-tool / stop-gate)       |
|   - ~1ms fast-path coexistence skip for unrelated chats and external Swarms           |
|   - 6 Role Isolation Invariants + 4 Dynamic Seal Locks evaluated BEFORE ownership.json|
|   - Multi-turn Stop Gate for 13 built-in roles, 3 legacy aliases & dynamic ext-*      |
+---------------------------------------------------------------------------------------+
| Layer 0: Google Antigravity 2.0 Native /swarm Runtime                                 |
|   - swarm(add/status/model/kill/title), post_message, read_board, swarm_wait,         |
|     tasks[] sharding, workspace: "inherit" | "share" | "branch", swarm_pane           |
+---------------------------------------------------------------------------------------+
```

### 四象限工作区物理契约（`project-init`）
1. **象限 1 · AI 隐身控制与毫秒级快查记忆区（`.eureka-research-swarm/`）**：托管 `project.json`、`ownership.json`、`budget.json`、`ledger.jsonl`、`cache-index.json` 与 `memory/{portfolio.json, topics/<T>/{baselines.json, rounds.jsonl, blackboard.json}}`，对人类工作区零视觉污染。
2. **象限 2 · 跨课题共享地基区（`work/{data, literature, framework, baselines}/`）**：`R0` 阶段一次性完成数据切分（`train/dev/test/smoke`）、顶会行规解剖、铁面裁判脚本与官方开源 SOTA 实测校准；调用 `memory lock-baselines` 后一键转为只读，供候选课题 `T1..Tk` 零成本复用。
3. **象限 3 · 多课题主干区（`work/topics/<T>/`）**：仅存放人类直读的 **`<=100` 行零机器黑话纯干货报告**（`TOPIC.md` + `rounds/round-01..10.md`）与**三模态轻量方法包**（`methods/r01..r10/`：`code-plugin | config-override | source-patch`），每轮记账即触发 `Round-Seal` 永久只读封存，严禁混入大体积权重或日志。
4. **象限 4 · 重型产物与独立审计区（`work/{experiments, reviews, repro-reports, extensions, deliverables}/`）**：`experiments/**/raw/**` 只增防篡改，权重与沙箱入 `artifacts/`，`reviews/` 与 `repro-reports/` 实施双向防自审内核隔离。

---

## 2. Zero-Collision `13 + 1` Role Topology & Stop Contracts（零撞名角色与门禁矩阵）

### 2.1 命名空间防撞铁律
当同一宿主同时启用 `gstack-swarm`（拦截 `/^(pm-|qa-|reviewer)/i`）等其他垂直插件时，Eureka 所有角色严格使用四组互不重叠的语义前缀（角色名总长 `<= 24` 字符）：
- **总控（1）**：`coordinator`（加载 `skills/eureka-research-swarm/SKILL.md`）
- **科研核心组（8）**：`res-lead`、`res-librarian`、`res-methodologist`、`res-specialist`（支持 `-1..k`）、`res-synthesizer`、`res-reviewer`、`res-evolver`、`res-scheduler`
- **实验底座框架组（4，按需启用）**：`fw-architect`、`fw-developer`（支持 `-1..k` 与 `workspace: "share"`）、`fw-integrator`、`fw-reproducer`
- **元角色与动态扩展组（1 + N）**：`role-foundry` 及其原子铸造出的 `ext-<slug>`（正则 `/^ext-[a-z0-9][a-z0-9-]{1,19}$/`）
- **底盘向后兼容别名（3）**：内核保留 `planner` / `producer` / `verifier` 映射以保证脚手架衍生插件与回归单测 100% 兼容。

### 2.2 全角色 `Stop` 门禁状态码与物理防幻觉核验表

[stop-gate.mjs](./plugin/hooks/stop-gate.mjs) 跨 `swarm_wait` 多轮追踪 Worker 加载的技能路径，同时检查 `PLANNER_RESPONSE`、`post_message` 参数、磁盘物理产物及人类报告纯净门禁：

| 技能后缀 / 标识 | Roster 角色名 | 必填状态码正则（不区分大小写） | 磁盘非空防幻觉与报告门禁校验 |
| :--- | :--- | :--- | :--- |
| `lead` | `res-lead` | `/(?:LEAD_STATUS\|PLAN_STATUS):\s*(READY\|CONCLUDE\|NEEDS_INPUT)/i` | `READY`: `ownership.json` 存在且 `work/plan/` 非空；`CONCLUDE`: `work/plan/` 非空或 `ledger.jsonl` 存在 |
| `librarian` | `res-librarian` | `/LIT_STATUS:\s*(READY\|BLOCKED)/i` | `work/literature/` 存在非空文件 |
| `methodologist` | `res-methodologist` | `/METHOD_STATUS:\s*(READY\|BLOCKED)/i` | `work/plan/` 存在非空文件 |
| `specialist` | `res-specialist` | `/(?:EXPERIMENT_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `work/experiments/` 或 `work/deliverables/`（兼容 `Lite`）非空 |
| `synthesizer` | `res-synthesizer` | `/(?:SYNTHESIS_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `work/deliverables/` 或 `work/drafts/` 非空（且启用 `project.json` 时核验人类报告纯净度） |
| `reviewer` | `res-reviewer` | `/(?:RES_REVIEW_)?VERDICT:\s*(PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)/i` | `work/reviews/` 存在非空评审报告 |
| `evolver` | `res-evolver` | `/(?:RES_)?EVOLVE_DECISION:\s*(KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)/i` | `ledger.jsonl` 非空或 `work/plan/evolution/` 非空（且启用 `project.json` 时核验 `TOPIC.md`/`round-XX.md` 纯净度） |
| `scheduler` | `res-scheduler` | `/SCHEDULE_STATUS:\s*(APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|BLOCKED)/i` | `.eureka-research-swarm/budget.json` 存在 |
| `arch` | `fw-architect` | `/ARCH_STATUS:\s*(READY\|BLOCKED)/i` | `work/plan/framework/` 或 `work/framework/` 非空 |
| `dev` | `fw-developer` | `/DEV_STATUS:\s*(READY_FOR_INTEGRATION\|REVISED\|BLOCKED)/i` | `work/framework/` 存在非空文件 |
| `integrator` | `fw-integrator` | `/INTEGRATION_STATUS:\s*(PIPELINE_READY\|REVISED\|BLOCKED)/i` | `work/framework/` 存在非空文件 |
| `reproducer` | `fw-reproducer` | `/REPRO_VERDICT:\s*(REPRODUCIBLE\|NON_REPRODUCIBLE)/i` | `work/repro-reports/` 存在非空复现报告 |
| `foundry` | `role-foundry` | `/FOUNDRY_STATUS:\s*(FORGED\|REUSED_EXISTING\|BLOCKED)/i` | `FORGED`: `ownership.json` 存在且 `custom-skills/` 非空 |
| `ext-*`（动态） | `ext-<slug>` | `/EXT_DELIVERABLE_STATUS:\s*(READY_FOR_REVIEW\|READY\|REVISED\|BLOCKED)/i` | `work/extensions/<extRoleName>/` 非空 |

---

## 3. Hard Kernel Invariants & Dynamic Seal Locks（优先于 `ownership.json` 的十重防作弊锁）

在 [lib-swarm-scope.mjs](./plugin/hooks/lib-swarm-scope.mjs) 与 [stop-gate.mjs](./plugin/hooks/stop-gate.mjs) 中，以下 **6 条静态角色硬不变量 + 4 条动态阶段封存锁** 在 `ownership.json` 之前强制求值（若 `.eureka-research-swarm/project.json` 存在且损坏则直接 **Fail-Closed** 拦截）：

### 3.1 六条零信任双向角色隔离不变量
1. **`verifier-no-deliverable-edits`**：`res-reviewer` / `auditor` / `*-verifier` 仅允许写 `work/reviews/**`。
2. **`reverse-review-isolation-guard`**：任何非评审角色尝试写 `work/reviews/**` 或冒用评审技能签发 `VERDICT: PASS` 均被硬拒绝。
3. **`reproducer-cleanroom-isolation` & `reverse-repro-isolation-guard`**：双向锁死仅 `fw-reproducer` 可写 `work/repro-reports/**`。
4. **`planner-lead-no-raw-or-deliverable-edits`**：`res-lead` / `res-methodologist` / `res-scheduler` 硬拦截直接写 `work/experiments/**`、`work/deliverables/**`、`work/drafts/**`、`work/reviews/**`、`work/repro-reports/**`（同时允许 `res-lead` 合法维护 `work/PORTFOLIO.md`、`work/topics/*/TOPIC.md` 与 `work/plan/**`）。
5. **`raw-experiment-immutability-guard`**：仅 `res-specialist`（含 `-1..k`）可向 `work/experiments/**/raw/**`（含 `baselines/*/raw/**` 与 `<T>/rXX/raw/**`）写入，且已有非空文件严禁 `edit_file` 或非 `Append: true` 覆写。
6. **`ext-role-mandatory-sandbox`**：任何 `ext-*` 角色硬拦截触碰控制面、评审、复现、`raw/` 与 `deliverables/`；未在 `ownership.json` 注册则 Fail-Closed 拒绝。

### 3.2 v1.1 新增四把动态项目与轮次封存锁（`project.json`）
7. **`mounted-source-readonly-guard`（`mountedReadOnlyPaths[]`）**：在 `mount` 模式下对全体角色无条件拒绝修改、移动或覆写用户原有的本地数据与原仓库源码。
8. **`baseline-and-referee-lock-guard`（`baselineLocked === true`）**：`R0` 执行 `memory lock-baselines` 后，冻结 `work/framework/{evaluator,loader}/**`、`work/data/{raw,splits}/**` 及已锁定 `work/baselines/<locked-slug>/**` 为只读（仅 `OVERLAP_ADDED_BASELINE` 时放行新建未锁定基线子目录），根除后续轮次偷改裁判凑涨点。
9. **`round-seal-immutability-guard`（`sealedPaths[]`）**：每轮 `memory record-round` 完成后自动将 `work/topics/<T>/methods/rXX` 追加至 `sealedPaths[]` 永久只读封存（`conclude-topic` 切课题时同步整包封存 `work/topics/T1`），保证跨轮回退时祖先代码 100% 原封不动。
10. **防符号链接/UNC 越界与原型链污染防护**：全路径解析统一经过 `resolveDeepestRealPath`，CLI 参数与 JSON 键表统一采用 `Object.create(null)` + `Object.hasOwn`。

---

## 4. Native Zero-Dependency CLI Protocols（两大核心控制面 CLI）

### 4.1 `plugin/hooks/forge-agent-cli.mjs`（第 14 角色 `role-foundry` 铸造协议）
- `check-reuse`：词法识别特种科研工具链需求（配图美化、Lean4/Coq/SMT、Fuzzing、IRB脱敏等）返回 `FORGE_ELIGIBLE`，常规任务返回 `REUSE_EXISTING`（exit `3`）。
- `forge / validate / list`：强校验 `ext-<slug>` 命名与 `eureka-research-swarm-` MCP 前缀，原子生成 65~85 行 `custom-skills/ext-<slug>/SKILL.md`（内置 `Screenshot:` 时间线协议），安全合并 `ownership.json`（损坏时 Fail-Closed）并输出强制接入 `@res-reviewer` 的自包含 `brief`。

### 4.2 `plugin/hooks/research-ledger-cli.mjs`（v1.1 建项、双轨记忆、查重、纯度与槽位队列协议）
1. **开局建项与 10ms 洁癖巡检（`project-init` / `layout-check`）**：
   - `project-init` 自动探测 `greenfield | mount | fast-track`，生成四象限骨架、`ownership.json`、`PROJECT_STRUCTURE.md` 与初始记忆库（默认 `roundsPerTopic: 10`）；
   - `layout-check [--strict]` 校验 `work/baselines/<slug>/UPSTREAM_LOCK.json`（非空开源 `repoUrl` + `commit`）、拦截 `*_v2/_final/_backup/tmp_*` 垃圾文件、拦截 `>5MB`/`.pt/.bin` 权重混入 `work/topics/`、并静态扫描方法与诊断脚本偷读 `splits/test`。
2. **AI `<5ms` 结构化记忆子命令族（`memory`）**：
   - `memory add-topic`、`memory lock-baselines`、`memory record-round`（维护 `champion` 最优锚点、`siteTracker` 同位点满 3 轮未破 SOTA 自动标 `EXHAUSTED`、提前破 SOTA 自动切 `paper-evidence` 追踪 `evidenceChecklist`，并触发 `Round-Seal`）、`memory conclude-topic`（未满 10 轮且无物理死局时硬拦截，满 10 轮判 `SUCCEEDED` 或 `PIVOTED_AFTER_10` 零成本切 `T2`）；
   - `memory query <brief|best|blacklist|matrix|checklist> [--topic <T>] [--all-topics]`：`<5ms` 返回浓缩 JSON/文本快照。
3. **防橡皮图章查重与人类报告纯净门禁（`novelty-check` / `doc check`）**：
   - `novelty-check` 实检磁盘 `work/literature/novelty-<T>.md` 包含底层四要素、多通道检索记录（含施引图谱）与真实文献标识；
   - `doc check` 强校验 `PORTFOLIO.md`（`<=80` 行）、`TOPIC.md`（`<=100` 行）与 `round-*.md`（`<=100` 行）不超行、单代码块 `<=8` 行，且**零内部机器黑话泄露**。
4. **Stage 1/2 预算、并发槽位队列、因果账本与缓存（100% 向后兼容）**：完整保留 `init`、`budget`、`smoke-gate`、`schedule-approve`（`APPROVED` / `QUEUED`）、`slot-release`、`queue-status`、`ledger <append|summary>`（修复负向 `delta` 与 `PRUNE` 统计）及 `cache <fingerprint|lookup|record-success|record-failure>`。

---

## 5. Official Antigravity Plugin Spec & Coexistence Checklist（官方规范清单）

`npm run validate`（[scripts/validate-plugin.mjs](./scripts/validate-plugin.mjs)）自动校验：
1. `plugin.json` 仅含官方白名单字段，`suggestedPrompts <= 3` 条，版本号 `"1.1.0"`。
2. `rules/AGENTS.md` 纯 Markdown 零 YAML frontmatter 且 `< 1 KB`（保护全局共享 `20,000 tokens` 预算）。
3. `hooks.json` 位于插件根目录，`PreToolUse` 分组、`Stop` 扁平数组，无关会话 ~1ms 短路放行。
4. 所有 13 个岗位 `SKILL.md` 严格落在 `62..92` 行黄金区间（总控 `SKILL.md` `90..115` 行），MCP 键名全带 `eureka-research-swarm-` 前缀，插件目录内零个人主目录硬编码路径、零未注入 `PLUGIN_ROOT` 环境变量陷阱。
