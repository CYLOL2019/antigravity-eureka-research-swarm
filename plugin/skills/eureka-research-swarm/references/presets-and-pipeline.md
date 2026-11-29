# 轻量化兼岗预设、物理资源管家六档调度、双轴 10 轮节奏与结题大扫除（Presets & Pipeline · v1.2）

本文档定义 `eureka-research-swarm` v1.2 的三档编制预设（`Lite / Standard / Full`）、四象限 `ownership.json` 模板、**固定 10 轮「算法×数据」双轴节奏**，以及原位升级的 **`@res-scheduler` 物理资源管家与环境清道夫协议（`resource-steward-cli.mjs` 真实硬件探针、低磁盘三级自愈 GC、六档多卡/CPU 分配、`SCHEDULE_STATUS: QUEUED` / `slot-release` 异构流水线与 `cleanup-sweep` 大扫除）**。
*（路径说明：下方命令中的 `<plugin-root>` 为当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`Lite / Standard / Full` 三档编制与零新增角色双向隔离红线

| 预设档位 | 触发判据 | 实际拉起 Worker 数 | 角色合并（兼岗）与物理资源管家映射规则 |
| :--- | :--- | :--- | :--- |
| **`Lite`**<br>轻量化阵型 | 单篇论文快速复核、单一引理证明/反例构造、纯综述或纯数据集整理（`fast-track`）、低 Token 小课题 | **3 个核心 Worker**<br>*(+ 可选 `monitor`)* | - `coordinator`：直接调用幂等 CLI `resource-steward-cli.mjs` 与 `research-ledger-cli.mjs` 兼管硬件探针、预算与结题清盘；<br>- `res-lead`：兼任 `res-librarian` + `res-methodologist`；<br>- `res-specialist`（可分片）：兼任实验执行与 `res-synthesizer` 交付组装；<br>- `res-reviewer`：独立零信任终审。 |
| **`Standard`**<br>标准科研阵型 *(默认)* | 基于开源工具链开展固定 10 轮算法与数据协同攻关（支持 `T1..Tk` 切换）、开源 SOTA 对比消融或系统压测 | **6 ~ 8 个 Worker**<br>*(+ `monitor`)* | 启用 `res-lead`、`res-librarian`、`res-methodologist`、`res-specialist (1..k)`、`res-synthesizer`、`res-reviewer`、`res-evolver`；多卡并行分配、磁盘管控与结题大扫除按需拉起原位升级的 **`res-scheduler`**（`R10` 盲测可加拉 `fw-reproducer`）。 |
| **`Full`**<br>全栈底座阵型 | 需从零搭建跨课题共享评测底座 `work/framework/`、编译器 Pass、分布式实验床或特种工具链 | **10 ~ 14+ 个 Worker**<br>*(+ `monitor`)* | 科研组全员（含专职物理资源管家 `res-scheduler`）+ 框架组（`fw-architect`、`fw-developer (1..k)`、`fw-integrator`、`fw-reproducer`）+ 按需拉起 `role-foundry` 铸造 `ext-<slug>`。 |

> **零信任双向隔离与双平面清盘红线**：
> 1. **`res-reviewer` 与 `fw-reproducer` 绝对禁止与任何生产/执行角色合并兼任**；内核双向锁死仅评审官可写 `work/reviews/**`、仅复现官可写 `work/repro-reports/**`。
> 2. **双平面安全清盘**：`lib-swarm-scope.mjs` **绝不向 `@res-scheduler` 放开 `work/{experiments,topics,baselines,framework,deliverables}/**` 的 `write_file/edit_file` 权限**；严禁任何角色手敲裸 `rm -rf` / `Remove-Item`，一切缓存回收与结题清扫**只能通过 `resource-steward-cli.mjs gc | cleanup-sweep` 在七重禁删白名单护栏内执行**！

---

## 二、四象限标准 `.eureka-research-swarm/ownership.json` 模板

### 1. `Lite` 阵型权属模板（3 Workers 兼岗兼容）

```json
{
  "res-lead": {
    "allow": ["work/PORTFOLIO.md", "work/topics/*/TOPIC.md", "work/plan/**", "work/literature/**", ".eureka-research-swarm/**"],
    "deny": ["work/topics/*/methods/**", "work/experiments/**", "work/baselines/**", "work/framework/**", "work/deliverables/**", "work/reviews/**", "work/repro-reports/**"]
  },
  "res-specialist": {
    "allow": ["work/topics/*/methods/**", "work/topics/*/rounds/**", "work/experiments/**", "work/data/**", "work/framework/**", "work/baselines/**", "work/deliverables/**", "work/drafts/**", "work/topics/*/TOPIC.md"],
    "deny": ["work/reviews/**", "work/repro-reports/**", ".eureka-research-swarm/**"]
  },
  "res-reviewer": {
    "allow": ["work/reviews/**"],
    "deny": ["work/topics/**", "work/experiments/**", "work/baselines/**", "work/framework/**", "work/deliverables/**", "work/drafts/**", "work/extensions/**", "work/plan/**", ".eureka-research-swarm/**"]
  }
}
```

