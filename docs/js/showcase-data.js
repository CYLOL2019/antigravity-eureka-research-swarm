/* Eureka Research Swarm v2.8.1 — Bilingual Showcase Dataset (Classic <script defer>, file:// & GitHub Pages Safe) */
(function () {
  'use strict';

  function deepFreeze(target) {
    if (!target || typeof target !== 'object' || Object.isFrozen(target)) {
      return target;
    }
    Object.freeze(target);
    var keys = Object.keys(target);
    for (var i = 0; i < keys.length; i += 1) {
      deepFreeze(target[keys[i]]);
    }
    return target;
  }

  var REPO_URL = 'https://github.com/cxbrucewayen/antigravity-eureka-research-swarm';

  var DATA = {
    meta: {
      version: 'v2.8.1',
      repoUrl: REPO_URL,
      license: 'MIT',
      nodeRequirement: 'Node.js >= 20.0.0',
      moduleCount: 30,
      zeroExternalDeps: true
    },

    i18n: {
      zh: {
        'nav.pain': '为什么需要它',
        'nav.pipeline': '四阶段推演',
        'nav.portal': '实时实验门户',
        'nav.agents': '15+1 科研角色',
        'nav.domains': 'CS 六大方向',
        'nav.wisdom': '双层经验进化',
        'nav.install': '一键安装',
        'nav.github': 'GitHub 仓库',
        'nav.themeDay': '切换至深海暗色模式',
        'nav.themeNight': '切换至冰透浅色模式',

        'hero.eyebrow': 'Eureka Research Swarm v2.8.1 · 零信任全自动计算机科研多智能体集群',
        'hero.title': '让 AI 像严谨的实验室团队一样做科研，而不是只会编脚本凑数字。',
        'hero.subtitle': '一套纯 Node.js 零依赖内核通吃 9 大 CLI 与 AI 编辑器。从开题查重、R0 锁死测试集与开源 SOTA 基线、多分支演化与奥卡姆瘦身，到每轮 0-Token 刷新的三层实验门户与跨项目经验沉淀——把拍板权留给你，把繁琐试错与防作弊审计交给分权专家团。',
        'hero.ctaCopy': '复制 AI 一键安装提示词',
        'hero.ctaDemo': '交互体验三层实验门户',
        'hero.ctaGithub': '查看 GitHub 源码',
        'hero.diagramTitle': '双环隔离协作 × 三环零信任防线',
        'hero.diagramSubtitle': '主聊天框零日志刷屏：前台参谋替你把关，后台持久主控调度 14 位独立沙箱专家',
        'hero.nodeUser': '你 / 研究者 (User)',
        'hero.nodeUserDesc': '一句话提出科研设想，仅在开题与计划外偏离时做 A / B / C 拍板。',
        'hero.nodeLiaison': '前台科研参谋 @user-liaison',
        'hero.nodeLiaisonDesc': '代你多轮追问并把关半成品，派单期间受租约硬锁保护，绝不手痒抢写实验代码。',
        'hero.nodeController': '后台持久主控 @res-controller ⇄ 14 位专家',
        'hero.nodeControllerDesc': '文献查重、方法矩阵、框架开发、独立盲审与净室复现物理分权，禁止自写自审。',
        'hero.guardTitle': 'Ring 1..3 零信任防线',
        'hero.guardDesc': '实时写拦截 · 域外 <10ms 快照回滚 · 实证执行门禁',
        'hero.portalWisdomTitle': '0-Token 门户 & 双层经验库',
        'hero.portalWisdomDesc': '<15ms 刷新三层面板 · ~/.eureka-research-swarm/wisdom 永久进化',

        'pain.eyebrow': '五大科研硬伤根治',
        'pain.title': '普通 AI 写码助手 vs. Eureka 零信任科研集群',
        'pain.subtitle': '不是多套几段提示词，而是用底层钩子、只读哈希封存与独立盲审把科研底线焊死在运行时。',
        'pain.legacyLabel': '传统单体 AI / 临时脚本痛点',
        'pain.eurekaLabel': 'Eureka v2.8.1 硬件级解法',
        'pain.guardLabel': '底层护栏',

        'pipeline.eyebrow': '交互演示 01 · 四阶段科研流水线',
        'pipeline.title': '从一句话开题到洁净室盲测复现，全程透明可控',
        'pipeline.subtitle': '点击阶段标签或开启自动巡航，同步观察「你的聊天窗口」与「后台 Swarm 看板及零信任门禁」如何配合。',
        'pipeline.tab0': 'Phase 0 · 轻骑兵开题',
        'pipeline.tab1': 'Phase 1 · R0 锁死裁判',
        'pipeline.tab2': 'Phase 2 · 纵横演化停靠',
        'pipeline.tab3': 'Phase 3 · 盲测结题蒸馏',
        'pipeline.autoplayStart': '▶ 自动演示 (4.5s)',
        'pipeline.autoplayPause': '⏸ 暂停巡航',
        'pipeline.userPaneTitle': '外环 · 你的聊天窗口（清净无刷屏）',
        'pipeline.swarmPaneTitle': '内环 · 后台 Swarm 看板与零信任门禁',
        'pipeline.decisionTitle': '原生 A / B / C 拍板卡（交还输入框等你决定）',
        'pipeline.activeAgentsLabel': '当前在岗角色',
        'pipeline.boardTraceLabel': '便携看板关键轨迹',
        'pipeline.artifactsLabel': '落盘受控产物',

        'portal.eyebrow': '交互演示 02 · 每轮 0-Token 实时实验门户',
        'portal.title': '导师 30 秒看懂结论，学生 10 分钟复盘死路，论文一键提走 LaTeX 表格',
        'portal.subtitle': '真实案例微缩体验：高偏斜 Zipf 0.99 负载下键值存储 P99 尾延迟优化（每轮账本更新后 <15ms 确定性生成，零额外大模型 Token 消耗）。',
        'portal.tabAdvisor': '导师决策层 (30秒)',
        'portal.tabStudent': '学生试错层 (SVG + Diff)',
        'portal.tabPaper': '论文弹药层 (LaTeX)',
        'portal.layer.advisor': '导师决策层 (30秒)',
        'portal.layer.student': '学生试错层 (SVG + Diff)',
        'portal.layer.paper': '论文弹药层 (LaTeX)',
        'portal.caseTag': '实证案例 · 系统与存储 (systems-net) · 课题 T1',
        'portal.threeElementsTitle': '全结论强制三要素（正负结论无一例外）',
        'portal.sealsTitle': '四枚硬件级学术可信度印章',
        'portal.curveHint': '点击折线图上的任意实验节点查看详情（实线为晋级主干，虚线为被剪枝死路与供体杂交）',
        'portal.abDiffTitle': '任意两轮并排 A/B Diff 对比台',
        'portal.roundALabel': '对比基准轮 (Round A)',
        'portal.roundBLabel': '目标对比轮 (Round B)',
        'portal.diffDeltaScore': '主指标变化 (P99 尾延迟)',
        'portal.diffWorstSlice': '最弱切片变化 (P99.9 突发)',
        'portal.diffOperator': '核心机制改动对比',
        'portal.diffVerdict': '淘汰 / 晋级裁决对照',
        'portal.tableTitle': '主实验与奥卡姆消融总表（考卷样本数严格恒定）',
        'portal.colMethod': '方法 / 演化轮次',
        'portal.colPrimary': '稳态 P99 延迟 ↓',
        'portal.colWorst': '突发 P99.9 最弱切片 ↓',
        'portal.colOverhead': 'CPU / 内存开销',
        'portal.colNTest': '核验样本数 n_test',
        'portal.exportLatex': 'LaTeX booktabs 源码',
        'portal.exportMarkdown': 'Markdown 表格源码',
        'portal.copyLatex': '一键复制 LaTeX 表格',
        'portal.copyMarkdown': '一键复制 Markdown 表格',

        'agents.eyebrow': '15 + 1 分权制衡专家矩阵',
        'agents.title': '写代码的不能当裁判，审稿的改不了哪怕一行源码',
        'agents.subtitle': '按职责切分独立文件写沙箱（Ring 1 钩子实时拦截 + Ring 2 <10ms 字节级快照回滚 + Ring 3 看板合入验权）。点击任意角色卡查看权限边界。',
        'agents.group.all': '全部角色 (16)',
        'agents.group.control': '指挥与资源 (3)',
        'agents.group.strategy': '规划与查重 (3)',
        'agents.group.execution': '框架与实验 (4)',
        'agents.group.audit': '盲审与复现 (2)',
        'agents.group.evolution': '演化与蒸馏 (4)',
        'agents.groupAll': '全部角色 (16)',
        'agents.groupControl': '指挥与资源 (3)',
        'agents.groupStrategy': '规划与查重 (3)',
        'agents.groupExecution': '框架与实验 (4)',
        'agents.groupAudit': '盲审与复现 (2)',
        'agents.groupEvolution': '演化与蒸馏 (4)',
        'agents.dutyLabel': '通俗职责说明',
        'agents.allowLabel': '独占可写沙箱 (Allow)',
        'agents.denyLabel': '内核硬禁红线 (Deny)',
        'agents.stopCodeLabel': '退场核验状态码 (Stop Gate)',
        'agents.skillDirLabel': '技能包目录',

        'domains.eyebrow': 'CS 六大研究方向全覆盖',
        'domains.title': '每个计算机子领域都有专属防作弊红线与现成开题模板',
        'domains.subtitle': '兼容综述、形式化证明、系统原型、用户实证、数据集、可复跑实验包、独立复核报告与核心两章论文草稿 8 类交付形态。',
        'domains.tab.ai-ml': 'AI 与机器学习',
        'domains.tab.systems-net': '系统与网络',
        'domains.tab.se-pl': '软件工程与 PL',
        'domains.tab.sec-privacy': '安全与隐私',
        'domains.tab.theory-algo': '理论与算法',
        'domains.tab.hci-empirical': '人机交互与实证',
        'domains.tasksLabel': '典型研究命题',
        'domains.deliverablesLabel': '支持交付形态',
        'domains.redLinesLabel': '一票否决防作弊红线',
        'domains.starterLabel': '即拷即用开题指令模板',
        'domains.copyStarterBtn': '复制该方向开题指令',

        'wisdom.eyebrow': '跨项目双层科学家认知库 × 自愈黑匣子',
        'wisdom.title': '越做课题越聪明，而且绝不把局部调参技巧当成普世真理',
        'wisdom.subtitle': '独立存储于 ~/.eureka-research-swarm/wisdom/，插件升级或卸载均 100% 无损保留，支持多机导入导出与 1 秒快照回滚。',
        'wisdom.layer1Badge': '第一层 · 01-methodology（有界精选 <= 36 条）',
        'wisdom.layer1Title': '六大科研思考轴 × 开箱预置 18 条纯大白话破局招式',
        'wisdom.layer1Desc': '任何带具体数据集、基准名或框架版本号的细节都会被门禁自动拦下并降级归入第二层，确保第一层永远是跨学科通用的纯粹科研品味。',
        'wisdom.tacticActionLabel': '核心破局动作',
        'wisdom.tacticQuestionLabel': '灵魂拷问自检',
        'wisdom.tacticProbeLabel': '10 分钟快速探针',
        'wisdom.tacticBoundaryLabel': '防教条反例边界',
        'wisdom.layer2Badge': '第二层 · 02-knowledge-base + 运行时自愈底座',
        'wisdom.layer2Title': '四级领域避坑金字塔、180 天保鲜锁、极速自升级与八维静默诊断',
        'wisdom.layer2Desc': '毫秒级跨学科借招（--transfer），给死胡同贴上明确分类墓碑，平时零打扰隐身运行，遇框架异常自动留存脱敏黑匣子工单。',
        'wisdom.pyramidTitle': '<5ms 四级检索摘要金字塔',
        'wisdom.deadEndsTitle': '死胡同三分类避坑标签',
        'wisdom.freshnessTitle': '180 天防过时机制 & 极速无损自升级',
        'wisdom.diagTitle': 'D1~D8 八维静默自诊断黑匣子 (Silent Until Broken)',

        'install.eyebrow': '九大 CLI & AI 编辑器一步到位',
        'install.title': '把下面这段话直接发给你的 AI，剩下的安装体检全自动完成',
        'install.subtitle': '同一仓库零重复文件膨胀，支持 Claude + Codex + Gemini 跨家混编，开启一次后整场会话自动记忆续接。',
        'install.wakeCmdLabel': '一句话唤醒指令',
        'install.copyWakeBtn': '复制唤醒命令',
        'install.stickyLabel': '同会话自动记忆唤醒',
        'install.decisionUxLabel': '路线拍板与经验审核原生交互',
        'install.zeroTrustLabel': '底层并发与三环防作弊架构',
        'install.aiTitle': '方式 A（最省心推荐）：复制给任意 AI 助手自动安装 / 升级',
        'install.aiDesc': '兼容 Claude Code、Codex、Gemini CLI、Antigravity、Cursor、VS Code、Windsurf、OpenCode、Roo Code。AI 会自动拉取最新源码、运行安装与体检并告诉你怎么开跑。',
        'install.aiCopyBtn': '一键复制 AI 自动安装提示词',
        'install.copyAiBtn': '一键复制 AI 自动安装提示词',
        'install.copyAi': '一键复制 AI 自动安装提示词',
        'install.cliTitle': '方式 B：终端 3 行命令手动极速安装',
        'install.cliDesc': '仅依赖 Node.js >= 20（零外部 npm 依赖包），自动扫描你电脑上已装的所有 CLI 与编辑器一键配齐。',
        'install.cliCopyBtn': '一键复制终端安装命令',
        'install.copyCliBtn': '一键复制终端安装命令',
        'install.copyCli': '一键复制终端安装命令',

        'footer.tagline': 'Eureka Research Swarm v2.8.1 · 纯 Node.js (>=20) 零外部依赖 · 30 模块无环零信任科研集群 · MIT 开源许可',

        'toast.copied': '已复制到剪贴板 · 可直接粘贴给 AI',
        'toast.copiedCli': '终端命令已复制 · 可直接粘贴运行',
        'toast.copiedLatex': 'LaTeX booktabs 表格已复制 · 可直接粘贴进论文',
        'toast.copiedMarkdown': 'Markdown 实验表格已复制到剪贴板'
      },

      en: {
        'nav.pain': 'Why Eureka',
        'nav.pipeline': '4-Phase Pipeline',
        'nav.portal': 'Live Portal',
        'nav.agents': '15+1 Roles',
        'nav.domains': '6 CS Domains',
        'nav.wisdom': '2-Layer Wisdom',
        'nav.install': '1-Click Install',
        'nav.github': 'GitHub Repo',
        'nav.themeDay': 'Switch to Midnight Liquid Glass',
        'nav.themeNight': 'Switch to Daylight Liquid Glass',

        'hero.eyebrow': 'Eureka Research Swarm v2.8.1 · Zero-Trust Autonomous CS Research Multi-Agent Cluster',
        'hero.title': 'Run AI like a rigorous research lab—never a script generator that fudges numbers.',
        'hero.subtitle': 'One zero-dependency Node.js kernel powering 9 CLI & IDE hosts. From literature novelty checks, R0 locked test splits and open-source SOTA baselines, to parallel branch evolution, 0-Token live 3-layer experiment portals, and cross-project scientist memory—keeping strategic decisions in your hands while 15+1 sandboxed specialists handle execution and blind auditing.',
        'hero.ctaCopy': 'Copy Evergreen AI Install Prompt',
        'hero.ctaDemo': 'Explore Live 3-Layer Portal',
        'hero.ctaGithub': 'View on GitHub',
        'hero.diagramTitle': 'Dual-Loop Isolation × 3-Ring Zero-Trust Guards',
        'hero.diagramSubtitle': 'Zero log spam in your chat: foreground liaison guards your intent while a persistent controller orchestrates 14 sandboxed specialists',
        'hero.nodeUser': 'You / Researcher (User)',
        'hero.nodeUserDesc': 'State a 1-line research goal and make A / B / C calls only at kickoff or unplanned pivots.',
        'hero.nodeLiaison': 'Foreground Liaison @user-liaison',
        'hero.nodeLiaisonDesc': 'Challenges incomplete drafts on your behalf; hard-locked by Swarm lease so it never hijacks experiment code.',
        'hero.nodeController': 'Persistent Controller @res-controller ⇄ 14 Specialists',
        'hero.nodeControllerDesc': 'Physical separation of novelty audit, method matrix, implementation, blind review, and clean-room rerun.',
        'hero.guardTitle': 'Ring 1..3 Zero-Trust Guards',
        'hero.guardDesc': 'Live write hooks · <10ms out-of-band snapshot rollback · Empirical execution gate',
        'hero.portalWisdomTitle': '0-Token Portal & 2-Layer Wisdom',
        'hero.portalWisdomDesc': '<15ms 3-layer portal refresh · ~/.eureka-research-swarm/wisdom permanent evolution',

        'pain.eyebrow': '5 Research Failure Modes Solved',
        'pain.title': 'Generic Coding Agents vs. Eureka Zero-Trust Research Swarm',
        'pain.subtitle': 'Not just prompt engineering—scientific integrity is enforced by runtime hooks, SHA-256 test-set seals, and blind clean-room audits.',
        'pain.legacyLabel': 'Generic Single-Agent Pitfall',
        'pain.eurekaLabel': 'Eureka v2.8.1 Runtime Guarantee',
        'pain.guardLabel': 'Kernel Guard',

        'pipeline.eyebrow': 'Interactive Demo 01 · 4-Phase Research Simulator',
        'pipeline.title': 'From a 1-Line Idea to Clean-Room Blind Reproduction—Transparent at Every Step',
        'pipeline.subtitle': 'Click any phase or toggle Auto-Play to watch how your clean chat window coordinates with the backend Swarm board and zero-trust gates.',
        'pipeline.tab0': 'Phase 0 · Rapid Kickoff',
        'pipeline.tab1': 'Phase 1 · R0 Referee Lock',
        'pipeline.tab2': 'Phase 2 · 2D Evolution',
        'pipeline.tab3': 'Phase 3 · Clean-Room Finalize',
        'pipeline.autoplayStart': '▶ Auto-Play (4.5s)',
        'pipeline.autoplayPause': '⏸ Pause Tour',
        'pipeline.userPaneTitle': 'Outer Loop · Your Chat Window (Zero Log Spam)',
        'pipeline.swarmPaneTitle': 'Inner Loop · Backend Swarm Board & Zero-Trust Gates',
        'pipeline.decisionTitle': 'Native A / B / C Decision Card (Yields Prompt for Your Call)',
        'pipeline.activeAgentsLabel': 'Active Specialists',
        'pipeline.boardTraceLabel': 'Swarm Board Audit Trace',
        'pipeline.artifactsLabel': 'Verified Workspace Artifacts',

        'portal.eyebrow': 'Interactive Demo 02 · 0-Token Live Experiment Portal',
        'portal.title': 'Advisors grasp findings in 30s, students debug dead-ends in 10m, authors copy LaTeX in 1 click',
        'portal.subtitle': 'Live miniature case study: Skewed Zipf-0.99 KV-Store P99 Tail-Latency Optimization (deterministically rendered in <15ms on every round with zero extra LLM tokens).',
        'portal.tabAdvisor': 'Advisor View (30s)',
        'portal.tabStudent': 'Student Curve & A/B Diff',
        'portal.tabPaper': 'Paper Kit (LaTeX)',
        'portal.layer.advisor': 'Advisor View (30s)',
        'portal.layer.student': 'Student Curve & A/B Diff',
        'portal.layer.paper': 'Paper Kit (LaTeX)',
        'portal.caseTag': 'Case Study · Systems & Storage (systems-net) · Topic T1',
        'portal.threeElementsTitle': 'Mandatory 3-Part Scientific Conclusion Contract',
        'portal.sealsTitle': '4 Hardware-Enforced Academic Credibility Seals',
        'portal.curveHint': 'Click any node on the SVG trajectory to inspect metrics (solid = promoted trunk, dashed = pruned dead-end or donor crossover)',
        'portal.abDiffTitle': 'Interactive Side-by-Side Round A/B Diff Workbench',
        'portal.roundALabel': 'Baseline Round (Round A)',
        'portal.roundBLabel': 'Comparison Round (Round B)',
        'portal.diffDeltaScore': 'Primary Metric Delta (P99 Latency)',
        'portal.diffWorstSlice': 'Worst-Slice Delta (P99.9 Burst)',
        'portal.diffOperator': 'Core Mechanism Diff',
        'portal.diffVerdict': 'Promotion / Pruning Verdict',
        'portal.tableTitle': 'Main Results & Occam Ablation Table (Locked n_test Conservation)',
        'portal.colMethod': 'Method / Evolution Round',
        'portal.colPrimary': 'Steady P99 Latency ↓',
        'portal.colWorst': 'Burst P99.9 Worst-Slice ↓',
        'portal.colOverhead': 'CPU / RAM Overhead',
        'portal.colNTest': 'Verified n_test',
        'portal.exportLatex': 'LaTeX booktabs Source',
        'portal.exportMarkdown': 'Markdown Table Source',
        'portal.copyLatex': 'Copy LaTeX Tabular',
        'portal.copyMarkdown': 'Copy Markdown Table',

        'agents.eyebrow': '15 + 1 Separation-of-Powers Matrix',
        'agents.title': 'Experimenters cannot judge their own scores; reviewers cannot edit a single line of code',
        'agents.subtitle': 'Each role operates inside an exclusive write sandbox enforced by Ring-1 pre-write hooks, Ring-2 <10ms byte-exact rollback, and Ring-3 merge gates. Click any role to inspect.',
        'agents.group.all': 'All Roles (16)',
        'agents.group.control': 'Control & Compute (3)',
        'agents.group.strategy': 'Strategy & Lit (3)',
        'agents.group.execution': 'Framework & Runs (4)',
        'agents.group.audit': 'Blind Audit & Repro (2)',
        'agents.group.evolution': 'Evolution & Wisdom (4)',
        'agents.groupAll': 'All Roles (16)',
        'agents.groupControl': 'Control & Compute (3)',
        'agents.groupStrategy': 'Strategy & Lit (3)',
        'agents.groupExecution': 'Framework & Runs (4)',
        'agents.groupAudit': 'Blind Audit & Repro (2)',
        'agents.groupEvolution': 'Evolution & Wisdom (4)',
        'agents.dutyLabel': 'Plain-Language Mission',
        'agents.allowLabel': 'Exclusive Write Sandbox (Allow)',
        'agents.denyLabel': 'Kernel Forbidden Zone (Deny)',
        'agents.stopCodeLabel': 'Stop-Gate Verification Token',
        'agents.skillDirLabel': 'Skill Package Folder',

        'domains.eyebrow': '6 CS Research Domain Playbooks',
        'domains.title': 'Domain-specific anti-cheating red lines and ready-to-run prompts across Computer Science',
        'domains.subtitle': 'Supports all 8 scholarly deliverables: surveys, mechanized proofs, system prototypes, empirical studies, datasets, reproducible experiment kits, replication audits, and 2-part paper drafts.',
        'domains.tab.ai-ml': 'AI & Machine Learning',
        'domains.tab.systems-net': 'Systems & Networking',
        'domains.tab.se-pl': 'Software Eng & PL',
        'domains.tab.sec-privacy': 'Security & Privacy',
        'domains.tab.theory-algo': 'Theory & Algorithms',
        'domains.tab.hci-empirical': 'HCI & Empirical CS',
        'domains.tasksLabel': 'Representative Research Problems',
        'domains.deliverablesLabel': 'Supported Deliverable Forms',
        'domains.redLinesLabel': 'Zero-Tolerance Anti-Cheating Red Lines',
        'domains.starterLabel': 'Copy-Ready Research Kickoff Prompt',
        'domains.copyStarterBtn': 'Copy Domain Starter Prompt',

        'wisdom.eyebrow': 'Two-Layer Scientist Wisdom Hub × Self-Healing Blackbox',
        'wisdom.title': 'Gets smarter across projects—without mistaking dataset quirks for universal laws',
        'wisdom.subtitle': 'Persisted independently in ~/.eureka-research-swarm/wisdom/ across upgrades and uninstalls, with 1-second snapshot rollback and cross-machine JSON sync.',
        'wisdom.layer1Badge': 'Layer 1 · 01-methodology (Bounded <= 36 Tactics)',
        'wisdom.layer1Title': '6 Scientific Thinking Axes × 18 Seeded Plain-Language Breakthrough Tactics',
        'wisdom.layer1Desc': 'Any rule mentioning specific datasets, benchmark names, or library versions is automatically demoted to Layer 2—keeping Layer 1 pure, transferable research taste.',
        'wisdom.tacticActionLabel': 'Core Breakthrough Move',
        'wisdom.tacticQuestionLabel': 'Sharp Self-Check Question',
        'wisdom.tacticProbeLabel': '10-Minute Micro-Probe',
        'wisdom.tacticBoundaryLabel': 'Anti-Dogma Boundary',
        'wisdom.layer2Badge': 'Layer 2 · 02-knowledge-base + Self-Healing Runtime',
        'wisdom.layer2Title': '4-Tier Pitfall Pyramid, 180-Day Freshness Guard, Fast Self-Upgrade & 8-D Diagnostics',
        'wisdom.layer2Desc': 'Sub-5ms cross-domain structural transfer (--transfer), 3-way dead-end tombstones, silent-until-broken diagnostics, and <=1.2s startup update checks.',
        'wisdom.pyramidTitle': '<5ms 4-Tier Summary Pyramid',
        'wisdom.deadEndsTitle': '3-Way Dead-End & Pitfall Badges',
        'wisdom.freshnessTitle': '180-Day Freshness Lock & <=1.2s Seamless Self-Upgrade',
        'wisdom.diagTitle': 'D1–D8 Silent Self-Diagnostics Blackbox (Silent Until Broken)',

        'install.eyebrow': '9 CLI & IDE Hosts · Zero File Bloat',
        'install.title': 'Paste one prompt into your AI assistant—installation and health verification run automatically',
        'install.subtitle': 'Single source of truth supporting cross-CLI mixed squads (Claude + Codex + Gemini) and <2ms session-sticky auto-recall after your first turn.',
        'install.wakeCmdLabel': '1-Line Wake Command',
        'install.copyWakeBtn': 'Copy Wake Command',
        'install.stickyLabel': 'Session-Sticky Auto-Recall',
        'install.decisionUxLabel': 'Native Decision & Wisdom Approval UX',
        'install.zeroTrustLabel': 'Concurrency & 3-Ring Zero-Trust Architecture',
        'install.aiTitle': 'Option A (Recommended): Paste into Any AI Assistant for Hands-Free Setup',
        'install.aiDesc': 'Works in Claude Code, Codex, Gemini CLI, Antigravity, Cursor, VS Code, Windsurf, OpenCode, and Roo Code. Your AI clones/updates the repo, runs doctor checks, and prints host-specific usage.',
        'install.aiCopyBtn': 'Copy Evergreen AI Install Prompt',
        'install.copyAiBtn': 'Copy Evergreen AI Install Prompt',
        'install.copyAi': 'Copy Evergreen AI Install Prompt',
        'install.cliTitle': 'Option B: Manual 3-Step Terminal Install',
        'install.cliDesc': 'Requires only Node.js >= 20 (zero external npm packages). Automatically detects and configures every supported CLI and IDE on your machine.',
        'install.cliCopyBtn': 'Copy Terminal Commands',
        'install.copyCliBtn': 'Copy Terminal Commands',
        'install.copyCli': 'Copy Terminal Commands',

        'footer.tagline': 'Eureka Research Swarm v2.8.1 · Pure Node.js (>=20) Zero Dependencies · 30-Module Acyclic Zero-Trust Kernel · MIT License',

        'toast.copied': 'Copied to clipboard · Ready to paste',
        'toast.copiedCli': 'Terminal commands copied · Ready to run',
        'toast.copiedLatex': 'LaTeX booktabs tabular copied · Ready for Overleaf / TeX',
        'toast.copiedMarkdown': 'Markdown results table copied to clipboard'
      }
    },

    hero: {
      badges: [
        {
          id: 'hosts',
          icon: '⌘',
          value: '9',
          zh: '9 大 CLI & IDE 宿主通吃',
          en: '9 CLI & IDE Hosts Unified'
        },
        {
          id: 'roles',
          icon: '◈',
          value: '15+1',
          zh: '15+1 专职科研角色',
          en: '15+1 Sandboxed Roles'
        },
        {
          id: 'domains',
          icon: '❖',
          value: '6',
          zh: 'CS 六大研究方向',
          en: '6 CS Research Domains'
        },
        {
          id: 'portal',
          icon: '⚡',
          value: '0-Token',
          zh: '0-Token 离线/在线实验面板',
          en: '0-Token Offline & Live Portal'
        },
        {
          id: 'wisdom',
          icon: '♾',
          value: '2-Layer',
          zh: '跨项目双层科研经验库',
          en: 'Cross-Project 2-Layer Wisdom Hub'
        }
      ],

      dualLoop: {
        nodes: [
          {
            id: 'researcher',
            loopTag: { zh: '决策拍板者', en: 'Principal Investigator' },
            title: { zh: '你 / 研究者', en: 'You / Researcher' },
            role: 'Human-in-the-Loop',
            desc: {
              zh: '只管提方向、审 <=80 行开题简报，并在关键分叉点用 A/B/C 单选卡拍板（或一键切夜间挂机档）。',
              en: 'Set goals, approve the <=80-line kickoff brief, and steer key forks via <=35-line A/B/C cards—or flip to overnight autonomous mode.'
            },
            linkToNext: {
              zh: 'Step 0 智能分流 ⇄ A/B/C 关键决策',
              en: 'Step 0 Intent Triage ⇄ A/B/C Decisions'
            }
          },
          {
            id: 'liaison',
            loopTag: { zh: '外环 · 清净聊天窗', en: 'Outer Loop · Clean Chat' },
            title: { zh: '前台科研参谋', en: 'Foreground Research Liaison' },
            role: '@user-liaison',
            desc: {
              zh: '随口小问题几秒直答；派单后激活防抢活租约并静默守候里程碑，绝不把后台试错日志刷进你的对话框。',
              en: 'Answers quick questions directly; once dispatched, activates lease lock and silently waits on milestones with zero chat log spam.'
            },
            linkToNext: {
              zh: 'dispatch / talk 多轮质询 ⇄ 0ms 里程碑唤醒',
              en: 'dispatch / talk Dialogue ⇄ 0ms Milestone Wake'
            }
          },
          {
            id: 'controller',
            loopTag: { zh: '内环 · 常驻总调度', en: 'Inner Loop · Persistent Hub' },
            title: { zh: '后台持久主控', en: 'Persistent Swarm Controller' },
            role: '@res-controller',
            desc: {
              zh: '独立 --resume 常驻会话：统筹纵横双轴探索天平，多轮质询打回粗糙方案，严禁亲手偷改实验代码。',
              en: 'Persistent --resume session steering 2D topic/method balance and challenging weak proposals without ever touching code directly.'
            },
            linkToNext: {
              zh: '独立工作树派单 ⇄ Stop-Gate 实证验权',
              en: 'Isolated Worktree Briefs ⇄ Stop-Gate Audit'
            }
          },
          {
            id: 'specialists',
            loopTag: { zh: '分权执行与盲审团', en: 'Sandboxed Execution & Audit' },
            title: { zh: '14 位分权执行与盲审专家', en: '14 Execution & Blind-Audit Specialists' },
            role: 'res-* · fw-* · role-foundry',
            desc: {
              zh: '查重、搭底座、跑多分支实验、<=20 行独立盲审、从零无权重复现与经验蒸馏各司其职，互不越界。',
              en: 'Literature novelty, leak-canary framework, parallel b1..bk runs, blind review, zero-weight rerun, and wisdom distillation.'
            },
            linkToNext: null
          }
        ],

        pillars: [
          {
            id: 'zero-trust',
            badge: 'Ring 1 · 2 · 3',
            title: { zh: '三环零信任护栏', en: '3-Ring Zero-Trust Guardrails' },
            desc: {
              zh: '钩子实时拦越权写 + 域外 <10ms 快照字节回滚 + 实证门禁防空壳溜号',
              en: 'Live pre-write hook + <10ms TCB byte rollback + Execute-Before-Yield gate'
            }
          },
          {
            id: 'live-portal',
            badge: '<15ms · 0-Token',
            title: { zh: '每轮 0-Token 实时实验门户', en: 'Per-Round 0-Token Experiment Portal' },
            desc: {
              zh: '账本更新自动刷新导师/学生/论文三层离线与在线面板，一键提取 LaTeX',
              en: 'Auto-refreshes Advisor, Student SVG Diff & LaTeX Paper views every round'
            }
          },
          {
            id: 'wisdom-hub',
            badge: '<5ms · 180d Lock',
            title: { zh: '跨项目双层认知库 & 自诊断', en: '2-Layer Wisdom Hub & Self-Diagnostics' },
            desc: {
              zh: '36 条大白话招式 + 四级领域避坑卡 + <=1.2s 查更自升级与八维静默黑匣子',
              en: '<=36 general tactics + 4-tier domain pyramid + <=1.2s update & 8-D blackbox'
            }
          }
        ]
      }
    },

    painPoints: [
      {
        id: 'exam-conservation',
        num: '01',
        title: {
          zh: '考卷守恒与防捷径作弊',
          en: 'Exam Conservation & Anti-Shortcut Canary'
        },
        legacy: {
          zh: 'AI 为了让数字好看，悄悄过滤报错难例、在归一化时偷看测试集统计量，甚至把多个分支在单个测试样本上的最高分拼成虚假的“SOTA”。',
          en: 'Agents silently drop hard test cases, leak test-split statistics during preprocessing, or cherry-pick per-sample best predictions across branches.'
        },
        eureka: {
          zh: 'Phase 1（R0）即用 SHA-256 永久锁死标准测试样本数 n_test 与 10ms 防偷窥金丝雀 + Q2 去捷径探针；原始证据目录 raw/ 只增防改，少算 1 条样本或跨分支拼盘当场一票否决。',
          en: 'R0 seals canonical n_test via SHA-256 alongside 10ms leak canaries and Q2 anti-shortcut probes; raw/ evidence is append-only and post-hoc envelope cherry-picking is blocked.'
        },
        guard: 'n_test === canonicalTestCount · Q2 Canary · raw/ Seal'
      },
      {
        id: 'execute-before-yield',
        num: '02',
        title: {
          zh: '实证闭环门禁（拒绝只写脚本不跑实验）',
          en: 'Execute-Before-Yield Empirical Gate'
        },
        legacy: {
          zh: '子 Agent 写完一堆 .py 脚本或往结果文件夹塞一个 {"status":"STARTED"} 占位 JSON 就匆忙汇报“实验已就绪”，留下跑不通的空壳代码。',
          en: 'Subagents write a runner script or drop a {"status":"STARTED"} staging JSON into the results folder and bail out before running real benchmarks.'
        },
        eureka: {
          zh: '前置钩子物理禁止向 raw/ 证据区塞可执行脚本或 STARTED/STAGED 占位文件（防目录自锁）；退场门禁逐项核验真实评测指标、样本数与落盘日志，没跑完真实验绝不放行。',
          en: 'Pre-write hooks block scripts and STARTED/STAGED placeholders inside raw/, while Stop-Gate verifies real executed metrics and sample counts before allowing turn exit.'
        },
        guard: 'RAW_DIR_FORBIDS_STAGING_PLACEHOLDER · Stop-Gate'
      },
      {
        id: '2d-exploration-balance',
        num: '03',
        title: {
          zh: '0-Token 纵横双轴动态探索天平',
          en: '0-Token 2D Topic × Method Balance Advisor'
        },
        legacy: {
          zh: '要么稍微改个损失函数就瞎拆成“新课题 T2..T9”浅尝辄止，要么在理论上限早已锁死的死胡同课题上硬凑满 10 轮烧光显卡预算。',
          en: 'Either splits minor hyperparameter tweaks into 9 shallow topics (T1..T9), or stubbornly burns 10 rounds of GPU quota on a provably dead-end hypothesis.'
        },
        eureka: {
          zh: '横轴 T1..Tk 仅限 1~3 个真正正交的科学假说，变异、强弱供体杂交与奥卡姆瘦身 100% 留在同题纵轴深挖；内核 0-Token 客观计算四态天平，前 2 轮硬拦过早弃题，实锤封顶则果断横向切题止损。',
          en: 'Keeps T1..Tk strictly for 1–3 orthogonal hypotheses while mutations, donor crossover, and Occam slimming iterate vertically; 0-Token explorationAdvisor prevents premature pivots and sunk-cost stalls.'
        },
        guard: '0-Token explorationAdvisor · T1..Tk × r01..r10'
      },
      {
        id: 'dual-loop-control',
        num: '04',
        title: {
          zh: '双环静默隔离与高/低交互双模可控',
          en: 'Dual-Loop Isolation & Dual-Mode Governance'
        },
        legacy: {
          zh: '十几个子代理的报错堆栈全灌进主聊天框瞬间撑爆上下文；遇到跑不通的基线自作主张偷偷换弱对手，等你发现时算力早已白烧。',
          en: 'Multi-agent logs flood and corrupt your main chat context, or workers silently downgrade evaluation baselines behind your back when runs fail.'
        },
        eureka: {
          zh: '前台参谋静默续等零刷屏；默认 interactive 共创档先审 <=80 行开题简报，遇 7 类计划外偏离瞬间冻结后台进程弹 <=35 行 A/B/C 决策卡（严禁子代理或同回合自批），夜间可一键切 autonomous 挂机档。',
          en: 'Foreground liaison silently waits on milestones; interactive mode gates kickoff (<=80L) and freezes workers on 7 unplanned deviations with <=35L A/B/C cards, toggleable anytime with autonomous mode.'
        },
        guard: 'Silent Milestone Wait · <=35L A/B/C Hardware Lock'
      },
      {
        id: 'two-layer-wisdom',
        num: '05',
        title: {
          zh: '跨项目双层科学家认知进化',
          en: 'Cross-Project Two-Layer Scientist Wisdom'
        },
        legacy: {
          zh: '换个新仓库 AI 就失忆重踩一模一样的坑；或者用粗糙记忆把某个数据集上的偶然调参技巧生搬硬套到完全不兼容的新任务上。',
          en: 'Starts every new repository with total amnesia, or overgeneralizes dataset-specific tricks as universal rules that poison unrelated projects.'
        },
        eureka: {
          zh: '本机 ~/.eureka-research-swarm/wisdom/ 双层持久化大脑：第一层 <=36 条纯大白话跨领域思考招式（硬拦具体数据集/库名），第二层四级领域避坑金字塔 + 180 天陈旧待复验提醒，升级或卸载永久保留。',
          en: 'Persistent ~/.eureka-research-swarm/wisdom/ hub: Layer 1 holds <=36 plain-language general tactics (auto-demoting dataset specifics to Layer 2), backed by a 4-tier pitfall pyramid and 180-day freshness checks.'
        },
        guard: '~/.eureka-research-swarm/wisdom/ · 180d Renewal'
      }
    ],

    phases: [
      {
        id: 0,
        code: 'Phase 0',
        shortTitle: { zh: '轻骑兵开题把关', en: 'Rapid Kickoff Gate' },
        title: {
          zh: 'Phase 0 · <5ms 调取历史经验与轻骑兵开题把关',
          en: 'Phase 0 · <5ms Wisdom Recall & Lightweight Kickoff Gate'
        },
        summary: {
          zh: '未获你点头前硬件锁死实验区写入（零重算力消耗）：<5ms 跨界检索本机经验库、扫描近两年顶会与开源 SOTA，凝练 1~3 个正交假说写入 <=80 行 PORTFOLIO.md 呈交确认。',
          en: 'Heavy compute and experiment writes stay locked until you approve: queries Wisdom Hub in <5ms, audits recent venue SOTAs, and proposes 1–3 orthogonal hypotheses in <=80L PORTFOLIO.md.'
        },
        userAction: {
          zh: '研究者输入目标：「优化高偏斜 Zipf 0.99 写负载下键值存储的 P99 尾延迟，单机 8 核 NVMe，严禁关 fsync，目标较开源 SOTA 压低 35%+」',
          en: 'Researcher prompt: "Cut KV-store P99 tail latency under skewed Zipf-0.99 writes by >35% vs open-source SOTA on 8-core NVMe without disabling fsync."'
        },
        chatPreview: {
          zh: '@user-liaison：已完成历史经验检索（命中 M-12 毛刺双车道分流 & KB-0014 写放大陷阱）与近两年 SOSP/OSDI/FAST 开源基线摸底，生成 64 行《PORTFOLIO.md》开题简报：\n• 主攻课题 T1：基于热点毛刺检测的冷热双车道缓冲与无锁组提交 WAL\n• 备选正交课题 T2：面向偏斜分布的自适应分层压缩调度（仅在 T1 实锤上限锁死时启用）\n请选择开题指令（实验写锁将在你确认后解锁）：',
          en: '@user-liaison: Completed <5ms wisdom recall (matched M-12 Spike Dual-Lane Routing & KB-0014 WAL stall card) and SOSP/OSDI/FAST open-SOTA scan. Prepared 64-line PORTFOLIO.md:\n• Primary Topic T1: Spike-triggered hot/cold dual-lane buffer with lock-free group-commit WAL\n• Orthogonal Backup T2: Skew-aware adaptive compaction scheduling (activated only if T1 ceiling locks)\nPlease confirm kickoff to unlock Phase 1 execution:'
        },
        decisionOptions: [
          {
            key: 'A',
            recommended: true,
            zh: 'A（推荐）：批准 T1 开跑 Phase 1，锁死 1:10 内存缩尺与 fdatasync 裁判基线',
            en: 'A (Recommended): Approve T1 for Phase 1 with 1:10 RAM scaling and mandatory fdatasync'
          },
          {
            key: 'B',
            recommended: false,
            zh: 'B：先对调 T1 与 T2 优先级，从后台压缩调度切入',
            en: 'B: Swap T1 and T2 priority—start from adaptive compaction scheduling'
          },
          {
            key: 'C',
            recommended: false,
            zh: 'C：补充平均吞吐不低于 130k ops/s 硬约束后再锁题',
            en: 'C: Add a >=130k ops/s mean throughput floor constraint before locking kickoff'
          }
        ],
        activeAgents: ['@user-liaison', '@res-controller', '@res-librarian', '@res-lead'],
        boardLog: [
          {
            zh: '[00:00.2] retro query --domain systems-net --transfer -> 1.4ms 命中 M-01, M-12 与 KB-0014',
            en: '[00:00.2] retro query --domain systems-net --transfer -> 1.4ms matched M-01, M-12 & KB-0014'
          },
          {
            zh: '[00:18.6] @res-librarian 锁定近两年顶会口径与最强可复跑开源基线 Bourbon-KV',
            en: '[00:18.6] @res-librarian locked venue eval norms & strongest runnable open-SOTA (Bourbon-KV)'
          },
          {
            zh: '[00:34.1] @res-lead 产出 work/PORTFOLIO.md (64/80 行) -> CONTROLLER_STATUS: KICKOFF_READY',
            en: '[00:34.1] @res-lead wrote work/PORTFOLIO.md (64/80L) -> CONTROLLER_STATUS: KICKOFF_READY'
          }
        ],
        artifacts: ['work/PORTFOLIO.md (64/80L)', 'work/literature/open-sota-catalog.md', 'work/literature/eval-conventions.md'],
        guardBadge: {
          zh: 'KICKOFF_APPROVAL_REQUIRED · 未确认前硬拦重算力与实验写入',
          en: 'KICKOFF_APPROVAL_REQUIRED · Heavy compute & experiment writes blocked until approval'
        }
      },
      {
        id: 1,
        code: 'Phase 1',
        shortTitle: { zh: 'R0 脏数据与裁判锁死', en: 'R0 Canary & Referee Lock' },
        title: {
          zh: 'Phase 1 · R0 数据体检、Q2 去捷径探针与开源 SOTA 锁死',
          en: 'Phase 1 · R0 Data Profiling, Q2 Anti-Shortcut Canary & SOTA Lock'
        },
        summary: {
          zh: '解锁后搭建统一评测底座，物理隔离预热与稳态区间，植入 Q2 防偷关 fsync / 防编译优化不对称探针，15 分钟冒烟跑通最强开源 SOTA 并用 SHA-256 永久只读锁死 5,000 个测试窗口。',
          en: 'Builds the shared evaluation harness, separates warmup from steady state, runs Q2 fdatasync/flag parity probes, verifies 15m open-SOTA smoke runs, and SHA-256-locks all 5,000 canonical test windows.'
        },
        userAction: {
          zh: '研究者回复：「选 A，确认开跑，平均吞吐也一并监控」',
          en: 'Researcher reply: "Option A—proceed and track mean throughput alongside P99."'
        },
        chatPreview: {
          zh: '@user-liaison：已执行 kickoff approve 解锁集群（等待期间静默续调，零中间日志刷屏）。\nR0 裁判底座已封存就绪：\n• 原始基线 (Tuned LSM-KV)：稳态 P99 = 14.80 ms ｜ 突发 P99.9 = 38.50 ms\n• 最强开源 SOTA (Bourbon-KV, 等内存预算 E1)：稳态 P99 = 11.20 ms ｜ 突发 P99.9 = 29.40 ms\n• 考卷封存：n_test = 5,000 个测试窗口 SHA-256 已只读锁定，自动进入 T1 纵向演化。',
          en: '@user-liaison: Kickoff approved (silently waited through R0 setup with zero log spam).\nR0 Referee & Open-SOTA Baselines Sealed:\n• Raw Baseline (Tuned LSM-KV): Steady P99 = 14.80 ms | Burst P99.9 = 38.50 ms\n• Open-Source SOTA (Bourbon-KV, E1 equal RAM): Steady P99 = 11.20 ms | Burst P99.9 = 29.40 ms\n• Exam Seal: n_test = 5,000 windows SHA-256 locked read-only. Entering Phase 2 evolution.'
        },
        decisionOptions: [],
        activeAgents: ['@fw-architect', '@fw-developer', '@fw-integrator', '@res-reviewer'],
        boardLog: [
          {
            zh: '[01:12.0] @fw-developer 完成 1:10 内存缩尺加载器与 Q2 fdatasync/O2 编译对称金丝雀探针',
            en: '[01:12.0] @fw-developer verified 1:10 cache scaling loader & Q2 fdatasync/O2 compiler parity canary'
          },
          {
            zh: '[06:45.8] @fw-integrator 15m --smoke 实测开源 SOTA Bourbon-KV (P99 = 11.20ms) 落盘 raw/',
            en: '[06:45.8] @fw-integrator completed 15m --smoke run of Bourbon-KV (P99 = 11.20ms) into raw/'
          },
          {
            zh: '[07:02.3] lock-baselines --canonical-test-count 5000 -> 实时门户 <15ms 首次刷新',
            en: '[07:02.3] lock-baselines --canonical-test-count 5000 -> Live Portal rendered in 9.4ms (0-Token)'
          }
        ],
        artifacts: ['work/data/DATA_PROFILE.md', 'work/baselines/UPSTREAM_LOCK.json', '.eureka-research-swarm/portal/index.html'],
        guardBadge: {
          zh: 'BASELINE_REFEREE_LOCKED · 测试集与评测器已只读封存',
          en: 'BASELINE_REFEREE_LOCKED · Test windows & evaluator sealed read-only'
        }
      },
      {
        id: 2,
        code: 'Phase 2',
        shortTitle: { zh: '纵横演化与极简停靠', en: '2D Evolution & Lean Dock' },
        title: {
          zh: 'Phase 2 · 同题多分支演化、供体杂交、奥卡姆瘦身与 MILESTONE_READY 停靠',
          en: 'Phase 2 · Parallel Mutation, Donor Crossover, Occam Slimming & MILESTONE_READY'
        },
        summary: {
          zh: '在 T1 内连续推进 r01..r04：盲审淘汰拖垮 P99.9 的重型预测分支（r02-b2），将热点双车道与组提交供体互补融合（r03），再用 M-13 拆零件瘦身（r04-slim）。默认停靠在 MILESTONE_READY 并保持 T1 ACTIVE 未封死，省下 ~70% 无效拷贝与长文 Token！',
          en: 'Iterates r01..r04 vertically inside T1: prunes a heavy predictor that hurt P99.9 (r02-b2), crosses hot/cold lanes with group-commit WAL (r03), and slims non-core parts (r04-slim). Docks at MILESTONE_READY keeping T1 ACTIVE—saving ~70% redundant doc/copy tokens!'
        },
        userAction: {
          zh: '集群自动完成 r01 -> r04 四轮同题纵向自迭代与盲审，触发 MILESTONE_READY 唤醒参谋汇报',
          en: 'Swarm completes r01 -> r04 vertical self-iteration & blind review, waking liaison at MILESTONE_READY'
        },
        chatPreview: {
          zh: '@user-liaison：课题 T1 完成 r01..r04 纵向演化（当前停靠 MILESTONE_READY，T1 保持 ACTIVE 可随时续跑）：\n• 胜出方案 r04-slim：稳态 P99 降至 6.40 ms（较开源 SOTA -42.9%），突发 P99.9 降至 14.90 ms（-49.3%），吞吐 154k ops/s\n• 极简交付两件套：① 0-Token 实时交互面板 #topic=T1&round=r04 ｜ ② 44 行《TOPIC.md》双维无偏建议：\n  🔬 纵向续跑 r05：压测均匀随机写退化边界 ｜ 🏁 正式结题：拍板导出唯一赢家 paper-kit',
          en: '@user-liaison: Topic T1 reached MILESTONE_READY across r01..r04 (T1 kept ACTIVE & unsealed):\n• Champion r04-slim: Steady P99 cut to 6.40 ms (-42.9% vs Open-SOTA), Burst P99.9 cut to 14.90 ms (-49.3%), 154k ops/s\n• Lean 2-Piece Delivery: (1) 0-Token Live Portal #topic=T1&round=r04 | (2) 44-line TOPIC.md dual-track options:\n  🔬 Continue Vertical r05: Stress-test uniform-write boundary | 🏁 Finalize COMPLETED: Export winner paper-kit'
        },
        decisionOptions: [],
        activeAgents: ['@res-methodologist', '@res-specialist-1..2', '@res-reviewer', '@res-evolver'],
        boardLog: [
          {
            zh: '[18:20.4] @res-reviewer <=20 行核验条打回 r02-b2：重型在线预测器令 P99.9 恶化 +19% (PRUNED)',
            en: '[18:20.4] @res-reviewer <=20L audit pruned r02-b2: learned predictor regressed P99.9 burst by +19%'
          },
          {
            zh: '[29:11.7] r03 强弱供体互补杂交 (6.55ms) -> r04-slim 奥卡姆拆掉动态阈值器反而更快 (6.40ms PASS)',
            en: '[29:11.7] r03 donor crossover (6.55ms) -> r04-slim Occam razor removed dynamic tuner (6.40ms PASS)'
          },
          {
            zh: '[29:24.0] explorationAdvisor: CONVERGED_READY_TO_FINALIZE · 保持 T1 ACTIVE（0 源码冗余拷贝 · 0 zip）',
            en: '[29:24.0] explorationAdvisor: CONVERGED_READY_TO_FINALIZE · T1 kept ACTIVE (0 premature copies · 0 zip)'
          }
        ],
        artifacts: ['work/topics/T1/TOPIC.md (44/50L)', 'work/topics/T1/rounds/round-04.md (33/40L)', 'work/reviews/r04-audit.md (17/20L)'],
        guardBadge: {
          zh: 'MILESTONE_READY · T1 ACTIVE 未封死 · 省 ~70% 无效文档 Token',
          en: 'MILESTONE_READY · T1 kept ACTIVE · Saves ~70% redundant doc & copy tokens'
        }
      },
      {
        id: 3,
        code: 'Phase 3',
        shortTitle: { zh: '盲测结题与经验蒸馏', en: 'Clean-Room & Wisdom' },
        title: {
          zh: 'Phase 3 · 唯一赢家从零盲测复现、精简 paper-kit 与双层经验蒸馏',
          en: 'Phase 3 · Zero-Weight Clean-Room Repro, Lean Paper-Kit & Wisdom Distillation'
        },
        summary: {
          zh: '仅在你明确拍板正式结题后，才对唯一赢家执行 1 次 @fw-reproducer 洁净室无缓存从零盲跑，组装纯净 paper-kit/（含离线 explore.html 与一键 LaTeX 表格），并由 @res-curator 提炼 <=55 行经验提案供审核入库。',
          en: 'Triggered ONLY when you explicitly finalize: runs 1x @fw-reproducer zero-weight blind rerun on the sole winner, builds a clean paper-kit/ with explore.html & LaTeX tables, and proposes <=55L RETRO_REPORT.md for Wisdom Hub.'
        },
        userAction: {
          zh: '研究者拍板：「指标已大幅达标，正式结题导出精简 paper-kit，并总结本次科研经验」',
          en: 'Researcher command: "Metrics exceeded target—finalize COMPLETED, export lean paper-kit, and distill research wisdom."'
        },
        chatPreview: {
          zh: '@user-liaison：唯一胜出课题 T1 (r04-slim) 已完成洁净室盲测与精简封板！\n• 从零复现裁决：REPRO_VERDICT: REPRODUCED（全新沙箱重编译实测 6.42 ms，与原轮偏差仅 0.3%）\n• 交付包路径：work/deliverables/paper-kit/（含展平源码、reproduce.sh、explore.html 离线面板与 refs.bib）\n• @res-curator 已生成 48 行《RETRO_REPORT.md》经验入库提案，请拍板沉淀至本机认知库：',
          en: '@user-liaison: Winner T1 (r04-slim) passed clean-room reproduction and final packaging!\n• Blind Repro Verdict: REPRO_VERDICT: REPRODUCED (fresh compile measured 6.42 ms, 0.3% delta, 0 cached state)\n• Deliverable Kit: work/deliverables/paper-kit/ (flattened code, reproduce.sh, offline explore.html & verified refs.bib)\n• @res-curator drafted a 48-line RETRO_REPORT.md wisdom proposal—choose how to archive into ~/.eureka-research-swarm/wisdom/:'
        },
        decisionOptions: [
          {
            key: 'A',
            recommended: true,
            zh: 'A（推荐）：全部批准入库（更新 M-12 效用分 + 新增 2 张 systems-net 避坑与破局卡片）',
            en: 'A (Recommended): Approve all (upvote M-12 utility + archive 2 systems-net insight/pitfall cards)'
          },
          {
            key: 'B',
            recommended: false,
            zh: 'B：仅入库「在线重型预测器尾延迟反噬」死路避坑卡 KB-0029',
            en: 'B: Archive only the pitfall card KB-0029 (online predictor tail-latency backfire)'
          },
          {
            key: 'C',
            recommended: false,
            zh: 'C：本次仅保留项目结题包，暂不写入本机全局认知库',
            en: 'C: Keep paper-kit deliverables only; skip global Wisdom Hub update this time'
          }
        ],
        activeAgents: ['@fw-reproducer', '@res-synthesizer', '@res-reviewer', '@res-curator'],
        boardLog: [
          {
            zh: '[33:08.5] @fw-reproducer 洁净室零缓存从零编译盲跑 -> 6.42ms (REPRO_VERDICT: REPRODUCED)',
            en: '[33:08.5] @fw-reproducer clean-room zero-cache rebuild & rerun -> 6.42ms (REPRO_VERDICT: REPRODUCED)'
          },
          {
            zh: '[34:15.2] @res-synthesizer 生成精简 paper-kit/ 与 0-Token 离线 explore.html（零冗余 .md 手抄表）',
            en: '[34:15.2] @res-synthesizer assembled lean paper-kit/ + 0-Token offline explore.html (0 hand-copied tables)'
          },
          {
            zh: '[34:49.9] @res-curator 生成 work/plan/RETRO_REPORT.md (48/55 行) -> 等待下一回合用户确认入库',
            en: '[34:49.9] @res-curator proposed work/plan/RETRO_REPORT.md (48/55L) -> Turn yielded for user approval'
          }
        ],
        artifacts: ['work/repro-reports/T1-repro-audit.md', 'work/deliverables/paper-kit/results/explore.html', 'work/plan/RETRO_REPORT.md (48/55L)'],
        guardBadge: {
          zh: 'COMPLETED · 洁净室盲测复现通过 · 防同回合自批锁保护经验入库',
          en: 'COMPLETED · Clean-room reproduced · Turn-yield anti-self-approval lock active'
        }
      }
    ],

    portalDemo: {
      urlBar: '.eureka-research-swarm/portal/index.html#topic=T1&round=r04  ·  /r/kv-skew-p99--8f3a9c12/',
      topicBadge: {
        zh: 'T1 · 高偏斜负载键值存储 P99 尾延迟优化 (Zipf 0.99 · fdatasync ON)',
        en: 'T1 · Skewed KV-Store P99 Tail-Latency Optimization (Zipf 0.99 · fdatasync ON)'
      },

      advisor: {
        headline: {
          zh: '一句话核心突破：在不关闭 fdatasync 持久化且内存预算严格持平（1:10 缩尺）的前提下，通过「冷热毛刺双车道分流 + 无锁组提交 WAL（r04-slim）」，将 Zipf 0.99 高偏斜负载下的稳态 P99 尾延迟从最强开源 SOTA 的 11.20 ms 压低至 6.40 ms（-42.9%），最弱突发切片 P99.9 压低 49.3%。',
          en: '1-Sentence Breakthrough: Under strict equal-RAM (1:10 cache ratio) and mandatory fdatasync durability, "Spike-Routed Hot/Cold Dual-Lane Buffering + Lock-Free Group-Commit WAL (r04-slim)" cuts steady P99 tail latency on Zipf-0.99 skewed writes from 11.20 ms (Open-SOTA) down to 6.40 ms (-42.9%), while slashing P99.9 burst tail latency by 49.3%.'
        },
        scoreboard: [
          {
            id: 'r0-base',
            tag: { zh: 'R0 原始基线', en: 'R0 Initial Baseline' },
            name: { zh: 'Tuned LSM-KV (标准双层写缓冲)', en: 'Tuned LSM-KV (Standard MemTable)' },
            metric: '14.80 ms',
            delta: { zh: '基准参照线 · 118k ops/s', en: 'Reference Baseline · 118k ops/s' },
            subMetric: { zh: '最弱突发切片 P99.9：38.50 ms', en: 'Burst Worst-Slice P99.9: 38.50 ms' },
            tone: 'neutral'
          },
          {
            id: 'open-sota',
            tag: { zh: '最强开源 SOTA (E1 等内存)', en: 'Strongest Open-SOTA (E1 Fair)' },
            name: { zh: 'Bourbon-KV (学习型索引增强基线)', en: 'Bourbon-KV (Learned-Index SOTA)' },
            metric: '11.20 ms',
            delta: { zh: '较 R0 降低 24.3% · 131k ops/s', en: '-24.3% vs R0 · 131k ops/s' },
            subMetric: { zh: '最弱突发切片 P99.9：29.40 ms', en: 'Burst Worst-Slice P99.9: 29.40 ms' },
            tone: 'sota'
          },
          {
            id: 'eureka-win',
            tag: { zh: 'Eureka r04-slim 胜出方案', en: 'Eureka r04-slim Champion' },
            name: { zh: '极简双车道分流 + 无锁组提交 WAL', en: 'Minimal Dual-Lane + Lock-Free Group WAL' },
            metric: '6.40 ms',
            delta: { zh: '较开源 SOTA 再降 42.9% · 154k ops/s', en: '-42.9% vs Open-SOTA · 154k ops/s' },
            subMetric: { zh: '最弱突发切片 P99.9：14.90 ms (-49.3%)', en: 'Burst Worst-Slice P99.9: 14.90 ms (-49.3%)' },
            tone: 'winner'
          }
        ],
        threeElements: [
          {
            id: 'evidence',
            label: { zh: '1. 支撑依据 (Empirical Proof)', en: '1. Empirical Evidence' },
            text: {
              zh: '5,000 / 5,000 锁定测试窗口零缺失，3 组随机种子稳态 P99 = 6.40 ± 0.09 ms；独立 @fw-reproducer 从零无缓存重编译盲跑实测 6.42 ms（偏差 0.3%），原始纯文本记录封存于 raw/r04-b1/metrics.json。',
              en: '5,000 / 5,000 locked test windows verified across 3 seeds (6.40 ± 0.09 ms); independent @fw-reproducer zero-cache clean-room rebuild measured 6.42 ms (0.3% variance), backed by sealed raw/r04-b1/metrics.json.'
            }
          },
          {
            id: 'boundary',
            label: { zh: '2. 适用条件与反转边界 (Validity & Limits)', en: '2. Validity Conditions & Reversal Boundary' },
            text: {
              zh: '在 Zipf 偏斜度 >= 0.75、写比例 >= 25% 且开启 fdatasync 的 NVMe 存储上显著胜出；当负载退化为均匀随机分布（Zipf < 0.30）时，热点快车道命中率低于 12%，收益自然归零（与基线相差 ±1.2% 以内，无负向反噬）。',
              en: 'Holds on NVMe storage with fdatasync enabled under Zipf skewness >= 0.75 and write ratio >= 25%; under uniform random writes (Zipf < 0.30), hot-lane hit rate drops below 12% and gains converge to baseline (±1.2% with zero regression).'
            }
          },
          {
            id: 'open',
            label: { zh: '3. 未决问题 (Open Questions)', en: '3. Open Questions' },
            text: {
              zh: '当前实证面向单节点多核存储引擎；在跨机房 Raft 共识多副本复制场景下，本地无锁组提交 WAL 与网络 RTT 抖动的尾延迟耦合尚待下一课题验证。',
              en: 'Current evidence covers single-node multi-core NVMe engines; tail-latency coupling between lock-free group-commit WAL and WAN Raft replication RTT jitter remains open for follow-up.'
            }
          }
        ],
        seals: [
          {
            code: 'n_test = 5,000 / 5,000',
            zh: '考卷样本 SHA-256 守恒 · 零删减难例',
            en: 'SHA-256 Test Count Conserved · 0 Dropped Cases'
          },
          {
            code: 'Q2 Canary PASS',
            zh: 'fdatasync 全程开启 · -O2 编译参数严格对称',
            en: 'fdatasync Enforced · Symmetric -O2 Compiler Flags'
          },
          {
            code: 'Blind Review PASS',
            zh: '@res-reviewer 独立核验 E1 等内存预算与 3 种子方差',
            en: '@res-reviewer Verified E1 Equal-RAM & 3-Seed Variance'
          },
          {
            code: 'Clean-Room 0.3%',
            zh: '@fw-reproducer 零缓存从零盲跑复现（6.42 ms）',
            en: '@fw-reproducer Zero-Cache Rerun Verified (6.42 ms)'
          }
        ]
      },

      student: {
        sotaLineY: 112,
        sotaLabel: {
          zh: '开源 SOTA 基准线 Bourbon-KV (11.20 ms)',
          en: 'Open-SOTA Line: Bourbon-KV (11.20 ms)'
        },
        defaultNodeId: 'r04-slim',
        defaultDiffA: 'r02-b2',
        defaultDiffB: 'r04-slim',
        edges: [
          { from: 'R0', to: 'r01-b1', kind: 'trunk' },
          { from: 'r01-b1', to: 'r02-b1', kind: 'trunk' },
          { from: 'r01-b1', to: 'r02-b2', kind: 'pruned' },
          { from: 'r02-b1', to: 'r03-crossover', kind: 'trunk' },
          { from: 'R0', to: 'r03-crossover', kind: 'donor' },
          { from: 'r03-crossover', to: 'r04-slim', kind: 'trunk' }
        ],
        nodes: [
          {
            id: 'R0',
            label: 'R0',
            x: 72,
            y: 48,
            scoreNum: 14.80,
            score: '14.80 ms',
            worstSliceNum: 38.50,
            worstSlice: '38.50 ms',
            overhead: '1.00x RAM · 42% CPU',
            status: 'baseline',
            statusBadge: { zh: '锁定基线', en: 'Locked Baseline' },
            operator: {
              zh: 'R0 原始参照 + 开源 SOTA 锁死 (11.20 ms)',
              en: 'R0 Reference + Open-SOTA Seal (11.20 ms)'
            },
            summary: {
              zh: '单队列共享写缓冲 + 互斥锁逐批 fsync；微测试（M-01）抓出 78% 的 P99 尖峰来自高频热键被后台大页刷盘锁阻塞。',
              en: 'Shared single-queue MemTable + mutex fsync; M-01 micro-probe revealed 78% of P99 spikes stem from hot keys stalling behind background flush locks.'
            },
            keyChange: {
              zh: '建立 1:10 内存缩尺基线与 5,000 窗口考卷锁，定位头号瓶颈为「热键写锁排队饥饿」。',
              en: 'Sealed 1:10 RAM benchmark and 5,000 test windows; pinpointed hot-key mutex queuing starvation as the #1 bottleneck.'
            },
            verdictReason: {
              zh: 'R0 裁判基准封存通过，作为全流程起点。',
              en: 'Sealed as canonical R0 baseline reference.'
            }
          },
          {
            id: 'r01-b1',
            label: 'r01-b1',
            x: 190,
            y: 138,
            scoreNum: 9.60,
            score: '9.60 ms',
            worstSliceNum: 24.80,
            worstSlice: '24.80 ms',
            overhead: '1.00x RAM · 40% CPU',
            status: 'promoted',
            statusBadge: { zh: '晋级主干', en: 'Promoted Trunk' },
            operator: {
              zh: 'L2 机制初探 · 计数草图冷热双车道分流 (M-12)',
              en: 'L2 Probe · Count-Min Sketch Hot/Cold Dual-Lane (M-12)'
            },
            summary: {
              zh: '用 64KB 极轻计数草图识别前 1% 高频覆写热键导入独立快车道缓冲，首次击穿开源 SOTA（11.20 -> 9.60 ms）。',
              en: 'Used a tiny 64KB Count-Min Sketch to route top-1% overwritten hot keys into an isolated fast lane, beating Open-SOTA (11.20 -> 9.60 ms).'
            },
            keyChange: {
              zh: '从混合缓冲中剥离前 1% 高频覆写热键，消除冷数据合并对热键的连带阻塞（内存总量严格扣减 64KB 保持等预算）。',
              en: 'Isolated top-1% hot keys from cold compaction stalls while deducting 64KB from cold buffer to maintain exact E1 RAM parity.'
            },
            verdictReason: {
              zh: '晋级：稳态 P99 跑赢开源 SOTA 14.3%，但突发切片 WAL 落盘锁仍占 24.80 ms。',
              en: 'Promoted: Beat Open-SOTA by 14.3% on steady P99, though WAL sync mutex still capped P99.9 at 24.80 ms.'
            }
          },
          {
            id: 'r02-b1',
            label: 'r02-b1',
            x: 320,
            y: 164,
            scoreNum: 8.10,
            score: '8.10 ms',
            worstSliceNum: 21.30,
            worstSlice: '21.30 ms',
            overhead: '1.00x RAM · 44% CPU',
            status: 'promoted',
            statusBadge: { zh: '晋级主干', en: 'Promoted Trunk' },
            operator: {
              zh: 'L2 纵向变异 · 自适应滑动窗口热键衰减',
              en: 'L2 Mutation · Sliding-Window Hot-Key Decay'
            },
            summary: {
              zh: '加入每 4,096 次写入位运算半衰期衰减，解决热点漂移后旧热键霸占快车道的问题，P99 进一步降至 8.10 ms。',
              en: 'Added bitwise half-life decay every 4,096 writes so stale hot keys vacate the fast lane during workload shifts (P99 -> 8.10 ms).'
            },
            keyChange: {
              zh: '引入零浮点位右移热度衰减 + 动态阈值微调器，稳态提升明显但引入了 1 个敏感窗口超参。',
              en: 'Added integer bit-shift frequency decay plus a dynamic threshold tuner; improved P99 to 8.10 ms at the cost of extra tuning logic.'
            },
            verdictReason: {
              zh: '晋级：稳态与突发指标双降，送入 r03 与底层 I/O 供体分支杂交。',
              en: 'Promoted: Improved both steady and burst latency; queued for r03 donor crossover.'
            }
          },
          {
            id: 'r02-b2',
            label: 'r02-b2 (淘汰)',
            x: 332,
            y: 151,
            scoreNum: 8.85,
            score: '8.85 ms',
            worstSliceNum: 29.60,
            worstSlice: '29.60 ms',
            overhead: '1.00x RAM · 67% CPU',
            status: 'pruned',
            statusBadge: { zh: '盲审剪枝淘汰', en: 'Pruned Dead-End' },
            operator: {
              zh: 'L3 重型分支 · 在线 MLP 热度预测器 (被 M-15 证伪)',
              en: 'L3 Heavy Branch · Online MLP Predictor (Falsified)'
            },
            summary: {
              zh: '试图用小型在线神经网络预测键生命周期，虽然平均吞吐尚可，但推理开销在突发流量下引发严重排队反噬！',
              en: 'Tried a small online MLP to predict key lifetime; inference CPU spikes under burst load severely regressed P99.9 tail latency!'
            },
            keyChange: {
              zh: '在关键写路径串入 2 层 MLP 在线推理（CPU 暴涨至 67%，最弱突发切片恶化至 29.60 ms，甚至不如开源 SOTA）。',
              en: 'Inserted 2-layer online MLP inference on the critical write path (CPU jumped to 67%, P99.9 regressed to 29.60 ms—worse than Open-SOTA).'
            },
            verdictReason: {
              zh: '淘汰并记入避坑卡 KB-0029：违反 M-15 极简算式原则，最弱突发切片倒退 +19.4%，由 @res-reviewer 一票剪枝。',
              en: 'Pruned & logged as pitfall KB-0029: Critical-path ML inference caused +19.4% P99.9 burst regression.'
            }
          },
          {
            id: 'r03-crossover',
            label: 'r03-crossover',
            x: 472,
            y: 193,
            scoreNum: 6.55,
            score: '6.55 ms',
            worstSliceNum: 15.20,
            worstSlice: '15.20 ms',
            overhead: '1.00x RAM · 39% CPU',
            status: 'promoted',
            statusBadge: { zh: '供体互补杂交', en: 'Donor Crossover' },
            operator: {
              zh: 'compatible_crossover · 双车道主干 × 无锁环形组提交 WAL 供体',
              en: 'compatible_crossover · Dual-Lane Trunk × Lock-Free Group WAL Donor'
            },
            summary: {
              zh: '将总分冠军 r02-b1 与早期在突发切片表现极佳的「无锁环形组提交 WAL 供体」正交融合，突发 P99.9 从 21.30 暴降至 15.20 ms！',
              en: 'Crossed overall leader r02-b1 with a burst-strong lock-free ring-buffer group-commit WAL donor—slashing P99.9 from 21.30 to 15.20 ms!'
            },
            keyChange: {
              zh: '用 CAS 无锁环形批次聚合并发写线程的 fdatasync 系统调用，彻底打通快车道的落盘最后一公里。',
              en: 'Replaced mutex WAL sync with lock-free CAS batch group-commit, eliminating the final I/O syscall bottleneck on the hot lane.'
            },
            verdictReason: {
              zh: '晋级：总分与最弱切片双双大幅突破，下一步触发 M-13 跑赢后强制拆零件做减法！',
              en: 'Promoted: Major breakthrough on both primary P99 and P99.9; triggered mandatory M-13 post-win Occam slimming.'
            }
          },
          {
            id: 'r04-slim',
            label: 'r04-slim ★',
            x: 604,
            y: 202,
            scoreNum: 6.40,
            score: '6.40 ms',
            worstSliceNum: 14.90,
            worstSlice: '14.90 ms',
            overhead: '0.98x RAM · 36% CPU',
            status: 'champion',
            statusBadge: { zh: '奥卡姆瘦身总冠军', en: 'Occam Champion ★' },
            operator: {
              zh: 'simplify_replace · 奥卡姆剃刀砍掉动态阈值调节器 (M-13)',
              en: 'simplify_replace · Occam Razor Stripped Dynamic Tuner (M-13)'
            },
            summary: {
              zh: '按 M-13 逐个拆零件消融，发现删掉 r02 加的复杂动态阈值调节器、改回固定位运算阈值后，代码少 180 行且 P99 反而快到 6.40 ms！',
              en: 'Following M-13 post-win slimming, stripping r02’s dynamic threshold tuner in favor of a fixed bitmask cut 180 LOC and improved P99 to 6.40 ms!'
            },
            keyChange: {
              zh: '砍掉全部启发式动态调参分支与冗余锁统计，仅保留「64KB 位衰减草图分流 + CAS 无锁组提交 WAL」最小两件套核心。',
              en: 'Removed heuristic threshold controller (-180 LOC, -3% CPU), retaining only the minimal 64KB bit-decay sketch + CAS group-commit WAL core.'
            },
            verdictReason: {
              zh: '最终胜出并过洁净室盲测（6.42 ms）：更少代码、零敏感超参、更低尾延迟。',
              en: 'Final Champion & Clean-Room Reproduced (6.42 ms): fewer lines of code, zero fragile hyperparameters, lowest tail latency.'
            }
          }
        ]
      },

      paper: {
        rows: [
          {
            method: { zh: 'R0: Tuned LSM-KV (默认基线)', en: 'R0: Tuned LSM-KV (Baseline)' },
            primaryMetric: '14.80 ± 0.14 ms',
            worstSlice: '38.50 ms',
            overhead: '1.00x RAM / 42% CPU',
            nTest: '5,000 / 5,000',
            isWinner: false
          },
          {
            method: { zh: 'E1: Bourbon-KV (最强开源 SOTA · 等内存)', en: 'E1: Bourbon-KV (Open-SOTA, Equal RAM)' },
            primaryMetric: '11.20 ± 0.12 ms',
            worstSlice: '29.40 ms',
            overhead: '1.00x RAM / 45% CPU',
            nTest: '5,000 / 5,000',
            isWinner: false
          },
          {
            method: { zh: 'r01-b1: + 64KB 计数草图冷热双车道', en: 'r01-b1: + 64KB Sketch Hot/Cold Lanes' },
            primaryMetric: '9.60 ± 0.11 ms',
            worstSlice: '24.80 ms',
            overhead: '1.00x RAM / 40% CPU',
            nTest: '5,000 / 5,000',
            isWinner: false
          },
          {
            method: { zh: 'r02-b2: + 在线 MLP 热度预测器 [盲审淘汰]', en: 'r02-b2: + Online MLP Predictor [Pruned]' },
            primaryMetric: '8.85 ± 0.26 ms',
            worstSlice: '29.60 ms',
            overhead: '1.00x RAM / 67% CPU',
            nTest: '5,000 / 5,000',
            isWinner: false
          },
          {
            method: { zh: 'r03-crossover: 双车道 × 无锁组提交 WAL 杂交', en: 'r03-crossover: Dual-Lane × Group-Commit WAL' },
            primaryMetric: '6.55 ± 0.10 ms',
            worstSlice: '15.20 ms',
            overhead: '1.00x RAM / 39% CPU',
            nTest: '5,000 / 5,000',
            isWinner: false
          },
          {
            method: { zh: 'r04-slim: Eureka 极简核心 (砍掉动态调参器) ★', en: 'r04-slim: Eureka Minimal Core (Occam Slimmed) ★' },
            primaryMetric: '6.40 ± 0.09 ms (-42.9%)',
            worstSlice: '14.90 ms (-49.3%)',
            overhead: '0.98x RAM / 36% CPU',
            nTest: '5,000 / 5,000',
            isWinner: true
          }
        ],

        latex: [
          '\\begin{tabular}{lcccc}',
          '\\toprule',
          'Method / Evolution Lineage & Steady P99 (ms) $\\downarrow$ & Burst P99.9 (ms) $\\downarrow$ & Resource Overhead & Verified $n_{\\text{test}}$ \\\\',
          '\\midrule',
          'R0: Tuned LSM-KV (Baseline) & $14.80 \\pm 0.14$ & $38.50$ & $1.00\\times$ RAM / 42\\% CPU & $5{,}000 / 5{,}000$ \\\\',
          'E1: Bourbon-KV (Open-SOTA, Equal RAM) & $11.20 \\pm 0.12$ & $29.40$ & $1.00\\times$ RAM / 45\\% CPU & $5{,}000 / 5{,}000$ \\\\',
          '\\midrule',
          'r01-b1: + 64\\,KB Sketch Hot/Cold Lanes & $9.60 \\pm 0.11$ & $24.80$ & $1.00\\times$ RAM / 40\\% CPU & $5{,}000 / 5{,}000$ \\\\',
          'r02-b2: + Online MLP Predictor (Pruned) & $8.85 \\pm 0.26$ & $29.60$ & $1.00\\times$ RAM / 67\\% CPU & $5{,}000 / 5{,}000$ \\\\',
          'r03-crossover: + Lock-Free Group-Commit WAL & $6.55 \\pm 0.10$ & $15.20$ & $1.00\\times$ RAM / 39\\% CPU & $5{,}000 / 5{,}000$ \\\\',
          '\\textbf{r04-slim: Eureka Minimal Core (Ours)} & \\textbf{6.40 $\\pm$ 0.09} & \\textbf{14.90} & \\textbf{0.98$\\times$ RAM / 36\\% CPU} & \\textbf{5,000 / 5,000} \\\\',
          '\\bottomrule',
          '\\end{tabular}'
        ].join('\n'),

        markdown: [
          '| Method / Evolution Lineage | Steady P99 (ms) ↓ | Burst P99.9 (ms) ↓ | Resource Overhead | Verified n_test |',
          '| :--- | :---: | :---: | :---: | :---: |',
          '| R0: Tuned LSM-KV (Baseline) | 14.80 ± 0.14 | 38.50 | 1.00x RAM / 42% CPU | 5,000 / 5,000 |',
          '| E1: Bourbon-KV (Open-SOTA, Equal RAM) | 11.20 ± 0.12 | 29.40 | 1.00x RAM / 45% CPU | 5,000 / 5,000 |',
          '| r01-b1: + 64KB Sketch Hot/Cold Lanes | 9.60 ± 0.11 | 24.80 | 1.00x RAM / 40% CPU | 5,000 / 5,000 |',
          '| r02-b2: + Online MLP Predictor [Pruned] | 8.85 ± 0.26 | 29.60 | 1.00x RAM / 67% CPU | 5,000 / 5,000 |',
          '| r03-crossover: + Lock-Free Group-Commit WAL | 6.55 ± 0.10 | 15.20 | 1.00x RAM / 39% CPU | 5,000 / 5,000 |',
          '| **r04-slim: Eureka Minimal Core (Ours)** | **6.40 ± 0.09 (-42.9%)** | **14.90 (-49.3%)** | **0.98x RAM / 36% CPU** | **5,000 / 5,000** |'
        ].join('\n')
      }
    },

    agentGroups: [
      { id: 'all', zh: '全部角色 (16)', en: 'All Roles (16)' },
      { id: 'control', zh: '指挥与资源 (3)', en: 'Control & Compute (3)' },
      { id: 'strategy', zh: '规划与查重 (3)', en: 'Strategy & Lit (3)' },
      { id: 'execution', zh: '框架与实验 (4)', en: 'Framework & Runs (4)' },
      { id: 'audit', zh: '盲审与复现 (2)', en: 'Blind Audit & Repro (2)' },
      { id: 'evolution', zh: '演化与蒸馏 (4)', en: 'Evolution & Wisdom (4)' }
    ],

    agents: [
      {
        id: 'user-liaison',
        handle: '@user-liaison',
        group: 'control',
        skillDir: 'plugin/skills/eureka-research-swarm',
        title: { zh: '前台科研参谋', en: 'Foreground Research Liaison' },
        summary: {
          zh: '你的专属对话窗口代表：小事秒办，大事整理成清爽简报与 A/B/C 选项请你拍板。',
          en: 'Your clean chat counterpart: answers quick questions directly and distills Swarm milestones into concise A/B/C choices.'
        },
        duty: {
          zh: '执行 Step 0 智能需求分流（直接解答 / 澄清需求 / 委派集群）；在派单后启动动态防抢活租约，静默守候关键里程碑唤醒，帮你在呈交前先打回后台漏算约束的半成品。',
          en: 'Runs Step 0 Smart Intent Triage, activates cluster lease guards after dispatch, silently waits on milestones without spamming chat logs, and challenges incomplete backend drafts on your behalf.'
        },
        allow: 'plan.json · .eureka-research-swarm/** (Outer-Loop dispatch / talk / handover)',
        deny: 'work/{framework,experiments,baselines,deliverables,reviews,repro-reports}/**（派单租约期硬禁亲手改实验或跑脚本）',
        stopCode: 'Native [done] / Milestone Yield'
      },
      {
        id: 'res-controller',
        handle: '@res-controller',
        group: 'control',
        skillDir: 'plugin/skills/eureka-research-swarm-controller',
        title: { zh: '后台持久集群主控', en: 'Persistent Swarm Controller' },
        summary: {
          zh: '实验室大管家：常驻后台多轮调度 14 位专家互审，自己绝不亲手碰一行实验代码。',
          en: 'Persistent --resume backend orchestrator steering 14 specialists via multi-turn critique without writing code itself.'
        },
        duty: {
          zh: '维护跨阶段状态机与 0-Token 纵横探索天平，主持内环 [ask]/[discuss] 多轮质询（连续 5 轮空谈自动触发 10 分钟微实验收敛），默认在 MILESTONE_READY 干净停靠避免过度封装浪费。',
          en: 'Coordinates Phase 0–3 transitions and 2D exploration balance, drives inner-loop multi-turn critiques (enforcing 10m micro-probes after 5 talk-only turns), and docks cleanly at MILESTONE_READY.'
        },
        allow: 'work/PORTFOLIO.md · work/plan/** · work/topics/*/TOPIC.md · .eureka-research-swarm/**',
        deny: 'work/{framework,experiments,baselines,data,deliverables,reviews,repro-reports}/**（严禁既当指挥又下场改数据代码）',
        stopCode: 'CONTROLLER_STATUS: <KICKOFF_READY|MILESTONE_READY|COMPLETED>'
      },
      {
        id: 'res-scheduler',
        handle: '@res-scheduler',
        group: 'control',
        skillDir: 'plugin/skills/eureka-research-swarm-scheduler',
        title: { zh: '物理算力与净室管家', en: 'Compute & Cleanroom Steward' },
        summary: {
          zh: '显卡与磁盘精算师：按硬件余量自动定并行分支数 k=1..3，轮末清扫淘汰权重垃圾。',
          en: 'Hardware & disk steward: computes adaptive branch fan-out k=auto(1..3), schedules GPUs, and prunes dead artifacts.'
        },
        duty: {
          zh: '探测 CPU/GPU/显存与负载噪声，为延迟敏感型实验开启低噪独占调度；管理多分支排队唤醒，在每轮定稿后自动清理被淘汰分支的巨型中间缓存，防止撑爆硬盘。',
          en: 'Probes GPU/VRAM capacity and system noise, schedules latency-sensitive runs in low-noise slots, wakes queued branches, and sweeps pruned checkpoint bloat.'
        },
        allow: 'work/plan/schedule/** · .eureka-research-swarm/{budget,cache-index,resource-state}.json',
        deny: 'work/{experiments,framework,reviews,repro-reports,deliverables}/** · 封存的 raw/** 原始证据',
        stopCode: 'SCHEDULE_STATUS: <ALLOCATED|SWEEP_CLEAN>'
      },
      {
        id: 'res-lead',
        handle: '@res-lead',
        group: 'strategy',
        skillDir: 'plugin/skills/eureka-research-swarm-lead',
        title: { zh: '首席科研规划师', en: 'Principal Research Lead' },
        summary: {
          zh: '把模糊想法凝练成 <=80 行正交科学假说，并在碰壁吹哨时主持独立四问会诊。',
          en: 'Shapes raw ideas into <=80-line orthogonal hypotheses and co-chairs 4-question scientific pivot audits.'
        },
        duty: {
          zh: '严格区分横轴正交课题（T1..Tk）与纵轴同题改进，撰写开题 PORTFOLIO.md 与计划外偏离时的 <=35 行大白话 DECISION_BRIEF.md，杜绝把粗糙实现失误甩锅成“课题不行”。',
          en: 'Enforces orthogonal topic boundaries in PORTFOLIO.md, drafts <=35-line plain-language DECISION_BRIEF.md cards on unplanned pivots, and blocks sloppy tries from masquerading as ceiling locks.'
        },
        allow: 'work/PORTFOLIO.md · work/topics/*/TOPIC.md · work/plan/** (DECISION_BRIEF.md)',
        deny: 'work/{experiments,baselines,reviews,repro-reports,deliverables}/** · 自批未交还用户的决策门',
        stopCode: 'LEAD_STATUS: <KICKOFF_READY|BRIEF_READY>'
      },
      {
        id: 'res-librarian',
        handle: '@res-librarian',
        group: 'strategy',
        skillDir: 'plugin/skills/eureka-research-swarm-librarian',
        title: { zh: '文献与五通道查重馆员', en: 'Literature & Novelty Librarian' },
        summary: {
          zh: '专扒近两年顶会评测行规、最强可复跑开源 SOTA，以及戳穿“老常识换新名字”的伪创新。',
          en: 'Extracts venue evaluation norms, screens runnable open-source SOTAs, and runs 5-channel novelty collision checks.'
        },
        duty: {
          zh: '解剖 1+2+1 代表性论文与源码实现，建立可实测的开源基线目录与真实核验 refs.bib（零捏造幽灵引用）；仅在开题或提出全新核心机制时执行五通道查重，小幅微调 0-Token 复用。',
          en: 'Audits 1+2+1 reference codebases, curates runnable open-SOTA catalogs and verified refs.bib (zero hallucinated citations), and triggers 5-channel novelty checks only on genuinely new mechanisms.'
        },
        allow: 'work/literature/** (eval-conventions.md, open-sota-catalog.md, novelty-<T>.md, refs.bib)',
        deny: 'work/{framework,experiments,reviews,deliverables}/** · 严禁写入未经核验的虚构 BibTeX 条目',
        stopCode: 'LIT_STATUS: <VERIFIED|COLLISION_DETECTED>'
      },
      {
        id: 'res-methodologist',
        handle: '@res-methodologist',
        group: 'strategy',
        skillDir: 'plugin/skills/eureka-research-swarm-methodologist',
        title: { zh: '认识论实验协议师', en: 'Epistemological Methodologist' },
        summary: {
          zh: '设计同台打擂的公平基线（E1）、消融对照与正交分支矩阵，堵死混淆变量。',
          en: 'Designs E1 fair baselines, confounding controls, and orthogonal L1–L4 branch matrices before runs freeze.'
        },
        duty: {
          zh: '确保每个新点子都有等算力/等内存的“平庸解释对手”同场较量，把新增数据清洗或训练配方先赋给开源基线（E1），并在开跑前冻结 rXX-matrix.json 严禁事后改口。',
          en: 'Pairs every hypothesis with an equal-budget E1 enhanced baseline and mundane alternative control, freezing rXX-matrix.json with predictedMetrics=null prior to execution.'
        },
        allow: 'work/plan/** (method-protocol.md, evolution/rXX-matrix.json)',
        deny: 'work/{experiments,reviews,repro-reports,deliverables}/** · 已冻结轮次的实验矩阵',
        stopCode: 'METHOD_STATUS: <MATRIX_FROZEN|PROTOCOL_READY>'
      },
      {
        id: 'fw-architect',
        handle: '@fw-architect',
        group: 'execution',
        skillDir: 'plugin/skills/eureka-research-swarm-arch',
        title: { zh: '实验评测框架架构师', en: 'Evaluation Framework Architect' },
        summary: {
          zh: '把顶会评测规矩与防作弊探针翻译成所有实验分支必须遵守的统一代码接口。',
          en: 'Translates venue metrics, E3 worst-slice cuts, and Q2 anti-shortcut probes into locked evaluation interfaces.'
        },
        duty: {
          zh: '定义统一的数据切分加载契约、主指标与最弱长尾切片（E3）计算口径，把裁判逻辑与参赛算法物理隔离，让后续所有分支在同一把尺子下竞争。',
          en: 'Defines deterministic data-split contracts, primary metrics, and E3 worst-slice evaluators—physically separating referee scoring code from candidate method modules.'
        },
        allow: 'work/plan/framework/** · work/framework/interfaces/**',
        deny: 'work/{experiments,reviews,repro-reports,deliverables}/** · 修改已封存的 splits/test',
        stopCode: 'ARCH_STATUS: <CONTRACTS_READY>'
      },
      {
        id: 'fw-developer',
        handle: '@fw-developer',
        group: 'execution',
        skillDir: 'plugin/skills/eureka-research-swarm-dev',
        title: { zh: '防泄漏底座开发工程师', en: 'Leak-Canary Framework Developer' },
        summary: {
          zh: '编写带单测的数据加载器、10ms 防偷窥金丝雀与确定性评测器。',
          en: 'Implements unit-tested loaders, 10ms test-leakage canaries, and deterministic evaluators.'
        },
        duty: {
          zh: '实现高可复现的评测底座与 Q2 去关键输入/防表面捷径诊断探针，确保任何试图在训练或预处理阶段触碰测试集标签的操作在 10 毫秒内当场报警熔断。',
          en: 'Builds deterministic data loaders, evaluators, and Q2 shortcut/leakage diagnostic probes that trip within 10ms if any preprocessing or model step touches held-out test targets.'
        },
        allow: 'work/framework/{loader,evaluator,diagnostics,modules}/**',
        deny: 'work/{reviews,repro-reports,deliverables}/** · 封存后的裁判评分脚本（lock-baselines 后只读）',
        stopCode: 'DEV_STATUS: <UNIT_TESTS_PASSED>'
      },
      {
        id: 'fw-integrator',
        handle: '@fw-integrator',
        group: 'execution',
        skillDir: 'plugin/skills/eureka-research-swarm-integrator',
        title: { zh: '脏数据体检与开源基线集成师', en: 'R0 Data & Open-SOTA Integrator' },
        summary: {
          zh: '给原始数据做全身排雷体检，并亲手跑通最强开源 SOTA 的 15 分钟实测冒烟。',
          en: 'Profiles dirty raw datasets in R0 and verifies 15-minute live smoke runs of open-source SOTA baselines.'
        },
        duty: {
          zh: '产出 <=80 行 DATA_PROFILE.md 排查近重复、时间戳穿越与空值污染；拉取并锁定开源 SOTA 上游版本（UPSTREAM_LOCK.json），跑出真实 R0 基线分数以供封存。',
          en: 'Produces <=80-line DATA_PROFILE.md auditing near-duplicates and temporal leaks, pins upstream SOTA commits in UPSTREAM_LOCK.json, and executes live R0 baseline benchmarks.'
        },
        allow: 'work/framework/** · work/baselines/** · work/data/**',
        deny: 'work/{reviews,repro-reports,deliverables}/** · lock-baselines 之后的封存基线与只读挂载源数据',
        stopCode: 'INTEGRATION_STATUS: <R0_READY|BASELINE_VERIFIED>'
      },
      {
        id: 'res-specialist',
        handle: '@res-specialist (-1..k)',
        group: 'execution',
        skillDir: 'plugin/skills/eureka-research-swarm-specialist',
        title: { zh: '多分支并行实验专家', en: 'Parallel Branch Specialist' },
        summary: {
          zh: '在各自独立的工作树副本里真刀真枪改算法跑实测，发现假说硬伤带证据吹哨。',
          en: 'Executes isolated b1..bk branch implementations and managed empirical runs, whistleblowing bottlenecks with raw proof.'
        },
        duty: {
          zh: '在 share 隔离工作树内完成分支代码实现、冒烟门禁与完整实测落盘（raw/b*/metrics.json）；受实证执行门禁硬约束，绝不允许只写脚本或塞 STARTED 占位符就退场。',
          en: 'Implements candidate branches in isolated share worktrees and runs managed benchmarks into raw/b*/metrics.json—strictly bound by Execute-Before-Yield empirical verification.'
        },
        allow: 'work/topics/*/{methods,rounds}/** · work/{experiments,data,framework,baselines}/**',
        deny: 'work/{reviews,repro-reports,deliverables}/** · 向 raw/** 写脚本或占位符 · 篡改已锁裁判或 n_test',
        stopCode: 'EXPERIMENT_STATUS: <COMPLETED|CHALLENGE_RAISED>'
      },
      {
        id: 'res-reviewer',
        handle: '@res-reviewer',
        group: 'audit',
        skillDir: 'plugin/skills/eureka-research-swarm-reviewer',
        title: { zh: '零信任独立盲审裁判', en: 'Zero-Trust Blind Reviewer' },
        summary: {
          zh: '铁面审稿人：三环物理锁死只能写评审意见，专门抓不公平对比、掉弱切片与伪涨分。',
          en: '3-Ring locked strictly to work/reviews/**: audits fairness, worst-slice regressions, and statistical validity.'
        },
        duty: {
          zh: '每轮出具 <=20 行精炼核验清单（终审 <=30 行签字单），逐条核对考卷样本数守恒、E1 增强基线预算对齐、最弱切片旁损与禁止跨分支取最高分拼盘，连续 3 次打回自动升级告警。',
          en: 'Writes <=20-line per-round audit strips (<=30L final sign-off) checking n_test conservation, E1 budget parity, E3 worst-slice regressions, and anti-cherry-picking rules.'
        },
        allow: 'ONLY work/reviews/**（三环双向硬锁唯一可写区）',
        deny: '除 work/reviews/** 外的整个仓库与全部实验/代码/账本目录（100% 物理只读）',
        stopCode: 'VERDICT: <PASS|REJECT|ESCALATE>'
      },
      {
        id: 'fw-reproducer',
        handle: '@fw-reproducer',
        group: 'audit',
        skillDir: 'plugin/skills/eureka-research-swarm-reproducer',
        title: { zh: '洁净室从零复现审计官', en: 'Clean-Room Reproducibility Auditor' },
        summary: {
          zh: '只在正式结题出场 1 次：不带任何缓存权重，从零重跑唯一赢家代码看数字真不真。',
          en: 'Runs 1x at explicit finalization: re-executes the sole winning branch from scratch without cached weights.'
        },
        duty: {
          zh: '三环物理锁死仅可写 work/repro-reports/**；在隔离洁净环境内完全抛弃历史中间缓存与检查点，仅凭胜出源码与一键复跑脚本独立验证指标偏差是否在容差内。',
          en: '3-Ring locked strictly to work/repro-reports/**; strips all cached checkpoints and intermediate state to verify that the flattened winning code reproduces claimed metrics from scratch.'
        },
        allow: 'ONLY work/repro-reports/**（三环双向硬锁唯一可写区）',
        deny: '除 work/repro-reports/** 外的全部源码、实验数据与交付包（严禁帮参赛代码偷偷修 Bug）',
        stopCode: 'REPRO_VERDICT: <REPRODUCED|DIVERGED>'
      },
      {
        id: 'res-evolver',
        handle: '@res-evolver',
        group: 'evolution',
        skillDir: 'plugin/skills/eureka-research-swarm-evolver',
        title: { zh: '双池演化与纵横天平复盘师', en: 'Dual-Pool Evolver & Balance Hub' },
        summary: {
          zh: '维护总分冠军池与局部特长供体池，驱动强弱互补杂交、跑赢后瘦身与极简进展卡。',
          en: 'Maintains leader & specialist donor pools, scheduling crossover, post-win Occam slimming, and <=50L TOPIC.md cards.'
        },
        duty: {
          zh: '结合 0-Token explorationAdvisor 纵横态势天平规划下一轮算子（变异 / 强弱供体杂交 / 奥卡姆瘦身 / R04+ 历史记忆回放），记录 <=40 行单轮三要点卡与 <=50 行双维无偏 TOPIC.md。',
          en: 'Combines 0-Token explorationAdvisor signals with R04+ memory replay to schedule mutations, compatible donor crossovers, and Occam slimming while updating <=50L TOPIC.md.'
        },
        allow: 'work/PORTFOLIO.md · work/topics/*/{TOPIC.md,rounds/**} · work/plan/evolution/** · .eureka-research-swarm/**',
        deny: 'work/{framework,experiments,reviews,repro-reports,deliverables}/** · 探索期严禁提前调 conclude-topic 封死活跃课题',
        stopCode: 'EVOLVE_DECISION: <ITERATE_VERTICAL|DUAL_TRACK|PIVOT_TOPIC|READY_TO_FINALIZE>'
      },
      {
        id: 'res-synthesizer',
        handle: '@res-synthesizer',
        group: 'evolution',
        skillDir: 'plugin/skills/eureka-research-swarm-synthesizer',
        title: { zh: '精简论文弹药包合成师', en: 'Lean Paper-Kit Synthesizer' },
        summary: {
          zh: '仅在正式结题时为唯一赢家打包纯净代码、演化图、0-Token 离线面板与可选核心两章草稿。',
          en: 'Assembles the sole winner’s clean paper-kit/, evolution plots, offline explore.html, and optional 2-part draft at COMPLETED.'
        },
        duty: {
          zh: '完美兼容全部 8 类科研交付形态；导出零悬空引用的展平源码、一键复跑脚本、离线 explore.html（内置一键复制 LaTeX 表格，零手抄重复 .md 表）与结论三要素清单。',
          en: 'Supports all 8 scholarly deliverable forms; packages flattened self-contained code, CSV/JSON lineage tables, 0-Token explore.html with 1-click LaTeX export, and verified refs.bib.'
        },
        allow: 'work/deliverables/** (paper-kit/) · work/drafts/**',
        deny: 'work/{experiments,reviews,repro-reports}/** · 硬禁自动打 .zip 压缩包或写 HANDOFF-*.md 冗余文档',
        stopCode: 'SYNTHESIS_STATUS: <PAPER_KIT_READY>'
      },
      {
        id: 'res-curator',
        handle: '@res-curator',
        group: 'evolution',
        skillDir: 'plugin/skills/eureka-research-swarm-curator',
        title: { zh: '跨项目经验蒸馏馆长', en: 'Scientist Wisdom Curator' },
        summary: {
          zh: '收官时对比你的拍板偏好与成败轮次，把真知灼见与踩坑墓碑提炼进跨项目双层认知库。',
          en: 'Distills contrastive win/loss trajectories and user taste into ~/.eureka-research-swarm/wisdom/ at project wrap-up.'
        },
        duty: {
          zh: '在默认高交互档产出 <=55 行纯大白话 RETRO_REPORT.md 交你审核入库（自动拦截把具体数据集细节塞进第一层的越界行为）；在挂机档先拍下 gen-XXX 原子快照再静默入库。',
          en: 'Drafts <=55-line plain-language RETRO_REPORT.md proposals in interactive mode (enforcing Layer-1 task-specific demotion) or commits atomic gen-XXX snapshots in autonomous mode.'
        },
        allow: 'work/plan/** (RETRO_REPORT.md) · .eureka-research-swarm/memory/retro-*.json -> ~/.eureka-research-swarm/wisdom/',
        deny: 'work/{experiments,reviews,deliverables}/** · 严禁同回合未交还用户便自我批准入库 (SELF_APPROVAL_SAME_TURN_BLOCKED)',
        stopCode: 'CURATOR_STATUS: <PROPOSED|APPLIED>'
      },
      {
        id: 'role-foundry',
        handle: '@role-foundry -> ext-*',
        group: 'evolution',
        skillDir: 'plugin/skills/eureka-research-swarm-foundry',
        title: { zh: '动态长尾专职角色铸造厂', en: 'Dynamic Sandboxed Role Foundry' },
        summary: {
          zh: '遇到罕见交叉学科需求时，先查能否复用现有角色，确需新增才铸造带专属沙箱的 ext-<slug>。',
          en: 'Runs reuse-before-forge checks for niche tooling (e.g., Lean 4 prover, RTL simulator) and mints sandboxed ext-<slug> workers.'
        },
        duty: {
          zh: '通过 forge-agent-cli 执行词法复用检查、技能模板生成与 ownership.json 原子登记，把新铸造的 ext-<slug> 严格锁死在 work/extensions/ext-<slug>/** 专属沙箱内。',
          en: 'Executes lexical reuse checks via forge-agent-cli and registers atomic ownership rules locking any newly minted ext-<slug> specialist strictly inside work/extensions/ext-<slug>/**.'
        },
        allow: 'work/plan/foundry/** · .eureka-research-swarm/{custom-skills/**,ownership.json} (-> work/extensions/ext-<slug>/**)',
        deny: '铸造无写边界的越权角色 · 绕过 @res-reviewer 审查直接将扩展产物塞进结题包',
        stopCode: 'FOUNDRY_STATUS: <REUSED_EXISTING|FORGED>'
      }
    ],

    domains: [
      {
        id: 'ai-ml',
        shortLabel: { zh: 'AI 与机器学习', en: 'AI & ML' },
        title: {
          zh: '人工智能与机器学习 (ai-ml)',
          en: 'Artificial Intelligence & Machine Learning (ai-ml)'
        },
        tagline: {
          zh: '从大模型推理对齐、数据清洗管线到分布偏移鲁棒学习——严防测试集偷窥与刷分拼盘。',
          en: 'LLM reasoning, data curation pipelines, and OOD robustness—with zero tolerance for test leakage or post-hoc ensembling.'
        },
        typicalTasks: {
          zh: [
            '长尾分布与多中心分布偏移（OOD）鲁棒表征与校准',
            '大模型推理加速、KV-Cache 压缩与训练数据去重配比管线（data-pipeline）',
            '多模态对齐、强化学习奖励塑形与高区分度新评测基准构建'
          ],
          en: [
            'Long-tail and multi-center out-of-distribution (OOD) robust learning & calibration',
            'LLM inference acceleration, KV-cache compression, and data-curation pipelines',
            'Multimodal alignment, RL reward shaping, and shortcut-free benchmark construction'
          ]
        },
        deliverables: {
          zh: ['⑥ 可复跑实验包 (paper-kit/)', '⑤ 防污染数据集与基准 (dataset-kit/)', '⑦ 顶会论文独立复核报告', '⑧ 方法与实验核心两章初稿'],
          en: ['⑥ Reproducible Experiment Kit (paper-kit/)', '⑤ Decontaminated Dataset & Benchmark', '⑦ Independent Paper Replication Audit', '⑧ 2-Part Method & Experiments Draft']
        },
        redLines: {
          zh: [
            '10ms 防偷窥金丝雀 + Q2 去关键输入探针：零容忍任何训练、特征选择或超参调优触碰 splits/test',
            'E1 公平增强铁律：新增的数据清洗或训练配方必须先赋给最强开源基线同场对比，严禁拿精调新法欺负裸基线',
            '严禁逐测试样本取多分支最高分事后拼盘（POST_HOC_ENVELOPE_FORBIDDEN），结题必报 >=3 随机种子均值±标准差'
          ],
          en: [
            '10ms leak canary + Q2 input-removal probe: zero tolerance for touching splits/test during preprocessing or tuning',
            'E1 Fair Baseline Rule: new data recipes or augmentations must be granted to the strongest open-SOTA baseline first',
            'POST_HOC_ENVELOPE_FORBIDDEN: never cherry-pick per-sample best predictions across branches; report >=3-seed mean ± std'
          ]
        },
        starterPrompt: {
          zh: '/swarm 启动 eureka-research-swarm（domain: ai-ml，默认高交互共创档）：围绕「长尾分布偏移下的轻量特征校准（预算单卡 24GB 显存）」先查本机历史经验库与近两年 ICML/NeurIPS/ICLR 开源 SOTA，产出 <=80 行 PORTFOLIO.md 供我确认开题。',
          en: '/swarm Start eureka-research-swarm (domain: ai-ml, interactive mode): Investigate lightweight feature calibration under long-tail distribution shift on a single 24GB GPU. Query Wisdom Hub and recent ICML/NeurIPS/ICLR open-source SOTAs first, then present <=80-line PORTFOLIO.md for kickoff approval.'
        }
      },
      {
        id: 'systems-net',
        shortLabel: { zh: '系统与网络', en: 'Systems & Net' },
        title: {
          zh: '计算机系统、存储与网络 (systems-net)',
          en: 'Computer Systems, Storage & Networking (systems-net)'
        },
        tagline: {
          zh: '锁死缓存/活跃集缩尺比例与预热稳态隔离，专治尾延迟毛刺、并发锁争用与调度抖动。',
          en: 'Preserves cache-to-working-set scaling and warmup isolation to conquer P99 tail latency, lock contention, and scheduling jitter.'
        },
        typicalTasks: {
          zh: [
            '存储引擎与数据库在高偏斜负载下的吞吐—P99 尾延迟拐点优化',
            'GPU 推理服务动态批处理调度、RDMA/拥塞控制与无锁并发数据结构',
            'Serverless 冷启动消减、编译运行时内存池与系统关键路径拆解'
          ],
          en: [
            'Storage engine and database throughput-vs-P99 tail-latency optimization under skewed traces',
            'LLM serving dynamic batch schedulers, congestion control, and lock-free concurrent structures',
            'Serverless cold-start mitigation, runtime memory allocators, and critical-path profiling'
          ]
        },
        deliverables: {
          zh: ['③ 自包含系统原型源码 (含 clean.patch)', '⑥ 稳态吞吐/尾延迟复跑包', '⑦ 系统主张边界复核报告', '⑧ 核心架构与实验两章初稿'],
          en: ['③ Self-Contained System Prototype (with clean.patch)', '⑥ Steady-State Throughput/P99 Repro Kit', '⑦ System Claim Boundary Audit', '⑧ Architecture & Evaluation Draft']
        },
        redLines: {
          zh: [
            'R0 必须锁死缓存与活跃数据集比例（如 1:10 缩尺），严禁把全量数据塞进内存掩盖真实 I/O 瓶颈',
            '物理分离预热（Warmup）与稳态测量区间，调低噪独占槽位测延迟，并诚实标出不同扫描比下的负载反转线',
            '一票否决：严禁用 Debug 编译或 -O3/-O0 不对称对比；严禁单机 localhost 不加 tc/netem 冒充广域网；严禁偷关 fsync/WAL'
          ],
          en: [
            'Lock cache-to-working-set ratio (e.g., 1:10 scaling) in R0 so small benchmarks never hide real I/O bottlenecks in RAM',
            'Physically separate warmup from steady-state measurement windows and map workload reversal boundaries across scan ratios',
            'Hard veto: asymmetric compiler flags (-O3 vs Debug), raw localhost without tc/netem masquerading as WAN, or silently disabling fsync/WAL'
          ]
        },
        starterPrompt: {
          zh: '/swarm 启动 eureka-research-swarm（domain: systems-net）：针对高偏斜 Zipf 0.99 读写混合负载下的嵌入式键值存储 P99 尾延迟毛刺，严守 1:10 内存缩尺与 fdatasync 开启，先摸底最强开源基线并提交 <=80 行开题简报。',
          en: '/swarm Start eureka-research-swarm (domain: systems-net): Optimize embedded KV-store P99 tail latency under Zipf-0.99 skewed mixed workloads with strict 1:10 RAM scaling and fdatasync enabled. Audit runnable open-SOTAs and deliver <=80-line PORTFOLIO.md.'
        }
      },
      {
        id: 'se-pl',
        shortLabel: { zh: '软件工程与 PL', en: 'SE & PL' },
        title: {
          zh: '软件工程与程序语言 (se-pl)',
          en: 'Software Engineering & Programming Languages (se-pl)'
        },
        tagline: {
          zh: '时间戳防穿越锁 + SMT/差分语义等价双层核验，彻底杜绝“删断言过单测”的假补丁。',
          en: 'Pre-fix commit timestamp locks + Alive2 SMT / differential equivalence checks that eliminate test-overfitted plausible patches.'
        },
        typicalTasks: {
          zh: [
            '自动程序修复（APR）、静态缺陷检测与编译器优化 Pass 等价性验证',
            '代码生成/重构智能体评测基准去污染与模糊测试（Fuzzing）覆盖率引导',
            '类型推导、内存安全所有权迁移与大规模仓库演化实证挖掘'
          ],
          en: [
            'Automated Program Repair (APR), static bug detection, and compiler optimization pass verification',
            'Decontaminated code-generation benchmarks and directed greybox fuzzing',
            'Type inference, ownership migration, and large-scale repository evolution analysis'
          ]
        },
        deliverables: {
          zh: ['③ 编译器/分析器工具原型', '⑤ 防时间穿越基准集 (dataset-kit/)', '② 语义等价性证明或最小反例', '⑥ 可复跑实验包'],
          en: ['③ Analyzer / Compiler Pass Prototype', '⑤ Time-Locked Benchmark Suite (dataset-kit/)', '② Semantic Equivalence Proof / Minimal Counterexample', '⑥ Reproducible Evaluation Kit']
        },
        redLines: {
          zh: [
            'R0 强制 Exact + MinHash 去近重复与缺陷修复前 Commit 时间戳硬锁，严防未来修复代码跨时空泄漏',
            '强制「原测试套件通过 + Alive2 SMT 形式化等价 / 独立留出差分测试」双层核验，揪出提前返回或吞异常的假补丁',
            '一票否决：严禁删改测试断言、吞掉异常退出码或针对测试输入硬编码 if-else 特判分支'
          ],
          en: [
            'Enforce Exact + MinHash near-dedup and pre-fix commit timestamp locks in R0 to prevent temporal fix leakage',
            'Require dual verification: original test suite PASS + Alive2 SMT equivalence or held-out differential fuzzing',
            'Hard veto: deleting assertions, swallowing exceptions, or hardcoding input-specific branches to game test suites'
          ]
        },
        starterPrompt: {
          zh: '/swarm 启动 eureka-research-swarm（domain: se-pl）：研究静态分析引导的自动缺陷修复候选补丁语义过滤，要求严格锁定修复前 Commit 时间戳并加差分测试防假阳性补丁，先交 <=80 行开题简报。',
          en: '/swarm Start eureka-research-swarm (domain: se-pl): Research static-analysis-guided semantic filtering for automated program repair with strict pre-fix commit timestamp locks and held-out differential tests. Present <=80-line PORTFOLIO.md first.'
        }
      },
      {
        id: 'sec-privacy',
        shortLabel: { zh: '安全与隐私', en: 'Security & Privacy' },
        title: {
          zh: '网络安全与隐私保护 (sec-privacy)',
          en: 'Cybersecurity & Privacy (sec-privacy)'
        },
        tagline: {
          zh: '先立威胁模型，再用完全知晓防御细节的白盒自适应攻击戳穿“虚假安全感”，全程断网沙箱运行。',
          en: 'Formalizes Threat Models & TCB first, stress-tests defenses against white-box adaptive attacks inside offline sandboxes.'
        },
        typicalTasks: {
          zh: [
            '对抗鲁棒防御、后门检测与大模型越狱/提示注入系统性防护',
            '差分隐私（ε, δ）预算紧致核算、联邦学习防梯度反演与密态计算优化',
            '二进制漏洞沙箱挖掘、供应链恶意包极低误报率（TPR@FPR=0.1%）检测'
          ],
          en: [
            'Adversarial defenses, backdoor detection, and systemic prompt-injection isolation',
            'Tight differential privacy (ε, δ) accounting and privacy-preserving federated learning',
            'Sandboxed vulnerability discovery and ultra-low-FPR (TPR@FPR=0.1%) malware/anomaly detection'
          ]
        },
        deliverables: {
          zh: ['③ 安全防御/检测原型', '② 形式化安全归约或最小绕过反例', '⑥ 离线容器可复跑评测包', '⑦ 防御有效性独立复核报告'],
          en: ['③ Defense / Detector Prototype', '② Security Reduction Proof or Minimal Bypass Counterexample', '⑥ Offline-Container Repro Kit', '⑦ Adaptive-Attack Replication Audit']
        },
        redLines: {
          zh: [
            '开篇必先形式化界定威胁模型（Threat Model）、攻击者能力边界与可信计算基（TCB）',
            '一切防御方案必须经受完全知晓防御与清洗逻辑的白盒自适应攻击（如 BPDA+EOT）检验，戳穿梯度掩码假象，并汇报极低误报工作点（如 TPR@FPR=0.1%）',
            '安全伦理铁律：一切漏洞验证与攻击 PoC 100% 锁死在本地断网容器或显式授权靶场内运行，严禁触碰任何公网或未授权主机'
          ],
          en: [
            'Must formalize the exact Threat Model, adversary capabilities, and Trusted Computing Base (TCB) before benchmarking',
            'Every defense must survive white-box adaptive attacks aware of the defense mechanism (exposing gradient obfuscation) and report low-FPR operating points (TPR@FPR=0.1%)',
            'Ethics & safety red line: all exploit PoCs and adversarial probes run strictly inside offline local sandboxes—never against public or unauthorized hosts'
          ]
        },
        starterPrompt: {
          zh: '/swarm 启动 eureka-research-swarm（domain: sec-privacy）：研究极低误报率（TPR@FPR=0.1%）下的结构化日志异常入侵检测，要求明确定义白盒自适应逃逸威胁模型并在本地离线环境验证，先交 <=80 行开题简报。',
          en: '/swarm Start eureka-research-swarm (domain: sec-privacy): Design an anomaly intrusion detector optimized for TPR@FPR=0.1% and evaluate it against white-box adaptive evasion under a formal Threat Model in an offline local sandbox. Present <=80-line PORTFOLIO.md.'
        }
      },
      {
        id: 'theory-algo',
        shortLabel: { zh: '理论与算法', en: 'Theory & Algo' },
        title: {
          zh: '理论计算机与算法设计 (theory-algo)',
          en: 'Theoretical Computer Science & Algorithms (theory-algo)'
        },
        tagline: {
          zh: 'Lean 4 / Coq 编译器零 sorry 机械化证明 + Z3/SAT 极值反例搜寻，免除生搬硬套的“删模块消融”。',
          en: 'Lean 4 / Coq mechanized proofs with zero sorry/admit + Z3/SAT extremal counterexample search—no forced neural-style ablations.'
        },
        typicalTasks: {
          zh: [
            '近似算法竞争比上界改进、在线调度下界构造与参数化复杂度分析',
            '图算法、流算法与随机数据结构在退化病态图（n=0,1、星形团）上的紧界推导',
            '分布式共识安全性/活性不变量的 Lean 4 / Coq / TLA+ 形式化机械验证'
          ],
          en: [
            'Approximation ratios, online algorithm competitive bounds, and parameterized complexity',
            'Graph, streaming, and randomized data structures stress-tested on degenerate extremal instances',
            'Mechanized safety/liveness proofs in Lean 4, Coq, or TLA+ with assumption tightness checks'
          ]
        },
        deliverables: {
          zh: ['② 零跳步形式化证明或一键可验最小反例', '① 理论脉络综述 (survey.md)', '⑥ 极值实例对拍实验包', '⑧ 定理推导与紧性分析草稿'],
          en: ['② Zero-Gap Mechanized Proof or Verifiable Minimal Counterexample', '① Scholarly Survey (survey.md)', '⑥ Extremal-Instance Benchmark Kit', '⑧ Proof & Tightness Analysis Draft']
        },
        redLines: {
          zh: [
            '机械化证明源码严禁残留任何未证占位符（零 sorry、零 admit、零未显式声明的自定义 axiom）',
            '必须逐一检验关键前提假设的紧性（去掉该假设即可给出 SAT/Z3 构造的最小反例），区分“证明工具松弛”与“信息论真下界”',
            '对拍实验严禁偷删退化边界或病态极值测试图实例（n_test === canonicalTestCount），且免除无意义的“删层消融”教条'
          ],
          en: [
            'Mechanized proof files must compile cleanly with ZERO sorry, admit, or undeclared custom axioms',
            'Must demonstrate assumption tightness via minimal counterexamples when an assumption is dropped, separating proof-technique slack from true information-theoretic lower bounds',
            'Never drop degenerate or pathological extremal instances (n=0,1, dense stars), while exempting pure theory topics from artificial neural-style ablation tables'
          ]
        },
        starterPrompt: {
          zh: '/swarm 启动 eureka-research-swarm（domain: theory-algo）：围绕带容量软约束的在线二分图匹配竞争比紧界与极值反例搜寻展开研究，要求结合 Z3 小规模极值探针验证假设紧性，先提交 <=80 行开题简报。',
          en: '/swarm Start eureka-research-swarm (domain: theory-algo): Investigate tight competitive-ratio bounds and Z3-assisted extremal counterexamples for capacitated online bipartite matching. Present <=80-line PORTFOLIO.md for kickoff review.'
        }
      },
      {
        id: 'hci-empirical',
        shortLabel: { zh: '人机交互与实证', en: 'HCI & Empirical' },
        title: {
          zh: '人机交互与实证计算 (hci-empirical)',
          en: 'Human-Computer Interaction & Empirical Computing (hci-empirical)'
        },
        tagline: {
          zh: '严禁拿大模型角色扮演冒充真人受试者！无伦理批件自动路由开源软件仓真实行为挖掘（MSR）。',
          en: 'Zero tolerance for passing off LLM personas as human subjects—automatically routes non-IRB studies to real MSR behavioral traces.'
        },
        typicalTasks: {
          zh: [
            '开发者工具可用性、AI 辅助编程心智负担与代码审查交互工作流实证分析',
            '大规模开源社区（GitHub/MSR）协作演化、缺陷引入因果链与统计效应量研究',
            '交互界面设计干预前后的完整任务完成率（含放弃样本分母）与多重假设校正评估'
          ],
          en: [
            'Developer tool usability, AI pair-programming cognitive load, and code-review workflow studies',
            'Large-scale Mining Software Repositories (MSR) longitudinal collaboration and defect-causality analysis',
            'End-to-end interaction funnel evaluation reporting effect sizes (Cohen’s d / Cliff’s δ) and multiple-testing corrections'
          ]
        },
        deliverables: {
          zh: ['④ 锁定时间戳的 MSR 实证分析 / 用户研究包', '① 系统性文献综述 (survey.md)', '⑤ PII 脱敏实证数据集 (dataset-kit/)', '⑥ 统计复现脚本包'],
          en: ['④ Timestamp-Locked MSR Empirical Study Kit', '① Systematic Literature Survey (survey.md)', '⑤ PII-Anonymized Empirical Dataset', '⑥ Statistical Reproduction Script Kit']
        },
        redLines: {
          zh: [
            '学术伦理铁律：绝对严禁将大模型角色扮演（LLM Persona）生成的问卷或对话伪装成真实人类受试者数据！（无真人受试审批时必须走真实开源仓挖掘 MSR 或显式标注合成启发式代理）',
            'R0 强制执行异常秒答过滤、确定性 PII 隐私哈希脱敏与纳入/排除漏斗透明披露，分子分母必须计入中途放弃样本',
            '严禁事后看数据编假设（HARKing）或刷显著性（p-hacking），必须同时汇报效应量（d / δ / η²）、置信区间与多重检验校正'
          ],
          en: [
            'Hard ethical red line: NEVER disguise LLM persona outputs as real human participant data! Without live IRB human data, route to timestamp-locked MSR traces or label explicitly as Synthetic Heuristic',
            'Enforce deterministic PII hashing, transparent inclusion/exclusion funnels, and full-funnel denominators that include abandoned trials',
            'Zero HARKing or p-hacking: freeze hypotheses pre-analysis and report effect sizes (d / δ / η²), confidence intervals, and Holm-Bonferroni / FDR corrections'
          ]
        },
        starterPrompt: {
          zh: '/swarm 启动 eureka-research-swarm（domain: hci-empirical）：基于真实开源仓库（MSR）锁定时间戳的 Pull Request 审查记录，实证分析自动化评审机器人在何种交互频率下会引发开发者警报疲劳，汇报效应量与多重校正，先交 <=80 行开题简报。',
          en: '/swarm Start eureka-research-swarm (domain: hci-empirical): Conduct a timestamp-locked Mining Software Repositories (MSR) empirical study on when automated PR review bots trigger developer alert fatigue, reporting effect sizes and multiple-testing corrections. Deliver <=80-line PORTFOLIO.md.'
        }
      }
    ],

    wisdomData: {
      axes: [
        {
          id: '01-see-big-from-small',
          num: '01',
          shortLabel: { zh: '01 以小见大', en: '01 Micro-to-Macro' },
          title: {
            zh: '以小见大：微测试抓真卡点与阶梯放大',
            en: 'See Big from Small: 10m Bottleneck Probes & Stepwise Scaling'
          },
          tactics: [
            {
              id: 'M-01',
              triggers: ['P0', 'P1'],
              title: {
                zh: '5~10 分钟微测试找占 70% 以上的真卡点',
                en: '5–10m Micro-Probe to Isolate the >70% True Bottleneck'
              },
              coreAction: {
                zh: '动手改方案前，先跑一个 5 到 10 分钟能出结果的微测试把耗时或丢分拆开看，揪出占掉七成以上损失的头号真卡点再下刀。',
                en: 'Before modifying architectures, run a 5–10 minute micro-benchmark decomposing latency or error buckets, and strike only the #1 bottleneck accounting for >70% of loss.'
              },
              sharpQuestion: {
                zh: '我现在准备改的这个地方，真有微测试实测证明它占了大头损失吗，还是凭直觉瞎猜的？',
                en: 'Do I have micro-probe numbers proving this component causes the lion’s share of loss, or am I guessing?'
              },
              quickProbe: {
                zh: '抽几十条代表性样本跑一次分段计时或误差分桶，确认头号瓶颈占比超过 70%。',
                en: 'Run stage-by-stage timing or error bucketing on 50 representative samples to verify >70% share.'
              },
              antiDogma: {
                zh: '如果总流程本身只要几秒钟就能跑完，直接看全量分布，不必额外折腾缩微代理。',
                en: 'If the full benchmark already finishes in seconds, inspect the full distribution directly without proxy subsampling.'
              }
            },
            {
              id: 'M-02',
              triggers: ['P0', 'P1', 'P2'],
              title: {
                zh: '别光看平均分，专门撬开最惨 5% 极端错例看死因',
                en: 'Autopsy the Worst 5% Failure Cases Instead of Staring at Means'
              },
              coreAction: {
                zh: '平均分往往把真毛病掩盖掉，专门把表现最惨的那 5% 极端坏样本拎出来逐条盯输入输出和中间状态，直接看清真正死因。',
                en: 'Averages hide structural flaws—pull out the worst 5% tail failures and inspect intermediate states line by line to see how they actually break.'
              },
              sharpQuestion: {
                zh: '最惨的那几个坏例子到底是死在数据脏、边界溢出，还是核心机制根本处理不了这类输入？',
                en: 'Are the worst failures dying from corrupted labels, boundary overflow, or a core mechanism blind spot?'
              },
              quickProbe: {
                zh: '按误差从大到小排序导出前 10 条最差样本，打印中间变量核对它们有没有共同死法。',
                en: 'Export the top-10 highest-error dev examples and trace intermediate tensors/logs for a shared failure mode.'
              },
              antiDogma: {
                zh: '先确认最惨样本不是天然错标的废数据，别为了拟合几条错标脏数据把正常规律改坏了。',
                en: 'Verify worst cases are not mislabeled noise first—never warp clean decision boundaries to fit broken labels.'
              }
            },
            {
              id: 'M-03',
              triggers: ['P1', 'P2'],
              title: {
                zh: '放大前先在 1% 和 5% 两级小台阶连测防收益缩水与耗时爆炸',
                en: 'Test 1% and 5% Scaling Rungs Before Full-Budget Runs'
              },
              coreAction: {
                zh: '微测试跑通后别一步跳到满额大实验，先过 1% 和 5% 两级小台阶连测，确认收益没随规模缩水、内存和耗时也没超线性爆炸。',
                en: 'Before launching full runs, step through 1% and 5% scale rungs to confirm gains do not evaporate and memory/time do not blow up superlinearly.'
              },
              sharpQuestion: {
                zh: '规模从 1% 涨到 5% 时，净收益是稳住了还是掉了一半，额外耗时增长是不是还在可控范围内？',
                en: 'From 1% to 5% scale, did the net gain hold steady or halve, and is overhead scaling linearly?'
              },
              quickProbe: {
                zh: '用同一套随机种子连续跑 1% 与 5% 两档规模，画出收益和耗时的斜率变化。',
                en: 'Run 1% and 5% rungs under identical seeds and check gain-vs-latency slope.'
              },
              antiDogma: {
                zh: '某些必须靠大批量统计才能涌现的规律在小样本上噪声极大，这时要看方差是否收敛再下结论。',
                en: 'For emergent large-batch phenomena with high small-sample variance, verify variance convergence before pruning.'
              }
            }
          ]
        },
        {
          id: '02-cross-domain-transfer',
          num: '02',
          shortLabel: { zh: '02 跨界借招', en: '02 Cross-Transfer' },
          title: {
            zh: '跨界借招：擦掉黑话按结构病因迁移成熟老招',
            en: 'Cross-Domain Transfer: Strip Jargon & Migrate Structural Remedies'
          },
          tactics: [
            {
              id: 'M-04',
              triggers: ['P0', 'P1', 'STALLED'],
              title: {
                zh: '擦掉专业黑话写成「受限于 A -> 冒出毛病 B -> 用动作 C 解开」',
                en: 'Rewrite as Jargon-Free "Constraint A -> Symptom B -> Action C"'
              },
              coreAction: {
                zh: '把本领域的专有名词全擦掉，用大白话写成「受限于条件 A -> 冒出毛病 B -> 靠动作 C 解开」的三段式，再去别的领域找同款治病套路。',
                en: 'Strip domain buzzwords into a plain 3-part signature ("Under constraint A -> symptom B emerges -> resolved by structural action C") to query isomorphic remedies across CS.'
              },
              sharpQuestion: {
                zh: '擦掉所有行话之后，这个难题最底层的资源矛盾和动作结构到底长什么样？',
                en: 'Once all domain jargon is erased, what is the raw resource conflict underneath?'
              },
              quickProbe: {
                zh: '用不含任何本领域术语的一句话写出三段式结构签名，跑 retro query --transfer 搜跨界同构卡。',
                en: 'Write a 1-line jargon-free signature and run retro query --transfer against Wisdom Hub.'
              },
              antiDogma: {
                zh: '跨界借招借的是底层化解矛盾的结构动作，千万别硬搬表面术语做生搬硬套的比喻。',
                en: 'Transfer concrete structural mechanisms—never superficial terminological metaphors.'
              }
            },
            {
              id: 'M-05',
              triggers: ['P0', 'P1', 'STALLED'],
              title: {
                zh: '把卡脖子症状抽成通用病因，去系统/编译器/算法老本行借成熟老招',
                en: 'Borrow Battle-Tested Remedies from Classic Systems, PL, or Algorithms'
              },
              coreAction: {
                zh: '同领域论文翻烂还卡住时，把症状抽象成通用病因（如冷热不均、长尾饿死、高频抖动），去系统、编译器或经典算法里找几十年前花极小代价治好同款毛病的现成老招。',
                en: 'When domain papers stall, abstract the symptom (hot/cold skew, tail starvation, thrashing) and look up how classic OS, compilers, or algorithms solved it cheaply decades ago.'
              },
              sharpQuestion: {
                zh: '在完全不相邻的经典工程或算法学科里，前人是怎么花极小代价治好同款毛病的？',
                en: 'How did classic systems or compiler engineers cure this exact structural pathology at near-zero overhead?'
              },
              quickProbe: {
                zh: '挑一个外学科成熟老办法，砍掉复杂外壳只留核心机制，在微测试上试跑 10 分钟看症状缓不缓解。',
                en: 'Strip an external classic technique down to its bare mechanism and run a 10-minute micro-probe.'
              },
              antiDogma: {
                zh: '如果本领域已有极简直接解法且还没试透，先把本行基本功做扎实再谈跨界。',
                en: 'Exhaust clean domain fundamentals first before importing cross-disciplinary machinery.'
              }
            },
            {
              id: 'M-06',
              triggers: ['P1', 'P2'],
              title: {
                zh: '搬过来前先查稀疏度、调度开销比与在线信息可见性 3 个水土不服点',
                en: 'Audit Sparsity, Scheduling Overhead & Online Visibility Before Importing'
              },
              coreAction: {
                zh: '外领域妙招搬进来前，逐一核对数据稀疏程度、调度额外开销占比、运行时能不能提前看到所需信息这 3 个水土不服高发点。',
                en: 'Before transplanting an external trick, check three mismatch traps: data sparsity, control overhead ratio, and whether required statistics are actually visible online.'
              },
              sharpQuestion: {
                zh: '原领域默认白拿的前提条件，搬到我现在的场景里会不会因为看不见未来信息或调度太重当场翻车？',
                en: 'Does the source domain assume free global lookahead or coarse granularity that breaks in my online setting?'
              },
              quickProbe: {
                zh: '单测新机制自身的调度开销占总耗时的比例，以及只给真实在线可见信息时收益还剩多少。',
                en: 'Measure control-plane overhead % alone and re-score with strictly online-visible inputs.'
              },
              antiDogma: {
                zh: '离线批处理天然能看全局统计量，但切记别把离线全局统计偷偷漏进单样本在线评测里。',
                en: 'Offline batch tasks may use global stats legitimately, but never leak batch-wide test stats into single-sample online eval.'
              }
            }
          ]
        },
        {
          id: '03-fierce-self-falsification',
          num: '03',
          shortLabel: { zh: '03 狠心证伪', en: '03 Self-Falsify' },
          title: {
            zh: '狠手自证伪：拉平庸解释同台打擂快速杀错路',
            en: 'Fierce Self-Falsification: Pit Ideas Against Mundane Explanations'
          },
          tactics: [
            {
              id: 'M-07',
              triggers: ['P0', 'P1', 'P2'],
              title: {
                zh: '每次提新想法必须拉一个「最无聊的平庸解释」同台等预算打擂',
                en: 'Always Pit Your Fancy Idea Against the Most Boring Equal-Budget Baseline'
              },
              coreAction: {
                zh: '每次觉得新点子涨分了，立刻给自己找一个最无聊的平庸对手（比如只是隐式多用了算力、多平滑了一点噪声或调大了容量）同台等预算打擂。',
                en: 'Whenever a new mechanism improves scores, immediately pit it against a boring mundane explanation (e.g., extra FLOPs, parameter capacity, or simple smoothing) at equal budget.'
              },
              sharpQuestion: {
                zh: '如果把我的花哨设计全删掉，只给基线补上同等的算力、参数量或简单平滑，它是不是也能涨这么多？',
                en: 'If I delete my clever module and simply give the baseline equal compute or smoothing, does it match the gain?'
              },
              quickProbe: {
                zh: '构造一个等耗时等容量的朴素对照变体同场跑一遍，看新点子能不能显著赢过平庸解释。',
                en: 'Run an iso-compute, iso-memory naive control variant side-by-side.'
              },
              antiDogma: {
                zh: '打擂时双方预算和调优力度必须拉平，别拿精调十遍的新方法去欺负没调过的默认基线。',
                en: 'Match tuning effort fairly on both sides—never compare a 10x-tuned method against default untuned flags.'
              }
            },
            {
              id: 'M-08',
              triggers: ['P1', 'P2'],
              title: {
                zh: '优先跑一锤定音的找茬小实验，错路越早亲手杀死越省钱',
                en: 'Run Disconfirming Killer Micro-Experiments First to Prune Early'
              },
              coreAction: {
                zh: '别一上来就跑顺风顺水的验证实验，专门设计一个新理论预测会赢、平庸解释预测会输的刁钻场景先跑，错路越早亲手杀死越省钱。',
                en: 'Do not start with flattering happy-path runs; design a sharp 10-minute test where your hypothesis and the null explanation predict opposite outcomes—kill dead ends fast.'
              },
              sharpQuestion: {
                zh: '有没有哪个 10 分钟小实验一旦跑输，就能当场宣判我这个核心假设彻底不成立？',
                en: 'What single 10-minute experiment, if it fails, immediately falsifies my core hypothesis?'
              },
              quickProbe: {
                zh: '写出预期相反的判别条件并立刻跑最小找茬实验，不达预期当场剪枝换路绝不恋战。',
                en: 'Pre-commit to the disconfirming threshold, run the probe, and prune immediately if falsified.'
              },
              antiDogma: {
                zh: '杀错路前先确认代码没写反符号或读错维度，分清假设真错了还是低级笔误。',
                en: 'Rule out sign flips or tensor shape bugs before declaring a conceptual hypothesis dead.'
              }
            },
            {
              id: 'M-09',
              triggers: ['P1', 'P2', 'STALLED'],
              title: {
                zh: '玩具数据或公平基线没调通一律算工程失误，绝不准硬吹科学负结果',
                en: 'Broken Toy Sanity Checks Are Engineering Bugs—Never "Negative Results"'
              },
              coreAction: {
                zh: '连极简玩具数据都过拟合不了、或者公平基线都没对齐官方分数时，一律定性为工程实现失误打回重查，绝对不准包装成「科学负结果」交差。',
                en: 'If code cannot overfit a 10-sample toy set or match official baseline scores, classify it strictly as an implementation bug—never package sloppy code as a scientific negative result.'
              },
              sharpQuestion: {
                zh: '我的代码在已知必胜的玩具小样本上拿满分了吗？梯度、数值范围和随机种子真的全对齐了吗？',
                en: 'Did my implementation ace a guaranteed-win 10-sample sanity check and match official baseline numbers?'
              },
              quickProbe: {
                zh: '用 10 条固定样本做必胜冒烟检查，核对损失下降曲线和基线复现分数是否在正常区间。',
                en: 'Run a 10-item deterministic sanity test and verify baseline parity before auditing hypotheses.'
              },
              antiDogma: {
                zh: '只有当玩具冒烟全绿、等预算基线完全健康且独立复核无误后仍然不涨，才配叫扎实的科学负结果。',
                en: 'Once sanity checks and fair baselines are rock-solid, a verified negative result becomes a first-class deliverable.'
              }
            }
          ]
        },
        {
          id: '04-break-deadlocks',
          num: '04',
          shortLabel: { zh: '04 死局换维', en: '04 Break Stalls' },
          title: {
            zh: '破局死锁：掀翻隐含死规矩与化毛刺为分流开关',
            en: 'Break Deadlocks: Invert Hidden Assumptions & Turn Spikes into Routers'
          },
          tactics: [
            {
              id: 'M-10',
              triggers: ['STALLED', 'P2'],
              title: {
                zh: '同一处连卡两轮，就揪出旧论文默认遵守的隐含死规矩反过来试',
                en: 'Stalled Twice? List Unquestioned Legacy Conventions and Invert One'
              },
              coreAction: {
                zh: '在同一个部位连续修补两轮都涨不动时，停下微调，把大家习以为常却没人追问过的默认死规矩列出来，挑最可疑的一条直接反过来试。',
                en: 'When two consecutive rounds stall on the same component, stop micro-tuning—list implicit assumptions every prior paper took for granted and invert the most suspect one.'
              },
              sharpQuestion: {
                zh: '所有旧方法都默认不敢动的那条规矩，放在今天的数据和硬件条件下真的还是铁律吗？',
                en: 'Is that legacy design convention still optimal on modern hardware/workloads, or just historical inertia?'
              },
              quickProbe: {
                zh: '把默认死规矩取反（如全局共享改按需分桶、同步锁改无锁批聚合）跑一次小规模对照。',
                en: 'Flip one legacy default (global -> sharded, synchronous -> batched lock-free) in a quick A/B probe.'
              },
              antiDogma: {
                zh: '只掀翻经验性旧习惯，千万别去违背防测试集泄漏和数学守恒这些科学底线。',
                en: 'Invert empirical design habits—never violate test isolation or conservation invariants.'
              }
            },
            {
              id: 'M-11',
              triggers: ['STALLED', 'P2'],
              title: {
                zh: '正面硬啃不动就换受力点：洗输入分布、改学残差或离线预计算',
                en: 'Shift Leverage Point: Clean Inputs, Predict Residuals, or Precompute Invariants'
              },
              coreAction: {
                zh: '正面死磕主模块怎么改都不动时，立刻换一个受力点：去洗干净输入分布、改成只预测跟粗略估计之间的差值残差，或者把重复算的不变量挪到离线预计算。',
                en: 'If modifying the core model plateaus, shift leverage: clean input distributions, predict only residuals over a fast coarse estimator, or hoist invariants offline.'
              },
              sharpQuestion: {
                zh: '能不能先把八成容易的确定性部分剥离掉，只让核心模块专心啃最关键的 20% 差值？',
                en: 'Can we strip away 80% deterministic structure first so the core mechanism handles only the hard 20% residual?'
              },
              quickProbe: {
                zh: '固定主模块不动，只把输入换成去噪分桶或把目标换成残差形式，跑一轮对比看上限松不松动。',
                en: 'Freeze the main module and test residual formulation or input bucketing for ceiling headroom.'
              },
              antiDogma: {
                zh: '换到数据或预计算路线时，离线预处理耗时和存储体积也必须如实计入总成本账单。',
                en: 'Always account honestly for offline preprocessing time and storage footprint in total overhead.'
              }
            },
            {
              id: 'M-12',
              triggers: ['STALLED', 'P2'],
              title: {
                zh: '怎么压都压不掉的异常毛刺，直接拿来做快慢双车道免费分流开关',
                en: 'Turn Unsuppressible Spikes into a Free Fast/Slow Dual-Lane Router'
              },
              coreAction: {
                zh: '遇到某种怎么平滑都压不下去的剧烈波动、高熵尖峰或热点毛刺时，别再硬压它，直接拿它当免费报警器：平稳样本走极速轻车道，毛刺样本走专门车道。',
                en: 'When an entropy spike or hot-key burst refuses to be smoothed away, stop fighting it—use the spike itself as a cheap router separating fast-path traffic from heavy-path handling.'
              },
              sharpQuestion: {
                zh: '这个让我头疼的异常毛刺，是不是恰好精准标出了哪些流量简单、哪些流量难啃？',
                en: 'Is this annoying spike actually a free real-time signal distinguishing easy vs. pathological cases?'
              },
              quickProbe: {
                zh: '统计毛刺高低两组样本各自的损耗差距，验证拿它做极轻分流能不能大幅削平长尾延迟或错误。',
                en: 'Measure error/latency separation across spike threshold buckets and test lightweight dual-lane routing.'
              },
              antiDogma: {
                zh: '分流开关本身的计算必须极轻极快（如位运算草图），别为了算开关花掉比主路还贵的开销。',
                en: 'Keep the router ultra-cheap (e.g., 64KB sketch)—never put a heavy predictor on the critical routing path.'
              }
            }
          ]
        },
        {
          id: '05-simplify-and-find-limits',
          num: '05',
          shortLabel: { zh: '05 跑赢做减法', en: '05 Occam & Limits' },
          title: {
            zh: '极简瘦身与探底：赢后强制拆零件，并诚实标出失效临界线',
            en: 'Occam Slimming & Limit Mapping: Strip Parts Post-Win & Map Failure Boundaries'
          },
          tactics: [
            {
              id: 'M-13',
              triggers: ['POST_WIN', 'P2', 'P3'],
              title: {
                zh: '跑赢公平基线后严禁继续叠补丁，必须逐个拆零件只留最小核心一招',
                en: 'Once Ahead of Fair SOTA, Stop Stacking Patches—Strip Down to Minimal Core'
              },
              coreAction: {
                zh: '一旦跑赢最强开源基线，严禁为了刷分继续往上堆新补丁，下一步必须反过来逐个拆掉辅助零件做减法，拆到少任何一个都会大掉分的最小核心为止。',
                en: 'The moment a branch beats fair open-SOTA, ban adding new bells and whistles—peel off auxiliary knobs one by one until removing anything else causes a major drop.'
              },
              sharpQuestion: {
                zh: '现在这套赢了的方案里，删掉哪几个顺手加的零件其实效果根本不会掉超过千分之一？',
                en: 'Which auxiliary knobs in our winning branch contribute <0.1% and can be deleted outright?'
              },
              quickProbe: {
                zh: '在开发集上逐个关掉非核心开关跑剥离对比，凡是不贡献显著净收益的分支和超参当场砍干净。',
                en: 'Run leave-one-out knockouts on dev splits and delete every non-essential hyperparameter.'
              },
              antiDogma: {
                zh: '瘦身必须在开发集上做决定，绝对不准看着最终测试集分数来挑留哪个零件。',
                en: 'Make all slimming decisions on dev/validation splits—never peek at locked test scores to pick ablations.'
              }
            },
            {
              id: 'M-14',
              triggers: ['POST_WIN', 'P2', 'P3'],
              title: {
                zh: '主动加噪声、拉偏分布、砍半预算把它逼到失效，诚实画出反转临界线',
                en: 'Push Your Winner Until It Breaks and Publish the Exact Reversal Boundary'
              },
              coreAction: {
                zh: '别只报喜不报忧，主动给最优方案灌噪声、拉偏分布、砍半资源预算，一直把它逼到失效，在报告里诚实画出它在哪条临界线内管用、越过哪条线会反转。',
                en: 'Actively stress-test your champion with distribution skew, noise, and halved budgets until its advantage vanishes—and report that exact crossover threshold.'
              },
              sharpQuestion: {
                zh: '外人把我的方法用到什么极端条件下会失灵甚至不如老基线？这条临界线具体在哪个数值？',
                en: 'At what exact parameter or workload threshold does our method lose its edge over the classic baseline?'
              },
              quickProbe: {
                zh: '设轻度、中度、极端三档退化压力连跑一轮，精确记下优势归零或排名反转的拐点指标。',
                en: 'Sweep mild/medium/extreme stress levels to record the precise crossover point for Conclusion Element #2.'
              },
              antiDogma: {
                zh: '标出诚实的失效边界不是自曝短处，而是顶级科研最受审稿人信任的硬核护城河。',
                en: 'Honest failure boundaries do not weaken papers—they earn immediate reviewer trust.'
              }
            },
            {
              id: 'M-15',
              triggers: ['P1', 'P2', 'POST_WIN'],
              title: {
                zh: '能用几行透明确定性算式算清的子问题，绝不往里塞黑盒重模块',
                en: 'Never Insert a Heavy Black-Box Where 3 Lines of Deterministic Math Suffice'
              },
              coreAction: {
                zh: '只要一个子问题能用几行透明的统计量、位运算阈值或确定性闭式算式直接算清，就绝不往里塞难调又耗资源的黑盒重模块。',
                en: 'Whenever a sub-decision can be solved by closed-form statistics or bitwise thresholds, refuse to insert a fragile, latency-heavy black-box subnetwork.'
              },
              sharpQuestion: {
                zh: '把这块复杂黑盒替换成三行可解释的确定性算式，精度会差多少，速度能快多少倍？',
                en: 'If I replace this learned submodule with a 3-line deterministic formula, how much latency do we save?'
              },
              quickProbe: {
                zh: '写一个零训练参数的确定性算式替代该子模块，同场对比精度与尾延迟。',
                en: 'Benchmark a zero-parameter deterministic rule head-to-head on accuracy and P99 latency.'
              },
              antiDogma: {
                zh: '当问题确实存在高度非线性耦合且确定性算式已被实测证伪封顶时，再果断上自适应学习模块。',
                en: 'Escalate to learned adaptive modules only after deterministic rules are empirically proven ceiling-locked.'
              }
            }
          ]
        },
        {
          id: '06-research-taste-and-alignment',
          num: '06',
          shortLabel: { zh: '06 品味与对齐', en: '06 Taste & Align' },
          title: {
            zh: '科研品味与对齐：内部互怼筛掉伪创新，贴合研究者拍板审美',
            en: 'Research Taste & Alignment: Pre-Run Red-Teaming & User Taste Priority'
          },
          tactics: [
            {
              id: 'M-16',
              triggers: ['P0', 'P1', 'P2'],
              title: {
                zh: '烧大算力前先分饰「理论挑刺官 × 算力精算师 × 作弊侦探」内部互怼',
                en: 'Role-Play Theory Critic × Compute Accountant × Leak Detective Before Heavy Runs'
              },
              coreAction: {
                zh: '正式烧大算力开跑前，先轮流扮演三个狠角色互怼一遍：理论挑刺官查原理空洞、算力精算师查隐性涨开销、作弊侦探查未来信息偷看。',
                en: 'Before committing GPU hours, challenge every proposal from three angles: conceptual vacuity, hidden memory/FLOP inflation, and subtle future-information leakage.'
              },
              sharpQuestion: {
                zh: '如果我是最苛刻的顶会审稿人，一眼就能戳穿这个方案哪处不公平对比或哪处隐性泄漏？',
                en: 'What unfair comparison or hidden overhead would a tough venue reviewer spot in 30 seconds?'
              },
              quickProbe: {
                zh: '逐项核对单样本在线防泄漏金丝雀、等资源账单和与最相近开源代码的机制差异表。',
                en: 'Verify online single-sample canary, iso-budget accounting, and 3-line diff against closest open-SOTA.'
              },
              antiDogma: {
                zh: '内部互怼是为了提前堵死硬伤筛掉伪创新，一旦三关全过就果断跑实测，别陷入纯空谈。',
                en: 'Pre-run critique filters fatal flaws quickly—once cleared, execute empirical runs rather than debating endlessly.'
              }
            },
            {
              id: 'M-17',
              triggers: ['P0', 'P1', 'STALLED'],
              title: {
                zh: '发现点子只是把老常识换个新包装，立刻止损枪毙绝不凑数',
                en: 'Kill Rebranded Folklore Immediately—Zero Tolerance for Buzzword Repackaging'
              },
              coreAction: {
                zh: '查重或剥离黑话后，只要发现手头的点子跟已有开源方法底层算的是同一个量、改的是同一个位置，只是换了个时髦新名字，立刻止损枪毙绝不凑数。',
                en: 'If stripping buzzwords reveals a candidate computes the exact same quantity at the same site as existing open-source work under a flashier name, kill it immediately.'
              },
              sharpQuestion: {
                zh: '把名字和公式符号全统一成大白话后，我的做法跟前人现成代码到底有没有实质机制差别？',
                en: 'After normalizing notation into plain language, does our operator actually differ from prior code?'
              },
              quickProbe: {
                zh: '对照最相近开源代码的输入统计量、核心算子与作用位点做三行逐项比对。',
                en: 'Write a 3-row input / operator / locus comparison against the nearest open-source repository.'
              },
              antiDogma: {
                zh: '如果只是借用经典基础积木去化解一个全新结构瓶颈且实测跃升显著，坦诚归功原作者即可。',
                en: 'Reusing a classic primitive to solve a genuinely new bottleneck is great science—just credit the primitive plainly.'
              }
            },
            {
              id: 'M-18',
              triggers: ['P0', 'P1', 'P2', 'P3'],
              title: {
                zh: '把研究者历次拍板体现的科研审美偏好作为方案排序最高权重',
                en: 'Rank Candidate Routes by the Researcher’s Demonstrated Decision Taste'
              },
              coreAction: {
                zh: '认真复盘研究者在开题和历次 A/B/C 决策卡里的拍板选择与批注：偏爱极简快跑、硬核理论保证还是工程落地吞吐，方案排序时一律按研究者品味优先。',
                en: 'Learn from the user’s past kickoff notes and A/B/C choices—whether they prize minimal elegance, formal guarantees, or systems throughput—and rank next branches accordingly.'
              },
              sharpQuestion: {
                zh: '当前排第一的候选方案，真的符合研究者之前拍板表达过的取舍品味吗？',
                en: 'Does our top-ranked next branch honor the trade-off preferences the researcher chose in earlier gates?'
              },
              quickProbe: {
                zh: '翻看 decisions.jsonl 历史批注，核对新方案的利弊取舍是否跟研究者过往偏好一致。',
                en: 'Check decisions.jsonl history before ranking candidate branches or drafting decision recommendations.'
              },
              antiDogma: {
                zh: '顺应审美偏好不等于迎合错误假设；若实测数据表明某方向走不通，必须拿干净证据诚实汇报。',
                en: 'Aligning with taste never means hiding inconvenient data—always report falsified assumptions honestly.'
              }
            }
          ]
        }
      ],

      layer2: {
        pyramid: [
          {
            tier: 'L1',
            path: 'MANIFEST.md (<=60L) + index.json',
            zh: '<1ms 内存结构签名与倒排索引（支持离线零依赖毫秒级跨界检索）',
            en: '<1ms in-memory structural signature & inverted index (zero external DB dependencies)'
          },
          {
            tier: 'L2',
            path: '02-knowledge-base/<cs-domain>/_domain-map.md (<=30L)',
            zh: 'CS 六大方向问题版图与高频课题族快速导航',
            en: 'Domain map across 6 CS areas indexing active topic families'
          },
          {
            tier: 'L3',
            path: '<cs-domain>/<topic-family>/_overview.md (<=20L)',
            zh: '同族课题已验证主干、开源基线水位与高频陷阱速览',
            en: 'Topic-family overview summarizing verified baselines and recurring traps'
          },
          {
            tier: 'L4',
            path: 'KB-xxxx Zettelkasten Cards (7~10L)',
            zh: '强制绑定成立前提 validWhen、失效边界 invalidWhen、双向卡片回链与跨界三段式签名',
            en: 'Atomic 7–10L cards locked with validWhen/invalidWhen preconditions & reciprocal back-links'
          }
        ],
        deadEndBadges: [
          {
            code: 'THEORETICAL_DEAD_END',
            badge: { zh: '[原理死路]', en: '[Theoretical Dead-End]' },
            desc: {
              zh: '违背信息论下界或守恒律的死胡同，警示后续项目严禁换包装重踩。',
              en: 'Violates information-theoretic bounds or conservation laws—blocks future re-attempts.'
            }
          },
          {
            code: 'DATA_OR_EVAL_TRAP',
            badge: { zh: '[数据/评测陷阱]', en: '[Data / Eval Trap]' },
            desc: {
              zh: '时间穿越泄漏、近重复样本或指标分母失真导致的虚假涨分陷阱。',
              en: 'Temporal leakage, near-duplicate splits, or denominator distortion causing illusory gains.'
            }
          },
          {
            code: 'ENV_OR_CONFIG_PITFALL',
            badge: { zh: '[环境/配置暗坑]', en: '[Env / Config Pitfall]' },
            desc: {
              zh: '编译优化开关不对称、驱动版本或批大小未缩放引起的工程假故障。',
              en: 'Asymmetric compiler flags, driver mismatches, or unscaled batch sizes masquerading as method failure.'
            }
          }
        ],
        freshnessAndUpgrade: [
          {
            badge: '> 180d [⏳ 陈旧待复验]',
            title: {
              zh: '双时间戳（createdAt / updatedAt）180 天防过时机制',
              en: 'Dual-Timestamp 180-Day Staleness & Renewal Lock'
            },
            desc: {
              zh: '距上次实测超过 180 天的旧经验卡自动挂上 [⏳ 陈旧待复验] 横幅，强制 Agent 先查近半年新文献或跑 5 分钟微实验核实，仍成立才允许 retro vote --vote renew 续期。',
              en: 'Cards older than 180 days automatically carry a [⏳ Stale — Verify First] banner, requiring a fresh literature check or 5m probe before renewal.'
            }
          },
          {
            badge: '<= 1.2s SHA Check',
            title: {
              zh: '启用前极速查更 × 一键无损自升级与免重打字接棒',
              en: '<=1.2s Startup Update Check × 1-Click Self-Upgrade Handoff'
            },
            desc: {
              zh: '比对 40 位 Commit SHA（断网/超时 0 报错静默放行）；选 A 一键升级后：Antigravity 自动拉起新对话接力，eureka claude|codex|gemini 同终端自动重启续跑，常驻 MCP 多模块指纹自检透明热转发，100% 保留 wisdom/ 与 www/。',
              en: 'Compares 40-char Commit SHA in <=1.2s (silent offline fallback); 1-click upgrade auto-restarts or hot-forwards multi-module stdio MCP while 100% preserving wisdom/ and www/.'
            }
          }
        ],
        diagnostics: {
          summary: {
            zh: '平时 100% 隐身（0 额外输出 · 0 Token · <1ms），严格区分正常科研试错与框架自身 Bug；一旦捕获框架异常，经三道隐私脱敏双写 SWARM_BUG_REPORT.md 并在回复末尾附 <=12 行人话自诊卡：',
            en: '100% invisible during healthy runs (0 extra tokens, <1ms), strictly separating normal research trial-and-error from framework bugs; writes sanitized SWARM_BUG_REPORT.md on anomaly:'
          },
          dimensions: [
            { code: 'D1', zh: '工作树快照与并发归属冲突', en: 'Worktree snapshot & attribution conflicts' },
            { code: 'D2', zh: '宿主钩子误拦或运行时抛错', en: 'Hook false-positives or runtime exceptions' },
            { code: 'D3', zh: '提示词与门禁连续 >=2 次拉锯', en: 'Prompt vs. gate >=2x friction loops' },
            { code: 'D4', zh: '后台 CLI 掉线或连续空谈熔断', en: 'Worker crash or talk-only stall fuse' },
            { code: 'D5', zh: '<3ms 回合末状态机不变量自愈', en: '<3ms post-turn state invariant self-healing' },
            { code: 'D6', zh: '四大 CLI/MCP 未知崩溃顶层兜底', en: 'Top-level CLI/MCP crash blackbox capture' },
            { code: 'D7', zh: '宿主 JSON 骨架漂移与版本撕裂', en: 'Host config schema drift & version skew' },
            { code: 'D8', zh: 'Agent 主动 [swarm-bug] 吹哨上报', en: 'Agent-initiated [swarm-bug] whistleblowing' }
          ]
        }
      }
    },

    hosts: [
      {
        id: 'antigravity',
        name: 'Google Antigravity',
        badge: { zh: '原生 /swarm 旗舰支持', en: 'Native /swarm Flagship' },
        wakeCommand: '/swarm 启动 eureka-research-swarm：<你的科研课题>',
        stickyNote: {
          zh: '<2ms 同会话自动记忆延续；一键自升级后直接调 CreateConversation 全自动拉起新对话续跑原任务。',
          en: '<2ms session-sticky auto-recall; 1-click self-upgrade automatically spawns and hands off to a fresh conversation.'
        },
        decisionUx: {
          zh: '弹出原生 ask_question 单选交互卡片（A / B / C）拍板开题、路线改道或经验入库。',
          en: 'Renders native ask_question single-select cards (A / B / C) for kickoff, pivot, and wisdom approval.'
        },
        zeroTrustArch: {
          zh: '原生 /swarm 并行 share 工作树 + plugin/hooks.json 写拦截 + <10ms 快照回滚与 Stop 实证门禁。',
          en: 'Native /swarm isolated share worktrees + plugin/hooks.json pre-write guard + <10ms TCB rollback & Stop-Gate.'
        }
      },
      {
        id: 'claude',
        name: 'Claude Code CLI',
        badge: { zh: '持久 --resume + 原生菜单', en: 'Persistent --resume + Native Menu' },
        wakeCommand: '/eureka-research-swarm:swarm <你的科研课题>',
        stickyNote: {
          zh: '调过一次后整场会话（含 compact 压缩恢复）无需重敲斜杠命令；搭配 eureka claude 启动器支持升级同终端全自动重启。',
          en: 'Auto-recalls across turns and context compactions; eureka claude launcher enables seamless same-terminal restart on upgrade.'
        },
        decisionUx: {
          zh: 'swarm_wait 0ms 瞬时中断，调用原生方向键菜单 AskUserQuestion 停等拍板。',
          en: '0ms swarm_wait interrupt invoking Claude Code’s native arrow-key AskUserQuestion menu.'
        },
        zeroTrustArch: {
          zh: 'claude -p --resume 多轮主控 + <=42 行认知自动注入 + PreToolUse (Write/Edit + Bash 租约硬锁) + Stop 验权。',
          en: 'claude -p --resume multi-turn controller + <=42L wisdom injection + PreToolUse (write + Bash lease guard) & Stop gate.'
        }
      },
      {
        id: 'codex',
        name: 'OpenAI Codex CLI',
        badge: { zh: 'apply_patch + 五别名租约锁', en: 'apply_patch + 5-Alias Lease Guard' },
        wakeCommand: '$eureka-research-swarm <你的科研课题>',
        stickyNote: {
          zh: '自动识别 rollout 子代理前言避免误判；整场会话免重复敲 $eureka-research-swarm，支持 eureka codex 自动重启续跑。',
          en: 'Accurately disambiguates Codex rollout subagents; sticky across turns with automatic restart via eureka codex.'
        },
        decisionUx: {
          zh: '0ms 里程碑中断，调用 request_user_input 或打印 <=35 行 A / B / C 决策卡立即交还提示符。',
          en: '0ms milestone interrupt calling request_user_input or printing <=35L A / B / C cards and yielding prompt.'
        },
        zeroTrustArch: {
          zh: 'codex exec resume 多轮 (1800s 长时工具窗口) + .codex/hooks.json 严拦 apply_patch 越权写与五大 Shell 别名抢活。',
          en: 'codex exec resume (1800s tool timeout) + .codex/hooks.json guarding apply_patch payloads and all 5 shell tool aliases.'
        }
      },
      {
        id: 'gemini',
        name: 'Google Gemini CLI',
        badge: { zh: '独立扩展包零配置污染', en: 'Clean Isolated Extension' },
        wakeCommand: '/eureka-research-swarm <你的科研课题>',
        stickyNote: {
          zh: '以独立 Gemini CLI 扩展包安装（零污染全局 settings.json），支持 eureka gemini -i 升级后无缝接棒。',
          en: 'Installs as a clean standalone Gemini CLI extension (zero settings.json pollution) with eureka gemini auto-restart.'
        },
        decisionUx: {
          zh: '输出 <=35 行 / <=55 行 A / B / C 利弊决策卡并立即结束当前回合等待回复。',
          en: 'Presents <=35L / <=55L A / B / C trade-off cards and cleanly yields the turn for your input.'
        },
        zeroTrustArch: {
          zh: 'BeforeTool 实时路径与命令守卫 + AfterAgent (15000ms) 回合末快照字节校验与跨 CLI 便携看板混编。',
          en: 'BeforeTool pre-write/command guard + AfterAgent (15000ms) post-turn snapshot verification & cross-CLI board.'
        }
      },
      {
        id: 'cursor',
        name: 'Cursor IDE',
        badge: { zh: 'CLI 多进程 / 内置子代理双模', en: 'Dual CLI / Native Subagent' },
        wakeCommand: '/eureka-research-swarm <你的科研课题>',
        stickyNote: {
          zh: '面板会话开启一次后全程自动记忆跟进；常驻 stdio MCP 支持磁盘多模块热更新无感转发。',
          en: 'Session-sticky recall inside Cursor chat; resident stdio MCP hot-forwards automatically across in-place upgrades.'
        },
        decisionUx: {
          zh: '聊天面板呈交 A / B / C 决策卡或经验入库提案并暂停交还输入框；下轮直接回“选 A”即可解锁。',
          en: 'Outputs A / B / C decision or wisdom cards in chat and pauses; simply reply "Option A" on the next turn to unlock.'
        },
        zeroTrustArch: {
          zh: '本机有 CLI 自动跑后台多进程集群，无 CLI 无缝切并行 Subagents + failClosed: true / readonly 硬件写锁。',
          en: 'Auto-selects background multi-process CLI runners or parallel native Subagents with failClosed: true & readonly locks.'
        }
      },
      {
        id: 'vscode',
        name: 'VS Code Copilot',
        badge: { zh: '.vscode/mcp.json 原生集成', en: 'Native .vscode/mcp.json' },
        wakeCommand: '/eureka-research-swarm <你的科研课题>',
        stickyNote: {
          zh: '通过 .github/hooks/ 前置钩子自动维持同会话科研参谋身份与待拍板决策单号绑定。',
          en: '.github/hooks/ pre-prompt hook maintains @user-liaison identity and active pending decision IDs automatically.'
        },
        decisionUx: {
          zh: 'Copilot Chat 面板输出结构化 A / B / C 拍板卡并交还输入框，防同回合自批锁全程生效。',
          en: 'Renders structured A / B / C decision cards in Copilot Chat with hardware turn-yield anti-self-approval.'
        },
        zeroTrustArch: {
          zh: '.vscode/mcp.json (servers) 便携看板挂载 + .github/hooks/ 实时拦写 + 看板合入快照回滚。',
          en: '.vscode/mcp.json board server + .github/hooks/ pre-write interception + merge-time snapshot rollback.'
        }
      },
      {
        id: 'windsurf',
        name: 'Windsurf IDE',
        badge: { zh: 'pre_write_code 硬件拦写', en: 'pre_write_code Exit-2 Guard' },
        wakeCommand: '/eureka-research-swarm <你的科研课题>',
        stickyNote: {
          zh: '支持 15 分钟 pending-handoff 升级交接单与常驻 MCP 热转发，无需重敲长段科研背景。',
          en: 'Supports 15-minute pending-handoff tickets and live stdio MCP hot-forwarding without retyping prompts.'
        },
        decisionUx: {
          zh: 'Cascade 面板展示 <=35 行大白话 A / B / C 决策卡等待用户指令解锁。',
          en: 'Displays <=35-line plain-language A / B / C decision cards in Cascade before unlocking governance gates.'
        },
        zeroTrustArch: {
          zh: '.windsurf/hooks.json (pre_write_code exit 2 硬阻断) + 域外 TCB 快照字节级回滚与 Stop 核验。',
          en: '.windsurf/hooks.json (pre_write_code exit-2 block) + external TCB byte-exact snapshot rollback.'
        }
      },
      {
        id: 'opencode',
        name: 'OpenCode',
        badge: { zh: '插件守卫 + 便携看板 MCP', en: 'Guard Plugin + Board MCP' },
        wakeCommand: '调用 eureka-research-swarm：<你的科研课题>',
        stickyNote: {
          zh: '自然语言点名启用一次后本会话自动贴合科研参谋协议，普通写码对话 0ms 静默不打扰。',
          en: 'Natural-language invocation activates sticky liaison recall for the session while leaving normal coding chats untouched.'
        },
        decisionUx: {
          zh: '终端/面板输出清晰 A / B / C 方案利弊对照卡并交还输入控制权。',
          en: 'Outputs concise A / B / C trade-off cards and yields prompt control cleanly.'
        },
        zeroTrustArch: {
          zh: 'opencode.json (mcp) + .opencode/plugins/eureka-guard.js 实时拦截 apply_patch/写文件越界 + 快照回滚。',
          en: 'opencode.json MCP + .opencode/plugins/eureka-guard.js live write/patch interception + snapshot rollback.'
        }
      },
      {
        id: 'roo',
        name: 'Roo Code / Cline',
        badge: { zh: '.roomodes 角色正则写锁', en: '.roomodes Regex Sandbox' },
        wakeCommand: '调用 eureka-research-swarm：<你的科研课题>',
        stickyNote: {
          zh: '共享 .agents/skills 单一事实源技能包与常驻多模块热转发看板，跨工具切换实验进度零丢失。',
          en: 'Shares the single-source .agents/skills tree and hot-forwarding MCP board—switch tools anytime without losing state.'
        },
        decisionUx: {
          zh: '在对话流输出 <=35 行 A / B / C 路线决策卡或 <=55 行经验提案等待拍板。',
          en: 'Presents <=35L route decision briefs or <=55L wisdom proposals in chat and waits for user confirmation.'
        },
        zeroTrustArch: {
          zh: '.roomodes 为 15 个内置角色生成精确路径正则写锁 (fileRegex) + 看板交接合入快照回滚双保险。',
          en: '.roomodes enforces per-role declarative fileRegex write locks backed by board merge snapshot verification.'
        }
      }
    ],

    aiInstallPrompt: {
      zh: [
        '请帮我安装或升级 Eureka Research Swarm（全自动零信任计算机科研多智能体集群），严格按以下 4 步自动执行并用简明中文汇报：',
        '',
        '1. 拉取最新官方源码到独立目录（切勿修改我当前项目的未提交代码）：',
        '   若 `<HOME>/.eureka-research-swarm-src` 不存在，执行：',
        '   `git clone https://github.com/cxbrucewayen/antigravity-eureka-research-swarm.git ~/.eureka-research-swarm-src`',
        '   若已存在，执行：',
        '   `git -C ~/.eureka-research-swarm-src pull --ff-only origin main`',
        '',
        '2. 动态读取最新能力规范（不要凭旧记忆猜测版本号）：',
        '   读取 `~/.eureka-research-swarm-src/plugin/plugin.json`、`README.md` 与 `plugin/skills/eureka-research-swarm/SKILL.md`，确认当前最新版本号与核心规则。',
        '',
        '3. 一键全平台部署与健康体检：',
        '   在 `~/.eureka-research-swarm-src` 下运行 `node install.mjs`（若我当前正打开一个科研项目工作区，再顺手运行 `node install.mjs --workspace "<当前工作区绝对路径>"`），随后运行 `node install.mjs --doctor` 确认所有检查项全部 `[PASS]`（已有的 `~/.eureka-research-swarm/wisdom/` 经验库与 `www/` 实验门户会被无损保留）。',
        '',
        '4. 向我汇报就绪结果：',
        '   告诉我刚刚装好的精确版本号与 Commit SHA、体检结果，并结合我当前正在使用的这个 AI 工具，给出 1 条「默认高交互共创档」和 1 条「autonomous 低交互挂机档」的开题启动示例命令。'
      ].join('\n'),

      en: [
        'Please install or upgrade Eureka Research Swarm (the zero-trust autonomous CS research multi-agent cluster) by executing these 4 steps and reporting clearly:',
        '',
        '1. Clone or fast-forward the official source into an isolated directory (do not touch uncommitted files in my current workspace):',
        '   If `<HOME>/.eureka-research-swarm-src` does not exist, run:',
        '   `git clone https://github.com/cxbrucewayen/antigravity-eureka-research-swarm.git ~/.eureka-research-swarm-src`',
        '   Otherwise run:',
        '   `git -C ~/.eureka-research-swarm-src pull --ff-only origin main`',
        '',
        '2. Read the live specification dynamically (never guess version details from stale training data):',
        '   Read `~/.eureka-research-swarm-src/plugin/plugin.json`, `README.md`, and `plugin/skills/eureka-research-swarm/SKILL.md`.',
        '',
        '3. Run multi-host installation & doctor verification:',
        '   Inside `~/.eureka-research-swarm-src`, run `node install.mjs` (and if I currently have a project workspace open, also run `node install.mjs --workspace "<current-workspace-path>"`), then run `node install.mjs --doctor` to verify every check passes `[PASS]` (`~/.eureka-research-swarm/wisdom/` and `www/` portals are preserved non-destructively).',
        '',
        '4. Report readiness tailored to my current host:',
        '   Show the installed version, Commit SHA, and doctor status, plus 1 copy-ready starter command for default `interactive` co-pilot mode and 1 for `autonomous` overnight mode in this exact CLI/IDE.'
      ].join('\n')
    },

    cliInstallCommands: {
      zh: [
        '# 1) 克隆或一键拉取最新官方源码（仅需 Node.js >= 20，零外部 npm 依赖）',
        'git clone https://github.com/cxbrucewayen/antigravity-eureka-research-swarm.git ~/.eureka-research-swarm-src || git -C ~/.eureka-research-swarm-src pull --ff-only origin main',
        '',
        '# 2) 自动扫描本机已装的 CLI 与 AI 编辑器一键配齐，并初始化持久化经验库与门户目录',
        'cd ~/.eureka-research-swarm-src && node install.mjs',
        '',
        '# 3) 运行全链路多端健康体检（验证钩子、会话唤醒、经验库与门户底座全部 [PASS]）',
        'node install.mjs --doctor'
      ].join('\n'),

      en: [
        '# 1) Clone or fast-forward official source (requires only Node.js >= 20, zero external npm packages)',
        'git clone https://github.com/cxbrucewayen/antigravity-eureka-research-swarm.git ~/.eureka-research-swarm-src || git -C ~/.eureka-research-swarm-src pull --ff-only origin main',
        '',
        '# 2) Auto-detect and configure all installed CLIs & IDEs + initialize persistent Wisdom & Portal hubs',
        'cd ~/.eureka-research-swarm-src && node install.mjs',
        '',
        '# 3) Verify multi-host hooks, session-sticky recall, Wisdom Hub & Portal health ([PASS])',
        'node install.mjs --doctor'
      ].join('\n')
    }
  };

  deepFreeze(DATA);

  if (typeof window !== 'undefined') {
    window.EUREKA_SHOWCASE_DATA = DATA;
  } else if (typeof globalThis !== 'undefined') {
    globalThis.EUREKA_SHOWCASE_DATA = DATA;
  }
})();
