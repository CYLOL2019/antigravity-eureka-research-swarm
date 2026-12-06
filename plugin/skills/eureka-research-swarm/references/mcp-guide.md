# 跨宿主看板 MCP、CS 全领域 MCP Server 与零依赖控制面 CLI 指南（MCP & Tooling Guide · v2.0）

> **全局命名空间与宿主隔离硬约束**：
> 1. **Antigravity 原生插件严禁挂载便携看板 MCP**：Google Antigravity 2.0 内置原生 `/swarm`（`swarm` / `post_message` / `read_board` / `swarm_wait`），因此 `plugin/mcp_config.json` **严禁注册 `eureka-research-swarm-board`** 以免同名工具冲突；所有非 Antigravity 宿主（Claude Code、Codex CLI、Gemini CLI、Cursor、VS Code Copilot `"servers"`、Windsurf、OpenCode `"mcp"`、Roo Code）均由 `node install.mjs` 自动注册 `eureka-research-swarm-board`（启动命令 `node "<hooksDir>/swarm-mcp-server.mjs" --mcp`）。
> 2. **全局域名前缀校验**：用户在复制 `plugin/mcp_config.example.json` 为 `plugin/mcp_config.json` 启用外部学术/工具链 MCP 时，**每一个 Server 键名必须保留 `eureka-research-swarm-` 前缀**（`npm run validate` 与 `forge-agent-cli.mjs` 强制校验）。

---

## 一、内置便携看板 MCP + 10 大标准 `eureka-research-swarm-*` 领域 MCP 服务清单

| 标准 MCP 服务键名 | 启动方式与开源包 | 核心科研与协同能力（v2.0 关键应用场景） | 适用平台 / 方向 | 凭据要求 |
| :--- | :--- | :--- | :--- | :--- |
| `eureka-research-swarm-board` | `node "<hooksDir>/swarm-mcp-server.mjs" --mcp` | **内置零依赖跨平台 `/swarm` 看板与并发调度引擎**：同名暴露 `swarm` / `post_message` / `read_board` / `swarm_wait` + `git worktree` + 跨 CLI 混编（**仅挂载于非 Antigravity 宿主**） | Claude / Codex / Gemini / 全系列 IDE | 免密钥（纯本地） |
| `eureka-research-swarm-arxiv` | `uvx arxiv-mcp-server --storage-path .eureka-research-swarm/papers` | 拉取预印本**作者原始 LaTeX `.tex` 源码**（`1+2+1` 解剖表格/附录超参与定理公式，零 PDF 解析错位） | CS 全领域 | 免密钥 |
| `eureka-research-swarm-semantic-scholar` | `uvx semantic-scholar-mcp` | 2亿+ 文献元数据、**拉取开源 SOTA 正向施引图谱（Citing Papers）执行五通道去黑话查重第 5 通道过滤** | CS 全领域 | 可选 API Key |
| `eureka-research-swarm-openalex` | `npx -y @cyanheads/openalex-mcp-server` | 开放学术知识图谱、正向施引交叉补全、跨领域同构机制检索与论文撤稿核验 | CS 全领域 | 免密钥 |
| `eureka-research-swarm-dblp-crossref` | `npx -y @cyanheads/crossref-mcp-server` | CS 顶会顶刊（STOC/OSDI/SOSP/PLDI/NeurIPS/ICML/S&P/CHI 等）权威元数据与真实 DOI 防幻觉核验 | CS 全领域 | 免密钥 |
| `eureka-research-swarm-zotero` | `npx -y mcp-zotero` | 对接本地 Zotero 文献库，检索已有 PDF 批注、页码锚点与私有文献集合 | 起点 A/B 课题 | 本地 Zotero |
| `eureka-research-swarm-github` | `npx -y @modelcontextprotocol/server-github` | 筛选官方开源可跑 SOTA 仓库（核查 Commit、License、AE 脚本与 Issue），锁定 `UPSTREAM_LOCK.json` | 系统、SE/PL、AI/ML、安全 | `GITHUB_PERSONAL_ACCESS_TOKEN` |
| `eureka-research-swarm-lean-lsp` | `uvx lean-lsp-mcp` | 对接 Lean 4 编译器 LSP：实时读取证明目标与编译诊断，以零 `sorry` 作为 `theory` 贡献铁证 | 理论与算法、PL、安全 | 本地 `elan`/`lean` |
| `eureka-research-swarm-smt-solver` | `uvx mcp-solver` | 对接 Z3 SMT / SAT / MiniZinc：极值坏实例穷举、构造最小反例、核验 `Alive2`/符号语义等价（`#case-15`） | 理论、SE/PL、系统、安全 | 本地 Python/Z3 |
| `eureka-research-swarm-semgrep` | `uvx semgrep-mcp` | 静态 AST 扫描：辅助软件工程模式挖掘、安全审计及排查方法/数据管线偷读 `splits/test` | 安全与隐私、软件工程 | 本地 `semgrep` |
| `eureka-research-swarm-playwright` | `npx -y @playwright/mcp` | 无头浏览器可访问性树交互与高分渲染截图：用于 HCI/Web 原型评测与可视化报表核验 | 人机交互（HCI）、Web 系统 | 免密钥 |

---

## 二、`13 + 1` 角色 × MCP 与 v2.0 零依赖控制面 CLI 精确绑定矩阵

