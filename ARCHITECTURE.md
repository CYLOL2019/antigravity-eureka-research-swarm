# Eureka Research Swarm `v1.4.0` Architecture & Antigravity `/swarm` Specification

本文档定义 **`antigravity-eureka-research-swarm` v1.4.0** 在 Google Antigravity 2.0 原生 `/swarm` 运行时之上的四层系统架构、Phase 0 开题确认硬门禁、活路线实证吹哨与主控独立四问自省引擎、四象限净室工作区拓扑、`13+1` 角色零信任矩阵及零依赖控制面 CLI 契约（历史规范归档见 [`docs/specs/`](./docs/specs/)）。

---

## 1. Four-Layer System Architecture（四层零信任科研架构）

```text
+-----------------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)              |
|   - Lexical Reuse-Before-Forge gate; mints 65~85 line custom-skills/ext-<slug>/         |
|   - Atomically merges 4-quadrant ownership.json + Screenshot & @res-reviewer loop       |
+-----------------------------------------------------------------------------------------+
| Layer 3: Objective Self-Reflective Brain & 14-Role SOP Plane (plugin/skills/ + rules/)  |
|   - Phase 0 Light-Cavalry Kickoff Brief (PORTFOLIO.md <=80L, livingHypothesisOnly:true) |
|   - Worker Evidence Whistleblowing x Coordinator 4-Question Audit + research-design/    |
|   - P1 1-Wave Dedup -> P2 Multi-GPU Sharded Run -> P3 Unfair-Gain Check & Clean Prune   |
+-----------------------------------------------------------------------------------------+
| Layer 2: Evolutionary Ledger, Kickoff, Audit & Steward CLI Plane (Zero npm deps)        |
|   - research-ledger-cli.mjs (+ lib-evolution-core.mjs): project-init (--require-kickoff)|
|     kickoff status/approve, evolution propose/freeze-matrix/challenge/audit-challenge,  |
|     dual-pool memory, R04+ BigInt replay, early VERIFIED_DEAD_END stop & doc check      |
|   - resource-steward-cli.mjs: probe, recommend-branches (k=auto 1..3), allocate,        |
|     run-managed (KICKOFF_APPROVAL_REQUIRED guard), auto-GC, prune-round & cleanup-sweep |
+-----------------------------------------------------------------------------------------+
| Layer 1: Zero-Trust Kernel Hook Engine (lib-swarm-scope / pre-tool-write / stop-gate)   |
|   - ~1ms coexistence fast-path skip for unrelated chats and external Swarms             |
|   - Pre-kickoff code/compute hard lock, bidirectional review/repro locks & Round-Seal   |
|   - Stop Gate enforcing KICKOFF_READY / role verdicts, unpruned blocks & jargon bans    |
+-----------------------------------------------------------------------------------------+
| Layer 0: Google Antigravity 2.0 Native /swarm Runtime                                   |
|   - swarm(add/status/model/kill/title), post_message, read_board, swarm_wait,           |
|     tasks[] sharding, workspace: "inherit" | "share" | "branch", swarm_pane             |
+-----------------------------------------------------------------------------------------+
```

---

## 2. Core Fusion Architecture: Kickoff Gate × 4-Question Self-Reflection × Multi-Branch Evolution

### 2.1 Phase 0 开题把关与「活路线反绑架」控制面（`kickoff`）
1. **默认轻骑兵先行、硬锁重算力**：`project-init --require-kickoff` 初始化 `kickoffRequired: true, kickoffApproved: false, livingHypothesisOnly: true, tacticsLocked: false`。确认前内核放行 `@res-librarian / @res-lead / @res-methodologist` 写入 `work/PORTFOLIO.md`、`work/literature/**`、`work/plan/**`、`work/topics/*/TOPIC.md`，但对代码/实验/框架/基线写入及 `allocate / run-managed / propose / record-round` 全部硬拒返回 `KICKOFF_APPROVAL_REQUIRED`。
2. **清爽简报验真与一键放行**：`kickoff approve` 强验 `work/PORTFOLIO.md` 存在非软链且通过 `checkHumanDocs`（`<=80` 行、`<=8` 行代码块、零机器黑话，否则返 `INVALID_KICKOFF_BRIEF`），解锁后保持 `tacticsLocked: false`，确保开题只锁目标与裁判、绝不锁死具体改法。

