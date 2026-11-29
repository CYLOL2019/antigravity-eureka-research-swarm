# CS 六大子领域科研方法、`paper-kit/` 与 8 类交付形态验收标准及结论契约手册（CS Domain Playbooks · v1.2）

本手册供 `@res-librarian`（`1+2+1` 顶会解剖）、`@res-methodologist`（双轴方法与缩尺校准）、`@res-specialist`（`R0` 脏数据体检、实验/证明执行）、`@res-synthesizer`（`paper-kit/` 综合交付）与 `@res-reviewer`（零信任独立科学评审）对齐查表，覆盖 CS 全领域验证标准与防作弊硬红线。

---

## 一、六大计算机科学（CS）子领域脏数据体检、验证与防作弊总表

### 1. 理论与算法（`theory-algo`）
- **典型研究对象与交付**：渐近时间/空间复杂度上下界、近似比/竞争比分析、图与组合优化算法、形式化定理证明、构造性最小反例集。
- **黄金验证、`R0` 体检与 `dev` 诊断探针**：
  - `R0` 扫描图/组合实例的自环、多重边、孤立连通分量、幂律度分布与退化实例（$n=0,1$），按连通骨架聚类切分（纯定理证明课题可声明 `"canonicalTestCount": 0, "formalTheoremSpec": true`）；
  - 优先采用 Lean 4 / Coq / Isabelle 机械化校核（编译器零错误通过），或辅以 Z3 SMT / SAT 求解器在中小规模参数空间内做完备极值坏实例搜寻与局部前瞻松弛（`Oracle`）诊断；求解器赛道汇报 `PAR-2` 与仙人掌图（Cactus Plot）。
- **反作弊红线（零容忍）**：
  - 形式化证明代码**严禁残留 `sorry`、`admit` 或未经声明的自定义 `axiom`**；严禁偷删病态极值测试实例（`n_test === canonicalTestCount`）。

### 2. 系统与网络（`systems-net`）
- **典型研究对象与交付**：操作系统内核/调度器、分布式一致性与容错协议、数据库与存储引擎、缓存/网络传输、编译器后端与运行时系统。
- **黄金验证、`R0` Trace 体检与低噪压测**：
  - `R0` 扫描原始 Trace 的截断行、时钟回拨、预热段占比与 Zipf 偏斜度，按完整时间窗物理切分；单机受限预算严守**保瓶颈等比缩尺**（如 `1TB 数据 + 100GB 缓存` 缩为 `10GB + 1GB` 保持 `1:10` 淘汰压力不变）；
  - **强制分离预热期与稳态测量期**，调用 `resource-steward-cli.mjs allocate --workload-type latency-bench`（`cpuBusy >= 35%` 自动退避防邻居噪声污染），必测**吞吐—尾延迟（`p50 / p95 / p99 / p99.9`）拐点图**与耗时拆解图；`R01~R10` 支持探索多尺度滑窗或请求分桶表征（评测前聚合回原始测试序列数）。
- **反作弊红线（零容忍）**：
  - 严禁用 Debug 编译对比，或己方开 `-O3`/SIMD 而开源 SOTA 跑未优化配置；严禁单机 `localhost` 不加 `tc/netem` 伪造广域网 RTT；严禁偷关 `fsync`/WAL。

### 3. 软件工程与程序设计语言（`se-pl`）
- **典型研究对象与交付**：静态/动态程序分析、类型系统与形式化语义、编译器优化 Pass、自动程序修复（APR）、测试生成/Fuzzing、软件仓库挖掘（MSR）。
- **黄金验证、`R0` 去同源切分与 `dev` 探针**：
  - `R0` 扫描源码编码截断、AST 可解析率及 **Exact SHA-256 + MinHash 近似重复簇**，严格按**同一开源仓库隔离或缺陷修复前 Commit 时间戳锁**切分；`R01~R10` 支持探索训练集高噪样本清洗与 AST 语义切块表征；
  - 编译器优化或修复补丁必须通过**「测试集通过 + 语义等价（Alive2 SMT / 差分测试）」双层校验**。
- **反作弊红线（零容忍）**：
  - **严禁测试集过拟合或删减难例**（`n_test === canonicalTestCount`）：不得删除断言、吞异常或针对测试输入写死 `if-else`；严防修复后代码时间穿越泄漏。

