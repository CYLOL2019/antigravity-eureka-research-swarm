# 轻量化兼岗预设、`ownership.json` 模板与 Stage 1/2 流水线协议（Presets & Pipeline）

本文档定义 `eureka-research-swarm` 的三档团队编制预设（`Lite / Standard / Full`）、标准 `.eureka-research-swarm/ownership.json` 模板，以及 Stage 1 百轮因果续轮与 Stage 2 算力槽位排队（`SCHEDULE_STATUS: QUEUED` / `slot-release`）、异构并行流水线、SHA-256 指纹复用及三分类容错协议。
*（路径说明：下方命令中的 `<plugin-root>` 为当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未定义的 `$PLUGIN_ROOT`。）*

---

## 一、`Lite / Standard / Full` 三档编制与双向反兼岗红线

| 预设档位 | 触发判据 | 实际拉起 Worker 数 | 角色合并（兼岗）映射规则 |
| :--- | :--- | :--- | :--- |
| **`Lite`**<br>轻量化阵型 | 单篇论文快速复核、单一引理证明/反例构造、纯综述或纯数据集整理、单脚本小实验或低 Token 预算 | **3 个核心 Worker**<br>*(+ 可选 `monitor`)* | - `coordinator`：兼管 `budget.json` 与单链 `ledger.jsonl`；<br>- `res-lead`：兼任 `res-librarian` + `res-methodologist`（一步产出文献核验、方法协议与 `ownership.json`）；<br>- `res-specialist`（可分片）：兼任执行与 `res-synthesizer` 交付撰写；<br>- `res-reviewer`：独立零信任终审。 |
| **`Standard`**<br>标准科研阵型 *(默认)* | 基于现有开源工具链开展多轮（乃至几十~上百轮）科学迭代、多基线消融、系统压测或混合方法实证课题 | **6 ~ 8 个 Worker**<br>*(+ `monitor`)* | 启用 `res-lead`、`res-librarian`、`res-methodologist`、`res-specialist (1..k)`、`res-synthesizer`、`res-reviewer`、`res-evolver`；多卡预算管控或 Stage 2 算力槽位排队时加拉 `res-scheduler`。不启用 `fw-*`。 |
| **`Full`**<br>全栈底座阵型 | 需从零搭建或大规模重构统一评测底座、编译器 Pass、分布式实验床或特种工具链 | **10 ~ 14+ 个 Worker**<br>*(+ `monitor`)* | 科研组全员 + 框架组（`fw-architect`、`fw-developer (1..k)`、`fw-integrator`、`fw-reproducer`）+ 按需拉起 `role-foundry` 动态铸造 `ext-<slug>`。 |

> **绝对禁止兼岗与反向防自审铁律（Zero-Trust Bidirectional Isolation Invariants）**：
> 1. 任何阵型下，**`res-reviewer` 绝对禁止与任何规划、执行、综合或动态扩展角色合并兼任**；内核不仅锁死 `res-reviewer` 禁改产出目录，还通过 `Zero-Trust Review Isolation Guard` **硬拦截一切非评审角色写入 `work/reviews/**` 或在 `stop-gate.mjs` 冒用评审契约自审放行**！
> 2. 启用框架组时，**`fw-reproducer` 绝对禁止由编码者兼任**；内核 `Zero-Trust Repro Isolation Guard` 双向锁死仅复现官可写 `work/repro-reports/**`。

---

## 二、各档位标准 `.eureka-research-swarm/ownership.json` 模板

### 1. `Lite` 阵型权属模板（3 Workers 兼岗兼容）

```json
{
  "res-lead": {
    "allow": ["work/plan/**", "work/literature/**", ".eureka-research-swarm/**"],
    "deny": ["work/experiments/**", "work/deliverables/**", "work/reviews/**"]
  },
  "res-specialist": {
    "allow": ["work/experiments/**", "work/drafts/**", "work/deliverables/**"],
    "deny": ["work/reviews/**", ".eureka-research-swarm/**"]
  },
  "res-reviewer": {
    "allow": ["work/reviews/**"],
    "deny": ["work/experiments/**", "work/drafts/**", "work/deliverables/**", "work/plan/**", ".eureka-research-swarm/**"]
  }
}
```

