# Eureka Research Swarm (`antigravity-eureka-research-swarm` v1.2.0)

> **Eureka Research · 面向计算机科学全领域的全自动零信任科研 `/swarm` 军团**  
> *Autonomous, Zero-Trust Multi-Agent Computer Science Research Team on Google Antigravity 2.0*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v1.2.0-2563EB.svg)](./plugin/plugin.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)
[![Chassis](https://img.shields.io/badge/Chassis-antigravity--swarm--template-0F766E.svg)](https://github.com/cxbrucewayen/antigravity-swarm-template)

---

## 1. Overview / 项目定位与 v1.2 核心升级

**Eureka Research Swarm (`eureka-research-swarm`)** 是基于 **Google Antigravity 2.0 原生 `/swarm`** 构建的全自动计算机科学（CS）科研多智能体插件（零外部 npm 运行时依赖，跨平台支持 Windows / Linux / macOS）。

Eureka 原生覆盖 **CS 六大核心方向**，在四象限标准化目录、纯开源 SOTA 基线与固定 10 轮迭代的基础上，**v1.2.0** 进一步落地三大硬核工程与科学升级：

- **Hardware-Aware Resource Steward, 6-Preset Multi-GPU Parallelism & Zero-Collateral `cleanup-sweep` (物理资源管家、多卡自适应并行与结题大扫除)**: 原位升级 `@res-scheduler`（保持 `13+1` 精干编制）并新增零依赖跨平台引擎 `plugin/hooks/resource-steward-cli.mjs`。开跑前双采样探测真实 CPU 繁忙率、Linux `MemAvailable`/Win `freemem`、`nvidia-smi` 多卡有效余量（叠加软租约防并发撞卡，无卡优雅降级纯 CPU）与磁盘剩余空间；磁盘 `<15GB` 或 `<10%` 自动触发**三阶渐进安全 `gc`**（七重禁删白名单死保原始数据、封存配方、`raw/` 铁证与 `champion` 最优轮权重）；按负载自动决策 **`WAIT_CPU_RAM`（含系统基准低噪档）| `WAIT_GPU` | `MULTI_GPU_SHARDED`（多种子/消融/数据配方 1 卡 1 片齐跑，服务器各卡有外部轻度占用照样并发吃满）| `MULTI_GPU_DDP`（动态空闲端口）| `SINGLE_GPU_PINNED` | `CPU_ONLY_APPROVED`**；切题与结题执行 `cleanup-sweep` 零误杀回收本工作区残留进程、端口与中间大缓存并出具 `<=42` 行 `cleanup-report.md`。
- **Standardized `R0` Dirty-RAW Profiling & 4-Modality Iterative Data Engineering (`R0` 脏数据体检标准化 + `R01~R10` 跨轮无泄漏数据迭代)**: `R0` 强制只读扫描全 CS 六类脏数据异常与近重复簇，产出 `<=80` 行 `work/data/DATA_PROFILE.md`，锁死测试集样本守恒数 `canonicalTestCount`，并在 `work/framework/loader/base_pipeline.*` 实现物理剥离测试真值标签的双函数接口与 **10ms 单样本批次防偷窥金丝雀断言**。`R01~R10` 解开一刀切锁死，扩充第四模态 **`data-pipeline`** 与三大数据创新位点（`data-cleaning`、`data-resampling`、`data-representation`），实现「算法轴 × 数据轴」零复制正交继承，同时由 `layout-check` 与 `record-round` 硬校验 `n_test === canonicalTestCount` 彻底杜绝删减测试集难例刷榜！
- **Focused `work/deliverables/paper-kit/` & Two-Section Core Draft (`@res-synthesizer` 极简聚焦：论文素材弹药包 + 纯干货两章初稿)**: 一刀砍掉空泛的 `Introduction` 与 `Related Work` 场面话代写，标准课题统一打包交付 **`work/deliverables/paper-kit/`** 四大组件：① 展平自包含可复跑源码包 `code/`（含胜出算法、胜出 `data_pipeline`、统一 `framework/`、`${CUDA_VISIBLE_DEVICES:-0}` 一键 `reproduce.{sh,ps1}` 及 `mount` 下的 `clean.patch`）；② 双格式（`.csv/.json` + `.md`）零误差结果表与图表包 `results/`（含数据处理变体对比表）；③ 仅写 **Part 1 方法描述（公式+完整伪代码）** 与 **Part 2 实验设置、结果分析与核心结论（含支撑依据、适用条件、未决问题三要素）** 的 `method_and_experiments_draft.md`；④ `MANIFEST.md` + `refs.bib`（单交综述/数据集/复核报告保持轻量兼容）。
- **Pure Open-Source SOTA, 5-Channel De-Jargoned Novelty & `<5ms` Dual-Track Memory (纯开源 SOTA、五通道防撞车与毫秒级记忆)**: `R0` 仅纳管带 `UPSTREAM_LOCK.json` 的官方开源 SOTA（15 分钟 `--smoke` 跑不通当场淘汰顺延）；新算法或新数据机制必过含**开源 SOTA 正向施引图谱二次过滤**的五通道查重；后台 `.eureka-research-swarm/memory/` 提供 `<5ms` 追踪 `champion` 算法与 `dataParent` 双指针，前台 `TOPIC.md` / `round-01..10.md` 严守 `<=100` 行零机器黑话。

---

## 2. Full-Spectrum CS Coverage / 计算机科学六大子领域支持

Eureka 在 [`cs-domain-playbooks.md`](./plugin/skills/eureka-research-swarm/references/cs-domain-playbooks.md) 与 [`eval-method-and-novelty.md`](./plugin/skills/eureka-research-swarm/references/eval-method-and-novelty.md) 中内置六大方向的脏数据探查标准、保瓶颈缩尺法则与反作弊红线：

| CS Domain / 子领域 | Typical Deliverables / 典型交付 | Gold-Standard Evidence, Dirty-RAW Profiling & Anti-Cheating Gates |
| :--- | :--- | :--- |
| **1. Theory & Algorithms**<br>理论与算法 (`theory-algo`) | `paper-kit/`（形式化定理证明、近似/竞争比推导、最小反例验证包） | `R0` 连通骨架去同构切分、Lean 4 / Coq 编译器核验（**零 `sorry` / `admit` / 未声明 `axiom`**）、Z3/SAT 极值坏实例搜寻、退化边界必测且禁删测试实例 |
| **2. Systems & Networking**<br>系统与网络 (`systems-net`) | `paper-kit/`（OS/存储/缓存系统原型、`clean.patch`、吞吐尾延迟包） | `R0` Trace 乱序与偏斜探查、**锁死缓存工作集比（`1:10`）缩尺**、`allocate --workload-type latency-bench` 低噪退避、预热剥离、必测吞吐—`p99` 拐点图 |
| **3. SE & Programming Languages**<br>软件工程与 PL (`se-pl`) | `paper-kit/`（分析器/编译器 Pass、自动程序修复、Fuzzing、MSR） | `R0` Exact+MinHash 去近重复与**同仓库/修复前 Commit 时间戳锁**、**测试通过 + Alive2/差分语义等价双层核验**、`n_test === canonicalTestCount` |
| **4. AI & Machine Learning**<br>人工智能与机器学习 (`ai-ml`) | `paper-kit/`（新架构/训推算子 + `data-pipeline` 清洗/重采样/表征包） | `R0` `DATA_PROFILE.md` + `base_pipeline` 10ms 批次防偷窥金丝雀、`splits/train`-only 拟合、`R10` 多卡分片 `>=3` 种子 `均值 ± 标准差`、零测试难例剔除 |
| **5. Security & Privacy**<br>安全与隐私 (`sec-privacy`) | `paper-kit/`（威胁模型、隔离沙箱漏洞 PoC、白盒自适应攻防曲线） | 首读 Threat Model 与 TCB、**PoC 强制锁死本地断网容器/授权靶场**、`R08` 必测知晓防御与数据管线的**白盒自适应攻击**与极低误报率工作点 |
| **6. HCI & Empirical CS**<br>人机交互与实证 (`hci-empirical`) | `paper-kit/` 或轻量包（交互原型、MSR 实证挖掘、统计与编码本） | `R0` 秒答过滤与 PII 确定性脱敏、无真人审批自动路由 MSR 或显式标注 `Synthetic Heuristic`（**严禁拿 LLM 冒充真人受试者**）、效应量 + 多重校正 |

---

## 3. The `13 + 1` Role System & Team Presets / 14 角色体系与四象限权属

| Group / 组别 | Roster Name | Skill Folder (`plugin/skills/`) | 4-Quadrant Write Sandbox (`allow`) | Stop Contract Prefix |
| :--- | :--- | :--- | :--- | :--- |
| **Orchestrator** | `coordinator` | `eureka-research-swarm` | Control plane (`plan.json`, `.eureka-research-swarm/**`) | Native `[done]` |
| **Research Core** | `res-lead` | `eureka-research-swarm-lead` | `work/PORTFOLIO.md`, `work/topics/*/TOPIC.md`, `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **Research Core** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**` (`eval-conventions`, `open-sota-catalog`, `novelty-<T>`, `refs.bib`) | `LIT_STATUS:` |
| **Research Core** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` (algorithmic + `data-{cleaning,resampling,representation}` protocols) | `METHOD_STATUS:` |
| **Research Core** | `res-specialist` (`-1..k`) | `eureka-research-swarm-specialist` | `work/topics/*/{methods,rounds}/**`, `work/{experiments,data,framework,baselines}/**` | `EXPERIMENT_STATUS:` |
| **Paper-Kit Synth** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**` (`paper-kit/`), `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **Zero-Trust Audit** | `res-reviewer` | `eureka-research-swarm-reviewer` | **Kernel-locked to `work/reviews/**` ONLY** | `VERDICT:` |
| **Dual-Axis Evolver** | `res-evolver` | `eureka-research-swarm-evolver` | `work/PORTFOLIO.md`, `work/topics/*/{TOPIC.md,rounds/**}`, `work/plan/evolution/**`, `memory/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **Resource Steward** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget.json`, `cache-index.json`, `resource-state.json` | `SCHEDULE_STATUS:` |
| **Framework Group** | `fw-architect` | `eureka-research-swarm-arch` | `work/plan/framework/**`, `work/framework/interfaces/**` | `ARCH_STATUS:` |
| **Framework Group** | `fw-developer` (`-1..k`) | `eureka-research-swarm-dev` | `work/framework/{loader,evaluator,diagnostics,modules}/**` | `DEV_STATUS:` |
| **Framework Group** | `fw-integrator` | `eureka-research-swarm-integrator` | `work/framework/**`, `work/baselines/**`, `work/data/**` | `INTEGRATION_STATUS:` |
| **Clean-Room Repro** | `fw-reproducer` | `eureka-research-swarm-reproducer` | **Kernel-locked to `work/repro-reports/**` ONLY** | `REPRO_VERDICT:` |
| **Meta Foundry (#14)** | `role-foundry` -> `ext-*` | `eureka-research-swarm-foundry` | `.eureka-research-swarm/custom-skills/**`, `ownership.json`, `work/plan/foundry/**` | `FOUNDRY_STATUS:` -> `EXT_DELIVERABLE_STATUS:` |

- **Adaptive Presets (`Lite` / `Standard` / `Full`)**: `Lite` (3 Workers, `coordinator` calls `resource-steward-cli.mjs` directly); `Standard` (6–8 Workers, default); `Full` (10–14+ Workers). `@res-reviewer` and `@fw-reproducer` are **never** consolidated with authoring or execution roles.

---

## 4. v1.2 10-Round Dual-Axis Workflow / 固定 10 轮「算法×数据」闭环与结题大扫除

```text
Step 0: project-init (greenfield | mount | fast-track) + resource-steward-cli probe
   │
   ▼
R0: Dirty-RAW Profiling (DATA_PROFILE.md <=80L) + base_pipeline (10ms leak canary) + Open-Source SOTA (15m --smoke)
    ──► memory lock-baselines (--canonical-test-count <N> locks work/data/**, evaluator, loader & SOTAs read-only!)
   │
   ▼
R01 ~ R09 (<5ms `memory query brief` + 5-channel `novelty-check` + 4-modality `code-plugin | data-pipeline | config-override | source-patch`)
   ├─ Pre-Flight: resource-steward-cli allocate (low-disk 3-tier auto-GC -> 6 GPU/CPU presets incl. MULTI_GPU_SHARDED) + run-managed
   ├─ Track A (explore-sites): <=3 tries per algorithm or data-{cleaning,resampling,representation} site -> R07~R09 dual-axis composition
   └─ Track B (paper-evidence): lean-down -> module & data-variant ablations -> stress/adaptive -> scaling
   │
   ▼
R10: >=3 Seeds Sharded Benchmark + @fw-reproducer Clean-Room Repro (verifies n_test === canonicalTestCount) ──► memory conclude-topic
   ├─ PIVOTED_AFTER_10 ──► cleanup-sweep --scope topic --topic T1 ──► Zero-cost reuse of shared harness & open-SOTA scores into Topic T2!
   └─ SUCCEEDED ──► @res-synthesizer builds `work/deliverables/paper-kit/` ──► @res-reviewer PASS ──► cleanup-sweep --scope final!
```

---

## 5. Repository Layout / 仓库结构

```text
antigravity-eureka-research-swarm/
├── package.json                                      # v1.2.0, Node >= 20.0.0, zero external dependencies
├── ARCHITECTURE.md                                   # v1.2 4-layer architecture, dual-plane resource steward & CLI specs
├── README.md                                         # Bilingual user & developer documentation
├── install.ps1 / install.sh / uninstall.ps1 / .sh    # Global or workspace-scoped (-Workspace) installer
├── docs/specs/                                       # OSS synthesis, PRD, v1.0 arch, v1.1 spec & eureka-v1.2-spec.md
├── examples/
│   └── swarm-ownership.example.json                  # v1.2 4-quadrant zero-collision ownership matrix
├── plugin/                                           # Antigravity 2.0 Plugin payload (eureka-research-swarm)
│   ├── plugin.json                                   # Official manifest (v1.2.0 + 3 suggestedPrompts)
│   ├── hooks.json                                    # Scoped PreToolUse write guard + Multi-Turn Stop Gate
│   ├── mcp_config.example.json                       # 10 prefixed CS MCP servers (arxiv, semantic-scholar, lean-lsp...)
│   ├── assets/logo.svg                               # Plugin icon
│   ├── rules/AGENTS.md                               # < 1 KB coexistence-safe CS domain routing rule
│   ├── hooks/
│   │   ├── lib-swarm-scope.mjs                       # ~1ms scope check, bidirectional invariants & full work/data/** lock
│   │   ├── pre-tool-write.mjs                        # PreToolUse write_file / edit_file enforcement
│   │   ├── stop-gate.mjs                             # 13 roles (incl. CLEANUP_DONE & paper-kit purity) + dynamic ext-*
│   │   ├── swarm-lock-cli.mjs                        # Session-scoped directory freeze & cleanup CLI
│   │   ├── forge-agent-cli.mjs                       # Role-Foundry CLI (reuse check, atomic minting & validation)
│   │   ├── resource-steward-cli.mjs                  # Hardware probe, 6-preset GPU/CPU allocator, 3-tier GC & cleanup-sweep
│   │   └── research-ledger-cli.mjs                   # project-init, layout-check, 4-modality memory, novelty & doc/paper-kit CLI
│   └── skills/
│       ├── eureka-research-swarm/                    # Coordinator orchestrator SKILL.md + 7 v1.2 reference manuals
│       └── eureka-research-swarm-{lead,librarian,methodologist,specialist,synthesizer,reviewer,evolver,scheduler,arch,dev,integrator,reproducer,foundry}/SKILL.md
├── scripts/
│   ├── validate-plugin.mjs                           # Antigravity spec, MCP prefix, collision & skill validator
│   └── scaffold.mjs                                  # Domain Swarm template generator
└── tests/                                            # Automated unit & end-to-end simulation test suite
```

---

## 6. Quick Start / 快速安装与启动

### 6.1 Validate & Install / 校验与安装

```powershell
# 1. Validate official Antigravity plugin spec & run automated test suite
npm run validate
npm test

# 2a. Install globally (~/.gemini/config/plugins/eureka-research-swarm)
pwsh -ExecutionPolicy Bypass -File .\install.ps1          # Windows PowerShell
# bash ./install.sh                                       # macOS / Linux

# 2b. Or install into a single research workspace (<workspace>/.agents/plugins/eureka-research-swarm)
pwsh -ExecutionPolicy Bypass -File .\install.ps1 -Workspace "D:\research\my-cs-project"
```

### 6.2 Launch Prompts in Google Antigravity 2.0 / 启动命令示例

**从零开题或挂载本地脏数据/现有代码仓（10 轮算法×数据协同攻关 + `paper-kit/` 交付）**：
```text
/swarm 启动 eureka-research-swarm：围绕【缓存淘汰算法高偏斜尾延迟优化 / 长上下文 KV-Cache 稀疏推理（或当前目录下的 data/ 与 src/）】初始化四象限目录，完成 R0 脏数据体检与官方开源 SOTA 锁分，扎实跑满 10 轮算法与数据处理协同迭代，交付 work/deliverables/paper-kit/ 论文素材包并执行结题环境大扫除。
```

**起点 A — 论文独立复核与边界延伸（Paper Replication & Boundary Probing）**：
```text
/swarm 启动 eureka-research-swarm（起点 A 论文复核与延伸）：针对论文 / 仓库【填入 arXiv ID 或本地路径】，拆解其核心声称与隐含假设，先做 15 分钟最小冒烟复现，再探测其失效边界并输出独立复核报告。
```

**起点 C — 明确假说验证、形式化证明或反例构造（Hypothesis / Proof / Counterexample）**：
```text
/swarm 启动 eureka-research-swarm（起点 C 假说验证）：检验命题「【填入待证算法上下界、编译器优化等价性或安全防御假说】」，若成立请给出严密证明/实证数据，若不成立请构造最小可验反例。
```

---

## 7. Antigravity Swarm Ecosystem / 矩阵项目

| Repository | Domain |
| :--- | :--- |
| [antigravity-swarm-template](https://github.com/cxbrucewayen/antigravity-swarm-template) | Official-Spec Starter Template (`v0.2.0` Base Chassis) |
| [antigravity-gstack-swarm](https://github.com/cxbrucewayen/antigravity-gstack-swarm) | Full-Stack Software Engineering Team |
| [antigravity-eureka-research-swarm](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm) | Autonomous Full-Spectrum Computer Science Research (`v1.2.0`) |
| [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm) | Paper Writing, Peer-Review Simulation & Rebuttal Revision |
| [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm) | Scientific System Overview & Paper Figure Generation |
| [antigravity-lumiere-film-swarm](https://github.com/cxbrucewayen/antigravity-lumiere-film-swarm) | Full-Pipeline AI Microfilm Studio |
| [antigravity-viral-media-swarm](https://github.com/cxbrucewayen/antigravity-viral-media-swarm) | Data-Driven Social Media Operations & Viral Growth |

## License

Released under the [MIT License](./LICENSE).