### 2. `Standard` / `Full` 阵型权属模板
直接对齐仓库根目录 [`examples/swarm-ownership.example.json`](../../../../examples/swarm-ownership.example.json)（其中 `res-scheduler.allow` 包含 `work/plan/schedule/**`、`budget.json`、`cache-index.json` 与 `.eureka-research-swarm/resource-state.json`）。

---

## 三、v1.2 固定 10 轮「算法×数据」双态势节奏与多课题切换闭环

1. **`R0` 脏数据体检与开源 SOTA 锁死**：完成六类脏数据扫描（产出 `DATA_PROFILE.md <=80` 行）、去同源切分、实现 `work/framework/loader/base_pipeline.*`（含 10ms 批次防偷窥金丝雀自检）及开源 SOTA 15 分钟 `--smoke` 筛选后，调用 `memory lock-baselines --canonical-test-count <int> --canonical-test-ids-sha256 <hex>` 锁死整棵 `work/data/**`、裁判与基线只读。
2. **`R01 ~ R09` 双态势双轴编排（四模态：`code-plugin | data-pipeline | config-override | source-patch`）**：
   - **态势 A · `explore-sites` 换位点攻坚轨**：算法位点与三大数据位点（`data-cleaning`、`data-resampling`、`data-representation`）共享“单一位点最多试 3 轮未破 SOTA 即标 `EXHAUSTED` 强制换轨”硬纪律；`R07~R09` 将有效数据管线与有效算法模块零复制正交合体冲刺。
   - **态势 B · `paper-evidence` 论文实锤拉满轨**：由 `memory query checklist` 导航，用 `config-override` 跑齐瘦身（`lean-down`）、核心模块与数据变体剥离消融（`ablation`）、极端压测（`stress`）与超参缩放（`scaling`）。
3. **`R10` 终局分卡统测、切题清扫与终审后结题大扫除**：
   - 每轮 `VERDICT: PASS` 后运行 `memory record-round [--data-parent <R0|rXX>]`（强验 `n_test === canonicalTestCount` 并触发 `Round-Seal`）；
   - 满 10 轮运行 `memory conclude-topic`：
     - **`PIVOTED_AFTER_10`**：调用 `resource-steward-cli.mjs cleanup-sweep --scope topic --topic "T1"` 清空 `T1` 残留进程与非留存权重/`processed-data/` 大缓存，100% 零成本复用底座与开源 SOTA 分数启动 `T2`；
     - **`SUCCEEDED`**：**严格遵循终局时序** —— `@res-synthesizer` 组装 `work/deliverables/paper-kit/` $\rightarrow$ `@res-reviewer` 终审签发 `VERDICT: PASS` $\rightarrow$ **`@res-scheduler` 调用 `cleanup-sweep --scope final` 清盘并出具 `work/plan/schedule/cleanup-report.md`**！

---

## 四、物理资源管家、六档自适应分配与大扫除协议（`resource-steward-cli.mjs`）

### 1. CLI 全命令契约速查（配合 `research-ledger-cli.mjs` 槽位与指纹缓存）
```bash
# 1) 真实硬件探针（250ms 双采样 CPU 繁忙率 + Linux MemAvailable/Win freemem + nvidia-smi 多卡余量 + statfsSync 磁盘）
node "<plugin-root>/hooks/resource-steward-cli.mjs" probe [--cwd <dir>] [--json]

# 2) 配置指纹查重 -> 先自愈 GC 再六档硬件分配 + 槽位队列审批
node "<plugin-root>/hooks/research-ledger-cli.mjs" cache fingerprint \
  --code-hash "<sha>" --dataset "<ver>" --method '<json>' --env "<os-arch>" --seed "42"
node "<plugin-root>/hooks/resource-steward-cli.mjs" allocate \
  [--topic <T>] [--round <r>] [--shards <k>] [--min-vram-gb <num>] [--min-ram-gb <num>] [--min-disk-gb <num>] \
  [--ddp-capable <true|false>] [--workload-type <general|latency-bench>] [--auto-gc <true|false>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" schedule-approve \
  --round <r> --route <branch> --priority <num> --fingerprint "sha256:..." --json

# 3) 受管实验进程包裹运行（自动注入 EUREKA_SWARM_WORKSPACE_HASH 与绑卡端口）与完赛释放唤醒
node "<plugin-root>/hooks/resource-steward-cli.mjs" run-managed --topic <T> --round <r> [--lease-id <id>] -- <cmd> ...
node "<plugin-root>/hooks/resource-steward-cli.mjs" release [--lease-id <id>|--pid <pid>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" slot-release --round <r> --route <done-route> --json
node "<plugin-root>/hooks/research-ledger-cli.mjs" queue-status --json

# 4) 低磁盘水位渐进三级安全回收 & 切题/结题专职大扫除（对应 SCHEDULE_STATUS: CLEANUP_DONE）
node "<plugin-root>/hooks/resource-steward-cli.mjs" gc [--target-free-gb <num>] [--max-tier <1|2|3>] [--topic <T>] [--dry-run] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" cleanup-sweep --scope <topic|final> [--topic <T>] [--session <convId>] [--dry-run] [--json]
```

