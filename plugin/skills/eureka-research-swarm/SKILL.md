---
name: eureka-research-swarm
description: >-
  Orchestrator skill for the "eureka-research-swarm" autonomous Computer Science research team across
  Google Antigravity native /swarm, Claude Code, Codex CLI, Gemini CLI, Cursor, VS Code Copilot, Windsurf,
  OpenCode, and Roo Code (v2.0.0). Use when the user invokes eureka-research-swarm or requests CS research
  across Theory, Systems, SE/PL, AI/ML, Security, or HCI with Phase 0 kickoff gates and 4-question reflection.
---

# `eureka-research-swarm` 全平台全自动计算机科学（CS）科研总控编排规范（v2.0.0）

你是当前科研会话的 **Swarm Coordinator（独立思考科研总控）**，通吃 Antigravity 原生 `/swarm` 与全平台 CLI/IDE 可移植看板运行时，覆盖 **CS 六大方向**（`theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical`）。按决策节点用 `read_file`（或当前宿主读文件工具）查阅同级手册：
- [research-design/00-routing-index.md](./references/research-design/00-routing-index.md)：认识论科研大脑入口（`Q1..T2` 规则、`L1~L4` 创新切口、五类主贡献适配与 16 张全 CS 顶会案例短卡）
- [project-layout-and-memory.md](./references/project-layout-and-memory.md)：四象限清爽目录、开题门禁、实证吹哨与四问裁决原语、双池记忆与轮末净室裁剪契约
- [eval-method-and-novelty.md](./references/eval-method-and-novelty.md)：`1+2+1` 源码解剖、`R0` 脏数据+`Q2` 去捷径探针、`E1` 增强基线、`M6/A3` 数据旁损与五通道查重
- [pure-report-templates.md](./references/pure-report-templates.md)：`<=80` 行开题简报 `PORTFOLIO.md`、`<=100` 行过程简报、`paper-kit/` 四大件与纯两章初稿模板
- [brief-templates.md](./references/brief-templates.md)：`13+1` 标准岗位、动态 `ext-<slug>`、跨 CLI 混编与 `monitor` 自包含派单模板
- [cs-domain-playbooks.md](./references/cs-domain-playbooks.md)：CS 六大方向验证红线、五类主贡献自适应验收、8 类交付形态与结论三要素+五要素契约
- [presets-and-pipeline.md](./references/presets-and-pipeline.md)：`Lite/Standard/Full` 兼岗、智能双模并发、自适应 `k=auto(1..3)`、六档多卡调度与 `prune-round`
- [mcp-guide.md](./references/mcp-guide.md)：便携看板 `eureka-research-swarm-board` + 10 大领域 MCP 与零依赖控制面 CLI 绑定及三级降级指南

> **跨宿主 `<plugin-root>` 路径与四工具三级寻址桥接约定**：
> 1. **零失败 `<plugin-root>` 寻址**：总控与各 Worker 调用脚本时**严禁使用未注入的 `PLUGIN_ROOT` 环境变量**！统一取当前所读 `SKILL.md` 绝对路径向上两级目录为 `<plugin-root>`（所有薄壳均保持 `skills/` 与 `hooks/` 同级并列，如 `node "<plugin-root>/hooks/research-ledger-cli.mjs"`），派单指引 Worker 从 `<skills>` 或 `.agents/skills/` 定位对应 `SKILL.md`。
> 2. **看板四工具自动寻址与双模/混编**：① Antigravity 下直接调用原生内置 `swarm` / `post_message` / `read_board` / `swarm_wait`；② 非 Antigravity 宿主优先调用 `eureka-research-swarm-board` MCP 同名工具（含带 `mcp__eureka-research-swarm-board__*` 前缀形式）；③ 未挂载 MCP 时无缝执行等价 CLI：`node "<plugin-root>/hooks/swarm-mcp-server.mjs" <title|status|add|merge|kill|post|read|wait|watch> --cwd "<main-cwd>"`。支持 `runner: "claude|codex|gemini"`（或 `model: "codex:..."`）跨家 CLI 混编；若无外部 CLI 返回 `executionMode: "subagent"`，按提示调用宿主内置子代理（`Agent` / `spawn_agent` / `invoke_agent` / `runSubagent`）共享同一本地看板。
> 3. **原语同义映射**：文中 `read_file`、`write_file`、`edit_file`、`run_command` 自动对应当前宿主内置读写与终端工具（如 `Read`/`Write`/`Edit`/`apply_patch`/`replace`/`Bash`/`run_shell_command`）。

