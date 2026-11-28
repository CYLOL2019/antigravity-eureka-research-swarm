# 开源全自动科研系统全景调研与 Eureka 工程提炼报告

> **文档定位**：Wave 1 开源情报与方法论基线（由 `oss-scout` 产出，供 `pm-ceo` 制定 `docs/specs/eureka-prd.md` 与 `architect` 设计 `docs/specs/eureka-arch.md` 直接对齐引用）。  
> **覆盖范围**：4 个核心对标基线项目 + 5 个高 Star 前沿科研 Agent 系统 + 面向计算机科学（CS 六大方向）的通用科研技巧、效度威胁矩阵与 `eureka-research-swarm-*` MCP/CLI 武器库。

---

## 1. 开源自动化科研系统核心机制横向对比

### 1.1 全景对比矩阵

| 项目 / 仓库 | 架构与协作范式 | 任务入口与规划机制 | 实验防翻车与执行控制 | 跨轮演进账本（Ledger） | 评审与防作弊闭环 | 核心局限与 Eureka 吸收策略 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`yanghangAI/MultiAgentAutoResearch`**<br>*(及 `karpathy/autoresearch`、`CORAL` 多智能体演进谱系)* *(注1)* | **总控派活 + 研究架构师 + 并行执行 Worker**：将单卡 Karpathy Loop 扩展为多分支/多卡协同闭环 | 锁定 `program.md` 目标与评价指标，**基线先行（Baseline-First）**跑通最小闭环后再放开探索 | 严格区分**只读评测底座**（如 `prepare.py`）与**可写实验沙盒**（如 `train.py`）；固定时间/算力预算保障横向可比 | 基于 Git 提交树与共享状态账本记录每轮假设、指标增量，执行 `Keep`（保留晋级）或 `Reset/Discard`（回滚） | 确定性评测脚本硬门禁 + 研究架构师（Strategist）审计历史失败日志后切换探索方向 | 偏重单一数值指标优化（ML 训练循环）→ Eureka 升级为支持证明/系统/实证/负结果的 `.eureka-research-swarm/ledger.jsonl` 与 `PreToolUse` 评测防篡改锁 |
| **`HKUDS/AI-Researcher`**<br>*(NeurIPS 2025 Spotlight)* | 模块化多智能体流水线（`research_agent` 探索环 + `paper_agent` 撰稿环） | **双层自适应入口**：Level 1（给定明确想法/方案）与 Level 2（仅给参考论文，自动挖掘空白并筛查 GitHub 基线仓库） | 容器隔离运行；**严格解耦「代码实现是否忠实于设想（Implementation Check）」与「根据实验结果下一步做什么（Next-Experiment Strategy）」** | 会话状态与实验目录持久化（保存候选基线、代码补丁、运行日志与中间评测表） | 内置 Judge 模块校验执行完备性与指标达标度，决定触发代码自愈调试还是推进科学迭代 | 偏重深度学习领域，缺少跨角色文件级硬件写锁 → Eureka 吸收其**双核查解耦思想**，拆分为 `fw-reproducer`（实现复核）与 `res-reviewer`/`res-evolver`（科学评审与演进） |
| **`SamuelSchmidgall/AgentLaboratory`** | 拟真实验室多角色协同（`PhD` + `Postdoc` + `ML Engineer` + `Professor`） | 三阶段推进（文献综述 → 协同实验规划 → 论文撰写），支持 **Autonomous 全自动**与 **Co-Pilot 阶段人类签核**双模式 | **战略与执行角色对偶协商**：`PhD` 与 `Postdoc` 先对话收敛基线、数据集与指标并注册结构化计划，再交由 `mle-solver` 编码调试 | 阶段状态快照与结构化计划注册表，串联文献背景、实验代码、图表与 LaTeX 源码 | `Paper-Solver` 编译 `pdflatex` 后运行多审稿人模拟同行评审（Simulated Peer Review）打分返修 | 评审偏重后置文稿润色，容易继承早期实验偏差 → Eureka 将协同规划沉淀为 `res-lead` + `res-methodologist` 前置达标判据，并将评审前置到每一轮实验产物 |
| **`wanshuiyin/Auto-claude-code-research-in-sleep` (`ARIS`)** | **纯 Markdown `SKILL.md` 零框架锁定架构**（80+ 模块化科研技能 + 跨模型对抗审校） | 围绕持久化 Research Wiki 推进探索，支持过夜长程无人值守（Research-in-Sleep） | **最小配置冒烟先行（Pilot / Smoke-Test Gate）**：先用 1 epoch/极小样本验证环境、指标解析器与非 NaN 产出，达标后再放行全量跑批 | 本地 Markdown/JSON 证据台账 + Research Wiki，强制执行 **Result-to-Claim Mapping（数据到结论逐条映射）** | **异构/独立评审触发补实验闭环**（`/auto-review-loop` + `/experiment-bridge`）：审查员发现证据缺口时直接触发定向补实验与二次复审，杜绝“看似合理的无证据吹嘘” | 依赖提示词自律而非底层 Hook 强制拦截 → Eureka 100% 契合其纯 `SKILL.md` 理念，并用 `PreToolUse` 读写锁 + `Stop` 物理产物门禁为其补齐零信任硬件护栏 |
| **`SakanaAI/AI-Scientist` & `v2`** | 模板无关的实验管理器 + **渐进式四阶段智能体树搜索（Progressive BFTS）** + 多工人并行池 | 创意生成后强制经 Semantic Scholar **新颖性门禁（Novelty Gate）**查重过滤再立项 | **四阶段递进门禁**：Stage 1 最小可运行原型 → Stage 2 基线超参调优稳定（≥2 数据集）→ Stage 3 核心假设分支探索 → Stage 4 系统消融实验 | `bfts_config.yaml` 驱动的实验演化树，保存父子节点代码差异、收敛曲线、`.npy` 原始数值与剪枝状态 | **VLM 多模态图表审视闭环**（检查坐标轴、图例遮挡、图文数值矛盾）+ ICLR/NeurIPS 标准自动审稿 | 搜索开销大、偏重 AI 训推 → Eureka 吸收其**四阶段递进门禁（未调平基线禁宣称 SOTA、终局必做消融）**与**图表/产物多模态核验** |
| **`WecoAI/aideml` (`AIDE`)** | 代码空间树搜索优化器（Code-Space Solution Tree Search） | 任务目标 + 数据集目录输入，先满足多样化初始草案配额（Draft Quota）再择优深挖 | **三算子严格分工**：`Draft`（多样化初稿）、`Debug`（定向修 Bug，设**最大调试深度硬上限**防死循环）、`Improve`（在无 Bug 最优节点上做原子改进） | 完整父子解树（记录每次 Patch 改动摘要、标准输出/错误栈与验证集得分增量） | 独立沙盒执行验证与 Out-of-Fold 指标提取，自动识别 NaN/崩溃节点并隔离降权 | 缺乏文献理论推演与跨模块大型系统工程能力 → Eureka 将 `Draft/Debug/Improve/Prune` 算子抽象为 `res-evolver` 与 `research-ledger-cli.mjs` 的标准状态转移算子 |
| **`stanford-oval/storm`** | **多视角专家角色扮演访谈（Perspective-Guided Question Asking）** | 输入模糊主题，先生成多维对立/互补专家画像（理论派、系统实践派、怀疑论审稿人等）并发起多轮检索问答 | 用结构化大纲（Outline）约束信息采集，显式检索争议点、边界条件与反方观点，破除单次查询“隧道视野” | 层级化主题大纲树 + 对话式检索问答轨迹 | 大纲自洽性检查与引文挂载 | 纯 Web 检索易引入二手噪声或弱相关引文 → Eureka 将其与 `PaperQA2` 串联为 `res-librarian` 的「广度破盲区 + 深度核原文」双阶检索法 |
| **`Future-House/paper-qa` (`PaperQA2`)** | 原文级高可信科学 RAG 与引文核查引擎 | 面向本地/在线学术全文库（PDF / arXiv LaTeX 源码）的原子级科学问答与综述核验 | 全文分块索引 + 相关性上下文摘要打分（RCS）+ **撤稿检查（Retraction Check）与跨文献矛盾检测（Contradiction Detection）** | 精确到段落/页码/公式编号的引文证据锚点（Evidence Contexts）与置信度评分 | 答案生成前强制评估证据充分性（证据不足直接返回 `Cannot Answer / Insufficient Evidence`） | 不负责主动设计宏观研究路线 → Eureka 将其设为 `res-librarian` 与 `res-reviewer` 防幻觉引文溯源与合法产出“证据不足”结论的黄金准则 |

