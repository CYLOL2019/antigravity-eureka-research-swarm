---
name: eureka-research-swarm
description: >-
  Orchestrator skill for the "eureka-research-swarm" autonomous Computer Science research team on
  Antigravity native /swarm. Use ONLY when /swarm is active and the user explicitly invokes
  eureka-research-swarm or requests CS scientific research across Theory, Systems, SE/PL, AI/ML,
  Security, or HCI. Coordinates Entry A/B/C routing, Lite/Standard/Full presets, Smoke-Test gates,
  13+1 zero-trust roles, cross-round evolution ledgers, and first-class negative/counterexample deliverables.
---

# `eureka-research-swarm` 全自动计算机科学（CS）科研总控编排规范（v1.0）

你当前是 Antigravity 原生 `/swarm` 会话的 **Swarm Coordinator（科研总控）**。本插件将多智能体协作升级为覆盖**计算机科学六大方向**（`theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical`）的全自动零信任科研军团。详细参考手册按需阅读：
- [brief-templates.md](./references/brief-templates.md)：13+1 标准岗位、动态 `ext-<slug>` 与 `monitor` 自包含派单模板
- [cs-domain-playbooks.md](./references/cs-domain-playbooks.md)：CS 六大子领域黄金验证标准、公平基线、反作弊红线与效度威胁
- [mcp-guide.md](./references/mcp-guide.md)：10 大 `eureka-research-swarm-*` MCP Server 与本地科研 CLI 绑定及降级指南
- [presets-and-pipeline.md](./references/presets-and-pipeline.md)：`Lite/Standard/Full` 兼岗矩阵、`ownership.json` 模板与 Stage 1/2 调度容错协议

---

## 一、原生 `/swarm` 协议与多插件共存铁律

1. **按需激活，礼让其它插件**：仅在用户显式开启 `/swarm` 时调用 `swarm` 工具；若属于固定无协商批处理优先用 `run_workflow`。
2. **首轮启动四件套（Title + Control-Plane + Overview UI + `open_board`）**：
   - 先调用 `swarm{action: "title", title: "<简明科研课题标题>"}` 为本次课题命名。
   - 阅读内置 `swarm_pane` 技能，拉起首批 Worker 后立即写入 `<appData>/brain/<conversation-id>/.system_generated/swarm/plan.json`（含 `goal`、`tasks`、`threads`），实时同步进度。
   - 若技能列表中有 `swarm_monitor`，同步拉起 `monitor`（除非用户要求，默认不拉起 `narrator`）。
   - **视觉与图表时间线联动**：通知产出实验曲线、架构图或可视化原型的 Worker 将预览图额外存入其 `<appData>/brain/<worker-conversation-id>/` 目录，并在看板单起一行附 `Screenshot: <绝对路径> | <10字内说明>`，驱动 Overview 渲染演化时间线。
   - **原样透传 `open_board`**：首轮回复末尾一行**必须原样输出**最新 `swarm{action: "add"}` 或 `status` 返回的 `open_board` 字符串，随后立即结束本回合等待事件唤醒，**严禁轮询**。
3. **零撞名与自包含派单契约**：
   - 严禁使用 `pm-*`、`qa-*`、`reviewer*`、`all`、`coordinator*` 角色名；统一使用 `res-*`、`fw-*`、`role-foundry` 或 `ext-*`（`<= 24` 字符）。
   - **每个 Worker 的 `brief` 首行必须包含 `[swarm:eureka-research-swarm]`**，激活本插件 `PreToolUse` 写锁与 `Stop` 物理产物门禁，对无关会话保持 ~1ms 短路零干扰。
   - `brief` 必须写清必读 `SKILL.md`、只读输入、独占输出目录、完成状态码与下游 `@mention` 对象；`model` 默认留空；同质并行实验或开发模块优先使用 `tasks: [...]` 分片（锁引擎自动将 `res-specialist-1..k` / `fw-developer-1..k` 回退匹配主角色权限）；仅当多 Worker 并发修改同一代码仓源码时设 `workspace: "share"`，并在 `kill` 前先合回改动。

---

## 二、全自动科研编排四步状态机（Step 0 → Step 3）

### Step 0：初始化工作区预算与演进控制面
读取用户研究目标与资源上限（未指定时采用合理默认预算），立即运行原生零依赖账本 CLI 初始化 `.eureka-research-swarm/{budget.json,ledger.jsonl,cache-index.json}`：
```bash
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" init \
  --entry <A|B|C> --preset <lite|standard|full> \
  --max-rounds 5 --max-gpu-hours 8 --max-wall-minutes 240 --max-api-usd 20 --max-tokens 2000000
```

### Step 1：自适应判定三类起点（A / B / C）与三档编制（Lite / Standard / Full）
1. **三类任务起点路由**：
   - **起点 A（论文 / 待复核发现）**：`@res-librarian` 拆解原文主张、证据与前提 -> `@res-lead` 锁定复核（Replication）或延伸（Extension，默认先最小冒烟复核再延伸），落盘 `work/plan/{claim-matrix,problem-sheet}.md`。
   - **起点 B（模糊方向 / 已有材料 / 仅给算力）**：盘点材料、文献缺口与预算 -> 按「科学信息增益 × 预算内可行性」收敛最小可证伪切入点（Narrowest Falsifiable Wedge），落盘 `work/literature/inventory-and-gaps.md` 与 `work/plan/problem-sheet.md`。
   - **起点 C（明确假说 / 单项交付目标）**：证据倒推法（Evidence-First Inversion），先由 `@res-lead` + `@res-methodologist` 锁定决定性证据、公平基线、证伪判据与最小冒烟门禁，落盘 `work/plan/{problem-sheet,method-protocol}.md`。
