# Eureka Research Swarm `v2.0.0` Universal Cross-Host & Zero-Trust Architecture

本文档定义 **`antigravity-eureka-research-swarm` v2.0.0** 横跨 **9 大 CLI 与 AI 编辑器**（Google Antigravity、Claude Code、OpenAI Codex CLI、Google Gemini CLI、Cursor、VS Code Copilot、Windsurf、OpenCode、Roo Code / Cline）的五层系统架构、单一事实源薄壳安装拓扑、三环纵深零信任安全防线、Phase 0 开题把关与主控四问自省引擎、以及纯 Node.js（`>=20`）零依赖控制面契约（历史规范见 [`docs/specs/`](./docs/specs/)）。

---

## 1. Five-Layer Universal System Architecture（五层跨宿主零信任科研架构）

```text
+---------------------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)                  |
|   - Lexical Reuse-Before-Forge gate; mints 65~85 line custom-skills/ext-<slug>/             |
|   - Atomically merges 4-quadrant ownership.json + Screenshot & @res-reviewer loop           |
+---------------------------------------------------------------------------------------------+
| Layer 3: Objective Self-Reflective Brain & Single-Source 14-Role SOP (plugin/skills/)       |
|   - 10-line Cross-Host Primitives Bridge in orchestrator SKILL.md (zero role skill bloat)   |
|   - Phase 0 Light-Cavalry Brief (PORTFOLIO.md <=80L) + Whistleblowing x 4-Question Audit    |
|   - P1 1-Wave Dedup -> P2 Multi-GPU Sharded Run -> P3 Unfair-Gain Check & Clean Prune       |
+---------------------------------------------------------------------------------------------+
| Layer 2: Evolutionary Ledger, Kickoff, Audit & Steward CLI Plane (Zero npm deps)            |
|   - research-ledger-cli.mjs (+ lib-evolution-core.mjs): project-init, kickoff approve,      |
|     propose/freeze-matrix/challenge/audit-challenge, dual-pool memory, R04+ BigInt replay   |
|   - resource-steward-cli.mjs: probe, recommend-branches (k=auto 1..3), allocate, auto-GC,   |
|     run-managed, prune-round & cleanup-sweep (canonical root via worktree-link.json)        |
+---------------------------------------------------------------------------------------------+
| Layer 1: Three-Ring Zero-Trust Defense Engine                                               |
|   - Ring 1: lib-hook-adapter.mjs -> pre-tool-write.mjs & stop-gate.mjs (8 host dialects,    |
|     Codex apply_patch parser, Gemini 15000ms pure JSON, EUREKA_SWARM_ROLE O(1) identity)    |
|   - Ring 2: lib-worktree-guard.mjs external TCB pre/post-turn snapshot & <10ms rollback     |
|   - Ring 3: Transactional snapshot & Stop-contract gate on post_message & worktree merge    |
+---------------------------------------------------------------------------------------------+
| Layer 0: Dual Runtime Substrate & 9-Host Thin Shells (host-adapters.mjs + install.mjs)      |
|   - Antigravity 2.0: 100% native /swarm + share worktrees (zero portable MCP mounted)       |
|   - CLI & IDE Hosts: swarm-mcp-server.mjs (eureka-research-swarm-board stdio MCP + CLI)     |
|     Smart Mode A (0MB idle --resume CLI workers + cross-CLI mix + git worktree) & Mode B    |
+---------------------------------------------------------------------------------------------+
```

---

## 2. Single Source of Truth, Thin Host Shells & Portable `/swarm` Runtime

### 2.1 单一事实源与本机薄壳部署拓扑（`scripts/host-adapters.mjs` & `install.mjs`）
1. **零仓库膨胀与 `../../hooks/` 同级不变式**：Git 仓库仅保留 `plugin/` 一套源码。`install.mjs` 先将 `plugin/` 原子同步至 `<home>/.eureka-research-swarm/runtime/`，再为各目标宿主生成极薄清单壳；所有宿主壳内均保持 `skills/` 与 `hooks/` **同级并列**（Windows 免管理员 NTFS `junction` / POSIX `dir` symlink，异常自动回退带版本标记原子拷贝），使任意宿主加载 `.../skills/<role>/SKILL.md` 时向上两级 `<plugin-root>/hooks/` `100%` 原样直达！
2. **九大宿主方言与物理隔离铁律**：
   - **Antigravity**：纯拷贝至 `~/.gemini/config/plugins/<slug>`（严禁挂载 `eureka-research-swarm-board` MCP，杜绝与内置 `/swarm` 冲突）；
   - **Claude Code**：生成 `~/.eureka-research-swarm/hosts/claude/`（`.claude-plugin/{plugin,marketplace}.json`、`.mcp.json`、`hooks/hooks.json` [超时 `10s`]、`commands/swarm.md`、`agents/*.md`）并增量注册至 `~/.claude/settings.json`；
   - **Codex CLI**：生成 `hosts/codex/` + 同步 `~/.codex/skills/`（13 个专职角色自动注入 `agents/openai.yaml` `allow_implicit_invocation: false`，仅总控为 `true`），无损增量合并 `~/.codex/config.toml` 与 `~/.codex/hooks.json`（含 `apply_patch|Edit|Write` 与 `commandWindows`）；
   - **Gemini CLI**：独立生成 `~/.gemini/extensions/<slug>/`（`BeforeTool` + `AfterAgent` 超时严格写 `15000` 毫秒，**严禁触碰 `~/.gemini/settings.json`** 以免干扰 Antigravity）；
   - **Cursor / VS Code / Windsurf / OpenCode / Roo & `.agents`**：精确适配异构配置——Cursor（`"version": 1, "failClosed": true`，审稿员 `readonly: true`）、**VS Code Copilot `.vscode/mcp.json` 顶层 `"servers"`**、**OpenCode `opencode.json` 顶层 `"mcp"`（`"type": "local"`, 数组 `"command"`, `"environment"`）+ `.opencode/plugins/eureka-guard.js`**、Windsurf `pre_write_code`、Roo `.roomodes` 正则写锁；所有增量修改均生成 `.eureka.bak` 并记入 `install-receipt.json`，由 `uninstall.mjs` 精确无损剥离。

