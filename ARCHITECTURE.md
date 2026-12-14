# Eureka Research Swarm `v2.1.0` Universal Cross-Host & Dual-Mode Decision-Gate Architecture

本文档定义 **`antigravity-eureka-research-swarm` v2.1.0** 横跨 **9 大 CLI 与 AI 编辑器**（Google Antigravity、Claude Code CLI、OpenAI Codex CLI、Google Gemini CLI、Cursor、VS Code Copilot、Windsurf、OpenCode、Roo Code / Cline）的五层系统架构、**双模交互档位（`interactive` / `autonomous`）与 7 类计划外变更硬件决策门（`lib-decision-gate.mjs`）**、针对 Codex CLI 与 Claude Code CLI 的防自批与零卡顿 Reactor 冻结/续跑机制、三环纵深零信任防线，以及纯 Node.js（`>=20`）零依赖控制面契约（历史规范见 [`docs/specs/`](./docs/specs/)）。

---

## 1. Five-Layer Universal System Architecture（五层跨宿主零信任科研架构）

```text
+---------------------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)                  |
|   - Lexical Reuse-Before-Forge gate + interactive UNPLANNED_ROLE_FORGE decision gate        |
|   - Atomically mints 65~85L custom-skills/ext-<slug>/ + 4-quadrant ownership.json           |
+---------------------------------------------------------------------------------------------+
| Layer 3: Dual-Mode Self-Reflective Brain & Single-Source 14-Role SOP (plugin/skills/)       |
|   - Cross-Host Primitives & Native Decision UX (ask_question / AskUserQuestion / Codex CLI) |
|   - Phase 0 Light-Cavalry Brief (PORTFOLIO.md <=80L) + Whistleblowing x 4-Question Audit    |
|   - Dual-Mode Governance: interactive (<=35L DECISION_BRIEF.md pause) vs autonomous         |
+---------------------------------------------------------------------------------------------+
| Layer 2: Decision Gate, Evolutionary Ledger, Kickoff & Steward CLI Plane (Zero npm deps)    |
|   - lib-decision-gate.mjs: 7 unplanned-change triggers, one-time approvedDecisionTokens,    |
|     append-only memory/decisions.jsonl, <=35L plain-language work/plan/DECISION_BRIEF.md    |
|   - research-ledger-cli.mjs (+ lib-evolution-core.mjs): project-init, kickoff, decision,    |
|     propose/freeze-matrix/challenge/audit-challenge, dual-pool memory, R04+ BigInt replay   |
|   - resource-steward-cli.mjs: probe, recommend-branches (k=auto 1..3), allocate, auto-GC,   |
|     run-managed, prune-round & cleanup-sweep (canonical root via worktree-link.json)        |
+---------------------------------------------------------------------------------------------+
| Layer 1: Three-Ring Zero-Trust & Turn-Yield Anti-Self-Approval Engine                       |
|   - Ring 1: lib-hook-adapter.mjs -> pre-tool-write.mjs & stop-gate.mjs (8 host dialects,    |
|     USER_DECISION_REQUIRED write lock, Stop turn-yield awaitingTurnYield=false stamp)       |
|   - Ring 2: lib-worktree-guard.mjs external TCB snapshot & <10ms rollback (protects         |
|     project.json pendingUserDecision/interactionMode & memory/decisions.jsonl from Bash)    |
|   - Ring 3: Transactional snapshot & Stop-contract gate on post_message & worktree merge    |
+---------------------------------------------------------------------------------------------+
| Layer 0: Dual Runtime Substrate & 9-Host Thin Shells (host-adapters.mjs + install.mjs)      |
|   - Antigravity 2.0: 100% native /swarm + share worktrees (zero portable MCP mounted)       |
|   - CLI & IDE Hosts: swarm-mcp-server.mjs (0ms swarm_wait userDecisionRequired interrupt,   |
|     0-token Reactor freeze while locked, automatic codex exec resume / claude -p --resume)  |
+---------------------------------------------------------------------------------------------+
```

---

## 2. Single Source of Truth, Multi-CLI Decision Reactor & Three-Ring Anti-Self-Approval

