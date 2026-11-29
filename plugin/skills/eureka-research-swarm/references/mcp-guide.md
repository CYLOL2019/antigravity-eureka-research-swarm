# CS 全领域 MCP Server 与本地科研 CLI 武器绑定及降级指南（MCP & Tooling Guide · v1.2）

> **全局命名空间硬约束**：Antigravity 所有已启用插件的 MCP Server 共享同一全局命名空间。用户在将 `plugin/mcp_config.example.json` 复制为 `plugin/mcp_config.json` 启用时，**每一个 Server 键名必须保留 `eureka-research-swarm-` 前缀**，防止与 `gstack-swarm` 等插件冲突（`npm run validate` 与 `forge-agent-cli.mjs` 均强制校验此前缀）。

---

## 一、10 大标准 `eureka-research-swarm-*` MCP 服务清单

| 标准 MCP 服务键名 | 启动方式与开源包 | 核心科研能力（v1.2 关键应用场景） | 主要适用 CS 方向 | 凭据要求 |
| :--- | :--- | :--- | :--- | :--- |
| `eureka-research-swarm-arxiv` | `uvx arxiv-mcp-server --storage-path .eureka-research-swarm/papers` | 拉取预印本**作者原始 LaTeX `.tex` 源码**（`1+2+1` 解剖 `\begin{table}`/附录超参与定理公式，零 PDF 解析错位） | CS 全领域 | 免密钥 |
| `eureka-research-swarm-semantic-scholar` | `uvx semantic-scholar-mcp` | 2亿+ 文献元数据、**拉取开源 SOTA 正向施引图谱（Citing Papers）执行五通道去黑话查重第 5 通道狙击** | CS 全领域 | 可选 `SEMANTIC_SCHOLAR_API_KEY` |
| `eureka-research-swarm-openalex` | `npx -y @cyanheads/openalex-mcp-server` | 开放学术知识图谱、正向施引文献交叉补全、跨学科同构算法/数据机理检索与论文撤稿核验 | CS 全领域（尤其实证/综述） | 免密钥 |
| `eureka-research-swarm-dblp-crossref` | `npx -y @cyanheads/crossref-mcp-server` | CS 顶会顶刊（STOC/OSDI/PLDI/NeurIPS/IEEE S&P/CHI 等）权威出版元数据与真实 DOI 防幻觉核验 | CS 全领域 | 免密钥 |
| `eureka-research-swarm-zotero` | `npx -y mcp-zotero` | 对接研究者本地 Zotero 文献库，检索已有 PDF 批注、页码锚点与私有文献集合 | 起点 A/B 已有文献库课题 | 本地 Zotero 配置 |
| `eureka-research-swarm-github` | `npx -y @modelcontextprotocol/server-github` | 筛选官方开源可跑 SOTA 仓库（核查 Commit、License、AE 脚本与复现 Issue），锁定 `UPSTREAM_LOCK.json` | 系统、SE/PL、AI/ML、安全 | `GITHUB_PERSONAL_ACCESS_TOKEN` |
| `eureka-research-swarm-lean-lsp` | `uvx lean-lsp-mcp` | 对接 Lean 4 编译器 LSP：实时读取证明目标（`lean_goal`）与编译诊断，以零 `sorry` 作为机械化铁证 | 理论与算法、PL、安全证明 | 本地已装 `elan`/`lean` |
| `eureka-research-swarm-smt-solver` | `uvx mcp-solver` | 对接 Z3 SMT / SAT / MiniZinc 求解器：执行极值坏实例穷举、自动构造最小反例、核验 Alive2/符号约束 | 理论与算法、SE/PL、系统、安全 | 本地 Python/Z3 环境 |
| `eureka-research-swarm-semgrep` | `uvx semgrep-mcp` | 静态 AST 规则扫描：辅助软件工程模式挖掘、安全审计及排查方法/数据管线偷读 `splits/test` | 安全与隐私、软件工程 | 免密钥（本地 `semgrep`） |
| `eureka-research-swarm-playwright` | `npx -y @playwright/mcp` | 无头浏览器可访问性树交互与高分辨率渲染截图：用于 HCI/Web 原型评测与可视化报表核验 | 人机交互（HCI）、Web 系统 | 免密钥 |

---

## 二、14 个角色 × MCP 与本地 v1.2 CLI 精确绑定矩阵

> **上下文精简与 `<plugin-root>` 路径原则**：不要在所有 Worker 中盲目调用全部外部工具；按岗位职责精确选用下表武器。调用本插件脚本时，`<plugin-root>` 取自当前所加载 `SKILL.md` 绝对路径向上两级目录（切勿在终端命令中使用未注入的 `PLUGIN_ROOT` 环境变量）。

