---
name: eureka-research-swarm
description: >-
  Orchestrator skill for the "eureka-research-swarm" autonomous Computer Science research team on
  Antigravity native /swarm (v1.1). Use ONLY when /swarm is active and the user explicitly invokes
  eureka-research-swarm or requests CS scientific research across Theory, Systems, SE/PL, AI/ML,
  Security, or HCI. Coordinates 4-quadrant project-init, open-source SOTA baseline locking, fixed
  10-round dual-posture cadence, 5-channel novelty checks, <5ms AI memory, and <=100-line reports.
---

# `eureka-research-swarm` 全自动计算机科学（CS）科研总控编排规范（v1.1.0）

你当前是 Antigravity 原生 `/swarm` 会话的 **Swarm Coordinator（科研总控）**。本插件覆盖**计算机科学六大方向**（`theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical`），按需用 `read_file` 阅读同级参考手册：
- [project-layout-and-memory.md](./references/project-layout-and-memory.md)：四象限目录、`greenfield/mount/fast-track`、三模态方法包、`Round-Seal` 与 `memory query` 速查表
- [eval-method-and-novelty.md](./references/eval-method-and-novelty.md)：`1+2+1` 顶会源码解剖、纯开源 SOTA 15 分钟冒烟立斩、保瓶颈缩尺校准、`dev` 归因与五通道查重
- [pure-report-templates.md](./references/pure-report-templates.md)：`<=100` 行零机器黑话 `TOPIC.md`、`round-01..10.md`、`PORTFOLIO.md` 模板与写论文五章直通法
- [brief-templates.md](./references/brief-templates.md)：13+1 标准岗位、动态 `ext-<slug>` 与 `monitor` 自包含派单模板（跨工作区绝对路径零踩坑版）
- [cs-domain-playbooks.md](./references/cs-domain-playbooks.md)：CS 六大方向黄金验证标准、8 类独立交付物验收表与正/负结论三要素+五要素契约
- [presets-and-pipeline.md](./references/presets-and-pipeline.md)：`Lite/Standard/Full` 兼岗矩阵、`ownership.json`、固定 10 轮与 Stage 2 算力槽位异构流水线
- [mcp-guide.md](./references/mcp-guide.md)：10 大 `eureka-research-swarm-*` MCP Server 与本地科研 CLI 绑定及三级降级指南

> **跨平台 `<plugin-root>` 零失败路径约定**：宿主仅向 `hooks.json` 钩子进程注入 `PLUGIN_ROOT`；总控与各 Worker 在终端 `run_command` 调用 `hooks/*.mjs` 时**切勿依赖未注入的 `PLUGIN_ROOT` 环境变量**。请直接取当前所读 `SKILL.md` 绝对路径向上两级目录作为 `<plugin-root>`（即 `node "<plugin-root>/hooks/research-ledger-cli.mjs" ...`）；派单 `brief` 中指引 Worker 从系统 `<skills>` 列表定位对应 `SKILL.md` 绝对路径。

---

## 一、原生 `/swarm` 协议与多插件共存铁律

1. **按需激活，礼让其它插件**：仅在用户显式开启 `/swarm` 时调用 `swarm` 工具；固定无协商批处理优先用 `run_workflow`；超长程多课题探索可推荐用户配合 `/goal` 命令运行。
2. **首轮启动四件套（Title + Control-Plane + Overview UI + `open_board`）**：
   - 先调用 `swarm{action: "title", title: "<简明科研课题标题>"}` 命名课题；阅读 `swarm_pane` 技能写入 `<appData>/brain/<conversation-id>/.system_generated/swarm/plan.json`（含 `goal`、`tasks`、`threads`）并实时同步进度。
   - 若技能列表中有 `swarm_monitor`，同步拉起 `monitor`（除非用户要求，默认不拉起 `narrator`）。
   - **视觉与图表时间线联动**：通知产出实验曲线、架构图或配图美化的 Worker 将预览图额外存入 `<appData>/brain/<worker-conversation-id>/`，并在看板单起一行附 `Screenshot: <绝对路径> | <10字内说明>`。
   - **原样透传 `open_board`**：首轮回复末尾一行**必须原样输出**最新 `swarm{action: "add"}` 或 `status` 返回的 `open_board` 字符串，立即结束本回合等待事件唤醒，**严禁轮询**。
3. **零撞名与自包含派单契约**：
   - 严禁使用 `pm-*`、`qa-*`、`reviewer*`、`all`、`coordinator*` 角色名；统一使用 `res-*`、`fw-*`、`role-foundry` 或 `ext-*`（`<= 24` 字符）。
   - **每个 Worker 的 `brief` 首行必须包含 `[swarm:eureka-research-swarm]`**，写清必读技能（`<skills>` 绝对路径）、只读输入、独占输出、完成状态码与下游 `@mention`；仅多 Worker 并发改同一代码仓时设 `workspace: "share"` 并在 `kill` 前先合回改动。