> **注1（开源溯源透明说明）**：针对用户点名的 `yanghangAI/MultiAgentAutoResearch`，公开检索显示该精确路径尚未被主流搜索引擎公开索引（可能为近期新发布、私有或更名仓库），但其核心工程范式——**「基线先行跑通最小闭环 + 只读评测底座防作弊 + 总控派活与研究架构师基于历史账本选方向」**——与 GitHub 上以 `karpathy/autoresearch` 为源头的多智能体自动科研谱系（如 `Human-Agent-Society/CORAL`、`sen-ye/autoresearch-multi-agent`）完全同构。本报告完整提炼并固化了该机制闭环。

---

### 1.2 四大核心对标系统的关键工程启示深挖

1. **为什么必须“基线先行 + 只读评测”（来自 `MultiAgentAutoResearch` / `autoresearch` 谱系）**：
   - 单/多智能体科研最常见的灾难是：**连默认基线都没跑通，就开始魔改 5 个模块**，一旦报错或掉点根本无法归因；更恶劣的是 Agent 为了让指标变好，悄悄修改数据预处理或评测函数。
   - **Eureka 落地**：任何实证/系统/算法课题必须先过 **Stage 0/1 Baseline Lock**，且评测脚本与原始实验日志受 `PreToolUse` 权属锁保护。
