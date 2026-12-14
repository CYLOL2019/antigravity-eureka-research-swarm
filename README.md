# Eureka Research Swarm (`antigravity-eureka-research-swarm` v2.1.0)

> **Eureka Research · 通吃 9 大 CLI 与 AI 编辑器的双模共创决策门、开题把关、跨家混编、活路线自省与多分支演化零信任科研军团**  
> *Universal Cross-CLI & Cross-IDE Autonomous Zero-Trust Computer Science Research Swarm with Dual-Mode Unplanned-Change Hardware Decision Gates (v2.1.0)*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v2.1.0-2563EB.svg)](./plugin/plugin.json)
[![Hosts](https://img.shields.io/badge/Hosts-Antigravity%20%7C%20Claude%20%7C%20Codex%20%7C%20Gemini%20%7C%20Cursor%20%7C%20VSCode%20%7C%20Windsurf%20%7C%20OpenCode%20%7C%20Roo-7C3AED.svg)](#2-quick-start--九大平台一键安装双模切换与原生交互)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)

---

## 1. Overview / 项目定位与 `v2.1.0` 全平台进化亮点

**Eureka Research Swarm (`eureka-research-swarm` v2.1.0)** 是面向计算机科学（CS）全领域的全自动零信任科研多智能体系统。仓库仅维护**唯一一套 `13+1` 角色技能与纯 Node.js（`>=20`）零外部依赖内核（零复制文件膨胀）**，一次性打通主流终端 CLI 与主流 AI 编辑器：

1. **`v2.1.0` 重磅升级 —— 双模交互档位（`interactive` / `autonomous`）+ 全平台计划外变更硬件决策门**：
   - **高交互共创档（`interactive`，全平台默认开启）**：彻底终结“AI 埋头跑完却偏离用户意图”！凡遇 **7 类计划外偏离**（① 技术路线改道 `TACTICAL_PIVOT`、② 提前止损或满轮切备选题 `TOPIC_SWITCH`、③ 开题大前提/数据集硬伤 `STRATEGIC_REFRAME`、④ 查重撞车或高重叠增补基线 `NOVELTY_COLLISION`、⑤ 修改裁判协议或换替补开源基线 `PROTOCOL_CHANGE` / `BASELINE_SUBSTITUTION`、⑥ 计划外铸造新角色 `UNPLANNED_ROLE_FORGE`、⑦ 预算超 `80%` 或 `3-Strike` 调试熔断 `BUDGET_ESCALATION` / `STRIKE_ESCALATION`），底层立即挂上 `pendingUserDecision` 硬件锁（`USER_DECISION_REQUIRED`）、**瞬间冻结后台 CLI 子进程（`0` 空转、`0` Token 空耗）**、`swarm_wait` **`0ms` 瞬时中断返回**，向终端/界面呈交 **`<=35` 行 4 段大白话 `work/plan/DECISION_BRIEF.md`（原定计划 / 实测发生了什么 / 方案 A·B·C 利弊 / 请你拍板）** 等你拍板。
   - **低交互全自动档（`autonomous`，开局可选、中途可一句话实时互切）**：常规战术改道、实锤切题、查重与协议调整在通过独立四问核查后自动记入 `.eureka-research-swarm/memory/decisions.jsonl` 继续推进；**唯独开题大前提/数据集彻底崩塌（`STRATEGIC_REFRAME`）或缺外部私有凭据时依然强制挂锁停等用户**！
   - **针对 GPT（OpenAI Codex CLI）与 Claude Code CLI 的防自批硬件闸门**：后台 Worker 越权调审批直接硬拒（`FORBIDDEN_WORKER_GOVERNANCE_APPROVAL`）；主控在同一回合未停表把终端输入框交还用户前若企图自调 `decision approve`，直接硬拦（`SELF_APPROVAL_SAME_TURN_BLOCKED`），必须经 `Stop` 钩子认证交还话筒后，在下一回合凭用户真实回复解锁并自动通过 `codex exec resume` / `claude -p --resume` 无损续跑！
2. **9 大平台一步到位 + 一键自动扫描安装与无痕卸载（`install.mjs` & `uninstall.mjs`）**：
   - 原生深度适配 **Google Antigravity、Claude Code CLI、OpenAI Codex CLI、Google Gemini CLI、Cursor IDE**，并通过 `.agents/skills/` + 专属薄壳同步覆盖 **VS Code Copilot、Windsurf、OpenCode、Roo Code / Cline**；
   - `node install.mjs` 自动检测本机环境一键配齐，增量生成 `.eureka.bak` 与 `install-receipt.json`，`node uninstall.mjs` 精确无损剥离。
3. **智能双模并发 +「跨家 CLI 混编科研军团」+ 三环同源零信任防线**：
   - 支持单 CLI 独跑或同看板跨家混编（如 **Claude 当总控与审稿人 `@res-reviewer` + Codex 并行写实验代码 `@res-specialist-1..k` + Gemini 精读顶会 LaTeX 源码 `@res-librarian`**），无外部 CLI 时自动切编辑器内置 Subagent；
   - **八端钩子实时拦写（Ring 1）+ 域外 TCB 快照 `<10ms` 字节级回滚（Ring 2）+ 看板交接/合入验权（Ring 3）** 跨宿主 `100%` 硬隔离。
4. **完整硬核科研闭环（Phase 0 开题把关 × 实证吹哨 × 主控四问自省 × 轮末净室双清）**：
   - 默认先查近两年顶会论文与官方开源 SOTA 产出 `<=80` 行 `work/PORTFOLIO.md` 供确认；严审粗糙偷懒试错（`REJECT_SLOPPY_TRY`）与算力失衡假涨分（`UNFAIR_GAIN_REJECTED`）；每轮 `prune-round` 物理删净淘汰分支 `b*/` 与全部 `artifacts/**` 权重缓存，终局经 `@fw-reproducer` 无预存权重盲跑后交付 `work/deliverables/paper-kit/` 四大件。

---

## 2. Quick Start / 九大平台一键安装、双模切换与原生交互

### 2.1 一键安装、体检、双模实时切换与无痕卸载

```bash
# 1) 默认模式：自动扫描本机已装的 Antigravity / Claude / Codex / Gemini / Cursor 一键全配好
node install.mjs                            # Windows 也可跑 .\install.ps1，macOS/Linux 跑 ./install.sh

# 2) 按需为某个科研项目目录生成编辑器工作区配置 / 多端健康体检 / 无痕卸载
node install.mjs --workspace /path/to/research-project
node install.mjs --doctor
node uninstall.mjs                          # 卸载指定工作区：node uninstall.mjs --workspace /path/to/research-project

# 3) 运行中随时在高交互共创档 (interactive，默认) 与低交互挂机档 (autonomous) 之间一句话或一条命令互切
node ~/.eureka-research-swarm/runtime/hooks/research-ledger-cli.mjs decision policy --cwd /path/to/research-project --mode autonomous
```

### 2.2 九大平台启动、计划外变更原生交互与零信任防作弊一览表

| 你正在用的工具 | 一句话启动方式 | 计划外变更（`DECISION_BRIEF.md <=35L`）原生呈现体验 | 底层并发与三环防作弊机制 |
| :--- | :--- | :--- | :--- |
| **1. Google Antigravity** | `/swarm 启动 eureka-research-swarm：<课题>` | 展示 4 段摘要并弹出原生 `ask_question` 单选卡片（`A / B / C`），右侧 Swarm 面板同步状态 | 原生 `/swarm` + `share` 工作树 + `plugin/hooks.json` 写拦截与 `Stop` 门禁 |
| **2. Claude Code CLI** | `/eureka-research-swarm:swarm <课题>` | `swarm_wait` `0ms` 中断，调用原生方向键选择器 **`AskUserQuestion`** 停在 `>` 提示符等你拍板 | `claude -p --resume`（挂锁期 Reactor `0` 空耗冻结）+ `PreToolUse` / `Stop` 交接认证 |
| **3. OpenAI Codex CLI** | `$eureka-research-swarm <课题>`（或 `/skills`） | `0ms` 中断，调用 `request_user_input` 或打印对齐 `<=35` 行 `A / B / C` 决策卡并立即交还终端输入框 | `codex exec resume` + `.codex/hooks.json` 精准拦截 `apply_patch` + `Stop` 防自批锁 |
| **4. Google Gemini CLI** | `/eureka-research-swarm <课题>` | 输出 `<=35` 行 `A / B / C` 决策卡并结束回合等待用户输入 | 独立扩展包（零污染 `settings.json`）+ `BeforeTool` / `AfterAgent`（`15000ms`） |
| **5. Cursor IDE** | `/eureka-research-swarm <课题>` | 聊天面板输出 `<=35` 行 `A / B / C` 决策卡暂停等待回复 | 有 CLI 跑后台多进程，无 CLI 切并行 Subagents + `failClosed: true` / `readonly` |
| **6. VS Code Copilot** | `/eureka-research-swarm <课题>` | 输出 `<=35` 行 `A / B / C` 决策卡并交还输入框 | `.vscode/mcp.json`（`servers`）+ `.github/hooks/` + 交接快照回滚 |
| **7. Windsurf** | `/eureka-research-swarm <课题>` | 输出 `<=35` 行 `A / B / C` 决策卡等待拍板 | `.windsurf/hooks.json`（`pre_write_code` `exit 2`）+ 交接快照回滚 |
| **8. OpenCode** | 点名调用 `eureka-research-swarm` | 输出 `<=35` 行 `A / B / C` 决策卡等待拍板 | `opencode.json`（`mcp`）+ `.opencode/plugins/eureka-guard.js` + 快照回滚 |
| **9. Roo Code / Cline** | 点名调用 `eureka-research-swarm` | 输出 `<=35` 行 `A / B / C` 决策卡等待拍板 | `.roomodes` 角色路径正则写锁 + 看板交接合入快照回滚 |

- **开启跨家 CLI 混编 & 实时彩色直播看板**（挂锁暂停时自动高亮 `[PAUSED · DEC-xxx]` 横幅）：
  ```bash
  node ~/.eureka-research-swarm/runtime/hooks/swarm-mcp-server.mjs watch --cwd /path/to/research-project
  ```

---

## 3. Full-Spectrum CS Coverage & 4-Phase Dual-Mode Workflow / 六大方向与四阶段科研流

| CS Domain / 子领域 | 主贡献适配 (`--contribution-type`) | Gold-Standard Evidence, Epistemic Probes & Anti-Cheating Gates |
| :--- | :---: | :--- |
| **1. Theory & Algorithms** (`theory-algo`) | `theory` / `learning-method` | 连通骨架切分、Lean 4 / Coq 零 `sorry`/`admit`、Z3/SAT 极值反例、`R3/T2` 区分证明松弛与真信息下界（`#case-09`，免凑网络消融） |
| **2. Systems & Networking** (`systems-net`) | `systems` | `1:10` 缓存工作集比缩尺、`latency-bench` 低噪退避、预热与稳态剥离、`M5/E2/E3` 吞吐—`P99` 拐点与负载偏斜排名反转（`#case-12, #case-14`） |
| **3. SE & Programming Languages** (`se-pl`) | `systems` / `benchmark` / `data` | Exact+MinHash 去重与修复前 Commit 锁、**原测试通过 + Alive2/差分语义等价双层核验**防删代码过拟合补丁（`#case-10, #case-15`） |
| **4. AI & Machine Learning** (`ai-ml`) | `learning-method` / `data` | `DATA_PROFILE.md` + `base_pipeline` 10ms 金丝雀 + `Q2` 去输入探针、`E1` 增强基线、`M6/A3` 随机等量对照与稀有子群旁损（`#case-07, #case-13`） |
| **5. Security & Privacy** (`sec-privacy`) | `systems` / `learning-method` | 形式化 Threat Model 与 TCB、**PoC 锁死本地断网容器**、`Q2/A1` 知晓防御的白盒自适应攻击（如 BPDA+EOT）戳穿梯度掩码（`#case-16`） |
| **6. HCI & Empirical CS** (`hci-empirical`) | `benchmark` / `data` | 秒答过滤与确定性 PII 脱敏、无真人审批路由 MSR 或标注 `Synthetic Heuristic`（禁 LLM 冒充真人）、`Q1/T1` 行动单元条件化与效应量 |

```mermaid
flowchart LR
    P0["Phase 0 轻骑兵开题把关<br/>查论文+开源SOTA -> 头脑风暴<br/>PORTFOLIO.md (<=80行) 默认停等确认"] --> P1
    P1["Phase 1 底座与裁判锁死 (R0)<br/>kickoff approve 解锁 -> 洗脏数据<br/>Q2探针 + 15m开源SOTA -> 锁死n_test"] --> P2
    P2["Phase 2 活路线演化 × 双模决策门<br/>interactive(默认): 7类计划外偏离挂硬锁<br/>展示 <=35行 A/B/C 决策卡等你拍板<br/>autonomous(按需): 四问核查后自动留痕推进"] --> P3
    P3["Phase 3 盲测复现与干货交付<br/>@fw-reproducer 无权重从零复跑<br/>打包 paper-kit/ 四大件 + 终局清扫"]
```

```text
<workspace>/
├── .eureka-research-swarm/                     # [象限 1：AI 后台隐身控制、便携看板与双池记忆区 —— 0 新增顶层目录]
│   ├── project.json / ownership.json / resource-state.json / budget.json / ledger.jsonl / cache-index.json
│   ├── board/ & worktrees/                     # 本地便携看板 (messages.jsonl / wakeup.seq) 与隔离 git worktree (worktree-link.json)
│   └── memory/{portfolio.json, decisions.jsonl, topics/<T>/{baselines,blackboard}.json, challenges.jsonl, rounds.jsonl, donors/}
└── work/                                       # [象限 2~4：人类可见科研工作区 —— 零大体积残留文件！]
    ├── PORTFOLIO.md                            # [人读 <=80行] Phase 0《开题调研与 Swarm 作战简报》（含活路线声明）
    ├── data/ & literature/ & framework/ & baselines/         # R0 锁死后只读（含 DATA_PROFILE.md 与 Q2 去捷径探针）
    ├── plan/                                                 # 认识论思考卡 + DECISION_BRIEF.md (<=35行 4段大白话计划外决策卡)
    ├── topics/<T>/{TOPIC.md, rounds/round-01..10.md, methods/r01..r10/} # 仅留胜出轻量源码，淘汰分支 b*/ 当轮删净！
    ├── experiments/<T>/r01..r10/raw/{metrics,branches-summary}.json     # 仅留几 KB 纯文本指标，artifacts/** 跑完即清空！
    ├── reviews/ & repro-reports/ & extensions/               # 双向零信任硬隔离审查与从零盲测复现区
    └── deliverables/paper-kit/                               # [结题四大件] code/ + results/ + 两章初稿 + MANIFEST/refs.bib
```

---

## 4. The `13 + 1` Role System & Repository Layout / 14 角色体系与仓库结构

| Group | Roster Name | Skill Folder (`plugin/skills/`) | Exclusive Write Sandbox (`allow`) | Stop Contract |
| :--- | :--- | :--- | :--- | :--- |
| **Orchestrator** | `coordinator` | `eureka-research-swarm` | Control plane (`plan.json`, `.eureka-research-swarm/**`) | Native `[done]` |
| **Research Core** | `res-lead` | `eureka-research-swarm-lead` | `PORTFOLIO.md`, `topics/*/TOPIC.md`, `work/plan/**` (`DECISION_BRIEF.md`), `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **Research Core** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**` (`eval-conventions`, `open-sota-catalog`, `novelty-<T>`, `refs.bib`) | `LIT_STATUS:` |
| **Research Core** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` (`method-protocol.md`, `evolution/rXX-matrix.json`) | `METHOD_STATUS:` |
| **Research Core** | `res-specialist` (`-1..k`) | `eureka-research-swarm-specialist` | `topics/*/{methods,rounds}/**`, `work/{experiments,data,framework,baselines}/**` | `EXPERIMENT_STATUS:` |
| **Paper-Kit Synth** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**` (`paper-kit/`), `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **Zero-Trust Audit** | `res-reviewer` | `eureka-research-swarm-reviewer` | **3-Ring locked to `work/reviews/**` ONLY** | `VERDICT:` |
| **Dual-Pool Evolver** | `res-evolver` | `eureka-research-swarm-evolver` | `PORTFOLIO.md`, `topics/*/{TOPIC.md,rounds/**}`, `plan/evolution/**`, `memory/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **Resource Steward** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget.json`, `cache-index.json`, `resource-state.json` | `SCHEDULE_STATUS:` |
| **Framework Group** | `fw-{architect,developer,integrator}` | `eureka-research-swarm-{arch,dev,integrator}` | `work/plan/framework/**`, `work/{framework,baselines,data}/**` | `ARCH/DEV/INTEGRATION_STATUS:` |
| **Clean-Room Repro** | `fw-reproducer` | `eureka-research-swarm-reproducer` | **3-Ring locked to `work/repro-reports/**` ONLY** | `REPRO_VERDICT:` |
| **Meta Foundry** | `role-foundry` -> `ext-*` | `eureka-research-swarm-foundry` | `custom-skills/**`, `ownership.json`, `plan/foundry/**` (`work/extensions/ext-<slug>/**`) | `FOUNDRY_STATUS:` |

```text
antigravity-eureka-research-swarm/                      # 单一事实源仓库（零重复 .claude/.codex/.cursor 技能膨胀！）
├── install.mjs & uninstall.mjs                         # 九大平台自动扫描安装器、--doctor 体检器与基于台账的无痕卸载器
├── install.{ps1,sh} & uninstall.{ps1,sh}               # 100% 向后兼容薄包装脚本
├── plugin/                                             # 唯一权威源（Antigravity 2.0 原生直装 + 其它宿主薄壳底座）
│   ├── plugin.json (v2.1.0) / hooks.json / rules/AGENTS.md / mcp_config.example.json
│   ├── hooks/                                          # swarm-mcp-server, lib-decision-gate, lib-hook-adapter,
│   │                                                   # lib-worktree-guard, lib-swarm-scope, pre-tool-write, stop-gate,
│   │                                                   # lib-evolution-core, research-ledger-cli, resource-steward-cli,
│   │                                                   # forge-agent-cli, swarm-lock-cli
│   └── skills/
│       ├── eureka-research-swarm/                      # 总控 SKILL.md (96~116L) + references/ + research-design/ + plot_evolution.py
│       └── eureka-research-swarm-{lead..foundry}/      # 13 份宿主中立岗位 SKILL.md (64~84L)
└── scripts/{host-adapters,validate-plugin,scaffold}.mjs & tests/
```

## 5. Ecosystem & License

Part of the Swarm ecosystem ([antigravity-swarm-template](https://github.com/cxbrucewayen/antigravity-swarm-template), [antigravity-gstack-swarm](https://github.com/cxbrucewayen/antigravity-gstack-swarm), **antigravity-eureka-research-swarm** `v2.1.0`, [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm), [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm)). Released under the [MIT License](./LICENSE).