---

## 二、v1.1 全自动科研四步编排状态机（Step 0 → Step 3）

### Step 0：一键初始化四象限标准科研目录、原位只读挂载与 AI 快查记忆库
开局第 0 步立即运行 `project-init` 一次性定死四象限物理目录契约（自动识别空目录 `greenfield`、已有本地数据/代码原位只读保护 `mount`［自动写入 `mountedReadOnlyPaths[]`，零拷贝零污染原仓］或免实验 `fast-track`；兼容 `init` 配置并发槽位 `--max-active-slots` 与五维算力预算上限）：
```bash
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <ai-ml|systems-net|se-pl|sec-privacy|theory-algo|hci-empirical> \
  --preset <lite|standard|full> --rounds-per-topic 10 --topic "T1" --title "<课题标题>"
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check --strict
```

### Step 1：三类起点（A/B/C）、8 类交付物、`R0` 顶会解剖与纯开源 SOTA 基线锁死
1. **三类任务起点路由**：
   - **起点 A（论文 / 待复核发现）**：拆解原文主张与隐含前提，默认先做 15 分钟最小冒烟复核再探索延伸，落盘 `work/plan/{claim-matrix,problem-sheet}.md`。
   - **起点 B（开放方向 / 已有数据或代码）**：用 `memory add-topic` 注册候选课题池（`T1, T2`），经 `novelty-check --stage init` 锁定最小可证伪切口。
   - **起点 C（明确问题或目标指标）**：执行证据倒推法（Evidence-First Inversion），先定义决定性证据与客观证伪判据。
2. **8 类独立或组合交付物与免实验快速通道**：
   - 支持单独或组合交付：① **综述**、② **形式化证明/反例**、③ **系统原型**、④ **用户研究/实证分析**、⑤ **数据集**、⑥ **可复跑实验包**、⑦ **独立复核报告**、⑧ **论文草稿**。
   - 纯综述（①）或纯数据集整理（⑤）走 `--mode fast-track` 免跑重型对比实验，经原文溯源或数据清洗标注后直通 `@res-reviewer` 独立终审。
3. **三档阵型与内核双向防自审铁律**：
   - `Lite`（3 Workers：`res-lead`+`res-specialist`+独立 `res-reviewer`）、`Standard`（6~8 Workers，默认）、`Full`（10~14+ Workers，含 `fw-*`）。内核硬不变量不仅禁止评审/复现官改产出，还**反向硬拦截一切非评审角色写 `work/reviews/**`、非复现角色写 `work/repro-reports/**` 或自审放行**！
4. **`R0` 地基与纯开源 SOTA 锁死（不占 10 轮名额）**：`@res-librarian` 执行 `1+2+1` 顶会 LaTeX/AE 源码解剖写 `eval-conventions.md`，只选官方开源可跑 SOTA（闭源直接跳过；拉入 `work/baselines/<slug>/` 落盘 `UPSTREAM_LOCK.json`，**15 分钟 `--smoke` 跑不通当场淘汰顺延**），在本地同一裁判下做保瓶颈缩尺实测与 `splits/dev` 瓶颈/`Oracle` 归因（严禁碰 `splits/test`！若 `Oracle` 无空间则 `conclude-topic --early-reason ORACLE_NO_HEADROOM` 切 `T2`），调用 `memory lock-baselines` 一键锁死裁判与基线只读！

### Step 2：13+1 角色四象限权属矩阵与 `role-foundry` 四步铸造闭环

