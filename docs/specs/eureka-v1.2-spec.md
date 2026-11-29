# Eureka Research Swarm v1.2 完整架构与方法论设计规范（Design Specification Archive）

> **版本**：`v1.2.0`  
> **定位**：面向计算机科学全领域（`theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical`）的全自动零信任 `/swarm` 科研系统 v1.2 升级规范。  
> **三大核心演进**：① 原位升级 `@res-scheduler` + 零依赖跨平台 `resource-steward-cli.mjs`（真实 CPU/RAM/多卡 GPU/磁盘探针、低磁盘三级自愈 GC、六档自适应并行分配与零误杀 `cleanup-sweep`）；② `R0` 脏 `RAW` 数据强制探查标准化（`DATA_PROFILE.md` + `base_pipeline` 10ms 批次防偷窥金丝雀）+ `R01~R10` 第四模态 `data-pipeline` 双轴正交迭代与 `n_test === canonicalTestCount` 反删难例硬锁；③ `@res-synthesizer` 极简聚焦交付「论文素材弹药包 `work/deliverables/paper-kit/`」四大件与纯干货核心两章初稿（砍掉空洞 `Introduction` 与 `Related Work` 代写）。

---

## 全景工作流：硬件探针与脏数据锁基线 $\rightarrow$ 10 轮算法×数据协同迭代 $\rightarrow$ `paper-kit/` 交付与结题大扫除

```mermaid
flowchart TD
    Start["用户输入课题 / 指标 / 本地脏数据或现有代码仓"] --> Init["Step 0: project-init + resource-steward-cli probe<br/>• 空目录 greenfield / 原位只读挂载 mount / 免实验 fast-track<br/>• 250ms 双采样探查真实 CPU/RAM/多卡 GPU 拓扑与磁盘剩余空间"]
    Init --> R0["R0 地基与脏数据体检轮（不占 10 轮名额）<br/>1. 只读扫描六类脏数据异常与近重复簇 -> DATA_PROFILE.md (<=80行) + 去同源切分<br/>2. 实现 base_pipeline (仅在 train 拟合 + 剥离测试真值 + 10ms 防偷窥金丝雀)<br/>3. 1+2+1 顶会解剖 + 官方开源 SOTA 15分钟冒烟立斩 -> memory lock-baselines 锁死 canonicalTestCount"]
    R0 -- "Oracle 探针证实无净提升空间 (ORACLE_NO_HEADROOM)" --> SweepTopic
    R0 -- "存在明确提升空间" --> Loop["R01 ~ R09：四模态「算法轴 × 数据轴」双态势攻关<br/>• 模态：code-plugin | data-pipeline | config-override | source-patch<br/>• 位点：算法算子位点 + data-{cleaning, resampling, representation}（满 3 轮未破 SOTA 强制换轨）<br/>• 算力：allocate 低磁盘自动三级 GC -> 六档分配 (含 MULTI_GPU_SHARDED 分卡齐跑) + run-managed<br/>• 红线：强验 n_test === canonicalTestCount，严禁删减哪怕 1 条测试集难例！"]
    Loop --> R10["R10 终局统测：MULTI_GPU_SHARDED >=3 随机种子并发统测 + @fw-reproducer 盲测复现"]
    R10 --> Judge{"满 10 轮二元裁决 (memory conclude-topic)"}
    Judge -- "PIVOTED_AFTER_10 (未稳超全部开源 SOTA)" --> SweepTopic["cleanup-sweep --scope topic<br/>清空本课题淘汰权重与 processed-data 大缓存，100% 零成本复用底座与开源基线切入 T2"]
    Judge -- "SUCCEEDED (或全候选跑满交付负结果/反例)" --> Synth["@res-synthesizer 组装 work/deliverables/paper-kit/<br/>code/ + results/ + method_and_experiments_draft.md (纯两章零套话) + MANIFEST.md"]
    Synth --> Rev["@res-reviewer 独立终审 VERDICT: PASS"]
    Rev --> FinalSweep["cleanup-sweep --scope final<br/>零误杀清理残留受管进程/端口/非最优缓存，死保 paper-kit/ 与 champion 权重，出具 cleanup-report.md"]
```

---

## 一、物理资源管家、六档自适应调度与结题大扫除（`@res-scheduler` + `resource-steward-cli.mjs`）

