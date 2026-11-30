# 四象限清爽目录、5 张后台认识论卡、双池记忆与轮末净室裁剪手册（Project Layout & Memory · v1.3）

本手册定义 Eureka Research Swarm `v1.3.0` 的**四象限零冗余目录契约**、**5 张 `research-design` 思考卡片后台原位寄宿规则**、**同轮 `b1..bk` 正交探索与轮末 `prune-round` 净室物理裁剪（删净淘汰分支代码与全部大体积结果文件，只留纯文本记录）**、以及零依赖毫秒级控制面 `research-ledger-cli.mjs`。
*（路径约定：`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录，切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量。）*

---

## 一、落盘封板后的四象限极简目录树（零淘汰垃圾代码、零大体积残留文件）

`v1.3.0` 坚守顶层四象限 **0 新增杂乱目录**：运行期同轮并行分支在 `methods/rXX/b1..bk/` 与 `experiments/<T>/rXX/{raw,artifacts}/b1..bk/` 隔离实测；**每轮 `P3` 封板瞬间自动执行净室物理裁剪**，确保跑完 10 轮乃至多个课题，整个 `work/` 依然只有几 MB 纯净源码与高可读纯文本记录：

```text
<workspace>/
├── PROJECT_STRUCTURE.md                    # [开局自动生成 <=55行] 目录导航图（mount 模式下移入 work/ 防污染原仓）
├── .gitignore                              # [greenfield 自动生成] 忽略原始大数据、模型权重、大缓存与临时沙箱
│
├── .eureka-research-swarm/                 # 【象限 1：AI 隐身控制与毫秒级双池记忆区（人类无需翻看，纯轻量文本/JSON）】
│   ├── project.json / ownership.json / resource-state.json / budget.json / ledger.jsonl / cache-index.json
│   ├── custom-skills/                      # role-foundry 按需动态铸造的 ext-<slug>/SKILL.md
│   └── memory/
│       ├── portfolio.json                  # 候选课题队列、共享底座契约与全局死胡同黑名单
│       └── topics/<T>/
│           ├── baselines.json              # R0 开源 SOTA 分数、仓库 URL+Commit、canonicalTestCount 与 Q2 体检结论
│           ├── blackboard.json             # O(1) 快照：champion(算法+dataParent) + complementaryArchive[] (<=6) +
│           │                               #   roundMode + protocolRevision + experienceRevision + epistemicFocus
│           ├── rounds.jsonl                # R01..R10 每轮 1 行摘要（roundMode, winner, operator, 指标与选留结论）
│           ├── candidates.jsonl            # 全部历史分支（含已被物理删除的淘汰分支！）的想法、算子、血缘、得分与淘汰原因文本记录
│           ├── donors/<donorId>/           # 互补备选好点子的纯代码小文件备份（<=256KB 纯代码文本，零二进制/零权重）
│           ├── experience-board.md         # @res-evolver 单写者核验发布的公共经验面板（supported | challenged | unverified）
│           └── events.jsonl                # Dream-RSI 真实历史动作、结果与 BigInt 精确有理数成本流水（供 R04+ memory replay 调用）
│
└── work/                                   # 【象限 2~4：人类可见科研工作区 —— 清爽直观！】
    ├── PORTFOLIO.md                        # [人读 <=80行，多课题模式生成] 候选课题全局进度总览
    ├── data/ & literature/ & framework/ & baselines/   # 【象限 2：R0 锁死后整树只读；diagnostics/ 含 Q2 去捷径与 M1 替换探针】
    ├── plan/                                           # 【后台 AI 认识论思考卡片寄宿区 —— 不造零散新目录】
    │   ├── problem-sheet.md                            # 内嵌 ①研究问题卡（关键未知、Q2 捷径排雷、三态反事实路线）
    │   ├── method-protocol.md                          # 内嵌 ②方法假设卡（L1~L4 创新层级、E1 增强基线对齐、M6 数据旁损对照）
    │   ├── claim-matrix.md                             # 内嵌 ③主张—证据表（前期规划 -> 终局直通 paper-kit/MANIFEST.md）
    │   ├── evolution/{rXX-matrix.json, round-XX-spec.md} # P1 1波去重冻结矩阵 + 内嵌 ④假设—对照表 & ⑤下一步验证卡
    │   └── schedule/cleanup-report.md                  # 切题/结题空间与进程清扫账单（<=42行）
    ├── topics/<T>/                                     # 【象限 3：多课题主干区（纯净人读简报 + 胜出方法轻量源码）】
    │   ├── TOPIC.md                                    # [人读 <=100行，零机器黑话] 课题目标、基线对比、主线演进与三要素结论
    │   ├── rounds/round-01..10.md                      # [人读 <=100行/篇，零机器黑话] 含本轮各分支对比微表（试了啥/得分/留淘原因）
    │   └── methods/r01..r10/                           # [P3 裁剪提拔并 Round-Seal 只读封存] 仅平铺保留本轮胜出源码（manifest.json,
    │                                                   #   plugin.* / data_pipeline.*, config.json）；淘汰分支 b*/ 已当场物理删净！
    ├── experiments/<T>/r01..r10/                       # 【象限 4：纯文本不可篡改存证区】
    │   ├── raw/{metrics.json, branches-summary.json}   # [内核只增锁，纯文本 <=512KB] 胜出主指标 + 同轮全分支想法/分数汇总记录
    │   ├── figures/                                    # 按需图表；artifacts/** 下所有模型权重/大缓存每轮结束即刻物理清空！
    ├── reviews/ & repro-reports/ & extensions/         # 双向零信任硬隔离区
    └── deliverables/paper-kit/                         # [终局四大件] code/ + results/(含 all_candidates_lineage.{csv,md} 与
                                                        #   figures/evolution_overview.{svg,pdf,png}) + method_and_experiments_draft.md + MANIFEST.md & refs.bib
