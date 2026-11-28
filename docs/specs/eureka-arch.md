# Eureka Research Swarm v1.0 技术架构与工程实施蓝图（Architecture Spec）

> **文档状态**：LOCKED FOR WAVE 2 IMPLEMENTATION  
> **架构师**：`@architect`（融合 `docs/specs/oss-research-synthesis.md` `#6` 与 `docs/specs/eureka-prd.md` `#7`）  
> **目标版本**：`v1.0.0`（基于 `antigravity-swarm-template v0.2.0` 底盘升级）  
> **运行约束**：Google Antigravity 2.0 Native `/swarm` · Node.js `>= 20.0.0` · **零外部 npm 运行时依赖** · Windows / Linux / macOS 全平台兼容

---

## 1. 架构分层、Design-It-Twice 关键决策与红旗审查

### 1.1 四层系统职责边界

```text
+-----------------------------------------------------------------------------------+
| Layer 4: Dynamic Role Extension Plane (role-foundry + forge-agent-cli.mjs)        |
|   - Reuse-before-forge gate; generates 60~90 line custom-skills/ext-<slug>/SKILL  |
|   - Atomically wires .eureka-research-swarm/ownership.json + @res-reviewer loop   |
+-----------------------------------------------------------------------------------+
| Layer 3: CS Scientific Orchestration & 14-Role SOP Plane (plugin/skills/ + rules) |
|   - Entry A/B/C routing, Lite/Standard/Full presets, CS 6-domain playbooks        |
|   - 1 Orchestrator Skill + 4 Reference Docs + 13 Crisp Role Skills (60~95 lines)  |
+-----------------------------------------------------------------------------------+
| Layer 2: Evolution Ledger, Budget & Stage 2 Cache Plane (research-ledger-cli.mjs) |
|   - budget.json (80% soft / 100% hard ceiling + SMOKE_TEST_PASSED gate)           |
|   - ledger.jsonl (AIDE/BFTS hypothesis DAG, debugDepth <= 3, 4 stop criteria)     |
|   - cache-index.json (SHA-256 config fingerprint dedup + 3-way fault retry)       |
+-----------------------------------------------------------------------------------+
| Layer 1: Zero-Trust Kernel Hook Engine (lib-swarm-scope / pre-tool / stop-gate)   |
|   - ~1ms fast-path coexistence skip for non-Eureka sessions                       |
|   - Hard Kernel Invariants BEFORE ownership.json + raw evidence immutability      |
|   - Multi-turn Stop Gate for 13 built-in roles, 3 legacy aliases & dynamic ext-*  |
+-----------------------------------------------------------------------------------+
| Layer 0: Google Antigravity 2.0 Native /swarm Runtime                             |
|   - swarm(add/status/model/kill/title), post_message, read_board, swarm_wait      |
+-----------------------------------------------------------------------------------+
```

### 1.2 Design-It-Twice 核心工程决策（Two Shapes Before One）

| 决策域 | 候选方案 A（浅层直觉方案 — 弃用） | 候选方案 B（深模块采用方案 — 锁定） | 选择理由（接口深度与防故障能力） |
| :--- | :--- | :--- | :--- |
| **1. 内核不变量 vs `ownership.json` 优先级** | 保持 `v0.2.0` 顺序：若 `ownership.json` 命中角色规则则直接返回，跳过 `BUILT_IN_INVARIANTS` | **Hard Kernel Invariants 前置**：先执行不可覆盖的内核级科研防作弊不变量，再叠加 `ownership.json` 细粒度白名单 | 防止规划角色写错 `ownership.json` 意外赋予 `@res-reviewer` 或 `@fw-reproducer` 修改实验数据/报告的权限，同时完美兼容 `Lite` 兼岗阵型 |
| **2. 研究状态存储模型** | 单一巨型 `.eureka-research-swarm/state.json` 存放权限、预算、演化树与缓存 | 按读写边界拆为四份正交文件：`ownership.json`、`budget.json`、`ledger.jsonl`（只追加）、`cache-index.json` | 遵循数据更新边界原则：`ledger.jsonl` 只追加零锁竞争；`budget` 与 `cache-index` 由各自子命令通过 `atomicWriteJson` 独立原子替换 |
| **3. 动态扩展角色 `ext-*` 存储与门禁接入** | 直接往全局安装目录 `~/.gemini/config/plugins/` 写新 Skill，手动改 `stop-gate.mjs` | 默认落盘工作区 `.eureka-research-swarm/custom-skills/ext-<slug>/SKILL.md`（可选 `--target plugin`），`lib-swarm-scope` 与 `stop-gate` 原生双正则识别 | 多项目完全隔离、不污染全局插件目录；无需改任何 JS 代码即可让新铸造的 `ext-<slug>` 自动获得 `PreToolUse` 沙箱锁与 `Stop` 物理产物门禁 |

### 1.3 现有 `v0.2.0` 底盘缺陷盘点与顺手根治项

1. **`README.md` PowerShell 双引号转义损坏（必须全量重写修复）**：
   - 第 1、27 行：`$(System.Collections.Hashtable.Repo)` / `$(System.Collections.Hashtable.Slug)` 插值泄漏；
   - 第 16、18 行：`[ ntigravity-swarm-template`（`\a` 被吞）、`Native 	asks[]`（`` `t `` 变成制表符 `\t`）；
   - 第 25、41、47、54、57、59 行：代码块三反引号 ```` ``` ```` 损坏为双反引号 ```` `` ````。
2. **`.gitignore` 遗留模板占位符**：第 5 行仍为 `.my-swarm/`，需升级为忽略 `.eureka-research-swarm/`、`.my-swarm/`、`work/`，并在 `scripts/scaffold.mjs` 中同步替换 `.gitignore` 内的 `.<currentSlug>/`。
3. **跨车道并行测试兼容性**：`tests/template-plugin.test.mjs` 第 319~321 行硬编码断言 `-planner`/`-producer`/`-verifier` 三个目录。Wave 2 改为动态扫描 `sourceRoot/plugin/skills/` 下所有子目录断言重命名成功，同时在 `stop-gate.mjs` 与 `lib-swarm-scope.mjs` 保留三组旧后缀别名，使单测在合并前与合并后 100% 全绿。

---

## 2. 插件目录拓扑与 14 角色 Skill 精确规格

### 2.1 仓库目标文件树