> **上下文精简与 `<plugin-root>` 路径原则**：按岗位职责精确选用工具；调用本插件脚本时，`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录（切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量）。

| 角色名称 | 推荐 `eureka-research-swarm-*` MCP | 本插件控制面 CLI（`<plugin-root>/hooks/`）与按需脚本 | 角色工具与清盘红线 |
| :--- | :--- | :--- | :--- |
| `coordinator` | 非 Antigravity 下挂 `board` | `research-ledger-cli.mjs project-init / kickoff / layout-check / memory / doc check`、`resource-steward-cli.mjs probe / cleanup-sweep`、`swarm-mcp-server.mjs` | 禁亲自跑长实验或代替评审签核 |
| `res-lead` | `openalex`、`semantic-scholar` | `research-ledger-cli.mjs memory <add-topic\|query\|conclude-topic>`、`evolution audit-challenge`、`doc check` | 禁改源码、`raw/` 或最终交付物 |
| `res-librarian` | `arxiv`、`semantic-scholar`、`openalex`、`dblp-crossref`、`zotero`、`github` | `research-ledger-cli.mjs memory check-novelty`（兼容 `novelty-check`）、内置联网检索工具 | 禁手搓闭源基线；引文必核真实 DOI/arXiv |
| `res-methodologist` | `arxiv`、`github`、`smt-solver` | `research-ledger-cli.mjs memory query <brief\|blacklist\|checklist>`、`evolution freeze-matrix` | 禁碰 `splits/test`；`search` 轮仅 1 波去重即冻结 |
| `res-specialist` | 按领域：`lean-lsp`、`smt-solver`、`semgrep`、`playwright`、`github` | `research-ledger-cli.mjs evolution <propose\|challenge> / smoke-gate / memory <lock-baselines\|query best> / layout-check / doc check`、`resource-steward-cli.mjs run-managed / release` | `P1` 禁抢跑编造预测分；禁删测试样本或覆写 `raw/` |
| `res-synthesizer` | `dblp-crossref`（`refs.bib` 复核） | `research-ledger-cli.mjs memory <query matrix\|query best\|export-lineage>`、`doc check --deliverables --paper-kit`、按需 `scripts/plot_evolution.py` | 禁写独立 Intro/Related Work；平时不乱画图 |
| `res-reviewer` | `arxiv`、`semantic-scholar`、`dblp-crossref`、`lean-lsp`（只读） | 只读核对图表与 `raw/`、`layout-check --strict`、`doc check --deliverables`、`evolution challenge` | 严禁任何写操作修改代码、实验记录或报告 |
| `res-evolver` | `semantic-scholar`（检索正交机制） | `research-ledger-cli.mjs memory <query\|record-round\|replay\|conclude-topic>`、`evolution challenge`、`doc check` | 单写者更新 `experience-board.md`；禁事后逐样本包络 |
| `res-scheduler` | 无需外部网络 MCP | `resource-steward-cli.mjs probe / recommend-branches / allocate / release / prune-round / gc / cleanup-sweep`、`research-ledger-cli.mjs schedule-approve / slot-release / queue-status` | 严禁手敲裸 `rm -rf`；每轮清零淘汰分支与大结果文件 |
| `fw-architect` / `dev` / `integrator` | `github`、`semgrep` | `layout-check --strict`、原生单测工具（`node --test`、`pytest`、`cargo test`）、15 分钟 `--smoke` | `base_pipeline` 禁命 `*_v0`；`diagnostics/` 禁读 `splits/test` |
| `fw-reproducer` | `lean-lsp`、`smt-solver` | `research-ledger-cli.mjs memory query best`、Clean-Room 从封存源码独立盲跑脚本 | 失败如实报 `NON_REPRODUCIBLE`，严禁代修源码 |
| `role-foundry` | 无需外部 MCP | `forge-agent-cli.mjs check-reuse / forge / validate` | `--mcps` 必须全带 `eureka-research-swarm-` 前缀 |

---

## 三、外部 MCP 或本地环境受限时的三级优雅降级守则（零伪造输出）

1. **Level 1 — 等价无损替代（自主降级并记入说明）**：未挂载看板 MCP 时自动降级调 `node "<plugin-root>/hooks/swarm-mcp-server.mjs" <subcommand>`；未装外部 CLI 的纯编辑器自动切内置 Subagent 模式；未挂载学术 MCP 时用联网检索核验 `arxiv.org / dblp.org / openreview.net / github.com`；无 `matplotlib` 时 `plot_evolution.py` 零依赖直出 `.svg`；无 NVIDIA GPU 时 `allocate` 自动降级 `CPU_ONLY_APPROVED`。
2. **Level 2 — 单机/单卡算力受限时的「保瓶颈等比缩尺」**：单 GPU 跑 `heavy-train` 时 `recommend-branches` 自动收为 `k=1` 避免串行拖慢 3 倍耗时，锁死核心物理比例同底座重跑全部开源 SOTA 公平对比，在「适用条件」透明声明规模边界。
3. **Level 3 — 核心证明编译器或专用硬件硬缺失（立即阻断，严禁心算脑补）**：缺 `lean`/`z3` 编译器、特定硬件（RDMA/TEE）或私有受限数据时，**绝对禁止用大模型心算冒充实机输出**，立即报 `*_STATUS: BLOCKED`（或 `MISSING_REQUIRED_HARDWARE`）并发帖 `@coordinator [escalate]`。
