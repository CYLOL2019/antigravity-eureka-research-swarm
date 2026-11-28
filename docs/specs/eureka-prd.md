# Eureka Research Swarm v1.0 产品与全自动科研体系规格书（PRD）

> **文档状态**：ACTIVE BASELINE（Wave 1 锁定规格）  
> **插件标识**：`eureka-research-swarm`（基于 `antigravity-swarm-template v0.2.0` 零信任多 Swarm 共存底盘升级）  
> **目标宿主**：Google Antigravity 2.0 Native `/swarm`（Node.js >= 20，零外部运行时依赖）

---

## 1. 产品定位与第一性原理基线（Premise & Vision）

### 1.1 核心痛点与前提挑战（Why Existing Auto-Research Fails Across CS）
1. **AI/ML 单一范式偏见**：现有开源自动科研框架大多默认“跑训练脚本刷验证集指标”，无法原生适配计算机科学（CS）中的**形式化证明/反例构造、系统吞吐与尾延迟评测、程序分析与漏洞 PoC 验证、HCI 定性定量混合实证**等非刷榜研究。
2. **工程缺陷与科学证伪混为一谈**：实验未达预期时，普通 Agent 往往通过改评测口径或盲目重试“凑出正结果”，缺乏**“实现核查（代码是否忠实无泄漏地执行了方案）”**与**“科学核查（有效证据是否支撑结论）”**的硬件级解耦。
3. **发表偏倚与幻觉报喜**：强行包装正向结论，掩盖真正具有科学价值的**反例、负结果与能力边界**。
4. **多智能体双写踩踏与自审自过**：生产角色与评审角色混写同一目录，原始实验记录被事后覆盖，丧失可复现性与零信任审计效力。

### 1.2 总体产品定位
将 `antigravity-eureka-research-swarm` 升级为**面向整个计算机科学全领域的全自动科研 `/swarm` 插件**。
- **极简人类输入契约**：用户只需给定**「研究目标 / 原始线索 / 待核查材料」**与可选的**「资源与预算上限」**（最大轮次、GPU/CPU 时长、API/Token 配额、目标交付形态）。
- **全自主闭环决策**：Swarm 自主识别任务起点、选择团队编制（`Lite / Standard / Full`）、决定研究方法、执行最小冒烟验证（Smoke-Test Gate）、根据证据自动触发下一轮迭代或按需铸造特种角色（`role-foundry`），并在满足停止判据或触达预算上限时自动收尾。
- **全谱系科研交付**：既支持**单项科研交付**（领域综述、形式化证明/反例集、系统原型与基准验证、用户研究/实证分析报告、清洗标注数据集、可复跑实验包、独立复核报告、论文草稿），也支持**端到端完整课题攻关**。
- **认识论诚实铁律（一等公民交付准则）**：**反例（`COUNTEREXAMPLE_FOUND`）、负结果（`NEGATIVE_RESULT_VERIFIED`）与证据不足（`INSUFFICIENT_EVIDENCE`）均为合法的一等科研交付物**，严禁强行美化或隐藏；交付时强制包含五要素（对齐 `oss-research-synthesis.md` 技巧 7）：**(1) 被检验的精确主张（Tested Claim）；(2) 可核查的原始证伪依据或最小反例构造（Evidence / Counterexample Ref）；(3) 排除工程实现 Bug 的复核证明（Fidelity & Repro Check Ref）；(4) 结论成立与失效的精确适用边界（Boundary Conditions）；(5) 派生的未决问题与后续建议（Open Questions）**。

---

## 2. 计算机科学（CS）六大子领域通用适配矩阵

插件方法论（`cs-domain-playbooks.md`）与评审量表原生覆盖 CS 六大核心方向，拒绝将非 ML 课题强套训练模板：