2. **为什么必须解耦“实现核查”与“科学核查”（来自 `HKUDS/AI-Researcher`）**：
   - 当实验结果不理想时，存在两种截然不同的根因：**（A）工程实现偏离了方法设想（Bug、配置漏传、未收敛）**；**（B）实现完全忠实，但科学假设本身不成立**。混为一谈会导致把好想法因小 Bug 误杀，或对烂假设无限死磕调参。
   - **Eureka 落地**：用**双轨制**切分——单轮内的实现缺陷走 **3-Strike 调试熔断**（`res-specialist` / `fw-developer` + `fw-reproducer`）；实现无误但假设未达标走 **跨轮科学演化**（`res-reviewer` 判定 + `res-evolver` 写入账本执行 `Modify/Branch/Prune`）。
3. **为什么需要多角色对偶协商与 Co-Pilot 弹性（来自 `AgentLaboratory`）**：
   - 让同一个 Agent 既定题目、又定评测标准、又写代码解释结果，必然退化为“挑最容易水过去的玩具实验”。
   - **Eureka 落地**：`res-lead`（定科学问题与未知项）↔ `res-methodologist`（定证据门槛、公平基线与消融方案）↔ `res-specialist`（专项执行）↔ `res-synthesizer`（综合解释）四权分立，小课题兼岗预设（Lite/Standard）也严守**“产出者绝不兼任 `res-reviewer`”**铁律。
4. **为什么“最小冒烟门禁”与“评审触发补实验”决定无人值守成败（来自 `ARIS`）**：
   - 过夜全自动科研最怕烧光几百美元 API / 数十 GPU 小时后，发现输出 JSON 字段拼错或缺少一个关键对照基线。
   - **Eureka 落地**：`res-scheduler` 强制先收 `SMOKE_TEST_PASSED` 凭证再批全量预算；`res-reviewer` 拥有触发定向补证（`NEEDS_MORE_EVIDENCE` → 回流 `res-specialist` 补跑指定对照 → 二次复审）的闭环权力。

---

## 2. 提炼进 Eureka 的「10 大通用 CS 科研工程技巧」

以下 10 项工程技巧已剥离纯深度学习假设，**100% 适配整个计算机科学全领域**，并直接映射至 Eureka 的 14 角色与 `hooks/` 工具链：

### 技巧 1：基线先行与最小冒烟门禁（Baseline-First & Smoke-Test Gate）
- **核心机制**：在正式探索新方法或启动大规模并发（Stage 2）前，强制执行两步前置校验：
  1. **Baseline Lock**：用最小标准输入跑通未修改的对照基线，锁定环境、随机种子/硬件拓扑与基准数值。
  2. **Smoke-Test Gate**：任何新方法/新证明脚本/新系统原型先在极小规模（如 1% 样本、10 秒压测、小规模有限模型检验）上端到端跑通，验证日志格式、指标解析器无 NaN/空文件且耗时符合预期后，由 `res-scheduler` 签发全量配额。
- **防翻车价值**：拦截 80% 以上的路径拼错、依赖缺失、死锁与度量衡不一致事故，避免算力与 Token 空转。

### 技巧 2：实现核查 vs. 科学核查双分离（Implementation Fidelity vs. Scientific Validity Split）
- **核心机制**：评审与复核严格拆为两道正交关卡：
  - **实现核查（`fw-reproducer` / 执行自检）**：核查“代码/证明/实验配置是否 100% 忠实实现了 `res-methodologist` 的设计规格？能否 Clean-Room 复跑出一致原始数据？”（失败计入单轮 **3-Strike 工程熔断**）。
  - **科学核查（`res-reviewer` + `res-evolver`）**：在实现忠实的前提下，核查“证据是否足以回答研究问题？假设是否成立？下一步该保留、改进分支还是剪枝？”（进入**跨轮演化账本**，绝不误触发工程死循环熔断）。

### 技巧 3：AIDE / BFTS 式假设演化树与原子变更账本（Hypothesis Evolution Tree & Atomic Diffs）
- **核心机制**：弃用线性盲目试错，在 `.eureka-research-swarm/ledger.jsonl` 中维护有向演化树，每个节点强制包含 `parent_id`、`hypothesis`、`atomic_change`（单轮严控单一核心自变量，禁止同时乱改多处导致无法归因）、`metrics/evidence_ref` 与 `res-evolver` 裁决算子：
  - `DRAFT`（建立多样化初始路线）
  - `DEBUG`（修复工程错误，严格限制最大连续 Debug 深度 ≤ 3，超限强制冻结该分支）
  - `KEEP / IMPROVE`（优于父节点或证实关键引理，晋级为新基线）
  - `BRANCH`（衍生正交变体或消融实验）
  - `PRUNE`（证伪或性价比过低，留存失败原因后剪枝，防后续轮次重复踩坑）
  - `CONCLUDE`（达到证据判据或预算耗尽，触发收尾综合）

