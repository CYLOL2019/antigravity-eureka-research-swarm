# 四象限清爽目录、开题确认门、双模计划外变更硬件决策门与轮末净室裁剪手册（Project Layout & Memory · v2.1）

本手册定义 Eureka Research Swarm `v2.1.0` 的**四象限零膨胀目录契约**、**Phase 0 开题确认硬门禁（`kickoff`）**、**双模交互档位（`interactive` 默认高交互共创 vs. `autonomous` 低交互挂机）与 7 类计划外变更硬件决策门（`lib-decision-gate.mjs`）**、**一线凭实证吹哨与主控独立四问裁决**、**轮末 `prune-round` 净室物理裁剪**及零依赖控制面 `research-ledger-cli.mjs`。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、落盘封板后的四象限极简目录树（0 新增顶层目录、零垃圾代码与大文件残留）

`v2.1.0` 坚守顶层四象限 **0 新增目录**：《开题调研与 Swarm 作战简报》复用 `work/PORTFOLIO.md`（`<=80` 行），一页大白话计划外决策卡寄宿在 `work/plan/DECISION_BRIEF.md`（`<=35` 行），不可篡改决策台账收纳于 `.eureka-research-swarm/memory/decisions.jsonl`；**每轮 `P3` 封板前自动执行净室物理裁剪**，确保整个 `work/` 始终只有几 MB 轻量源码与纯文本记录：

```text
<workspace>/
├── PROJECT_STRUCTURE.md                    # [开局自动生成 <=55行] 目录导航图（mount 模式下移入 work/ 防污染原仓）
├── .gitignore                              # [greenfield 自动生成] 忽略原始大数据、模型权重、大缓存与临时沙箱
│
├── .eureka-research-swarm/                 # 【象限 1：AI 隐身控制与毫秒级双池记忆区（人类无需翻看，纯轻量文本/JSON）】
│   ├── project.json                        # 含 kickoffRequired / kickoffApproved / interactionMode ("interactive"|"autonomous") /
│   │                                       #   pendingUserDecision / approvedDecisionTokens / livingHypothesisOnly:true / tacticsLocked:false
│   ├── ownership.json / resource-state.json / budget.json / ledger.jsonl / cache-index.json
│   ├── board/ & worktrees/                 # 便携看板 (messages.jsonl / wakeup.seq) 与 git worktree 隔离目录 (worktree-link.json)
│   ├── custom-skills/                      # role-foundry 按需动态铸造的 ext-<slug>/SKILL.md
│   └── memory/
│       ├── portfolio.json                  # 候选课题队列、共享底座契约与全局死胡同黑名单
│       ├── decisions.jsonl                 # [追加式只读保护] 双模决策全生命周期台账 (DEC-001..: PENDING/APPROVED/AUTO_APPROVED/POLICY_SWITCH)
│       └── topics/<T>/
│           ├── baselines.json              # R0 开源 SOTA 分数、仓库 URL+Commit、canonicalTestCount 与 Q2 体检结论
│           ├── blackboard.json             # O(1) 快照：champion(算法+dataParent) + complementaryArchive[](<=6) + roundMode +
│           │                               #   activeTacticalPivot + livingHypothesisRevision + earlyStopAuthorized
│           ├── challenges.jsonl            # 一线实证吹哨 (CH-001..) 与主控独立四问核查 (audit-challenge) 完整客观台账
│           ├── rounds.jsonl                # R01..R10 每轮 1 行摘要（roundMode, winner, operator, 指标与选留结论）
│           ├── candidates.jsonl            # 全部历史分支（含已被物理删除的淘汰分支！）的想法、算子、血缘、得分与淘汰原因记录
│           ├── donors/<donorId>/           # 互补备选好点子的纯代码小文件备份（<=256KB 纯代码文本，零二进制/零权重）
│           ├── experience-board.md         # @res-evolver 单写者核验发布的公共经验面板（supported | challenged | unverified）
│           └── events.jsonl                # Dream-RSI 真实历史动作、结果与 BigInt 精确有理数成本流水（供 R04+ memory replay 调用）
│
└── work/                                   # 【象限 2~4：人类可见科研工作区 —— 一尘不染！】
    ├── PORTFOLIO.md                        # [人读 <=80行] Phase 0《开题调研与 Swarm 作战简报》（含活路线声明）及全局演进总览
    ├── data/ & literature/ & framework/ & baselines/   # 【象限 2：R0 锁死后整树只读；diagnostics/ 含 Q2 去捷径与 M1 替换探针】
    ├── plan/                                           # 【认识论思考卡片与一页式用户决策卡寄宿区 —— 0 新增顶层目录】
    │   ├── DECISION_BRIEF.md                           # [人读 <=35行，零黑话] 计划外变更 4 段大白话决策卡（原定计划/实测发现/方案A·B·C/请你拍板）
    │   ├── problem-sheet.md & method-protocol.md & claim-matrix.md
    │   ├── evolution/{rXX-matrix.json, round-XX-spec.md}
    │   └── schedule/cleanup-report.md                  # 切题/结题空间与进程清扫账单（<=42行）
    ├── topics/<T>/                                     # 【象限 3：多课题主干区（纯净人读简报 + 胜出方法轻量源码）】
    │   ├── TOPIC.md                                    # [人读 <=100行，零机器黑话] 课题目标、基线对比、活路线演进与三要素结论
    │   ├── rounds/round-01..10.md                      # [人读 <=100行/篇，零机器黑话] 含本轮各分支对比微表（试了啥/得分/留淘原因）
    │   └── methods/r01..r10/                           # [P3 裁剪提拔并 Round-Seal 只读封存] 仅平铺保留本轮胜出源码；淘汰 b*/ 已删净！
    ├── experiments/<T>/r01..r10/                       # 【象限 4：纯文本不可篡改存证区】
    │   ├── raw/{metrics.json, branches-summary.json}   # [内核只增锁，纯文本 <=512KB] 胜出主指标 + 同轮全分支想法/分数汇总记录
    │   ├── figures/                                    # 按需图表；artifacts/** 下所有模型权重/大缓存每轮结束即刻物理清空！
    ├── reviews/ & repro-reports/ & extensions/         # 双向零信任硬隔离区（reviews/ 兼存早停独立实锤背书报告）
    └── deliverables/paper-kit/                         # [终局四大件] code/ + results/ + method_and_experiments_draft.md + MANIFEST & refs.bib
```