```text
antigravity-eureka-research-swarm/
├── package.json                                        # v1.0.0, Node >= 20, type: module
├── .gitignore                                          # 忽略 node_modules/, .eureka-research-swarm/, work/
├── ARCHITECTURE.md                                     # 架构规范（含双轨状态机、CLI 与多 Swarm 共存机制）
├── README.md                                           # 修复转义损坏并升级 v1.0 全自动 CS 科研文档
├── install.ps1 / install.sh / uninstall.ps1 / .sh      # 全局或 -Workspace 安装卸载脚本（保持兼容）
├── docs/specs/
│   ├── oss-research-synthesis.md                       # Wave 1 开源情报基线
│   ├── eureka-prd.md                                   # Wave 1 产品规格基线
│   └── eureka-arch.md                                  # 本技术架构蓝图
├── examples/
│   └── swarm-ownership.example.json                    # 14 角色 + ext-example 零撞名权属示例
├── plugin/
│   ├── plugin.json                                     # 官方白名单字段, version: "1.0.0", 3 条 suggestedPrompts
│   ├── hooks.json                                      # PreToolUse (write_file|edit_file) + Stop 扁平数组
│   ├── mcp_config.example.json                         # 10 个带 eureka-research-swarm- 前缀的 CS MCP 配置
│   ├── assets/logo.svg                                 # 现有方形透明底 SVG 图标
│   ├── rules/AGENTS.md                                 # 纯 Markdown (< 1 KB, 严禁 frontmatter), 严格领域触发
│   ├── hooks/
│   │   ├── lib-swarm-scope.mjs                         # 作用域短路 + 硬内核不变量 + 原始数据防篡改 + 分片回退
│   │   ├── pre-tool-write.mjs                          # PreToolUse 入口（透传 toolName 与 Append 标志）
│   │   ├── stop-gate.mjs                               # 13 角色 + 3 兼容别名 + ext-* 动态契约与物理产物门禁
│   │   ├── swarm-lock-cli.mjs                          # 会话级目录冻结与显式锁 CLI
│   │   ├── forge-agent-cli.mjs                         # 【新增】第 14 角色标准化铸造与原子权属注册 CLI
│   │   └── research-ledger-cli.mjs                     # 【新增】跨轮演化账本、预算门禁与 Stage 2 指纹缓存 CLI
│   └── skills/
│       ├── eureka-research-swarm/                      # 1. 总控技能（Coordinator Orchestrator）
│       │   ├── SKILL.md
│       │   └── references/
│       │       ├── brief-templates.md                  # 13+1 角色自包含派单模板（首行 [swarm:eureka-research-swarm]）
│       │       ├── cs-domain-playbooks.md              # CS 六大子领域方法、公平基线、红线与效度威胁矩阵
│       │       ├── mcp-guide.md                        # 带前缀学术/工程 MCP 与本地 CLI 武器映射表
│       │       └── presets-and-pipeline.md             # Lite/Standard/Full 兼岗表 + Stage 1/2 排队缓存容错协议
│       ├── eureka-research-swarm-lead/SKILL.md         # 2. 科研负责人 (res-lead)
│       ├── eureka-research-swarm-librarian/SKILL.md    # 3. 文献与资料研究员 (res-librarian)
│       ├── eureka-research-swarm-methodologist/SKILL.md# 4. 方法设计师 (res-methodologist)
│       ├── eureka-research-swarm-specialist/SKILL.md   # 5. 专项研究员 (res-specialist / -1..k)
│       ├── eureka-research-swarm-synthesizer/SKILL.md  # 6. 结果综合员 (res-synthesizer)
│       ├── eureka-research-swarm-reviewer/SKILL.md     # 7. 独立科学评审员 (res-reviewer)
│       ├── eureka-research-swarm-evolver/SKILL.md      # 8. 方法迭代员 (res-evolver)
│       ├── eureka-research-swarm-scheduler/SKILL.md    # 9. 资源调度员 (res-scheduler)
│       ├── eureka-research-swarm-arch/SKILL.md         # 10. 框架架构师 (fw-architect)
│       ├── eureka-research-swarm-dev/SKILL.md          # 11. 模块开发员 (fw-developer / -1..k)
│       ├── eureka-research-swarm-integrator/SKILL.md   # 12. 集成工程师 (fw-integrator)
│       ├── eureka-research-swarm-reproducer/SKILL.md   # 13. Clean-Room 复现官 (fw-reproducer)
│       └── eureka-research-swarm-foundry/SKILL.md      # 14. 标准角色铸造师 (role-foundry)
├── scripts/
│   ├── validate-plugin.mjs                             # 官方规范 + MCP 前缀 + 零撞名 + Skill 行数校验器
│   └── scaffold.mjs                                    # 动态多角色插件脚手架生成器
└── tests/
    ├── template-plugin.test.mjs                        # 底盘兼容与脚手架回归测试（13 用例，动态适配多技能）
    └── eureka-research.test.mjs                        # 【新增】Eureka 科研锁、动态契约、双 CLI 与状态机测试集
```

> **清理旧占位目录说明**：Wave 2 中 `Lane B` 创建上述 13 个标准角色子目录后，删除旧通用模板目录 `plugin/skills/eureka-research-swarm-{planner,producer,verifier}/`。`Lane A` 在内核代码 `lib-swarm-scope.mjs` 与 `stop-gate.mjs` 中永久保留 `planner`/`producer`/`verifier`/`auditor`/`lead-planner` 兼容映射。

### 2.2 总控技能与 4 份 Reference 文档规范

1. **`plugin/skills/eureka-research-swarm/SKILL.md`（建议 130~175 行）**：
   - **必含契约关键字（保障回归测试 Test 13 与官方体验）**：`open_board`、`action: "title"`、`3-Strike`、`Screenshot:`、`[swarm:eureka-research-swarm]`、`plan.json`、`swarm_monitor`。
   - **核心编排逻辑**：
     - Step 0：读取用户目标与预算参数，运行 `node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" init ...` 初始化 `.eureka-research-swarm/{budget.json,ledger.jsonl,cache-index.json}`。
     - Step 1：自动判定起点 **A（论文复核/延伸）/ B（模糊方向收敛）/ C（明确假说证据倒推）** 与阵型 **`Lite (3 Workers)` / `Standard (6~8 Workers)` / `Full (10~14+ Workers)`**。
     - Step 2：按阵型分波拉起角色，严格执行**双轨制循环**（同轮缺陷走 3-Strike 修复；`VERDICT: PASS` 后封存进 `ledger.jsonl`，由 `res-evolver` + `res-lead` + `res-scheduler` 判断四大停止判据决定自动触发下一轮 `R_{t+1}` 或转入 `CONCLUDE`）。
     - Step 3：一等公民交付守则（正结果、`COUNTEREXAMPLE_FOUND`、`NEGATIVE_RESULT_VERIFIED`、`INSUFFICIENT_EVIDENCE` 均合法，负向/反例/不足结论须具备五要素）。
2. **`references/brief-templates.md`**：提供全部 13 个 Worker 岗位 + `ext-<slug>` 动态岗位 + `monitor` 的即拷即用自包含派单模板；首行强制为 `[swarm:eureka-research-swarm]`，保留 `[escalate]` 与 `Screenshot:` 规范说明。
3. **`references/cs-domain-playbooks.md`**：固化 `theory-algo`、`systems-net`、`se-pl`、`ai-ml`、`sec-privacy`、`hci-empirical` 六大 CS 子领域的黄金证据标准、对照基线规范、反作弊红线（零 `sorry`/`admit`、`p99` 尾延迟与预热隔离、时间戳防穿越、算力调平多随机种子、断网沙盒 PoC 与自适应攻击、效应量 + 禁 LLM 伪装人类受试者）与四大效度威胁检查表。
4. **`references/mcp-guide.md`**：列出 10 个 `eureka-research-swarm-*` MCP Server 与本地 CLI 工具链按角色绑定矩阵，以及外部工具未配置时的降级准则。
5. **`references/presets-and-pipeline.md`**：给出 `Lite / Standard / Full` 三档阵型的兼岗映射表、各阵型对应的标准 `.eureka-research-swarm/ownership.json` 模板（死守 `res-reviewer` 与 `fw-reproducer` 绝不兼任铁律），以及 Stage 1 单路线自动续轮与 Stage 2 冒烟准入优先级队列、SHA-256 缓存命中复用、三类故障分流重试协议。

### 2.3 13 个岗位 `SKILL.md` 统一精炼模板（严格 60~95 行 / 文件）

每个岗位 `plugin/skills/eureka-research-swarm-<suffix>/SKILL.md` 必须满足：
- **YAML Frontmatter**：`name` 与目录名完全一致（`eureka-research-swarm-<suffix>`），`description` 单行或 `>-` 折叠字符串清晰描述职责。
- **零个人路径硬编码**：插件内一律使用 `$PLUGIN_ROOT`、相对路径 `work/...` 与 `.eureka-research-swarm/...`。
- **行数硬约束**：**`60 <= 行数 <= 95`**（`validate-plugin.mjs` 将对此区间做校验，杜绝臃肿废话与空壳文件）。
- **固定五段式正文结构**：
  1. `# <skill-name>（<角色中文名> · @<roster-name>）`：一句话定位 + 兼岗说明（若适用 `Lite`）。
  2. `## 1. 读写边界与零信任铁律`：明确只读输入路径、`allow` 独占写目录、`deny` 禁写目录与反作弊红线。
  3. `## 2. 标准作业流程（SOP）`：3~5 步高密度可执行动作（含对应 CLI 调用命令或 CS 方法技巧）。
  4. `## 3. 异常处理与协同交接`：缺前置条件报 `BLOCKED`、同轮返工不超 `3-Strike`、看板交接只传「路径 + 3~5 行摘要 + `#seq`」。
  5. `## 4. Stop 门禁交付自检（必填状态码）`：精确列出 `stop-gate.mjs` 正则校验的状态行与落盘产物要求。

