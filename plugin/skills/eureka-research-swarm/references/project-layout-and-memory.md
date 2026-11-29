# 四象限标准科研目录、原位挂载、三模态方法包与 AI 快查记忆手册（Project Layout & Memory）

本手册定义 Eureka Research Swarm v1.1 的**开局第 0 步标准化目录契约**、**`greenfield / mount / fast-track` 三模式建项**、**10 轮代码防混乱与 `Round-Seal` 永久只读封存**，以及 **AI 毫秒级结构化记忆 CLI（`memory`）**。
*（路径约定：下方命令中的 `<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、四象限标准科研项目目录树（兼容全 CS 六大方向）

针对多轮迭代最常见的“满地 `run_v2_final.py`、数据与代码混放、第 7 轮改坏第 3 轮已跑通代码导致无法回退、复制十份重复仓库”乱象，开局第 0 步通过 `project-init` 一次性定死 **4 个物理隔离象限**：

```text
<workspace>/
├── PROJECT_STRUCTURE.md                    # [开局自动生成 <=55行] 目录一页导航地图（mount 模式下移入 work/ 内防污染原仓）
├── .gitignore                              # [greenfield 自动生成] 忽略大体积原始数据/权重/构建缓存，保留源码/配置/报告/记忆
│
├── .eureka-research-swarm/                 # 【象限 1：AI 隐身控制与毫秒级快查记忆区（对人类视野零污染）】
│   ├── project.json                        # 项目元配置：mode, domain, baselineLocked, mountedReadOnlyPaths[], sealedPaths[]
│   ├── ownership.json                      # 13+1 角色零信任写权限沙箱矩阵（开局第 1 秒即刻生效）
│   ├── budget.json / ledger.jsonl / cache-index.json
│   ├── custom-skills/                      # role-foundry 按需动态铸造的 ext-<slug>/SKILL.md
│   └── memory/                             # 【AI 极速查询结构化记忆库 (<5ms)】
│       ├── portfolio.json                  # 候选课题队列、共享评测底座契约与跨课题认知遗产
│       └── topics/<T1..Tk>/                # 与 work/topics/<T1..Tk>/ 一一对应
│           ├── baselines.json              # R0 开源 SOTA 实测分数、仓库 URL+Commit、skippedBaselines、Oracle 净空间
│           ├── rounds.jsonl                # R01~R10 每轮 1 行全量结构化记录（超参、代码指针、分桶误差、排错过程）
│           └── blackboard.json             # O(1) 实时作战快照（champion 最优轮、siteTracker、deadEndBlacklist、evidenceChecklist）
│
└── work/                                   # 【科研核心工作区】
    ├── PORTFOLIO.md                        # [人读 <=80行，仅多课题模式生成] 候选课题全局进度与切换概览
    ├── data/                               # 【象限 2a：数据集与切分层（原始数据只读，train/dev/test 物理硬隔离）】
    │   ├── DATA_MANIFEST.json              # 数据校验哈希、外部只读挂载源指针、切分比例与防窥探路径声明
    │   ├── raw/                            # [R0 后只读锁死] 原始数据集 / 负载轨迹 / 基准程序包（mount 模式下仅存指针不拷贝）
    │   ├── splits/                         # [R0 后只读锁死] 严格隔离的 train / dev（开发与瓶颈诊断专用） / test 切片或索引
    │   └── smoke/                          # 1%~5% 极小冒烟子集（供 <=15 分钟开源基线验活与新方法冒烟门禁）
    │
    ├── literature/                         # 【象限 2b：文献溯源、顶会评测行规与查重后台底稿（@res-librarian 独占写）】
    │   ├── eval-conventions.md             # 1+2+1 顶会原文/AE源码提取的评测指标、公平约束与必画剖析图表清单
    │   ├── open-sota-catalog.md            # 开源 SOTA 筛选台账（入选官方仓 URL+Commit，及闭源/15分钟跑不通淘汰原因）
    │   └── novelty-<T>.md                  # 五通道去黑话查重检索底稿（留在 literature/，绝不混入 topics/ 纯净人类报告区）
    │
    ├── framework/                          # 【象限 2c：跨课题共享评测底座（T1..Tk 零成本共用，避免重复搭台）】
    │   ├── interfaces/                     # 统一方法插件接口（MethodPlugin）与标准评测入口
    │   ├── loader/                         # [R0 后只读锁死] 固定随机种子的数据与负载加载器
    │   ├── evaluator/                      # [R0 后只读锁死] 铁面裁判脚本（统一算分与开销统计，严禁后续轮次修改！）
    │   └── diagnostics/                    # 开发集瓶颈拆解与 Oracle 上界探针（硬锁仅读 splits/dev 与 smoke，严禁方法导入）
    │
    ├── baselines/                          # 【象限 2d：官方开源 SOTA 基线仓（R0 校准后整目录只读锁死！）】
    │   └── <slug>/                         # 如 lru-default/、s3fifo/（与 experiments/baselines/<slug>/raw/ 1:1 对称，必含 UPSTREAM_LOCK.json）
    │
    ├── plan/                               # 内部规划蓝图与调度单（problem-sheet / method-protocol / evolution / schedule）
    │
    ├── topics/                             # 【象限 3：多课题主干区（纯干货人类报告 + 10 轮只读封存轻量方法代码）】
    │   └── <T>/                            # 如 T1/、T2/（切换课题物理分夹，绝不覆盖前序课题）
    │       ├── TOPIC.md                    # [人读 <=100行，零机器黑话] 课题总报告（直通论文五大核心章节）
    │       ├── rounds/                     # [人读 <=100行/篇，零机器黑话] round-01.md .. round-10.md 单轮纯干货简报
    │       └── methods/                    # [10 轮模块化方法代码区] r01/ .. r10/，每轮记账即触发 Round-Seal 永久只读封存！
    │
    ├── experiments/                        # 【象限 4：重型运行产物与独立审计区（与源码和人类报告彻底分离）】
    │   ├── baselines/<slug>/raw/           # [内核只增锁] R0 开源 SOTA 本地实测原始 metrics.json
    │   └── <T>/r01..r10/{raw,figures,artifacts}/ # raw/ 只增防篡改；figures/ 论文图表；artifacts/ 权重与编译沙箱（入 .gitignore）
    ├── reviews/ & repro-reports/           # 双向内核硬隔离：仅 @res-reviewer 可写 reviews/；仅 @fw-reproducer 可写 repro-reports/
    ├── extensions/                         # 动态铸造特种角色独占沙箱（work/extensions/ext-<slug>/）
    └── deliverables/                       # 终局交付包：完整论文初稿 / 结题报告 / 最优轮可复现代码包或干净补丁