---

## 二、开题硬门禁、双模计划外变更硬件决策门与防同回合自批铁律

1. **Phase 0 开题确认硬门禁（`kickoff`）与默认双模初始化**：
   - Swarm 编排默认传 `--require-kickoff --interaction-mode interactive`（仅当用户明确要求“少打扰/过夜挂机”才传 `--interaction-mode autonomous`；明确要求免开题确认才传 `--auto-approve-kickoff`）。未确认前，`pre-tool-write.mjs` 与 CLI 硬拦写入 `methods/**`、`experiments/**`、`baselines/**`、`framework/**`、`deliverables/**` 及重算力分配（返 `KICKOFF_APPROVAL_REQUIRED`），仅放行轻骑兵写 `PORTFOLIO.md`、`literature/**`、`plan/**`、`topics/*/TOPIC.md`；
   - `kickoff approve` 强验 `work/PORTFOLIO.md` 非软链、非空且通过 `doc check`（`<=80` 行、`<=8` 行代码块、零机器黑话，否则返 `INVALID_KICKOFF_BRIEF`）。
2. **7 类计划外变更自动硬件决策门（`interactive` 默认拍板 vs. `autonomous` 四问后自动留痕）**：
   - **触发矩阵**：① **技术路线改道** `TACTICAL_PIVOT`（`audit-challenge --verdict APPROVE_TACTICAL_PIVOT`）；② **提前止损或满轮切备选题** `TOPIC_SWITCH`（`EARLY_STOP_SWITCH_TOPIC` 或 `conclude-topic -> PIVOTED_*`，批准后签发一次性放行令牌避免二次弹窗；用户选 `C` 则停在 `nextActiveTopic: null` 直接转负结果 `paper-kit/`）；③ **开题大前提/数据集硬伤** `STRATEGIC_REFRAME`（`ESCALATE_STRATEGIC_REFRAME`，**在 `interactive` 与 `autonomous` 双档下均强制挂锁暂停**！）；④ **论文查重撞车或高重叠** `NOVELTY_COLLISION`（`check-novelty --status COLLISION_SWITCH | OVERLAP_ADDED_BASELINE`）；⑤ **修改裁判协议或换替补开源基线** `PROTOCOL_CHANGE` / `BASELINE_SUBSTITUTION`（`freeze-matrix --mode correction` 或 `lock-baselines --substituted true`）；⑥ **计划外造新特种角色** `UNPLANNED_ROLE_FORGE`（`forge-agent-cli.mjs forge`）；⑦ **预算首次跨过 `80%` 或连续 3 次调试熔断** `BUDGET_ESCALATION` / `STRIKE_ESCALATION`（`budget consume >80%` 或 `ledger append` `debugDepth === 3`；自定义偏离可调 `decision request`）。
   - **挂锁物理隔离与防同回合自批（Turn-Yield Anti-Self-Approval）**：
     - `interactive` 档（及双档 `STRATEGIC_REFRAME`）触发时，`project.pendingUserDecision` 立即置锁，落盘 `<=35` 行 4 段大白话 `work/plan/DECISION_BRIEF.md`；8 端 `pre-tool-write.mjs` 与所有推进型 CLI 统一硬拦返 **`USER_DECISION_REQUIRED`**（Ring-2 `lib-worktree-guard.mjs` 字节级回滚任何用 `Bash` 偷改 `project.json` 或 `decisions.jsonl` 的企图）；便携看板 Reactor 立即冻结后台执行类 CLI 子进程，`swarm_wait` **`0ms` 瞬时返回 `userDecisionRequired: true`**！
     - **严禁子代理越权与主控同回合自批**：任何后台 CLI 子进程或子角色调用 `decision approve`、`decision policy`、`kickoff approve` 一律硬拒 **`FORBIDDEN_WORKER_GOVERNANCE_APPROVAL`**；活跃看板会话挂锁时 `awaitingTurnYield: true`，主控在同一回合未停表交还输入框前若企图自调 `decision approve` 一律硬拒 **`SELF_APPROVAL_SAME_TURN_BLOCKED`**，必须向用户展示 `A / B / C` 选项并结束当前回合（触发宿主 `Stop` 钩子翻转 `awaitingTurnYield = false`）后，在下一回合凭用户真实回复执行 `decision approve` 解锁！
     - `autonomous` 档下（除 `STRATEGIC_REFRAME` 外），过完独立四问核查后自动记入 `decisions.jsonl`（`AUTO_APPROVED`）无停顿推进。