### 2.2 一线实证吹哨 × 主控独立四问自省引擎（`evolution challenge` & `audit-challenge`）
1. **防甩锅实证门槛（`evolution challenge`）**：`@res-specialist / @fw-integrator / @res-evolver / @res-reviewer` 报告 `BOTTLENECK_MISMATCH | CEILING_LOCKED | EVAL_FLAW | SERENDIPITY` 时，内核强验 `--evidence-refs` 为 `work/` 内真实非空常规文件（否则返 `MISSING_CHALLENGE_EVIDENCE`）且 `--sanity-checked true`（否则返 `SANITY_CHECK_REQUIRED`），记入 `memory/topics/<T>/challenges.jsonl`（`CH-001..`）。
2. **主控独立四问核查与防虚报涨分（`evolution audit-challenge` & `UNFAIR_GAIN_REJECTED`）**：
   - **审报忧（Q1 实现干净度）**：代码粗糙或单次偷懒试错判 `REJECT_SLOPPY_TRY` 打回重做；
   - **审报喜（Q2 公平性对等）**：`memory record-round --beat-sota true` 若检出 `fairnessAuditFailed` 或 `uncontrolledComputeInflation`，硬拒加冕 `champion` 并返 `UNFAIR_GAIN_REJECTED`；
   - **审沉没成本与分级裁决（Q3 + Q4）**：`APPROVE_TACTICAL_PIVOT`（要求 `q1 && q3`，递增 `livingHypothesisRevision` 内部改道）｜ `EARLY_STOP_SWITCH_TOPIC`（要求 `q1 && q2 && q3` 且 `--reviewer-ref` 指向 `work/reviews/` 独立审查实锤报告，写入 `earlyStopAuthorized` 解锁 `<10` 轮 `conclude-topic --early-reason VERIFIED_DEAD_END` -> `PIVOTED_EARLY_VERIFIED`，未经授权直调报 `UNAUDITED_EARLY_STOP`）｜ `ESCALATE_STRATEGIC_REFRAME`（要求 `q1`，可选 `--reopen-kickoff true` 重锁算力请用户重拍板）。

### 2.3 渐进式认识论大脑、多分支演化与每轮净室双清
- **认识论知识库（`references/research-design/`，8 份纯 ASCII 文件）**：`Q1..T2` 规则、`L1~L4` 创新切口、五类主贡献验收桥与 16 张全 CS 顶会案例短卡；5 张思考卡内嵌后台 `work/plan/**`。
- **自适应 `k = auto (1..3)` 与 `R04+` Dream-RSI 回放**：`P1` 仅 `1` 波集中去重（`evidence / correction` `0` 波），维护 `champion` 与 `complementaryArchive[] <= 6`（硬拦逐样本事后拼盘 `POST_HOC_ENVELOPE_FORBIDDEN`）；`R04+` 由 `memory replay` 基于有界 `BigInt` 有理数成本零未来偷看评估特征桶性价比；每轮封板前 `prune-round` **物理删净淘汰分支 `methods/rXX/b*/` 并清空 `experiments/<T>/rXX/artifacts/**` 全部权重与大文件**！

---

## 3. Role Contracts & Kernel Hard Invariants（角色门禁与内核硬锁）

### 3.1 `13 + 1` 角色 `Stop` 门禁与防幻觉磁盘校验矩阵