---

## 3. 零信任 Hook 引擎与防作弊不变量升级（`plugin/hooks/`）

### 3.1 `plugin/hooks/pre-tool-write.mjs` 接口微调

在现有 `PreToolUse` 处理逻辑中，从 `payload.toolCall` 提取工具名与追加标志传入 `checkSwarmOwnership`：

```js
const toolName = String(payload?.toolCall?.name || '');
const appendMode = Boolean(payload?.toolCall?.args?.Append);
const res = checkSwarmOwnership({ conversationId, transcriptPath, filePath, cwd, toolName, appendMode });
```

### 3.2 `plugin/hooks/lib-swarm-scope.mjs` 精确升级规格

#### A. 新增共享导出函数 `atomicWriteJson(targetPath, data)`
供 `forge-agent-cli.mjs` 与 `research-ledger-cli.mjs` 共用，跨平台安全落盘 JSON：
```js
export function atomicWriteJson(targetPath, data) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
  const serialized = JSON.stringify(data, null, 2) + '\n';
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch {
    fs.copyFileSync(tmpPath, targetPath);
    try { fs.unlinkSync(tmpPath); } catch { /* ignore */ }
  }
}
```

#### B. 扩展 `transcriptMatchesThisPlugin(head, slug)`
除匹配 `[swarm:<slug>]` 和 `[/\\]skills[/\\]<slug>(?:-[a-z0-9-]+)?[/\\]SKILL\.md` 外，新增匹配工作区自定义扩展技能路径：
```js
const customSkillRe = new RegExp(`\\.${escaped}[/\\\\]custom-skills[/\\\\]ext-[a-z0-9-]+[/\\\\]SKILL\\.md`, 'i');
if (customSkillRe.test(head)) return true;
```

#### C. 升级 `BUILT_IN_INVARIANTS` 与内核硬校验顺序
在 `checkSwarmOwnership` 中，当确认会话归属本插件且识别出 Worker `role`（`baseRole = baseShardRole(role)`，自动把 `res-specialist-2` -> `res-specialist`、`fw-developer-3` -> `fw-developer`、`ext-lean-prover-1` -> `ext-lean-prover`）后，**先执行内核不变量，再执行 `ownership.json` 白名单**：

| 不变量名称 | 命中角色（`role` / `baseRole`） | 内核硬拦截规则（不可被 `ownership.json` 覆盖） | 拒绝消息前缀（兼容既有测试断言） |
| :--- | :--- | :--- | :--- |
| `verifier-no-deliverable-edits` | `res-reviewer`, `auditor`, `*-reviewer`, `*-auditor`, `*-verifier` | **仅允许写入 `work/reviews/**`**（硬拦截 `work/deliverables/**`, `work/drafts/**`, `work/experiments/**`, `work/framework/**`, `work/extensions/**`, `work/plan/**`, `work/literature/**`, `work/repro-reports/**`, `.${slug}/**`） | `Zero-Trust Verifier Guard: "@${role}" is an independent verifier/reviewer and cannot edit "${filePath}"...` *(保留 `Zero-Trust Verifier Guard` 以兼容 Test 4)* |
| `reproducer-cleanroom-isolation` | `fw-reproducer`, `*-reproducer` | **仅允许写入 `work/repro-reports/**`**（硬拦截 `work/framework/**`, `work/experiments/**`, `work/deliverables/**`, `work/drafts/**`, `work/extensions/**`, `work/reviews/**`, `work/plan/**`, `.${slug}/**`） | `Zero-Trust Reproducer Guard: "@${role}" is a clean-room reproducer and cannot modify "${filePath}". Write reproduction reports under work/repro-reports/ only.` |
| `planner-lead-no-raw-or-deliverable-edits` | `res-lead`, `res-methodologist`, `res-scheduler`, `lead-planner`, `*-planner` | 硬拦截 `work/experiments/**`, `work/deliverables/**`, `work/drafts/**`, `work/reviews/**`, `work/repro-reports/**` *(注：`res-lead` 在 Lite 模式下可合法写 `work/plan/**`、`work/literature/**` 与 `.${slug}/**`)* | `Zero-Trust Planner/Lead Guard: "@${role}" cannot directly edit raw experiments or final deliverables ("${filePath}").` |
| `raw-experiment-immutability-guard` | 全体 Worker | 1) 若 `baseRole !== 'res-specialist'`：硬拦截一切对 `work/experiments/**/raw/**` 的写入；<br>2) 若 `baseRole === 'res-specialist'`：当目标匹配 `work/experiments/**/raw/**` 且磁盘上该文件**已存在且大小 > 0** 时，若 `toolName === 'edit_file'` 或 `!appendMode`，立即拒绝覆写（只允许新建文件或 `Append: true` 追加日志）！ | `Zero-Trust Raw Evidence Guard: Raw experimental record "${filePath}" is immutable once written.` |
| `ext-role-mandatory-sandbox` | `baseRole.startsWith('ext-')` | 1) 硬拦截 `.${slug}/**`, `work/reviews/**`, `work/repro-reports/**`, `work/experiments/**/raw/**`, `work/deliverables/**`；<br>2) **强制 `ownership.json` 注册校验**：若工作区不存在 `ownership.json` 或其中未定义该 `role` / `baseRole` 的规则，**直接 Fail-Closed 拒绝写入**，提示由 `@role-foundry` 运行 `forge-agent-cli.mjs` 注册！ | `Zero-Trust Extension Guard: Dynamic role "@${role}" is unregistered in ownership.json or outside its sandbox.` |

---

### 3.3 `plugin/hooks/stop-gate.mjs` 全角色与动态 `ext-*` 契约规格

#### A. 双路径技能识别（支持内置 13 角色 + 3 兼容别名 + 动态 `ext-*`）
扫描完整会话历史 `steps` 时同时匹配以下两类 `read_file` 路径：
1. **插件内置角色技能**：
   `[/\\]skills[/\\](${escapeRegExp(slug)}-([a-z0-9-]+))[/\\]SKILL\.md$`
   - 若后缀本身以 `ext-` 开头（通过 `--target plugin` 铸造的插件级扩展技能，如 `eureka-research-swarm-ext-lean-prover`），归入动态扩展契约（`extRoleName = suffix`）。
   - 否则按 `ROLE_CONTRACTS[suffix]` 查找契约。
2. **工作区动态铸造技能（`role-foundry` 默认输出）**：
   `\.${escapeRegExp(slug)}[/\\]custom-skills[/\\](ext-[a-z0-9][a-z0-9-]{1,19})[/\\]SKILL\.md$`
   - 识别后设 `loadedSkill = m[1].toLowerCase()`，绑定动态扩展契约 `buildExtRoleContract(loadedSkill)`！

#### B. 完整 `ROLE_CONTRACTS` 状态码与磁盘防幻觉校验表

> 全局免拦安全阀保持不变：`continuationActive === true`、`terminationReason !== 'NO_TOOL_CALL'`、`fullyIdle === false`、本轮调用了 `ask_question` 或 `swarm_wait`、末句以 `?`/`？` 结尾，或正文/看板消息含 `NEEDS_INPUT` / `STATUS:\s*BLOCKED` / `\[escalate\]` 时立即返回 `{}`。每个 `(lastWakeIdx, loadedSkill)` 组合最多拦截续跑 **1 次**。

