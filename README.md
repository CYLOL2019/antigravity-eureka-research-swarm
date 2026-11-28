# Eureka Research Swarm (`antigravity-eureka-research-swarm` v1.0.1)

> **Eureka Research · 面向计算机科学全领域的全自动零信任科研 `/swarm` 军团**  
> *Autonomous, Zero-Trust Multi-Agent Computer Science Research Team on Google Antigravity 2.0*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v1.0.1-2563EB.svg)](./plugin/plugin.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)
[![Chassis](https://img.shields.io/badge/Chassis-antigravity--swarm--template-0F766E.svg)](https://github.com/cxbrucewayen/antigravity-swarm-template)

---

## 1. Overview / 项目定位

**Eureka Research Swarm (`eureka-research-swarm`)** 是基于 **Google Antigravity 2.0 原生 `/swarm`** 构建的全自动计算机科学（CS）科研多智能体插件（零外部 npm 运行时依赖，跨平台支持 Windows / Linux / macOS）。

与把所有研究强行塞入“跑深度学习脚本刷榜”的单一范式工具不同，Eureka 原生覆盖 **CS 六大核心方向**，打通从**模糊方向收敛 / 论文复核、文献原文溯源、公平基线与冒烟门禁、实验/形式化证明执行、Clean-Room 独立复现、零信任同行评审到跨轮假设树自动演进**的完整闭环。

Built for **full-spectrum Computer Science research** on Google Antigravity 2.0 native `/swarm`:
- **Three Adaptive Entry Points (三类自适应入口)**: Seamlessly handles **Entry A** (Paper Replication & Extension), **Entry B** (Open-Ended Direction / Narrowest Falsifiable Wedge under Budget), and **Entry C** (Explicit Hypothesis / Evidence-First Inversion).
- **13 + 1 Zero-Trust Role Architecture (14 角色科研编制与动态铸造)**: 1 Coordinator + 8 Core Research Workers (`res-*`) + 4 Framework Engineering Workers (`fw-*`) + **`role-foundry`** (`forge-agent-cli.mjs`) to dynamically mint sandboxed `ext-<slug>` specialists on demand.
- **Dual-Track Loop, Stage 2 Slot Queue & 100+ Round Causal Ledger (双轨制循环、算力槽位排队与百轮因果账本)**: Physically separates **Track 1** (`3-Strike` defect repair) from **Track 2** (AIDE/BFTS causal DAG in `.eureka-research-swarm/ledger.jsonl` with `--rationale`, data/feature selection provenance, round costs, Stage 2 `maxActiveSlots` / `SCHEDULE_STATUS: QUEUED` / `slot-release` heterogeneous CPU+GPU pipelining, and SHA-256 fingerprint caching).
- **8 Standalone Deliverables & Universal 3-Pillar Conclusions (8 类独立交付物与正/负结论三要素+五要素契约)**: Supports standalone delivery of Literature Surveys, Formal Proofs/Counterexamples, System Prototypes, User/Empirical Studies, Curated Datasets, Reproducible Experiment Packs, Independent Audit Reports, and Paper Drafts. Every conclusion states **(1) Evidence, (2) Applicable Conditions, and (3) Open Questions**, with bidirectional anti-self-review kernel locks (`work/reviews/**`, `work/repro-reports/**`, `raw/**`).
- **Multi-Swarm Coexistence Safe (~1ms Fast-Path)**: Zero role-name collisions with `gstack-swarm` (`res-*` / `fw-*` / `ext-*` roster), `< 1 KB` domain-scoped `rules/AGENTS.md`, and `eureka-research-swarm-*` prefixed MCP servers.

---

## 2. Full-Spectrum CS Coverage / 计算机科学六大子领域支持

Eureka 在 [`cs-domain-playbooks.md`](./plugin/skills/eureka-research-swarm/references/cs-domain-playbooks.md) 中内置六大方向的黄金证据标准、公平对照规范与反作弊红线：

| CS Domain / 子领域 | Typical Deliverables / 典型交付 | Gold-Standard Evidence & Anti-Cheating Gates / 核心验证与防翻车红线 |
| :--- | :--- | :--- |
| **1. Theory & Algorithms**<br>理论与算法 (`theory-algo`) | 形式化定理证明、渐近上下界、近似比/竞争比推导、最小构造性反例 | Lean 4 / Coq 编译器核验（**零 `sorry` / `admit` / 未声明 `axiom`**）、Z3/SAT 小规模穷举反例检验、$n=0,1$/空图等退化边界必测 |
| **2. Systems & Networking**<br>系统与网络 (`systems-net`) | OS/分布式协议原型、存储/数据库引擎、调度器与吞吐/尾延迟评测 | Release 编译对齐、**预热期与稳态期物理分离**、汇报 `p50/p95/p99/p99.9` 尾延迟、真实 Trace（YCSB/TPC）与故障注入；严禁单机回环伪造广域网 RTT |
| **3. SE & Programming Languages**<br>软件工程与 PL (`se-pl`) | 静态/动态分析器、编译器优化 Pass、自动程序修复、Fuzzing、MSR | Defects4J / SWE-bench 实测、Alive2 / 差分测试语义等价校验、**严格锁死 Commit 时间戳防穿越泄漏**、严禁删断言过拟合测试集 |
| **4. AI & Machine Learning**<br>人工智能与机器学习 (`ai-ml`) | 新架构/训推算法、智能体评测、缩放定律、正交消融与失效边界报告 | **算力预算对齐调平的公平 Baseline**、多随机种子 `Mean ± Std` / 置信区间、零容忍测试集污染与单种子挑优（Cherry-picking） |
| **5. Security & Privacy**<br>安全与隐私 (`sec-privacy`) | 形式化威胁模型、隔离沙箱漏洞 PoC、攻防稳健性曲线、差分隐私核算 | 显式定义 Threat Model 与 TCB、**PoC 强制锁死本地断网容器/授权靶场**、经受自适应攻击者（Adaptive Attacker）检验、精确核算 $(\varepsilon,\delta)$ |
| **6. HCI & Empirical CS**<br>人机交互与实证 (`hci-empirical`) | 交互原型、开发者行为实证、定性编码本、多变量统计检验报告 | 预注册 RQ、汇报效应量（Cohen's $d$ / Cliff's $\delta$）+ BH/Bonferroni 多重校正、编码一致性 $\kappa/\alpha$；**严禁将 LLM 角色扮演伪装成真实人类受试者数据** |

---

## 3. The `13 + 1` Role System & Team Presets / 14 角色体系与弹性编制

### 3.1 Built-in Roles & Dynamic Role Foundry (`role-foundry`)

| Group / 组别 | Roster Name | Skill Folder (`plugin/skills/`) | Exclusive Write Sandbox (`allow`) | Stop Contract Prefix |
| :--- | :--- | :--- | :--- | :--- |
| **Orchestrator** | `coordinator` | `eureka-research-swarm` | Control plane (`plan.json`, `.eureka-research-swarm/**`) | Native `[done]` |
| **Research Core** | `res-lead` | `eureka-research-swarm-lead` | `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **Research Core** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**` | `LIT_STATUS:` |
| **Research Core** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` | `METHOD_STATUS:` |
| **Research Core** | `res-specialist` (`-1..k`) | `eureka-research-swarm-specialist` | `work/experiments/**` (`raw/` append-only!) | `EXPERIMENT_STATUS:` |
| **Research Core** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**`, `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **Zero-Trust Audit** | `res-reviewer` | `eureka-research-swarm-reviewer` | **Kernel-locked to `work/reviews/**` ONLY** | `VERDICT:` |
| **Evolution & Quota** | `res-evolver` | `eureka-research-swarm-evolver` | `work/plan/evolution/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **Evolution & Quota** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget/cache.json` | `SCHEDULE_STATUS:` |
| **Framework Group** | `fw-architect` | `eureka-research-swarm-arch` | `work/plan/framework/**`, `work/framework/interfaces/**` | `ARCH_STATUS:` |
| **Framework Group** | `fw-developer` (`-1..k`) | `eureka-research-swarm-dev` | `work/framework/modules/**` (`workspace: "share"` ready) | `DEV_STATUS:` |
| **Framework Group** | `fw-integrator` | `eureka-research-swarm-integrator` | `work/framework/**` | `INTEGRATION_STATUS:` |
| **Clean-Room Repro** | `fw-reproducer` | `eureka-research-swarm-reproducer` | **Kernel-locked to `work/repro-reports/**` ONLY** | `REPRO_VERDICT:` |
| **Meta Foundry (#14)** | `role-foundry` -> `ext-*` | `eureka-research-swarm-foundry` | `.eureka-research-swarm/custom-skills/**`, `ownership.json` | `FOUNDRY_STATUS:` -> `EXT_DELIVERABLE_STATUS:` |

- **Dynamic Role Minting (`role-foundry`)**: When a project demands long-tail capabilities (e.g., `ext-lean-prover`, `ext-figure-stylist`, `ext-fuzz-driver`, `ext-irb-scrubber`), `@role-foundry` runs `forge-agent-cli.mjs` to enforce a **Reuse-Before-Forge Gate**, validate collision-free `ext-<slug>` naming and prefixed MCPs, generate a crisp 60–90 line `SKILL.md`, atomically wire `.eureka-research-swarm/ownership.json` (`work/extensions/ext-<slug>/**`), and force handoff through `@res-reviewer`.
- **Adaptive Presets (`Lite` / `Standard` / `Full`)**:
  - **`Lite` (3 Workers)**: `res-lead` (consolidates literature + methodology) + `res-specialist` (execution + synthesis) + independent `res-reviewer` — ideal for fast single-paper audits, lemma checks, or micro-surveys.
  - **`Standard` (6–8 Workers)**: Full `res-*` scientific team for multi-round hypothesis exploration and ablations.
  - **`Full` (10–14+ Workers)**: `res-*` + `fw-*` framework builders + Clean-Room `fw-reproducer` + on-demand `role-foundry`.
  - *Hard Invariant*: `@res-reviewer` and `@fw-reproducer` are **never** consolidated with any authoring or execution role.

---

## 4. Dual-Track Scientific Loop / 双轨制跨轮迭代与预算容错

```text
Entry A / B / C ──► [Baseline Lock & Smoke-Test Gate] ──► [@res-specialist / @ext-* (raw/ immutable)]
                                                                        │
                                                    [@fw-reproducer + @res-reviewer Zero-Trust Audit]
                                                                        │
               ┌────────────────────────────────────────────────────────┴───────────────────────────────────────────────────┐
               ▼                                                                                                            ▼
  [Track 1: Same-Round Defect Repair]                                                                   [Track 2: Cross-Round Scientific Evolution]
  VERDICT: REVISE (impl bug / missing control / overclaim)                                              VERDICT: PASS (valid positive / negative / counterexample)
  -> Route back to author (<= 3-Strike cap;                                                             -> Seal raw/ & append node to .eureka-research-swarm/ledger.jsonl
     if unresolved on Strike 3 -> @coordinator [escalate])                                              -> @res-evolver (KEEP / MODIFY / BRANCH / PRUNE / CONCLUDE)
                                                                                                        -> @res-scheduler (SHA-256 Cache Dedup + 80%/100% Budget Gate)
                                                                                                             ├─ Budget OK & Not Converged -> Auto-start Round R_{t+1}
                                                                                                             └─ Stopping Criterion Met    -> @res-synthesizer Final Delivery
```

---

## 5. Repository Layout / 仓库结构

```text
antigravity-eureka-research-swarm/
├── package.json                                      # v1.0.0, Node >= 20.0.0, zero external dependencies
├── ARCHITECTURE.md                                   # 4-layer architecture, hard invariants & CLI specs
├── README.md                                         # Bilingual user & developer documentation
├── install.ps1 / install.sh / uninstall.ps1 / .sh    # Global or workspace-scoped (-Workspace) installer
├── docs/specs/                                       # Wave 1 OSS synthesis, PRD, and Architecture specs
├── examples/
│   └── swarm-ownership.example.json                  # Zero-collision ownership matrix (res-*, fw-*, ext-*)
├── plugin/                                           # Antigravity 2.0 Plugin payload (eureka-research-swarm)
│   ├── plugin.json                                   # Official manifest (v1.0.0 + 3 suggestedPrompts)
│   ├── hooks.json                                    # Scoped PreToolUse write guard + Multi-Turn Stop Gate
│   ├── mcp_config.example.json                       # 10 prefixed CS MCP servers (arxiv, lean-lsp, smt, etc.)
│   ├── assets/logo.svg                               # Plugin icon
│   ├── rules/AGENTS.md                               # < 1 KB coexistence-safe CS domain routing rule
│   ├── hooks/
│   │   ├── lib-swarm-scope.mjs                       # ~1ms scope check, kernel invariants & raw/ immutability
│   │   ├── pre-tool-write.mjs                        # PreToolUse write_file / edit_file enforcement
│   │   ├── stop-gate.mjs                             # 13 roles + legacy aliases + dynamic ext-* Stop contracts
│   │   ├── swarm-lock-cli.mjs                        # Session-scoped directory freeze CLI
│   │   ├── forge-agent-cli.mjs                       # Role-Foundry CLI (reuse check, atomic minting & validation)
│   │   └── research-ledger-cli.mjs                   # Budget, Smoke-Test gate, AIDE ledger & SHA-256 cache CLI
│   └── skills/
│       ├── eureka-research-swarm/                    # Coordinator orchestrator SKILL.md + 4 reference guides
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

*(Optional MCP Setup / 可选学术与形式化验证 MCP 挂载)*：将 [`plugin/mcp_config.example.json`](./plugin/mcp_config.example.json) 中所需的服务（如 `eureka-research-swarm-arxiv`、`semantic-scholar`、`lean-lsp`、`smt-solver`）复制到已安装目录的 `mcp_config.json` 即可开箱调用；未配置外部 MCP 时各角色会自动启用优雅降级方案。

### 6.2 Launch Prompts in Google Antigravity 2.0 / 启动命令示例

**起点 A — 论文独立复核与边界延伸（Paper Replication & Boundary Probing）**：
```text
/swarm 启动 eureka-research-swarm（起点 A 论文复核与延伸）：针对论文 / 仓库【填入 arXiv ID 或本地路径】，拆解其核心声称与隐含假设，先用最小冒烟实验检验复现性，再探测其失效边界并输出独立复核报告。
```

**起点 B — 给定算力预算的开放方向探索（Budget-Bounded Open Exploration）**：
```text
/swarm 启动 eureka-research-swarm（起点 B 方向探索，上限 4 轮）：围绕【分布式锁无等待队列尾延迟优化 / 静态分析误报消减】自动收敛最小可证伪切入点，对齐公平基线开展多轮消融演进。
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
| [antigravity-eureka-research-swarm](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm) | Autonomous Full-Spectrum Computer Science Research (`v1.0.0`) |
| [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm) | Paper Writing, Peer-Review Simulation & Rebuttal Revision |
| [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm) | Scientific System Overview & Paper Figure Generation |
| [antigravity-lumiere-film-swarm](https://github.com/cxbrucewayen/antigravity-lumiere-film-swarm) | Full-Pipeline AI Microfilm Studio |
| [antigravity-viral-media-swarm](https://github.com/cxbrucewayen/antigravity-viral-media-swarm) | Data-Driven Social Media Operations & Viral Growth |

## License

Released under the [MIT License](./LICENSE).