| CS 子领域 | 典型研究对象与交付形态 | 核心验证方法与对照组（Baselines / Controls） | 强制效度与防翻车门禁（Validity & Anti-Cheating Gates） |
| :--- | :--- | :--- | :--- |
| **1. 理论与算法**<br>`theory-algo` | 复杂度上下界、近似比/竞争比、图/组合算法、形式化定理证明与反例构造 | 数学归纳/归约推导、Lean 4 / Coq / Isabelle 机械化校核、Z3/SAT 小规模穷举搜反例、渐近紧界构造 | 形式化证明强制**零 `sorry`/`admit`/`axiom` 作弊**；严禁自然语言跳步（“显然可得”）与偷改弱化定理前提；反例须给出一键可验最小实例并覆盖退化边界（$n=0,1$、空图等） |
| **2. 系统与网络**<br>`systems-net` | OS/分布式协议、存储/数据库引擎、网络调度、编译器后端与运行时优化 | 标准负载基准（YCSB/TPC/CloudSuite/真实 Trace）、吞吐 + 尾延迟（`p50/p95/p99/p99.9`）、资源归一化开销、故障注入测试 | 强制 Release 编译、隔离预热（Warm-up）与稳态期、控制缓存/后台进程噪声；严禁单机回环伪造广域网 RTT 或关闭持久化保障换取虚假高吞吐 |
| **3. 软件工程与 PL**<br>`se-pl` | 静态/动态程序分析、类型系统、程序合成/修复、测试生成、Fuzzing、开发工具实证 | 真实缺陷/基准集（Defects4J / SWE-bench）、语义等价/差分测试（如 Alive2）、Precision / Recall / 变异得分与耗时消融 | 严禁针对测试集删断言或硬编码特判（Test-Suite Overfitting）；仓库挖掘严格按 Commit 时间戳隔离（防“时间穿越”数据泄漏） |
| **4. 人工智能与机器学习**<br>`ai-ml` | 模型架构、训练/推理算法、Agent 评测、数据中心 AI、多模态与可解释性 | **算力预算对齐调平的强基线**（未调平 Baseline 禁宣称改进）、多随机种子（Mean ± Std / Bootstrap CI）、正交组件消融 | **零容忍数据污染与测试集泄漏**；严禁挑单一种子（Cherry-picking）；固定并记录随机种子、数据切片哈希与特征取舍版本 |
| **5. 安全与隐私**<br>`sec-privacy` | 漏洞挖掘、攻防机制、密码协议验证、差分隐私/联邦学习、侧信道与供应链安全 | 显式**威胁模型（攻击者能力、知识边界、TCB）**、断网沙箱 PoC 验证、FPR/FNR 权衡曲线、性能损耗与隐私预算 $(\varepsilon,\delta)$ 核算 | **安全伦理红线**：PoC 强制锁死本地断网容器/授权靶场，严禁探测未授权公网目标；防御方案须经自适应攻击者（Adaptive Attacker）检验，防梯度掩码伪防御 |
| **6. 人机交互与实证研究**<br>`hci-empirical` | 交互系统/UI 范式、开发者行为实证、开源仓库挖掘（MSR）、混合方法研究 | 预设 RQ 与统计方案、效应量（Cohen's $d$ / Cliff's $\delta$）+ 多重检验校正（BH/Bonferroni）、定性编码一致性（$\kappa/\alpha$） | **伦理真实性红线**：严禁将 LLM 角色扮演（Persona）伪装成真实人类受试者实证数据；拉丁方平衡顺序效应，透明声明四大效度威胁，严禁 p-hacking |

---

## 3. 三类任务起点自适应入口（Adaptive Entry Points）

总控（`coordinator`）与科研负责人（`res-lead`）在课题启动首波（Wave 0/1）自动判定输入属于 **A / B / C** 哪类起点，按专属协议收敛契约后再派发执行：

| 入口类型 | 触发输入特征 | 首波核心动作（Wave 1 收敛协议） | 必产契约文件（`work/plan/`） |
| :--- | :--- | :--- | :--- |
| **起点 A**<br>论文 / 待复核发现 | 用户给定一篇或多篇论文、开源仓库、技术报告或某项具体实验/理论声称 | 1. `@res-librarian` 提取原文**核心主张（Claims）**、**支撑证据（Evidence）**与**成立前提（Assumptions/Conditions）**；<br>2. `@res-lead` 明确锁定研究模式为**复核（Replication：检验原结论在宣称条件与扰动下是否复现）**或**延伸（Extension：放宽假设、改进瓶颈或寻找失效边界）**；未指明时默认**先最小复核冒烟、再延伸改进**。 | `work/plan/claim-matrix.md`<br>`work/plan/problem-sheet.md` |
| **起点 B**<br>模糊方向 / 已有材料 / 仅资源约束 | 用户仅给宽泛方向、一批本地数据集/日志/代码草稿，或“我有 X 小时/算力，探索某方向” | 1. `@res-librarian` + `@res-scheduler` 盘点已有材料、文献空白与可用算力/时间/Token 预算（初始化 `.eureka-research-swarm/budget.json`）；<br>2. `@res-lead` 生成 2~3 个候选研究问题，按**「科学信息增益 × 预算内可行性」**打分排序，收敛出最高价值的最小切入点（Narrowest Falsifiable Wedge）。 | `work/literature/inventory-and-gaps.md`<br>`work/plan/problem-sheet.md` |
| **起点 C**<br>明确研究问题或交付目标 | 用户直接给出清晰的研究假说、待证命题或明确单项交付物（如综述/证明/评测） | 1. **证据倒推法（Evidence-First Inversion）**：`@res-lead` 与 `@res-methodologist` 先定义回答该问题**最少需要哪些决定性证据**与**客观达标/证伪判据（Falsifiable Stopping Criteria）**；<br>2. 再选定最简充分研究路线、对照基线与最小冒烟门禁。 | `work/plan/problem-sheet.md`<br>`work/plan/method-protocol.md` |