| `roleSuffix` | 对应角色 | 必填状态码正则（`case-insensitive`，匹配 `PLANNER_RESPONSE` + `post_message`） | 磁盘非空防幻觉校验（仅当 `ctx.hasExplicitCwd && 状态非跳过态` 时执行） |
| :--- | :--- | :--- | :--- |
| `lead` | `res-lead` | `/(?:LEAD_STATUS\|PLAN_STATUS):\s*(READY\|CONCLUDE\|NEEDS_INPUT)/i` | 若为 `READY`：校验 `ownershipFilePath(cwd)` 存在 **且** `hasNonEmptyFileIn(work/plan)`；若为 `CONCLUDE`：校验 `hasNonEmptyFileIn(work/plan)` 或 `.${slug}/ledger.jsonl` 存在 |
| `librarian` | `res-librarian` | `/LIT_STATUS:\s*(READY\|BLOCKED)/i` | `hasNonEmptyFileIn(work/literature)` |
| `methodologist` | `res-methodologist` | `/METHOD_STATUS:\s*(READY\|BLOCKED)/i` | `hasNonEmptyFileIn(work/plan)` |
| `specialist` | `res-specialist` | `/(?:EXPERIMENT_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `hasNonEmptyFileIn(work/experiments) \|\| hasNonEmptyFileIn(work/deliverables)` *(兼顾 Lite 阵型)* |
| `synthesizer` | `res-synthesizer` | `/(?:SYNTHESIS_STATUS\|DELIVERABLE_STATUS):\s*(READY_FOR_REVIEW\|READY_FOR_AUDIT\|REVISED\|BLOCKED)/i` | `hasNonEmptyFileIn(work/deliverables) \|\| hasNonEmptyFileIn(work/drafts)` |
| `reviewer` | `res-reviewer` | `/(?:RES_REVIEW_)?VERDICT:\s*(PASS\|REVISE\|NEEDS_MORE_EVIDENCE\|REWORK_IMPL\|DOWNGRADE_CLAIM)/i` | `hasNonEmptyFileIn(work/reviews)` |
| `evolver` | `res-evolver` | `/(?:RES_)?EVOLVE_DECISION:\s*(KEEP\|MODIFY\|BRANCH\|PRUNE\|CONCLUDE)/i` | `hasNonEmptyFile(path.join(cwd, '.' + slug, 'ledger.jsonl')) \|\| hasNonEmptyFileIn(work/plan/evolution)` |
| `scheduler` | `res-scheduler` | `/SCHEDULE_STATUS:\s*(APPROVED\|QUEUED\|CACHE_HIT\|BUDGET_EXHAUSTED\|BLOCKED)/i` | `fs.existsSync(path.join(cwd, '.' + slug, 'budget.json'))` |
| `arch` | `fw-architect` | `/ARCH_STATUS:\s*(READY\|BLOCKED)/i` | `hasNonEmptyFileIn(work/plan/framework) \|\| hasNonEmptyFileIn(work/framework)` |
| `dev` | `fw-developer` | `/DEV_STATUS:\s*(READY_FOR_INTEGRATION\|REVISED\|BLOCKED)/i` | `hasNonEmptyFileIn(work/framework)` |
| `integrator` | `fw-integrator` | `/INTEGRATION_STATUS:\s*(PIPELINE_READY\|REVISED\|BLOCKED)/i` | `hasNonEmptyFileIn(work/framework)` |
| `reproducer` | `fw-reproducer` | `/REPRO_VERDICT:\s*(REPRODUCIBLE\|NON_REPRODUCIBLE)/i` | `hasNonEmptyFileIn(work/repro-reports)` |
| `foundry` | `role-foundry` | `/FOUNDRY_STATUS:\s*(FORGED\|REUSED_EXISTING\|BLOCKED)/i` | 若为 `FORGED`：`fs.existsSync(ownershipFilePath(cwd))` **且** (`hasNonEmptyFileIn(.${slug}/custom-skills)` 或插件 `skills/` 存在 `*-ext-*`)；若为 `REUSED_EXISTING`：直接放行 |
| **`ext-*` (动态)** | `ext-<slug>` | `/EXT_DELIVERABLE_STATUS:\s*(READY_FOR_REVIEW\|READY\|REVISED\|BLOCKED)/i` | 校验 `hasNonEmptyFileIn(path.join(cwd, 'work', 'extensions', extRoleName))`（若该目录为空，回退检查 `ownership.json` 中 `extRoleName.allow` 声明的首个目录非空） |
| `planner` / `producer` / `verifier` | *底盘向后兼容* | 100% 保持 `v0.2.0` 原有正则与磁盘检查逻辑不变 | 100% 保持 `v0.2.0` 原有逻辑不变 |

---

## 4. 两大新增零依赖原生 CLI 工具设计（`plugin/hooks/`）

### 4.1 CLI #1：`plugin/hooks/forge-agent-cli.mjs`（赋能第 14 角色 `role-foundry`）

#### A. 模块导出 API（供测试集直接 import 验证）
- `validateExtRoleName(rawName)` -> `{ ok: boolean, roleName: string, slugPart: string, error?: string }`
- `checkRoleReuse({ capability, hasUniqueToolchain = false, hasDistinctArtifact = false })` -> `{ decision: 'REUSE_EXISTING' | 'FORGE_ELIGIBLE', suggestedRole?: string, reason: string }`
- `forgeAgent(options)` -> `{ ok: boolean, roleName, skillPath, ownershipPath, specPath, outputDir, allow, deny, brief }`
- `listForgedAgents({ cwd })` -> `Array<{ roleName, skillPath, registeredInOwnership: boolean, allow: string[] }>`
- `validateForgedAgent({ roleName, cwd })` -> `{ ok: boolean, errors: string[], lineCount: number }`

#### B. 命令行子命令与参数契约

```bash
# 1. 反膨胀复用预检（Reuse-Before-Forge Gate）
node "$PLUGIN_ROOT/hooks/forge-agent-cli.mjs" check-reuse \
  --capability "检索对比 5 篇分布式一致性论文" \
  [--unique-toolchain] [--distinct-artifact] [--json]
# -> 若无需独立工具链与专属隔离目录，输出 REUSE_EXISTING (suggestedRole: res-librarian / res-specialist) 并返回 exit 3

# 2. 一键原子铸造标准化扩展角色
node "$PLUGIN_ROOT/hooks/forge-agent-cli.mjs" forge \
  --name ext-lean-prover \
  --title "Lean 4 Formal Proof Specialist" \
  --goal "Mechanize key lemmas in Lean 4 with zero sorry/admit axioms" \
  --inputs "work/plan/problem-sheet.md,work/plan/method-protocol.md" \
  [--output-dir "work/extensions/ext-lean-prover"] \
  [--mcps "eureka-research-swarm-lean-lsp,eureka-research-swarm-arxiv"] \
  [--tools "lean,lake"] \
  [--rubric "All proof files compile via lake build with 0 sorry/admit; counterexamples logged if unprovable"] \
  [--needs-reproducer] \
  [--target workspace|plugin] \
  [--cwd <workspace-dir>] \
  [--json]

