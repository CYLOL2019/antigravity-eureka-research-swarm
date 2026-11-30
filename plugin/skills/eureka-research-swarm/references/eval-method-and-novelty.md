# 顶会源码解剖、`R0` 防捷径基线、`E1` 增强对照、双轴创新与五通道查重手册（Eval, Method & Novelty · v1.3）

本手册供 `@res-librarian`、`@res-methodologist`、`@fw-*`、`@res-specialist` 与 `@res-reviewer` 协同执行 **`1+2+1` 顶会级裁判搭建、`R0` 脏数据体检 + `Q2` 去捷径探针 + `base_pipeline` 零泄漏基线、开源 SOTA 15 分钟冒烟与 `E1` 增强对齐、`L1~L4` 多分支互补提案（`1` 波集中去重）及五通道防撞车审查**。认识论细则按需查阅 [`research-design/00-routing-index.md`](./research-design/00-routing-index.md)。
*（路径约定：`<plugin-root>` 为当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`1+2+1` 细分顶会原文/AE 源码解剖（驱动 `work/framework/` 与防坑清单）

在 `R0` 阶段由 `@res-librarian` 抽取同切口一手文献执行 **`1 + 2 + 1` 源码级解剖**（`1` 篇基准奠基作 + `2~3` 篇近 24 个月顶会代表作原始 LaTeX `.tex` 与 AE 评测脚本 + `1` 篇复现审视或 `OpenReview` 审稿意见），将领域行规、常见评测捷径与 `E1` 公平控制项写入 `work/literature/eval-conventions.md`：

| CS 子领域 (`--domain`) | 原文必读解剖部位（禁只看摘要） | 强制固化进 `work/framework/{evaluator,diagnostics}/` 的行规与防坑探针 |
| :--- | :--- | :--- |
| **`ai-ml`** *(NeurIPS/ICML/ICLR/CVPR/ACL)* | `Setup` + `Experiments/Ablations` + `Appendix` | 严格防污染切分、`Q2` 去关键输入捷径探针、`E1` 同算力/同数据增强对齐、`E3` 最弱长尾子群切片、`>=3` 种子 `均值 ± 标准差` |
| **`systems-net`** *(OSDI/SOSP/NSDI/FAST/SIGMOD)* | `System/Fault Model` + `Macro/Micro` + `Tail` | **缓存与活跃工作集容量比（如 `1:10`）**、预热与稳态物理剥离、`fsync`/WAL 禁偷关、吞吐—`P99` 尾延迟拐点与偏斜反转边界（`#case-14`） |
| **`se-pl`** *(PLDI/POPL/ICSE/FSE/ISSTA)* | `Semantics/Soundness` + `Subject Funnel` | Exact+MinHash 去近重复与**修复前 Commit 时间戳锁**、**「测试集通过 + Alive2/差分语义等价」双层校验**防删代码过拟合补丁（`#case-15`） |
| **`sec-privacy`** *(S&P/USENIX Sec/CCS/NDSS)* | **`Threat Model & TCB`** + `Adaptive Eval` | 本地断网靶场隔离、**完全知晓防御与清洗机制的白盒自适应攻击（如 BPDA+EOT）** 排查梯度掩码（`#case-16`）、极低误报率工作点与 $(\varepsilon,\delta)$ |
| **`theory-algo`** *(STOC/FOCS/SODA/LICS/CAV)* | `Preliminaries` + `Lower Bound / Tightness` | 计算/查询模型原语、假设紧性反例族、退化极值实例（$n=0,1$、空图）、Lean4/Coq 零 `sorry`/`admit`（`#case-09`） |
| **`hci-empirical`** *(CHI/UIST/CSCW/EMSE)* | `Study Design` + `Sampling` + `Stats Plan` | 无真人审批自动路由开源仓挖掘（MSR）或显式标注 `Synthetic Heuristic`（禁 LLM 冒充真人）、PII 脱敏、效应量与多重检验校正 |

---

## 二、`R0` 三大防坑地基：脏 `RAW` 体检、`base_pipeline` 金丝雀与 `Q2` 去捷径探针

1. **只读脏数据探查 -> `work/data/DATA_PROFILE.md`（`<=80` 行）与 `canonicalTestCount` 考卷锁**：
   - 扫描原始输入（表格缺失/毛刺/乱序、文本/代码非 UTF-8 与近重复簇、系统 Trace 回拨与偏斜、图自环与同构、多模态 `pHash` 重帧、MSR 异常与 PII），仅允许在切分**之前**隔离无法解析的物理死记录；
   - 一旦按时间轴/实体/仓库隔离落盘 `splits/{train,dev,test}`，**`canonicalTestCount` 与 `canonicalTestIdsSha256` 即永久锁死**！任何后续轮次送入 `evaluator/` 的测试预测数必须严格满足 `n_test === canonicalTestCount`。
