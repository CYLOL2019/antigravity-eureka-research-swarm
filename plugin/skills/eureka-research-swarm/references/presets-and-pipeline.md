# 轻量化兼岗预设、四象限 `ownership.json`、固定 10 轮节奏与 Stage 2 异构流水线（Presets & Pipeline · v1.1）

本文档定义 `eureka-research-swarm` v1.1 的三档团队编制预设（`Lite / Standard / Full`）、对齐四象限目录的 `.eureka-research-swarm/ownership.json` 模板、**单课题固定 10 轮双态势科研节奏与零成本切课题闭环**，以及 Stage 2 算力槽位排队（`SCHEDULE_STATUS: QUEUED` / `slot-release`）、异构并行流水线、SHA-256 指纹缓存与三分类容错协议。
*（路径说明：下方命令中的 `<plugin-root>` 为当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`Lite / Standard / Full` 三档编制与双向反兼岗红线

| 预设档位 | 触发判据 | 实际拉起 Worker 数 | 角色合并（兼岗）映射规则 |
| :--- | :--- | :--- | :--- |
| **`Lite`**<br>轻量化阵型 | 单篇论文快速复核、单一引理证明/反例构造、纯综述或纯数据集整理（`fast-track`）、低 Token 小课题 | **3 个核心 Worker**<br>*(+ 可选 `monitor`)* | - `coordinator`：兼管 `budget.json`、`memory` 与 `ledger.jsonl`；<br>- `res-lead`：兼任 `res-librarian` + `res-methodologist`（一步产出文献行规、五通道查重、方法协议与 `TOPIC.md`）；<br>- `res-specialist`（可分片）：兼任基线/实验执行与 `res-synthesizer` 交付撰写；<br>- `res-reviewer`：独立零信任终审。 |
| **`Standard`**<br>标准科研阵型 *(默认)* | 基于开源工具链开展固定 10 轮方法攻关（支持多候选课题 `T1..Tk` 切换）、开源 SOTA 对比消融、系统压测或实证课题 | **6 ~ 8 个 Worker**<br>*(+ `monitor`)* | 启用 `res-lead`、`res-librarian`、`res-methodologist`、`res-specialist (1..k)`、`res-synthesizer`、`res-reviewer`、`res-evolver`；多卡预算管控或 Stage 2 算力槽位排队时加拉 `res-scheduler`（`R10` 高可信盲测可加拉 `fw-reproducer`）。 |
| **`Full`**<br>全栈底座阵型 | 需从零搭建跨课题共享评测底座 `work/framework/`、编译器 Pass、分布式实验床或特种工具链 | **10 ~ 14+ 个 Worker**<br>*(+ `monitor`)* | 科研组全员 + 框架组（`fw-architect`、`fw-developer (1..k)`、`fw-integrator`、`fw-reproducer`）+ 按需拉起 `role-foundry` 动态铸造 `ext-<slug>`。 |

> **绝对禁止兼岗与反向防自审铁律（Zero-Trust Bidirectional Isolation Invariants）**：
> 1. 任何阵型下，**`res-reviewer` 绝对禁止与任何规划、执行、综合或动态扩展角色合并兼任**；内核通过 `Zero-Trust Review Isolation Guard` **双向锁死仅评审官可写 `work/reviews/**`，硬拦截其他角色伪造评审报告或自审放行**！
> 2. 启用复现环节时，**`fw-reproducer` 绝对禁止由编码或实验执行者兼任**；内核 `Zero-Trust Repro Isolation Guard` 双向锁死仅复现官可写 `work/repro-reports/**`。

---

## 二、四象限标准 `.eureka-research-swarm/ownership.json` 模板

`project-init --preset <lite|standard|full>` 开局第 1 秒自动落盘对应权属矩阵，并配合 `lib-swarm-scope.mjs` 四重动态封存锁（`mountedReadOnlyPaths`、`baselineLocked`、`sealedPaths`、`raw/` 只增锁）协同护航：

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
直接对齐仓库根目录 [`examples/swarm-ownership.example.json`](../../../../examples/swarm-ownership.example.json)。

