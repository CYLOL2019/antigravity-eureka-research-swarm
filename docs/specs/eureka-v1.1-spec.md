# Eureka Research Swarm v1.1 完整架构与方法论设计规范（Design Specification Archive）

> **版本**：`v1.1.0`  
> **定位**：面向计算机科学全领域（`theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical`）的全自动零信任 `/swarm` 科研系统升级规范。  
> **四大核心演进**：① 开局第 0 步标准化四象限科研目录与原位只读挂载防混乱；② `1+2+1` 顶会源码解剖定裁判 + 纯开源可跑 SOTA 15 分钟冒烟立斩与保瓶颈缩尺校准；③ 固定 10 轮双态势方法迭代制 + 五通道去黑话防撞车审查 + 零成本跨课题切换；④ `<5ms` AI 结构化快查记忆与 `<=100` 行零机器黑话纯干货人类报告物理分离。

---

## 全景工作流：开局定目录 $\rightarrow$ 锁开源基线 $\rightarrow$ 扎实跑满 10 轮 $\rightarrow$ 论文级交付

```mermaid
flowchart TD
    Start["用户输入课题 / 指标 / 本地数据或现有代码"] --> Init["Step 0: project-init 一键建标准化四象限目录<br/>• 空目录 greenfield: 生成标准工作区 + PROJECT_STRUCTURE.md<br/>• 已有数据/代码 mount: 原路径内核只读挂载，零拷贝、零改动原仓<br/>• 纯综述/纯数据集 fast-track: 免实验精简目录直通审稿交付"]
    Init --> R0["R0 地基与诊断轮（不占 10 轮名额）<br/>1. 精读细分顶会 LaTeX/评测源码 -> 搭跨课题共享裁判底座<br/>2. 筛选官方开源 SOTA（15分钟跑不通直接换）-> 本地保瓶颈缩尺实测<br/>3. 锁死裁判脚本与基线只读 + 开发集（dev）瓶颈拆解（严禁碰 test！）"]
    R0 -- "理想上界替换仍无提升空间（ORACLE_NO_HEADROOM）" --> Switch
    R0 -- "存在明确提升空间" --> R1_3["R01 ~ R03：核心机制破局期<br/>（换新机制开跑前必过五通道去黑话查重；100%撞车当场零算力换新思路）"]
    R1_3 --> Fork{"第 3 ~ 5 轮分水岭检查：<br/>是否已在公平约束下稳超全部开源 SOTA？"}
    Fork -- "尚未超越开源 SOTA<br/>【走轨道 A：explore-sites 换位点攻坚轨】" --> TrackA["硬纪律：同一作用位点最多试 3 轮未果即标 EXHAUSTED！<br/>• R04：开发集误差重拆解，揪出顽固瓶颈与指标冲突<br/>• R04~R06：切换第 2/3 个正交作用位点攻关<br/>• R07~R09：跨位点有效模块正交组合冲刺<br/>（中途一旦破开源 SOTA，剩余轮次立即转做核心消融与压测）"]
    Fork -- "已提前超越全部开源 SOTA！<br/>【走轨道 B：paper-evidence 论文实锤拉满轨】" --> TrackB["把剩余 R05/R06 ~ R09 跑成审稿人挑不出刺的完整证据链：<br/>• 开销瘦身轮（lean-down）：砍冗余分支，压低延迟/显存/算力<br/>• 剥离消融轮（ablation，1~2轮）：config-override 零复制产出 Ablation 主表<br/>• 极端压测轮（stress）：高偏斜/长尾OOD/白盒自适应攻击边界图<br/>• 鲁棒缩放轮（scaling）：超参宽区间扫描 + 规模缩放曲线"]
    TrackA --> R10["R10 收官轮：最优完整版 >=3 随机种子终局统测 + @fw-reproducer 盲测复现<br/>（每轮同步更新：AI 毫秒级记忆库 + <=100 行零黑话人类纯干货报告）"]
    TrackB --> R10
    R10 --> Judge{"满 10 轮干净二元裁决 (memory conclude-topic)"}
    Judge -- ">=3 种子稳超全部开源 SOTA + 核心消融闭环 + 无撞车 + 复现一致" --> Done["算通了（SUCCEEDED）<br/>顺读 TOPIC.md + 10 篇单轮干货报告 + memory query matrix，零失真合成论文初稿"]
    Judge -- "满 10 轮试遍多正交位点仍未稳超开源 SOTA" --> Switch["整包只读封存本课题代码与失败黑名单（PIVOTED_AFTER_10）<br/>若有候选课题 T2：100% 零成本复用评测底座与开源 SOTA 分数，开启新 10 轮；<br/>若候选课题全跑完仍未破局：诚实交付高质量技术边界与负结果报告"]
```