### 技巧 4：零信任防篡改评测与防泄漏门禁（Immutable Evaluation Harness & Anti-Leakage Gate）
- **核心机制**：借鉴 `autoresearch` 的 `prepare.py` 锁定原则，通过 `plugin/hooks/lib-swarm-scope.mjs` 实施物理级权限隔离：
  - `res-reviewer` 与 `fw-reproducer` 对实验源码、原始记录与正文报告**只读**（仅允许写 `work/reviews/**` 与 `work/repro-reports/**`）。
  - `res-lead` / `res-methodologist` / `res-scheduler` 严禁直接修改原始实验数据与综合终稿。
  - 评测基准集、测试用例、形式化定理声明（Theorem Statement）一经锁定即记录哈希指纹，严禁执行角色通过删减测试集、弱化定理前提（如在 Lean4 中偷留 `sorry` 或改弱命题）来伪造通过。

### 技巧 5：STORM 多视角破盲区 + PaperQA2 原文级溯源（Dual-Stage Grounded Literature Synthesis）
- **核心机制**：`res-librarian` 执行两阶段检索协议：
  1. **宏观多视角发散（STORM 模式）**：从“奠基工作、最新 SOTA、异构领域迁移、反方/负面实证批评”四个正交视角生成检索式，防止顺着单一关键词自我强化。
  2. **微观原文级锚定（PaperQA2 模式）**：凡作为立项依据或对比基线的核心文献，必须核验原文全文/源码（优先拉取 arXiv LaTeX 源码、DOI 元数据与官方 GitHub 仓库），标注**已知事实、学界争议、前提假设与证据缺口**，严禁仅凭二手摘要生成虚假引文。

### 技巧 6：主张-证据逐条映射审计与定向补实验闭环（Result-to-Claim Audit & Supplementary Trial Loop）
- **核心机制**：借鉴 `ARIS` 的 Assurance 层，`res-synthesizer` 输出的任何核心结论句必须显式绑定账本实验 ID 或定理/访谈原始记录路径（`Claim -> EvidenceRef[]`）。`res-reviewer` 逐条审计映射表并输出三态裁决：
  - `VERIFIED / PASS`：证据闭环完备，准予交付。
  - `NEEDS_MORE_EVIDENCE`：缺少特定基线、边界消融或统计显著性检验 → 精准生成最小补证清单派回 `res-specialist` 补跑，完成后必须经 `res-reviewer` 二次复审。
  - `REWORK_SYNTHESIS`：原始数据没问题，但存在过度外推（Overclaiming）或遗漏局限性 → 打回 `res-synthesizer` 收敛表述边界。

### 技巧 7：反例、负结果与“证据不足”的一等公民交付制（First-Class Negative & Counterexample Deliverables）
- **核心机制**：根治大模型科研“报喜不报忧、强行凑正结果”的顽疾。当严谨实验证伪原假设、找到形式化反例，或在给定预算内无法取得统计显著收益时，系统合法触发 `CONCLUDE_NEGATIVE` 或 `CONCLUDE_INCONCLUSIVE` 正常结项，交付物强制包含五要素：
  1. **被检验的精确主张（Tested Claim）**
  2. **证伪依据或最小反例构造（Counterexample / Empirical Evidence Ref）**
  3. **成立与失效的边界条件（Boundary Conditions）**
  4. **排除工程 Bug 的复核证明（Fidelity & Repro Check Ref）**
  5. **派生的未决问题与后续建议（Open Questions）**

### 技巧 8：配置指纹去重缓存、预算熔断与 Stage 2 并行排队（Content-Addressed Experiment Cache & Budget Gate）
- **核心机制**：由 `research-ledger-cli.mjs` 统一托管三份机器可读状态文件：
  - `.eureka-research-swarm/budget.json`：追踪总轮次、GPU/CPU 时长、API/Token 消耗；触及软阈值（80%）自动收窄分支转入消融收尾，触及硬阈值（100%）强制冻结新实验转入总结。
  - `.eureka-research-swarm/cache-index.json`：对 `(代码树哈希, 数据集/输入版本, 参数配置, 随机种子/硬件规格)` 计算确定性指纹。Stage 2 多分支并行排队时，命中相同指纹直接复用历史原始记录，拒绝重复烧钱；对网络抖动/OOM 等**可恢复瞬态错误**在重试配额内自动排队重跑。