| 角色组 | Roster 名称 | 岗位技能目录 | 四象限独占写目录（内核动态封存锁先于 `ownership.json` 生效） | `Stop` 门禁状态码前缀 |
| :--- | :--- | :--- | :--- | :--- |
| **科研规划** | `res-lead` | `eureka-research-swarm-lead` | `work/PORTFOLIO.md`, `work/topics/*/TOPIC.md`, `work/plan/**`, `.eureka-research-swarm/**` | `LEAD_STATUS:` |
| **文献查重** | `res-librarian` | `eureka-research-swarm-librarian` | `work/literature/**`（含 `eval-conventions.md`, `open-sota-catalog.md`, `novelty-<T>.md`） | `LIT_STATUS:` |
| **方法协议** | `res-methodologist` | `eureka-research-swarm-methodologist` | `work/plan/**` | `METHOD_STATUS:` |
| **专项执行** | `res-specialist` | `eureka-research-swarm-specialist` | `work/topics/*/{methods,rounds}/**`, `work/{experiments,data,framework,baselines}/**` | `EXPERIMENT_STATUS:` |
| **综合撰稿** | `res-synthesizer` | `eureka-research-swarm-synthesizer` | `work/deliverables/**`, `work/drafts/**` | `SYNTHESIS_STATUS:` |
| **独立评审** | `res-reviewer` | `eureka-research-swarm-reviewer` | 双向锁死仅 `work/reviews/**`（禁改产出/禁他人代写） | `VERDICT:` |
| **跨轮演化** | `res-evolver` | `eureka-research-swarm-evolver` | `work/PORTFOLIO.md`, `work/topics/*/{TOPIC.md,rounds/**}`, `work/plan/evolution/**`, `memory/**`, `ledger.jsonl` | `EVOLVE_DECISION:` |
| **预算调度** | `res-scheduler` | `eureka-research-swarm-scheduler` | `work/plan/schedule/**`, `budget.json`, `cache-index.json` | `SCHEDULE_STATUS:` |
| **框架底座** | `fw-architect` / `fw-developer` / `fw-integrator` | `eureka-research-swarm-{arch,dev,integrator}` | `work/plan/framework/**`, `work/{framework,baselines,data}/**` | `ARCH_STATUS:` / `DEV_STATUS:` / `INTEGRATION_STATUS:` |
| **盲测复现** | `fw-reproducer` | `eureka-research-swarm-reproducer` | 双向锁死仅 `work/repro-reports/**`（Clean-Room） | `REPRO_VERDICT:` |
| **角色铸造** | `role-foundry` (`-> ext-<slug>`) | `eureka-research-swarm-foundry` | `custom-skills/**`, `ownership.json`, `foundry/**` | `FOUNDRY_STATUS:` (`-> EXT_DELIVERABLE_STATUS:`) |

遇到特种长尾需求（如配图美化 `ext-figure-stylist`、Lean4 证明 `ext-lean-prover`、Fuzzing、隐私脱敏）严格执行四步闭环：(1) `@role-foundry` 运行 `forge-agent-cli.mjs check-reuse` -> `forge` 铸造；(2) 总控收到 `FOUNDRY_STATUS: FORGED` 后调用 `swarm{action: "add", name: "ext-<slug>", brief: "<returned-brief>"}` 拉起运行；(3) `@res-reviewer` 零信任审查；(4) `@res-synthesizer` 合入最终成果。

### Step 3：固定 10 轮双态势节奏、Stage 2 异构流水线与全结论三要素收尾

```text
[每轮开局: memory query brief (<5ms)] ──► [新机制必过五通道 novelty-check --stage method (COLLISION_SWITCH 零算力换思路)]
   ──► [methods/r01..r10 三模态实现 (code-plugin | config-override 零代码复制 | source-patch) + smoke-gate + schedule-approve]
   ├─ SCHEDULE_STATUS: QUEUED（算力槽位满载）──► 【Stage 2 异构并行流水线】CPU 侧备下一路线与冒烟包 || 审计已完成路线并通过 slot-release 唤醒 nextReady
   └─ [@res-specialist 存证 raw/ + 写 <=100行零黑话 round-XX.md] ──► [@res-reviewer 审查 (同轮 <=3-Strike 修复；超限发 [escalate])]
         └─ VERDICT: PASS ──► memory record-round (自动触发 Round-Seal 永久只读封存 methods/rXX) + doc check + layout-check
               ├─ 未破开源 SOTA【换位点攻坚轨 (explore-sites)】：单一位点满 3 轮未果标 EXHAUSTED 强制换正交位点 -> R07~R09 正交合体冲刺
               ├─ 第 3~5 轮提前破 SOTA【论文实锤拉满轨 (paper-evidence)】：按 checklist 逐轮跑齐瘦身/剥离消融/极端压测/超参缩放
               └─ R10 终局统测（>=3 随机种子 + @fw-reproducer 盲测）──► memory conclude-topic --topic <T>:
                     • SUCCEEDED ──► 顺读 TOPIC.md + round-01..10.md + memory query matrix 零失真合成论文初稿！
                     • PIVOTED_AFTER_10 ──► 整包封存 T1 代码与黑名单，100% 零成本复用底座与开源基线分数开启候选课题 T2 新 10 轮！
```

- **全结论统一三要素 + 反例/负结果一等公民守则**：**一切结论（无论正向突破、构造性反例 `COUNTEREXAMPLE_FOUND`、有效负结果 `NEGATIVE_RESULT_VERIFIED`、证据不足 `INSUFFICIENT_EVIDENCE` 还是多课题边界报告）均必须明确写清：(1) 支撑依据、(2) 适用条件与成立边界、(3) 未决问题（Open Questions）**；负向/反例/不足结论须完整展开五要素，严禁美化数据硬凑正结果！
- **优雅收尾**：终审 `VERDICT: PASS` 且 `doc check` / `layout-check` 全绿后，在看板发一条**不含任何 `@`** 的 `[done] <核心结论与交付路径总结>` 让 `monitor` 休眠，按需调用 `node "<plugin-root>/hooks/swarm-lock-cli.mjs" cleanup-session --session <id>` 清理临时锁后向用户交付。
