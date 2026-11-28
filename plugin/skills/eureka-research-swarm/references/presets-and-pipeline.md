# 轻量化兼岗预设、`ownership.json` 模板与 Stage 1/2 流水线协议（Presets & Pipeline）

本文档定义 `eureka-research-swarm` 的三档团队编制预设（`Lite / Standard / Full`）、各档对应的标准 `.eureka-research-swarm/ownership.json` 模板，以及 Stage 1 自动续轮与 Stage 2 冒烟排队、SHA-256 指纹缓存复用及三分类容错协议。

---

## 一、`Lite / Standard / Full` 三档编制与反兼岗红线

| 预设档位 | 触发判据 | 实际拉起 Worker 数 | 角色合并（兼岗）映射规则 |
| :--- | :--- | :--- | :--- |
| **`Lite`**<br>轻量化阵型 | 单篇论文快速复核、单一引理证明/反例构造、聚焦微综述、单脚本小实验或低 Token 预算 | **3 个核心 Worker**<br>*(+ 可选 `monitor`)* | - `coordinator`：兼管 `budget.json` 与单链 `ledger.jsonl`；<br>- `res-lead`：兼任 `res-librarian` + `res-methodologist`（一步产出文献核验、方法协议与 `ownership.json`）；<br>- `res-specialist`（可分片）：兼任实验/推导执行与 `res-synthesizer` 交付撰写；<br>- `res-reviewer`：独立零信任终审。 |
| **`Standard`**<br>标准科研阵型 *(默认)* | 基于现有开源工具链开展多轮科学迭代、多基线消融、系统压测或混合方法实证课题 | **6 ~ 8 个 Worker**<br>*(+ `monitor`)* | 启用 `res-lead`、`res-librarian`、`res-methodologist`、`res-specialist (1..k)`、`res-synthesizer`、`res-reviewer`、`res-evolver`；多卡预算管控或 Stage 2 分叉排队时加拉 `res-scheduler`。不启用 `fw-*`。 |
| **`Full`**<br>全栈底座阵型 | 需从零搭建或大规模重构统一评测底座、编译器 Pass、分布式实验床或特种工具链 | **10 ~ 14+ 个 Worker**<br>*(+ `monitor`)* | 科研组全员 + 框架组（`fw-architect`、`fw-developer (1..k)`、`fw-integrator`、`fw-reproducer`）+ 按需拉起 `role-foundry` 动态铸造 `ext-<slug>`。 |

> **绝对禁止兼岗铁律（Zero-Trust Anti-Consolidation Invariants）**：
> 1. 任何阵型下，**`res-reviewer` 绝对禁止与任何规划、执行、综合或动态扩展角色合并兼任**（内核 `verifier-no-deliverable-edits` 不变量硬锁死其仅可写 `work/reviews/**`）。
> 2. 只要启用框架组，**`fw-reproducer` 绝对禁止由编写该框架的 `fw-developer` 或 `fw-integrator` 兼任**（内核 `reproducer-cleanroom-isolation` 硬锁死其仅可写 `work/repro-reports/**`）。

---

## 二、各档位标准 `.eureka-research-swarm/ownership.json` 模板

### 1. `Lite` 阵型权属模板（3 Workers 兼岗兼容）
*注：内核不变量允许 `res-lead` 在 Lite 模式下合法写 `work/plan/**`、`work/literature/**` 与 `.eureka-research-swarm/**`，但仍硬拦截其直接改写 `work/experiments/**` 或 `work/deliverables/**`。*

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
直接参考仓库根目录 [`examples/swarm-ownership.example.json`](../../../../examples/swarm-ownership.example.json)（覆盖全部 `res-*` 8 角色、`fw-*` 4 角色、`role-foundry` 与 `ext-*` 示例；当使用 `tasks` 分片拉起 `res-specialist-1..k` 时，如需单分片物理隔离，可额外声明 `"res-specialist-1": { "allow": ["work/experiments/runs/r1-slice1/**"] }`）。

---

## 三、Stage 1 单路线自动续轮协议（Autonomous Cross-Round Continuation）

