# Eureka Research Swarm (`antigravity-eureka-research-swarm` v1.4.0)

> **Eureka Research · 面向计算机科学全领域的开题把关、活路线自省与多分支演化全自动零信任科研 `/swarm` 军团**  
> *Epistemology-Guided, Objective Self-Reflective, Multi-Branch Evolutionary Zero-Trust CS Research Team on Google Antigravity 2.0*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v1.4.0-2563EB.svg)](./plugin/plugin.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)
[![Chassis](https://img.shields.io/badge/Chassis-antigravity--swarm--template-0F766E.svg)](https://github.com/cxbrucewayen/antigravity-swarm-template)

---

## 1. Overview / 项目定位与 `v1.4.0` 核心架构升级

**Eureka Research Swarm (`eureka-research-swarm`)** 是基于 **Google Antigravity 2.0 原生 `/swarm`** 构建的全自动计算机科学（CS）科研多智能体插件（零外部 npm 运行时依赖，跨平台支持 Windows / Linux / macOS）。

在坚守 `13+1` 精干角色编制、四象限物理隔离与零膨胀目录的前提下，**`v1.4.0`** 构建了**「出发不跑偏、跑起来不死板、主控不盲从、盘面零垃圾」**的完整顶尖科研团队闭环：

1. **Phase 0 Kickoff Gate & Living-Hypothesis Anti-Lock-in（默认开题调研确认门 + 活路线防计划绑架）**：
   - **轻骑兵先摸底（不动重算力）**：默认启用 `--require-kickoff`，由 `@res-librarian` + `@res-lead` + `@res-methodologist` 先查近两年顶会论文与官方开源 SOTA 并头脑风暴候选课题，生成一页清爽大白话的 **`work/PORTFOLIO.md`（《开题调研与 Swarm 作战简报》，`<=80` 行）** 供用户检阅把关；确认前内核硬锁重算力分配与代码/实验写入（`KICKOFF_APPROVAL_REQUIRED`），确认后 `kickoff approve` 一键进入全自动模式（支持 `--auto-approve-kickoff` 一句话免确认直跑）；
   - **活路线防绑架原则**：开题简报显式立规**“只锁大目标与裁判指标，绝不锁死具体方法”**（`livingHypothesisOnly: true, tacticsLocked: false`），后续一律以实测数据为准，随时推翻纸面旧猜想。
2. **Evidence-Backed Whistleblowing × Coordinator 4-Question Self-Reflection（一线凭实证吹哨 × 主控独立四问自省裁判）**：
   - **一线独立思考（`evolution challenge`）**：`@res-specialist`、`@fw-integrator`、`@res-evolver`、`@res-reviewer` 绝不机械硬凑 10 轮！一旦实测发现病根错位（`BOTTLENECK_MISMATCH`）、天花板锁死（`CEILING_LOCKED`）、评测漏洞（`EVAL_FLAW`）或意外新机会（`SERENDIPITY`），在排查低级代码/超参错误（`--sanity-checked true`）后附真实磁盘证据即可吹哨上报；
   - **主控独立四问自省（`evolution audit-challenge` —— 绝不“子 Agent 说什么就是什么”！）**：
     1. **第 1 问（审报忧，防偷懒甩锅）**：核查是否代码写错/漏归一化/单次极端超参，实现粗糙立即判 `REJECT_SLOPPY_TRY` 当场打回重测；
     2. **第 2 问（审报喜，防虚报涨分）**：严查算力/参数量对称性与 `E1` 增强最近基线配方对齐及 `E3` 最差切片，未经 `@res-reviewer` 核实绝不盲信（失衡涨分硬拒加冕返 `UNFAIR_GAIN_REJECTED`）；
     3. **第 3 问（审自己，定期客观自省）**：拒绝沉没成本挤 `+0.05%` 牙膏堆复杂度；若全部假设均被干净实验证伪，实事求是交付「负结果/反例边界报告」，绝不挑软柿子基线粉饰讨好；
     4. **第 4 问（分级实事求是裁决）**：`APPROVE_TACTICAL_PIVOT`（内部果断战术改道不扰民）｜ `EARLY_STOP_SWITCH_TOPIC`（凭独立 `@res-reviewer` 报告 `--reviewer-ref` 实锤死路，调 `conclude-topic --early-reason VERIFIED_DEAD_END` 未满 10 轮提前止损切 `T2`）｜ `ESCALATE_STRATEGIC_REFRAME`（开题大前提/数据集硬伤则带实证请用户重拍板）。
3. **Built-in `research-design` Brain & Adaptive `k=auto(1..3)` Multi-Branch Evolution（内置科研大脑 + 多分支互补演化与历史复盘）**：
   - 内置 `L1~L4` 四层创新切口、`Q2` 去关键输入捷径探针、`E1` 增强基线、`M6/A3` 数据旁损对照与 16 张全 CS 顶会案例短卡；按显卡空闲自适应定额 `k=auto(1..3)`（`MULTI_GPU_SHARDED` 多卡齐跑），写代码前仅 `1` 次集中去重互鉴，`R04+` 调用 `memory replay` 按改法大类复盘真实投入产出比。
4. **Strict Clean-Room Pruning & Focused `paper-kit/` Deliverables（轮末净室双清 + 聚焦纯干货论文素材包）**：
   - 每轮封板前自动执行 `prune-round`：**当场物理删净淘汰分支目录 `methods/rXX/b*/` 并清空 `experiments/<T>/rXX/artifacts/**` 全部模型权重与大结果文件**，只留轻量胜出源码与几 KB 纯文本记录；结题经 `@fw-reproducer` 无预存权重盲跑核验后，交付自包含 `code/`、双格式 `results/`（含按需断线演化图）、砍掉空泛 `Introduction / Related Work` 仅写 **方法描述 + 实验与三要素结论** 的 `method_and_experiments_draft.md` 及 `MANIFEST.md + refs.bib`。

---

## 2. Full-Spectrum CS Coverage / 计算机科学六大子领域与五类贡献支持

| CS Domain / 子领域 | 主贡献适配 (`--contribution-type`) | Gold-Standard Evidence, Epistemic Probes & Anti-Cheating Gates |
| :--- | :---: | :--- |
| **1. Theory & Algorithms** (`theory-algo`) | `theory` / `learning-method` | 连通骨架切分、Lean 4 / Coq 零 `sorry`/`admit`、Z3/SAT 极值反例、`R3/T2` 区分证明松弛与真信息下界（`#case-09`，免凑网络消融） |
| **2. Systems & Networking** (`systems-net`) | `systems` | `1:10` 缓存工作集比缩尺、`latency-bench` 低噪退避、预热与稳态剥离、`M5/E2/E3` 吞吐—`P99` 拐点与负载偏斜排名反转（`#case-12, #case-14`） |
| **3. SE & Programming Languages** (`se-pl`) | `systems` / `benchmark` / `data` | Exact+MinHash 去重与修复前 Commit 锁、**原测试通过 + Alive2/差分语义等价双层核验**防删代码过拟合补丁（`#case-10, #case-15`） |
| **4. AI & Machine Learning** (`ai-ml`) | `learning-method` / `data` | `DATA_PROFILE.md` + `base_pipeline` 10ms 金丝雀 + `Q2` 去输入探针、`E1` 增强基线、`M6/A3` 随机等量对照与稀有子群旁损（`#case-07, #case-13`） |
| **5. Security & Privacy** (`sec-privacy`) | `systems` / `learning-method` | 形式化 Threat Model 与 TCB、**PoC 锁死本地断网容器**、`Q2/A1` 知晓防御的白盒自适应攻击（如 BPDA+EOT）戳穿梯度掩码（`#case-16`） |
| **6. HCI & Empirical CS** (`hci-empirical`) | `benchmark` / `data` | 秒答过滤与确定性 PII 脱敏、无真人审批路由 MSR 或标注 `Synthetic Heuristic`（禁 LLM 冒充真人）、`Q1/T1` 行动单元条件化与效应量 |

---

## 3. End-to-End 4-Phase Workflow & Clean Workspace / 全景四阶段运行流与极简项目目录

```mermaid
flowchart LR
    P0["Phase 0 轻骑兵开题把关<br/>查论文+开源SOTA -> 头脑风暴<br/>PORTFOLIO.md (<=80行) 默认停等确认"] --> P1
    P1["Phase 1 底座与裁判锁死 (R0)<br/>kickoff approve 解锁 -> 洗脏数据<br/>Q2探针 + 15m开源SOTA -> 锁死n_test"] --> P2
    P2["Phase 2 活路线演化与四问自省<br/>k=auto(1..3)并行 + 实证吹哨/四问裁决<br/>轮末删淘汰分支与权重, 支持死路早停"] --> P3
    P3["Phase 3 盲测复现与干货交付<br/>@fw-reproducer 无权重从零复跑<br/>打包 paper-kit/ 四大件 + 终局清扫"]
```

```text
<workspace>/
├── .eureka-research-swarm/                     # [象限 1：AI 后台隐身控制与记忆区 —— 纯轻量 JSON/MD 文本]
│   ├── project.json / ownership.json / resource-state.json / budget.json / ledger.jsonl / cache-index.json
│   └── memory/topics/<T>/
│       ├── baselines.json & blackboard.json    # R0 开源 SOTA 锁死分数 + 当前冠军/互补池(<=6)/活路线改道与早停授权状态
│       ├── challenges.jsonl                    # 一线实证吹哨 (CH-001..) 与主控独立四问核查 (audit-challenge) 客观台账
│       ├── rounds.jsonl & candidates.jsonl     # 全部历史分支（含已删淘汰分支）的完整想法、算子、得分与淘汰原因文本记录
│       ├── donors/<donorId>/                   # 互补备选好点子的 <=256KB 纯代码文本备份（零二进制权重）
│       └── experience-board.md & events.jsonl  # 单写者核验公共经验面板 + BigInt 精确成本流水（供 memory replay 调用）
└── work/                                       # [象限 2~4：人类可见科研工作区 —— 0 新增杂乱目录、零大体积残留文件！]
    ├── PORTFOLIO.md                            # [人读 <=80行] Phase 0《开题调研与 Swarm 作战简报》（含活路线声明）及全局总览
    ├── data/ & literature/ & framework/ & baselines/         # R0 锁死后只读（含 DATA_PROFILE.md 与 Q2 去捷径探针）
    ├── plan/                                                 # 5 张后台思考卡片宿主（problem-sheet / method-protocol / claim-matrix / evolution/）
    ├── topics/<T>/
    │   ├── TOPIC.md & rounds/round-01..10.md                 # [人读 <=100 行] 清爽大白话总览与单轮多分支对比微表
    │   └── methods/r01..r10/{manifest.json, plugin.*, ...}   # [干净封存] 仅平铺保留本轮胜出轻量源码；淘汰分支夹 b*/ 已物理删净！
    ├── experiments/<T>/r01..r10/raw/{metrics,branches-summary}.json # [纯文本] 仅留几 KB 指标与分支摘要；artifacts/** 大文件跑完即清空！
    ├── reviews/ & repro-reports/ & extensions/               # 双向零信任硬隔离审查（含早停实锤背书）与从零盲测复现区
    └── deliverables/paper-kit/                               # [结题四大件] code/ + results/(含全血缘表与按需演化图) + 两章初稿 + MANIFEST/refs.bib
```

---

## 4. The `13 + 1` Role System / 14 角色体系与门禁速查

| Group | Roster Name | Skill Folder (`plugin/skills/`) | Exclusive Write Sandbox (`allow`) | Stop Contract |
| :--- | :--- | :--- | :--- | :--- |
| **Orchestrator** | `coordinator` | `eureka-research-swarm` | Control plane (`plan.json`, `.eureka-research-swarm/**`) | Native `[done]` |
| **Research Core** | `res-lead` | `eureka-research-swarm-lead` | `PORTFOLIO.md`, `topics/*/TOPIC.md`, `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **Research Core** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**` (`eval-conventions`, `open-sota-catalog`, `novelty-<T>`, `refs.bib`) | `LIT_STATUS:` |
| **Research Core** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` (`method-protocol.md`, `evolution/rXX-matrix.json`) | `METHOD_STATUS:` |
| **Research Core** | `res-specialist` (`-1..k`) | `eureka-research-swarm-specialist` | `topics/*/{methods,rounds}/**`, `work/{experiments,data,framework,baselines}/**` | `EXPERIMENT_STATUS:` |
| **Paper-Kit Synth** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**` (`paper-kit/`), `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **Zero-Trust Audit** | `res-reviewer` | `eureka-research-swarm-reviewer` | **Kernel-locked to `work/reviews/**` ONLY** | `VERDICT:` |
| **Dual-Pool Evolver** | `res-evolver` | `eureka-research-swarm-evolver` | `PORTFOLIO.md`, `topics/*/{TOPIC.md,rounds/**}`, `plan/evolution/**`, `memory/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **Resource Steward** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget.json`, `cache-index.json`, `resource-state.json` | `SCHEDULE_STATUS:` |
| **Framework Group** | `fw-{architect,developer,integrator}` | `eureka-research-swarm-{arch,dev,integrator}` | `work/plan/framework/**`, `work/{framework,baselines,data}/**` | `ARCH/DEV/INTEGRATION_STATUS:` |
| **Clean-Room Repro** | `fw-reproducer` | `eureka-research-swarm-reproducer` | **Kernel-locked to `work/repro-reports/**` ONLY** | `REPRO_VERDICT:` |
| **Meta Foundry** | `role-foundry` -> `ext-*` | `eureka-research-swarm-foundry` | `custom-skills/**`, `ownership.json`, `plan/foundry/**` (`work/extensions/ext-<slug>/**`) | `FOUNDRY_STATUS:` |

---

## 5. Repository Layout & Quick Start / 仓库结构与快速上手

```text
antigravity-eureka-research-swarm/
├── package.json / ARCHITECTURE.md / README.md / install.{ps1,sh} / uninstall.{ps1,sh}
├── examples/swarm-ownership.example.json             # 4-quadrant zero-collision ownership matrix
├── plugin/                                           # Antigravity 2.0 Plugin payload (eureka-research-swarm v1.4.0)
│   ├── plugin.json / hooks.json / mcp_config.example.json / assets/logo.svg / rules/AGENTS.md
│   ├── hooks/                                        # lib-swarm-scope, pre-tool-write, stop-gate, lib-evolution-core,
│   │                                                 # research-ledger-cli, resource-steward-cli, forge-agent-cli, swarm-lock-cli
│   └── skills/
│       ├── eureka-research-swarm/                    # Orchestrator SKILL.md (92~112L) + 7 core refs + research-design/ (8 files)
│       │                                             # + scripts/plot_evolution.py (on-demand SVG/PDF/PNG chart generator)
│       └── eureka-research-swarm-{lead..foundry}/    # 13 crisp role skills (64~84 lines each)
└── scripts/{validate-plugin,scaffold}.mjs & tests/   # Spec validator, domain scaffolder & automated test suites
```

```powershell
# 1. Validate official Antigravity plugin spec & run full automated test suite
npm run validate
npm test

# 2. Install globally (~/.gemini/config/plugins/eureka-research-swarm) or into a workspace (-Workspace <dir>)
pwsh -ExecutionPolicy Bypass -File .\install.ps1          # macOS / Linux: bash ./install.sh
```

**启动示例（Google Antigravity 2.0 `/swarm`）**：
```text
/swarm 启动 eureka-research-swarm：围绕【高偏斜负载缓存尾延迟优化 / 多模态鲁棒推理（或当前目录下的 data/ 与 src/）】先完成 Phase 0 论文与开源 SOTA 摸底产出 <=80 行开题简报供我确认，确认后锁死 R0 裁判并开展活路线多分支互补演化（每轮净室清理淘汰分支与大文件，支持实证吹哨与独立四问纠偏），交付 work/deliverables/paper-kit/ 论文素材包。
```

## 6. Antigravity Swarm Ecosystem & License

Part of the Antigravity Swarm ecosystem ([antigravity-swarm-template](https://github.com/cxbrucewayen/antigravity-swarm-template), [antigravity-gstack-swarm](https://github.com/cxbrucewayen/antigravity-gstack-swarm), **antigravity-eureka-research-swarm** `v1.4.0`, [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm), [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm)). Released under the [MIT License](./LICENSE).