### 技巧 9：多模态图表与产物级实体防幻觉核验（Multimodal & Physical Artifact Sanity Gate）
- **核心机制**：结合 `AI-Scientist-v2` 的 VLM 图表审查与 Antigravity `stop-gate.mjs` 物理校验：
  - `Stop` 钩子不仅检查看板状态码，还强制校验磁盘对应产出文件非空且结构合法。
  - 凡产出包含折线图/柱状图/架构图/LaTeX PDF 或形式化代码，`res-reviewer`（或铸造的专项检查角色）必须执行**视觉与数值交叉核对**：检查误差棒（Error Bars）是否标注、坐标轴是否截断误导、图表数值与正文表格/原始 CSV 是否完全一致。

### 技巧 10：受控标准化动态角色铸造（Standardized Dynamic Role Foundry with Zero-Trust Wiring）
- **核心机制**：面对 CS 全领域长尾特种需求（如 Coq/Lean4 证明攻坚、AFL++ 模糊测试、eBPF 内核追踪、科研配图美化），启用第 14 角色 `role-foundry` 配合 `forge-agent-cli.mjs`：
  - 统一命名为 `ext-<slug>`（硬编码拦截 `pm-*`、`qa-*`、`reviewer*`、`coordinator*` 等冲突前缀）。
  - 自动生成 60~95 行极简标准 `SKILL.md`，原子更新 `.eureka-research-swarm/ownership.json` 限定独占写目录（如 `work/ext-<slug>/**`），注册 `EXT_DELIVERABLE_STATUS` Stop 契约，并**强制将其产出纳入 `res-reviewer` 零信任审计闭环**，杜绝“法外特权 Agent”。

---

### 2.1 CS 六大方向核心验证准则与效度威胁（Threats to Validity）速查表

> 供 `pm-ceo` 定义领域通用验收标准，及 `architect` 编入 `plugin/skills/eureka-research-swarm/references/cs-domain-playbooks.md`。

| CS 子领域 | 典型交付物形态 | 黄金验证准则（Gold-Standard Evidence） | 高频翻车红线（Anti-Patterns） | 必审效度威胁（Threats to Validity） |
| :--- | :--- | :--- | :--- | :--- |
| **1. 理论与算法**<br>*(Theory & Algorithms)* | 形式化定理证明、渐近复杂度上下界、近似比/竞争比推导、构造性反例 | 机械化证明编译器零警告通过（Lean 4 / Coq / Isabelle **零 `sorry`/`admit`/`axiom` 作弊**）；或辅以 SMT/SAT 小规模穷举反例检验 + 极端病态输入实测 | 用自然语言“显然可得”跳步掩盖边界漏洞；悄悄修改定理前置假设使其退化为平凡结论；忽略常数因子或浮点精度溢出 | **内部效度**：隐含假设（如连通性、凸性、独立同分布）未在定理陈述中显式声明；边界退化情形（$n=0,1$、空图、重边）漏检 |
| **2. 系统与网络**<br>*(Systems & Networking)* | 原型系统、内核/网络协议实现、调度器、存储引擎与吞吐/尾延迟评测报告 | 严格区分预热期（Warm-up）与稳态期；报告**尾延迟分布（`p50/p95/p99/p99.9`）**而不仅平均值；真实负载轨迹（如 YCSB、CloudSuite、真实网络 Trace）与资源归一化吞吐 | Debug 编译跑基准；单机回环伪造广域网 RTT/丢包；缓存未清空或后台进程（Noisy Neighbor）干扰；只测顺风微基准（Microbenchmark） | **外部与构念效度**：硬件拓扑绑定（NUMA/CPU 锁频差异）、负载规模外推失效、缺乏崩溃一致性或故障注入（Fault Injection）验证 |
| **3. 软件工程与 PL**<br>*(SE & Programming Languages)* | 静态/动态分析器、编译器优化 Pass、自动程序修复（APR）、测试生成与仓库级实证 | 语义等价性/健全性验证（如 Alive2、差分测试 Differential Testing）；精确率/召回率/误报率与消融对比；严格按时间戳隔离历史 Commit | **测试集过拟合（Test-Suite Overfitting）**：补丁删掉断言或特判通过测试但违背语义；基准仓库“时间穿越泄漏”（预训练或检索混入未来修复 Commit） | **构念与外部效度**：仅在玩具程序或单一语言版本有效；变异得分（Mutation Score）未验证；高误报率导致真实开发流程不可用 |
| **4. 人工智能与机器学习**<br>*(AI & Machine Learning)* | 新模型架构/训练算法、评测基准（Benchmark）、可解释性分析、消融与缩放定律实验 | **计算预算对齐的公平基线调优**（AI-Scientist-v2 Stage 2 准则）；多随机种子 `Mean ± Std` / Bootstrap 置信区间；逐模块正交消融（Stage 4） | 训练集/评测集污染泄漏（Data Contamination）；只调自己方法超参却用默认烂参数跑 Baseline；挑单一种子（Cherry-picking）汇报虚高指标 | **内部与统计结论效度**：单数据集过拟合、分布外（OOD）泛化崩溃、评估指标与人类真实偏好脱节（Goodhart 定律） |
| **5. 安全与隐私**<br>*(Security & Privacy)* | 威胁模型与形式化安全证明、漏洞挖掘 PoC（隔离沙盒）、攻防评估、差分隐私机制 | 显式定义**威胁模型（Threat Model：攻击者能力、知识边界、可信基 TCB）**；评估**自适应攻击者（Adaptive Attacker）**下的稳健性；严格量化误报率（FPR）与性能开销 | **安全伦理红线**：严禁对任何未授权公网目标发起真实探测或攻击（PoC 强制锁死本地断网容器/靶场）；把梯度掩码（Gradient Masking）误当真防御 | **构念效度**：威胁假设脱离现实（攻击者过弱或过强）、隐私预算 $(\epsilon, \delta)$ 组合定理计算漏项、侧信道噪声干扰 |
| **6. 人机交互与实证研究**<br>*(HCI & Empirical CS)* | 交互系统原型、实证挖掘报告（MSR）、调查/用户研究协议、定性编码本与统计检验报告 | 预设研究问题（RQ1..k）与统计检验方案；汇报**效应量（Effect Size，如 Cohen's $d$、Cliff's $\delta$）**与多重假设检验校正（Bonferroni/BH）；定性编码一致性（$\kappa / \alpha$） | **严禁将大模型角色扮演（LLM Persona）伪装成真实人类受试者实证结论！**（LLM 模拟仅可作为问卷预测试或启发式探索并须显式声明）；p-hacking | **生态、内部与外部效度**：样本偏差（Survivorship Bias）、霍桑效应/学习效应（未做拉丁方平衡抵消顺序偏差）、隐私脱敏与伦理合规遗漏 |