# 3. 列出与核验已铸造角色
node "$PLUGIN_ROOT/hooks/forge-agent-cli.mjs" list [--cwd <dir>] [--json]
node "$PLUGIN_ROOT/hooks/forge-agent-cli.mjs" validate --name ext-lean-prover [--cwd <dir>] [--json]
```

#### C. 七项硬校验与原子落盘规则
1. **防撞名强校验**：
   - 若输入匹配 `/^(pm-|qa-|reviewer|coordinator|all|narrator|monitor|res-|fw-|role-foundry)/i` 或 `ext-(pm|qa|reviewer|coordinator)`，立即报错退出（`exit 2`，`COLLISION_OR_RESERVED_ROLE_NAME`）。
   - 角色名必须严格满足 `/^ext-[a-z0-9][a-z0-9-]{1,19}$/` 且不以 `-` 结尾（总长 `6..23` 字符，满足 Antigravity `/swarm` `<= 24` 字符硬限制）。
2. **MCP 命名空间强校验**：`--mcps` 传入的每个非空服务名必须以 `${pluginSlug()}-` 开头，否则拒绝生成（`exit 2`，`UNPREFIXED_MCP_NAME`）。
3. **沙箱路径校验与强制黑名单合并**：
   - 默认输出沙箱 `work/extensions/<roleName>`；严禁将 `--output-dir` 指向 `work/reviews`、`work/repro-reports`、`work/deliverables`、`work/experiments` 或 `.${slug}`。
   - 自动强制并入不可删减的 `deny` 数组：
     `["work/reviews/**", "work/repro-reports/**", "work/experiments/**/raw/**", "work/deliverables/**", ".<slug>/**"]`。
4. **标准 65~85 行 `SKILL.md` 生成**：
   - `--target workspace`（默认）：写入 `<cwd>/.<slug>/custom-skills/<roleName>/SKILL.md`（frontmatter `name: <roleName>`）。
   - `--target plugin`：写入 `<pluginRoot>/skills/<slug>-<roleName>/SKILL.md`（frontmatter `name: <slug>-<roleName>`，100% 通过 `npm run validate`）。
   - 模板固定约 `72` 行（严格落在 `60..90` 行区间），包含：YAML frontmatter、职责与只读输入、独占输出目录、工具/MCP 与缺失时 `EXT_DELIVERABLE_STATUS: BLOCKED` 降级规则、认识论诚实守则、客观验收量表、以及必填 `EXT_DELIVERABLE_STATUS: READY_FOR_REVIEW | REVISED | BLOCKED` 自检清单。
5. **原子更新 `.<slug>/ownership.json`**：读取现有 `ownership.json`（若存在但 JSON 损坏则 Fail-Closed 报错退出，绝不静默覆盖），注入 `map[roleName] = { allow: [`${outputDir}/**`], deny }`，调用 `atomicWriteJson` 原子写入。
6. **铸造规格留档**：同步写入 `<cwd>/work/plan/foundry/<roleName>-spec.md`，留存铸造理由、权限与验收契约供审计。
7. **输出自包含派单 `brief`**：首行固定为 `[swarm:${slug}] 你是本次科研任务的特种扩展角色（${roleName}：${title}）。`，明确指示先 `read_file` 阅读生成的 `SKILL.md`，完工后强制发帖 `@res-reviewer`（若传了 `--needs-reproducer` 则同时 `@fw-reproducer`）提审，彻底杜绝绕过零信任审查的“特权 Agent”。

---

### 4.2 CLI #2：`plugin/hooks/research-ledger-cli.mjs`（跨轮演化、预算门禁与 Stage 2 指纹复用）

#### A. 三份受管状态文件的精确 Schema（位于 `<cwd>/.eureka-research-swarm/`）

1. **`budget.json`（资源配额、冒烟准入与收敛参数）**：
```json
{
  "schemaVersion": 1,
  "plugin": "eureka-research-swarm",
  "entryType": "C",
  "preset": "standard",
  "limits": {
    "maxRounds": 5,
    "maxGpuHours": 8,
    "maxWallMinutes": 240,
    "maxApiUsd": 20,
    "maxTokens": 2000000
  },
  "consumed": {
    "rounds": 1,
    "gpuHours": 0.5,
    "wallMinutes": 18,
    "apiUsd": 1.25,
    "tokens": 85000
  },
  "convergence": {
    "minSignificantDelta": 0.005,
    "diminishingReturnsLimit": 2
  },
  "smokeGates": {
    "1:baseline": { "passed": true, "artifact": "work/experiments/runs/r1-baseline/raw/smoke.json", "updatedAt": "2026-11-29T02:00:00.000Z" }
  },
  "updatedAt": "2026-11-29T02:10:00.000Z"
}
```

2. **`ledger.jsonl`（每行一条不可变演化记录，构成 AIDE/BFTS 假设演化有向树）**：
```json
{
  "entryId": "R1-baseline",
  "round": 1,
  "parentId": null,
  "routeId": "main",
  "csDomain": "systems-net",
  "hypothesis": "Lock-free ring buffer reduces p99 tail latency by >=15% under YCSB-A",
  "atomicChange": "Baseline mutex queue lock measurement after 30s warmup",
  "configFingerprint": "sha256:9f86d081...",
  "smokePassed": true,
  "metrics": { "p50_us": 42.1, "p99_us": 310.4, "throughput_ops": 185000 },
  "deltaFromParent": 0,
  "outcomeType": "POSITIVE",
  "reviewVerdict": "PASS",
  "evolveDecision": "KEEP",
  "debugDepth": 0,
  "evidencePaths": ["work/experiments/runs/r1-baseline/raw/ycsb.json"],
  "timestamp": "2026-11-29T02:15:00.000Z"
}
```
- 枚举约束：
  - `outcomeType`: `'POSITIVE' | 'NEGATIVE' | 'COUNTEREXAMPLE' | 'INSUFFICIENT_EVIDENCE' | 'IMPL_ERROR' | 'TRANSIENT_INFRA'`
  - `reviewVerdict`: `'PASS' | 'REVISE'`（**状态机硬护栏**：当 `outcomeType` 为 `'IMPL_ERROR'` 或 `'TRANSIENT_INFRA'` 时，若传入 `reviewVerdict === 'PASS'`，`appendLedgerEntry` 直接抛错拒绝写入，防止把工程崩溃当成科学结论记账！）
  - `evolveDecision`: `'DRAFT' | 'DEBUG' | 'KEEP' | 'MODIFY' | 'BRANCH' | 'PRUNE' | 'CONCLUDE'`

3. **`cache-index.json`（Stage 2 配置指纹去重与三分类容错重试索引）**：
```json
{
  "schemaVersion": 1,
  "entries": {
    "sha256:9f86d081...": {
      "fingerprint": "sha256:9f86d081...",
      "normalizedSpec": {
        "codeHash": "a1b2c3d",
        "datasetVersion": "ycsb-v1",
        "methodParams": { "batchSize": 64, "threads": 8 },
        "envSpec": "linux-x64-release",
        "seed": "42"
      },
      "status": "VALID",
      "artifactDir": "work/experiments/runs/r1-baseline/raw",
      "metrics": { "p99_us": 310.4 },
      "createdRound": 1,
      "hitCount": 2,
      "transientRetries": 0,
      "maxTransientRetries": 2,
      "lastError": null,
      "updatedAt": "2026-11-29T02:16:00.000Z"
    }
  }
}
```

#### B. 命令行子命令与核心算法契约

```bash
# 1. 初始化工作区控制面文件
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" init \
  [--entry A|B|C] [--preset lite|standard|full] \
  [--max-rounds 5] [--max-gpu-hours 8] [--max-wall-minutes 240] \
  [--max-api-usd 20] [--max-tokens 2000000] \
  [--min-delta 0.005] [--diminishing-limit 2] [--cwd <dir>] [--json]

# 2. 预算状态查询与扣减告警（计算各维度最高使用率 maxRatio）
#    maxRatio < 0.80 -> status: "OK"
#    0.80 <= maxRatio < 1.00 -> status: "SOFT_WARN_80"（建议收窄分叉转入消融/收尾）
#    maxRatio >= 1.00 -> status: "BUDGET_EXHAUSTED"（硬熔断：禁止新开全量实验轮次）
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" budget status [--cwd <dir>] [--json]
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" budget consume \
  [--rounds 1] [--gpu-hours 0.5] [--wall-minutes 15] [--api-usd 1.2] [--tokens 50000] [--cwd <dir>] [--json]

# 3. 最小冒烟门禁登记与全量配额准入签核（ARIS Smoke-Test Gate）
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" smoke-gate \
  --round 1 --route main --passed true --artifact "work/experiments/runs/r1/raw/smoke.json" [--cwd <dir>]
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" schedule-approve \
  --round 1 --route main [--fingerprint <sha>] [--cwd <dir>] [--json]
