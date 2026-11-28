# CS 全领域 MCP Server 与本地科研 CLI 武器绑定及降级指南（MCP & Tooling Guide）

> **全局命名空间硬约束**：Antigravity 所有已启用插件的 MCP Server 共享同一全局命名空间。用户在将 `plugin/mcp_config.example.json` 复制为 `plugin/mcp_config.json` 启用时，**每一个 Server 键名必须保留 `eureka-research-swarm-` 前缀**，防止与 `gstack-swarm` 等插件冲突（`npm run validate` 与 `forge-agent-cli.mjs` 均强制校验此前缀）。

---

## 一、10 大标准 `eureka-research-swarm-*` MCP 服务清单

| 标准 MCP 服务键名 | 启动方式与开源包 | 核心科研能力 | 主要适用 CS 方向 | 凭据要求 |
| :--- | :--- | :--- | :--- | :--- |
| `eureka-research-swarm-arxiv` | `uvx arxiv-mcp-server --storage-path .eureka-research-swarm/papers` | 检索 arXiv 预印本，拉取并按章节解析**作者原始 LaTeX 源码**（精准提取定理、证明与伪代码，杜绝 PDF OCR 公式幻觉） | CS 全领域 | 免密钥 |
| `eureka-research-swarm-semantic-scholar` | `uvx semantic-scholar-mcp` | 2亿+ 文献元数据、前向/后向引文图谱遍历（Citation Graph）、影响力基线筛选与立项新颖性查重（Novelty Gate） | CS 全领域 | 可选 `SEMANTIC_SCHOLAR_API_KEY` |
| `eureka-research-swarm-openalex` | `npx -y @cyanheads/openalex-mcp-server` | 开放学术知识图谱查询、跨学科主题聚类、机构/年份趋势统计与论文撤稿状态核验 | CS 全领域（尤其实证/综述） | 免密钥 |
| `eureka-research-swarm-dblp-crossref` | `npx -y @cyanheads/crossref-mcp-server` | CS 顶会顶刊（STOC/OSDI/PLDI/NeurIPS/IEEE S&P/CHI 等）权威出版元数据与真实 DOI 防幻觉核验 | CS 全领域 | 免密钥 |
| `eureka-research-swarm-zotero` | `npx -y mcp-zotero` | 对接研究者本地 Zotero 文献库，检索已有 PDF 批注、页码锚点与私有文献集合 | 起点 A/B 已有文献库课题 | 本地 Zotero 配置 |
| `eureka-research-swarm-github` | `npx -y @modelcontextprotocol/server-github` | 检索开源 Baseline 官方仓库、排查 Issue/Commit 复现坑点、按时间戳抽样软件工程实证仓库 | 系统、SE/PL、AI/ML、安全 | `GITHUB_PERSONAL_ACCESS_TOKEN` |
| `eureka-research-swarm-lean-lsp` | `uvx lean-lsp-mcp` | 对接 Lean 4 编译器 LSP：实时读取证明目标（`lean_goal`）、编译诊断与引理检索，以零 `sorry` 作为机械化铁证 | 理论与算法、PL、安全证明 | 本地已装 `elan`/`lean` |
| `eureka-research-swarm-smt-solver` | `uvx mcp-solver` | 对接 Z3 SMT / SAT / MiniZinc 求解器：执行逻辑可满足性判定、自动构造最小反例、校验调度与符号约束 | 理论与算法、SE/PL、系统、安全 | 本地 Python/Z3 环境 |
| `eureka-research-swarm-semgrep` | `uvx semgrep-mcp` | 静态抽象语法树规则扫描：辅助软件工程模式挖掘、安全漏洞审计及检查实验脚本硬编码密钥/危险调用 | 安全与隐私、软件工程 | 免密钥（本地 `semgrep`） |
| `eureka-research-swarm-playwright` | `npx -y @playwright/mcp` | 无头浏览器可访问性树交互与高分辨率渲染截图：用于 HCI/Web 原型端到端评测与可视化报表核验 | 人机交互（HCI）、Web 系统 | 免密钥 |

---

## 二、14 个角色 × MCP 与本地 CLI 精确绑定矩阵