### 2. 低磁盘水位三级渐进安全回收（Pre-Flight Auto-GC）与七重禁删白名单
开跑前磁盘 `< 15 GB` 或 `< 10%` 时自动触发三级渐进 `gc`（达标即停）：**Tier 1** 清专属 `/tmp/eureka-swarm-<wsHash>/`、`artifacts/{sandbox,build,tmp,__pycache__}/` 与训练中途断点；**Tier 2** 清 `deadEndBlacklist` 淘汰轮及非 `champion`/非在途父轮的大体积 `.pt/.safetensors/.ckpt/.bin/.onnx` 权重；**Tier 3** 清不在 `activeRuns`、`champion.roundId` 与 `champion.dataParent` 保护链上的历史 `artifacts/processed-data/**`（同步在 `cache-index.json` 标 `artifactsEvictedAt`）。**七重硬护栏死保**：反软链越界、`mountedReadOnlyPaths[]`、`work/{data,framework,baselines,literature,topics}/**`、`work/experiments/**/{raw,figures}/**`、`work/deliverables/**`、在途依赖链与 **`champion` 最优轮模型权重**！

### 3. 六种预设硬件分配决策真值表（`allocate`）

| 策略码 | 触发判据 | 输出环境契约与并发加速效果 | `SCHEDULE_STATUS` 与协同动作 |
| :--- | :--- | :--- | :--- |
| **`WAIT_CPU_RAM`** | 常规 `cpuBusy >= 88%` 或可用 RAM 不足；**`latency-bench` 低噪档在 `cpuBusy >= 35%` 即触发防尾延迟污染** | 退避不分配算力 | **`SCHEDULE_STATUS: QUEUED`**：入 `readyQueue` 等待释放 |
| **`WAIT_GPU`** | 任务需 GPU 但无单卡或多卡满足有效剩余显存（叠加 `<120s` 软租约防撞卡）与利用率余量 | 输出各卡余量快照 | **`SCHEDULE_STATUS: QUEUED`**：触发 Stage 2 CPU 侧并发做查重/配置预备 |
| **`MULTI_GPU_SHARDED`** | 多独立子片（`--shards >= 2`，如 `R10` 3 种子、多路消融、多数据配方）且 $\ge 2$ 张卡剩余显存够跑（哪怕每卡有外部轻度占用！） | 按空闲分选前 $P$ 张卡 **1 卡 1 片同时齐跑**（逐片独立 `CUDA_VISIBLE_DEVICES` 与空闲 `MASTER_PORT`） | **`SCHEDULE_STATUS: APPROVED`**：将 3 倍串行耗时压缩为 1 轮墙钟跑完！ |
| **`MULTI_GPU_DDP`** | 单重任务声明 `--ddp-capable true` 且多卡余量充足 | 输出多卡列表、`NPROC_PER_NODE` 与动态空闲 `MASTER_PORT`（根除撞死 `29500`） | **`SCHEDULE_STATUS: APPROVED`**：单轮大模型/大吞吐并行加速 |
| **`SINGLE_GPU_PINNED`** | 单分片任务或无需 DDP 通信 | 精准绑定空闲综合分最高单卡 `CUDA_VISIBLE_DEVICES="<best>"` | **`SCHEDULE_STATUS: APPROVED`**：单卡隔离，余卡留给并发分支 |
| **`CPU_ONLY_APPROVED`** | 无 NVIDIA GPU（优雅降级纯 CPU）且 CPU/RAM 健康 | 自动计算安全线程数 `OMP_NUM_THREADS / TORCH_NUM_THREADS`（为系统预留 `>=2` 核） | **`SCHEDULE_STATUS: APPROVED`**：跨平台丝滑跑理论证明/系统/轻量实验 |

### 4. 零误杀大扫除（`cleanup-sweep`）与三分类运行故障分流
- **`cleanup-sweep`**：仅终止命中 `pidRegistry` + `EUREKA_SWARM_WORKSPACE_HASH` 且命令行归属本工作区 `work/` 的残留实验进程树（**100% 零误杀用户外部 Python 进程**），复核端口与显存释放，按 `topic / final` 扫清中间大产物与临时会话锁，落盘 `<=42` 行 `work/plan/schedule/cleanup-report.md` 并输出 `SCHEDULE_STATUS: CLEANUP_DONE`。
- **三分类故障分流（`cache record-failure`）**：`TRANSIENT`（`<=2` 次指数退避重试，不吞 10 轮名额）、`IMPL_BUG`（原地修当前未封存 `methods/rXX/`，`debugDepth <= 3`）、`SCIENTIFIC_NEGATIVE`（`0` 次重试，原样封存记入黑名单）。
