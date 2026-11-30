# 轻量化预设、自适应多分支调度、轮末净室裁剪与结题大扫除（Presets & Pipeline · v1.3）

本文档定义 `eureka-research-swarm` `v1.3.0` 的三档编制预设（`Lite / Standard / Full`）、`search / evidence / correction` 三态 10 轮演化节奏、以及 **`resource-steward-cli.mjs` 物理资源管家协议（`recommend-branches` 硬件自适应分支数 `k=auto(1..3)`、低磁盘三级自愈 `gc`、六档多卡分配、`SCHEDULE_STATUS: QUEUED` / `slot-release` 异构流水线、每轮 `prune-round` 净室双清与结题 `cleanup-sweep`）**。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`Lite / Standard / Full` 三档编制与双向零信任隔离红线

| 预设档位 | 触发场景 | 实际拉起 Worker 数 | 角色兼岗与自适应分支 `k` 映射规则 |
| :--- | :--- | :--- | :--- |
| **`Lite`**<br>轻量化阵型 | 单篇论文快速复核、单一引理证明/反例、纯综述或纯数据集（`fast-track`）、轻量小课题 | **3 个核心 Worker**<br>*(+ 可选 `monitor`)* | `coordinator` 直调幂等 CLI 兼管资源与记忆；`res-lead` 兼 `librarian + methodologist`；`res-specialist` 兼 `synthesizer`；`res-reviewer` 独立终审。**固定单分支 `k = 1`**。 |
| **`Standard`**<br>标准科研阵型 *(默认)* | 固定 10 轮算法与数据多分支互补演化、开源 SOTA 对比、五类贡献证据闭环或系统压测 | **6 ~ 8 个 Worker**<br>*(+ `monitor`)* | `res-lead`、`res-librarian`、`res-methodologist`、`res-specialist-1..k`、`res-synthesizer`、`res-reviewer`、`res-evolver` + 按需拉起 **`res-scheduler`**（`R10` 盲测可加 `fw-reproducer`）。**硬件自适应 `k = auto (1..3)`**。 |
| **`Full`**<br>全栈底座阵型 | 从零构建跨课题评测底座 `work/framework/`、编译器 Pass、分布式实验床或特种工具链 | **10 ~ 14+ 个 Worker**<br>*(+ `monitor`)* | 科研组全员（含专职 `res-scheduler`）+ 框架组 `fw-{architect,developer-1..k,integrator,reproducer}` + 按需 `role-foundry -> ext-<slug>`。**硬件自适应 `k = auto (1..3)`**。 |

- **双向防自审与双平面清盘铁律**：`res-reviewer` 与 `fw-reproducer` 严禁与任何生产角色兼任；任何角色严禁手敲裸 `rm -rf` / `Remove-Item`，一切分支裁剪、大文件清空与缓存回收**只能通过受控 TCB 工具 `resource-steward-cli.mjs prune-round | gc | cleanup-sweep` 执行**！
- **`Lite` 阵型 `ownership.json` 模板**：`res-lead` 允许写 `PORTFOLIO.md, topics/*/TOPIC.md, plan/**, literature/**, .eureka-research-swarm/**`；`res-specialist` 允许写 `topics/*/{methods,rounds,TOPIC.md}/**, {experiments,data,framework,baselines,deliverables,drafts}/**`；`res-reviewer` 仅允许写 `work/reviews/**`。`Standard/Full` 对齐 [`examples/swarm-ownership.example.json`](../../../../examples/swarm-ownership.example.json)。

---

## 二、自适应分支定额 `k = auto (1..3)` 与三态 10 轮演化闭环

1. **定案 1 · 硬件与任务轻重自动定分支数（`recommend-branches` / `allocate --shards auto`）**：
   - 显式传入 `--branches-per-round <1|2|3>` 时直接采用；`Lite` 预设或 `roundMode === "correction"` 固定返回 **`1`**；
   - 其余情况按 `probe` 实时硬件自动拍板：达标空闲 GPU **`>= 3` 张**（或无 GPU 纯 CPU 轻量任务 `cpuBusyPct < 65 && availableRamGb >= 8 && workload !== "heavy-train"`）跑满 **`k = 3`** 真并行；达标空闲卡 **`== 2` 张**跑 **`k = 2`**；单 GPU 跑重型长训 `heavy-train` 自动收为 **`k = 1`**（绝不傻排队拖慢 3 倍单轮时间！），单卡轻量实验跑 **`k = 2`**。
2. **三态轮次节奏（`search` / `evidence` / `correction`）与 `R04+` 历史复盘**：
   - **`search`（探索新改法，1 波集中去重）**：并行跑 `1..3` 个 `L1~L4` 互补分支，推进停滞计数（同一位点连试 3 轮未破 SOTA 标 `EXHAUSTED`；全局连试 3 个 `search` 轮无显著增益强制拨出 `novel_exploration` 异构槽位）；从 **`R04` 起**开局调用 `memory replay` 按改法大类特征桶 `(axis, operator, parentType, costTier)` 复盘真实投入产出比导航派单；
   - **`evidence`（固定版本补对照，0 波开会直接跑）**：新机制 `= 0`，不消耗探索停滞耐心，利用多卡并行补齐 `E1` 增强基线、`A1/A2` 竞争解释分歧对照、`A3` 数据旁损、瘦身、压测与 `R10` 多随机种子验证；
   - **`correction`（修评测或基线偏差，0 波开会）**：修正评测捷径或基线失衡后同口径重测，递增 `protocolRevision` 并切换新 `groupId`（演化折线图自动断线，绝不跨口径混比分数）。
3. **定案 5 · 每轮封板双清（`prune-round`）与满 10 轮切题/结题收尾**：
   - 每轮 `P3` 通过评审后，在 `Round-Seal` 前自动执行 `prune-round`：**提拔胜出源码至 `methods/rXX/`、备选亮点仅备份 `<=256KB` 纯代码至 `memory/topics/<T>/donors/`、物理删掉所有落选分支夹 `methods/rXX/b*/`、无条件清空 `experiments/<T>/rXX/artifacts/**` 全部模型权重与大体积结果文件**，只留几 KB 纯文本记录！
   - 满 10 轮调 `memory conclude-topic`：`PIVOTED_AFTER_10` 跑 `cleanup-sweep --scope topic --topic <T>` 零成本切 `T2`；`SUCCEEDED` 待 `paper-kit/` 终审 `PASS` 后跑 `cleanup-sweep --scope final`。

---

## 三、`resource-steward-cli.mjs` 命令契约与六档分配真值表

```bash
# 1) 硬件探针 + 自适应分支数推荐 + 多卡/CPU 六档分配（磁盘低水位先自动跑三级自愈 gc）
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