| 技能标识 | Roster 角色名 | 必填状态码正则 | 磁盘防幻觉、净室与纯净度校验 |
| :--- | :--- | :--- | :--- |
| `lead` / `librarian` | `res-lead` / `res-librarian` | `(?:LEAD\|PLAN)_STATUS: (KICKOFF_READY\|READY\|CONCLUDE\|NEEDS_INPUT)` ｜ `LIT_STATUS: (READY\|BLOCKED)` | `KICKOFF_READY` 验 `PORTFOLIO.md` + `doc check`；`READY` 验 `ownership.json` + `plan/` ｜ `literature/` 非空 |
| `methodologist` | `res-methodologist` | `METHOD_STATUS: (READY\|BLOCKED)` | `work/plan/` 协议或 `rXX-matrix.json` 非空 |
| `specialist` | `res-specialist` (`-1..k`) | `(?:EXPERIMENT\|DELIVERABLE)_STATUS: (READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)` | `work/experiments/`（或 `Lite` 下 `deliverables/`）非空、紧凑文本合规、`doc check` |
| `synthesizer` | `res-synthesizer` | `(?:SYNTHESIS\|DELIVERABLE)_STATUS: (READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)` | `paper-kit/` 四大件齐备非空、零黑话、禁独立 Intro/Related Work、含三要素 |
| `reviewer` | `res-reviewer` | `(?:RES_REVIEW_)?VERDICT: (PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)` | 双向锁死仅写 `work/reviews/` 且评审报告非空 |
| `evolver` | `res-evolver` | `(?:RES_)?EVOLVE_DECISION: (KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)` | `ledger.jsonl` 或 `plan/evolution/` 非空；已封存轮零残留 `b*/` 与重型 `artifacts/`；过 `doc check` |
| `scheduler` | `res-scheduler` | `SCHEDULE_STATUS: (APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|CLEANUP_DONE\|BLOCKED)` | `CLEANUP_DONE` 强验 `cleanup-report.md` 与 `resource-state.json` 非空；其余验 `budget.json` |
| `arch` / `dev` / `integrator` | `fw-{architect,developer,integrator}` | `ARCH_STATUS: READY` / `DEV_STATUS: READY_FOR_INTEGRATION` / `INTEGRATION_STATUS: PIPELINE_READY` | `work/plan/framework/` 或 `work/framework/` 对应源码/流水线非空 |
| `reproducer` / `foundry` | `fw-reproducer` / `role-foundry` | `REPRO_VERDICT: (REPRODUCIBLE\|NON_REPRODUCIBLE)` ｜ `FOUNDRY_STATUS: (FORGED\|REUSED_EXISTING\|BLOCKED)` | 双向锁死 `work/repro-reports/` 非空 ｜ `ownership.json` + `custom-skills/` 非空 |

### 3.2 内核级零信任不变量（`lib-swarm-scope.mjs` & `stop-gate.mjs`）
1. **开题前硬锁与双向防自审**：未 `kickoff approve` 时硬拦代码/实验/框架/基线写入；非评审禁写 `reviews/`、非复现禁写 `repro-reports/`；物理清盘仅限经 `resource-steward-cli.mjs` 白名单执行。
2. **分片写隔离与四把动态封存锁**：未封存轮允许 `@res-specialist` 写 `methods/rXX/b1..bk/` 与 `experiments/<T>/rXX/{raw,artifacts}/b1..bk/`；`raw/**` 只增禁覆写；`mountedReadOnlyPaths[]` 原位保护；`baselineLocked` 锁死整棵 `work/data/**`、裁判与开源基线；`Round-Seal` 与已结题状态（含 `PIVOTED_EARLY_VERIFIED`）锁死对应目录只读。
3. **考卷守恒、反机器黑话与净室门禁**：`layout-check` 强验 `n_test === canonicalTestCount`、零软链/Junction、零未清分支与大文件；`doc check` 拦截新旧机器黑话（含 `kickoffApproved`、`challengeId`、`auditVerdict`、`sanityChecked`、`earlyStopAuthorized`）。

---

## 4. Native Zero-Dependency CLI & Tooling Contracts（控制面协议总览）

1. **`plugin/hooks/resource-steward-cli.mjs`**：
   - `probe`、`recommend-branches`（`k=auto 1..3`）、`allocate` & `run-managed`（含 `KICKOFF_APPROVAL_REQUIRED` 拦截、`--shards auto` 与低磁盘三级 `gc`）、`release`、`prune-round`、`cleanup-sweep --scope <topic|final>`。
2. **`plugin/hooks/research-ledger-cli.mjs`（挂载高内聚内核 `lib-evolution-core.mjs`）**：
   - `project-init`（`--require-kickoff / --kickoff-gate / --auto-approve-kickoff`）、`kickoff <status|approve>`、`layout-check [--strict]`、`doc init / check`；
   - `evolution propose`、`evolution freeze-matrix`、`evolution challenge`、`evolution audit-challenge`；
   - `memory init / add-topic / lock-baselines / check-novelty / record-round`（含 `UNFAIR_GAIN_REJECTED` 防虚报校验与自动 `prune-round`）、`memory query`（`brief` 含 `openChallenges[]`）、`memory replay`、`memory export-lineage`、`memory conclude-topic`（支持 `--early-reason VERIFIED_DEAD_END`）。
3. **按需绘图、角色铸造与规格校验**：
   - `plugin/skills/eureka-research-swarm/scripts/plot_evolution.py`（`<=120` 行只读脚本，按 `groupId` 自动断线输出 `.svg/.pdf/.png`）；
   - `plugin/hooks/forge-agent-cli.mjs`（`check-reuse / forge / validate / list`）与 `scripts/validate-plugin.mjs`（13 个岗位 `SKILL.md` 严控 `64..84` 行，总控 `SKILL.md` `92..112` 行，`AGENTS.md < 1024` bytes）。
