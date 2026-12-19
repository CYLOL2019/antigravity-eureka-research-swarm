# `research-design` 认识论路由总索引、双思考模式与六桥完备性契约（Routing Index · v2.9.0）

把已有观察与约束转化为下一项有依据的科学决策：**问题或机会 → 关键未知（Route-Determining Unknown）→ 设计分支 → 辨别证据 → 结论与下一步**。`v2.9.0` 支持可无缝升降档的 **`--thinking-mode <standard|ultra>`（默认 `standard`）** 与 **分阶段六座证据桥完备性雷达（`B1..B6`）**。各角色从当前待作决定直接切入，按需只读 1~2 份规则与 1~2 张最接近的案例卡（单次注入 `<1.2K tokens`），严禁把整库塞入常驻上下文或填造未跑数据（缺材料显式标 `待补充：<具体材料>`）。

## 零、`standard / ultra` 双思考模式与分阶段六座证据桥雷达（`B1..B6`）

- **`standard` 模式（默认 · 高效稳健科研）**：先跑最小探针诊断真病根（`M1`）再选改法，`Q1~Q4` 选题透镜与 `M2~M7` 高巧思原型仅作**启发灵感库（绝不作为限制想象力的强制单选菜单）**；并行 `search` 轮由 `freeze-matrix` 拦截扎堆同层同位点微调（`HOMOGENEOUS_SEARCH_BRANCHES_REJECTED`），强制写明真实三态反事实路由（`--if-supports / --if-falsifies / --shared-zone`，禁复读原假设）。连续 `2~3` 轮停滞未破基线时，系统自动在 `DECISION_BRIEF.md` 推荐一键升档 `ultra`。
- **`ultra` 模式（冲刺顶刊顶会 · 数学与全学科无界硬定理创新）**：支持**全自动寻宝**与**顺着用户半句直觉（`--user-seed`）深推**双入口：`@res-lead` / `@res-methodologist` 先擦除 CS 业务行话还原纯数学/结构矛盾 → 开启 `2~3` 路**背靠背错位盲想**（`math_foundation` + `cross_science` + `user_seed`）→ **数学优先 + 全人类学科 100% 无界准入（零学科白名单、零顶会风格预设，唯一门槛为显式方程/定理/守恒律/形式界，一票否决无方程伪仿生）** → `@res-librarian` **限额语义查重**（每候选 `2~3` 次精搜、研读最相关 `3~5` 篇判蓝海/二阶破局/饱和）→ **100% 自由结合创造（零固定桥接构造器菜单，只验 3 个落地问题：对得上吗 / 算得动吗 / 打中病根了吗）** + `1~3` 轮建设性二阶救活 → `@res-specialist` **`5` 分钟 `<=100` 行微探针（`ultra-probe`）**玩具实测过滤空谈 → 端出 `2~3` 条路线并在底部附 `3~4` 行**《废案打捞箱》**（`brainstorm` / `ultra-transfer`）。
- **分阶段「六座证据桥」完备性雷达（双模共享）**：未破基线前仅守 `Q2` 防捷径底线轻装冲刺；一旦突破基线（`beatSota`），账本以 `0` 额外文书开销按五类主贡献动态扫描 **B1 问题与防捷径效度（`Q1/Q2`）**、**B2 同条件增强最近基线（`E1`）**、**B3 等容量平滑替代消融与防筛选旁损（`A1/A2/A3`）**、**B4 多籽方差与考卷零缩水（`R1`）**、**B5 全周期回本成本（`E2/E4`）**、**B6 最弱子群与收益反转边界（`E3/R2`）**，指导 `evidence` 轮精准补齐顶会审稿死穴，结题由 `@res-curator` 将跨学科同构骨架与前提锁沉淀回 `~/.eureka-research-swarm/wisdom/`。

## 一、Swarm 决策节点 × 规则文件 × 后台卡片寄宿路由表

| 当前科学决策节点 | 主责角色 | 按需读取文件 | 后台认识论卡片与物理寄宿处（前台简报零填表感） |
| :--- | :--- | :--- | :--- |
| 什么值得研究，目标与评测如何定义并防捷径 | `@res-lead` / `@fw-architect` | [`01-problem-framing.md`](./01-problem-framing.md) | **① 研究问题卡** → `work/plan/problem-sheet.md` |
| 选哪一层创新（目标/信息接口/中间对象与数据/流程重排） | `@res-methodologist` / `@res-specialist` | [`02-method-innovation.md`](./02-method-innovation.md) | **② 方法假设卡** → `work/plan/method-protocol.md` & `proposal.json` |
| 怎样相对增强最近基线（`E1`）设计公平主实验与成本切片 | `@res-methodologist` / `@res-reviewer` | [`03-main-experiments.md`](./03-main-experiments.md) | **③ 主张—证据表** → `work/plan/claim-matrix.md` → `paper-kit/MANIFEST.md` |
| 哪种交叉对照能区分竞争解释并剥离行动旁损 | `@res-evolver` / `@res-methodologist` | [`04-ablation-mechanisms.md`](./04-ablation-mechanisms.md) | **④ 假设—对照表** → `work/plan/evolution/round-XX-spec.md` (`evidence` 轮) |
| 结果支持到哪座证据桥，负结果或反转后如何转向 | `@res-evolver` / `@res-reviewer` | [`05-result-interpretation.md`](./05-result-interpretation.md) | **⑤ 下一步验证卡** → `round-XX-spec.md` & `blackboard.json` |
| 理论/基准/数据/系统/学习方法各自该交哪种直接证据 | `@res-methodologist` / `@res-reviewer` | [`06-domain-adaptation.md`](./06-domain-adaptation.md) | 五类主贡献自适应 Checklist（`memory query --type checklist`） |
| 查找具象顶会对照设计、证据边界与反面教训 | 按需全角色（单次读 1~2 张） | [`case-cards.md`](./case-cards.md) | 16 张 16 行全 CS 案例短卡（`#case-01` .. `#case-16`） |