> **非阻塞自治原则**：Swarm 内部默认根据上述协议自主做出清晰果断的基线决策；仅当遇到不可调和的价值取向歧义、缺失外部私有凭据/数据、或触及破坏性/付费外部操作时，才由 `@coordinator` 向用户发起最小化澄清。

---

## 4. `13 + 1` 标准角色体系与全量配置规范

### 4.1 命名防撞与多 Swarm 共存铁律
- **零碰撞角色命名**：所有内置与动态铸造角色**严禁**以 `pm-`、`qa-`、`reviewer`、`coordinator`、`all`、`monitor`、`narrator` 开头（彻底避开 `gstack-swarm` 全局守卫正则 `/^(pm-|qa-|reviewer)/i`），统一采用清晰的四组语义前缀：
  - 科研协作组：`res-*`（8 个 Worker + `coordinator` 总控 = 9 类）
  - 框架搭建组：`fw-*`（4 个 Worker，需搭建/重构实验工程底座时按需启用）
  - 元角色铸造组：`role-foundry`（第 14 类元角色，其动态铸造出的特种角色统一强制使用 `ext-<slug>` 前缀）
- **自包含派单标记**：所有派单 `brief` 首行必须包含 `[swarm:eureka-research-swarm]`，确保 `PreToolUse` 与 `Stop` 钩子仅对本插件会话生效，无关对话 ~1ms 极速短路放行。

### 4.2 14 个角色逐一配置要求总表

