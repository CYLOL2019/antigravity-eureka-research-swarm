# CS 六大子领域科研准则、五类主贡献自适应验收、8 类交付形态与结论契约手册（CS Domain Playbooks · v1.3）

本手册供 `@res-librarian`、`@res-methodologist`、`@res-specialist`、`@res-evolver`、`@res-synthesizer` 与 `@res-reviewer` 对齐查表，将 CS 六大子领域工程防作弊红线与 [`research-design/06-domain-adaptation.md`](./research-design/06-domain-adaptation.md) 的五类主贡献认识论证据桥及 [`case-cards.md`](./research-design/case-cards.md) 16 张案例卡无缝贯通。

---

## 一、计算机科学（CS）六大子领域黄金验证、认识论防坑与反作弊总表

| CS 子领域 (`--domain`) | 典型主贡献类型 (`--contribution-type`) | `R0` 体检、黄金验证与认识论关键对照（关联案例卡） | 反作弊与安全伦理硬红线（一票否决） |
| :--- | :---: | :--- | :--- |
| **1. 理论与算法**<br>`theory-algo` | `theory` / `learning-method` | `R0` 连通骨架聚类切分与退化边界（$n=0,1$）；Lean 4 / Coq 机械化证明或 Z3/SAT 极值反例搜寻；按 `R3/T2` 区分证明工具松弛与信息真下界，给出关键假设紧性反例（`#case-09`，**免硬凑删网络模块消融**）。 | 证明代码**严禁残留 `sorry`、`admit` 或未声明 `axiom`**；严禁偷删病态极值测试实例（`n_test === canonicalTestCount`）。 |
| **2. 系统与网络**<br>`systems-net` | `systems` | `R0` Trace 回拨与偏斜探查，**锁死缓存/活跃集比例（如 `1:10`）缩尺**；调 `allocate --workload latency-bench` 低噪退避，物理分离预热与稳态；按 `M5/E2/E3` 测吞吐—`P99` 拐点、关键路径拆解与不同扫描比下的负载反转边界（`#case-12, #case-14`）。 | 严禁用 Debug 编译或编译优化不对称对比；严禁单机 `localhost` 不加 `tc/netem` 冒充广域网；严禁偷关 `fsync`/WAL。 |
| **3. 软件工程与 PL**<br>`se-pl` | `systems` / `benchmark` / `data` | `R0` Exact+MinHash 去近重复与**同仓库/缺陷修复前 Commit 时间戳锁**；按 `Q2/A3/T1` 强制**「原测试通过 + Alive2 SMT / 独立留出差分语义等价」双层核验**，排查删语句/提前返回假补丁（`#case-10, #case-15`）。 | **严禁测试集过拟合或删减难例**（不得删断言、吞异常或针对测试输入硬编码分支）；严防修复后代码时间穿越泄漏。 |
| **4. 人工智能与机器学习**<br>`ai-ml` | `learning-method` / `data` / `benchmark` | `R0` `DATA_PROFILE.md` + `base_pipeline` 10ms 防偷窥金丝雀 + `Q2` 去关键输入探针（`#case-13`）；`E1` 将新增数据/配方先赋给最近开源基线；`data-pipeline` 必测同比例随机删改对照与长尾子群旁损（`#case-07`）；`R10` `>=3` 种子 `均值±标准差`。 | **零容忍窥探 `splits/test`、删减测试难例或逐测试样本事后取多分支最高分拼盘（`POST_HOC_ENVELOPE_FORBIDDEN`）**。 |
| **5. 安全与隐私**<br>`sec-privacy` | `systems` / `learning-method` / `theory` | 首读并形式化 **Threat Model 与 TCB**；按 `Q2/A1/A3` 在极端压测轮经受**完全知晓防御与清洗逻辑的白盒自适应攻击（如 BPDA+EOT）** 戳穿梯度掩码（`#case-16`），汇报极低误报率工作点（`TPR@FPR=0.1%`）与 $(\varepsilon,\delta)$ 核算。 | **一切漏洞验证与攻击 PoC 强制锁死在本地断网容器或授权靶场运行**，严禁触碰公网或未授权主机；禁删对抗测试样本。 |
| **6. 人机交互与实证**<br>`hci-empirical` | `benchmark` / `data` | `R0` 秒答过滤与确定性 PII 脱敏哈希；无真人受试审批自动路由**开源仓挖掘（MSR）**或显式标注 `Synthetic Heuristic`；按 `Q1/T1` 将指标对齐实际接收者事前信息与完整交互流程分母（`#case-01, #case-11`），报告效应量与多重校正。 | **严禁将大模型角色扮演（LLM Persona）输出伪装成真实人类受试者数据！** 严禁 HARKing 或 p-hacking。 |

---

## 二、`paper-kit/` 四合一标准收口与全部 8 类独立科研交付形态兼容规范