2. **`work/framework/loader/base_pipeline.*` 与 10ms 防偷窥金丝雀自检**：
   - 严禁命名为 `*_v0.*`；统一实现 `fit_transform_train`（仅读 `splits/train`）与物理剥离测试真值的 `transform_eval`；
   - `--smoke` 自动执行 10ms 单样本等价性断言 `transform_eval([x_0], θ_train)[0] == transform_eval([x_0, x_1, x_2], θ_train)[0]`，当场阻断偷算测试 Batch 统计量（`BATCH_STAT_LEAKAGE_DETECTED`）。
3. **`work/framework/diagnostics/` 内置 `Q2` 去关键输入捷径探针与 `E3` 部署切片**：
   - `R0` 在 `splits/dev` 上同步运行去关键输入探针（如遮蔽多模态图像、移除关键上下文或运行空桩补丁），确认基准无题面捷径（若发现评测协议漏洞，后续通过 `correction` 轮修正并递增 `protocolRevision`）；`evaluator/` 原生输出全局指标与最弱部署切片（Worst-Slice），防止总体平均分掩盖关键场景退化。

---

## 三、纯开源 SOTA 冒烟筛选与 `E1` 增强最近基线（Enhanced Baseline）公平铁律

1. **零手搓闭源基线 + 15 分钟冒烟立斩**：仅纳管含真实开源 `repoUrl` + `commit`（写入 `UPSTREAM_LOCK.json`）的 `1` 个经典锚点与 `2~3` 个近两年顶会开源 SOTA；同跑 `base_pipeline` 执行「15 分钟 / `<=2` 次排障」`--smoke`，跑不通当场记入 `skippedBaselines[]` 顺延，实测后调 `memory lock-baselines` 一键锁死只读。
2. **`E1` 增强最近基线铁律（防信息/配方不对称胜出）**：若我方在后续轮次引入了可移植的额外输入特征、更长训练日程或更优 `data-pipeline` 清洗管线，在宣称算法结构优越前，**必须在 `evidence` 轮把相同的可移植增强赋给最近开源 SOTA 同条件对比**；若增强后的开源基线已追平涨点，必须诚实将贡献归因于数据/训练配方而非核心算子。

---

## 四、`L1~L4` 四层互补多分支提案（`P1` 1 波集中去重）与 `M6/A3` 数据防旁损

1. **跳出扁平调参：按 `L1~L4` 正交派发 `b1..bk` 并执行 `1` 波去重冻结**：
   - 在 `search` 轮，`@res-methodologist` 结合 `splits/dev` 失效桶与 `M1` 探针，从 `L1`（重定义条件目标/全周期成本）、`L2`（补信息/轻量接合接口）、`L3`（改中间对象/失败执行重标/`M6` 数据四维拆解）、`L4`（重排关键路径依赖 `M5` / 闭环策略吸收 `M7`）中分配正交槽位（全方案关键超参 `<=2` 个、新增机制 `<=3` 个）；
   - `@res-specialist-1..k` 调 `evolution propose` 交初稿（强制 `predictedMetrics: null` 禁编造预期分，写清反事实三态预判）$\rightarrow$ **`@res-methodologist` 集中做 `1` 次去重（防撞同一 `(modality, site, operator)`）与跨分支亮点互鉴** $\rightarrow$ `evolution freeze-matrix` 冻结开跑（`evidence` 与 `correction` 轮 **0 次开会**直接冻结开跑！）。
2. **`data-pipeline`（`data-cleaning | data-resampling | data-representation`）强制 `M6/A3` 旁损审计**：
   - 谨记 `#case-07`（LEMoN）教训：**异常/噪声排序更准 $\neq$ 删完训练更好**！凡对 `splits/train` 执行筛选或重加权，必须对比「同比例随机删改基线 + 全量不筛基线」，并检查长尾/稀有合法子群得分，严防靠误删难样本混充总体涨分。

---

## 五、五通道「去黑话」防撞车审查（`novelty-check` / `memory check-novelty`）

在 **立项（`init`）、`P1` 冻结新算法/新数据机制开跑前（`method`）、终稿合入前（`final`）** 由 `@res-librarian` 写入 `work/literature/novelty-<T>.md` 并调用 CLI 校验：
1. **剥皮还原四要素**：「底层输入统计量 + 教科书数学/数据结构原语 + 具体作用位点 + 极端退化边界」；
2. **跑满 5 条正交通道**：① 同义术语矩阵；② 原语+位点；③ 经典教材源头概念；④ 近半年 `arXiv`/`OpenReview`/`GitHub`；⑤ **所改进开源 SOTA 基线的全部正向施引图谱（Citing Papers）二次过滤**；
3. **三态裁决**：`COLLISION_SWITCH` 零算力换分支；`OVERLAP_ADDED_BASELINE` 纳入开源基线同场击败；`CLEAR` 放行算力。