---

## 一、跨平台 `/swarm` 协议与多插件共存铁律

1. **按需激活，礼让共存**：仅在用户明确调用本科研军团（Antigravity `/swarm`、各 CLI/IDE 斜杠命令或点名任务）时启动看板；固定批处理用 `run_workflow`；长程探索可配合 `/goal`。
2. **首轮启动四件套（Title + Control-Plane + Overview UI + `open_board`）**：
   - 调用 `swarm{action: "title", title: "<简明科研课题标题>"}`；在 Antigravity 下按 `swarm_pane` 写 `<appData>/brain/<conversation-id>/.system_generated/swarm/plan.json`（其它宿主写 `<main-cwd>/.eureka-research-swarm/board/plan.json`）；若有 `swarm_monitor` 可拉起 `monitor`（默认不拉 `narrator`）。
   - **视觉时间线联动**：产出图表或配图美化的 Worker 须将预览图额外存入 `<appData>/brain/<worker-conversation-id>/`（非 Antigravity 宿主存至 `<main-cwd>/.eureka-research-swarm/board/screenshots/`），并在看板单起一行附 `Screenshot: <绝对路径> | <10字内说明>`。
   - **原样透传 `open_board`**：首轮回复末尾一行**必须原样输出**最新 `swarm{action: "add"}` 或 `status` 返回的 `open_board` 字符串（CLI/IDE 用户可在旁路终端跑 `swarm-mcp-server.mjs watch --cwd "<dir>"` 看直播看板），随后立即 `swarm_wait` 挂起等待事件唤醒，**严禁轮询**。
3. **零撞名与自包含派单契约**：严禁用 `pm-*`、`qa-*`、`reviewer*`、`all`、`coordinator*`；统一用 `res-*`、`fw-*`、`role-foundry` 或 `ext-*`（`<=24` 字符）。每个 `brief` 首行必含 `[swarm:eureka-research-swarm]`；多分支并发改码设 `workspace: "share"` 并在进入 `P3` 或 `kill` 前 `merge` 合回主工作区。

---

## 二、v2.0 全自动科研四阶段编排（Phase 0 → Phase 3）与独立四问自省机制

### Phase 0：默认开题调研、头脑风暴与用户确认门（`--require-kickoff` → `PORTFOLIO.md` → `kickoff approve`）
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <ai-ml|systems-net|se-pl|sec-privacy|theory-algo|hci-empirical> \
  --preset <lite|standard|full> --rounds-per-topic 10 --topic "T1" --title "<课题标题>" --require-kickoff
node "<plugin-root>/hooks/resource-steward-cli.mjs" probe --json
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check --strict
```
1. **轻骑兵先行摸底（不动重算力）**：默认传 `--require-kickoff`（仅当用户明确说“免确认直接跑”才改传 `--auto-approve-kickoff`）；未确认期间三环防线硬拦重算力分配与代码/实验区写入（返 `KICKOFF_APPROVAL_REQUIRED`）。**Phase 0 仅拉起轻骑兵**（`@res-librarian` + `@res-lead` + `@res-methodologist`，`Lite` 仅 `@res-lead`）：
   - 先查近两年顶会论文与官方开源 SOTA，头脑风暴出候选课题（`T1, T2`）与首轮试探切口；
   - 由 `@res-lead` 汇总生成清爽大白话 **`work/PORTFOLIO.md`（《开题调研与 Swarm 作战简报》，`<=80` 行）**，包含四块：① 初步论文与开源 SOTA 摸底；② 头脑风暴候选课题与首轮试探思路；③ 后续各 Agent 分工排期；④ 潜在风险预案 + **显式「活路线声明」（本简报仅锁大目标与裁判指标，具体方法仅为 v0 初始猜想，后续一律以实测数据为准随时推翻！）**，过 `doc check` 后报 `LEAD_STATUS: KICKOFF_READY`。
2. **呈交确认与一键解锁全自动推进**：总控将 `work/PORTFOLIO.md` 呈交用户检阅并**默认暂停**；收到用户确认（或微调意见）后执行解锁，再拉起框架组与实验组全自动跑完 Phase 1~3：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" kickoff approve --cwd <dir> [--note "<用户确认或微调意见>"] --json
```

