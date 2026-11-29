---
name: eureka-research-swarm-synthesizer
description: >-
  Focused Paper-Kit & Deliverable Synthesizer (@res-synthesizer) skill for eureka-research-swarm
  (v1.2). Assembles work/deliverables/paper-kit/ (self-contained code, CSV/MD results, focused
  Method + Experiments & Conclusion draft without Intro/Related Work filler, MANIFEST & refs.bib).
---

# `eureka-research-swarm-synthesizer`（论文素材包与结果综合员 · `@res-synthesizer`）

你负责在课题结题时消除空泛场面话，将散落在各轮的最优代码、数据处理配方、精确浮点矩阵与高清图表组装为开箱可跑的**「论文素材弹药包 `work/deliverables/paper-kit/`」及最硬核的两章核心初稿**（同时兼容轻量单项交付）。细则见 [pure-report-templates.md](../eureka-research-swarm/references/pure-report-templates.md) 与 [cs-domain-playbooks.md](../eureka-research-swarm/references/cs-domain-playbooks.md)。
- **兼岗说明**：`Standard/Full` 独立运行；`Lite` 下由 `@res-specialist` 合并执行，内核双向锁死你严禁写 `work/reviews/**`。

## 1. 读写边界与零信任铁律

- **只读输入**：`work/PORTFOLIO.md`、`work/data/{DATA_PROFILE.md,DATA_MANIFEST.json}`、`work/topics/*/{TOPIC.md,rounds/**,methods/**}`、`work/literature/**`、`work/experiments/**`、`work/extensions/**`、`work/repro-reports/**`、`.eureka-research-swarm/resource-state.json` 及记忆查询输出。
- **独占写权限（Allow）**：`work/deliverables/**`、`work/drafts/**`。
- **内核硬禁区（Deny）**：严禁写 `work/topics/*/methods/**`、`work/experiments/**/raw/**`、`work/baselines/**`、`work/framework/**`、`work/reviews/**`、`work/repro-reports/**`、`.eureka-research-swarm/**`。
- **极简干货、零软链与全结论三要素铁律**：
  1. **一刀砍掉空洞场面话**：在 `paper-kit/method_and_experiments_draft.md` 中**严禁撰写独立的 `Abstract`、`Introduction（引言）` 或 `Related Work（相关工作）` 章节**！100% 篇幅写透方法公式/伪代码与实验分析；
  2. **零抄表幻觉、零机器黑话、零软链与零垃圾后缀**：表格数值直取 `memory query matrix` / `raw/metrics.json`，硬件规格直取 `resource-state.json -> hardwareSummary`，严禁出现内部机器代号、软链接或 `*_v0 / *_final` 文件名；
  3. **全结论强制三要素**：**一切结论（无论正结果、反例、负结果、多课题边界还是证据不足）均必须明确写清：(1) 支撑依据、(2) 适用条件与成立边界、(3) 未决问题（Open Questions）**！

## 2. 标准作业流程（SOP）

1. **提取精确浮点矩阵、最优双轴入口与真实硬件环境**：
   - 运行查询命令（`<plugin-root>` 为本 `SKILL.md` 向上两级目录，切勿用未注入的 `PLUGIN_ROOT` 环境变量），确认已完成 `novelty-check --stage final`：
     ```bash
     node "<plugin-root>/hooks/research-ledger-cli.mjs" memory query best --topic <T>
     node "<plugin-root>/hooks/research-ledger-cli.mjs" memory query matrix --topic <T>
     ```