| # | 角色 Roster 名 | 技能目录（`plugin/skills/`） | 核心职责边界 | 标准输入路径 | 独占写权限（`allow`）与硬件禁写（`deny`） | 核心 CS 科研技巧 | 推荐 MCP（带前缀）与 CLI | `Stop` 门禁状态码与磁盘校验 |
| :- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `coordinator` | `eureka-research-swarm` | 接任务与总预算，识别 A/B/C 入口与 `Lite/Standard/Full` 阵型，编排交接、裁决 3-Strike 升级分歧，决定自动开启下一轮或收尾 | 用户指令、`work/reviews/**`、`budget.json`、`ledger.jsonl` | 总控豁免 Worker 写锁（仅维护 `plan.json`、`.eureka-research-swarm/**` 与最终汇总说明，不代写实验原始数据） | 证据驱动状态机编排、跨轮预算门禁、防轮询事件唤醒（`swarm_wait`） | `research-ledger-cli.mjs`、`swarm-lock-cli.mjs`、`swarm_pane` | 原生总控回合；收尾前发无 `@` 的 `[done]` |
| **2** | `res-lead` | `eureka-research-swarm-lead` | 锁定研究问题、科学目标与达标/证伪判据；每轮结束后结合新证据决定下一轮最值得回答的核心未知 | 用户需求、`work/literature/**`、`ledger.jsonl`、`work/reviews/**` | **Allow**: `work/plan/**`, `.eureka-research-swarm/**`<br>**Deny**: `work/experiments/**`, `work/deliverables/**`, `work/framework/**` | 最小可证伪切入点（Narrowest Wedge）、假设树锚点定义、反例与负结果价值重估 | `research-ledger-cli.mjs`、`eureka-research-swarm-openalex` | `LEAD_STATUS: READY \| CONCLUDE \| NEEDS_INPUT` + 校验 `work/plan/` 与 `ownership.json` 非空 |
| **3** | `res-librarian` | `eureka-research-swarm-librarian` | 检索原始论文（含 arXiv LaTeX 源码）、官方代码与基准集；标明**已证实事实、学界争议与证据缺口**，杜绝二手摘要幻觉 | `work/plan/problem-sheet.md`、外部文献库与代码库 | **Allow**: `work/literature/**`<br>**Deny**: `work/experiments/**`, `work/deliverables/**`, `work/reviews/**` | STORM 四视角破盲区 + PaperQA2 原文级引文定位与撤稿/矛盾核查、新颖性查重（Novelty Gate） | `eureka-research-swarm-arxiv`, `semantic-scholar`, `openalex`, `dblp-crossref`, `zotero`, `github` | `LIT_STATUS: READY \| BLOCKED` + 校验 `work/literature/` 下存在带出处引用的非空文件 |
| **4** | `res-methodologist` | `eureka-research-swarm-methodologist` | 按 CS 子领域选定研究方法，定义决定性证据要求、评价指标、算力对齐公平基线、消融矩阵或证明路线，以及最小冒烟用例 | `work/plan/problem-sheet.md`, `work/literature/**`, `cs-domain-playbooks.md` | **Allow**: `work/plan/**`<br>**Deny**: `work/experiments/**`, `work/deliverables/**`, `work/reviews/**` | 基线先行锁定（Baseline Lock）、控制变量单因子原子变更、预注册指标防刷榜、效度威胁预判 | `eureka-research-swarm-arxiv`, `github`, `smt-solver` | `METHOD_STATUS: READY \| BLOCKED` + 校验 `work/plan/method-protocol.md` 存在且非空 |
| **5** | `res-specialist`<br>*(支持 `tasks` 分片 `1..k`)* | `eureka-research-swarm-specialist` | 执行形式化推导、系统压测、模型实验、安全沙箱 PoC 或实证统计；**先过最小冒烟再跑全量**，留存不可篡改原始记录与数据/特征版本 | `work/plan/**`, `work/framework/**`, `work/literature/**` | **Allow**: `work/experiments/**`（分片可收窄至 `runs/<slice>/**`）<br>**Deny**: `work/reviews/**`, `work/repro-reports/**`, `.eureka-research-swarm/**` | ARIS 最小配置冒烟先行（Smoke-Test Gate）、单轮原子改动、随机种子与环境固化、异常/负结果原样落盘 | 按方向挂载 `lean-lsp`, `smt-solver`, `semgrep`, `playwright` + 本地 `hyperfine`/`perf`/`duckdb` | `EXPERIMENT_STATUS: READY_FOR_REVIEW \| REVISED \| BLOCKED` + 校验 `work/experiments/` 非空 |
| **6** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | 对齐多分片/多轮次实验与推导结果，解释一致性与反常冲突，撰写结论、证据链、**精确适用边界与局限性**及最终交付文档 | `work/plan/**`, `work/literature/**`, `work/experiments/**`, `work/extensions/**`, `ledger.jsonl` | **Allow**: `work/deliverables/**`, `work/drafts/**`<br>**Deny**: `work/experiments/**/raw/**`, `work/reviews/**` | Result-to-Claim 逐条证据映射表、正/负/反例/证据不足五要素规范表达、效度威胁透明披露 | `eureka-research-swarm-dblp-crossref`、`duckdb`/`python` 图表、`tectonic`/`latexmk` | `SYNTHESIS_STATUS: READY_FOR_REVIEW \| REVISED \| BLOCKED` + 校验 `work/deliverables/` 非空 |
| **7** | `res-reviewer` | `eureka-research-swarm-reviewer` | **零信任独立科学评审**：核查方法能否回答问题、主张-证据闭环、图表与原始 CSV 一致性，签发通过、定向补实验或收敛表述意见 | `work/plan/**`, `work/experiments/**`, `work/deliverables/**`, `work/extensions/**`, `work/repro-reports/**` | **Allow**: `work/reviews/**`（**内核级 `BUILT_IN_INVARIANTS` 锁死严禁写任何生产/实验/代码目录**） | HKUDS 双层核查、ARIS 定向触发补实验（`NEEDS_MORE_EVIDENCE`）、VLM 多模态审视图表（误差棒/截断轴）、幽灵引用抽检 | `read_file`（多模态验图/PDF）、`semantic-scholar`, `dblp-crossref`, `lean-lsp`（只读） | `VERDICT: PASS \| REVISE`（细分子码：`REWORK_IMPL \| NEEDS_MORE_EVIDENCE \| DOWNGRADE_CLAIM`）+ 校验 `work/reviews/` 非空 |
| **8** | `res-evolver` | `eureka-research-swarm-evolver` | 对比历轮版本账本（`ledger.jsonl`），诊断瓶颈根因，对路线执行 **保留（`KEEP`）/ 改进（`MODIFY`）/ 分叉（`BRANCH`）/ 淘汰（`PRUNE`）**，明确下一版原子改动点 | `ledger.jsonl`, `budget.json`, `work/experiments/**`, `work/reviews/**` | **Allow**: `work/plan/evolution/**`, `.eureka-research-swarm/ledger.jsonl`<br>**Deny**: `work/experiments/**/raw/**`, `work/deliverables/**`, `work/reviews/**` | AIDE / BFTS 演化树算子、死胡同剪枝记忆防重复踩坑、导出跨轮高信噪比账本摘要免除长上下文口头传话 | `research-ledger-cli.mjs`（`append` / `summary`） | `EVOLVE_DECISION: KEEP \| MODIFY \| BRANCH \| PRUNE \| CONCLUDE` + 校验账本/演化记录落盘 |
| **9** | `res-scheduler` | `eureka-research-swarm-scheduler` | 在总预算内统筹 CPU/GPU、运行时长与 API/Token 配额；执行**冒烟门禁签核**、优先级排队、并行度控制与指纹缓存复用判定 | `budget.json`, `cache-index.json`, `work/plan/method-protocol.md` | **Allow**: `work/plan/schedule/**`, `.eureka-research-swarm/budget.json`, `.eureka-research-swarm/cache-index.json`<br>**Deny**: `work/experiments/**/raw/**`, `work/deliverables/**` | 未见 `SMOKE_TEST_PASSED` 拒批全量算力、80% 软阈值收窄分支转消融 / 100% 硬阈值结题、配置指纹去重复用 | `research-ledger-cli.mjs`、系统资源只读探针（`nvidia-smi` / `os`） | `SCHEDULE_STATUS: APPROVED \| QUEUED \| CACHE_HIT \| BUDGET_EXHAUSTED` + 校验 `budget.json` 存在 |
| **10** | `fw-architect` | `eureka-research-swarm-arch` | *(按需启用)* 定义实验工程底座的模块边界、统一数据集加载器、方法插件接口与标准评测输出 Schema，使多方法零改造接入同一流水线 | `work/plan/problem-sheet.md`, `work/plan/method-protocol.md` | **Allow**: `work/plan/framework/**`, `work/framework/interfaces/**`<br>**Deny**: `work/experiments/**/raw/**`, `work/deliverables/**`, `work/reviews/**` | 评测器与被测算法物理隔离（防算法篡改打分器）、确定性配置驱动（Config-Driven Runner）、最小接口契约 | 代码检索 CLI、`eureka-research-swarm-github` | `ARCH_STATUS: READY \| BLOCKED` + 校验 `work/plan/framework/` 或接口定义非空 |
| **11** | `fw-developer`<br>*(支持 `tasks` 分片 `1..k`)* | `eureka-research-swarm-dev` | *(按需启用)* 按接口契约并行实现数据预处理、核心算法组件、基准适配器或指标统计模块，并附带模块级单元测试 | `work/plan/framework/**`, `work/framework/interfaces/**` | **Allow**: `work/framework/modules/**`（并发改同仓源码时配合 `workspace: "share"`）<br>**Deny**: `work/reviews/**`, `work/repro-reports/**`, `work/deliverables/**` | 纯函数确定性数据处理、固定随机种子透传、快速失败断言与模块单测自检 | 语言原生构建与单测工具链 | `DEV_STATUS: READY_FOR_INTEGRATION \| REVISED \| BLOCKED` + 校验 `work/framework/modules/` 非空 |
| **12** | `fw-integrator` | `eureka-research-swarm-integrator` | *(按需启用)* 组装各开发模块、依赖锁文件、数据集路径与运行环境，打通一键端到端最小冒烟流水线（Smoke Pipeline） | `work/framework/modules/**`, `work/plan/framework/**` | **Allow**: `work/framework/**`<br>**Deny**: `work/reviews/**`, `work/repro-reports/**`, `work/deliverables/**` | 环境依赖版本锁死、一键冒烟脚本封装、标准 JSON 指标产物落盘校验 | 环境与包管理工具（`npm`/`uv`/`pip`/`cargo` 等） | `INTEGRATION_STATUS: PIPELINE_READY \| REVISED \| BLOCKED` + 校验 `work/framework/` 非空 |
| **13** | `fw-reproducer` | `eureka-research-swarm-reproducer` | *(按需启用)* **零信任 Clean-Room 复现工程师**：不依赖口头说明，仅凭已落盘命令、环境配置与随机种子独立复跑端到端流程，核查结果数值一致性 | `work/framework/**`, `work/experiments/**/raw/**`, `work/plan/**` | **Allow**: `work/repro-reports/**`（**内核级 `BUILT_IN_INVARIANTS` 锁死严禁修改框架源码、原始实验数据与最终交付物**） | Clean-Room 盲测复跑、数值容差范围核验（Determinism & Tolerance Check）、隐式未提交状态/硬编码路径揪出 | 隔离执行环境与校验脚本 | `REPRO_VERDICT: REPRODUCIBLE \| NON_REPRODUCIBLE`（或 `[escalate]`）+ 校验 `work/repro-reports/` 非空 |
| **14** | `role-foundry` | `eureka-research-swarm-foundry` | *(按需启用)* **标准角色铸造师**：当现有 13 类角色无法满足特种专业需求时，按 7 项统一安全与质量标准铸造 `ext-<slug>` 新角色并注册权限锁 | 总控或 `res-lead` 的特种能力需求、`ownership.json` | **Allow**: `.eureka-research-swarm/custom-skills/**`, `.eureka-research-swarm/ownership.json`, `work/plan/foundry/**`<br>**Deny**: `work/experiments/**`, `work/deliverables/**`, `work/reviews/**` | 先查复用防角色膨胀、最小权限沙箱隔离、标准 `Stop` 契约注入、强制绑定独立评审闭环 | `forge-agent-cli.mjs` | `FOUNDRY_STATUS: FORGED \| REUSED_EXISTING \| BLOCKED` + 校验新角色 `SKILL.md` 与 `ownership.json` 已落盘 |

