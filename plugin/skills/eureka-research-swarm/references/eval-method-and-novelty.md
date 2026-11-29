# 顶会源码解剖、`R0` 脏数据体检、开源 SOTA 校准、双轴方法生成与五通道查重手册（Eval, Method & Novelty · v1.2）

本手册供 `@res-librarian`、`@res-methodologist`、`@fw-*`、`@res-specialist` 与 `@res-reviewer` 协同执行 **`1+2+1` 顶会级裁判搭建、`R0` 原始脏数据体检与 `base_pipeline` 零泄漏基线、纯开源 SOTA 15 分钟冒烟立斩、`R01~R10` 算法×数据双轴创新与五通道去黑话防撞车审查**。
*（路径约定：`<plugin-root>` 为当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`1+2+1` 细分顶会原文/AE 源码实验解剖（驱动 `work/framework/`）

告别泛读摘要套用死板模板。在 `R0` 阶段由 `@res-librarian` 抽取同切口一手文献执行 **`1 + 2 + 1` 源码级解剖**：
- **`1` 篇基准定义奠基作（Anchor）**：锁定标准输入输出边界与官方打分口径；
- **`2~3` 篇近 24 个月同切口顶会代表作（Recent Venue SOTA）**：**优先通过 `eureka-research-swarm-arxiv` 读取原始 LaTeX `.tex` 源码**（解析实验小节、`\begin{table}` 列定义、脚注约束与 `Appendix` 超参/硬件设置）及顶会 Artifact Evaluation（AE）官方评测脚本；
- **`1` 篇复现审视或 `OpenReview` 公开审稿意见（Critique）**：提取审稿人“一票否决雷区”写入 `work/literature/eval-conventions.md`。

| CS 子领域 (`--domain`) | 原文必读解剖部位（禁只看摘要！） | 强制固化进 `work/framework/evaluator/` 的领域行规 |
| :--- | :--- | :--- |
| **`ai-ml`** *(NeurIPS/ICML/ICLR/CVPR/ACL)* | `Problem Setup` + `Experiments & Ablations` + `Appendix` | 严格 `train/dev/test` 切分、同算力/同上下文公平对齐、`>=3` 种子 `均值 ± 标准差`、长尾/OOD 退化子集、模块与数据变体消融表 |
| **`systems-net`** *(OSDI/SOSP/NSDI/FAST/SIGMOD)* | `System/Fault Model` + `Macro/Micro Setup` + `Tail & Breakdown` | **缓存与活跃工作集容量比（如 `1:10`）**、偏斜轨迹（YCSB Zipfian）、预热与稳态物理剥离、`fsync`/WAL 禁偷关、吞吐—`p99` 拐点图 |
| **`se-pl`** *(PLDI/POPL/ICSE/FSE/ISSTA)* | `Semantics/Soundness` + `Subject Funnel & RQs` + `Validity` | 真实仓库筛选漏斗与**缺陷修复前 Commit 时间戳锁**、「通过测试集 + 语义等价（`Alive2`/差分测试）」双层校验防过拟合补丁 |
| **`sec-privacy`** *(S&P/USENIX Sec/CCS/NDSS)* | **`Threat Model & TCB`（首读！）** + `Proof` + `Adaptive Eval` | 攻击者能力边界、**完全知晓防御机制后的白盒自适应攻击（Adaptive Attacker）**、极低误报率工作点（如 `TPR@FPR=0.1%`）与 $(\varepsilon,\delta)$ 核算 |
| **`theory-algo`** *(STOC/FOCS/SODA/LICS/CAV)* | `Model & Preliminaries` + `Lower Bound / Tightness` | 计算模型原语、紧界病态极值实例族、退化边界（$n=0,1$、空图、零负权）、Lean4/Coq 零 `sorry`/`admit` 或求解器仙人掌图 |
| **`hci-empirical`** *(CHI/UIST/CSCW/EMSE)* | `RQs & Study Design` + `Sampling` + `Statistical Plan` | 无真人审批自动路由**开源仓挖掘（MSR）**或显式标注的认知按键模型仿真（`Synthetic Heuristic`）；强制效应量与 BH/Bonferroni 多重校正 |

---

## 二、`R0` 脏 `RAW` 数据强制体检、`canonicalTestCount` 硬锁与 `base_pipeline` 金丝雀自检

任何真实 CS 原始输入一开始都是脏的 `RAW` 数据。在喂给开源 SOTA 之前，必须完成**原位只读三步地基流水线**：