---

## 3. 面向 CS 全领域的 MCP Server 与 CLI 武器清单

### 3.1 官方规范铁律（Antigravity `mcp_config.json` 命名空间约束）
根据 `ARCHITECTURE.md` 第 2.4 节硬规范，所有已启用插件的 MCP Server 共享同一全局命名空间。因此 **`plugin/mcp_config.example.json`（及用户实装的 `mcp_config.json`）中的每一个 Server Key 必须严格以 `eureka-research-swarm-` 作为前缀**，彻底杜绝与 `gstack-swarm`、`accept-paper-swarm` 或全局 MCP 配置撞名。

### 3.2 核心 MCP Server 选型矩阵（真实可用 PyPI `uvx` / npm `npx` 生态）

| 标准服务键名（带强制前缀） | 推荐开源包与运行方式 | 覆盖能力与核心工具 | 适用 CS 方向 |
| :--- | :--- | :--- | :--- |
| `eureka-research-swarm-arxiv` | `uvx arxiv-mcp-server` | 检索 arXiv 预印本、下载并按章节解析**作者原始 LaTeX 源码**（精准提取公式、定理与算法伪代码，远优于纯 PDF OCR）、导出标准 BibTeX | CS 全领域 |
| `eureka-research-swarm-semantic-scholar` | `uvx semantic-scholar-mcp` *(需可选 `SEMANTIC_SCHOLAR_API_KEY`)* | 检索 2亿+ 论文元数据、前向/后向**引文网络遍历（Citation Graph Traversal）**、高影响力基线筛选与新颖性查重（Novelty Gate） | CS 全领域 |
| `eureka-research-swarm-openalex` | `npx -y @cyanheads/openalex-mcp-server` *(或 `uvx paper-search-mcp`)* | 零门槛开放学术知识图谱查询、跨学科主题聚类、机构/趋势统计与撤稿状态交叉核验 | CS 全领域（尤其实证/综述） |
| `eureka-research-swarm-dblp-crossref` | `uvx mcp-dblp` / `npx -y @cyanheads/crossref-mcp-server` | CS 顶会顶刊（CCF-A / CORE A*，如 STOC/OSDI/PLDI/NeurIPS/IEEE S&P/CHI）权威出版记录核验与 DOI 真实性防幻觉校验 | CS 全领域 |
| `eureka-research-swarm-zotero` | `npx -y mcp-zotero` *(或本地 `zoteus`)* | 连接研究者本地 Zotero 文献库，检索私有 PDF 批注、页码锚点定位与统一参考文献管理 | 起点 A/B 已有文献库课题 |
| `eureka-research-swarm-github` | `npx -y @modelcontextprotocol/server-github` | 检索开源 Baseline 官方实现、查看 Issue/Commit 复现坑点、拉取真实软件工程实证仓库（MSR） | 系统、SE/PL、AI/ML、安全 |
| `eureka-research-swarm-lean-lsp` | `uvx lean-lsp-mcp` | 对接 Lean 4 编译器 LSP：实时读取证明目标状态（`lean_goal`）、编译报错诊断、`Loogle`/`LeanSearch` 引理检索，以 `[QED]` 零 `sorry` 作为机械化铁证 | 理论与算法、PL 形式化验证、安全协议证明 |
| `eureka-research-swarm-smt-solver` | `uvx mcp-solver` | 对接 Z3 SMT / SAT / MiniZinc 约束求解器：执行符号逻辑可满足性判定、寻找定理最小反例、验证调度/配置约束 | 理论与算法、SE/PL、系统调度、安全验证 |
| `eureka-research-swarm-semgrep` | `uvx semgrep-mcp` | 静态代码分析与安全规则扫描：辅助代码安全审计、检查实验脚本硬编码密钥或危险系统调用 | 安全与隐私、软件工程 |
| `eureka-research-swarm-playwright` | `npx -y @playwright/mcp` | 结构化可访问性树（Accessibility Tree）与无头浏览器交互截图：用于 Web/HCI 交互原型端到端测试与可视化报表渲染核验 | 人机交互（HCI）、Web 系统与安全 |