### 2. `Standard` / `Full` 阵型权属模板
直接参考仓库根目录 [`examples/swarm-ownership.example.json`](../../../../examples/swarm-ownership.example.json)（当使用 `tasks` 分片拉起 `res-specialist-1..k` 时，如需单分片物理隔离，可额外声明 `"res-specialist-1": { "allow": ["work/experiments/runs/r1-slice1/**"] }`）。

---

## 三、Stage 1 单路线/多方向自动续轮协议（支持几十~上百轮因果演化）

Stage 1 聚焦从 A/B/C 入口到收尾交付的无人工干预跨轮演化闭环（`init --max-rounds` 可设 `50`、`100`、`200` 或 `0` 不限轮数）：
1. **本轮核验通过封存**：当 `@res-specialist` 产出（含数据/特征筛选依据与实际消耗）经 `@res-reviewer` 审查拿到 `VERDICT: PASS`（实现忠实的有效负结果与反例同样签发 `VERDICT: PASS`！），`raw/` 受内核只增锁保护。
2. **因果账本记账与停止判据自检**：`@res-evolver`（Lite 下由 `coordinator`）执行：
   ```bash
   node "<plugin-root>/hooks/research-ledger-cli.mjs" budget consume --rounds 1 --gpu-hours <g> --wall-minutes <m> --tokens <t>
   node "<plugin-root>/hooks/research-ledger-cli.mjs" ledger append \
     --id "R2-prefetch" --round 2 --parent "R1-baseline" --route "main" --domain "<cs-domain>" \
     --rationale "<依据上轮什么结果，为什么做下一步>" \
     --hypothesis "<本轮假说>" --change "<单一原子改动>" \
     --data-version "<数据集/切片版本>" --selection-rationale "<数据或特征筛选取舍依据>" \
     --cost-gpu-hours <g> --cost-wall-minutes <m> --cost-tokens <t> \
     --outcome <POSITIVE|NEGATIVE|COUNTEREXAMPLE|INSUFFICIENT_EVIDENCE> \
     --verdict PASS --decision <KEEP|MODIFY|BRANCH|PRUNE|CONCLUDE> \
     --metrics '<json>' --delta <num> --evidence "<raw-path>"
   node "<plugin-root>/hooks/research-ledger-cli.mjs" ledger summary --format json
   ```
3. **自动续轮 vs. 自动收尾**：
   - 若 `summary.shouldConclude === false`：无需打扰用户，直接依据 `@res-evolver` 落盘的单一原子改动规格进入下一轮 `R_{t+1}`（跨轮 Agent 通过 `ledger summary` 的 `Parent | Rationale | Atomic Change | Data Version | Cost` 表格一眼还原几十至上百轮完整因果链）；
   - 若触发任一停止判据（`CONCLUDE_DECISION_RECORDED`、全部活跃待验路线均连续 `diminishingReturnsLimit` 轮［默认 3 轮］`|delta| < minSignificantDelta` 的 `DIMINISHING_RETURNS`、`BUDGET_CEILING_REACHED` 或外部硬阻断）：立即停止新开实验，交 `@res-synthesizer` 汇总并提请 `@res-reviewer` 终审收尾。

---

## 四、Stage 2 按资源槽位排队、异构并行流水线、指纹复用与三分类容错

当课题进入多路线分叉（`BRANCH`）并行探索时，由 `@res-scheduler` 配合 `research-ledger-cli.mjs` 实施精准并发槽位治理：

### 1. 配置指纹 `O(1)` 去重复用与防悬空核验
派发实验前，对 `(codeHash, datasetVersion, methodParams, envSpec, seed)` 计算字典序规范化 SHA-256 指纹：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" cache fingerprint \
  --code-hash "<git-sha>" --dataset "<ver>" --method '<json>' --env "<os-arch>" --seed "42"
node "<plugin-root>/hooks/research-ledger-cli.mjs" schedule-approve \
  --round <r> --route <branch> --priority <num> --fingerprint "sha256:..." --json