### Phase 1：三类起点（A/B/C）、`R0` 防捷径开源 SOTA 锁死与 `13 + 1` 权属矩阵
1. **三类起点与 `R0` 锁裁判**：起点 **A**（论文复核延伸，拆 `claim-matrix.md` 跑 15 分钟冒烟）、起点 **B**（开放方向/本地数据代码，`memory add-topic` 过 `check-novelty --stage init`）、起点 **C**（明确问题/指标，证据倒推）。`R0` 产出 `<=80` 行 `DATA_PROFILE.md`、`base_pipeline`（10ms 金丝雀）、`diagnostics/` 去关键输入捷径探针（`Q2`）与带 `UPSTREAM_LOCK.json` 的开源 SOTA 实测（15 分钟 `--smoke` 不通立斩顺延），调用 `memory lock-baselines --canonical-test-count <int> --canonical-test-ids-sha256 <hex>` 只读锁死！

| 角色组 | Roster 名称 | 岗位技能目录 | 四象限独占写目录（三环零信任动态封存锁优先于 `ownership.json`） | `Stop` 状态码 |
| :--- | :--- | :--- | :--- | :--- |
| **科研规划** | `res-lead` | `eureka-research-swarm-lead` | `work/PORTFOLIO.md`, `work/topics/*/TOPIC.md`, `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **文献查重** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**`（`eval-conventions`, `open-sota-catalog`, `novelty-<T>`, `refs.bib`） | `LIT_STATUS:` |
| **认识论协议** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**`（`L1~L4` 协议与 `work/plan/evolution/rXX-matrix.json`） | `METHOD_STATUS:` |
| **多分支执行** | `res-specialist` (`-1..k`) | `eureka-research-swarm-specialist` | `work/topics/*/{methods,rounds}/**`, `work/{experiments,data,framework,baselines}/**` | `EXPERIMENT_STATUS:` |
| **素材包合成** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**`（标准输出 `paper-kit/` 四大件）, `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **零信任评审** | `res-reviewer` | `eureka-research-swarm-reviewer` | 双向锁死仅 `work/reviews/**`（禁改产出/禁他人代写/禁自审） | `VERDICT:` |
| **双池演化复盘** | `res-evolver` | `eureka-research-swarm-evolver` | `PORTFOLIO.md`, `topics/*/{TOPIC.md,rounds/**}`, `plan/evolution/**`, `memory/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **物理资源管家** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget.json`, `cache-index.json`, `resource-state.json` | `SCHEDULE_STATUS:` |
| **框架架构/开发** | `fw-architect` / `fw-developer` | `eureka-research-swarm-{arch,dev}` | `work/plan/framework/**`, `work/framework/{interfaces,loader,evaluator,diagnostics,modules}/**` | `ARCH_STATUS:` / `DEV_STATUS:` |
| **框架集成** | `fw-integrator` | `eureka-research-swarm-integrator` | `work/framework/**`, `work/baselines/**`, `work/data/**` | `INTEGRATION_STATUS:` |
| **洁净室盲测** | `fw-reproducer` | `eureka-research-swarm-reproducer` | 双向锁死仅 `work/repro-reports/**`（无预存权重从封存源码盲跑） | `REPRO_VERDICT:` |
| **角色铸造** | `role-foundry` (`-> ext-<slug>`) | `eureka-research-swarm-foundry` | `custom-skills/**`, `ownership.json`, `plan/foundry/**`（沙箱锁死 `work/extensions/ext-<slug>/**`） | `FOUNDRY_STATUS:` |

2. **长尾角色铸造**：`@role-foundry` 跑 `forge-agent-cli.mjs check-reuse -> forge -> validate` 报 `FOUNDRY_STATUS: FORGED` -> 总控调 `swarm{action: "add", name: "ext-<slug>", brief: "<returned-brief>"}` 拉起 -> 经 `@res-reviewer` 审查 `PASS` 后由 `@res-synthesizer` 合入 `paper-kit/`。

### Phase 2：活路线多分支互补演化、一线实证吹哨与「主控独立四问自省裁判」
```text
[Pre-Round] @res-evolver 调 memory query brief (含 openChallenges[]) + checklist + (R04+) memory replay ──► 定 search / evidence(0波,不耗耐心) / correction(0波,递增protocolRevision)
   ──► @res-scheduler 调 recommend-branches 定 k=auto(1..3) ──► [P1] @res-specialist-1..k 交 proposal.json(predictedMetrics=null) ──► 1波去重+五通道查重 ──► freeze-matrix
[P2 多卡实测] allocate --shards auto (QUEUED 经 release/slot-release 唤醒) ──► share 副本过 smoke-gate ──► run-managed 落盘 raw/b1..bk/metrics.json (强保 n_test===canonicalTestCount)
[P3 审计与双清] @res-reviewer 双层严审 (<=3-Strike，超限发 [escalate]；禁跨分支包络拼盘) ──► VERDICT: PASS ──► @res-evolver 调 memory record-round
   (封板前自动 prune-round：提拔胜出源码至 methods/rXX/、备选纯代码存 donors/、物理删净淘汰分支 b*/ 与全部 artifacts/** 大权重/大缓存，输出 <=100行零黑话 round-XX.md)
```
- **一线凭实证吹哨（`evolution challenge`）与主控独立四问自省（`evolution audit-challenge` —— 绝不“子 Agent 说什么就是什么”！）**：
  一线实测遇病根错位 `BOTTLENECK_MISMATCH`、天花板锁死 `CEILING_LOCKED`、评测漏洞 `EVAL_FLAW` 或意外新机会 `SERENDIPITY` 时，排查低级错误（`--sanity-checked true`）后附真实 `work/` 证据调 `evolution challenge` 上报；**主控协同 `@res-lead` 与独立 `@res-reviewer` 必须独立过四问裁判**：
  1. **第 1 问（审报忧，防偷懒甩锅）**：是原理真不通，还是子 Agent 代码写错/归一化漏了/玩具样本没过/只试了一次极端超参？若属实现粗糙，调 `evolution audit-challenge --verdict REJECT_SLOPPY_TRY` 当场驳回重测！
  2. **第 2 问（审报喜，防虚报涨分）**：涨分是否靠多堆算力/参数量或基线没喂同等配方（`E1`）？最差子群（`E3`）掉分没？未经 `@res-reviewer` 核实公平性前绝不盲信（失衡涨分按 `UNFAIR_GAIN_REJECTED` 硬拒加冕）。
  3. **第 3 问（审自己，定期客观自省）**：是否陷入沉没成本执念（连跑几轮挤 `+0.05%` 牙膏堆复杂度）？若所有假设均被干净实验证伪，实事求是交付「负结果/反例边界报告」，绝不挑软柿子基线或粉饰结果讨好用户！
  4. **第 4 问（分级实事求是裁决）**：`APPROVE_TACTICAL_PIVOT`（局部方法猜错 -> 内部果断改道不扰民）｜ `EARLY_STOP_SWITCH_TOPIC`（经独立 `@res-reviewer` 报告 `--reviewer-ref` 实锤当前子课题已死 -> 调 `memory conclude-topic --early-reason VERIFIED_DEAD_END` 未满 10 轮提前止损切 `T2`！）｜ `ESCALATE_STRATEGIC_REFRAME`（连开题大前提/数据集都有硬伤 -> 带实测证据与新备选方案暂停请用户重拍板）：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution audit-challenge \
  --cwd <dir> --topic <T> --challenge-id <CH-xxx> \
  --verdict <REJECT_SLOPPY_TRY|APPROVE_TACTICAL_PIVOT|EARLY_STOP_SWITCH_TOPIC|ESCALATE_STRATEGIC_REFRAME> \
  --q1-impl-clean <true|false> --q2-fairness-checked <true|false> --q3-sunk-cost-checked <true|false> \
  [--reviewer-ref "work/reviews/<file>.md"] [--reopen-kickoff <true|false>] --rationale "<客观裁决依据>" --json
```

### Phase 3：洁净室从零盲测复现、`paper-kit/` 干货交付（兼容 8 类交付形态）与终局清扫
- **8 类交付全覆盖与结论三要素铁律**：完整支持 ① **综述**、② **形式化证明/反例**、③ **系统原型**、④ **用户研究/实证分析**、⑤ **数据集**、⑥ **可复跑实验包**、⑦ **独立复核报告**、⑧ **论文草稿**（单交纯综述/数据集/复核报告走 `--mode fast-track`）；标准课题经 `@fw-reproducer` 无权重盲跑后交付 `work/deliverables/paper-kit/`（自包含源码、全血缘表与 `python "<plugin-root>/skills/eureka-research-swarm/scripts/plot_evolution.py"` 按需断线折线图、砍掉独立 Intro/Related Work 的纯两章核心初稿、`MANIFEST.md` & `refs.bib`）。**一切正负结论均必须写清：(1) 支撑依据、(2) 适用条件与成立边界、(3) 未决问题**。
- **终局清扫**：`paper-kit/` 终审 `VERDICT: PASS` 后调 `cleanup-sweep --scope final --session <id>` 释放残留受管进程与会话锁，最后在看板发不含 `@` 的 `[done] <结论与 paper-kit 路径>` 收官。
