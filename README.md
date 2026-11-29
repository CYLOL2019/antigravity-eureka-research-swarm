# Eureka Research Swarm (`antigravity-eureka-research-swarm` v1.1.0)

> **Eureka Research · 面向计算机科学全领域的全自动零信任科研 `/swarm` 军团**  
> *Autonomous, Zero-Trust Multi-Agent Computer Science Research Team on Google Antigravity 2.0*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v1.1.0-2563EB.svg)](./plugin/plugin.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)
[![Chassis](https://img.shields.io/badge/Chassis-antigravity--swarm--template-0F766E.svg)](https://github.com/cxbrucewayen/antigravity-swarm-template)

---

## 1. Overview / 项目定位与 v1.1 核心升级

**Eureka Research Swarm (`eureka-research-swarm`)** 是基于 **Google Antigravity 2.0 原生 `/swarm`** 构建的全自动计算机科学（CS）科研多智能体插件（零外部 npm 运行时依赖，跨平台支持 Windows / Linux / macOS）。

与把所有研究强行塞入“跑深度学习脚本刷榜”的单一范式工具不同，Eureka 原生覆盖 **CS 六大核心方向**，并在 **v1.1** 完成了**标准化项目治理、纯开源 SOTA 基线、固定 10 轮双态势攻关、五通道去黑话查重与「AI 快查记忆 / 人类纯干货报告」双轨架构**的全面进化：

- **Step 0 Standardized 4-Quadrant Layout & Anti-Sprawl Locks (四象限标准科研目录与防混乱硬锁)**: `project-init` 在开局第 0 步定死目录树，自动识别空目录建项（`greenfield`）、既有本地数据/代码仓**原位零拷贝只读挂载**（`mount` -> `mountedReadOnlyPaths[]` 内核禁改原仓）与纯综述/数据集免实验通道（`fast-track`）。每轮方法在 `work/topics/<T>/methods/r01..r10/` 采用 `code-plugin | config-override | source-patch` 三模态封装（后期消融/压测/超参扫描零代码复制），落盘即触发 `Round-Seal` 永久只读封存，配合 10ms `layout-check` 彻底根除 `*_v2_final.py` 乱象与测试集窥探（`splits/test`）。
- **`1+2+1` Venue Source Extraction & Pure Open-Source SOTA Calibration (真读顶会定裁判 + 纯开源可跑 SOTA)**: `R0` 阶段精读细分顶会原始 LaTeX `.tex` 表格/附录与 AE 评测脚本搭建跨课题共享底座 `work/framework/`；彻底砍掉“手搓复现闭源论文”分支，仅纳管带 `UPSTREAM_LOCK.json`（URL+Commit）的官方开源 SOTA，执行 **「15 分钟 / `<=2` 次排障」`--smoke` 立斩顺延制**与单卡**保瓶颈等比缩尺**实测，`memory lock-baselines` 后一键锁死裁判与基线只读。
- **Fixed 10-Round Dual-Posture Cadence & 5-Channel De-Jargoned Novelty Check (固定 10 轮双态势节奏 + 五通道防撞车)**: 每个激活课题扎实跑满 10 轮有效方法实验（`R0` 与纯工程排错不吞轮次）——未破开源 SOTA 走**换位点攻坚轨**（同一作用位点最多试 3 轮即强制切换正交位点），第 3~5 轮提前破 SOTA 走**论文实锤拉满轨**（依次跑齐瘦身、剥离消融、极端压测、超参缩放与 `R10` 三随机种子盲测）；新机制开跑前必过含**开源 SOTA 正向施引图谱二次过滤**在内的五通道去黑话查重（`novelty-check`）；满 10 轮二元裁决（`SUCCEEDED` 直通成稿，`PIVOTED_AFTER_10` 零成本复用底座与基线分数切入 `T2`）。
- **Dual-Track Separation: `<5ms` AI Memory vs. `<=100`-Line Jargon-Free Reports (AI 极速记忆与纯干货人类报告物理分离)**: 后台 `.eureka-research-swarm/memory/` 提供 `<5ms` 的 `memory query <brief|best|blacklist|matrix|checklist>`；前台 `TOPIC.md` 与 `rounds/round-01..10.md` 严守 **`<= 100` 行**且由 `doc check` 强拦一切内部机器术语，直通论文五大核心章节。
- **13 + 1 Zero-Trust Roles, 8 Deliverables & Universal 3-Pillar Conclusions (14 角色零信任体系与 8 类交付物)**: 支持综述、形式化证明/反例、系统原型、用户研究/实证、数据集、可复跑实验包、独立复核报告与论文草稿 8 类独立或组合交付；一切正负结论均强制写明 **(1) 支撑依据、(2) 适用条件、(3) 未决问题**。

---

## 2. Full-Spectrum CS Coverage / 计算机科学六大子领域支持

Eureka 在 [`cs-domain-playbooks.md`](./plugin/skills/eureka-research-swarm/references/cs-domain-playbooks.md) 与 [`eval-method-and-novelty.md`](./plugin/skills/eureka-research-swarm/references/eval-method-and-novelty.md) 中内置六大方向的顶会解剖标准、保瓶颈缩尺法则与反作弊红线：

| CS Domain / 子领域 | Typical Deliverables / 典型交付 | Gold-Standard Evidence, Iso-Budget Scaling & Anti-Cheating Gates |
| :--- | :--- | :--- |
| **1. Theory & Algorithms**<br>理论与算法 (`theory-algo`) | 形式化定理证明、渐近上下界、近似比/竞争比推导、最小构造性反例 | Lean 4 / Coq 编译器核验（**零 `sorry` / `admit` / 未声明 `axiom`**）、Z3/SAT 小规模完备极值坏实例搜寻、$n=0,1$/空图等退化边界必测 |
| **2. Systems & Networking**<br>系统与网络 (`systems-net`) | OS/分布式协议原型、存储/缓存引擎、调度器与吞吐/尾延迟评测 | **锁死缓存与工作集容量比（如 `1:10`）等比缩尺**、预热期与稳态期物理分离、必测吞吐—`p99` 拐点图与耗时拆解图；禁偷关 `fsync` 或单机伪造广域网 RTT |
| **3. SE & Programming Languages**<br>软件工程与 PL (`se-pl`) | 静态/动态分析器、编译器优化 Pass、自动程序修复、Fuzzing、MSR | Defects4J / SWE-bench 分层固定抽样、**测试通过 + Alive2/差分语义等价双层核验**、严格锁死缺陷修复前 Commit 时间戳防穿越泄漏 |
| **4. AI & Machine Learning**<br>人工智能与机器学习 (`ai-ml`) | 新架构/训推算法、长文本稀疏/压缩、智能体评测、正交消融与缩放曲线 | **同底座开源 SOTA 公平实测**（锁死上下文长度/噪声比缩减参数档位）、`splits/dev` 专用诊断（严禁窥探 `splits/test`）、`R10` `>=3` 随机种子 `均值 ± 标准差` |
| **5. Security & Privacy**<br>安全与隐私 (`sec-privacy`) | 形式化威胁模型、隔离沙箱漏洞 PoC、自适应攻防曲线、差分隐私核算 | 首读 Threat Model 与 TCB、**PoC 强制锁死本地断网容器/授权靶场**、必测知晓防御细节的**白盒自适应攻击（Adaptive Attacker）**与极低误报率工作点 |
| **6. HCI & Empirical CS**<br>人机交互与实证 (`hci-empirical`) | 交互原型、开源软件仓实证挖掘（MSR）、定性编码本、多变量统计报告 | 无真人审批自动路由 MSR 或显式标注 `Synthetic Heuristic`（**严禁拿 LLM 冒充真人受试者**）、汇报效应量（Cohen's $d$/Cliff's $\delta$）+ BH/Bonferroni 多重校正 |

---

## 3. The `13 + 1` Role System & Team Presets / 14 角色体系与四象限权属

### 3.1 Built-in Roles & Dynamic Role Foundry (`role-foundry`)

| Group / 组别 | Roster Name | Skill Folder (`plugin/skills/`) | 4-Quadrant Write Sandbox (`allow`) | Stop Contract Prefix |
| :--- | :--- | :--- | :--- | :--- |
| **Orchestrator** | `coordinator` | `eureka-research-swarm` | Control plane (`plan.json`, `.eureka-research-swarm/**`) | Native `[done]` |
| **Research Core** | `res-lead` | `eureka-research-swarm-lead` | `work/PORTFOLIO.md`, `work/topics/*/TOPIC.md`, `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **Research Core** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**` (`eval-conventions`, `open-sota-catalog`, `novelty-<T>`) | `LIT_STATUS:` |
| **Research Core** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` | `METHOD_STATUS:` |
| **Research Core** | `res-specialist` (`-1..k`) | `eureka-research-swarm-specialist` | `work/topics/*/{methods,rounds}/**`, `work/{experiments,data,framework,baselines}/**` | `EXPERIMENT_STATUS:` |
| **Research Core** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**`, `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **Zero-Trust Audit** | `res-reviewer` | `eureka-research-swarm-reviewer` | **Kernel-locked to `work/reviews/**` ONLY** | `VERDICT:` |
| **Evolution & Memory** | `res-evolver` | `eureka-research-swarm-evolver` | `work/PORTFOLIO.md`, `work/topics/*/{TOPIC.md,rounds/**}`, `work/plan/evolution/**`, `memory/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **Budget & Queue** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget.json`, `cache-index.json` | `SCHEDULE_STATUS:` |
| **Framework Group** | `fw-architect` | `eureka-research-swarm-arch` | `work/plan/framework/**`, `work/framework/interfaces/**` | `ARCH_STATUS:` |
| **Framework Group** | `fw-developer` (`-1..k`) | `eureka-research-swarm-dev` | `work/framework/{loader,evaluator,diagnostics,modules}/**` | `DEV_STATUS:` |
| **Framework Group** | `fw-integrator` | `eureka-research-swarm-integrator` | `work/framework/**`, `work/baselines/**`, `work/data/**` | `INTEGRATION_STATUS:` |
| **Clean-Room Repro** | `fw-reproducer` | `eureka-research-swarm-reproducer` | **Kernel-locked to `work/repro-reports/**` ONLY** | `REPRO_VERDICT:` |
| **Meta Foundry (#14)** | `role-foundry` -> `ext-*` | `eureka-research-swarm-foundry` | `.eureka-research-swarm/custom-skills/**`, `ownership.json`, `work/plan/foundry/**` | `FOUNDRY_STATUS:` -> `EXT_DELIVERABLE_STATUS:` |

- **Adaptive Presets (`Lite` / `Standard` / `Full`)**: `Lite` (3 Workers) for fast audits/lemmas/surveys; `Standard` (6–8 Workers, default) for 10-round open-source SOTA research; `Full` (10–14+ Workers) when building custom `work/framework/` harnesses from scratch. `@res-reviewer` and `@fw-reproducer` are **never** consolidated with authoring or execution roles.

---

## 4. v1.1 10-Round Scientific Workflow / 固定 10 轮与双轨记忆闭环

```text
Step 0: project-init (greenfield | mount read-only | fast-track) ──► R0: 1+2+1 Venue Harness + Open-Source SOTA (15m --smoke) + memory lock-baselines
   │
   ▼ (splits/dev bottleneck / Oracle attribution; if no headroom -> ORACLE_NO_HEADROOM pivot)
R01 ~ R09 (per-round <5ms `memory query brief` + 5-channel `novelty-check` + 3-modality `methods/rXX` + `Round-Seal` + <=100-line `round-XX.md`)
   ├─ Track A (explore-sites, not yet beating all open SOTAs): <=3 tries per site -> switch orthogonal site -> R07~R09 orthogonal composition
   └─ Track B (paper-evidence, beat all open SOTAs in R03~R05): lean-down -> strip-down ablations (config-override) -> stress/adaptive -> scaling
   │
   ▼
R10: >=3 Random Seeds Final Benchmark + @fw-reproducer Clean-Room Repro ──► memory conclude-topic
   ├─ SUCCEEDED ──► TOPIC.md + round-01..10.md + `memory query matrix` ──► @res-synthesizer Paper-Grade Delivery + @res-reviewer Final Pass
   └─ PIVOTED_AFTER_10 ──► Seal T1 & deadEndBlacklist ──► Zero-cost reuse of `work/framework/` & locked open-SOTA scores into Candidate Topic T2!
```

---

## 5. Repository Layout / 仓库结构

```text
antigravity-eureka-research-swarm/
├── package.json                                      # v1.1.0, Node >= 20.0.0, zero external dependencies
├── ARCHITECTURE.md                                   # v1.1 4-layer architecture, 4-quadrant locks & CLI specs
├── README.md                                         # Bilingual user & developer documentation
├── install.ps1 / install.sh / uninstall.ps1 / .sh    # Global or workspace-scoped (-Workspace) installer
├── docs/specs/                                       # OSS synthesis, PRD, v1.0 arch, and eureka-v1.1-spec.md
├── examples/
│   └── swarm-ownership.example.json                  # v1.1 4-quadrant zero-collision ownership matrix
├── plugin/                                           # Antigravity 2.0 Plugin payload (eureka-research-swarm)
│   ├── plugin.json                                   # Official manifest (v1.1.0 + 3 suggestedPrompts)
│   ├── hooks.json                                    # Scoped PreToolUse write guard + Multi-Turn Stop Gate
│   ├── mcp_config.example.json                       # 10 prefixed CS MCP servers (arxiv, semantic-scholar, lean-lsp...)
│   ├── assets/logo.svg                               # Plugin icon
│   ├── rules/AGENTS.md                               # < 1 KB coexistence-safe CS domain routing rule
│   ├── hooks/
│   │   ├── lib-swarm-scope.mjs                       # ~1ms scope check, bidirectional invariants & 4 dynamic seal locks
│   │   ├── pre-tool-write.mjs                        # PreToolUse write_file / edit_file enforcement
│   │   ├── stop-gate.mjs                             # 13 roles + legacy aliases + dynamic ext-* + doc purity gates
│   │   ├── swarm-lock-cli.mjs                        # Session-scoped directory freeze & cleanup CLI
│   │   ├── forge-agent-cli.mjs                       # Role-Foundry CLI (reuse check, atomic minting & validation)
│   │   └── research-ledger-cli.mjs                   # project-init, layout-check, <5ms memory, novelty-check, doc check & ledger CLI
│   └── skills/
│       ├── eureka-research-swarm/                    # Coordinator orchestrator SKILL.md + 7 reference manuals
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

*(Optional MCP Setup / 可选学术与形式化验证 MCP 挂载)*：将 [`plugin/mcp_config.example.json`](./plugin/mcp_config.example.json) 中所需的服务复制到已安装目录的 `mcp_config.json` 即可启用；未配置外部 MCP 或单卡算力受限时，各角色自动启用三级优雅降级与保瓶颈缩尺校准。

### 6.2 Launch Prompts in Google Antigravity 2.0 / 启动命令示例

**从零开题或挂载本地数据/现有代码仓（10 轮扎实攻关）**：
```text
/swarm 启动 eureka-research-swarm：围绕【缓存淘汰算法高偏斜尾延迟优化 / 长上下文 KV-Cache 稀疏推理（或当前目录下的 data/ 与 src/）】一键初始化四象限目录，筛选官方开源 SOTA 锁死基线，扎实跑满 10 轮方法迭代与消融压测，交付 <=100 行纯干货报告与论文初稿。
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
| [antigravity-eureka-research-swarm](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm) | Autonomous Full-Spectrum Computer Science Research (`v1.1.0`) |
| [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm) | Paper Writing, Peer-Review Simulation & Rebuttal Revision |
| [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm) | Scientific System Overview & Paper Figure Generation |
| [antigravity-lumiere-film-swarm](https://github.com/cxbrucewayen/antigravity-lumiere-film-swarm) | Full-Pipeline AI Microfilm Studio |
| [antigravity-viral-media-swarm](https://github.com/cxbrucewayen/antigravity-viral-media-swarm) | Data-Driven Social Media Operations & Viral Growth |

## License

Released under the [MIT License](./LICENSE).
