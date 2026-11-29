# 顶会源码解剖、纯开源 SOTA 校准、瓶颈归因方法生成与五通道查重手册（Eval, Method & Novelty）

本手册供 `@res-librarian`、`@res-methodologist`、`@fw-*`、`@res-specialist` 与 `@res-reviewer` 协同执行 **`R0` 顶会级裁判底座搭建、纯开源 SOTA 15 分钟冒烟筛选与保瓶颈缩尺校准、开发集瓶颈/`Oracle` 归因新方法合成、以及五通道去黑话防撞车审查**。
*（路径约定：`<plugin-root>` 为当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、`1+2+1` 细分顶会原文/AE 源码实验解剖（驱动 `work/framework/`）

告别泛读摘要套用通用 `train.py / eval.py` 死板模板。在 `R0` 阶段由 `@res-librarian` 精确抽取同切口一手文献执行 **`1 + 2 + 1` 源码级解剖**：
- **`1` 篇基准定义奠基作（Anchor）**：锁定该子问题标准输入输出边界与官方打分口径；
- **`2~3` 篇近 24 个月同切口顶会代表作（Recent Venue SOTA）**：**优先通过 `eureka-research-swarm-arxiv` 读取原始 LaTeX `.tex` 源码**（精准提取实验小节、`\begin{table}` 列定义、脚注约束与 `Appendix` 超参/硬件设置）及 **顶会 Artifact Evaluation（AE）官方仓库评测脚本**；
- **`1` 篇复现审视或 `OpenReview` 公开审稿意见（Critique）**：直接提取小圈子审稿人“一票否决雷区”。

### CS 六大方向「必读三元组与隐性行规提取表」 -> 写入 `work/literature/eval-conventions.md`

| CS 子领域 (`--domain`) | 原文必读解剖部位（禁只看摘要！） | 强制扒取并固化进 `work/framework/evaluator/` 的领域行规 |
| :--- | :--- | :--- |
| **`ai-ml`**<br>*(NeurIPS/ICML/ICLR/CVPR/ACL)* | `Problem Setup` + `Experiments & Ablations` + `Appendix Compute/Hyperparams` | 严格 `train/dev/test` 切分、同算力/同上下文/同延迟公平对齐、`>=3` 随机种子 `均值 ± 标准差`、长尾/分布外（OOD）退化子集、正交消融表与超参敏感度曲线 |
| **`systems-net`**<br>*(OSDI/SOSP/NSDI/FAST/SIGMOD)* | `System/Fault Model` + `Macro/Micro Setup` + `Tail & Breakdown` | **缓存与活跃工作集容量比（Cache-to-WorkingSet Ratio）**、偏斜负载轨迹（如 YCSB Zipfian）、预热与稳态物理剥离、持久化开关（`fsync`/WAL 禁偷关）、**吞吐—`p99` 尾延迟拐点图 + 耗时拆解栈图** |
| **`se-pl`**<br>*(PLDI/POPL/ICSE/FSE/ISSTA)* | `Semantics/Soundness` + `Subject Funnel & RQs` + `Threats to Validity` | 真实仓库筛选漏斗与**缺陷修复前 Commit 时间戳锁**、强制「通过测试集 + 语义等价（如 `Alive2`/差分测试）」双层校验防过拟合补丁、误报/漏报根因分类 |
| **`sec-privacy`**<br>*(S&P/USENIX Sec/CCS/NDSS)* | **`Threat Model & TCB`（首读！）** + `Security Proof` + `Adaptive Eval` | 攻击者能力与先验知识边界、**完全知晓防御机制后的白盒自适应绕过攻击（Adaptive Attacker）**、极低误报率工作点（如 `TPR@FPR=0.1%`）、运行时损耗红线与 $(\varepsilon,\delta)$ 核算 |
| **`theory-algo`**<br>*(STOC/FOCS/SODA/LICS/CAV)* | `Model & Preliminaries` + `Lower Bound / Tightness` + `Solver Eval` | 计算模型原语（字长、在线对手类型）、紧界病态极值实例族、退化边界（$n=0,1$、空图、零负权）、Lean4/Coq 零 `sorry`/`admit` 目标或求解器仙人掌图（Cactus Plot） |
| **`hci-empirical`**<br>*(CHI/UIST/CSCW/EMSE)* | `RQs & Study Design` + `Sampling/Tasks` + `Statistical & Coding Plan` | 无真人受试审批时严禁伪造用户评分，自动路由至**开源软件仓挖掘（MSR）**或显式标注的认知按键模型仿真（`Synthetic Heuristic`）；强制效应量（Cohen's $d$/Cliff's $\delta$）与 BH/Bonferroni 多重校正 |

