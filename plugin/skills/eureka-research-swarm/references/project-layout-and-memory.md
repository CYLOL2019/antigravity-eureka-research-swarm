# 四象限标准科研目录、脏数据基线、四模态方法包与 AI 快查记忆手册（Project Layout & Memory · v1.2）

本手册定义 Eureka Research Swarm v1.2 的**开局第 0 步标准化目录契约**、**`greenfield / mount / fast-track` 三模式建项**、**`R0` 脏数据体检（`DATA_PROFILE.md`）与 `R01~R10` 四模态「算法×数据」正交演进**、**`Round-Seal` 永久只读封存**，以及 **AI 毫秒级结构化记忆 CLI（`memory`）**。
*（路径约定：下方命令中的 `<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、四象限标准科研项目目录树（兼容全 CS 六大方向 · v1.2）

针对多轮迭代常见的“满地 `run_v2_final.py`、原始脏数据未经探查直接喂模型、每轮复制几十 GB 预处理缓存撑爆磁盘、终稿散落各处难以复跑”乱象，开局第 0 步通过 `project-init` 一次性定死 **4 个物理隔离象限**：

```text
<workspace>/
├── PROJECT_STRUCTURE.md                    # [开局自动生成 <=55行] 目录一页导航地图（mount 模式下移入 work/ 内防污染原仓）
├── .gitignore                              # [greenfield 自动生成] 忽略大体积原始数据/权重/processed-data 缓存/构建沙箱
│
├── .eureka-research-swarm/                 # 【象限 1：AI 隐身控制与毫秒级快查记忆区（对人类视野零污染）】
│   ├── project.json                        # 项目元配置：mode, domain, baselineLocked, mountedReadOnlyPaths[], sealedPaths[]
│   ├── ownership.json                      # 13+1 角色零信任写权限沙箱矩阵（开局第 1 秒即刻生效）
│   ├── resource-state.json                 # [v1.2] 真实硬件规格 hardwareSummary、GPU 显存软租约 gpuLeases、受管进程 pidRegistry
│   ├── budget.json / ledger.jsonl / cache-index.json
│   ├── custom-skills/                      # role-foundry 按需动态铸造的 ext-<slug>/SKILL.md
│   └── memory/                             # 【AI 极速查询结构化记忆库 (<5ms)】
│       ├── portfolio.json                  # 候选课题队列、共享评测底座契约与跨课题认知遗产
│       └── topics/<T1..Tk>/                # 与 work/topics/<T1..Tk>/ 一一对应
│           ├── baselines.json              # R0 开源 SOTA 实测分数、仓库 URL+Commit、canonicalTestCount 与 Oracle 净空间
│           ├── rounds.jsonl                # R01~R10 每轮 1 行结构化记录（modality, site, parent, dataParent, 指标与排错）
│           └── blackboard.json             # O(1) 实时快照（champion 含 roundId + dataParent 双指针、siteTracker、evidenceChecklist）
│
└── work/                                   # 【科研核心工作区】
    ├── PORTFOLIO.md                        # [人读 <=80行，仅多课题模式生成] 候选课题全局进度与切换概览
    ├── data/                               # 【象限 2a：数据集、脏数据体检与切分层（R0 锁定后整目录只读！）】
    │   ├── DATA_PROFILE.md                 # [v1.2 人读 <=80行，零机器黑话] R0 原始脏数据异常清单、去同源切分依据与探索痛点
    │   ├── DATA_MANIFEST.json              # [强校验] canonicalTestCount、canonicalTestIdsSha256、切分哈希与防窥探声明
    │   ├── raw/                            # [R0 后只读锁死] 原始数据集 / 负载轨迹 / 基准程序包（mount 模式下仅存指针不拷贝）
    │   ├── splits/{train,dev,test}/        # [R0 后只读锁死] 防同源污染物理切分（test 样本数恒定为 canonicalTestCount！）
    │   └── smoke/                          # [R0 后只读锁死] 1%~5% 极小冒烟子集（供 <=15 分钟基线验活与 10ms 防泄漏金丝雀自检）
    │
    ├── literature/                         # 【象限 2b：文献溯源、顶会评测行规与查重后台底稿（@res-librarian 独占写）】
    │   ├── eval-conventions.md             # 1+2+1 顶会原文/AE源码提取的评测指标、公平约束与必画剖析图表清单
    │   ├── open-sota-catalog.md            # 开源 SOTA 筛选台账（入选官方仓 URL+Commit，及闭源/15分钟跑不通淘汰原因）
    │   └── novelty-<T>.md                  # 五通道去黑话查重检索底稿（留在 literature/，绝不混入 topics/ 纯净人类报告区）
    │
    ├── framework/                          # 【象限 2c：跨课题共享评测底座（T1..Tk 零成本共用，避免重复搭台）】
    │   ├── interfaces/                     # 统一算法插件（MethodPlugin）与数据管线插件（DataPipelinePlugin）接口契约
    │   ├── loader/                         # [R0 后只读锁死] 确定性加载器 + base_pipeline.*（v0 零泄漏基础管线，禁命 *_v0！）
    │   ├── evaluator/                      # [R0 后只读锁死] 铁面裁判脚本（强验预测长度 === canonicalTestCount）
    │   └── diagnostics/                    # 开发集瓶颈拆解与 Oracle 上界探针（硬锁仅读 splits/dev 与 smoke，禁方法导入）
    │
    ├── baselines/                          # 【象限 2d：官方开源 SOTA 基线仓（R0 校准后整目录只读锁死！）】
    │   └── <slug>/                         # 如 lru-default/、s3fifo/（与 experiments/baselines/<slug>/raw/ 1:1 对称，必含 UPSTREAM_LOCK.json）
    │
    ├── plan/                               # 内部规划蓝图与调度账单（problem-sheet / method-protocol / evolution / schedule/cleanup-report.md）
    │
    ├── topics/                             # 【象限 3：多课题主干区（纯干货人类报告 + 10 轮只读封存 <=5MB 轻量代码与数据配方）】
    │   └── <T>/                            # 如 T1/、T2/（切换课题物理分夹，绝不覆盖前序课题）
    │       ├── TOPIC.md                    # [人读 <=100行，零机器黑话] 课题过程总览简报
    │       ├── rounds/                     # [人读 <=100行/篇，零机器黑话] round-01.md .. round-10.md 单轮纯干货简报
    │       └── methods/r01..r10/           # [四模态算法与数据配方源码区] manifest.json + plugin.* / data_pipeline.* + config.json
    │
    ├── experiments/                        # 【象限 4：重型运行产物与独立审计区（与源码和人类报告彻底分离）】
    │   ├── baselines/<slug>/raw/           # [内核只增锁] R0 开源 SOTA 本地实测原始 metrics.json
    │   └── <T>/r01..r10/
    │       ├── raw/metrics.json            # [内核只增锁] 永久记录原始指标、n_test、test_ids_sha256 与 dataLineage 血统摘要
    │       ├── figures/                    # 高清论文图表
    │       └── artifacts/                  # 权重、sandbox/ 与 processed-data/ 重型派生缓存（授权 resource-steward-cli 按需回收！）
    ├── reviews/ & repro-reports/           # 双向内核硬隔离：仅 @res-reviewer 可写 reviews/；仅 @fw-reproducer 可写 repro-reports/
    ├── extensions/                         # 动态铸造特种角色独占沙箱（work/extensions/ext-<slug>/）
    └── deliverables/paper-kit/             # [v1.2 标准终局交付包] {code/, results/, method_and_experiments_draft.md, MANIFEST.md, refs.bib}