### 2.1 单一事实源与本机薄壳部署拓扑（`scripts/host-adapters.mjs` & `install.mjs`）
1. **零仓库膨胀与 `../../hooks/` 同级不变式**：Git 仓库仅保留 `plugin/` 一套源码。`install.mjs` 先将 `plugin/` 原子同步至 `<home>/.eureka-research-swarm/runtime/`，再为各目标宿主生成极薄清单壳；所有宿主壳内均保持 `skills/` 与 `hooks/` **同级并列**（Windows 免管理员 NTFS `junction` / POSIX `dir` symlink，异常自动回退带版本标记原子拷贝），使任意宿主加载 `.../skills/<role>/SKILL.md` 时向上两级 `<plugin-root>/hooks/` `100%` 原样直达！
2. **九大宿主方言与原生交互对齐**：
   - **Antigravity**：纯拷贝至 `~/.gemini/config/plugins/<slug>`（严禁挂载 `eureka-research-swarm-board` MCP）；挂锁时总控通过原生 `ask_question` 呈现 `A / B / C` 选项；
   - **Claude Code CLI**：生成 `~/.eureka-research-swarm/hosts/claude/`（`.mcp.json`、`hooks/hooks.json` [超时 `10s`]、`commands/swarm.md`、`agents/*.md`）并增量注册至 `~/.claude/settings.json`；挂锁时总控优先调原生方向键选择器 `AskUserQuestion` 并结束回合触发 `Stop`；
   - **OpenAI Codex CLI**：生成 `hosts/codex/` + 同步 `~/.codex/skills/`（13 个专职角色注入 `agents/openai.yaml` `allow_implicit_invocation: false`，仅总控为 `true`），增量合并 `~/.codex/config.toml` 与 `~/.codex/hooks.json`（`apply_patch|Edit|Write` + `Stop` + `SubagentStop`）；挂锁时总控调 `request_user_input` 或打印 `<=35` 行 `A / B / C` 终端卡片并立即结束回合交还提示符；
   - **Gemini CLI & 五大 IDE（Cursor / VS Code / Windsurf / OpenCode / Roo）**：Gemini 扩展独立装入 `~/.gemini/extensions/<slug>/`（超时严格 `15000ms`，零改动 `~/.gemini/settings.json`）；VS Code 顶层 `"servers"`、OpenCode 顶层 `"mcp"` + `eureka-guard.js`、Cursor `failClosed: true`、Windsurf `pre_write_code`、Roo `.roomodes` 均支持无痕卸载。

### 2.2 可移植看板 MCP 零延迟决策中断、Reactor 冻结续跑与三环防自批状态机
1. **便携看板 `0ms` 决策中断与 Reactor 零空耗冻结（`swarm-mcp-server.mjs`）**：
   - 一旦任何后台 `codex` / `claude` / `gemini` Worker 触发计划外偏离置上 `pendingUserDecision`（或被 `decision approve` 解锁），底层立即触碰 `board/wakeup.seq`：主控阻塞中的 `swarm_wait` **`0ms` 瞬时返回** `{ woke: true, userDecisionRequired: true, interactionMode, pendingUserDecision, decisionBrief }`，彻底消除 CLI 终端 `55s` 轮询卡顿；
   - 挂锁期间，`drainReactorPendingTurns` 与 `executeSingleWorkerTurnIfPending` 自动冻结所有执行类 CLI 子进程（`res-specialist*`、`fw-developer*`、`fw-integrator`、`res-scheduler`、`res-evolver`、`res-synthesizer`、`ext-*`）并拒绝 `add` 新执行 Worker，确保后台 **`0` 进程空转、`0` Token 浪费**；
   - 当用户拍板、主控运行 `decision approve` 解锁的瞬间，自动唤醒后台 Reactor 守护进程，通过已持久化的会话 ID（`codex exec resume -- <thread_id>` / `claude -p --resume <session_id>`）携带完整上下文无缝接着干！