---

## 一、开局标准化四象限目录与 10 轮防混乱工程治理

### 1. 标准科研工作区拓扑
```text
<workspace>/
├── PROJECT_STRUCTURE.md                    # [<=55行] 目录导航地图（mount 模式移入 work/PROJECT_STRUCTURE.md）
├── .gitignore                              # [greenfield 生成] 忽略大体积原始数据/权重/构建缓存
├── .eureka-research-swarm/                 # 【象限 1：AI 隐身控制与快查记忆区】
│   ├── project.json                        # mode, domain, baselineLocked, mountedReadOnlyPaths[], sealedPaths[]
│   ├── ownership.json / budget.json / ledger.jsonl / cache-index.json
│   └── memory/{portfolio.json, topics/<T>/{baselines.json, rounds.jsonl, blackboard.json}}
└── work/
    ├── PORTFOLIO.md                        # [人读 <=80行，多课题模式] 全局进度与切换概览
    ├── data/{DATA_MANIFEST.json,raw,splits,smoke}   # 【象限 2a：数据集与隔离切分】
    ├── literature/{eval-conventions.md,open-sota-catalog.md,novelty-<T>.md,refs.bib} # 【象限 2b】
    ├── framework/{interfaces,loader,evaluator,diagnostics}                           # 【象限 2c】
    ├── baselines/<slug>/UPSTREAM_LOCK.json                                           # 【象限 2d】
    ├── plan/                                                                         # 内部协议与排期单
    ├── topics/<T>/{TOPIC.md, rounds/round-01..10.md, methods/r01..r10/}              # 【象限 3：主干区】
    ├── experiments/{baselines/<slug>/raw/, <T>/r01..r10/{raw,figures,artifacts}/}    # 【象限 4a：重型产物】
    └── {reviews, repro-reports, extensions, deliverables}/                           # 【象限 4b：审计与交付】
```

### 2. 三建项模式与四大防混乱机制
- **`greenfield` vs `mount` vs `fast-track`**：`mount` 自动将用户原有 `./data/`、`./src/` 列入 `mountedReadOnlyPaths[]` 由内核钩子无条件保护只读，不重复复制几十 GB 数据，原仓改造走轻量 `source-patch` 并在 `experiments/<T>/rXX/artifacts/sandbox/` 构建评测；`fast-track`（综述 ① / 数据集 ⑤）自动裁剪实验目录。
- **三模态轻量方法包（`methods/rXX/manifest.json`）**：`code-plugin`（新机制插件）、`config-override`（后期消融/压测/缩放/3种子统测 100% 零代码复制复用最优祖先轮源码）、`source-patch`（原仓 KB 级差异补丁）。
- **`Round-Seal` 与 `baselineLocked` 硬封存**：`R0` `memory lock-baselines` 锁死 `evaluator/`、`loader/`、`baselines/`、`data/{raw,splits}/`；每轮 `memory record-round` 自动将 `work/topics/<T>/methods/rXX` 加入 `sealedPaths[]` 永久只读封存。
- **10ms `layout-check [--strict]` 洁癖巡检**：强制校验开源基线 `UPSTREAM_LOCK.json`、拦截 `*_v2/_final/_backup/tmp_*` 垃圾文件、拦截 `>5MB`/`.pt/.bin` 权重混入 `work/topics/`、拦截方法与诊断代码硬编码读取 `splits/test`。

---

## 二、真读顶会设计实验底座 + 纯开源可跑 SOTA 基线铁律

1. **`1+2+1` 顶会原文/AE 源码解剖**：由 `@res-librarian` 抽取 1 篇基准奠基作 + 2~3 篇近两年顶会代表作（优先读取 LaTeX `.tex` 表格/附录与顶会 AE 评测脚本）+ 1 篇复现审视/`OpenReview` 评审，按 CS 六大方向提取切分、公平约束、指标层级与必做剖析图写入 `work/literature/eval-conventions.md`，直接驱动搭建 `work/framework/`。
2. **纯开源 SOTA 三条硬规则**：
   - **零手搓闭源基线**：无官方开源仓库、无 AE 代码且无主流基准库内置实现的论文直接跳过，入选 `work/baselines/<slug>/` 必须含 `UPSTREAM_LOCK.json`（`repoUrl` + `commit` + `role`）；
   - **15 分钟冒烟立斩顺延**：拉取后执行「`<=15` 分钟 / `<=2` 次排障」`--smoke` 测试，跑不通当场淘汰记入 `skippedBaselines[]` 并顺延同方向下一官方开源 SOTA（起点 A 点名复核除外）；
   - **本地单卡保瓶颈缩尺校准**：锁死触发瓶颈的关键物理比例不变（如缓存工作集比 `1:10`、长文本 `32K` 上下文长度），等比缩减正交规模维，仅在 `splits/dev` 做对称基础超参适配，确认本地同一裁判下 `理想上界 > 开源 SOTA >= 经典基础方法` 排序成立。