### 4. 人工智能与机器学习（`ai-ml`）
- **典型研究对象与交付**：新模型架构、训推优化、Data-Centric 训练集清洗/重采样/无泄漏表征工程、多模态/智能体评测与缩放定律实验。
- **黄金验证、`R0` 脏数据体检与双轴迭代**：
  - `R0` 产出 `DATA_PROFILE.md`（扫描缺失率、离群毛刺、不平衡比与多模态/文本近重复簇），用 `base_pipeline`（内置 10ms 批次防偷窥金丝雀断言）对齐全部开源 SOTA；
  - `R01~R10` 支持通过第四模态 `data-pipeline` 正交探索训练集错标剪枝（`data-cleaning`）、长尾重采样/课程学习（`data-resampling`）与仅在 `splits/train` 拟合的无泄漏变换 $x' = T(x;\theta_{\text{train}})$（`data-representation`）；`R10` 汇报 **`>= 3` 个固定随机种子 `均值 ± 标准差`**（支持 `MULTI_GPU_SHARDED` 多卡分片齐跑）。
- **反作弊红线（零容忍）**：
  - **零容忍窥探 `splits/test` 或删减测试样本**：严禁在全集/测试 Batch 上拟合均值方差或词表 IDF，严禁把测试集难例当脏数据滤除（硬校验 `n_test === canonicalTestCount`）。

### 5. 安全与隐私（`sec-privacy`）
- **典型研究对象与交付**：系统/软件漏洞挖掘、攻防检测机制、密码与认证协议形式化验证、差分隐私与联邦学习、侧信道与供应链安全。
- **黄金验证与 `R0/R08` 压测准则**：
  - 首读并显式形式化**威胁模型（Threat Model）与可信计算基（TCB）**；`R0` 扫描流量/日志时间单调性与实体同源隐患；
  - 防御机制必须在 **`R08` 极端压测轮经受完全知晓防御与数据清洗逻辑的白盒自适应攻击者（Adaptive Attacker）** 检验，汇报极低误报率工作点（如 `TPR @ FPR=0.1%`）、运行时损耗与 $(\varepsilon, \delta)$ 严格核算。
- **反作弊与安全伦理双红线**：
  - **一切漏洞验证与攻击 PoC 强制锁死在本地断网隔离容器或授权靶场内运行**，严禁触碰公网域名或未授权主机；严禁把梯度掩码或删掉对抗测试样本包装成鲁棒防御。

### 6. 人机交互与实证研究（`hci-empirical`）
- **典型研究对象与交付**：新型交互范式与开发工具原型、开发者行为实证分析、大规模开源生态实证（MSR）、定性编码本与混合方法统计报告。
- **黄金验证与 `R0` 隐私脱敏探查**：
  - `R0` 扫描秒答/全选异常记录、缺失漏斗与 PII 敏感字段，按受试者/开发者 ID 整组隔离并执行确定性 PII 脱敏哈希；无真人受试审批时自动路由至 **MSR** 或显式标注的 `Synthetic Heuristic Simulation`；
  - 同步报告**效应量（Cohen's $d$、Cliff's $\delta$、$\eta^2$）**、置信区间、多重假设检验校正（Bonferroni / Benjamini-Hochberg）与编码一致性（$\kappa / \alpha$）。
- **反作弊红线（伦理真实性铁律）**：
  - **严禁将大模型角色扮演（LLM Persona）输出伪装成真实人类受试者数据！** 严禁 HARKing / p-hacking。

---

## 二、`paper-kit/` 四合一标准收口与全部 8 类科研交付形态兼容规范

v1.2 将标准实验/证明课题统一收拢为开箱可复跑的 **`work/deliverables/paper-kit/{code/, results/, method_and_experiments_draft.md, MANIFEST.md, refs.bib}`**，同时完整覆盖并无损兼容全部 **8 类科研交付物**（其中 ① 纯综述、⑤ 纯数据集、⑦ 独立复核报告支持轻量专项交付）：