---

## 三、v1.1 固定 10 轮双态势科研节奏与多候选课题零成本切换（兼容长程因果账本）

默认每个激活课题**扎实跑满 10 轮有效方法迭代（`R01 ~ R10`）**（`R0` 搭台锁开源基线及单轮 `<=3` 次纯代码排错均不消耗 10 轮配额）：

1. **`R0` 地基与诊断锁死**：完成 `1+2+1` 顶会解剖、开源 SOTA 15 分钟 `--smoke` 筛选与本地保瓶颈缩尺实测、开发集（`splits/dev`）瓶颈/`Oracle` 探针后，运行 `memory lock-baselines` 一键将 `evaluator/`、`loader/`、`baselines/`、`data/{raw,splits}/` 锁死只读。
2. **`R01 ~ R09` 双态势自适应编排（每轮开局调 `memory query brief`）**：
   - **态势 A · 尚未稳超全部开源 SOTA（`explore-sites` 换位点系统攻坚轨）**：
     - 严守**「单一位点最多试 3 轮」硬纪律**（`siteTracker` 满 3 轮未破 SOTA 自动标 `EXHAUSTED`）；
     - `R01~R03` 主位点最小核心骨架探路 -> `R04` 开发集分桶重拆解并切换第 2/3 个正交作用位点（新机制必先过五通道 `novelty-check`）-> `R07~R09` 跨位点有效模块无冲突正交组合冲刺（中途一旦破开源 SOTA 立即切入态势 B 补核心消融与压测）。
   - **态势 B · 第 3~5 轮已提前超越全部开源 SOTA（`paper-evidence` 论文实锤拉满轨）**：
     - 由 `memory query checklist` 导航，优先用 `config-override`（零代码复制复用 `champion` 最优轮源码！）依次跑齐：① **开销瘦身轮（`lean-down`）**、② **单变量剥离消融轮（`ablation`，1~2 轮产出 Ablation 主表）**、③ **极端压力/对抗边界轮（`stress`）**、④ **超参鲁棒性与规模缩放轮（`scaling`）**。
3. **`R10` 终局统测、单轮 `Round-Seal` 封存与干净二元裁决**：
   - 每轮通过 `@res-reviewer`（`VERDICT: PASS`）后，`@res-evolver` 同步记入双轨记忆与底层因果账本（`record-round` 自动触发 `Round-Seal` 将 `work/topics/<T>/methods/rXX` 永久只读封存，并核验 `doc check` + `layout-check`）：
     ```bash
     node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round \
       --topic "T1" --round <1..10> --parent <R0|rXX> --site "<site>" \
       --modality <code-plugin|config-override|source-patch> \
       --kind <explore|lean-down|ablation|stress|scaling|multiseed> \
       --beat-sota <true|false> --metrics '<json>' --summary "<一句话结论>" [--dead-end "<失败原因>"]
     node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check --topic "T1"
     ```
   - `R10` 跑齐 `>=3` 随机种子并经 `@fw-reproducer` 盲测后，运行 `memory conclude-topic --topic "T1" --repro-passed <bool> --novelty-clear <bool>`：
     - **`SUCCEEDED`**：满足多随机种子稳超全部开源 SOTA + 核心消融闭环 + 查重清白 + 复现一致，直通 `@res-synthesizer` 成稿；
     - **`PIVOTED_AFTER_10`**：满 10 轮未达标，自动整包封存 `T1` 代码与失败黑名单，按**「共用评测底座与开源 SOTA 分数零成本复用优先 + 直击 `T1` 暴露真瓶颈优先」**激活 `T2` 直接从 `R01` 起跑！（*注：若用户显式通过 `init --max-rounds 50|100|0` 开启单链超长程探索，底层 `ledger append / summary` 百轮因果树机制 100% 原生兼容*）。