`v1.3.0` 将标准实验/证明课题统一收拢为纯净无大权重垃圾的 **`work/deliverables/paper-kit/{code/, results/, method_and_experiments_draft.md, MANIFEST.md, refs.bib}`**，同时完整覆盖并无损兼容全部 **8 类独立科研交付物**：

| 序号 | 科研交付形态 | v1.3 物理落位路径 | 强制验收标准（`@res-synthesizer` 产出 / `@res-reviewer` 逐项核验） |
| :-: | :--- | :--- | :--- |
| **①** | **综述** | `work/deliverables/{survey.md, refs.bib, MANIFEST.md}` *(`fast-track`)* | 每一核心论断均可追溯至一手文献具体章节/公式与真实核验 `refs.bib`，清晰区分已证实事实、争议与缺口。 |
| **②** | **证明**（形式化证明/反例） | 标准收拢入 `paper-kit/{code/method/, method_and_experiments_draft.md}` | 显式列明全部前提假设、量词与零跳步推导（编译器零 `sorry`/`admit`），附关键假设紧性说明或一键可验最小反例。 |
| **③** | **系统原型** | 标准收拢入 `paper-kit/code/`（`mount` 含 `clean.patch`） | 展平自包含可构建源码（零跨轮悬空引用）、依赖锁、关键路径说明及稳态吞吐/`P99` 尾延迟与负载反转 `results/` 数据。 |
| **④** | **用户研究**（及实证分析） | 标准收拢入 `paper-kit/{code/, results/, method_and_experiments_draft.md}` | 结论逐条追溯至真实观察记录或锁定时间戳 MSR 抽样，附纳入排除漏斗、效应量（$d/\delta/\eta^2$）与多重校正表。 |
| **⑤** | **数据集**（及评测基准） | `work/deliverables/dataset-kit/` *(`fast-track` 或并入 `paper-kit/`)* | 完整交代 `DATA_PROFILE.md` 体检、筛选依据、`Q2` 去捷径效度验证、防污染切分与 `canonicalTestIdsSha256`。 |
| **⑥** | **可复跑实验包** | 标准收拢入 `paper-kit/{code/, results/, MANIFEST.md}` | 展平胜出算法与胜出 `data_pipeline`、统一 `framework/`、`${CUDA_VISIBLE_DEVICES:-0}` 一键 `reproduce.{sh,ps1}` 及全候选血缘表。 |
| **⑦** | **复核报告**（独立复核审计） | `work/deliverables/replication-kit/` *(或 `paper-kit/`)* | 针对目标论文逐主张核对原文前提与 `E1` 基线公平性，给出 Clean-Room 盲测偏差表、成立边界与可复现性裁决。 |
| **⑧** | **论文草稿**（核心两章初稿） | `paper-kit/method_and_experiments_draft.md` | **砍掉空泛 `Introduction` 与 `Related Work` 章节**，100% 篇幅写透 **Part 1 方法描述（公式+完整伪代码）** 与 **Part 2 实验设置、因果归因与核心结论**。 |

**通用四大效度威胁（Threats to Validity）必审清单**：① **内部效度**（`E1` 增强基线对齐、零泄漏、零删难例、`A1/A2` 排除容量与尺度混杂）；② **外部效度**（保瓶颈缩尺、`E3/R2` 最弱切片与收益反转区间）；③ **构念效度**（`Q1/Q2` 目标动作对齐与去捷径验证）；④ **统计结论效度**（`>=3` 随机种子、`T1` 自适应联合分母与多重校正）。

---

## 三、全结论通用三要素铁律 + 反例/负结果一等公民五要素契约

> **全结论通用三要素铁律（正负结论无一例外）**：
> 无论最终结论是正向突破（`SUCCEEDED`）、构造性反例、干净科学负结果、多课题边界报告还是证据不足，**所有交付结论均必须显式写清**：
> 1. **支撑依据**：指向 `paper-kit/code/` 一键复跑脚本、`results/` 双格式表、`raw/metrics.json` 原始纯文本记录与 `R1` 对应证据桥；
> 2. **适用条件**（含成立边界）：明确结论在何种前提假设、参数/负载区间或数据分布下成立，何处发生收益消失或排名反转；
> 3. **未决问题**：诚实列出当前证据尚未接通的下游桥梁与后续验证方向。

当实验或推导证伪原假说、构造出反例，或全部候选课题跑满 10 轮未稳超开源 SOTA 时，**同样作为圆满完成认识论验证的一等公民交付完整 `paper-kit/`**，按 `COUNTEREXAMPLE_FOUND / NEGATIVE_RESULT_VERIFIED / INSUFFICIENT_EVIDENCE` 展开**五要素**：① 被检验的精确主张、② 原始证伪依据或最小反例、③ 排除工程 Bug 与接口失配的复核证明、④ 精确成立与失效边界条件、⑤ 未决问题与转向路线。