| 序号 | 科研交付形态 | v1.2 物理落位路径 | 强制验收标准（`@res-synthesizer` 产出 / `@res-reviewer` 逐项核验） |
| :- | :--- | :--- | :--- |
| **①** | **综述（Literature Survey）** | `work/deliverables/{survey.md, refs.bib, MANIFEST.md}` *(`fast-track`)* | 每一核心论断均可追溯至一手文献原文具体章节/公式与真实核验的 `refs.bib`，清晰区分事实、争议与缺口。 |
| **②** | **形式化证明 / 反例（Proof / Counterexample）** | 标准收拢入 `paper-kit/{code/method/, method_and_experiments_draft.md}` | 显式列明全部前提假设、符号表与零跳步推导（编译器零 `sorry`/`admit`），或给出可一键验证的最小反例脚本。 |
| **③** | **系统原型（System Prototype）** | 标准收拢入 `paper-kit/code/`（`mount` 模式含 `clean.patch`） | 自包含可构建源码（消除跨轮 `../rXX` 悬空引用）、依赖锁、架构流向说明及稳态吞吐/尾延迟 `results/` 数据。 |
| **④** | **用户研究 / 实证分析（User Study / Empirical）** | 标准收拢入 `paper-kit/{code/, results/, method_and_experiments_draft.md}` | 结论可逐条追溯至真实观察记录或锁定时间戳的 MSR 抽样，附纳入排除漏斗、效应量与多重校正结果表。 |
| **⑤** | **数据集 / 基准集（Dataset / Benchmark）** | `work/deliverables/dataset-kit/` *(`fast-track` 或并入 `paper-kit/code/data_pipeline/`)* | 完整交代 `DATA_PROFILE.md` 原始脏数据体检、清洗过滤取舍依据（Selection Rationale）、无泄漏切分与哈希。 |
| **⑥** | **可复跑实验包（Reproducible Experiment Pack）** | 标准收拢入 `paper-kit/{code/, results/, MANIFEST.md}` | 展平打包胜出算法、胜出 `data_pipeline`、统一 `framework/{loader,evaluator}`、固定种子与 `${CUDA_VISIBLE_DEVICES:-0}` 一键 `reproduce.{sh,ps1}`。 |
| **⑦** | **独立复核报告（Replication / Audit Report）** | `work/deliverables/replication-kit/` *(或 `paper-kit/`)* | 针对目标论文逐主张核对原文前提，给出 Clean-Room 独立复跑偏差对比表、成立边界与可复现性裁决。 |
| **⑧** | **论文草稿（Focused Paper Draft）** | `paper-kit/method_and_experiments_draft.md` | **砍掉空泛 `Introduction` 与 `Related Work` 章节**，100% 篇幅写透 **Part 1 方法描述（公式+完整伪代码）** 与 **Part 2 实验设置、结果分析与核心结论**。 |

**通用四大效度威胁（Threats to Validity）必审清单**：① **内部效度**（排除种子波动、邻居噪声、预算失衡、批次分布泄漏与删测试难例）；② **外部效度**（明确保瓶颈缩尺、硬件或真实噪声下的泛化与失效边界）；③ **构念效度**（指标真实度量目标科学属性）；④ **统计结论效度**（`>=3` 随机种子、误差棒与多重检验校正）。

---

## 三、全结论通用三要素铁律 + 反例/负结果一等公民五要素契约

> **全结论通用三要素铁律（正负结论无一例外）**：
> 无论最终结论是正向突破（`SUCCEEDED`）、构造性反例、科学负结果、多课题技术边界报告还是证据不足，**所有交付结论均必须显式写清**：
> 1. **支撑依据（Evidence & Provenance）**：指向 `paper-kit/code/` 一键复跑命令、`results/` 双格式表与 `raw/metrics.json` 原始证据；
> 2. **适用条件与成立边界（Applicable Conditions & Boundaries）**：明确结论在何种前提假设、参数区间、数据分布或硬件拓扑下成立，何处退化或失效；
> 3. **未决问题（Open Questions）**：诚实列出当前证据尚未解决的科学空白与后续验证方向。

当实验或推导证伪原假说、构造出反例，或全部候选课题跑满 10 轮仍未稳超开源 SOTA 时，**同样交付完整 `paper-kit/`**，严禁美化凑正结果，按 `COUNTEREXAMPLE_FOUND / NEGATIVE_RESULT_VERIFIED / INSUFFICIENT_EVIDENCE` 完整展开**五要素**：① **被检验的精确主张**、② **原始证伪依据或最小反例**、③ **排除工程 Bug 的复核证明**、④ **精确成立与失效边界条件**、⑤ **未决问题与后续补证路线**。