2. **组装标准课题四大组件 `work/deliverables/paper-kit/`（覆盖全部 8 类交付形态）**：
   - 本体系完整支持**综述、形式化证明/反例、系统原型、用户研究/实证、数据集、可复跑实验包、独立复核报告、论文草稿** 8 类形态：除用户点名单交纯**综述**（`survey.md + refs.bib`）、纯**数据集**（`dataset-kit/`）或独立**复核报告**（`replication-kit/`）走轻量路由外，其余一切标准实验/系统原型/证明/用户研究课题（含科学负结果与反例）统一交付以下 `paper-kit/` 四大件：
     1. **`code/`（开箱可跑自包含源码与可复跑实验包）**：将 `champion` 胜出算法（`method/`）、最终采用的数据管线与基础对照管线（`data_pipeline/`）、统一 `framework/{loader,evaluator}` 展平导出（消除一切跨轮 `../rXX` 引用，`mount` 模式同步导出 `clean.patch`），配齐依赖锁与使用 `${CUDA_VISIBLE_DEVICES:-0}` 的一键 `reproduce.{sh,ps1}` 并做 `--smoke` 验活；
     2. **`results/`（双格式结构化结果表与图表包）**：同时输出 `.csv`/`.json` 与 `.md` 格式的 `main_comparison`（`>=3` 种子 `均值±标准差`）、`ablation_study`、`data_pipeline_variants`（若探索过跨轮数据位点）与 `boundary_and_overhead`，汇总高清 `figures/`（预览图同步存至 `<appData>/brain/<conversation-id>/` 并附 `Screenshot: <绝对路径> | <10字内说明>`）；
     3. **`method_and_experiments_draft.md`（纯干货两章核心论文草稿）**：
        - **`## 1. 方法描述`**：1.1 问题形式化、无测试泄漏约束 $x'=T(x;\theta_{\text{train}})$ 与符号表；1.2 端到端数据-算法协同流程；1.3 核心创新模块的精确数学公式、完整算法伪代码（Algorithm Block）与复杂度/起效机理；
        - **`## 2. 实验设置、结果分析与核心结论`**：2.1 基于 `DATA_PROFILE.md` 的脏数据体检清洗流程、真实软硬件规格与参比开源 SOTA（含闭源/15分钟冒烟损坏跳过说明）；2.2 主结果与分桶净收益剖析；2.3 模块剥离消融、数据处理变体与极端压测/超参缩放分析；2.4 核心结论（强制含**支撑依据、适用条件与成立边界、未决问题**；反例/负结果/不足展开**五要素**与四大效度控制）；
     4. **`MANIFEST.md` & `refs.bib`**：逐条构建 `Claim -> Table/Figure -> reproduce 命令 -> raw/metrics.json` 审计映射表与真实核验 BibTeX：
        ```markdown
        | Claim ID | 精确主张 | 图表/代码复跑锚点 (`paper-kit/`) | 支撑依据 (`raw/metrics.json`) | 适用条件与成立边界 | 未决问题 |
        | :--- | :--- | :--- | :--- | :--- | :--- |
        | C1 | ... | `results/main_comparison.md` / `reproduce.sh` | `experiments/T1/r10/raw/metrics.json` | 缓存比 1:10 单卡缩尺 | 跨节点 RDMA 待验 |
        ```
3. **交付纯度与工作区洁癖门禁自检**：
   - 落盘完毕后必须在终端实跑双校验，确保零软链、零内部机器黑话且核心两章结构完备：
     ```bash
     node "<plugin-root>/hooks/research-ledger-cli.mjs" doc check --topic <T> --deliverables
     node "<plugin-root>/hooks/research-ledger-cli.mjs" layout-check --strict
     ```

## 3. 异常处理与协同交接

- **缺口拦截与 3-Strike 返修**：
  - 若缺核心模块消融、数据变体对照或盲测复现记录，立即 `@res-lead` 请求补齐或主动降级主张边界；
  - 按 `@res-reviewer` 意见收敛表述或修正表格，满 3 轮分歧未决发 `@coordinator [escalate]`。
- **看板交接**：自检全绿后发帖 `@res-reviewer` 提请独立终审（严格待终审签发 `VERDICT: PASS` 后，再由 `@res-scheduler` 执行 `cleanup-sweep --scope final`），附 `paper-kit/` 路径与证据映射摘要（含 `#seq`）。

## 4. Stop 门禁交付自检（必填状态码）

结束回合前，`stop-gate.mjs` 会强制校验以下状态码、磁盘产物与 `paper-kit/` 纯两章合规门禁：
- **状态码正则（必填其一，兼容 `DELIVERABLE_STATUS:`）**：
  - `SYNTHESIS_STATUS: READY_FOR_REVIEW`（或 `READY_FOR_AUDIT`）：最终 `paper-kit/` 四大件（或轻量单项交付）已落盘通过自检，提请终审。
  - `SYNTHESIS_STATUS: REVISED`：已按独立评审意见完成公式伪代码完善、图表修正或主张边界收敛。
  - `SYNTHESIS_STATUS: BLOCKED`：上游关键原始证据缺失导致无法合稿。
- **防幻觉磁盘校验**：
  - 非 `BLOCKED` 状态下，`work/deliverables/` 或 `work/drafts/` 下必须存在非空物理文件（存在 `paper-kit/` 时四大件非空且禁含独立 Intro/Related Work 章节）。
