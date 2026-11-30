---
name: eureka-research-swarm
description: >-
  Orchestrator skill for the "eureka-research-swarm" autonomous Computer Science research team on
  Antigravity native /swarm (v1.3.0). Use ONLY when /swarm is active and the user explicitly invokes
  eureka-research-swarm or requests CS research across Theory, Systems, SE/PL, AI/ML, Security, or
  HCI. Unites research-design epistemology with k=auto(1..3) multi-branch evolution, replay, and clean pruning.
---

# `eureka-research-swarm` 全自动计算机科学（CS）科研总控编排规范（v1.3.0）

你当前是 Antigravity 原生 `/swarm` 会话的 **Swarm Coordinator（科研总控）**。本插件覆盖 **CS 六大方向**（`theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical`），按决策节点用 `read_file` 查阅同级手册：
- [research-design/00-routing-index.md](./references/research-design/00-routing-index.md)：认识论科研大脑入口（`Q1..T2` 规则、`L1~L4` 创新切口、五类主贡献适配与 16 张全 CS 顶会案例短卡）
- [project-layout-and-memory.md](./references/project-layout-and-memory.md)：四象限清爽目录、5 张后台思考卡寄宿、双池记忆、`memory replay` 与轮末净室裁剪契约
- [eval-method-and-novelty.md](./references/eval-method-and-novelty.md)：`1+2+1` 源码解剖、`R0` 脏数据+`Q2` 去捷径探针、`E1` 增强基线、`M6/A3` 数据旁损与五通道查重
- [pure-report-templates.md](./references/pure-report-templates.md)：`<=100` 行零黑话简报（含多分支对比微表）、`paper-kit/` 四大件、两章核心初稿与按需演化图
- [brief-templates.md](./references/brief-templates.md)：`13+1` 标准岗位、动态 `ext-<slug>` 与 `monitor` 自包含派单模板
- [cs-domain-playbooks.md](./references/cs-domain-playbooks.md)：CS 六大方向验证红线、五类主贡献自适应验收、8 类交付形态与结论三要素+五要素契约
- [presets-and-pipeline.md](./references/presets-and-pipeline.md)：`Lite/Standard/Full` 兼岗、`recommend-branches` 自适应 `k=auto(1..3)`、六档多卡调度与 `prune-round`
- [mcp-guide.md](./references/mcp-guide.md)：10 大 `eureka-research-swarm-*` MCP 与本地零依赖控制面 CLI 绑定及三级降级指南

> **跨平台 `<plugin-root>` 零失败路径约定**：宿主仅向 `hooks.json` 钩子进程注入 `PLUGIN_ROOT`；总控与各 Worker 在 `run_command` 调用脚本时**严禁使用未注入的 `PLUGIN_ROOT` 环境变量**。统一取当前所读 `SKILL.md` 绝对路径向上两级目录为 `<plugin-root>`（如 `node "<plugin-root>/hooks/research-ledger-cli.mjs"` 与 `node "<plugin-root>/hooks/resource-steward-cli.mjs"`），派单指引 Worker 从 `<skills>` 定位 `SKILL.md`。

---

## 一、原生 `/swarm` 协议与多插件共存铁律

1. **按需激活，礼让共存**：仅在用户开启 `/swarm` 时调用 `swarm` 工具；固定批处理用 `run_workflow`；长程多课题探索可推荐配合 `/goal`。
2. **首轮启动四件套（Title + Control-Plane + Overview UI + `open_board`）**：
   - 调用 `swarm{action: "title", title: "<简明科研课题标题>"}`；按 `swarm_pane` 写入 `<appData>/brain/<conversation-id>/.system_generated/swarm/plan.json` 同步进度；若有 `swarm_monitor` 同步拉起 `monitor`（默认不拉 `narrator`）。
   - **视觉时间线联动**：产出图表或配图美化的 Worker 须将预览图额外存入 `<appData>/brain/<worker-conversation-id>/`，并在看板单起一行附 `Screenshot: <绝对路径> | <10字内说明>`。
   - **原样透传 `open_board`**：首轮回复末尾一行**必须原样输出**最新 `swarm{action: "add"}` 或 `status` 返回的 `open_board` 字符串，立即结束回合等待事件唤醒，**严禁轮询**。