```

---

## 二、三种工作区建项模式：`greenfield` vs. `mount` 原位只读挂载 vs. `fast-track`

| 模式枚举 (`--mode`) | 触发条件 (`auto` 自动探测) | 核心工程行为与防破坏保证 |
| :--- | :--- | :--- |
| **`greenfield`**<br>*(从零建项)* | 空工作区或仅含提示词文档 | 生成完整四象限目录骨架、`work/data/DATA_PROFILE.md` 初始骨架、根目录 `PROJECT_STRUCTURE.md`（`<=55` 行）与科研 `.gitignore`（自动忽略权重与 `.parquet/.arrow/.npy/.npz/.h5/.lmdb` 大缓存）。 |
| **`mount`**<br>*(既有数据/代码无损挂载)* | 检测到工作区已有 `./data/`、`./datasets/`、`./src/`、`./lib/` 或现存源码 | 1. **原位零拷贝只读锁**：自动将用户原有路径写入 `project.json -> mountedReadOnlyPaths[]`，`PreToolUse` 内核钩子与 `resource-steward-cli.mjs` 七重禁删白名单无条件保护原仓；几十 GB 数据零复制，仅在 `work/data/` 写体检简报与切分索引。<br>2. **原仓补丁沙箱演进**：严禁直接改 `../src/`！每轮 `methods/rXX/` 仅存 `source-patch`（`patch.diff` + `config.json`），在 `artifacts/sandbox/` 构建评测，终局向 `paper-kit/code/clean.patch` 导出干净补丁。<br>3. **根目录零污染**：导航地图改放 `work/PROJECT_STRUCTURE.md`。 |
| **`fast-track`**<br>*(免实验快速通道)* | 纯综述（交付物 ①）或纯数据集整理（交付物 ⑤） | 自动裁剪掉 `framework/`、`baselines/`、`topics/*/methods/`、`experiments/`、`repro-reports/`，保持极简清爽。 |

---

## 三、四模态「算法轴 × 数据轴」正交方法包与反删难例硬锁（v1.2 核心机制）

### 1. 四模态轻量方法包契约（`work/topics/<T>/methods/rXX/manifest.json`）
v1.2 将方法模态扩充为 **`code-plugin | data-pipeline | config-override | source-patch`**，并在 `manifest.json` 中解耦**算法入口（`entryPoint`）**与**数据管线入口（`dataPipeline` + `dataParent`）**：

```json
{
  "topic": "T1",
  "round": "r02",
  "parent": "r01",
  "dataParent": "r02",
  "modality": "data-pipeline",
  "site": "data-cleaning",
  "entryPoint": "../r01/plugin.py",
  "dataPipeline": "./data_pipeline.py",
  "configFile": "./config.json",
  "selectionRationale": "Prune top-8% OOF noisy labels on splits/train only; keep dev/test untouched",
  "summary": "Train-only label denoising + robust quantile transform on top of R01 model"
}
```

| 科研演进场景 | `modality` | `entryPoint`（算法轴） | `dataPipeline`（数据轴） | `dataParent` | 零冗余与单变量科学严谨性 |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **1. 纯算法创新轮**（如 `R01`） | `code-plugin` | `./plugin.py` *(新写)* | `"v0"` *(共用 `base_pipeline`)* | `"R0"` | 与开源 SOTA 同享标准 `v0` 数据管线 |
| **2. 纯数据处理创新轮**（如 `R02`） | **`data-pipeline`** | `"../r01/plugin.py"` *(零复制复用)* | `./data_pipeline.py` *(新写)* | `"r02"` | **严格锁死算法不变！** 涨掉点 100% 归因于新数据管线 |
| **3. 继承最优数据继续改算法**（如 `R03`） | `code-plugin` | `./plugin.py` *(新写)* | `"../r02/data_pipeline.py"` *(零复制继承)* | `"r02"` | 无需复制 `data_pipeline.py`，跨封存目录安全引用 |
| **4. 剥离消融 / 正交合体 / 三种子统测** | `config-override` | `"../r05/plugin.py"` *(零复制)* | `"v0"` *(消融剥离数据)* 或 `"../r02/..."` | `"R0"` / `"r02"` | 仅放 `manifest.json + config.json`，一键产出模块与数据变体消融表 |

- **零软链 `dataFingerprint` 缓存复用与惰性重算**：工作区内严禁创建任何软链接或 NTFS Junction（`SYMLINK_FORBIDDEN_IN_WORKSPACE`）。几 KB 的配方脚本 `methods/rXX/data_pipeline.*` 随 `Round-Seal` 永久保留，轻量血统 `dataLineage` 写入 `raw/metrics.json`；重型张量缓存写入 `experiments/<T>/rXX/artifacts/processed-data/` 并落盘 1KB `CACHE_RECEIPT.json`（命中同指纹时跨目录只读流式秒开；即使被资源管家 `gc` 回收，后续也可由封存配方脚本确定性重算恢复）。

### 2. 四把优先于 `ownership.json` 的内核动态只读锁（`lib-swarm-scope.mjs`）
1. **`mountedReadOnlyPaths[]` 原位保护锁**：无条件拒绝修改用户原有本地数据与原仓源码。
2. **`baselineLocked: true` 全量数据与裁判锁**：`R0` 调用 `memory lock-baselines` 后，内核将**整棵 `work/data/**`（含 `raw/`、`splits/`、`smoke/`、`DATA_PROFILE.md`、`DATA_MANIFEST.json`）**、`work/framework/{evaluator,loader}/**` 及已锁定 `work/baselines/<slug>/**` 全部锁死只读！
3. **`Round-Seal` 历史轮次永久封存锁（`sealedPaths[]`）**：每次 `memory record-round` 自动将 `work/topics/<T>/methods/r<k>` 永久只读封存（切课题同步封存 `work/topics/T1`）。
4. **`experiments/**/raw/**` 只增锁**：仅允许 `@res-specialist` 新建或 `Append: true` 追加，严禁覆写篡改。

### 3. 10 毫秒 `layout-check [--strict]` 七大洁癖与防作弊巡检红线
自动拦截：① `work/baselines/<slug>/` 缺失含真实开源 `repoUrl`+`commit` 的 `UPSTREAM_LOCK.json`；② 出现 `*_v0`、`*_v2`、`*_final`、`*_backup`、`*_copy`、`tmp_*` 等垃圾命名（因此标准基线管线必须命名为 `base_pipeline.*` 而非 `pipeline_v0.*`！）；③ 工作区内存在任何软链接/Junction（`SYMLINK_FORBIDDEN_IN_WORKSPACE`）；④ `work/topics/` 混入 `>5MB` 文件或权重文件；⑤ `methods/`（含 `data_pipeline.*`）或 `diagnostics/` 偷读 `splits/test`（`TEST_SPLIT_SNOOPING`）；⑥ `baselineLocked`（非 `fast-track`）时缺失超行 `work/data/DATA_PROFILE.md`（`MISSING_DATA_PROFILE`）；⑦ **`n_test !== canonicalTestCount` 或 `test_ids_sha256` 篡改（`TEST_SAMPLE_COUNT_MISMATCH` / `TEST_IDS_TAMPERED`，硬件级堵死“删测试集难样本刷高分”）**！

---

## 四、AI 毫秒级结构化记忆 CLI 速查表（`research-ledger-cli.mjs`）

### 1. 开局建项、巡检与记忆写入命令
```bash
# 1) 开局一键创建四象限目录、DATA_PROFILE.md 骨架、ownership.json 与初始记忆库
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <ai-ml|systems-net|se-pl|sec-privacy|theory-algo|hci-empirical> \
  --preset <lite|standard|full> --rounds-per-topic 10 [--mount-paths "data,src"] --topic "T1" --title "<课题标题>" [--json]

# 2) 工作区整洁度、反软链、测试样本数守恒与反测试集窥探巡检
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check [--strict] [--json]

# 3) 注册候选课题池（如 T2、T3）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory add-topic \
  --topic "T2" --title "<备选课题名>" [--shared-harness "default"] [--bottleneck-target "<主攻瓶颈>"] [--json]

# 4) R0 脏数据体检与开源 SOTA 校准完成后，锁死测试集样本数不变量、数据目录与裁判只读锁
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory lock-baselines \
  --topic "T1" --canonical-test-count <int> --canonical-test-ids-sha256 "<hex>" \
  --baselines '[{"slug":"lru-default","role":"anchor","repoUrl":"https://github.com/cachebench/lru-ref","commit":"1122aabb","primary":0.62},{"slug":"s3fifo","role":"open-sota","repoUrl":"https://github.com/Thesys-lab/S3-FIFO","commit":"9988ccdd","primary":0.74}]' \
  [--skipped '[{"name":"ClosedPaper24","reason":"No official open-source repository"}]'] [--oracle-headroom 0.15] [--json]

# 5) R01~R10 单轮评审通过后记入记忆库（强验 n_test === canonicalTestCount，维护 champion.dataParent 并触发 Round-Seal！）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round \
  --topic "T1" --round <1..10> --parent <R0|rXX> [--data-parent <R0|rXX>] --site "<算法位点或 data-{cleaning,resampling,representation}>" \
  --modality <code-plugin|data-pipeline|config-override|source-patch> \
  --kind <explore|lean-down|ablation|stress|scaling|multiseed> \
  --beat-sota <true|false> --metrics '{"primary":0.79,"n_test":12700,"latencyMs":1.2}' \
  --summary "<一句话机理结论>" [--dead-end "<若失败写清证伪原因入黑名单>"] [--json]

# 6) 满 10 轮二元裁决（未满 10 轮且 early-reason=NONE 硬拦截；PIVOTED_AFTER_10 封存 T1 并衔接 cleanup-sweep --scope topic）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory conclude-topic \
  --topic "T1" --repro-passed <true|false> --novelty-clear <true|false> \
  [--early-reason <NONE|ORACLE_NO_HEADROOM|ALL_MECHANISMS_COLLIDED|MISSING_REQUIRED_HARDWARE>] [--json]
```

### 2. 五条 `<5ms` AI 快查指令（`memory query`）

| 子命令 | 典型调用方与时机 | 返回内容（约 `300~500 tokens` 高信噪比载荷） |
| :--- | :--- | :--- |
| `memory query brief [--topic T1]` | **每轮开局必调**（`evolver` / `methodologist` / `specialist`） | 当前轮次与轨道、最强开源 SOTA vs `champion`（含最优算法与 `dataParent` 双指针）、满 3 轮 `EXHAUSTED` 位点警告、失败黑名单与推荐动作 |
| `memory query best [--topic T1]` | `specialist` 跨轮开发 / `reproducer` 盲测 / `synthesizer` 打包 | 当前 `champion` 的精确 `roundId`、`./methods/rXX` 算法路径、`dataParent` 数据管线路径与复跑配置（防断链或误在劣化轮上改代码） |
| `memory query blacklist [--topic T1] [--all-topics]` | `methodologist` / `evolver` 换位点或切 `T2` 时 | 本课题及全部前序归档课题的 `deadEndBlacklist[]` 与 `skippedBaselines[]` |
| `memory query matrix [--topic T1]` | `synthesizer` 生成 `paper-kit/results/` / `reviewer` 核账 | `全部开源 SOTA + R01..R10` 全指标浮点矩阵、`modality`、`site`、`dataParent` 与 `raw/metrics.json` 路径 |
| `memory query checklist [--topic T1]` | 提前破 SOTA 后 `R05~R10` 编排与结题前自检 | 顶会实锤五件套（`leanDown`、`ablation`、`stress`、`scaling`、`multiseed`）完成状态与缺口提示 |