---

## 5. 第 14 类关键元角色：`role-foundry`（标准角色铸造师）深度规范

当课题需要现有 13 类标准岗位之外的特种科研能力（例如：科研配图美化师 `ext-figure-stylist`、LaTeX 顶会排版润色师 `ext-latex-polish`、Lean 4 形式化证明助手 `ext-lean-prover`、SMT 反例搜索员 `ext-smt-hunter`、Fuzzing 漏洞挖掘员 `ext-fuzz-driver`、实证匿名化合规员 `ext-irb-scrubber`）时，总控拉起 `@role-foundry` 通过原生 CLI `plugin/hooks/forge-agent-cli.mjs` 完成标准化铸造：

### 5.1 反膨胀复用门禁（Reuse-Before-Forge Gate）
`@role-foundry` 接单后先核查：若该需求仅是常规实验分片（直接给 `res-specialist` 传入子领域 `brief` 即可完成，无需独立工具链、专属验收量表或隔离目录），则立即返回 `FOUNDRY_STATUS: REUSED_EXISTING` 并给出对应的 `res-specialist` 派单模板，拒绝制造冗余角色浪费上下文配额。

### 5.2 标准化铸造七大硬性契约（7-Point Foundry Standard）
一旦确认需要新角色，必须通过 `forge-agent-cli.mjs` 一次性原子生成并校验以下全部要素：
1. **防冲突命名强校验**：角色名必须严格匹配正则 `^ext-[a-z0-9][a-z0-9-]{1,19}$`（总长 ≤ 24 字符，符合 Antigravity `/swarm` 规范；天然避开 `gstack-swarm` 守卫词与内置保留字）。
2. **精炼标准化 `SKILL.md`（60~90 行）**：落盘至 `.eureka-research-swarm/custom-skills/ext-<slug>/SKILL.md`，含合法 YAML frontmatter、角色定位、禁止事项、作业步骤、防编造规则与 `Stop` 自检清单。
3. **显式只读输入与独占输出路径**：固定分配独占写沙箱 `work/extensions/ext-<slug>/**`，严禁直接覆盖上游原始实验记录或他人草稿。
4. **自动原子注册 `ownership.json`**：向 `.eureka-research-swarm/ownership.json` 写入该角色的 `allow`（`["work/extensions/ext-<slug>/**"]`）与 `deny`（`["work/reviews/**", "work/repro-reports/**", "work/experiments/**/raw/**", ".eureka-research-swarm/**"]`），立刻受 `PreToolUse` 硬件写锁约束。
5. **工具与带前缀 MCP 声明**：明确列出所需本地 CLI 或 `eureka-research-swarm-*` MCP 服务，并规定工具缺失时的优雅降级或 `BLOCKED` 上报行为。
6. **客观验收量表与原生 `Stop` 契约联动**：`stop-gate.mjs` 原生识别所有加载 `custom-skills/ext-<slug>/SKILL.md` 的扩展角色，强制核验回合结束时包含 `EXT_DELIVERABLE_STATUS: READY_FOR_REVIEW | REVISED | BLOCKED` 且 `work/extensions/ext-<slug>/` 下存在非空物理产物。
7. **强制接入零信任独立评审闭环 + 自包含派单 `brief`**：生成的 `[swarm:eureka-research-swarm]` 派单模板首行带插件标记，且完工交接对象**必须指向 `@res-reviewer`（代码/可执行产物同时指向 `@fw-reproducer`）**——任何动态铸造角色绝不允许绕过独立核验直接进入最终交付！