3. **防虚报涨分与每轮封板净室双清（`prune-round`）**：`memory record-round --beat-sota true` 检出 `fairnessAuditFailed` 或 `uncontrolledComputeInflation` 硬拒返 `UNFAIR_GAIN_REJECTED`；封板前自动提拔胜出源码至 `methods/rXX/`、备份供体 `<=256KB` 纯代码至 `donors/`、**物理删净淘汰分支夹 `methods/rXX/b*/` 并清空 `experiments/<T>/rXX/artifacts/**` 全部大权重/大缓存**！

---

## 三、`research-ledger-cli.mjs` 全量命令速查表（v2.1）

```bash
# 1) 开局建项（默认高交互共创档 + 开题确认门）、开题放行、双模计划外变更决策门、净室巡检与文档纯净度门禁
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <cs-domain> --preset <lite|standard|full> \
  --rounds-per-topic 10 --topic "T1" --title "<标题>" --require-kickoff --interaction-mode <interactive|autonomous> [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" kickoff <status|approve> --cwd <dir> [--note "<user tweaks>"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" decision status --cwd <dir> [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" decision request --cwd <dir> \
  --kind <TACTICAL_PIVOT|TOPIC_SWITCH|STRATEGIC_REFRAME|NOVELTY_COLLISION|PROTOCOL_CHANGE|BASELINE_SUBSTITUTION|UNPLANNED_ROLE_FORGE|BUDGET_ESCALATION|STRIKE_ESCALATION|CUSTOM_DEVIATION> \
  [--topic "T1"] [--round <r>] --original-plan "<原定计划>" --finding "<实测发生了什么>" [--evidence-refs "<work/...>"] \
  [--options '<json-or-pipe-list>'] [--recommended <A|B|C>] [--require-turn-yield <true|false>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" decision approve --cwd <dir> [--id <DEC-xxx>] \
  --choice "<A|B|C|custom>" [--note "<用户决定>"] [--switch-mode <interactive|autonomous>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" decision policy --cwd <dir> --mode <interactive|autonomous> [--note "<reason>"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check [--cwd <dir>] [--strict] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--cwd <dir>] [--topic "T1"] [--deliverables] [--paper-kit] [--json]

# 2) P1 多分支提案（predictedMetrics: null）、1 波去重冻结矩阵、一线实证吹哨与主控独立四问裁决
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution propose \
  --cwd <dir> --topic "T1" --round <1..10> --branch <b1..bk> \
  --operator <local_mutation|compatible_crossover|simplify_replace|novel_exploration> \
  --modality <code-plugin|data-pipeline|config-override|source-patch> --site "<位点>" \
  [--parent <R0|rXX>] [--data-parent <R0|rXX>] [--donors "d1"] [--layer <L1|L2|L3|L4>] \
  --hypothesis "<原因假设与分歧预测>" [--counterfactual "<三态预判>"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution freeze-matrix \
  --cwd <dir> --topic "T1" --round <1..10> [--mode <search|evidence|correction>] [--feedback-summary "<1-wave dedup>"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution challenge \
  --cwd <dir> --topic "T1" [--round <r>] --role <res-specialist|fw-integrator|res-evolver|res-reviewer> \
  --kind <BOTTLENECK_MISMATCH|CEILING_LOCKED|EVAL_FLAW|SERENDIPITY> \
  --claim "<text>" --evidence-refs "<work/rel1,work/rel2>" --sanity-checked true --proposed-action "<text>" [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution audit-challenge \
  --cwd <dir> --topic "T1" --challenge-id <CH-xxx> \
  --verdict <REJECT_SLOPPY_TRY|APPROVE_TACTICAL_PIVOT|EARLY_STOP_SWITCH_TOPIC|ESCALATE_STRATEGIC_REFRAME> \
  --q1-impl-clean <true|false> --q2-fairness-checked <true|false> --q3-sunk-cost-checked <true|false> \
  [--reviewer-ref "work/reviews/<file>.md"] [--reopen-kickoff <true|false>] --rationale "<>=10 chars objective reasoning>" [--json]

# 3) R0 基线锁死（支持替补基线标记）、五通道查重、单轮防虚报入账（自动 prune-round）、历史复盘、血缘导出与结题
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory lock-baselines \
  --cwd <dir> --topic "T1" --canonical-test-count <int> --canonical-test-ids-sha256 "<hex>" [--substituted <true|false>] --baselines '<json>' [--oracle-headroom <num>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory check-novelty \
  --cwd <dir> --topic "T1" --stage <init|method|final> --file "work/literature/novelty-T1.md" --status <CLEAR|OVERLAP_ADDED_BASELINE|COLLISION_SWITCH> [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round \
  --cwd <dir> --topic "T1" --round <1..10> [--round-mode <search|evidence|correction>] \
  [--contribution-type <theory|benchmark|data|systems|learning-method>] [--winner <b1..bk|none>] [--complementary <b_id,...>] \
  [--operator <...>] [--donors <...>] [--cost <num/den|float>] [--experience-items '<json>'] \
  --parent <R0|rXX> [--data-parent <R0|rXX>] --site "<位点>" --modality <code-plugin|data-pipeline|config-override|source-patch> \
  --kind <explore|lean-down|ablation|stress|scaling|multiseed> --beat-sota <true|false> --metrics '<json>' --summary "<机理结论>" [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory query <brief|best|blacklist|matrix|checklist> [--topic "T1"] [--all-topics] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory replay --cwd <dir> --topic "T1" [--budget <num/den|float>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory export-lineage --cwd <dir> --topic "T1" [--out-dir "work/deliverables/paper-kit/results"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory conclude-topic --cwd <dir> --topic "T1" \
  [--repro-passed <true|false>] [--novelty-clear <true|false>] [--early-reason <VERIFIED_DEAD_END|ORACLE_NO_HEADROOM>] [--json]
```