> **前台纯净门禁铁律**：规则代号（`Q1..T2`、`L1..L4`）与卡片槽位仅用于 `work/plan/**`、`work/reviews/**` 及后台记忆推理；写入人类阅读文档（`PORTFOLIO.md`、`TOPIC.md`、`rounds/round-XX.md`、`DATA_PROFILE.md`、`paper-kit/*.md`）时必须转化为同行自然学术语言，确保 `doc check` 零黑话绿灯。

## 二、CS 六大子领域 × 领域标签 × 技术范式 × 优先规则与案例路由

- **领域标签（10 类）**：`OPT`（优化与搜索）、`CV-MM`（视觉与多模态）、`NLP-LLM`（语言与大模型）、`RL`（强化学习与序列决策）、`GRAPH`（图与几何）、`GEN`（生成建模）、`THEORY`（理论与统计学习）、`TRUST`（可信安全与校准）、`SYS`（系统网络与编译器运行时）、`DATA-CAUSAL`（数据评测、程序分析与因果）。
- **技术范式（8 类，与领域正交多选）**：`ML-CORE`（`Q1,Q4,M2,E1,A1,R1,R3,T2`）｜`DEEP`（`M1,M3,M4,E1,E3,A2,A3,R1`）｜`FOUNDATION`（`Q2,Q3,M3,M4,M6,M7,E2,E3,R2`）｜`MULTIMODAL`（`Q2,M1,M4,E3,A3`）｜`RL`（`M2,M3,M5,M7,E2,E3,E4,R2`）｜`GEN`（`M2,M3,M5,A2`）｜`SYSTEM`（`M1,M4,M5,M7,E2,E4,R1,T1`）｜`EVALUATION`（`Q1,Q2,Q4,M6,M7,E3,E4,A3,T1`）。

| CS 子领域 (`--domain`) | 映射领域标签与范式 | 高频必查规则 | 优先参照案例卡（[`case-cards.md`](./case-cards.md)） |
| :--- | :--- | :--- | :--- |
| **`theory-algo`** | `THEORY, OPT` × `ML-CORE` | `Q4, M2, R1, R3, T2` | `09`（NGCA 放松证明控制对象）、`08`（结果层级分离）、`03`（分布中间对象） |
| **`systems-net`** | `SYS, OPT` × `SYSTEM` | `Q3, M5, E2, E3, R1, R2` | **`14`（系统尾延迟与负载反转）**、`12`（ALAM 依赖与活跃集）、`05`（全周期成本） |
| **`se-pl`** | `DATA-CAUSAL, SYS` × `SYSTEM, EVALUATION` | `Q2, M1, M3, M7, A3, T1` | **`15`（程序修复测试通过但语义捷径）**、`10`（CodeIt 失败执行重标） |
| **`ai-ml`** | `CV-MM, NLP-LLM, RL, GEN` × `DEEP, FOUNDATION` | `Q2, M1..M7, E1..E3, A1..A3` | `02`（信息×接口交叉）、`04`（ASIF）、`06`（ConStruct）、`07`（LEMoN 数据旁损）、`13` |
| **`sec-privacy`** | `TRUST, SYS` × `EVALUATION, SYSTEM` | `Q1, Q2, E3, A1, A3, T1` | **`16`（安全防御梯度掩码与白盒自适应攻击）**、`11`（批次条件化保证） |
| **`hci-empirical`** | `TRUST, DATA-CAUSAL` × `EVALUATION, ML-CORE` | `Q1, Q2, E3, E4, R1, T1` | `01`（人机事前信息条件校准）、`11`（联合流程分母）、`02`（共源代理） |

## 三、原子规则「7 维溯源头 + 6 元操作体」调用规约与跨领域迁移四前提

1. **每条规则固定微结构**：
   - **7 维溯源头**：`经验层级（跨领域共性/迁移/重点）`、`领域标签`、`技术范式`、`主要贡献类型`、`主要证据`、`代表案例`、**`迁移前提`**。
   - **6 元执行体**：**何时使用**（触发症状）→ **看什么**（可观测量与分母）→ **怎么判断**（固定什么、改变什么的正交对照）→ **下一步**（具体工程/数学动作）→ **通过标准**（过关判据与必报旁损）→ **适用边界**（防过度外推护栏）。
2. **跨领域/跨范式迁移四前提（采用任何外域经验前强制重验）**：
   - ① **目标与证据单位**：区分平均、条件、整批与全过程；区分预测、排序、行为与机制；区分可行、有效与实际有用；
   - ② **可用信息与支持覆盖**：核对推理期真实可见信息、数据支持重叠度及可合法干预的变量；
   - ③ **误差放大与逆映射敏感度**：局部代理指标下降不等于下游决策改善，严查误差传播链；
   - ④ **全周期稀缺预算与复用次数**：重新计量准备、训练、重复推理、缓存维护与失败恢复总账。
3. **四重证据边界铁律**：
   - 分开标注「已获实测结果」、「据论文终稿重建的研究逻辑（非 `author_account` 绝不冒充作者发现顺序）」与「待执行验证」；
   - 分别标明「理论证明 / 受控经验结果 / 机制解释 / 固定 Commit 代码核对」各自的有效射程；
   - **案例数字零挪用禁令**：[`case-cards.md`](./case-cards.md) 仅用于解释规则和提示核对条件，**绝对禁止将案例中的数值、数据集或结论当作当前课题证据**；
   - **干净负结果与精度确认同为一等成果**：只要排除了竞争假设或锁定了失效边界，计划即告完成并有据转向另一分支。