---

## 三、开发集瓶颈驱动方法合成 & 五通道去黑话防撞车审查

1. **反测试集窥探与两类生成机制**：所有瓶颈分桶与 `Oracle` 探针严格限定在 `splits/dev` 与 `smoke`。给了方向时先跑最简基础版抓 `>=70%` 头号失效桶，建立痛点与模块 1:1 映射（新增关键超参 `<=2` 个，控制开销 `<30%` 毛收益）；仅给指标时在 `R0` 做子模块零开销桩/`Oracle` 真值替换锁定最大增益瓶颈（若全换 `Oracle` 仍无净空间则 `ORACLE_NO_HEADROOM` 第 0 轮切课题）。
2. **五通道去黑话查重（`novelty-check`）**：剥去修饰词拆解为「底层输入统计量 + 教科书数学/数据结构原语 + 作用位点 + 退化边界」，跑满 ① 圈内同义词、② 纯原语+位点、③ 经典教材源头概念、④ 近半年 `arXiv`/`OpenReview`/`GitHub`、⑤ **所改进开源 SOTA 基线的全部正向施引文献（Citing Papers）二次过滤**；底稿存 `work/literature/novelty-<T>.md`，完全撞车（`COLLISION_SWITCH`）当场零算力换正交新机制，局部相似有开源代码（`OVERLAP_ADDED_BASELINE`）拉入同场实测对比。

---

## 四、固定 10 轮双态势节奏与「AI 快查记忆 / `<=100` 行纯干货报告」双轨分离

1. **固定 10 轮双态势编排**：每个激活课题默认跑满 10 轮有效方法实验（`R0` 与 `<=3` 次工程排错不占名额）。未破开源 SOTA 走 `explore-sites`（同一位点满 3 轮未果自动标 `EXHAUSTED` 强制换正交位点，`R07~R09` 跨位点有效模块正交组合冲刺）；提前破 SOTA 走 `paper-evidence`（依次跑齐瘦身、剥离消融、极端压测、超参缩放与 `R10` `>=3` 随机种子盲测）。满 10 轮执行 `memory conclude-topic` 二元裁决（`SUCCEEDED` 或 `PIVOTED_AFTER_10` 零成本复用底座与基线切 `T2`）。
2. **物理双轨分离**：
   - **AI `<5ms` 记忆层（`.eureka-research-swarm/memory/`）**：通过 `memory query <brief|best|blacklist|matrix|checklist>` 提供毫秒级精准状态与浮点矩阵，免除跨轮重读长文；
   - **人类纯干货报告层（`PORTFOLIO.md <=80` 行，`TOPIC.md <=100` 行，`round-01..10.md <=100` 行）**：由 `doc check` 强校验行数上限、单代码块 `<=8` 行及零内部机器黑话泄露，通过五章直通映射法直接合成顶会级论文初稿与全部 8 类独立科研交付物（一切结论完整包含**支撑依据、适用条件、未决问题**三要素）。

---

## 五、跨车道 CLI 与钩子契约速查

```bash
# 开局建项与洁癖巡检
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init [--mode auto|greenfield|mount|fast-track] [--domain <cs-domain>] [--preset lite|standard|full] [--rounds-per-topic 10]
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check [--strict]

# AI 快查记忆与轮次封存
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory add-topic --topic <T> --title "<title>"
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory lock-baselines --topic <T> --baselines '<json>' [--skipped '<json>'] [--oracle-headroom <num>]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round --topic <T> --round <1..10> --parent <R0|rXX> --site "<site>" [--modality <code-plugin|config-override|source-patch>] [--kind <explore|lean-down|ablation|stress|scaling|multiseed>] --beat-sota <true|false> --metrics '<json>'
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory conclude-topic --topic <T> [--repro-passed <true|false>] [--novelty-clear <true|false>] [--early-reason <NONE|ORACLE_NO_HEADROOM|ALL_MECHANISMS_COLLIDED|MISSING_REQUIRED_HARDWARE>]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory query <brief|best|blacklist|matrix|checklist> [--topic <T>] [--all-topics]

# 五通道查重登记与人类报告纯度门禁
node "<plugin-root>/hooks/research-ledger-cli.mjs" novelty-check --topic <T> --stage <init|method|final> --file "work/literature/novelty-<T>.md" --status <CLEAR|OVERLAP_ADDED_BASELINE|COLLISION_SWITCH>
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--topic <T>]
```