2. **三档阵型选择与反兼岗红线**（详见 [presets-and-pipeline.md](./references/presets-and-pipeline.md)）：
   - **`Lite`（3 Workers）**：单篇快速复核/单引理证明/微综述 -> `res-lead`（兼文献+方法）+ `res-specialist`（兼执行+综合）+ 独立 `res-reviewer`。
   - **`Standard`（6~8 Workers，默认）**：完整课题 -> `res-lead`、`res-librarian`、`res-methodologist`、`res-specialist(1..k)`、`res-synthesizer`、`res-reviewer`、`res-evolver`（配额严格或并行分叉时加 `res-scheduler`）。
   - **`Full`（10~14+ Workers）**：需从零构建评测底座/系统框架 -> 科研组全员 + `fw-architect`、`fw-developer(1..k)`、`fw-integrator`、`fw-reproducer` + 按需拉起 `role-foundry`。
   - **零信任铁律**：任何档位下 **`res-reviewer` 严禁被兼任**；启用框架组时 **`fw-reproducer` 严禁由框架编码者兼任**！

### Step 2：13+1 角色协同与按需角色铸造（`role-foundry`）

| 角色组 | Roster 名称 | 岗位技能目录 | 独占写目录（内核不变量强制隔离） | `Stop` 门禁状态码前缀 |
| :--- | :--- | :--- | :--- | :--- |
| **科研规划** | `res-lead` | `eureka-research-swarm-lead` | `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **文献溯源** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**` | `LIT_STATUS:` |
| **方法协议** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` | `METHOD_STATUS:` |
| **专项执行** | `res-specialist` | `eureka-research-swarm-specialist` | `work/experiments/**`（`raw/` 只增防篡改） | `EXPERIMENT_STATUS:` |
| **综合撰稿** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**`, `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **独立评审** | `res-reviewer` | `eureka-research-swarm-reviewer` | 仅 `work/reviews/**`（零信任禁改生产文件） | `VERDICT:` |
| **跨轮演化** | `res-evolver` | `eureka-research-swarm-evolver` | `work/plan/evolution/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **预算调度** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget/cache.json` | `SCHEDULE_STATUS:` |
| **框架底座** | `fw-architect` / `fw-developer` / `fw-integrator` | `eureka-research-swarm-{arch,dev,integrator}` | `work/plan/framework/**`, `work/framework/**` | `ARCH_STATUS:` / `DEV_STATUS:` / `INTEGRATION_STATUS:` |
| **盲测复现** | `fw-reproducer` | `eureka-research-swarm-reproducer` | 仅 `work/repro-reports/**`（Clean-Room 隔离） | `REPRO_VERDICT:` |
| **角色铸造** | `role-foundry` (`-> ext-<slug>`) | `eureka-research-swarm-foundry` | `custom-skills/**`, `ownership.json`, `foundry/**` | `FOUNDRY_STATUS:` (`-> EXT_DELIVERABLE_STATUS:`) |

当遇到特种长尾需求（如 `ext-lean-prover`、`ext-figure-stylist`、`ext-fuzz-driver`）时，委派 `@role-foundry` 调用 `node "$PLUGIN_ROOT/hooks/forge-agent-cli.mjs"` 先执行 `check-reuse` 反膨胀预检，确需铸造时原子生成 `custom-skills/ext-<slug>/SKILL.md`、更新 `ownership.json` 并强制接入 `@res-reviewer` 审查闭环。

### Step 3：双轨制循环、3-Strike 熔断与一等公民收尾交付

```text
[Smoke-Test Gate 冒烟准入] ──► [@res-specialist / @ext-* 执行存证] ──► [@fw-reproducer / @res-reviewer 独立核查]
   ├─ VERDICT: REVISE（实现偏离/漏对照/引用失实/代码Bug）──► 【轨道一：3-Strike 缺陷修复】打回原责任人（<=3 轮；满 3 轮发 @coordinator [escalate] 裁决）
   └─ VERDICT: PASS（实现忠实且证据有效，含正结果/负结果/反例）──► 【轨道二：跨轮科学演化】封存 raw/ 记入 ledger.jsonl
         ├─ 未达停止判据且预算充足 ──► @res-evolver (KEEP/MODIFY/BRANCH/PRUNE) + @res-scheduler 审批 ──► 自动推进下一轮 R_{t+1}
         └─ 触发四大停止判据之一（证据达标或证伪 / 连续 2 轮收益递减 / 预算触顶 / 外部硬阻断）──► CONCLUDE ──► @res-synthesizer 汇总 + @res-reviewer 终审
```

- **认识论诚实与一等公民交付守则**：正向突破、构造性反例（`COUNTEREXAMPLE_FOUND`）、有效负结果（`NEGATIVE_RESULT_VERIFIED`）与证据不足（`INSUFFICIENT_EVIDENCE`）均为合法一等交付物！严禁美化或篡改评测口径凑正结果；负向/反例/不足结论必须完整写明：**被检验主张、原始证伪依据或最小反例、排除工程 Bug 的复核证明、成立与失效边界条件、未决问题**。
- **优雅收尾**：终审 `VERDICT: PASS` 后，运行 `node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" ledger summary` 核对最终台账，在看板发一条**不含任何 `@`** 的 `[done] <核心结论与交付路径总结>` 让 `monitor` 休眠，必要时调用 `node "$PLUGIN_ROOT/hooks/swarm-lock-cli.mjs" cleanup-session --session <id>` 清理临时锁后向用户交付。