### 2.2 可移植看板 MCP、跨 CLI 混编与三环同源零信任防线
1. **双栖看板与智能双模（`swarm-mcp-server.mjs`）**：自适应解析 `Content-Length` 与 NDJSON JSON-RPC 2.0 帧，100% 同名复刻 `swarm` / `post_message` / `read_board` / `swarm_wait` 及等价 CLI。Mode A 下通过 `EUREKA_HOST_CLI` 或显式 `runner: "claude|codex|gemini"` 支持同款或跨家 CLI 混编，空闲 Worker 退出进程占 `0MB` 内存，被 `@mention` 时由轻量 Reactor 包裹快照拉起 `--resume` 短进程；`workspace: "share"` 创建真实 `git worktree` 并写入无软链 `worktree-link.json`，使子工作树内的 `research-ledger-cli.mjs` 与 `resource-steward-cli.mjs` 自动路由回主工作区共享账本与 GPU 租约；无 CLI 的纯编辑器自动切 Mode B 内置 Subagent。
2. **三环同源零信任防线（共用 `checkSwarmOwnership` & `evaluateStopContract`）**：
   - **Ring 1（实时钩子）**：`lib-hook-adapter.mjs` 按 `--host` 与 stdin 指纹归一化八端协议，优先以 `EUREKA_SWARM_ROLE` / 原生 `agent_type` $O(1)$ 锁定身份，并硬禁任何写工具直改 `.eureka-research-swarm/board/**` 与 `worktree-link.json`；
   - **Ring 2（域外 TCB 快照回滚）**：`lib-worktree-guard.mjs` 将回合前哈希与高危备份存于工作区外 `<stateRoot()>/guards/`（沙箱内进程不可写），对 `raw/**` 校验前缀 SHA-256 只追加不覆写，回合结束 `<10ms` 内字节级回滚任何 `Bash / python -c` 旁路越界改动；
   - **Ring 3（看板与合入事务门禁）**：在 `post_message` 与 `swarm{action: "merge"}` 强制校验快照与交付状态码，封死无钩子宿主盲区。

---

## 3. Epistemic Research Engine & Role Contracts（科研引擎与角色门禁）

### 3.1 开题把关 × 一线吹哨 × 四问自省 × 多分支净室演化
1. **Phase 0 开题硬门禁（`kickoff`）**：`project-init --require-kickoff` 在 `kickoff approve`（强验 `work/PORTFOLIO.md <=80` 行、零软链、零机器黑话）前硬锁代码/实验写入与重算力分配（`KICKOFF_APPROVAL_REQUIRED`），同时保持 `livingHypothesisOnly: true, tacticsLocked: false`。
2. **一线吹哨与主控四问自省（`challenge` & `audit-challenge`）**：一线凭真实 `work/` 证据与 `--sanity-checked true` 上报异常；主控核查 Q1 实现干净度（驳回粗糙试错 `REJECT_SLOPPY_TRY`）、Q2 公平性对等（硬拒失衡假涨分 `UNFAIR_GAIN_REJECTED`）、Q3 沉没成本与 Q4 分级裁决（`APPROVE_TACTICAL_PIVOT` ｜ 凭 `--reviewer-ref` 独立报告批 `EARLY_STOP_SWITCH_TOPIC` 解锁 `<10` 轮 `VERIFIED_DEAD_END` 早停 ｜ `ESCALATE_STRATEGIC_REFRAME`）。
3. **自适应 `k=auto(1..3)` 与轮末双清（`prune-round`）**：`P1` 最多 `1` 波去重（`evidence/correction` `0` 波），硬拦逐样本事后包络拼盘（`POST_HOC_ENVELOPE_FORBIDDEN`）；`R04+` 基于有界 `BigInt` 有理数运行零未来偷看 `memory replay`；每轮封板前 `prune-round` 物理删净淘汰分支 `methods/rXX/b*/` 并清空 `experiments/<T>/rXX/artifacts/**` 全部大权重/缓存。

### 3.2 `13 + 1` 角色 `Stop` 门禁与防幻觉校验矩阵

| 技能标识 | Roster 角色名 | 必填状态码正则 | 磁盘防幻觉、净室与纯净度校验 |
| :--- | :--- | :--- | :--- |
| `lead` / `librarian` | `res-lead` / `res-librarian` | `(?:LEAD\|PLAN)_STATUS: (KICKOFF_READY\|READY\|CONCLUDE\|NEEDS_INPUT)` ｜ `LIT_STATUS: (READY\|BLOCKED)` | `KICKOFF_READY` 验 `PORTFOLIO.md` + `doc check`；`READY` 验 `ownership.json` + `plan/` ｜ `literature/` 非空 |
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
2. **可移植看板与三环守卫**：`plugin/hooks/swarm-mcp-server.mjs`（`--mcp` 及 `title|status|models|add|model|kill|merge|post|read|wait|watch`）、`lib-hook-adapter.mjs`、`lib-worktree-guard.mjs`、`lib-swarm-scope.mjs`、`pre-tool-write.mjs`、`stop-gate.mjs`。
3. **科研账本、资源管家与角色铸造**：`research-ledger-cli.mjs`（含 `lib-evolution-core.mjs`）、`resource-steward-cli.mjs`、`forge-agent-cli.mjs`、`plot_evolution.py`（`<=120` 行）。