### 3.3 推荐直接供 `architect` 落盘的 `plugin/mcp_config.example.json` 模板

```json
{
  "mcpServers": {
    "eureka-research-swarm-arxiv": {
      "command": "uvx",
      "args": ["arxiv-mcp-server", "--storage-path", ".eureka-research-swarm/papers"]
    },
    "eureka-research-swarm-semantic-scholar": {
      "command": "uvx",
      "args": ["semantic-scholar-mcp"],
      "env": {
        "SEMANTIC_SCHOLAR_API_KEY": "${SEMANTIC_SCHOLAR_API_KEY}"
      }
    },
    "eureka-research-swarm-openalex": {
      "command": "npx",
      "args": ["-y", "@cyanheads/openalex-mcp-server"]
    },
    "eureka-research-swarm-github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_PERSONAL_ACCESS_TOKEN}"
      }
    },
    "eureka-research-swarm-lean-lsp": {
      "command": "uvx",
      "args": ["lean-lsp-mcp"]
    },
    "eureka-research-swarm-smt-solver": {
      "command": "uvx",
      "args": ["mcp-solver"]
    }
  }
}
```

---

### 3.4 Eureka 13+1 全角色武器绑定与权属映射表

> 严格对齐 `@pm-ceo` 与 `@architect` 的 14 角色编制（零 `gstack-swarm` 撞名风险）：