---

## 6. 工作区文件与状态账本标准拓扑

所有课题运行态严格收敛在工作区的 `.eureka-research-swarm/`（控制与账本面）与 `work/`（研究数据与交付面）下，支撑零冲突并发与 Clean-Room 审计：

```text
<project-workspace>/
├── .eureka-research-swarm/                      # 控制面与持久化演进账本（由 CLI 原子读写）
│   ├── ownership.json                           # 声明式角色读写白名单/黑名单（PreToolUse 强校验）
│   ├── budget.json                              # 轮次上限、CPU/GPU/时长、API/Token 预算与告警阈值
│   ├── ledger.jsonl                             # 跨轮演进只追加账本（假设、配置指纹、指标、评审结论、演化算子）
│   ├── cache-index.json                         # Stage 2 同条件配置指纹 -> 历史有效结果映射与容错重试计数
│   └── custom-skills/ext-<slug>/SKILL.md        # role-foundry 铸造的标准化扩展角色技能
└── work/                                        # 研究执行与交付数据面
    ├── plan/                                    # 问题单、主张拆解表、方法与评测协议、框架接口、排期方案
    ├── literature/                              # 溯源文献笔记、事实/争议/缺口矩阵、基线仓库盘点、BibTeX
    ├── framework/                               # 按需搭建的统一实验底座（interfaces/、modules/、pipeline/）
    ├── experiments/
    │   └── runs/<round>-<route-or-slice>/
    │       ├── raw/                             # 【不可篡改原始记录】命令、种子、Commit、环境、原始日志、数据版本
    │       └── analysis/                        # 统计表、消融对比、推导过程与可视化图表
    ├── extensions/ext-<slug>/                   # 扩展角色独占输出沙箱
    ├── repro-reports/                           # fw-reproducer 独占 Clean-Room 复现核验报告
    ├── reviews/                                 # res-reviewer 独占零信任独立科学评审报告
    └── deliverables/                            # res-synthesizer 最终交付物（正结果/负结果/反例/综述/论文草稿）
```

