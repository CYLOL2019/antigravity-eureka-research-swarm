# Eureka Research Swarm (`antigravity-eureka-research-swarm` v2.0.0)

> **Eureka Research · 通吃 9 大 CLI 与 AI 编辑器的开题把关、跨家混编、活路线自省与多分支演化全自动零信任科研军团**  
> *Universal Cross-CLI & Cross-IDE Autonomous Zero-Trust Computer Science Research Swarm (v2.0.0)*

[![CI](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml/badge.svg)](https://github.com/cxbrucewayen/antigravity-eureka-research-swarm/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/Version-v2.0.0-2563EB.svg)](./plugin/plugin.json)
[![Hosts](https://img.shields.io/badge/Hosts-Antigravity%20%7C%20Claude%20%7C%20Codex%20%7C%20Gemini%20%7C%20Cursor%20%7C%20VSCode%20%7C%20Windsurf%20%7C%20OpenCode%20%7C%20Roo-7C3AED.svg)](#2-quick-start--九大平台一键安装混编与启动方式)
[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-339933.svg)](https://nodejs.org/)

---

## 1. Overview / 项目定位与 `v2.0.0` 全平台进化亮点

**Eureka Research Swarm (`eureka-research-swarm` v2.0.0)** 是面向计算机科学（CS）全领域的全自动零信任科研多智能体系统。仓库仅维护**唯一一套 `13+1` 角色技能与纯 Node.js（`>=20`）零外部依赖内核（零复制文件膨胀）**，一次性打通主流终端 CLI 与主流 AI 编辑器：

1. **9 大平台一步到位 + 一键自动扫描安装与无痕卸载（`install.mjs` & `uninstall.mjs`）**：
   - 原生深度适配 **Google Antigravity、Claude Code CLI、OpenAI Codex CLI、Google Gemini CLI、Cursor IDE**，并通过开放标准 `.agents/skills/` + 专属配置壳同步覆盖 **VS Code Copilot、Windsurf、OpenCode、Roo Code / Cline**；
   - 运行 `node install.mjs` 自动检测本机已装工具并一次性配齐，修改已有配置前自动生成 `.eureka.bak` 备份并将合并键位记入 `install-receipt.json`，运行 `node uninstall.mjs` 即可精确剥离自身配置、对用户原有设置秋毫无犯。
2. **智能双模并发 +「跨家 CLI 混编科研军团」**：
   - **默认同款开箱即用 + 可选跨家混编（Mode A）**：在任意 CLI 启动默认拉起同款 CLI 跑全部子角色（休眠期 `0MB` 内存，`--resume` 秒级唤醒 + `git worktree` 真隔离）；本机装有多款 CLI 时，可在同一本地看板上按强项混编（如 **Claude 当总控与严苛审稿人 `@res-reviewer` + Codex 并行写实验代码 `@res-specialist-1..k` + Gemini 精读顶会 LaTeX 源码 `@res-librarian`**）；
   - **纯编辑器零门槛兜底（Mode B）**：若电脑未安装任何外部 CLI，自动切换为编辑器内置子代理（Subagent）共享本地看板完成全套闭环。
3. **全平台「三环同源零信任防线」（离开原宿主权限依然 100% 硬隔离）**：
   - **第 1 环（八端钩子实时拦写）**：`lib-hook-adapter.mjs` 自动识别 Antigravity、Claude、Codex（含解析 `apply_patch` 多文件补丁）、Gemini CLI（毫秒超时纯 JSON）、Cursor、VS Code、Windsurf、OpenCode 的输入输出协议，写盘前 `0ms` 硬拒越界修改；
   - **第 2 环（工作区外部 TCB 快照秒级回滚）**：`lib-worktree-guard.mjs` 在工作区外受保护目录保存回合前快照——哪怕子 Agent 用 `bash / python -c` 绕过文件工具偷改 `work/reviews/`、`raw/` 指标或未确认的 `project.json`，回合结束 `10ms` 内自动字节级还原；
   - **第 3 环（看板交接与分支合入验权）**：无钩子纯 GUI 编辑器在 `post_message` 与 `worktree merge` 入口强制执行快照回滚与交付状态码核验。
4. **坚守完整硬核科研闭环（开题把关 × 实证吹哨 × 主控四问自省 × 轮末净室双清）**：
   - **Phase 0 轻骑兵开题门禁**：默认先查近两年顶会论文与官方开源 SOTA，产出 `<=80` 行大白话 `work/PORTFOLIO.md` 供用户确认后才解锁重算力（立规“只锁目标与裁判，具体方法随时按实测推翻”）；
   - **一线凭实证吹哨（`evolution challenge`）× 主控独立四问自省（`evolution audit-challenge`）**：严审粗糙偷懒试错（`REJECT_SLOPPY_TRY`）、严拦算力失衡假涨分（`UNFAIR_GAIN_REJECTED`）、拒绝沉没成本挤牙膏、支持凭 `@res-reviewer` 实锤死路未满 10 轮提前止损切 `T2`；
   - **每轮净室双清与聚焦干货交付**：每轮封板前 `prune-round` 当场物理删净淘汰分支目录 `b*/` 与全部 `artifacts/**` 模型权重/大缓存，结题经 `@fw-reproducer` 无预存权重盲跑后交付 `work/deliverables/paper-kit/` 四大件。

---

## 2. Quick Start / 九大平台一键安装、混编与启动方式

### 2.1 一键安装、体检与无痕卸载

```bash
# 1) 默认模式：自动扫描本机已装的 Antigravity / Claude / Codex / Gemini / Cursor 一键全配好
node install.mjs                            # Windows 也可跑 .\install.ps1，macOS/Linux 跑 ./install.sh

# 2) 按需为某个科研项目目录生成编辑器工作区配置（Cursor / VS Code / Windsurf / OpenCode / Roo / .agents）
node install.mjs --workspace /path/to/research-project

# 3) 按需只装指定平台 / 一键多端健康体检 / 一键无痕卸载（绝不残留污染个人配置）
node install.mjs --target claude,codex,gemini
node install.mjs --doctor
node uninstall.mjs                          # 卸载指定工作区：node uninstall.mjs --workspace /path/to/research-project
```

### 2.2 九大平台启动与安全防作弊一览表

| 你正在用的工具 | 一句话启动方式 | 底层如何并行跑 `13+1` 角色？ | 零信任防作弊如何生效？ |
| :--- | :--- | :--- | :--- |
| **1. Google Antigravity** | `/swarm 启动 eureka-research-swarm：<课题>` | `100%` 走原生内置 `/swarm` 与 `share` 工作树（不挂便携看板 MCP，零冲突） | 原生 `plugin/hooks.json` 写前拦截 + `Stop` 门禁 |
| **2. Claude Code CLI** | `/eureka-research-swarm:swarm <课题>` | 后台按需唤醒 `claude -p --resume` 短进程 + `git worktree` 真隔离（休眠 `0MB`） | `PreToolUse` 硬拒 + `Stop/SubagentStop` 门禁 + 外部快照回滚 |
| **3. OpenAI Codex CLI** | `$eureka-research-swarm <课题>`（或 `/skills`） | 后台并发跑 `codex exec` + `git worktree`（13 子角色带 `openai.yaml` 防误触） | `.codex/hooks.json` 解析拦截 `apply_patch` + 外部快照回滚 |
| **4. Google Gemini CLI** | `/eureka-research-swarm <课题>` | 独立扩展包（绝不碰共用 `settings.json`），后台并发 `gemini -p --resume` + `worktree` | 扩展 `BeforeTool` 硬拒 + `AfterAgent`（`15000ms`）+ 快照回滚 |
| **5. Cursor IDE** | `/eureka-research-swarm <课题>` | 本机有 CLI 跑后台多进程真并发；无 CLI 自动切内置并行 Subagents | `.cursor/hooks.json`（`failClosed: true`，审稿员 `readonly`）+ 快照验权 |
| **6. VS Code Copilot** | `/eureka-research-swarm <课题>` | 有 CLI 跑后台多进程；无 CLI 自动调内置 `runSubagent` 共享本地看板 | `.vscode/mcp.json`（`servers`）+ `.github/hooks/` + 交接快照回滚 |
| **7. Windsurf** | `/eureka-research-swarm <课题>` | 有 CLI 跑后台多进程；无 CLI 共享本地看板协同 | `.windsurf/hooks.json`（`pre_write_code` `exit 2`）+ 交接快照回滚 |
| **8. OpenCode** | 点名调用 `eureka-research-swarm` | 有 CLI 跑后台多进程；无 CLI 调内置 `Task` 子代理共享看板 | `opencode.json`（`mcp`）+ `.opencode/plugins/eureka-guard.js` + 快照回滚 |
| **9. Roo Code / Cline** | 点名调用 `eureka-research-swarm` | 有 CLI 跑后台多进程；无 CLI 调 `new_task` 模式共享看板 | `.roomodes` 角色路径正则写锁 + 看板交接合入快照回滚 |

- **开启跨家 CLI 混编 & 实时彩色直播看板**：
  在课题指令中直接点名分工（例如：*“用混编模式：Claude 负责主控与审稿，Codex 负责并行写实验代码，Gemini 负责查顶会论文”*），并在任意旁路终端运行实时看板监控：
  ```bash
  node ~/.eureka-research-swarm/runtime/hooks/swarm-mcp-server.mjs watch --cwd /path/to/research-project
  ```

---

## 3. Full-Spectrum CS Coverage & 4-Phase Workflow / 六大方向与四阶段科研流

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
    P2["Phase 2 活路线演化与四问自省<br/>k=auto(1..3)并行 + 实证吹哨/四问裁决<br/>轮末删淘汰分支与权重, 支持死路早停"] --> P3
    P3["Phase 3 盲测复现与干货交付<br/>@fw-reproducer 无权重从零复跑<br/>打包 paper-kit/ 四大件 + 终局清扫"]
```

```text
<workspace>/
├── .eureka-research-swarm/                     # [象限 1：AI 后台隐身控制、便携看板与双池记忆区 —— 纯轻量文本]
│   ├── project.json / ownership.json / resource-state.json / budget.json / ledger.jsonl / cache-index.json
│   ├── board/ & worktrees/                     # 本地便携看板 (messages.jsonl / roster.json) 与隔离 git worktree (含 worktree-link.json)
│   └── memory/topics/<T>/{baselines,blackboard}.json, challenges.jsonl, rounds.jsonl, donors/, experience-board.md
└── work/                                       # [象限 2~4：人类可见科研工作区 —— 零大体积残留文件！]
    ├── PORTFOLIO.md                            # [人读 <=80行] Phase 0《开题调研与 Swarm 作战简报》（含活路线声明）
    ├── data/ & literature/ & framework/ & baselines/         # R0 锁死后只读（含 DATA_PROFILE.md 与 Q2 去捷径探针）
    ├── plan/                                                 # 5 张后台思考卡片宿主（problem-sheet / method-protocol / evolution/）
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
| **Research Core** | `res-lead` | `eureka-research-swarm-lead` | `PORTFOLIO.md`, `topics/*/TOPIC.md`, `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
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
│   ├── plugin.json (v2.0.0) / hooks.json / rules/AGENTS.md / mcp_config.example.json
│   ├── hooks/                                          # swarm-mcp-server, lib-hook-adapter, lib-worktree-guard,
│   │                                                   # lib-swarm-scope, pre-tool-write, stop-gate, lib-evolution-core,
│   │                                                   # research-ledger-cli, resource-steward-cli, forge-agent-cli, swarm-lock-cli
│   └── skills/
│       ├── eureka-research-swarm/                      # 总控 SKILL.md (96~116L) + references/ + research-design/ + plot_evolution.py
│       └── eureka-research-swarm-{lead..foundry}/      # 13 份宿主中立岗位 SKILL.md (64~84L)
└── scripts/{host-adapters,validate-plugin,scaffold}.mjs & tests/
```

## 5. Ecosystem & License

Part of the Swarm ecosystem ([antigravity-swarm-template](https://github.com/cxbrucewayen/antigravity-swarm-template), [antigravity-gstack-swarm](https://github.com/cxbrucewayen/antigravity-gstack-swarm), **antigravity-eureka-research-swarm** `v2.0.0`, [antigravity-accept-paper-swarm](https://github.com/cxbrucewayen/antigravity-accept-paper-swarm), [antigravity-atlas-figure-swarm](https://github.com/cxbrucewayen/antigravity-atlas-figure-swarm)). Released under the [MIT License](./LICENSE).