3. **零撞名与自包含派单契约**：严禁用 `pm-*`、`qa-*`、`reviewer*`、`all`、`coordinator*`；统一用 `res-*`、`fw-*`、`role-foundry` 或 `ext-*`（`<=24` 字符）。每个 `brief` 首行必含 `[swarm:eureka-research-swarm]`；多分支并发改码设 `workspace: "share"` 并在进入 `P3` 或 `kill` 前合回主工作区。

---

## 二、v1.3 全自动科研四步编排状态机（Step 0 → Step 3）

### Step 0：一键初始化四象限目录、原位只读挂载与物理硬件探针
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <ai-ml|systems-net|se-pl|sec-privacy|theory-algo|hci-empirical> \
  --preset <lite|standard|full> --rounds-per-topic 10 --topic "T1" --title "<课题标题>"
node "<plugin-root>/hooks/resource-steward-cli.mjs" probe --json
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check --strict
```

### Step 1：三类起点（A/B/C）、认识论建卡、`R0` 防捷径基线锁死与 `paper-kit/` 聚焦
1. **三类起点与后台认识论建卡**：起点 **A**（论文复核延伸，拆解 `claim-matrix.md` 先做 15 分钟冒烟复现）、起点 **B**（开放方向/本地数据代码，`memory add-topic` 建候选池并过 `novelty-check --stage init`）、起点 **C**（明确问题/指标，证据倒推）。5 张认识论卡片严格内嵌于后台 `work/plan/**` 与 `memory/` 约束 AI 推理，前台 `TOPIC.md` 与 `round-XX.md` 死守 `<=100` 行清爽大白话。
2. **标准收口 `paper-kit/` 四大件 + 兼容全部 8 类独立交付物**：完整覆盖 ① **综述**、② **形式化证明/反例**、③ **系统原型**、④ **用户研究/实证分析**、⑤ **数据集**、⑥ **可复跑实验包**、⑦ **独立复核报告**、⑧ **论文草稿**。标准课题统一交付 `work/deliverables/paper-kit/{code/, results/, method_and_experiments_draft.md, MANIFEST.md, refs.bib}`（砍掉独立 `Introduction` 与 `Related Work` 章节，仅写 **Part 1 方法描述** 与 **Part 2 实验设置、结果分析与核心结论**）；单交综述/数据集/复核报告走 `--mode fast-track`。
3. **三档阵型与 `R0` 脏数据+去捷径+开源 SOTA 锁死**：`Lite`（3 Workers）/`Standard`（6~8，默认）/`Full`（10~14+），内核双向防自审硬锁生效。`R0` 产出 `<=80` 行 `DATA_PROFILE.md`、`base_pipeline`（10ms 防泄漏金丝雀）、`diagnostics/` 去关键输入捷径探针（`Q2`）与带 `UPSTREAM_LOCK.json` 的开源 SOTA 实测（15 分钟 `--smoke` 不通立斩顺延），调用 `memory lock-baselines --canonical-test-count <int> --canonical-test-ids-sha256 <hex>` 一键只读锁死！

### Step 2：`13 + 1` 角色四象限权属矩阵与 `role-foundry` 铸造闭环

| 角色组 | Roster 名称 | 岗位技能目录 | 四象限独占写目录（内核动态封存锁优先于 `ownership.json`） | `Stop` 状态码 |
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

长尾特种需求（如配图美化 `ext-figure-stylist`、Lean4 证明 `ext-lean-prover`、Fuzzing、IRB 脱敏）执行四步闭环：
1. `@role-foundry` 运行 `forge-agent-cli.mjs check-reuse` -> `forge` -> `validate`；
2. 总控收到 `FOUNDRY_STATUS: FORGED` 后调用 `swarm{action: "add", name: "ext-<slug>", brief: "<returned-brief>"}` 拉起；
3. `@ext-<slug>` 在 `work/extensions/ext-<slug>/**` 产出成果并交 `@res-reviewer` 独立审查；
4. 审查 `VERDICT: PASS` 后由 `@res-synthesizer` 无缝合入 `work/deliverables/paper-kit/`。

### Step 3：10 轮自适应多分支互补演化（`Pre-Round → P1 → P2 → P3`）与轮末净室裁剪

```text
[Pre-Round] @res-evolver 调 memory query brief + memory query --type checklist --contribution-type <type> + (R04+) memory replay
   ──► 选定轮次模式:
       • search     (探索新改法，推进停滞计数，单点连试3轮未破SOTA标EXHAUSTED换轨)
       • evidence   (固定版本补 E1增强基线/A1~A3分歧对照与旁损/多随机种子，0波开会，不耗探索停滞计数！)
       • correction (修评测捷径或基线偏差同口径重测，0波开会，递增 protocolRevision 自动断线)
   ──► @res-scheduler 调 recommend-branches 计算硬件自适应分支数 k = auto (1..3)
[P1 提案与1次去重] @res-specialist-1..k 调 evolution propose 交 methods/rXX/b1..bk/proposal.json (强制 predictedMetrics=null, L1~L4 正交切入)
   ──► @res-methodologist 集中 1 波去重互鉴 + @res-librarian 五通道查重 ──► evolution freeze-matrix 锁 rXX-matrix.json
[P2 多卡隔离实测] @res-scheduler 调 allocate --shards auto (低磁盘先三级自愈 gc; QUEUED 走异构流水线并通过 release / slot-release 唤醒)
   ──► @res-specialist-1..k (workspace: share + b1..bk 子夹) 过 smoke-gate ──► run-managed 落盘 raw/b1..bk/metrics.json (强保 n_test===canonicalTestCount)
[P3 审计与净室裁剪] @res-reviewer 双层审计防作弊与六座证据桥 (<=3-Strike，超限发 [escalate]；硬拒跨分支事后逐样本挑高分包络)
   ──► VERDICT: PASS ──► @res-evolver 调 memory record-round (封板前自动联动 prune-round：
       ① 汇总全分支文本记录至 raw/branches-summary.json 并提拔胜出源码平铺至 methods/rXX/；
       ② 切片互补亮点仅备份 <=256KB 纯代码至 memory/topics/<T>/donors/；
       ③ 当场物理删净所有淘汰分支夹 methods/rXX/b*/ 与全部 experiments/<T>/rXX/artifacts/** 大权重/大缓存！
       ④ 单写者发布 experience-board.md + Round-Seal 只读封存 + <=100行零黑话 round-XX.md)
```

- **破纪录/结题按需绘图与全结论三要素铁律**：平时每轮不画图，仅在突破开源 SOTA 里程碑或结题打包 `paper-kit/` 时调用 `memory export-lineage` 与 `python <plugin-root>/skills/eureka-research-swarm/scripts/plot_evolution.py --cwd <dir> --topic <T> --out-dir work/deliverables/paper-kit/results/figures` 生成断线演化折线图。**一切正负结论（含 `COUNTEREXAMPLE_FOUND`、`NEGATIVE_RESULT_VERIFIED`、`INSUFFICIENT_EVIDENCE`）均必须明确写清：(1) 支撑依据、(2) 适用条件与成立边界、(3) 未决问题**（负结果展开五要素）。
- **终局清扫与收尾**：`paper-kit/` 终审 `VERDICT: PASS` 后调 `cleanup-sweep --scope final --session <id>` 清退残留受管进程与会话锁，最后在看板发不含 `@` 的 `[done] <结论与 paper-kit 路径>` 收官。