2. **三环同源零信任 + 防同回合自批闸门（Turn-Yield Anti-Self-Approval）**：
   - **子代理越权硬拒**：凡处于无头 CLI Worker（`EUREKA_SWARM_WORKER_MODE=cli`）或任何非总控角色（`EUREKA_SWARM_ROLE` 为 `res-*`/`fw-*`/`role-foundry`/`ext-*`），调用 `decision approve`、`decision policy`、`kickoff approve` 均被硬拒（`FORBIDDEN_WORKER_GOVERNANCE_APPROVAL`）；
   - **主控同回合防自批锁**：活跃看板会话创建 `pendingUserDecision` 时默认置 `awaitingTurnYield: true`；若 Codex（GPT）或 Claude 主控未向用户展示卡片并结束回合，而是同回合直接调 `Bash` 跑 `decision approve`，立即硬拒 **`SELF_APPROVAL_SAME_TURN_BLOCKED`**；唯当主控真正结束回合交还输入框、宿主触发 `stop-gate.mjs`（`Stop` 而非 `SubagentStop`）原子翻转 `awaitingTurnYield = false`（记录 `presentedAt`）后，下一回合凭用户真实回复才允许 `decision approve` 解锁！
   - **三环写锁与 TCB 字节级回滚**：挂锁期间八端 `pre-tool-write.mjs` 硬拦代码/实验/基线/框架/交付区写入（`USER_DECISION_REQUIRED`）并永久禁直写 `memory/decisions.jsonl`；若子进程用 `Bash` 脚本偷抹 `project.json` 中的 `pendingUserDecision` 或篡改 `decisions.jsonl`，回合结束瞬间由域外 `lib-worktree-guard.mjs` `<10ms` 字节级还原。

---

## 3. Epistemic Research Engine, Dual-Mode Decision Gate & Role Contracts

### 3.1 双模计划外变更硬件决策门 × 独立四问自省 × 轮末净室双清
1. **统一双治理入口（`assertUserGovernanceClear`）**：所有推进型命令优先校验 Phase 0 `KICKOFF_APPROVAL_REQUIRED`，其次校验 Phase 1~3 `USER_DECISION_REQUIRED`（exit `2`）。Swarm 默认以 `--require-kickoff --interaction-mode interactive` 启动，支持 `decision policy --mode <interactive|autonomous>` 实时双向切换。
2. **7 大计划外偏离触发器与一次性令牌（`approvedDecisionTokens`）**：
   - `interactive` 默认档下，① `APPROVE_TACTICAL_PIVOT`（`TACTICAL_PIVOT`）、② `EARLY_STOP_SWITCH_TOPIC` 与 `conclude-topic -> PIVOTED_*`（`TOPIC_SWITCH`，早停获批即签发 `conclude-topic` 令牌免二次打扰，选 `C` 则停在 `nextActiveTopic: null` 转负结果 `paper-kit/`）、③ `ESCALATE_STRATEGIC_REFRAME`（`STRATEGIC_REFRAME`）、④ `check-novelty` 非 `CLEAR`（`NOVELTY_COLLISION`）、⑤ `freeze-matrix --mode correction`（`PROTOCOL_CHANGE`）与 `lock-baselines --substituted true`（`BASELINE_SUBSTITUTION`）、⑥ `forge-agent-cli.mjs forge`（`UNPLANNED_ROLE_FORGE`）、⑦ `budget consume >80%`（`BUDGET_ESCALATION`）与 `debugDepth === 3`（`STRIKE_ESCALATION`）自动挂锁并生成 `<=35` 行 4 段大白话 `work/plan/DECISION_BRIEF.md`；
   - `autonomous` 低交互档下，过完独立四问核查（Q1 拦粗糙试错 `REJECT_SLOPPY_TRY`、Q2 拦失衡假涨分 `UNFAIR_GAIN_REJECTED`、Q3 反沉没成本、Q4 分级裁决）后常规改道/切题/查重/纠偏自动记入 `decisions.jsonl`（`AUTO_APPROVED`）推进，**但 `STRATEGIC_REFRAME`（大前提/数据集硬伤）在双档下均强制挂锁停等用户**！
3. **自适应 `k=auto(1..3)` 与轮末双清（`prune-round`）**：硬拦事后包络拼盘（`POST_HOC_ENVELOPE_FORBIDDEN`）；`R04+` 运行有界 `BigInt` 零未来偷看 `memory replay`；每轮封板前物理删净淘汰分支 `methods/rXX/b*/` 并清空 `experiments/<T>/rXX/artifacts/**`。

### 3.2 `13 + 1` 角色 `Stop` 门禁与防幻觉校验矩阵

