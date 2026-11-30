# Eureka Research Swarm (`antigravity-eureka-research-swarm` v1.3.0)

> **Eureka Research · 面向计算机科学全领域的认识论驱动与多分支演化全自动零信任科研 `/swarm` 军团**  
> *Epistemology-Guided, Multi-Branch Evolutionary Zero-Trust CS Research Team on Google Antigravity 2.0*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v1.3.0-2563EB.svg)](./plugin/plugin.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)
[![Chassis](https://img.shields.io/badge/Chassis-antigravity--swarm--template-0F766E.svg)](https://github.com/cxbrucewayen/antigravity-swarm-template)

---

## 1. Overview / 项目定位与 `v1.3.0` 核心架构升级

**Eureka Research Swarm (`eureka-research-swarm`)** 是基于 **Google Antigravity 2.0 原生 `/swarm`** 构建的全自动计算机科学（CS）科研多智能体插件（零外部 npm 运行时依赖，跨平台支持 Windows / Linux / macOS）。

在坚守 `13+1` 精干角色编制、四象限物理隔离与十重零信任防作弊内核的基础上，**`v1.3.0`** 原生融合 **`research-design`（认识论科研判断大脑）** 与 **自适应多分支互补演化引擎**，实现「会深想切口、多路真并行、复盘高性价比、盘面零垃圾」四大质变：

1. **Built-in `research-design` Epistemological Brain（内置科研大脑：`L1~L4` 创新切口 + 三大防坑体检 + 16 张全 CS 案例卡）**：
   - 在 `plugin/skills/eureka-research-swarm/references/research-design/` 内置 7 份渐进式决策指南（`Q1..T2` 共 23 条六元原子规则）与 **16 张 16 行规格顶会案例短卡**（覆盖全 CS 六大方向，仅作思维锚点严禁挪用数字）；
   - **告别只会微调超参/堆子模块**：从 `L1`（重定义条件目标/全周期成本）、`L2`（补信息/轻量接合接口）、`L3`（中间对象/失败执行重标/`M6` 数据四维拆解）、`L4`（重排计算依赖 `M5` / 闭环策略吸收 `M7`）正交择层；
   - **三大防坑与自适应验收**：`R0` 内置 `Q2` 去关键输入捷径探针；新配方必配 `E1` 增强最近开源基线对照；`data-pipeline` 必测同比例随机删改与 `A3` 稀有子群旁损；按 `theory | benchmark | data | systems | learning-method` 五类主贡献动态匹配验收标准（不逼理论或系统课题硬凑删网络模块消融）。5 张思考表格严格内嵌后台 `work/plan/**` 约束 AI，前台 `TOPIC.md` 与 `round-01..10.md` 死守 `<=100` 行零黑话大白话。
2. **Adaptive Multi-Branch Evolution & Dream-RSI Replay（自适应 `k=auto(1..3)` 多分支互补演化 + `R04+` 按改法大类复盘）**：
   - **硬件与负载自适应定额（`recommend-branches` / `allocate --shards auto`）**：空闲 GPU `>=3` 张或轻量 CPU 任务跑满 `k=3` 真并行（`MULTI_GPU_SHARDED` 跑 3 分支墙钟耗时 $\approx$ 跑 1 分支）；双卡跑 `k=2`；单 GPU 重型长训自动收为 `k=1` 绝不傻排队；
   - **写代码前仅 `1` 次集中去重互鉴**：`search` 轮各分支提交初稿（`predictedMetrics: null` 禁编造预测分）后，`@res-methodologist` 做 **1 波**去重与跨分支授粉即冻结 `rXX-matrix.json` 开跑（`evidence / correction` 轮 **0 波**直跑）；
   - **三态轮次节奏 + 双池记忆 + `memory replay`**：支持 `search`（探新）、`evidence`（补对照，不耗探索停滞耐心）与 `correction`（修评测递增 `protocolRevision` 自动断线）；维护 `champion` 与 `complementaryArchive <= 6`（严禁逐测试样本事后挑高分拼盘 `POST_HOC_ENVELOPE_FORBIDDEN`），由 `@res-evolver` 单写者发布 `experience-board.md`，并从 `R04` 起按改法大类特征桶 `(axis, operator, parentType, costTier)` 复盘真实投入产出比。
3. **Strict Round-End Clean-Room Pruning & On-Demand Plotting（淘汰分支与大结果文件每轮清零 + 按需演化图）**：
   - **零垃圾源码、零大体积残留文件**：每轮 `P3` 封板前自动执行 `prune-round`——将胜出分支平铺提拔至 `methods/rXX/`（互补备选仅在后台 `donors/` 备份 `<=256KB` 纯代码文本），**当场物理删除所有未胜出的淘汰分支目录 `methods/rXX/b*/`**，并**无条件清空 `experiments/<T>/rXX/artifacts/**` 下全部模型权重（`.pt/.safetensors/.ckpt/.bin`）与大型缓存**，只留几 KB 的纯文本指标与全血缘记录；
   - **平时不折腾画图**：仅在突破基线里程碑或结题组装 `paper-kit/` 时调用零依赖 `plot_evolution.py` 输出断线演化折线图。
4. **Focused `work/deliverables/paper-kit/` & Pure Open-Source SOTA（聚焦论文素材包 + 纯开源 SOTA 铁证）**：
   - `R0` 仅纳管带 `UPSTREAM_LOCK.json` 的官方开源 SOTA（15 分钟 `--smoke` 不通立斩顺延），锁死 `n_test === canonicalTestCount`；终局交付展平自包含 `code/`、双格式 `results/`（含 `all_candidates_lineage.{csv,md}`）、砍掉空泛 `Introduction / Related Work` 仅写 **Part 1 方法描述 + Part 2 实验与三要素结论** 的 `method_and_experiments_draft.md`、以及 `MANIFEST.md + refs.bib`。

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

## 3. Single-Round Loop & Clean Workspace / 单轮闭环与极简清爽项目目录

```mermaid
flowchart LR
    S0["第0步 态势与复盘<br/>@res-evolver 查经验面板 + (R04+) memory replay<br/>定 search/evidence/correction 与 k=auto(1..3)"] --> S1
    S1["第1步 提案与1次去重<br/>@res-specialist-1..k 交 proposal.json<br/>@res-methodologist 1波去重互鉴 + 查重 -> 冻结"] --> S2
    S2["第2步 多卡隔离实测<br/>@res-scheduler allocate --shards auto<br/>share 副本过金丝雀跑正式实验 (n_test 守恒)"] --> S3
    S3["第3步 审计与净室双清<br/>@res-reviewer 严审防作弊与因果桥 -> record-round<br/>删净淘汰分支与全部大结果文件, 留纯文本记录"]
```

```text
<workspace>/
├── .eureka-research-swarm/                     # [象限 1：AI 后台隐身记忆区 —— 纯轻量 JSON/MD 文本]
│   ├── project.json / ownership.json / resource-state.json / budget.json / ledger.jsonl / cache-index.json
│   └── memory/topics/<T>/
│       ├── baselines.json & blackboard.json    # R0 开源 SOTA 锁死分数 + 当前冠军/互补池(<=6)/轮次模式与认识论焦点
│       ├── rounds.jsonl & candidates.jsonl     # 全部历史分支（含已删淘汰分支）的完整想法、算子、得分与淘汰原因文本记录
│       ├── donors/<donorId>/                   # 互补备选好点子的 <=256KB 纯代码文本备份（零二进制权重）
│       └── experience-board.md & events.jsonl  # 单写者核验公共经验面板 + BigInt 精确成本流水（供 memory replay 调用）
└── work/                                       # [象限 2~4：人类可见科研工作区 —— 零垃圾代码、零大体积残留文件！]
    ├── data/ & literature/ & framework/ & baselines/         # R0 锁死后只读（含 DATA_PROFILE.md 与 Q2 去捷径探针）
    ├── plan/                                                 # 5 张后台思考卡片宿主（problem-sheet / method-protocol / claim-matrix / evolution/）
    ├── topics/<T>/
    │   ├── TOPIC.md & rounds/round-01..10.md                 # [人读 <=100 行] 清爽大白话总览与单轮多分支对比微表
    │   └── methods/r01..r10/{manifest.json, plugin.*, ...}   # [干净封存] 仅平铺保留本轮胜出轻量源码；淘汰分支夹 b*/ 已物理删净！
    ├── experiments/<T>/r01..r10/raw/{metrics,branches-summary}.json # [纯文本] 仅留几 KB 指标与分支摘要；artifacts/** 大文件跑完即清空！
    ├── reviews/ & repro-reports/ & extensions/               # 双向零信任硬隔离审查与从零盲测复现区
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
├── examples/swarm-ownership.example.json             # v1.3 4-quadrant zero-collision ownership matrix
├── plugin/                                           # Antigravity 2.0 Plugin payload (eureka-research-swarm v1.3.0)
│   ├── plugin.json / hooks.json / mcp_config.example.json / assets/logo.svg / rules/AGENTS.md
│   ├── hooks/                                        # lib-swarm-scope, pre-tool-write, stop-gate, lib-evolution-core,
│   │                                                 # research-ledger-cli, resource-steward-cli, forge-agent-cli, swarm-lock-cli
│   └── skills/
│       ├── eureka-research-swarm/                    # Orchestrator SKILL.md + 7 core refs + references/research-design/ (8 files)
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
/swarm 启动 eureka-research-swarm：围绕【高偏斜负载缓存尾延迟优化 / 多模态鲁棒推理（或当前目录下的 data/ 与 src/）】初始化四象限目录，完成 R0 脏数据与去捷径体检及开源 SOTA 锁分，开展 10 轮自适应多分支互补演化并每轮净室清理淘汰分支与大结果文件，交付 work/deliverables/paper-kit/ 论文素材包。
```

## 6. Antigravity Swarm Ecosystem & License

Part of the Antigravity Swarm ecosystem ([antigravity-swarm-template](https://github.com/cxbrucewayen/antigravity-swarm-template), [antigravity-gstack-swarm](https://github.com/cxbrucewayen/antigravity-gstack-swarm), **antigravity-eureka-research-swarm** `v1.3.0`, [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm), [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm)). Released under the [MIT License](./LICENSE).