---

## 7. 跨轮科研探索 vs. 3-Strike 缺陷熔断双轨制

为彻底解决自动化科研中“遇到工程 Bug 轻易放弃”或“遇到科学负结果死磕造假”的两极失控，系统实行严格的**双轨分流状态机**：

```text
                         ┌─── VERDICT: REVISE（实现偏离协议 / 漏跑对照 / 引用失实 / 代码缺陷）
                         │       └──► 【轨道一：同轮次缺陷修复闭环】打回原责任人精准修复（最多 3 轮；满 3 轮未决 -> @coordinator [escalate]）
[res-specialist / ext-*] │
   产出并过冒烟门禁 ──────┼──► [@res-reviewer / @fw-reproducer 独立核查]
                         │
                         └─── VERDICT: PASS（实现忠实、证据有效——无论结果是正向突破、反例还是负结果！）
                                 └──► 封存本轮记录写入 ledger.jsonl ──► 【轨道二：跨轮科学探索闭环】
                                                                            │
                                                      [@res-evolver + @res-lead + @res-scheduler]
                                                                            │
                                           ┌────────────────────────────────┴────────────────────────────────┐
                                           ▼                                                                 ▼
                         继续下一轮 R_{t+1}（预算充足且未达收敛判据）                          触发任一停止判据 -> CONCLUDE
                         算子：KEEP（锁基线）/ MODIFY（单变量改进）/                           交由 @res-synthesizer 汇总完整证据链
                               BRANCH（并行分叉）/ PRUNE（淘汰死路并记账）                      经 @res-reviewer 终审后自动收尾交付
```

### 7.1 四大自动停止与收敛判据（Autonomous Stopping Criteria）
满足以下任一条件时，`@res-lead` / `@coordinator` 立即停止开启新实验轮次，转入 `@res-synthesizer` 收尾交付：
1. **目标证据达标或命题证伪（Evidence Sufficiency / Falsification）**：预设达标判据已满足，或已构造出经严格核验的反例/不可能性证明（`VERDICT: PASS`）。
2. **边际科学收益递减（Diminishing Returns）**：连续 `2` 轮有效迭代在核心指标上未产生超过预设显著性阈值 $\epsilon$ 的进展，且无剩余高先验未测假设。
3. **资源或轮次预算触顶（Budget Ceiling Reached）**：`budget.json` 剩余轮次、时长或算力不足以支撑下一次完整的“冒烟 + 全量评测”闭环（由 `@res-scheduler` 发出 `BUDGET_EXHAUSTED` 信号，基于已有全部有效正/负证据诚实结题）。
4. **外部硬阻断（Hard External Blocker）**：依赖用户未提供的私有闭源数据/硬件且无法通过公开替代集或理论边界分析绕过，诚实交付 `INSUFFICIENT_EVIDENCE` 报告并列出补证清单。

---

## 8. 小课题轻量化兼岗阵型预设（Lite / Standard / Full Presets）

总控根据课题复杂度、是否需要新搭软件底座及 Token/算力预算，在启动时自动匹配三档阵型，避免“杀鸡用牛刀”：