| 技能标识 | Roster 角色名 | 必填状态码正则 | 磁盘防幻觉、净室与纯净度校验 |
| :--- | :--- | :--- | :--- |
| `lead` / `librarian` | `res-lead` / `res-librarian` | `(?:LEAD\|PLAN)_STATUS: (KICKOFF_READY\|AWAITING_USER_DECISION\|READY\|CONCLUDE\|NEEDS_INPUT)` ｜ `LIT_STATUS: (READY\|BLOCKED)` | `KICKOFF_READY` 验 `PORTFOLIO.md`；`AWAITING_USER_DECISION` 强验 `DECISION_BRIEF.md <=35L` + `doc check`；`READY` 验 `ownership.json` + `plan/` ｜ `literature/` 非空 |
| `methodologist` | `res-methodologist` | `METHOD_STATUS: (READY\|BLOCKED)` | `work/plan/` 协议或 `rXX-matrix.json` 非空 |
| `specialist` | `res-specialist` (`-1..k`) | `(?:EXPERIMENT\|DELIVERABLE)_STATUS: (READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)` | `work/experiments/`（或 `Lite` 下 `deliverables/`）非空、紧凑文本合规、`doc check` |
| `synthesizer` | `res-synthesizer` | `(?:SYNTHESIS\|DELIVERABLE)_STATUS: (READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)` | `paper-kit/` 四大件齐备非空、零黑话、禁独立 Intro/Related Work、含三要素 |
| `reviewer` | `res-reviewer` | `(?:RES_REVIEW_)?VERDICT: (PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)` | 三环双向锁死仅写 `work/reviews/` 且评审报告非空 |
| `evolver` | `res-evolver` | `(?:RES_)?EVOLVE_DECISION: (KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)` | `ledger.jsonl` 或 `plan/evolution/` 非空；已封存轮零残留 `b*/` 与重型 `artifacts/`；过 `doc check` |
| `scheduler` | `res-scheduler` | `SCHEDULE_STATUS: (APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|CLEANUP_DONE\|BLOCKED)` | `CLEANUP_DONE` 强验 `cleanup-report.md` 与 `resource-state.json` 非空；其余验 `budget.json` |
| `arch` / `dev` / `integrator` | `fw-{architect,developer,integrator}` | `ARCH_STATUS: READY` / `DEV_STATUS: READY_FOR_INTEGRATION` / `INTEGRATION_STATUS: PIPELINE_READY` | `work/plan/framework/` 或 `work/framework/` 对应源码/流水线非空 |
| `reproducer` / `foundry` | `fw-reproducer` / `role-foundry` | `REPRO_VERDICT: (REPRODUCIBLE\|NON_REPRODUCIBLE)` ｜ `FOUNDRY_STATUS: (FORGED\|REUSED_EXISTING\|BLOCKED)` | 三环双向锁死 `work/repro-reports/` 非空 ｜ `ownership.json` + `custom-skills/` 非空 |

---

## 4. Zero-Dependency CLI & Installer Tooling Reference（控制面与安装工具总览）

1. **全平台安装与薄壳引擎**：`install.mjs`（`--home / --workspace / --target / --dry-run / --skip-tests / --doctor / --json`）、`uninstall.mjs`（基于 `install-receipt.json` 与 `.eureka.bak` 无损剥离）、`scripts/host-adapters.mjs`、`scripts/validate-plugin.mjs`（13 个岗位 `SKILL.md` 严控 `64..84` 行，总控 `SKILL.md` `96..116` 行，`AGENTS.md < 1024` bytes）。
2. **可移植看板与三环守卫**：`plugin/hooks/swarm-mcp-server.mjs`（`--mcp` 及 `title|status|models|add|model|kill|merge|post|read|wait|watch`）、`lib-decision-gate.mjs`、`lib-hook-adapter.mjs`、`lib-worktree-guard.mjs`、`lib-swarm-scope.mjs`、`pre-tool-write.mjs`、`stop-gate.mjs`。
3. **科研账本、决策门、资源管家与角色铸造**：`research-ledger-cli.mjs`（含 `decision <status|request|approve|policy>` 与 `lib-evolution-core.mjs`）、`resource-steward-cli.mjs`、`forge-agent-cli.mjs`、`plot_evolution.py`（`<=120` 行）。