---

## 四、Stage 2 按资源槽位排队、异构并行流水线、指纹复用与三分类容错

当存在多候选分支（`BRANCH`）或并行验证任务时，由 `@res-scheduler` 配合 `research-ledger-cli.mjs` 实施精准并发槽位治理：

### 1. 配置指纹 `O(1)` 去重复用与防悬空核验
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" cache fingerprint \
  --code-hash "<git-sha>" --dataset "<ver>" --method '<json>' --env "<os-arch>" --seed "42"
node "<plugin-root>/hooks/research-ledger-cli.mjs" schedule-approve \
  --round <r> --route <branch> --priority <num> --fingerprint "sha256:..." --json
```
- 命中 `cache-index.json` 有效记录且磁盘 `artifactDir` 非空时直接返回 `SCHEDULE_STATUS: CACHE_HIT`，零算力复用历史原始数据。

### 2. 最小冒烟门禁与就绪任务按算力槽位排队（`SCHEDULE_STATUS: QUEUED` -> `slot-release`）
- **无冒烟不入队**：未命中缓存的新分支须先跑通 `work/data/smoke/` 最小冒烟用例，登记 `smoke-gate --passed true --artifact <path>`，否则硬拦截返回 `SMOKE_GATE_REQUIRED`。
- **并发槽位分配与优先级队列**：若 `activeRuns < maxActiveSlots`，返回 **`SCHEDULE_STATUS: APPROVED`**；若服务器/GPU 满载，按 `--priority` 降序排入 `readyQueue` 并真实返回 **`SCHEDULE_STATUS: QUEUED`**！占槽路线跑完后立即释放槽位唤醒队首 `nextReady`：
  ```bash
  node "<plugin-root>/hooks/research-ledger-cli.mjs" queue-status --json
  node "<plugin-root>/hooks/research-ledger-cli.mjs" slot-release --round <r> --route <done-route> --json
  ```
- **80% / 100% 预算闸门**：`SOFT_WARN_80`（`>= 80%`）禁开新探索分支，仅放行核心消融与 `R10` 统测；`100%` 返回 `BUDGET_EXHAUSTED`。

### 3. Stage 2 三路异构并行流水线（总控永不空等 GPU）
当 GPU 满载返回 `SCHEDULE_STATUS: QUEUED` 时，三路并发推进：① **GPU 占槽道**跑当前获批实验；② **CPU 预备道**并行完成下一正交位点查重、`config-override` 配置或最小冒烟入队；③ **独立审计道**执行 `slot-release` 轮转槽位并由 `@fw-reproducer` + `@res-reviewer` 并发核验已完成轮次。

### 4. 三分类运行故障分流状态机（`cache record-failure`）

| 故障/异常类别 (`--failure-kind`) | 典型场景 | 自动重试次数 | 路由动作与铁律 |
| :--- | :--- | :--- | :--- |
| **`TRANSIENT`**（瞬态基础设施异常） | GPU OOM 降批可解、外部 API 429/超时、临时端口冲突 | `<= 2` 次（指数退避） | 不吞 10 轮名额，预算内 `RETRY_ALLOWED`；超 2 次发 `@coordinator [escalate]` |
| **`IMPL_BUG`**（确定性实现缺陷） | 代码抛异常、证明含 `sorry`、数据解析错位 | `0` 次基础设施盲重试 | 不吞 10 轮名额，原地修好当前未封存 `methods/rXX/`（`debugDepth <= 3`） |
| **`SCIENTIFIC_NEGATIVE`**（科学证伪/负结果） | 实现 100% 忠实且复现无误，但劣于开源 SOTA 或找到反例 | **`0` 次重试（严禁刷种子）** | 计为 1 轮有效科学实验，原样封存 `raw/` 记入 `memory record-round` 黑名单 |