Stage 1 聚焦跑通从 A/B/C 入口到收尾交付的无人工干预跨轮演化闭环：
1. **本轮核验通过封存**：当 `@res-specialist` 产出通过 `@res-reviewer` 审查拿到 `VERDICT: PASS`（注意：实现忠实的有效负结果与反例同样签发 `VERDICT: PASS`！），`raw/` 目录受内核 `raw-experiment-immutability-guard` 保护只增不可改。
2. **账本记账与停止判据自检**：`@res-evolver`（Lite 下由 `coordinator`）执行：
   ```bash
   node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" budget consume --rounds 1 --wall-minutes <m> --tokens <t>
   node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" ledger append \
     --id "R1-baseline" --round 1 --route "main" --domain "<cs-domain>" \
     --hypothesis "<本轮假说>" --change "<单一原子改动>" \
     --outcome <POSITIVE|NEGATIVE|COUNTEREXAMPLE|INSUFFICIENT_EVIDENCE> \
     --verdict PASS --decision <KEEP|MODIFY|BRANCH|PRUNE|CONCLUDE> \
     --metrics '<json>' --delta <num> --evidence "<raw-path>"
   node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" ledger summary --format json
   ```
3. **自动续轮 vs. 自动收尾**：
   - 若 `summary.shouldConclude === false`：无需打扰用户，直接依据 `@res-evolver` 输出的单一原子改动规格唤醒 `@res-specialist` 进入下一轮 `R_{t+1}`（新一轮 Worker 仅需阅读 `ledger summary` 快照，免除长上下文聊天噪声）；
   - 若触发任一自动停止判据（`CONCLUDE_DECISION_RECORDED`、`DIMINISHING_RETURNS` 连续 2 轮 `|delta| < minSignificantDelta`、`BUDGET_CEILING_REACHED` 或外部硬阻断）：立即停止新开实验，唤醒 `@res-synthesizer` 汇总完整证据链并交 `@res-reviewer` 终审收尾。

---

## 四、Stage 2 冒烟排队、SHA-256 指纹复用与三分类容错协议

当课题进入多假设分叉（`BRANCH`）并行探索时，由 `@res-scheduler` 配合 `research-ledger-cli.mjs` 实施精准算力治理：

### 1. 配置指纹 `O(1)` 去重复用与防悬空核验
派发实验前，对 `(codeHash, datasetVersion, methodParams, envSpec, seed)` 计算字典序规范化 SHA-256 指纹：
```bash
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" cache fingerprint \
  --code-hash "<git-sha>" --dataset "<ver>" --method '<json>' --env "<os-arch>" --seed "42"
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" schedule-approve \
  --round <r> --route <branch> --fingerprint "sha256:..." --json
```
- 若命中 `cache-index.json` 中 `VALID` 记录且磁盘 `artifactDir` 仍存在非空文件：直接返回 `SCHEDULE_STATUS: CACHE_HIT`，零算力复用历史原始数据；若磁盘产物已被清理，CLI 自动将其标为 `STALE_MISSING` 并强制重跑，杜绝幽灵引用。

### 2. 最小冒烟准入优先级队列（Smoke-Test Gate）
- 未命中缓存的新分支必须先用极小配置（1% 数据 / 10s 压测 / 小边界求解）跑通端到端流程，登记 `smoke-gate --passed true --artifact <path>` 后，`schedule-approve` 才放行 `SCHEDULE_STATUS: APPROVED`；否则硬拦截返回 `SMOKE_GATE_REQUIRED`。
- 当 `budget status` 达到 `SOFT_WARN_80`（`>= 80%`）时，禁止新开 `BRANCH`，仅放行核心主线消融与收尾复核；达到 `100%` 返回 `BUDGET_EXHAUSTED` 立即冻结新轮次。

### 3. 三分类运行故障分流状态机（`cache record-failure`）

| 故障/异常类别 (`--failure-kind`) | 典型场景 | 自动重试次数 | 路由动作与铁律 |
| :--- | :--- | :--- | :--- |
| **`TRANSIENT`**（瞬态基础设施异常） | GPU OOM 降批可解、外部 API 429/超时、临时端口锁冲突 | `<= 2` 次（指数退避） | 预算内返回 `RETRY_ALLOWED` 重排；超 2 次仍挂发 `@coordinator [escalate]`（绝不标 `PASS`） |
| **`IMPL_BUG`**（确定性实现缺陷） | 代码抛异常、证明含 `sorry`、数据解析错位、评测口径写反 | `0` 次基础设施盲重试 | 返回 `ROUTE_TO_3_STRIKE_FIX`，进入轨道一同轮修复（`debugDepth <= 3`；严禁以 `IMPL_ERROR` 记 `PASS`） |
| **`SCIENTIFIC_NEGATIVE`**（科学证伪/负结果） | 实现 100% 忠实且复现无误，但新方法劣于公平基线或找到反例 | **`0` 次重试（严禁刷种子）** | 返回 `SEAL_AS_VALID_EVIDENCE`，原样封存 `raw/` 记账，进入跨轮演化或按五要素一等公民交付 |