---

## 二、纯开源 SOTA 基线极简务实铁律（`R0` 校准与锁死）

彻底废除“无代码时按论文伪代码手搓复现”的高耗时失真分支，严格执行三条硬规则：

1. **铁律一：好方法必开源，零手搓闭源基线（`UPSTREAM_LOCK.json` 强校验）**
   - 凡无官方开源仓库、无顶会 AE 认证代码、也无主流基准库内置实现的闭源论文，或缺失核心代码的空壳仓库，**一律直接跳过**（记入 `open-sota-catalog.md` 与 `skippedBaselines[]`，仅在报告相关工作中文字提及）。
   - 基线目录统一采用无内部代号前缀的对称命名 `work/baselines/<slug>/`（与 `work/experiments/baselines/<slug>/raw/` 1:1 对齐），每个目录必须落盘 `UPSTREAM_LOCK.json`（`layout-check` 强校验非空开源 `repoUrl` 与 `commit`）：
     ```json
     {
       "slug": "s3fifo",
       "role": "open-sota",
       "venue": "SOSP 2023",
       "repoUrl": "https://github.com/Thesys-lab/sOSP23-S3FIFO",
       "commit": "a1b2c3d4e5f6",
       "license": "MIT",
       "smokeVerifiedAt": "2026-11-29T12:00:00Z"
     }
     ```
2. **铁律二：15 分钟冒烟立斩与顺延递补**
   - 初选 `1` 个经典基础方法（`role: "anchor"`，检验底座无 Bug 的金丝雀）+ `2~3` 个跨主流技术流派的近两年顶会开源 SOTA（`role: "open-sota"`）。
   - 拉取代码后执行 **「15 分钟墙钟 / 最多 2 次环境排障」最小冒烟测试（`--smoke`）**。若因陈旧依赖死锁或代码残缺跑不通，**当场淘汰记入 `skippedBaselines[]`，立即顺延选用同流派下一个官方开源顶会 SOTA**。（*唯一特例：起点 A 用户明确点名复核某特定论文时，跑不通则如实出具不可复现审计报告结题*）。
3. **铁律三：本地同底座「保瓶颈等比缩尺」校准锁分**
   - 严禁照抄外部论文跨硬件数字比大小！若原论文用 64 卡集群而本地仅单卡/单机，执行**锁死瓶颈比例维、等比压缩正交规模维**：
     - 系统存储：`1TB 数据 + 100GB 缓存` 缩为 `10GB 数据 + 1GB 缓存`，**保持 `1:10` 缓存淘汰压力与偏斜度不变**；
     - 大模型长文本：**保持触发退化的 `16K~32K` 上下文长度不变**，换用同家族 `7B / 1.5B` 开源权重与固定分层评测子集；
     - 程序分析/安全：保持真实项目复杂语义与自适应攻击步数不变，按项目分层固定抽样代表性样本集。
   - **仅在 `splits/dev` 开发集**给予开源 SOTA 对称的基础超参适配（严禁触碰 `splits/test`），核验本地实测满足正常排序 `理想上界 (Oracle) > 开源 SOTA >= 经典基础方法` 后，立即运行 `memory lock-baselines` 锁死裁判与基线只读！

---

## 三、开发集实证驱动的新方法设计机制（反测试集窥探红线！）

> **反测试集窥探铁律**：一切瓶颈分桶拆解、理想先知（`Oracle`）探针与超参选择**严格限定在 `work/data/splits/dev` 与 `smoke` 上执行**！`layout-check` 与 `@res-reviewer` 凡发现 `methods/` 或 `diagnostics/` 读取 `splits/test`，当场拦截打回！

### 1. 情况 A：用户给了明确优化方向 + 目标指标（定向靶向设计）
1. **最简基础版探路**：先在开发集（`splits/dev`）跑该方向不加修饰的最简基础实现，导出误差与耗时分桶，锁定贡献 **`>= 70%` 性能掉点或尾延迟毛刺**的头号失效场景；
2. **形式化核心取舍矛盾**：写清为什么现有方案调节单一全局静态参数会导致“指标 A 改善但指标 B 恶化”的跷跷板死锁；
3. **模块与失效桶一一绑定**：新增的每个核心模块必须精确瞄准一个实测失效桶（砍掉一切无实测痛点对应的装饰性公式，**全方法新增关键超参硬上限 `<= 2` 个**），预验算控制元数据/门控开销不超过毛收益的 `30%`，从 `R01` 最小核心骨架起步单变量演进。