| 阵型档位 | 适用场景判据 | 实际拉起 Worker 数 | 角色合并（兼岗）映射规则 |
| :--- | :--- | :--- | :--- |
| **`Lite` 轻量化阵型** | 单篇论文快速复核、单一引理证明/反例检验、聚焦型微综述、单脚本小实验、低 Token 预算任务 | **3 个核心 Worker**<br>*(+ 可选 `monitor`)* | - `coordinator` 兼管预算与单链账本记录；<br>- **`res-lead`** 兼任 `librarian` + `methodologist`（一次性输出文献核查、方法协议与 `ownership.json`）；<br>- **`res-specialist`**（可分片）兼任实验/推导执行与 `synthesizer` 交付撰写；<br>- **`res-reviewer`** 保持独立零信任终审。 |
| **`Standard` 标准科研阵型**<br>*(默认完整课题)* | 基于现有开源库/工具链开展多轮探索、多基线消融、跨视角文献综述或系统/实证分析课题 | **6 ~ 8 个 Worker**<br>*(+ `monitor`)* | 启用完整科研协作组：`res-lead`、`res-librarian`、`res-methodologist`、`res-specialist (1..k)`、`res-synthesizer`、`res-reviewer`、`res-evolver`；多卡/严格配额或 Stage 2 并行队列时拉起 `res-scheduler`。无需拉起 `fw-*` 框架组。 |
| **`Full` 全栈底座阵型** | 需从零构建或大规模重构多模块评测框架、编译器插件、分布式实验床或新型特种工具链的大型课题 | **10 ~ 14+ 个 Worker**<br>*(+ `monitor`)* | 科研协作组全员 + 框架搭建组（`fw-architect`、`fw-developer-1..k`、`fw-integrator`、`fw-reproducer`）+ 按需调用 `role-foundry` 铸造特种 `ext-*` 角色。 |

> **绝对禁止兼岗红线（Zero-Trust Anti-Consolidation Invariants）**：
> 1. 无论在 `Lite`、`Standard` 还是 `Full` 阵型下，**`res-reviewer` 绝对禁止与任何规划、执行、综合或扩展角色合并由同一 Agent 兼任**。
> 2. 只要启用了框架搭建组，**`fw-reproducer` 绝对禁止由编写该框架代码的 `fw-developer` 或 `fw-integrator` 兼任**。

---

## 9. 两阶段演进路线图（Two-Stage Evolution Roadmap）

| 维度 | Stage 1：单路线全自动闭环与全 CS 通用底座（本次核心交付基线） | Stage 2：资源排队并行流水线、指纹复用与容错调度（进阶能力层） |
| :--- | :--- | :--- |
| **核心目标** | 跑通从 A/B/C 任一起点输入 -> 自动规划 -> 最小冒烟 -> 执行存证 -> 零信任评审 -> 跨轮自动迭代 -> 收尾交付的完整闭环 | 在总预算约束下高效支撑多假设分叉（`BRANCH`）并行探索，最大化单位算力与 Token 的科学信息产出 |
| **编排与调度机制** | 串行/同质分片（`tasks`）推进单主线研究；本轮评审通过且未达停止判据时，总控结合 `res-evolver` 决策**自动触发下一轮**，无需人工干预 | `res-scheduler` 按 `信息增益 / 预估成本` 维护优先级任务队列；强制**先过冒烟门禁再分配全量 GPU/CPU 槽位**，动态控制并发 Worker 数 |
| **结果复用与防重算** | `ledger.jsonl` 结构化记录历轮假设、参数、指标与死胡同原因，防止跨轮重复已淘汰方案 | `cache-index.json` 计算标准化配置指纹 `SHA-256(代码树哈希 + 数据集版本 + 方法参数 + 环境配置 + 随机种子)`，同条件对照实验直接 `O(1)` 命中复用 |
| **异常处理与重试策略** | 严格区分**实现缺陷**（走 3-Strike 修复熔断）与**科学负结果**（正常记账推进下一轮或诚实结题） | 细化三类故障分流：(1) **瞬态基础设施故障**（OOM 降批、API 429/超时、端口锁冲突）在剩余预算内自动退避重试（上限 2 次）；(2) **确定性代码缺陷**走 3-Strike 修复；(3) **科学证伪/负结果**零重试直接固化证据 |
| **验收里程碑** | 1. 通过 `npm run validate` 官方插件规范与多 Swarm 共存零警告校验；<br>2. 覆盖**四类代表性 CS 任务原型**验证（① 形式化证明/反例构造；② 系统/SE 原型基准评测；③ AI/ML 消融与负结果边界分析；④ 论文主张独立复核与实证综述）；<br>3. `forge-agent-cli.mjs` 与 `research-ledger-cli.mjs` 单元与集成测试全绿。 | 1. 多分叉并发队列与资源配额硬上限压测全绿；<br>2. 相同配置指纹跨轮/跨分支 100% 命中缓存零重复开销；<br>3. 瞬态故障注入（模拟 API 限流/显存溢出）在预算红线内自动恢复或安全降级结题。 |