```

---

## 二、三种工作区建项模式：`greenfield` vs. `mount` 原位只读挂载 vs. `fast-track`

| 模式枚举 (`--mode`) | 触发条件 (`auto` 自动探测) | 核心工程行为与防破坏保证 |
| :--- | :--- | :--- |
| **`greenfield`**<br>*(从零建项)* | 空工作区或仅含提示词文档 | 生成完整四象限目录骨架、根目录 `PROJECT_STRUCTURE.md`（`<=55` 行）与科研 `.gitignore`。 |
| **`mount`**<br>*(既有数据/代码无损挂载)* | 检测到工作区已有 `./data/`、`./datasets/`、`./src/`、`./lib/` 或现存业务/科研源码 | 1. **原位零拷贝只读锁**：自动将用户原有路径写入 `project.json -> mountedReadOnlyPaths[]`，`PreToolUse` 内核钩子无条件拦截任何角色的移动、改名、删除或覆写；几十 GB 数据零复制，仅在 `work/data/splits/` 写轻量切分索引。<br>2. **原仓补丁沙箱演进**：严禁直接改 `../src/`！每轮 `methods/rXX/` 仅存 `source-patch`（`patch.diff` 或 `overlay/` + `config.json`），在 `work/experiments/<T>/rXX/artifacts/sandbox/` 构建评测，终审通过后向 `work/deliverables/` 导出干净补丁。<br>3. **根目录零污染**：导航地图改放 `work/PROJECT_STRUCTURE.md`。 |
| **`fast-track`**<br>*(免实验快速通道)* | 纯综述（交付物 ①）或纯数据集整理（交付物 ⑤） | 自动裁剪掉 `framework/`、`baselines/`、`topics/*/methods/`、`experiments/`、`repro-reports/`，保持极简清爽。 |

---

## 三、保证「10 轮代码绝不混乱、不覆盖、不复制十份全库」的四大硬核机制

### 1. 三模态轻量方法包契约（`work/topics/<T>/methods/rXX/manifest.json`）
每个 `methods/rXX/` 目录必须包含 `manifest.json`，按本轮科研任务选用三种零冗余封装模态之一：
```json
{
  "topic": "T1",
  "round": "r06",
  "parent": "r04",
  "modality": "config-override",
  "entryPoint": "../r04/plugin.py",
  "configFile": "./config.json",
  "site": "eviction-admission-gate",
  "summary": "Ablation: disable variance gate on R04 champion"
}
```
- **`code-plugin`（前期新机制探索轮，典型 `R01~R05`）**：仅编写实现统一 `MethodPlugin` 接口的 `1~3` 个核心算法文件，公共加载与评测逻辑一律从 `work/framework/` 导入，绝不复制底座代码。
- **`config-override`（后期剥离消融、极端压测、超参缩放与 `R10` 三种子统测轮）**：**100% 零代码复制！** 目录内仅放 `manifest.json` + `config.json`，`entryPoint` 直接指向已只读封存的最优轮源码（如 `../r04/plugin.py`），靠配置开关驱动实验。
- **`source-patch`（`mount` 模式原仓改造轮）**：仅存 KB 级 `patch.diff`（或 `overlay/`）+ `config.json`。

### 2. 四把优先于 `ownership.json` 的内核动态只读锁（`lib-swarm-scope.mjs`）
1. **`mountedReadOnlyPaths[]` 原位保护锁**：对全体角色硬拦截修改用户原有本地数据与原仓源码。
2. **`baselineLocked: true` 裁判与基线锁**：`R0` 调用 `memory lock-baselines` 后，内核立即将 `work/framework/{evaluator,loader}/**`、`work/data/{raw,splits}/**` 与已锁定 `work/baselines/<slug>/**` 转为只读（仅 `OVERLAP_ADDED_BASELINE` 时允许新增未锁定的新开源基线子目录），彻底杜绝“偷改裁判凑涨点”。
3. **`Round-Seal` 历史轮次永久封存锁（`sealedPaths[]`）**：单轮运行前排错（`<=3` 次）只在当前未封存的 `methods/r<k>/` 原地收敛（禁建 `plugin_fix2.py`）；**一旦调用 `memory record-round`，CLI 自动将 `work/topics/<T>/methods/r<k>` 加入 `sealedPaths[]` 永久锁死只读**。哪怕 `R06~R07` 掉点，`R08` 基于 `R05`（`--parent r05`）开发时，`r05/` 保证 100% 原封不动！`conclude-topic` 切课题时同步整包封存 `work/topics/T1`。
4. **`experiments/**/raw/**` 只增锁**：覆盖 `work/experiments/baselines/*/raw/**` 与 `work/experiments/*/*/raw/**`，仅允许 `@res-specialist` 新建或 `Append: true` 追加，严禁覆写篡改。

### 3. 10 毫秒 `layout-check [--strict]` 洁癖巡检红线
自动拦截以下四类违规：① `work/baselines/<slug>/` 缺失含非空开源 `repoUrl` + `commit` 的 `UPSTREAM_LOCK.json`；② 根目录、`work/topics/`、`work/framework/` 下出现 `*_v2`、`*_final`、`*_backup`、`*_copy`、`tmp_*` 等垃圾命名；③ `work/topics/` 混入 `>5MB` 大文件或 `.pt/.pth/.ckpt/.bin/.safetensors/.onnx/.gguf` 权重；④ `work/topics/**/methods/` 或 `work/framework/diagnostics/` 硬编码偷读 `splits/test`。

---

## 四、AI 毫秒级结构化记忆 CLI 速查表（`research-ledger-cli.mjs`）

所有机器状态、浮点矩阵与黑名单收口于 `.eureka-research-swarm/memory/`。**第 $k$ 轮 AI 启动时只需调用 `<5ms` 的 `memory query brief`，无需再去重读前 $k-1$ 篇自然语言报告！**

### 1. 开局建项、巡检与记忆写入命令
```bash
# 1) 开局一键创建四象限目录、ownership.json、PROJECT_STRUCTURE.md 与初始记忆库
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <ai-ml|systems-net|se-pl|sec-privacy|theory-algo|hci-empirical> \
  --preset <lite|standard|full> --rounds-per-topic 10 [--mount-paths "data,src"] --topic "T1" --title "<课题标题>" [--json]