> **上下文精简与 `<plugin-root>` 路径原则**：不要在所有 Worker 中盲目调用全部外部工具；按岗位职责精确选用下表武器。调用本插件脚本时，`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录（切勿在终端命令中使用未定义的 `$PLUGIN_ROOT`）。

| 角色名称 | 推荐调用的 `eureka-research-swarm-*` MCP | 推荐本地 CLI 与本插件控制脚本 | 角色工具红线 |
| :--- | :--- | :--- | :--- |
| `coordinator` | 无需重型外部 MCP（保持总控上下文极简） | `node "<plugin-root>/hooks/research-ledger-cli.mjs"`、`swarm-lock-cli.mjs`、原生 `swarm` | 严禁亲自跑长耗时实验或代替评审签核 |
| `res-lead` | `openalex`、`semantic-scholar` | `node "<plugin-root>/hooks/research-ledger-cli.mjs" ledger summary` | 严禁手改 `raw/` 数据或绕过账本拍脑袋切方向 |
| `res-librarian` | `arxiv`、`semantic-scholar`、`openalex`、`dblp-crossref`、`zotero`、`github` | 内置 `search_web`（后备检索）、BibTeX 格式校验脚本 | 每条核心引用必须核实真实 DOI/arXiv ID，禁二手幻觉 |
| `res-methodologist` | `arxiv`、`github`、`smt-solver`（边界形式化） | `node "<plugin-root>/hooks/research-ledger-cli.mjs"` | 必须产出可机检的冒烟指标与公平基线规格 |
| `res-specialist` | 按子领域选配：`lean-lsp`、`smt-solver`、`semgrep`、`playwright`、`github` | `node "<plugin-root>/hooks/research-ledger-cli.mjs" smoke-gate`、`lean`/`lake`、`z3`、`hyperfine`、`pytest`、`duckdb`、`python` | 未过 `smoke-gate` 禁跑全量；安全 PoC 禁连外网 |
| `res-synthesizer` | `dblp-crossref`（终稿引文复核） | `node "<plugin-root>/hooks/research-ledger-cli.mjs" ledger summary`、`python`/`duckdb`（绘图制表）、`tectonic`/`latexmk` | 图表数值必须由脚本从 `raw/` 直接生成，禁手填美化 |
| `res-reviewer` | `arxiv`、`semantic-scholar`、`dblp-crossref`、`lean-lsp`（只读验校） | `read_file`（多模态审视 PNG/PDF 图表与原始 CSV 对照）、只读校验命令 | 严禁调用任何写操作修改被审代码、实验日志或报告 |
| `res-evolver` | `semantic-scholar`（检索替代机制） | `node "<plugin-root>/hooks/research-ledger-cli.mjs" ledger append` & `summary` | 连续 `DEBUG` 深度超 3 次必须冻结剪枝，禁止死磕 |
| `res-scheduler` | 无需外部网络 MCP | `node "<plugin-root>/hooks/research-ledger-cli.mjs" budget/cache/schedule-approve/slot-release/queue-status`、`nvidia-smi` | 未见磁盘非空冒烟产物严禁批出 `APPROVED` |
| `fw-architect` | `github` | 目录与接口 Schema 校验脚本 | 评测器接口与被测方法接口必须物理分离 |
| `fw-developer` | `github`、`semgrep` | `git`（配合 `workspace: "share"`）、语言原生构建与单测工具（`node --test`、`pytest`、`cargo test`） | 仅修改所属模块目录，单测未绿禁报就绪 |
| `fw-integrator` | 无需外部 MCP | `uv`/`pip`/`npm`/`cargo`、`docker`、端到端冒烟流水线脚本 | 必须锁死依赖版本并输出标准 JSON 指标文件 |
| `fw-reproducer` | `lean-lsp`、`smt-solver`（形式化复核） | Clean-Room 隔离复跑命令、`shasum`/数值容差比对脚本 | 复跑失败如实报 `NON_REPRODUCIBLE`，严禁代修源码 |
| `role-foundry` | 无需外部 MCP | `node "<plugin-root>/hooks/forge-agent-cli.mjs" check-reuse / forge / validate` | `--mcps` 传入项必须全带 `eureka-research-swarm-` 前缀 |

---

## 三、外部 MCP 或本地科研工具未安装时的优雅降级守则

真实用户环境中往往只配置了部分 MCP 或未安装特定编译器（如未装 `lean`、`tectonic` 或未配 `SEMANTIC_SCHOLAR_API_KEY`）。各角色遇到工具不可用时必须遵循三级决策，**严禁静默伪造工具输出**：

1. **Level 1 — 等价无损替代（可自主降级并记入方法说明）**：
   - 未启用学术 MCP 时：`@res-librarian` 改用内置 `search_web` 定向检索 `arxiv.org`、`dblp.org`、`dl.acm.org`、`openreview.net` 与 `github.com` 原始页面，并在笔记中标注核验 URL；
   - 未安装 `hyperfine` 或 `duckdb` 时：使用 Node.js `process.hrtime.bigint()` 或 Python `time.perf_counter_ns()` / `sqlite3` / `csv` 标准库编写确定性基准与统计脚本落盘至 `work/`；
   - 未安装本地 LaTeX 编译器（`tectonic`/`pdflatex`）时：`@res-synthesizer` 交付结构完备的 `.tex` 源码 + 标准 GitHub Flavored Markdown 报告，并在交付说明中注明未编译 PDF 的环境原因。
2. **Level 2 — 硬件算力受限降级（通知 `@res-lead` 与 `@res-scheduler` 收缩问题规模）**：
   - 无可用 GPU 或显存不足时：严禁假装跑了大模型全量微调；必须将研究协议诚实收敛至 CPU 可验证的小规模基准、理论复杂度分析、零样本推理评测或合成小数据机理实验，并在外部效度（External Validity）中透明声明规模边界。
3. **Level 3 — 核心证明/验证工具硬缺失（严禁脑补，立即报 `BLOCKED`）**：
   - 当用户明确要求“通过 Lean 4 编译器零 `sorry` 机械化形式化证明”或访问特定私有数据源，而本机既无 `lean`/`lake` 也无对应 MCP 时，执行角色**绝对禁止用大模型心算伪装成编译器通过输出**！必须立即输出对应 `*_STATUS: BLOCKED`（或 `INSUFFICIENT_EVIDENCE`），发帖 `@coordinator [escalate]` 列出缺失的安装命令或凭据清单。
