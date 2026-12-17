# 轻量化预设、智能双模并发、双模治理门禁、经验蒸馏与净室裁剪（Presets & Pipeline · v2.3）

本文档定义 `eureka-research-swarm` `v2.3.0` 的三档编制预设（`Lite / Standard / Full`）、**v2.3 双环多轮对话（`@user-liaison <-> @res-controller <-> 14 专家`）**、**跨平台智能双模与跨家 CLI 混编调度**、**Phase 0 轻骑兵开题确认门、双模计划外变更硬件决策门与 `@res-curator` 双模科研经验蒸馏**、以及 **`resource-steward-cli.mjs` 物理资源管家协议（`recommend-branches` 自适应 `k=auto(1..3)`、低磁盘三级自愈 `gc`、六档多卡分配、`SCHEDULE_STATUS: QUEUED` / `slot-release` 异构流水线、每轮 `prune-round` 净室双清与结题 `cleanup-sweep`）**。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`Lite / Standard / Full` 三档编制、`@res-curator` 映射与双治理硬锁

| 预设档位 | 触发场景 | Phase 0 轻骑兵（`<5ms` `retro query` + 开题简报） | 解锁后（Phase 1~3）Worker、经验蒸馏（`@res-curator`）与分支 `k` |
| :--- | :--- | :--- | :--- |
| **`Lite`**<br>轻量化阵型 | 单篇论文快速复核、单一引理证明/反例、纯综述或纯数据集（`fast-track`）、轻量小课题 | **`res-lead`**（兼 `librarian + methodologist`）查历史认知库产出 `<=80` 行 `PORTFOLIO.md` | **3 个核心 Worker**（`res-lead` [结题兼任 `res-curator` 经验蒸馏]、`res-specialist` 兼 `synthesizer`、`res-reviewer` 独立终审；`coordinator` 直调 CLI 管资源与记忆）。**固定 `k = 1`**。 |
| **`Standard`**<br>标准科研阵型 *(默认)* | 多分支算法与数据互补演化、开源 SOTA 对比、五类贡献证据闭环或系统压测 | **`res-librarian` + `res-lead` + `res-methodologist`** 摸底头脑风暴 + 复验 `>180d` 老卡 | **6 ~ 9 个 Worker**（补齐 `res-specialist-1..k`、`res-synthesizer`、`res-reviewer`、`res-evolver` + 按需 `res-scheduler` / `fw-reproducer` + 收官/点名拉起 **`res-curator`**）。**自适应 `k = auto (1..3)`**。 |
| **`Full`**<br>全栈底座阵型 | 从零构建跨课题评测底座 `work/framework/`、编译器 Pass、分布式实验床或特种工具链 | **`res-librarian` + `res-lead` + `res-methodologist`** 先行定简报 | **11 ~ 15+ 个 Worker**（科研组全员 + `fw-{architect,developer-1..k,integrator,reproducer}` + 专职 **`res-curator`** + 按需 `role-foundry -> ext-<slug>`）。**自适应 `k = auto (1..3)`**。 |