# 2) 工作区整洁度、开源基线凭证与反测试集窥探巡检
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check [--strict] [--json]

# 3) 注册候选课题池（如 T2、T3）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory add-topic \
  --topic "T2" --title "<备选课题名>" [--shared-harness "default"] [--bottleneck-target "<主攻瓶颈>"] [--json]

# 4) R0 校准完成后写入开源基线实测矩阵并一键开启 baselineLocked 只读锁
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory lock-baselines \
  --topic "T1" --baselines '[{"slug":"lru-default","role":"anchor","repoUrl":"https://github.com/cachebench/lru-ref","commit":"1122aabb","primary":0.62},{"slug":"s3fifo","role":"open-sota","repoUrl":"https://github.com/Thesys-lab/S3-FIFO","commit":"9988ccdd","primary":0.74}]' \
  [--skipped '[{"name":"ClosedPaper24","reason":"No official open-source repository"}]'] [--oracle-headroom 0.15] [--json]

# 5) R01~R10 单轮评审通过后记入记忆库（自动更新 champion/siteTracker/checklist 并触发 Round-Seal 封存 methods/rXX！）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round \
  --topic "T1" --round <1..10> --parent <R0|rXX> --site "<作用位点名>" \
  --modality <code-plugin|config-override|source-patch> \
  --kind <explore|lean-down|ablation|stress|scaling|multiseed> \
  --beat-sota <true|false> --metrics '{"primary":0.79,"latencyMs":1.2}' \
  --summary "<一句话机理结论>" [--dead-end "<若失败写清证伪原因入黑名单>"] [--json]