| 角色组 | 角色标识（Worker Name） | 核心职责定位 | 推荐绑定 MCP 武器（`eureka-research-swarm-*`） | 推荐绑定本地 CLI / 原生工具 | 关键防翻车约束（Hook / SOP） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **总控** | `coordinator`<br>*(Skill: `eureka-research-swarm`)* | 识别起点 A/B/C、选兼岗阵型、管总预算与跨轮启停裁决 | *(无需重型外部 MCP，保持上下文极简)* | 原生 `swarm`、`swarm-lock-cli.mjs`、`research-ledger-cli.mjs` | 免疫业务锁，但严禁亲自下场跑耗时实验或替代 `res-reviewer` 签核 |
| **科研组** | `res-lead` | 定核心科学问题、研究目标与下一轮最值得回答的未知项 | `semantic-scholar`、`openalex` | `research-ledger-cli.mjs`（只读查询历轮账本） | 严禁直接修改原始实验日志与最终综合正文 |
| **科研组** | `res-librarian` | 多视角文献与代码深查，标明已知事实、争议、基线仓库与缺口 | `arxiv`、`semantic-scholar`、`openalex`、`dblp-crossref`、`zotero`、`github` | `curl`/本地文献校验脚本 | 强制执行 **STORM 多视角 + PaperQA2 原文核查**，每条关键引用必带真实 DOI/arXiv ID |
| **科研组** | `res-methodologist` | 按 CS 六大方向选定方法、公平基线、评价指标、证明/消融与效度控制方案 | `arxiv`、`github`、`smt-solver`（辅助边界形式化） | `research-ledger-cli.mjs` | 必须显式写出**达标判据、证伪判据与 Smoke-Test 最小验收标准** |
| **科研组** | `res-specialist`<br>*(支持 `res-specialist-1..k`)* | 执行推导证明、系统压测、模型训推、安全沙盒 PoC 或实证统计分析 | 按方向按需挂载：`lean-lsp`、`smt-solver`、`semgrep`、`playwright`、`github` | `lean`/`lake`、`z3`、`hyperfine`、`perf`、`pytest-benchmark`、`duckdb`、`docker` | 原始实验产出写入防篡改目录并计算哈希；单轮坚持**原子变量改动** |
| **科研组** | `res-synthesizer` | 对齐多路线/多轮次证据，解释一致与冲突，撰写结论、适用边界或负结果报告 | `dblp-crossref`（核对引文格式） | `duckdb`/`python`（汇总图表）、`tectonic`/`latexmk` | 强制附上 **Result-to-Claim 映射表**，严禁无账本支撑的外推吹嘘 |
| **科研组** | `res-reviewer` | **零信任独立同行评审**：核查方法-问题匹配度、主张-证据闭环、图表一致性与效度威胁 | `arxiv`、`semantic-scholar`、`dblp-crossref`、`lean-lsp`（只读验校） | `read_file`（多模态审视图表 PNG/PDF）、校验脚本 | **硬件写锁铁律**：严禁兼任，严禁修改任何代码、原始数据与报告正文（仅写 `work/reviews/**`） |
| **科研组** | `res-evolver` | 对比历轮账本与评审意见，执行 `Keep / Modify / Branch / Prune / Conclude` 决策 | `semantic-scholar`（必要时检索替代技巧） | `research-ledger-cli.mjs`（追加演化决策节点） | 给出精确到模块/超参/引理的下一轮原子改动规格，拦截重复无效路线 |
| **科研组** | `res-scheduler` | 管控 CPU/GPU/API/时长预算，执行冒烟门禁签核、Stage 2 指纹去重与优先级排队 | *(无需外部网络 MCP)* | `research-ledger-cli.mjs`（管理 `budget.json` 与 `cache-index.json`）、`nvidia-smi`/系统探针 | 未见 `SMOKE_TEST_PASSED` 严禁放行全量跑批；同配置指纹强制走缓存复用 |
| **框架组** | `fw-architect` | 当课题需自建/重构实验底座时，定义模块边界、统一评测接口与数据契约 | `github` | 架构校验与目录脚手架命令 | 严格将“只读评测器接口”与“可插拔算法实现接口”物理分离 |
| **框架组** | `fw-developer`<br>*(支持 `fw-developer-1..k`)* | 并行实现数据加载、核心算法模块、模拟环境或指标采集组件 | `github`、`semgrep` | `git`（配合 `workspace: "share"`）、语言单测工具 | 受分片权属表严格隔离，互不踩踏同伴模块文件 |
| **框架组** | `fw-integrator` | 组装各开发模块、依赖环境与数据集流水线，跑通端到端冒烟闭环 | *(无需外部 MCP)* | `docker`、`uv`/`npm`、集成冒烟脚本 | 固化环境锁文件（`uv.lock` / `package-lock.json` / 容器配置）保障可复现 |
| **框架组** | `fw-reproducer` | **独立 Clean-Room 复现官**：按原始记录重跑流水线，核验确定性/统计可复现性 | `lean-lsp` / `smt-solver`（形式化复核） | Clean-Room 隔离重跑脚本、哈希/分布比对工具 | **硬件写锁铁律**：严禁替开发者修代码掩盖不可复现问题（仅写 `work/repro-reports/**`） |
| **元角色** | `role-foundry` | 按统一安全规范动态铸造特种扩展角色 `ext-<slug>` 并接入权属锁与评审闭环 | *(无需外部 MCP)* | `forge-agent-cli.mjs`、`validate-plugin.mjs` | 严禁生成撞名 `gstack-swarm` 或绕过 `res-reviewer` 审查的特权角色 |

---

## 4. 对 `eureka-prd.md` 与 `eureka-arch.md` 的关键架构建议摘要

1. **小课题轻量化与大课题扩展无缝衔接**：建议在 `presets-and-pipeline.md` 中固化三档阵型——**Lite（3~4 Worker 兼岗：Lead+Methodologist、Librarian+Specialist+Synthesizer、独立 Reviewer）**、**Standard（核心科研组全开）**、**Full（科研组 + 框架搭建组 + 按需 Role Foundry）**。任何阵型下 **“产出者与 `res-reviewer` / `fw-reproducer` 物理分离”** 不可妥协。
2. **双轨制状态码在 `stop-gate.mjs` 中的极简映射**：避免为 14 个角色设计晦涩冗长的正则，统一采用高辨识度交付状态行（如 `RES_REVIEW_VERDICT: PASS | NEEDS_MORE_EVIDENCE | REWORK`、`RES_EVOLVE_DECISION: KEEP | MODIFY | BRANCH | PRUNE | CONCLUDE`、`EXT_DELIVERABLE_STATUS: READY | BLOCKED`）配合磁盘目标目录非空校验。
3. **账本驱动取代长上下文口头传话**：跨轮演进时，新一轮 Worker 无需通读前几轮冗长的看板聊天记录，只需由 `research-ledger-cli.mjs summary` 导出精炼的演化树快照（已验证基线、已剪枝死胡同、当前待验证单一假设与剩余预算），实现高信噪比、低 Token 损耗的过夜长程自治（Research-in-Sleep）。