# -> 校验顺序：(1) 若传了 fingerprint 且命中磁盘有效缓存 -> 返回 SCHEDULE_STATUS: CACHE_HIT；
#             (2) 若 budget 已达 100% -> 返回 SCHEDULE_STATUS: BUDGET_EXHAUSTED；
#             (3) 若该 round:route 未登记 smokePassed=true 或冒烟产物文件不存在 -> 拒绝批全量算力 (SMOKE_GATE_REQUIRED, exit 3)；
#             (4) 全部通过 -> 返回 SCHEDULE_STATUS: APPROVED！

# 4. 追加跨轮演化账本节点（强制校验 AIDE debugDepth <= 3 与禁止 IMPL_ERROR 伪装 PASS）
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" ledger append \
  --id "R2-ringbuf" --round 2 --parent "R1-baseline" --route "main" --domain "systems-net" \
  --hypothesis "..." --change "..." \
  --outcome POSITIVE --verdict PASS --decision KEEP \
  [--metrics '{"p99_us":240.2}'] [--delta 0.226] \
  [--fingerprint "sha256:..."] [--evidence "work/experiments/runs/r2/raw/ycsb.json"] [--cwd <dir>] [--json]

# 5. 导出跨轮精炼快照与四大自动停止判据评估（免除长上下文口头传话）
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" ledger summary [--cwd <dir>] [--format markdown|json]

# 6. Stage 2 配置指纹计算、缓存复用与三分类故障路由
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" cache fingerprint \
  --code-hash "a1b2c3d" --dataset "ycsb-v1" --method '{"batchSize":64,"threads":8}' [--env "linux-x64"] [--seed "42"]
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" cache lookup --fingerprint "sha256:..." [--cwd <dir>] [--json]
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" cache record-success \
  --fingerprint "sha256:..." --artifact-dir "work/experiments/runs/r1/raw" [--metrics '{}'] [--round 1] [--cwd <dir>]
node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs" cache record-failure \
  --fingerprint "sha256:..." --failure-kind <TRANSIENT|IMPL_BUG|SCIENTIFIC_NEGATIVE> \
  [--error "CUDA OOM"] [--max-retries 2] [--cwd <dir>] [--json]