### 1. 双平面零信任安全边界（零新增第 15 角色）
- **LLM 文本写权限零放宽**：`lib-swarm-scope.mjs` 继续硬拦截 `@res-scheduler` 用 `write_file / edit_file` 触碰 `work/{experiments,topics,baselines,framework,deliverables,reviews,repro-reports}/**`；`ownership.json` 仅为其增加 `.eureka-research-swarm/resource-state.json`，`stop-gate.mjs` 兼容 `SCHEDULE_STATUS: CLEANUP_DONE`（核验 `work/plan/schedule/cleanup-report.md`）。
- **受控 TCB 物理清理与七重禁删白名单**：严禁手敲裸 `rm -rf` / `Remove-Item`；`resource-steward-cli.mjs gc | cleanup-sweep` 正向限定仅可删除 `work/experiments/<T>/r<XX>/artifacts/**` 与 `<os.tmpdir()>/eureka-swarm-<wsHash12>/**`，硬护栏死保：① 反软链穿透越界、② `mountedReadOnlyPaths[]`、③ `work/{data,framework,baselines,literature}/**`、④ `work/topics/**` 封存源码与数据配方、⑤ `work/experiments/**/{raw,figures}/**` 与 `work/deliverables/**`、⑥ 在途依赖链及 **`champion` 最优轮模型权重与 `champion.dataParent` 数据缓存**、⑦ `.eureka-research-swarm/**` 记忆账本。

### 2. 低磁盘三级自愈 GC 与六种预设分配策略
- **Pre-Flight 三阶渐进 Auto-GC（磁盘 `<15GB` 或 `<10%` 自动触发，达标即停）**：Tier 1 清专属 `/tmp`、`artifacts/{sandbox,build,tmp,__pycache__}/` 与训练中途断点 -> Tier 2 清 `deadEndBlacklist` 与非 `champion` 历史大权重 -> Tier 3 清非在途且不在 `champion.dataParent` 保护链上的历史 `artifacts/processed-data/**`（同步标记 `cache-index.json -> artifactsEvictedAt`）。
- **六档硬件分配真值表**：
  1. **`WAIT_CPU_RAM`**：常规 `cpuBusy >= 88%` 或可用内存不足（系统延迟基准 `--workload-type latency-bench` 在 `cpuBusy >= 35%` 即退避防噪声）-> `QUEUED`；
  2. **`WAIT_GPU`**：无单卡或多卡满足有效剩余显存（叠加 `<120s` 软租约防并发撞卡）-> `QUEUED`（触发 Stage 2 CPU 侧并行预备）；
  3. **`MULTI_GPU_SHARDED`**：`--shards >= 2`（如 `R10` 3 种子、多路消融、多数据配方）且 $\ge 2$ 张卡余量够跑（哪怕每卡有外部轻度占用），按空闲综合分选前 $P$ 张卡 **1 卡 1 片同时齐跑**；
  4. **`MULTI_GPU_DDP`**：`--ddp-capable true` 单重任务分配多卡并动态探测空闲 `MASTER_PORT`；
  5. **`SINGLE_GPU_PINNED`**：单任务精准绑定综合空闲分最高单卡；
  6. **`CPU_ONLY_APPROVED`**：无 NVIDIA GPU 时零报错降级纯 CPU 并自动计算安全线程数（预留 `>=2` 核）。
- **零误杀 `cleanup-sweep`**：通过 `run-managed` 注入 `EUREKA_SWARM_WORKSPACE_HASH` 登记 `pidRegistry`，终止前二次核验进程命令行确属本工作区 `work/`（100% 杜绝误杀外部 Python 进程），复核端口与显存释放，按 `topic / final` 清空中间大缓存并落盘 `<=42` 行 `work/plan/schedule/cleanup-report.md`。

---

## 二、`R0` 脏 `RAW` 数据探查标准化与 `R01~R10` 四模态跨轮数据迭代

1. **`R0` 脏数据体检与 `base_pipeline` 10ms 防偷窥金丝雀**：
   - 对全 CS 六类原始输入（表格/时序、文本/代码/AST、系统 Trace、图/组合/形式化、多模态、MSR/实证）做只读异常与 Exact+MinHash/pHash 近重复簇扫描，产出 `<=80` 行 `work/data/DATA_PROFILE.md`；
   - 切分前仅隔离无法解析的物理死记录，按簇/时间轴/仓库实体隔离生成 `splits/{train,dev,test}`，在 `DATA_MANIFEST.json` 锁死 `canonicalTestCount` 与 `canonicalTestIdsSha256`；
   - 在 `work/framework/loader/base_pipeline.*`（避开 `*_v0` 垃圾文件名拦截）实现仅接收 `splits/train` 的 `fit_transform_train` 与由 `loader/` 物理剥离测试真值标签的 `transform_eval`，`--smoke` 自动运行 **10ms 单样本等价性断言**阻断偷算测试 Batch 均值方差/IDF（`BATCH_STAT_LEAKAGE_DETECTED`）。