- **v2.3 双环多轮对话与 `@res-controller` 映射**：CLI/IDE 宿主下三档预设均由前台 `@user-liaison` 经 `swarm({ action: "dispatch" })` 拉起 1 个持久主控 `@res-controller`（`--resume` 常驻，不计入上表 Worker 数），由其按预设拉起专家并以 `[ask]/[discuss]/[clarify]/[revise]` 多轮质询后才接受 `[done]`（连续 5 轮纯空谈触发 `[CONVERGENCE_NUDGE]`：10 分钟判决小实验或 `[escalate]`）；`Lite` 下 `@res-controller` 兼管 CLI 资源与记忆调用。外环里程碑（`KICKOFF_READY` / `USER_DECISION_REQUIRED` / `RETRO_APPROVAL_REQUIRED` / `[done]` / `[escalate]`）经 `swarm_wait({ milestone_only: true })` 唤醒参谋；派单期间 `clusterLeaseActive` 租约 + `Bash` 守卫禁止前台抢活，`swarm({ action: "handover" })` 释放。Antigravity 原生 `/swarm` 下顶层 `coordinator` 直接兼任主控。
- **全平台智能双模、认知自动注入与跨家 CLI 混编**：Antigravity 直走原生 `/swarm`；非 Antigravity 宿主检测到 `claude / codex / gemini` CLI 时自动跑 **Mode A**（按需唤醒后台短进程 `--resume` 休眠 0MB + `git worktree` 真隔离 + 自动注入 `<=42` 行触发式双层认知摘要 `[⏳ 陈旧待复验]` 警示，支持 `runner: "claude|codex|gemini"` 跨家混编）；无 CLI 的纯 GUI 编辑器自动切 **Mode B**（内置 Subagent 共享看板 + 交接合入事务快照门禁）。
- **开题门禁 + 计划外决策门 + 经验审核门三重保护**：默认 `project-init --require-kickoff --interaction-mode interactive`（自动绑定 `--retro-mode manual`；`autonomous` 自动绑定 `--retro-mode auto`，中途可调 `decision policy` / `retro policy` 实时互切）。在未执行 `kickoff approve`（`KICKOFF_APPROVAL_REQUIRED`）、存在未决计划外变更锁 `pendingUserDecision`（`USER_DECISION_REQUIRED`）或存在未决经验审核锁 `pendingRetroApproval`（`retroApprovalRequired: true`）期间，便携看板 Reactor 自动冻结后台执行类 CLI 子进程（`0` 进程空转、`0` Token 空耗），待用户拍板执行 `decision approve` / `retro apply` 瞬间自动唤醒 `codex exec resume` / `claude -p --resume` 无损续跑！
- **双向防自审与双平面清盘铁律**：`res-reviewer` 与 `fw-reproducer` 严禁与任何生产角色兼任；任何角色严禁手敲裸 `rm -rf` / `Remove-Item`，一切分支裁剪、大文件清空与缓存回收**只能通过受控 TCB 工具 `resource-steward-cli.mjs prune-round | gc | cleanup-sweep` 执行**！
- **`Lite` 阵型 `ownership.json` 模板**：`res-lead` 允许写 `PORTFOLIO.md, topics/*/TOPIC.md, plan/**, literature/**, .eureka-research-swarm/**`；`res-specialist` 允许写 `topics/*/{methods,rounds,TOPIC.md}/**, {experiments,data,framework,baselines,deliverables,drafts}/**`；`res-reviewer` 仅允许写 `work/reviews/**`。`Standard/Full` 对齐 [`examples/swarm-ownership.example.json`](../../../../examples/swarm-ownership.example.json)。

---

## 二、自适应分支定额 `k = auto (1..3)`、双模纠偏、轮末净室双清与经验蒸馏闭环

1. **硬件与任务轻重自动定分支数（`recommend-branches` / `allocate --shards auto`）**：
   - 显式传入 `--branches-per-round <1|2|3>` 时直接采用；`Lite` 预设或 `roundMode === "correction"` 固定返回 **`1`**；
   - 其余按 `probe` 实时硬件自动拍板：达标空闲 GPU **`>= 3` 张**（或无 GPU 纯 CPU 轻量任务 `cpuBusyPct < 65 && availableRamGb >= 8 && workload !== "heavy-train"`）跑满 **`k = 3`** 真并行；空闲卡 **`== 2` 张**跑 **`k = 2`**；单 GPU 跑重型长训 `heavy-train` 自动收为 **`k = 1`**（防排队拖慢 3 倍墙钟时间），单卡轻量实验跑 **`k = 2`**。
2. **三态轮次节奏（`search` / `evidence` / `correction`）与双模计划外决策门流转**：
   - **`search`（探索新改法，1 波集中去重）**：并行跑 `1..3` 个 `L1~L4` 互补分支；死局时调 `retro query --transfer` 跨学科借招；从 **`R04` 起**调 `memory replay` 复盘真实投入产出比；
   - **`evidence`（固定版本补对照，0 波开会直接跑）**：新机制 `= 0`，不耗探索停滞耐心，并行补齐 `E1` 增强基线、`A1~A3` 分歧对照/旁损与多随机种子验证；
   - **`correction`（修评测或基线偏差，0 波开会）**：修正评测捷径或基线失衡后重测，递增 `protocolRevision` 并切换新 `groupId`（演化折线图自动断线；`interactive` 档下触发 `PROTOCOL_CHANGE` 决策卡请用户拍板）；
   - **一线吹哨 × 四问核查 × 双模拍板**：默认 `interactive` 档遇 7 类计划外偏离全部挂锁生成 `<=35` 行 `work/plan/DECISION_BRIEF.md` 停等用户 `A / B / C`；`autonomous` 档常规改道/切题四问核查后自动记入 `decisions.jsonl` 推进，**仅 `ESCALATE_STRATEGIC_REFRAME`（开题大前提/数据集彻底崩塌）强制挂锁停等用户**！