```

---

## 二、建项三模式、四模态双轴方法包与轮末双清铁律

1. **`greenfield` / `mount` / `fast-track` 三模式自动建项**：
   - `greenfield`（空目录全套四象限 + `.gitignore`）；`mount`（既有 `./data`、`./src` 写入 `mountedReadOnlyPaths[]` 原位零拷贝只读保护，每轮用 `source-patch` 演进，终局导出 `paper-kit/code/clean.patch`）；`fast-track`（纯综述 ① 或纯数据集 ⑤ 自动裁剪实验底座目录）。
2. **四模态「算法轴 × 数据轴」与四大演化算子组合**：
   - **封装四模态**：`code-plugin`（新算法/系统机制，可跨轮引用 `../rYY/data_pipeline.*`）、`data-pipeline`（锁死父轮算法不变，仅在 `splits/train` 拟合清洗/重采样/表征，死守 `n_test === canonicalTestCount`）、`config-override`（零代码复制跑瘦身、分歧消融、压测与 3 种子）、`source-patch`（原仓补丁）。
   - **演化四算子**：`local_mutation`（单点深挖）、`compatible_crossover`（融合 `champion` 与 `complementaryArchive` 供体纯代码亮点，严禁逐测试样本事后取最高分包络 `POST_HOC_ENVELOPE_FORBIDDEN`）、`simplify_replace`（奥卡姆瘦身替换）、`novel_exploration`（跨 `L1~L4` 层级异构探索）。
3. **定案 5 核心铁律 —— 每轮封板前双清（`prune-round`）与 `layout-check` 强门禁**：
   - 在 `P2` 运行期，`lib-swarm-scope.mjs` 允许 `@res-specialist-1..k` 写入未封存轮次的 `methods/rXX/b1..bk/` 与 `experiments/<T>/rXX/{raw,artifacts}/b1..bk/`；
   - 在 `P3` 调用 `memory record-round`（或显式调用 `resource-steward-cli.mjs prune-round`）触发 `Round-Seal` **之前**：① 汇总全部分支记录写入 `raw/branches-summary.json`（`<=64KB`），将胜出分支提拔平铺至 `methods/rXX/` 与 `raw/metrics.json`；② 若次优分支在特定部署切片有实测优势入选 `complementaryArchive`（`<=6`），仅将其 `<=256KB` 纯代码文本备份至 `memory/topics/<T>/donors/<donorId>/`；③ **当场物理删除所有未胜出分支目录 `methods/rXX/b*/`**；④ **无条件清空 `experiments/<T>/rXX/artifacts/**` 下全部模型权重（`.pt/.safetensors/.ckpt/.bin`）、大型数组缓存（`.npy/.parquet/.h5`）与构建沙箱**！
   - 对已入账封存轮次，若残留 `methods/rXX/b*/`（`UNPRUNED_BRANCH_DIR`）、残留非空 `artifacts/`（`UNPRUNED_HEAVY_ARTIFACT`）或 `raw/` 混入二进制/`>512KB` 大文件（`OVERSIZED_OR_BINARY_RAW_FILE`），`layout-check` 与 `stop-gate.mjs` 立即拦截！

---

## 三、`research-ledger-cli.mjs` 全量命令速查表（v1.3）

```bash
# 1) 开局建项、工作区洁癖/净室巡检与文档纯净度门禁
node "<plugin-root>/hooks/research-ledger-cli.mjs" project-init \
  --mode <auto|greenfield|mount|fast-track> --domain <cs-domain> --preset <lite|standard|full> --rounds-per-topic 10 --topic "T1" --title "<标题>" [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check [--cwd <dir>] [--strict] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc init [--cwd <dir>] [--topic "T1"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check [--cwd <dir>] [--topic "T1"] [--deliverables] [--paper-kit] [--json]

# 2) P1 多分支提案（强制 predictedMetrics: null，新增机制 <=3）与 1 波去重冻结矩阵
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution propose \
  --cwd <dir> --topic "T1" --round <1..10> --branch <b1..bk> \
  --operator <local_mutation|compatible_crossover|simplify_replace|novel_exploration> \
  --modality <code-plugin|data-pipeline|config-override|source-patch> --site "<位点>" \
  [--parent <R0|rXX>] [--data-parent <R0|rXX>] [--donors "d1"] [--layer <L1|L2|L3|L4>] \
  --hypothesis "<原因假设与分歧预测>" [--counterfactual "<三态预判>"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" evolution freeze-matrix \
  --cwd <dir> --topic "T1" --round <1..10> [--mode <search|evidence|correction>] \
  [--feedback-summary "<1-wave dedup & cross-pollination>"] [--json]

# 3) R0 基线锁死、五通道查重、单轮入账（自动联动 prune-round 裁剪 + 单写者经验发布 + Round-Seal）
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory init [--cwd <dir>] [--topic "T1"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory lock-baselines \
  --cwd <dir> --topic "T1" --canonical-test-count <int> --canonical-test-ids-sha256 "<hex>" --baselines '<json>' [--oracle-headroom <num>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory check-novelty \
  --cwd <dir> --topic "T1" --stage <init|method|final> --file "work/literature/novelty-T1.md" --status <CLEAR|OVERLAP_ADDED_BASELINE|COLLISION_SWITCH> [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory record-round \
  --cwd <dir> --topic "T1" --round <1..10> [--round-mode <search|evidence|correction>] \
  [--contribution-type <theory|benchmark|data|systems|learning-method>] \
  [--winner <b1..bk|none>] [--complementary <b_id,...>] [--operator <...>] [--donors <...>] [--cost <num/den|float>] \
  [--experience-items '<json>'] --parent <R0|rXX> [--data-parent <R0|rXX>] --site "<位点>" \
  --modality <code-plugin|data-pipeline|config-override|source-patch> --kind <explore|lean-down|ablation|stress|scaling|multiseed> \
  --beat-sota <true|false> --metrics '<json>' --summary "<机理结论>" [--dead-end "<证伪原因>"] [--json]

# 4) <5ms 快查、五类贡献自适应 Checklist、R04+ Dream-RSI 历史复盘、全血缘导出与结题裁决
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory query <brief|best|blacklist|matrix|checklist> [--topic "T1"] [--all-topics] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory query --type checklist --topic "T1" --contribution-type <theory|benchmark|data|systems|learning-method> [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory replay --cwd <dir> --topic "T1" [--budget <num/den|float>] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory export-lineage --cwd <dir> --topic "T1" [--out-dir "work/deliverables/paper-kit/results"] [--json]
node "<plugin-root>/hooks/research-ledger-cli.mjs" memory conclude-topic --cwd <dir> --topic "T1" --repro-passed <true|false> --novelty-clear <true|false> [--json]
```