2. **`R01~R10` 第四模态 `data-pipeline` 与反删难例硬锁**：
   - `baselineLocked === true` 全量只读锁死 `work/data/**` 与 `work/framework/{evaluator,loader}/**`；`layout-check` 与 `memory record-round` 硬校验 **`n_test === canonicalTestCount`**（`TEST_SAMPLE_COUNT_MISMATCH` / `TEST_IDS_TAMPERED`），滑窗/分块变换须按 `parent_id` 聚合回原始测试实体，严禁删减哪怕 1 条测试难例；
   - 方法模态扩充为 `code-plugin | data-pipeline | config-override | source-patch`，开放 `data-cleaning`、`data-resampling`、`data-representation` 三大位点纳入 3 轮换轨与五通道查重；`manifest.json` 解耦算法 `entryPoint` 与数据 `dataPipeline`（`dataParent`），几 KB 配方入 `methods/rXX/data_pipeline.*` 永久封存，大缓存入 `experiments/<T>/rXX/artifacts/processed-data/`（零软链，凭 `CACHE_RECEIPT.json` 直读复用与 GC 后确定性惰性重算）。

---

## 三、`@res-synthesizer` 极简瘦身与「论文素材弹药包 `work/deliverables/paper-kit/`」

砍掉空泛的独立 `Introduction` 与 `Related Work` 章节撰写，标准课题统一交付四大组件（负结果/反例同构交付并展开五要素；单交综述/数据集/复核报告保留轻量兼容路由）：
1. **`paper-kit/code/`**：消除跨轮 `../rXX` 引用与软链接，展平打包胜出算法 `method/`、胜出数据管线 `data_pipeline/`、统一评测底座 `framework/`、依赖锁、`${CUDA_VISIBLE_DEVICES:-0}` 一键 `reproduce.{sh,ps1}` 及 `mount` 模式下的 `clean.patch`；
2. **`paper-kit/results/`**：双格式（`.csv/.json` + `.md`）零误差对齐的 `main_comparison`、`ablation_study`、`data_pipeline_variants`（若有跨轮数据迭代）、`boundary_and_overhead` 与多模态核验高清图表 `figures/`；
3. **`paper-kit/method_and_experiments_draft.md`**：仅写 **Part 1 方法描述**（问题形式化与符号表、数据-算法协同流程、核心模块公式与完整 Algorithm 伪代码）+ **Part 2 实验设置、结果分析与核心结论**（引用 `DATA_PROFILE.md` 与 `resource-state.json -> hardwareSummary`，写清主表/消融/数据变体/极端边界分析，并强制包含**支撑依据、适用条件与成立边界、未决问题**三要素）；
4. **`paper-kit/MANIFEST.md` & `refs.bib`**：主张—图表—复跑命令—`raw/metrics.json` `1:1` 审计映射单与真实核验引文库。

---

## 四、v1.2 跨车道锁定 CLI 契约速查

```bash
# 1. 物理资源管家与环境清道夫 CLI
node "<plugin-root>/hooks/resource-steward-cli.mjs" probe [--cwd <dir>] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" allocate [--topic <T>] [--round <r>] [--shards <k>] [--min-vram-gb <num>] [--min-ram-gb <num>] [--min-disk-gb <num>] [--ddp-capable <true|false>] [--workload-type <general|latency-bench>] [--auto-gc <true|false>] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" run-managed --topic <T> --round <r> [--lease-id <id>] -- <cmd> ...
node "<plugin-root>/hooks/resource-steward-cli.mjs" release [--lease-id <id>|--pid <pid>] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" gc [--target-free-gb <num>] [--max-tier <1|2|3>] [--topic <T>] [--dry-run] [--json]
node "<plugin-root>/hooks/resource-steward-cli.mjs" cleanup-sweep --scope <topic|final> [--topic <T>] [--session <convId>] [--dry-run] [--json]

# 2. 四模态双轴记忆、反删难例巡检与 paper-kit 纯度门禁 CLI
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init [--mode auto|greenfield|mount|fast-track] [--domain <cs-domain>] [--preset lite|standard|full] [--rounds-per-topic 10]
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check [--strict] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory lock-baselines --topic <T> [--canonical-test-count <int>] [--canonical-test-ids-sha256 <hex>] --baselines '<json>' [--skipped '<json>'] [--oracle-headroom <num>]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round --topic <T> --round <1..10> --parent <R0|rXX> [--data-parent <R0|rXX>] --site "<site>" [--modality <code-plugin|data-pipeline|config-override|source-patch>] [--kind <explore|lean-down|ablation|stress|scaling|multiseed>] --beat-sota <true|false> --metrics '<json>'
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--topic <T>] [--deliverables] [--json]
```