```
- 命中 `cache-index.json` 中 `VALID` 记录且磁盘 `artifactDir` 仍存在非空文件时直接返回 `SCHEDULE_STATUS: CACHE_HIT`，零算力复用历史原始数据；磁盘文件缺失则自动降级 `STALE_MISSING` 强制重跑。

### 2. 最小冒烟门禁与就绪任务按算力槽位排队（`SCHEDULE_STATUS: QUEUED` -> `slot-release`）
- **无冒烟不入队**：未命中缓存的新分支须先跑通极小配置冒烟用例，登记 `smoke-gate --passed true --artifact <path>`，否则 `schedule-approve` 硬拦截返回 `SMOKE_GATE_REQUIRED`。
- **并发槽位分配与优先级就绪队列**：`budget.json` 维护 `limits.maxActiveSlots`（`init --max-active-slots <N>`，默认 `2`，`0` 为不限）、`activeRuns` 与 `readyQueue`：
  - 若当前 `activeRuns < maxActiveSlots`：分配槽位写入 `activeRuns` 并返回 **`SCHEDULE_STATUS: APPROVED`**；
  - 若当前 `activeRuns >= maxActiveSlots`（服务器/GPU 满载）：自动按 `--priority` 降序（同优先级 FIFO）排入 `readyQueue`，真实返回 **`SCHEDULE_STATUS: QUEUED`**！
  - 当占槽路线跑完后，执行槽位释放并读取队首 `nextReady` 立即唤醒下一就绪路线：
    ```bash
    node "<plugin-root>/hooks/research-ledger-cli.mjs" queue-status --json
    node "<plugin-root>/hooks/research-ledger-cli.mjs" slot-release --round <r> --route <done-route> --json
    # 取返回的 nextReady (round, route) 调用 schedule-approve 出队占槽并唤醒对应 @res-specialist 开跑！
    ```
- **80% / 100% 预算闸门**：`SOFT_WARN_80`（`>= 80%`）时禁止新开探索分支，仅按高优先级放行核心消融；`100%` 返回 `BUDGET_EXHAUSTED` 冻结新轮次。

### 3. Stage 2 三路异构并行流水线编排规程（总控永不空等 GPU）
当重型服务器/GPU 槽位满载导致候选分支返回 `SCHEDULE_STATUS: QUEUED` 时，总控与 `@res-scheduler` 按三路异构流水线并发调度：
1. **重算力占槽道（Route A · GPU/Server Active）**：`@res-specialist-1` 在已获 `APPROVED` 的算力槽位上全速运行路线 A 全量基准/训练；
2. **CPU 方案与冒烟预备道（Route B · CPU Prep & Enqueue）**：并发调度 `@res-methodologist` / `@res-specialist-2` 在本地 CPU 上完成独立路线 B 的协议设计、代码联调与秒级 `smoke-gate` 验证，提前排入 `readyQueue` 待命；
3. **独立复核与槽位轮转道（Route C · Audit & Slot Handover）**：已跑完的路线 C 立即执行 `slot-release` 将腾出的 GPU 槽位无缝移交队首 `nextReady`，同时由 `@fw-reproducer` 与 `@res-reviewer` 在 CPU/只读环境并发复核路线 C 证据并交 `@res-evolver` 记账！

### 4. 三分类运行故障分流状态机（`cache record-failure`）

| 故障/异常类别 (`--failure-kind`) | 典型场景 | 自动重试次数 | 路由动作与铁律 |
| :--- | :--- | :--- | :--- |
| **`TRANSIENT`**（瞬态基础设施异常） | GPU OOM 降批可解、外部 API 429/超时、临时端口锁冲突 | `<= 2` 次（指数退避） | 预算内返回 `RETRY_ALLOWED` 重排；超 2 次仍挂发 `@coordinator [escalate]`（绝不标 `PASS`） |
| **`IMPL_BUG`**（确定性实现缺陷） | 代码抛异常、证明含 `sorry`、数据解析错位、评测口径写反 | `0` 次基础设施盲重试 | 返回 `ROUTE_TO_3_STRIKE_FIX`，进入轨道一同轮修复（`debugDepth <= 3`；严禁以 `IMPL_ERROR` 记 `PASS`） |
| **`SCIENTIFIC_NEGATIVE`**（科学证伪/负结果） | 实现 100% 忠实且复现无误，但新方法劣于公平基线或找到反例 | **`0` 次重试（严禁刷种子）** | 返回 `SEAL_AS_VALID_EVIDENCE`，原样封存 `raw/` 记账，进入跨轮演化或按五要素一等公民交付 |