3. **每轮封板双清（`prune-round`）、`@res-curator` 经验沉淀与结题大扫除**：
   - 每轮 `P3` 在 `Round-Seal` 前自动执行 `prune-round`：**提拔胜出源码至 `methods/rXX/`、备选亮点仅存 `<=256KB` 纯代码至 `donors/`、物理删净落选 `methods/rXX/b*/`、清空 `experiments/<T>/rXX/artifacts/**` 全部模型权重与大结果文件**！
   - 课题收官（或用户随时要求“总结本次科研经验”）且 `retroMode != off` 时：拉起 `@res-curator`（`Lite` 由 `@res-lead` 兼任）蒸馏成败反差（`manual` 档生成 `<=55` 行 `work/plan/RETRO_REPORT.md` 经用户 `A/B/C` 审核后 `retro apply`，`auto` 档自动备份 `snapshots/gen-XXX` 后直入 `~/.eureka-research-swarm/wisdom/`），随后在 `paper-kit/` 终审 `PASS` 后跑 `cleanup-sweep --scope final`。

---

## 三、`resource-steward-cli.mjs` 命令契约与六档分配真值表

```bash
# 1) 硬件探针 + 自适应分支数推荐 + 多卡/CPU 六档分配（需先过 kickoff approve 且无未决治理挂锁；低磁盘自动三级 gc）
node "<plugin-root>/hooks/resource-steward-cli.mjs" probe [--cwd <dir>] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" recommend-branches --cwd <dir> \
  [--preset <lite|standard|full>] [--round-mode <search|evidence|correction>] [--workload <general|latency-bench|heavy-train|multi-seed>] \
  [--min-vram-gb <n>] [--branches-per-round <1|2|3|auto>] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" allocate --cwd <dir> --topic <T> --round <r> \
  [--shards <auto|1..3>] [--min-vram-gb <n>] [--ddp-capable <true|false>] [--workload <general|latency-bench|heavy-train|multi-seed>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" schedule-approve --round <r> --route <branch> --priority <num> --fingerprint "sha256:..." --json

# 2) 受管运行、释放唤醒（release + slot-release）与轮末净室双清（prune-round）& 结题大扫除（cleanup-sweep）
node "<plugin-root>/hooks/resource-steward-cli.mjs" run-managed --cwd <dir> --topic <T> --round <r> [--lease-id <id>] -- <cmd> ...
node "<plugin-root>/hooks/resource-steward-cli.mjs" release [--cwd <dir>] [--lease-id <id>|--pid <pid>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" slot-release --round <r> --route <done-route> --json
node "<plugin-root>/hooks/resource-steward-cli.mjs" prune-round --cwd <dir> --topic <T> --round <r> [--winner <b1..bk|none>] [--complementary <b_id,...>] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" gc [--cwd <dir>] [--target-free-gb <n>] [--max-tier <1|2|3>] [--dry-run] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" cleanup-sweep --scope <topic|final> [--cwd <dir>] [--topic <T>] [--session <convId>] [--json]
```

| 分配决策码 | 触发判据 | 物理加速与隔离效果 | `SCHEDULE_STATUS` 与协同动作 |
| :--- | :--- | :--- | :--- |
| **`WAIT_CPU_RAM`** / **`WAIT_GPU`** | 常规 `cpuBusy>=88%`（`latency-bench` 在 `>=35%` 退避防噪）或有效剩余显存不足 | 退避排队，防 OOM 与尾延迟毛刺污染 | **`SCHEDULE_STATUS: QUEUED`**：CPU 侧并行备查重/配置，完赛调 `slot-release` 唤醒 `nextReady` |
| **`MULTI_GPU_SHARDED`** | `--shards auto/2..3` 且多卡有效显存达标 | 逐分支独立 `CUDA_VISIBLE_DEVICES` 与空闲 `MASTER_PORT`，**跑 3 分支墙钟耗时 $\approx$ 跑 1 分支** | **`SCHEDULE_STATUS: APPROVED`** |
| **`MULTI_GPU_DDP`** / **`SINGLE_GPU_PINNED`** | 单重任务 `--ddp-capable true` 或单分片绑最优闲卡 | 动态空闲端口防撞 `29500` + `120s` 软租约防双订同一张卡 | **`SCHEDULE_STATUS: APPROVED`** |
| **`CPU_ONLY_APPROVED`** | 无 NVIDIA GPU 且 CPU/RAM 健康 | 自动预留 `>=2` 核计算安全线程数 `OMP_NUM_THREADS` | **`SCHEDULE_STATUS: APPROVED`** |