### 1. Step R0-1：全 CS 六大原始数据形态只读探查 -> `work/data/DATA_PROFILE.md`（`<=80` 行）

| 原始数据形态 | `R0` 自动化体检必查异常（Data Profiling Checklist） | 防训练/测试同源污染（De-Contamination）切分铁律 |
| :--- | :--- | :--- |
| **1. 表格 / 时序 CSV / Parquet** | 列类型漂移、`NaN`/`±Inf`/缺失率、零方差死列、`p0.1/p99.9` 毛刺、时间戳乱序、类别极端不平衡比 | 时序数据启用**严格时间轴切分（$t_{\text{train}} < t_{\text{dev}} < t_{\text{test}}$）**；多采样点按 `entity_id` 整组隔离 |
| **2. 文本 / 源代码 / AST 语料** | 非 UTF-8 / `\x00` 截断、空样本与超长尾分布、AST 语法可解析率、标签合法性 | 计算 **Exact SHA-256 + MinHash/SimHash 近似重复簇**；`se-pl` 强制同开源仓库隔离或锁死缺陷修复前 Commit 时间戳 |
| **3. 系统 Trace / 抓包 / 日志** | 截断损坏行、时钟回拨、冷启动预热段占比、请求 Key Zipf 偏斜度、计数器溢出负值 | 按完整负载窗口物理切分，标定预热剥离边界，严禁随机打乱有状态请求序列 |
| **4. 图 / 组合优化 / 形式化集** | 自环与多重边、孤立节点/非连通分量、度分布幂律长尾、退化实例（$n=0,1$）、未决证明占位符 | 多图按连通分子/骨架聚类切分并查同构副本；单图直推式基准必须在 `DATA_MANIFEST.json` 显式声明并物理隔离 `y_test` |
| **5. 多模态（图像/音视频+文本）** | 断链、0 字节或损坏头部媒体、分辨率/采样率异构、有图无文跨模态缺失率 | 用感知哈希（`pHash` / 嵌入相似度）聚合同一视频抽帧或重裁剪副本，整簇归入同一切分 |
| **6. 软件工程挖掘（MSR）/ 实证** | 秒答/全选同一项异常记录、字段缺失漏斗、PII 敏感隐私字段（邮箱/IP/密钥） | 按开发者/受试者 ID 整组隔离；落盘前执行确定性 PII 脱敏哈希 |

- **两段式反删难例铁律**：仅允许在切分**之前**隔离 0 字节、列断裂无法解析主键或无真值的物理死记录（记入 `quarantinedUnparseablePreSplit`）；**一旦 `splits/{train,dev,test}` 落盘，`splits/test` 的全部 `canonicalTestCount` 个样本与 `canonicalTestIdsSha256` 即永久锁死！** 后续任何轮次哪怕遇到测试特征缺失、极端长尾或分块滑窗（子窗口须按 `parent_id` 聚合回原始测试实体），送入 `evaluator/` 的预测数必须严格满足 **`n_test === canonicalTestCount`**！

### 2. Step R0-2 & R0-3：`work/framework/loader/base_pipeline.*` 与 10ms 防偷窥金丝雀断言
- **文件命名红线**：统一命名为 `base_pipeline.py`（或 `.mjs` / `.rs`），**严禁命名为 `*_v0.*` 触发 `JUNK_FILENAME_DETECTED`**。
- **双函数物理剥离测试真值接口（`DataPipelinePlugin`，`base_pipeline` 与 `R01~R10` 的 `data_pipeline.*` 统一实现）**：
  - `fit_transform_train(train_records, config, seed) -> (theta_train, processed_train, lineage_stats)`：仅在 `splits/train` 上拟合统计量 $\theta_{\text{train}}$ 并允许清洗筛选、重采样或增强；
  - `transform_eval(eval_inputs_no_labels, theta_train, config) -> transformed_eval`：**由已锁定的 `loader/` 物理剥离真值标签 $y$ 后调用**，仅凭只读 $\theta_{\text{train}}$ 做无状态变换并保持样本 ID `1:1` 映射。
- **`--smoke` 内置 10ms 单样本等价性金丝雀自检**：`loader/` 自动取冒烟集前 3 个样本断言 `transform_eval([x_0], θ_train)[0] == transform_eval([x_0, x_1, x_2], θ_train)[0]`（容差 `1e-6`，显式声明直推式图基准除外），当场拦截偷算测试 Batch 均值方差/IDF 的隐式泄漏（`BATCH_STAT_LEAKAGE_DETECTED`）！