### 2. 情况 B：用户未给优化方向，仅给目标指标（开放瓶颈定位）
1. **`R0` 开发集定量拆解 + 子模块理想替换探针（`Oracle / Zero-Cost Stub Swap`）**：
   - 在 `work/framework/diagnostics/` 中将系统/流水线的各个可改子模块逐一临时替换为“零开销内存空操作桩”（系统）或“开发集阶段真值先知 `Oracle`”（AI 检索/路由、SE 故障定位、安全理想裁剪、理论前瞻松弛）；
   - **换掉哪个子模块后目标指标暴涨最多，哪里就是唯一值得重兵攻克的头号真瓶颈**！
   - **零浪费死局熔断**：若将全部可改子模块同时替换为理想 `Oracle` 后仍无显著提升空间，说明课题天花板已被物理锁死，立即调用 `memory conclude-topic --early-reason ORACLE_NO_HEADROOM` 在第 0 轮切换下一候选课题 `T2`，绝不白烧 10 轮算力！
2. **跨位点正交思路生成**：围绕头号真瓶颈，在 `2~3` 个正交作用位点（① 输入/表征重构层、② 核心算子/数据结构层、③ 动态调度/反馈校正层）提炼候选思路，无需另跑繁琐微赛马子循环，经下方五通道查重后直接进入 `R01 ~ R10` 固定 10 轮双态势攻关！

---

## 四、五通道「去黑话」防撞车审查（`novelty-check`）

不同作者常给完全同构的底层算法包装截然不同的炫酷缩写。为防止重复造轮子，在 **① 立项建池时（`init`）、② 每轮启用新机制开跑前（`method`）、③ 终稿成文前（`final`）** 由 `@res-librarian` 执行五通道去黑话查重，底稿落盘于 `work/literature/novelty-<T>.md`：

1. **剥皮抽骨还原底层四要素**：删掉 *Adaptive / Smart / Dynamic / Hierarchical* 等修饰词，强制拆解为 **「① 底层输入统计量 + ② 教科书级数学/数据结构原语 + ③ 具体作用位点 + ④ 极端退化边界」**；
2. **跑满 5 条正交检索通道**：
   - **通道 1（圈内标准术语）**：任务/基准名 × 本细分方向常见同义词组合；
   - **通道 2（纯原语 + 位点）**：仅用「数学/数据结构原语 + 作用位点」检索，捕杀换皮改名的同构论文；
   - **通道 3（教科书源头概念）**：用 OS / 数据库 / 编译 / 经典算法教材原名（如 `TinyLFU`、`Power-of-Two-Choices`、`CEGIS`）交叉检索；
   - **通道 4（近 180 天抢发扫描）**：扫描近半年 `arXiv`、`OpenReview`（含在审与被拒公开评审）及同基准 `GitHub` 代码；
   - **通道 5（最高召回杀手锏——开源 SOTA 正向施引图谱狙击）**：通过 `semantic-scholar` / `openalex` **拉取所改进开源 SOTA 基线的全部正向施引文献（Citing Papers），按底层原语或瓶颈场景二次过滤**——只要前人也在修补同一主流基线的同一短板，无论起什么名字都逃不出施引图谱！
3. **CLI 防橡皮图章核验与三态联动动作**：
   ```bash
   node "<plugin-root>/hooks/research-ledger-cli.mjs" novelty-check \
     --topic "T1" --stage <init|method|final> \
     --file "work/literature/novelty-T1.md" \
     --status <CLEAR|OVERLAP_ADDED_BASELINE|COLLISION_SWITCH> [--json]
   ```
   - **`COLLISION_SWITCH`（核心机制 100% 同构撞车）**：**不中断课题，当场零算力换一个正交新机制继续跑本轮**（仅当整个细分问题确被彻底做绝时走 `--early-reason ALL_MECHANISMS_COLLIDED` 切 `T2`）；
   - **`OVERLAP_ADDED_BASELINE`（局部思路相似且对方有开源代码）**：将该开源工作拉入 `work/baselines/<overlap-slug>/`（`role: "overlap-sota"`）同场实测击败，并在 `TOPIC.md` 第 3 节诚实界定本质差异；
   - **`CLEAR`（底层机制与位点具明确原创性）**：放行算力开跑或签发终稿。