```

#### C. 关键确定性算法细节
1. **规范化配置指纹（Canonical Fingerprint）**：使用 `node:crypto` 的 `createHash('sha256')` 对 `{ codeHash, datasetVersion, methodParams, envSpec, seed }` 做递归字典序 Key 排序序列化（确保 `'{"a":1,"b":2}'` 与 `'{"b":2,"a":1}'` 生成完全一致的 `"sha256:<hex>"`）。
2. **缓存防悬空校验（Anti-Stale Disk Check）**：`cache lookup` 命中 `status === 'VALID'` 条目时，实时调用 `hasNonEmptyFileIn(path.resolve(cwd, entry.artifactDir))`；若原始产物目录已被外部删除或为空，自动将该条目降级为 `STALE_MISSING` 并返回 `{ hit: false, reason: 'STALE_ARTIFACT_MISSING' }`，绝不引用幽灵数据。
3. **Stage 2 三分类故障重试状态机（`cache record-failure`）**：
   - `TRANSIENT`（OOM、API 429/超时、端口冲突）：累加 `transientRetries`；若 `transientRetries <= maxRetries`（默认 `2`）且 `budget` 未耗尽，返回 `{ action: 'RETRY_ALLOWED', transientRetries, backoffMs: 1000 * 2 ** (transientRetries - 1) }`；超限返回 `{ action: 'RETRY_EXHAUSTED_ESCALATE' }`。
   - `IMPL_BUG`（确定性代码/证明错误）：`0` 次基础设施自动重跑，直接返回 `{ action: 'ROUTE_TO_3_STRIKE_FIX' }`。
   - `SCIENTIFIC_NEGATIVE`（实现无误但假说不成立/发现反例）：`0` 次重跑，直接返回 `{ action: 'SEAL_AS_VALID_EVIDENCE' }`（严禁把负结果当故障刷重试）。
4. **四大自动停止判据判定器（`summarizeLedger` 内置）**：
   - `CONCLUDE_DECISION_RECORDED`：最新节点显式记录 `evolveDecision === 'CONCLUDE'`；
   - `DIMINISHING_RETURNS`：同一主路线连续 `>= diminishingReturnsLimit`（默认 `2`）个 `VERDICT: PASS` 的演进节点满足 `Math.abs(deltaFromParent) < minSignificantDelta` 且无待探 `BRANCH`/`DRAFT` 节点；
   - `BUDGET_CEILING_REACHED`：`budget` 状态为 `BUDGET_EXHAUSTED`；
   - 一旦任一触发，`summary.shouldConclude = true` 并列出 `triggeredCriteria[]`，供 `coordinator` 与 `res-lead` 立即收尾转交 `res-synthesizer`。

---

## 5. 双轨制状态矩阵与故障模式核查（Verified State Matrix）

### 5.1 `outcomeType × gateVerdict` 24 格全覆盖状态矩阵（经 `gstack-state-matrix` 结构核验）

| 结果类型 (`outcomeType`) | `REVISE` (同轮打回, Strike < 3) | `ESCALATE_3_STRIKE` (满 3 轮未决) | `PASS_CONTINUE` (通过且继续下一轮) | `PASS_CONCLUDE` (通过且触发停止判据) |
| :--- | :--- | :--- | :--- | :--- |
| **`POSITIVE`** | 轨道一：补齐漏测对照/修图表误差，不写账本 | 轨道一熔断：`@coordinator [escalate]` | 封存 `raw/` -> 账本记 `KEEP/BRANCH` -> 启动 `R_{t+1}` | 账本记 `CONCLUDE` -> `@res-synthesizer` 正向交付 |
| **`NEGATIVE`** | 轨道一：补测基线公平性（严禁逼改口径凑正结果） | 轨道一熔断：方法学争议升级总控 | 封存有效负结果 -> 账本记 `MODIFY/PRUNE` -> 启动 `R_{t+1}` | 一等公民交付：`NEGATIVE_RESULT_VERIFIED`（含五要素） |
| **`COUNTEREXAMPLE`** | 轨道一：核实反例最小性与前提满足性 | 轨道一熔断：定理前提边界争议升级 | 封存可验反例 -> 收窄原命题假设切入 `R_{t+1}` | 一等公民交付：`COUNTEREXAMPLE_FOUND`（含一键复验实例） |
| **`INSUFFICIENT_EVIDENCE`** | 轨道一：`NEEDS_MORE_EVIDENCE` 定向补跑最小实验 | 轨道一熔断：缺外部私有凭据/数据升级人类或收尾 | 账本记 `MODIFY` 升级可观测实验方案 -> `R_{t+1}` | 一等公民交付：`INSUFFICIENT_EVIDENCE`（含补证清单） |
| **`IMPL_ERROR`** | 轨道一：`DEBUG` 修复代码/证明 `sorry`（`debugDepth <= 3`） | 冻结故障分支（`debugDepth > 3`）-> 升级或剪枝 | **内核硬拦截（FORBIDDEN）**：工程错误严禁记 `PASS` | **内核硬拦截（FORBIDDEN）**：严禁伪装成科学结论结题 |
| **`TRANSIENT_INFRA`** | Stage 2 预算内指数退避重试（`<= 2` 次） | 重试耗尽 -> `@coordinator [escalate]` | **内核硬拦截（FORBIDDEN）**：崩溃运行未重跑严禁 `PASS` | 若预算同时耗尽 -> 诚实降级交付 `INSUFFICIENT_EVIDENCE` |

### 5.2 生产级故障模式与防护闭环（Failure Modes — Zero Silent Failures）

| 新增路径 / 组件 | 真实生产故障场景 | 防护与恢复机制 | 用户/总控可见信号 | 覆盖测试 |
| :--- | :--- | :--- | :--- | :--- |
| `lib-swarm-scope` 原始记录锁 | Worker 试图用 `edit_file` 修改历史 `raw/ycsb.json` 掩盖退化 | 内核检测文件非空已存在且非 `Append`，硬拒绝写入 | `[eureka-research-swarm-lock] Zero-Trust Raw Evidence Guard` | `T15` |
| `forge-agent-cli` 并发/损坏写锁 | `ownership.json` 已被手写损坏，此时铸造新角色 | 先 `JSON.parse` 校验，损坏则拒绝覆写并返回非零码；正常时 `tmp + rename` 原子替换 | 明确报错 `CORRUPT_OWNERSHIP_MANIFEST`（绝不静默清空旧规则） | `T20` |
| `stop-gate` 动态角色核验 | `ext-figure-stylist` 口头声称画完了图但未写盘即结束回合 | 识别 `custom-skills/ext-figure-stylist/SKILL.md`，查 `work/extensions/ext-figure-stylist/` 为空，触发单次续跑补写 | `DELIVERY_CONTRACT_UNMET (ext-figure-stylist)` | `T18` |
| `research-ledger` 悬空缓存 | Stage 2 `cache-index.json` 显示 `VALID`，但 `work/experiments/...` 被清理 | `lookupCache` 检查物理目录非空，缺失则自动标 `STALE_MISSING` 触发重跑 | `{ "hit": false, "reason": "STALE_ARTIFACT_MISSING" }` | `T25` |

---

## 6. CS 全领域 MCP 参考配置（`plugin/mcp_config.example.json`）

`Lane B` 将 `plugin/mcp_config.example.json` 更新为以下零个人路径硬编码、100% 带 `eureka-research-swarm-` 前缀的 10 服务配置模板（同时 `Lane A` 在 `scripts/validate-plugin.mjs` 中对 `mcp_config.example.json` 增加同等的 `${pluginName}-` 前缀校验）：

```json
{
  "_comment": "Copy needed entries to plugin/mcp_config.json. EVERY server key MUST start with 'eureka-research-swarm-' because Antigravity MCP server names share a global namespace across all enabled plugins.",
  "mcpServers": {
    "eureka-research-swarm-arxiv": {
      "command": "uvx",
      "args": ["arxiv-mcp-server", "--storage-path", ".eureka-research-swarm/papers"]
    },
    "eureka-research-swarm-semantic-scholar": {
      "command": "uvx",
      "args": ["semantic-scholar-mcp"],
      "env": {
        "SEMANTIC_SCHOLAR_API_KEY": "${SEMANTIC_SCHOLAR_API_KEY}"
      }
    },
    "eureka-research-swarm-openalex": {
      "command": "npx",
      "args": ["-y", "@cyanheads/openalex-mcp-server"]
    },
    "eureka-research-swarm-dblp-crossref": {
      "command": "npx",
      "args": ["-y", "@cyanheads/crossref-mcp-server"]
    },
    "eureka-research-swarm-zotero": {
      "command": "npx",
      "args": ["-y", "mcp-zotero"]
    },
    "eureka-research-swarm-github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_PERSONAL_ACCESS_TOKEN}"
      }
    },
    "eureka-research-swarm-lean-lsp": {
      "command": "uvx",
      "args": ["lean-lsp-mcp"]
    },
    "eureka-research-swarm-smt-solver": {
      "command": "uvx",
      "args": ["mcp-solver"]
    },
    "eureka-research-swarm-semgrep": {
      "command": "uvx",
      "args": ["semgrep-mcp"]
    },
    "eureka-research-swarm-playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp"]
    }
  }
}
```

---

## 7. 自动化验证与测试矩阵规格（`scripts/` & `tests/`）

### 7.1 `scripts/validate-plugin.mjs` 升级点
保留现有全部 7 项官方检查，并新增 3 项零误报增强校验：
1. **同时校验 `mcp_config.example.json`**：若存在，校验 JSON 合法性且所有 `mcpServers` 键名以 `${pluginName}-` 开头。
2. **角色碰撞校验增强**：检查 `examples/swarm-ownership.example.json` 中角色名不仅避开 `GSTACK_COLLISION_RE`（`/^(pm-|qa-|reviewer)/i`），也避开 `/^(coordinator|all|narrator|monitor)$/i`。
3. **岗位 `SKILL.md` 行数健康度检查**：对 `skills/${pluginName}-*/SKILL.md`（不含总控 `skills/${pluginName}/SKILL.md`），若行数 `< 30` 或 `> 120` 输出 Warning（Wave 2 新建的 13 个角色严格控制在 `60~95` 行，确保 `warnings.length === 0`！注意保留 `< 30` 阈值以防未合并时旧模板 33~38 行产生告警）。

### 7.2 测试集设计（13 个既有底盘测试 + 16 个新增 Eureka 专项测试 = 29 用例）

1. **`tests/template-plugin.test.mjs`（保持 1~13 全绿）**：
   - 将 Test 7 中的硬编码 `-planner/-producer/-verifier` 目录检查升级为：动态枚举 `sourceRoot/plugin/skills/` 下所有 `${currentSlug}-*` 子目录，断言 `scaffoldSwarm` 在目标目录中 100% 对应生成了 `${targetSlug}-*/SKILL.md` 且嵌套测试通过。
2. **`tests/eureka-research.test.mjs`（新增 `T14` ~ `T29` 共 16 个高价值测试）**：
   - **`T14` 内核不变量优先于 `ownership.json`**：即使 `ownership.json` 错误配置 `"res-reviewer": { "allow": ["work/**"] }`，`@res-reviewer` 写 `work/deliverables/` 或 `work/experiments/` 仍被拒绝，`@fw-reproducer` 写 `work/framework/` 仍被拒绝，`@res-lead` 写 `work/experiments/` 或 `work/deliverables/` 仍被拒绝。
   - **`T15` 原始实验记录只增防篡改锁**：`@res-specialist-1` 首次创建 `work/experiments/runs/r1/raw/log.json` 允许、带 `Append: true` 追加允许；用 `edit_file` 或不带 `Append` 覆写已有非空 `raw/log.json` 被硬拦截；`@res-synthesizer` 写 `raw/` 被硬拦截。
   - **`T16` 分片继承与未注册 `ext-*` 默认拒绝（Fail-Closed）**：`@res-specialist-3` 自动继承 `res-specialist` 规则、`@fw-developer-2` 自动继承 `fw-developer` 规则；未写入 `ownership.json` 的 `@ext-rogue` 写任何业务文件均被拒绝。
   - **`T17` 全部 13 个内置科研角色 `Stop` 门禁状态码与物理产物核验**：表驱动遍历 `lead`, `librarian`, `methodologist`, `specialist`, `synthesizer`, `reviewer`, `evolver`, `scheduler`, `arch`, `dev`, `integrator`, `reproducer`, `foundry` 的缺失拦截与落盘放行。
   - **`T18` 动态铸造角色 `custom-skills/ext-<slug>/SKILL.md` 的 `Stop` 门禁联动**：验证加载工作区 `.eureka-research-swarm/custom-skills/ext-lean-prover/SKILL.md` 后，漏写 `EXT_DELIVERABLE_STATUS` 或 `work/extensions/ext-lean-prover/` 为空时触发单次续跑，补齐后放行。
   - **`T19` `forge-agent-cli.mjs` 复用门禁与防撞名/防无前缀 MCP 拦截**：验证常规任务触发 `REUSE_EXISTING`，`pm-helper` / `reviewer-2` / `res-hack` 被拒绝，未加 `eureka-research-swarm-` 前缀的 MCP 被拒绝。
   - **`T20` `forge-agent-cli.mjs` 端到端铸造与原子 `ownership.json` 闭环**：铸造 `ext-figure-stylist`，验证生成的 `SKILL.md` 行数在 `60~90` 行、`ownership.json` 自动包含强制黑名单、派单 `brief` 首行带 `[swarm:eureka-research-swarm]` 且指向 `@res-reviewer`，损坏 `ownership.json` 时 Fail-Closed。
   - **`T21` `research-ledger-cli.mjs` 预算 80% 软告警 / 100% 硬熔断与冒烟门禁准入**：未过 `smoke-gate` 时 `schedule-approve` 拒绝批算力；过冒烟后批准；扣减至 80% 返回 `SOFT_WARN_80`，达 100% 返回 `BUDGET_EXHAUSTED`。
   - **`T22` `research-ledger-cli.mjs` 假设演化树、`DEBUG` 深度上限（`<= 3`）与工程错误禁标 `PASS`**：连续第 4 次 `DEBUG` 拒绝追加；`IMPL_ERROR` + `PASS` 拒绝追加。
   - **`T23` 四大自动停止判据与跨轮摘要导出**：验证连续 2 轮 `|delta| < minDelta` 自动触发 `DIMINISHING_RETURNS` -> `shouldConclude: true`。
   - **`T24` Stage 2 规范化配置指纹与跨顺序 `CACHE_HIT`**：不同 JSON Key 顺序生成同一 SHA-256 指纹，`schedule-approve` 直接返回 `CACHE_HIT` 并累加 `hitCount`。
   - **`T25` Stage 2 悬空缓存自动失效与三分类故障重试分流**：删除磁盘产物后 `lookupCache` 返回 `STALE_ARTIFACT_MISSING`；`TRANSIENT` 允许 `<= 2` 次退避重试，`IMPL_BUG` 与 `SCIENTIFIC_NEGATIVE` 零次重跑分别路由至 3-Strike 修复与有效证据封存。
   - **`T26` ~ `T29` 四类代表性 CS 任务原型端到端契约仿真**：
     - `T26`（理论与算法）：形式化反例构造 `COUNTEREXAMPLE` 闭环；
     - `T27`（系统与 SE）：冒烟准入 + `fw-reproducer` Clean-Room 复现报告闭环；
     - `T28`（AI/ML）：多轮消融触发收益递减并以 `NEGATIVE_RESULT_VERIFIED` 诚实结题；
     - `T29`（起点 A 论文复核 + Lite 3-Worker 兼岗）：`res-lead` + `res-specialist` + `res-reviewer` 零冲突跑通闭环。

---

## 8. Wave 2 双车道零冲突文件所有权切分表（Zero-Conflict Parallel Lanes）

为确保 Wave 2 两个研发 Worker（均使用 `workspace: "share"` 并发开发）**零合并冲突（`Lane A ∩ Lane B = ∅`）**，所有仓库文件严格切分如下：

### 8.1 车道权属矩阵

| 研发车道 | Worker 名称 | 独占负责文件与目录（Allow） | 严禁触碰文件（Deny） | 车道内独立验收命令 |
| :--- | :--- | :--- | :--- | :--- |
| **Lane A**<br>内核钩子、双 CLI 与测试集 | `engine-dev` | - `plugin/hooks/lib-swarm-scope.mjs`<br>- `plugin/hooks/pre-tool-write.mjs`<br>- `plugin/hooks/stop-gate.mjs`<br>- `plugin/hooks/swarm-lock-cli.mjs`<br>- `plugin/hooks/forge-agent-cli.mjs` *(新增)*<br>- `plugin/hooks/research-ledger-cli.mjs` *(新增)*<br>- `plugin/hooks.json`<br>- `scripts/validate-plugin.mjs`<br>- `scripts/scaffold.mjs`<br>- `tests/template-plugin.test.mjs`<br>- `tests/eureka-research.test.mjs` *(新增)*<br>- `package.json` *(升至 `1.0.0`)*<br>- `.gitignore` *(补 `.eureka-research-swarm/`)* | `plugin/skills/**`<br>`plugin/plugin.json`<br>`plugin/rules/**`<br>`plugin/mcp_config.example.json`<br>`examples/**`<br>`README.md`<br>`ARCHITECTURE.md`<br>`docs/specs/**` | `npm run validate && npm test` |
| **Lane B**<br>14 角色技能、MCP、示例与文档 | `skills-docs-dev` | - `plugin/skills/eureka-research-swarm/SKILL.md`<br>- `plugin/skills/eureka-research-swarm/references/{brief-templates,cs-domain-playbooks,mcp-guide,presets-and-pipeline}.md`<br>- `plugin/skills/eureka-research-swarm-{lead,librarian,methodologist,specialist,synthesizer,reviewer,evolver,scheduler,arch,dev,integrator,reproducer,foundry}/SKILL.md` *(新增 13 个并删除旧 planner/producer/verifier 3 个目录)*<br>- `plugin/plugin.json` *(升至 `1.0.0`)*<br>- `plugin/rules/AGENTS.md` *(< 1 KB 纯 MD)*<br>- `plugin/mcp_config.example.json`<br>- `examples/swarm-ownership.example.json`<br>- `README.md` *(修复全部 PowerShell 转义损坏)*<br>- `ARCHITECTURE.md` | `plugin/hooks/**`<br>`plugin/hooks.json`<br>`scripts/**`<br>`tests/**`<br>`package.json`<br>`.gitignore`<br>`docs/specs/**` | `npm run validate` + 行数与转义自检脚本 |

### 8.2 跨车道接口握手锚点（禁止单方更改）

1. **统一版本号**：`package.json`（Lane A）与 `plugin/plugin.json`（Lane B）同步设为 `"1.0.0"`。
2. **13 个角色技能目录后缀**：严格固定为 `lead`, `librarian`, `methodologist`, `specialist`, `synthesizer`, `reviewer`, `evolver`, `scheduler`, `arch`, `dev`, `integrator`, `reproducer`, `foundry`。
3. **13+1 角色 `Stop` 状态码前缀**：严格对齐本文第 3.3.B 表（`LEAD_STATUS`, `LIT_STATUS`, `METHOD_STATUS`, `EXPERIMENT_STATUS`, `SYNTHESIS_STATUS`, `VERDICT`, `EVOLVE_DECISION`, `SCHEDULE_STATUS`, `ARCH_STATUS`, `DEV_STATUS`, `INTEGRATION_STATUS`, `REPRO_VERDICT`, `FOUNDRY_STATUS`, `EXT_DELIVERABLE_STATUS`）。
4. **Test 13 必含协议标记**：`Lane B` 在 `plugin/skills/eureka-research-swarm/SKILL.md` 中必须保留字面量 `open_board`、`action: "title"`、`3-Strike`、`Screenshot:`，并在 `references/brief-templates.md` 中保留 `[swarm:eureka-research-swarm]`、`[escalate]`、`Screenshot:`。
5. **CLI 路径约定**：`Lane B` 在各 `SKILL.md` 中引用新 CLI 时统一写 `node "$PLUGIN_ROOT/hooks/forge-agent-cli.mjs"` 与 `node "$PLUGIN_ROOT/hooks/research-ledger-cli.mjs"`。

### 8.3 Wave 2 -> Wave 3 集成与总体验收顺序

```text
Wave 2 Parallel Launch:
  Coordinator spawns @engine-dev (share) + @skills-docs-dev (share)
       │                                         │
       ├─ npm run validate && npm test (29 pass) ├─ npm run validate (14 skills, 60~95 lines each, 0 warnings)
       └──────────────┬──────────────────────────┘
                      ▼
  Coordinator merges Lane A + Lane B into main workspace (0 file overlap)
                      │
                      ▼
Wave 3 Independent Verification (@verifier / Clean-Room Audit):
  1. npm run validate           -> PASSED (14 skills, 0 errors, 0 warnings)
  2. npm test                   -> 29/29 tests green (including nested scaffoldSwarm across all 14 skills!)
  3. README / Markdown sanity   -> 0 "$(System.Collections" / 0 double-backtick fence corruptions
```