# 6) 满 10 轮后二元裁决（未满 10 轮且 early-reason=NONE 时硬拦截；PIVOTED_AFTER_10 自动封存 T1 并零成本激活 T2）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory conclude-topic \
  --topic "T1" --repro-passed <true|false> --novelty-clear <true|false> \
  [--early-reason <NONE|ORACLE_NO_HEADROOM|ALL_MECHANISMS_COLLIDED|MISSING_REQUIRED_HARDWARE>] [--json]
```

### 2. 五条 `<5ms` AI 快查指令（`memory query`）

| 子命令 | 典型调用方与时机 | 返回内容（约 `300~500 tokens` 高信噪比载荷） |
| :--- | :--- | :--- |
| `memory query brief [--topic T1]` | **每轮开局必调**（`evolver` / `methodologist` / `specialist`） | 当前轮次进度与轨道（`explore-sites` vs `paper-evidence`）、最强开源 SOTA vs `champion` 最优轮指针、满 3 轮 `EXHAUSTED` 位点警告、失败黑名单与本轮推荐动作 |
| `memory query best [--topic T1]` | `specialist` 基于最优轮开发 / `reproducer` 盲测 | 当前合法最优轮（`champion`）的精确轮次号、`./methods/rXX` 路径、配置超参与复跑入口（防误在劣化轮上改代码） |
| `memory query blacklist [--topic T1] [--all-topics]` | `methodologist` / `evolver` 设计新机制或切 `T2` 时 | 本课题及全部前序归档课题的 `deadEndBlacklist[]` 与 `skippedBaselines[]`，100% 杜绝重蹈覆辙 |
| `memory query matrix [--topic T1]` | `synthesizer` 制表成稿 / `reviewer` 交叉核账 | `全部开源 SOTA + R01..R10` 全指标精确浮点矩阵与 `raw/metrics.json` 路径，零人工抄表误差 |
| `memory query checklist [--topic T1]` | 提前破 SOTA 后 `R05~R10` 编排与结题前自检 | 顶会实锤五件套（`leanDown`、`ablation`、`stress`、`scaling`、`multiseed`）完成状态与缺口提示 |