| 角色名称 | 推荐调用的 `eureka-research-swarm-*` MCP | 推荐本地 CLI 与本插件控制脚本（`<plugin-root>/hooks/`） | 角色工具红线 |
| :--- | :--- | :--- | :--- |
| `coordinator` | 无需重型外部 MCP（保持总控上下文极简） | `research-ledger-cli.mjs project-init / layout-check / memory / doc check`、`resource-steward-cli.mjs probe / cleanup-sweep`、`swarm-lock-cli.mjs` | 严禁亲自跑长耗时实验或代替评审签核 |
| `res-lead` | `openalex`、`semantic-scholar` | `research-ledger-cli.mjs memory <add-topic\|query\|conclude-topic>`、`doc check`、`ledger summary` | 严禁修改方法源码、`raw/` 或最终交付物 |
| `res-librarian` | `arxiv`、`semantic-scholar`、`openalex`、`dblp-crossref`、`zotero`、`github` | `research-ledger-cli.mjs novelty-check`、内置 `search_web`（覆盖 `openreview.net`） | 禁手搓闭源基线；每条引用必核实真实 DOI/arXiv |
| `res-methodologist` | `arxiv`、`github`、`smt-solver`（边界形式化） | `research-ledger-cli.mjs memory query <brief\|blacklist\|checklist>` | 严禁触碰 `splits/test`；新增关键超参 `<=2` 个 |
| `res-specialist` | 按领域选配：`lean-lsp`、`smt-solver`、`semgrep`、`playwright`、`github` | `resource-steward-cli.mjs run-managed / release`、`research-ledger-cli.mjs smoke-gate / memory <lock-baselines\|query best> / layout-check / doc check` | 严禁删减测试集样本；禁覆写已封存 `methods/rXX` 与 `raw/` |
| `res-synthesizer` | `dblp-crossref`（`paper-kit/refs.bib` 复核） | `research-ledger-cli.mjs memory query <matrix\|best>`、`doc check --deliverables`、`layout-check --strict` | 严禁写独立 Intro/Related Work 套话；禁打软链或造数 |
| `res-reviewer` | `arxiv`、`semantic-scholar`、`dblp-crossref`、`lean-lsp`（只读验校） | `read_file`（多模态核对图表与 `raw/`）、只读运行 `layout-check --strict` 与 `doc check --deliverables` | 严禁调用任何写操作修改代码、实验日志或报告 |
| `res-evolver` | `semantic-scholar`（检索正交位点机制） | `research-ledger-cli.mjs memory <query\|record-round\|conclude-topic>`、`doc check`、`ledger append` | 算法与数据位点满 3 轮未破 SOTA 强制切换正交位点 |
| `res-scheduler` | 无需外部网络 MCP | `resource-steward-cli.mjs probe / allocate / release / gc / cleanup-sweep`、`research-ledger-cli.mjs budget / cache / schedule-approve / slot-release / queue-status` | 严禁手敲裸 `rm -rf`；未见磁盘非空冒烟产物禁批 `APPROVED` |
| `fw-architect` | `github` | 目录与接口 Schema 校验脚本 | `evaluator/`、`loader/` 与 `methods/` 必须物理隔离 |
| `fw-developer` | `github`、`semgrep` | `git`（配合 `workspace: "share"`）、原生构建与单测工具（`node --test`、`pytest`、`cargo test`） | `base_pipeline` 禁命 `*_v0`；`diagnostics/` 禁读 `splits/test` |
| `fw-integrator` | `github` | `research-ledger-cli.mjs layout-check --strict`、`uv`/`pip`/`npm`/`cargo`、15 分钟基线 `--smoke` 脚本 | 锁死 `DATA_PROFILE.md`、`canonicalTestCount` 与 `UPSTREAM_LOCK.json` |
| `fw-reproducer` | `lean-lsp`、`smt-solver`（形式化复核） | `research-ledger-cli.mjs memory query best`、Clean-Room 隔离复跑命令、容差比对脚本 | 复跑失败如实报 `NON_REPRODUCIBLE`，严禁代修源码 |
| `role-foundry` | 无需外部 MCP | `forge-agent-cli.mjs check-reuse / forge / validate` | `--mcps` 传入项必须全带 `eureka-research-swarm-` 前缀 |

---

## 三、外部 MCP 或本地科研工具未安装时的三级优雅降级守则

真实环境中往往只配置了部分 MCP 或单卡/CPU 算力。各角色遇到工具或硬件受限时必须遵循三级决策，**严禁静默伪造工具输出**：

1. **Level 1 — 等价无损替代（可自主降级并记入方法说明）**：
   - 未启用学术 MCP 时：`@res-librarian` 改用内置 `search_web` 定向检索 `arxiv.org`、`dblp.org`、`openreview.net`、`scholar.google.com`（施引链接）与 `github.com` 原始页面，在 `novelty-<T>.md` 中留存核验 URL；
   - 未安装 `hyperfine` 或 `duckdb` 时：使用 Node.js `process.hrtime.bigint()` 或 Python `time.perf_counter_ns()` / 标准库编写确定性基准与统计脚本落盘至 `work/framework/`；
   - 无 NVIDIA GPU 时：`resource-steward-cli.mjs allocate` 自动识别并走 `CPU_ONLY_APPROVED` 计算安全线程数。
2. **Level 2 — 单卡/单机算力受限时的「保瓶颈等比缩尺」（协同 `@res-methodologist` 校准）**：
   - 当原顶会论文使用大规模 GPU 集群而本地仅单卡或 CPU 时，严禁假装跑了百卡规模或抄外部数字；必须执行**锁死触发核心瓶颈的物理比例不变（如缓存与工作集比 `1:10`、上下文长度 `32K`）、等比缩减正交规模维**，在本地同一裁判与同一 `base_pipeline` 下重跑全部开源 SOTA 公平对齐，并在适用条件中透明声明规模边界。
3. **Level 3 — 核心证明/专用硬件硬缺失（严禁脑补，立即报 `BLOCKED` 或 `MISSING_REQUIRED_HARDWARE`）**：
   - 当课题强依赖 Lean 4 编译器零 `sorry` 核验、专用硬件（如特定 RDMA 网卡/TEE 飞地）或受限私有数据而本机确实缺失时，**绝对禁止用大模型心算伪装成编译器或硬件输出**！必须立即报 `*_STATUS: BLOCKED`（或 `conclude-topic --early-reason MISSING_REQUIRED_HARDWARE`）并发帖 `@coordinator [escalate]` 列出缺失项清单。