---

## 三、纯开源 SOTA 基线极简务实铁律（`R0` 校准与锁死）

1. **零手搓闭源基线（`UPSTREAM_LOCK.json` 强校验）**：无官方开源仓、无顶会 AE 代码且无主流基准库内置实现的论文一律跳过（记入 `open-sota-catalog.md` 与 `skippedBaselines[]`）。入选 `work/baselines/<slug>/` 必含非空开源 `repoUrl` + `commit`。
2. **15 分钟冒烟立斩顺延**：初选 `1` 个经典锚点（`anchor`）+ `2~3` 个近两年顶会开源 SOTA（`open-sota`），同跑 `base_pipeline` 执行 **「15 分钟墙钟 / `<=2` 次排障」`--smoke`**，跑不通当场淘汰顺延下一官方开源 SOTA。
3. **保瓶颈等比缩尺与一键锁死**：锁死瓶颈比例维不变（如 `1:10` 缓存比、`16K~32K` 上下文长度），仅在 `splits/dev` 做对称基础超参适配，确认 `Oracle > 开源 SOTA >= 经典锚点` 后，运行 `memory lock-baselines --canonical-test-count <int> --canonical-test-ids-sha256 <hex>` 锁死整棵 `work/data/**`、裁判与基线只读！

---

## 四、开发集实证驱动的「算法位点 × 数据位点」双轴方法合成

> **反测试集窥探铁律**：一切瓶颈分桶、`Oracle` 探针与数据清洗阈值选择**严格限定在 `splits/train` 与 `splits/dev`**！任何方法或数据管线读取 `splits/test` 当场拦截！

1. **算法创新位点 + 三大 Data-Centric 创新位点一视同仁**：
   - 在 `R0` / `R04` 开发集定量误差分桶与 `Oracle` 替换探针后（若全换 `Oracle` 仍无净提升空间则 `ORACLE_NO_HEADROOM` 零浪费切 `T2`），除算法/算子/调度位点外，全面开放三大数据创新位点（使用第四模态 `modality: "data-pipeline"` 单变量验证，或与算法正交组合）：
     - **`data-cleaning`（训练集去噪筛选）**：剔除 `splits/train` 错标样本、OOF 高残差离群点或低质量片段（$0 < n_{\text{train\_eff}} \le n_{\text{train\_raw}}$，严禁删 `dev/test` 样本）；
     - **`data-resampling`（训练集重采样/课程/增强）**：针对开发集暴露的长尾失效桶做动态重加权、由易到难课程排序或领域合规合成增强；
     - **`data-representation`（全切分无泄漏表征变换）**：构造新特征、分位数鲁棒缩放、代码 AST 语义切块或多尺度时序滑窗，严格满足 $x' = T(x;\theta_{\text{train}})$ 且评测前按 `parent_id` 聚合回 `canonicalTestCount` 个测试实体。
2. **奥卡姆极简与 3 轮换轨纪律**：每个核心算法或数据模块必须 `1:1` 瞄准开发集实测失效桶（新增关键超参总数 `<= 2` 个，开销增量 `< 30%` 毛收益）；算法位点与数据位点统一纳入 `siteTracker`（单一位点满 3 轮未破 SOTA 自动标 `EXHAUSTED` 强制切换正交位点）。

---

## 五、五通道「去黑话」防撞车审查（`novelty-check`）

在 **① 立项时（`init`）、② 每轮启用新算法或非平凡新数据机制开跑前（`method`）、③ 终稿成文前（`final`）** 由 `@res-librarian` 落盘 `work/literature/novelty-<T>.md` 并调用 CLI 核验：
1. **剥皮抽骨还原四要素**：「① 底层输入统计量 + ② 教科书数学/数据结构原语 + ③ 具体作用位点（含数据位点） + ④ 极端退化边界」；
2. **跑满 5 条正交检索通道**：① 圈内同义词矩阵；② 纯原语+位点；③ 经典教材源头概念；④ 近半年 `arXiv`/`OpenReview`/`GitHub`；⑤ **所改进开源 SOTA 基线的全部正向施引图谱（Citing Papers）按原语/瓶颈二次过滤**；
3. **三态联动**：`COLLISION_SWITCH` 当场零算力换正交新机制；`OVERLAP_ADDED_BASELINE` 拉入相似开源仓同场实测击败；`CLEAR` 放行算力开跑或签发终稿。
