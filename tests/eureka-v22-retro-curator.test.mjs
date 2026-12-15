import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, test } from 'node:test';
import {
  VALID_RETRO_MODES,
  atomicWriteJson,
  checkSwarmOwnership,
  isCuratorRole,
  readProjectConfig,
  validateProjectManifestObject,
} from '../plugin/hooks/lib-swarm-scope.mjs';
import {
  normalizeAgentTypeToRole,
  normalizeExplicitRoleEnv,
} from '../plugin/hooks/lib-hook-adapter.mjs';
import {
  assertUserGovernanceClear,
  registerActiveCliWorkerLease,
  unregisterActiveCliWorkerLease,
} from '../plugin/hooks/lib-decision-gate.mjs';
import {
  DOMAIN_MAP_MAX_LINES,
  MANIFEST_MAX_LINES,
  RETRO_REPORT_MAX_LINES,
  RETRO_REPORT_REL_PATH,
  SEED_METHODOLOGY_RULES,
  TOPIC_OVERVIEW_MAX_LINES,
  WORKER_INJECTION_MAX_LINES,
  applyRetro,
  assertSafeWisdomSlug,
  buildWorkerWisdomInjection,
  ensureWisdomInitialized,
  exportWisdomBundle,
  getRetroStatus,
  harvestSessionSignals,
  importWisdomBundle,
  inspectWisdomHealth,
  markRetroTurnYielded,
  normalizeIsoDate,
  promoteMethodologyToPlugin,
  proposeRetro,
  queryWisdom,
  renderWisdomTree,
  resolveWisdomDir,
  rollbackWisdom,
  sanitizeWisdomText,
  setRetroPolicy,
  validateRetroProposal,
  voteWisdom,
  writeRetroGovernanceSeal,
} from '../plugin/hooks/lib-retro-curator.mjs';
import { ROLE_SUFFIX_META } from '../scripts/host-adapters.mjs';
import { capturePreTurnSnapshot, verifyAndRollbackPostTurn } from '../plugin/hooks/lib-worktree-guard.mjs';
import {
  appendLedgerEntry,
  approveDecision,
  checkHumanDocs,
  evolutionChallenge,
  initProjectWorkspace,
  kickoffApprove,
  memoryLockBaselines,
  memoryRecordRound,
  requestOrRecordDecision,
} from '../plugin/hooks/research-ledger-cli.mjs';
import { evaluateStopContract } from '../plugin/hooks/stop-gate.mjs';
import {
  drainReactorPendingTurns,
  handlePostMessage,
  handleSwarmAction,
  handleSwarmWait,
} from '../plugin/hooks/swarm-mcp-server.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugin');
const SLUG = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).name;
const STOP_HOOK = path.join(PLUGIN_DIR, 'hooks', 'stop-gate.mjs');
const SWARM_MCP = path.join(PLUGIN_DIR, 'hooks', 'swarm-mcp-server.mjs');
const LEDGER_CLI = path.join(PLUGIN_DIR, 'hooks', 'research-ledger-cli.mjs');

// Strictly isolate both TCB stateRoot and EUREKA_WISDOM_DIR so tests NEVER touch user ~/.eureka-research-swarm/wisdom/
const STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'eureka-v22-state-'));
const DEFAULT_TEST_WISDOM_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'eureka-v22-wisdom-env-'));
process.env.SWARM_STATE_ROOT = STATE_DIR;
process.env.EUREKA_WISDOM_DIR = DEFAULT_TEST_WISDOM_DIR;
process.env.EUREKA_DISABLE_DETACHED_REACTOR = '1';
delete process.env.EUREKA_HOST_CLI;
delete process.env.EUREKA_SWARM_ROLE;
delete process.env.EUREKA_SWARM_WORKER_MODE;
delete process.env.EUREKA_SWARM_CWD;

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmTmp(dir) {
  if (!dir || !fs.existsSync(dir)) return;
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
}

after(() => {
  rmTmp(STATE_DIR);
  rmTmp(DEFAULT_TEST_WISDOM_DIR);
});

function isCode(expectedCode) {
  return (err) => {
    assert.equal(err?.code, expectedCode, `Expected error code "${expectedCode}", got "${err?.code}" (${err?.message})`);
    return true;
  };
}

function withEnv(vars, fn) {
  const prev = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function runNode(scriptPath, args, { input = '', env = {} } = {}) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    input,
    encoding: 'utf8',
    env: {
      ...process.env,
      PLUGIN_ROOT: PLUGIN_DIR,
      SWARM_STATE_ROOT: STATE_DIR,
      EUREKA_WISDOM_DIR: DEFAULT_TEST_WISDOM_DIR,
      EUREKA_MOCK_RUNNERS_JSON: '{}',
      ...env,
    },
    windowsHide: true,
  });
}

function runHook(scriptPath, args, payload, env = {}) {
  return runNode(scriptPath, args, { input: JSON.stringify(payload), env });
}

function readProject(tmp) {
  return readProjectConfig(tmp, SLUG).project;
}

function sampleKbOp(overrides = {}) {
  return {
    op: 'ADD',
    layer: 'knowledge-base',
    domain: 'ai-ml',
    topicFamily: 'kv-cache-quantization',
    category: 'verified-insights',
    title: '首尾锚点注意力分桶保护显著降低4比特量化困惑度损失',
    summary: '将前4个汇聚词元与最近窗口保留高精度，仅对中段历史键向量做按通道对称量化，在长上下文下几乎无损。',
    relationalSignature: '激活离群尖峰集中于汇聚位置 -> 全局统一量化步长被拉大失真 -> 冷热双车道分流隔离尖峰',
    validWhen: '上下文长度超过4096且首词元存在稳定注意力汇聚尖峰',
    invalidWhen: '极短句分类任务或全均匀线性注意力架构无汇聚现象时额外分桶无收益',
    ...overrides,
  };
}

test('T153. [v2.2 Wisdom Hub Security] resolveWisdomDir priority, symlink/ADS/traversal/prototype-pollution rejection, stale-PID wisdom.lock recovery, and sanitizeWisdomText redaction', () => {
  const tmpBase = makeTmpDir('eureka-t153-');
  const tmpHome = path.join(tmpBase, 'fake-home');
  const explicitWisdom = path.join(tmpBase, 'explicit-wisdom');
  const envWisdom = path.join(tmpBase, 'env-wisdom');
  fs.mkdirSync(tmpHome, { recursive: true });

  try {
    // 1. Priority: explicit wisdomDir -> EUREKA_WISDOM_DIR -> <homeDir>/.<slug>/wisdom
    withEnv({ EUREKA_WISDOM_DIR: envWisdom }, () => {
      assert.equal(resolveWisdomDir({ wisdomDir: explicitWisdom, homeDir: tmpHome, slug: SLUG }), path.resolve(explicitWisdom));
      assert.equal(resolveWisdomDir({ homeDir: tmpHome, slug: SLUG }), path.resolve(envWisdom));
    });
    withEnv({ EUREKA_WISDOM_DIR: undefined }, () => {
      assert.equal(
        resolveWisdomDir({ homeDir: tmpHome, slug: SLUG }),
        path.join(path.resolve(tmpHome), `.${SLUG}`, 'wisdom')
      );
    });

    // 2. Reject `..` traversal and Windows ADS `:` stream syntax
    assert.throws(() => resolveWisdomDir({ wisdomDir: `${explicitWisdom}/../escape` }), isCode('UNSAFE_WISDOM_PATH'));
    assert.throws(() => resolveWisdomDir({ wisdomDir: `${explicitWisdom}:hidden_stream` }), isCode('UNSAFE_WISDOM_PATH'));

    // 3. Reject symlinks/junctions on wisdomDir
    const realTarget = path.join(tmpBase, 'real-dir');
    const linkTarget = path.join(tmpBase, 'linked-wisdom');
    fs.mkdirSync(realTarget, { recursive: true });
    let createdLink = false;
    try {
      fs.symlinkSync(realTarget, linkTarget, process.platform === 'win32' ? 'junction' : 'dir');
      createdLink = true;
    } catch {
      createdLink = false;
    }
    if (createdLink) {
      assert.throws(() => resolveWisdomDir({ wisdomDir: linkTarget }), isCode('SYMLINK_FORBIDDEN_IN_WISDOM'));
    }

    // 4. Reject prototype-pollution own properties in proposal JSON
    ensureWisdomInitialized({ wisdomDir: explicitWisdom, nowDate: '2026-12-01' });
    const polluted = JSON.parse('{"ops":[{"op":"ADD","__proto__":{"polluted":true}}]}');
    assert.throws(
      () => validateRetroProposal({ proposal: polluted, wisdomDir: explicitWisdom }),
      isCode('PROTOTYPE_POLLUTION_KEY_REJECTED')
    );

    // 5. Stale dead-PID `wisdom.lock` automatic recovery
    const lockDir = path.join(explicitWisdom, 'wisdom.lock');
    fs.mkdirSync(lockDir, { recursive: true });
    fs.writeFileSync(path.join(lockDir, 'owner.json'), JSON.stringify({ pid: 99999999, ts: Date.now() - 1000 }), 'utf8');
    const voteRes = voteWisdom({ wisdomDir: explicitWisdom, id: 'M-01', vote: 'up', nowDate: '2026-12-02' });
    assert.equal(voteRes.ok, true);
    assert.equal(fs.existsSync(lockDir), false, 'stale wisdom.lock must be recovered and cleaned up');

    // 6. sanitizeWisdomText strips Windows/macOS/Linux personal home paths and secret tokens
    const dirty = [
      '日志位于 C:\\Users\\alice_dev\\project\\run.log 与 /Users/bob.research/exp/out.json 和 /home/charlie99/work',
      '密钥 sk-proj-1234567890abcdefABCDEF ghp_abcdefghijklmnopqrstuvwxyz123456 AKIA1234567890ABCDEF',
    ].join(' | ');
    const cleaned = sanitizeWisdomText(dirty);
    assert.equal(cleaned.includes('alice_dev'), false);
    assert.equal(cleaned.includes('bob.research'), false);
    assert.equal(cleaned.includes('charlie99'), false);
    assert.match(cleaned, /~\\project\\run\.log|~\/project\/run\.log/);
    assert.equal(cleaned.includes('sk-proj-'), false);
    assert.equal(cleaned.includes('ghp_'), false);
    assert.equal(cleaned.includes('AKIA1234'), false);
    assert.match(cleaned, /\[REDACTED\]/);
  } finally {
    rmTmp(tmpBase);
  }
});

test('T154. [v2.2 Out-of-the-Box Seeds & Health] ensureWisdomInitialized seeds 18 plain-Chinese rules (M-01..M-18, 3 per axis across 6 files) with dual timestamps, 6 slots, MANIFEST <=60L, and inspectWisdomHealth passes', () => {
  const wisdomDir = makeTmpDir('eureka-t154-wisdom-');
  try {
    const init1 = ensureWisdomInitialized({ wisdomDir, slug: SLUG, nowDate: '2026-06-01' });
    assert.equal(init1.ok, true);
    assert.equal(init1.createdFresh, true);
    assert.equal(init1.generation, 'gen-001');
    assert.equal(init1.methodologyCount, 18);
    assert.equal(init1.cardCount, 0);
    assert.equal(SEED_METHODOLOGY_RULES.length, 18);

    // Idempotent second call never clobbers
    const init2 = ensureWisdomInitialized({ wisdomDir, slug: SLUG, nowDate: '2026-06-15' });
    assert.equal(init2.createdFresh, false);
    assert.equal(init2.createdAt, '2026-06-01');

    const idx = JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8'));
    assert.equal(idx.schemaVersion, 1);
    assert.equal(idx.freshnessDays, 180);
    assert.equal(idx.methodology.length, 18);

    const axisCounts = new Map();
    for (let i = 1; i <= 18; i++) {
      const expectedId = `M-${String(i).padStart(2, '0')}`;
      const rule = idx.methodology.find((m) => m.id === expectedId);
      assert.ok(rule, `Missing seed rule ${expectedId}`);
      assert.equal(rule.createdAt, '2026-06-01');
      assert.equal(rule.updatedAt, '2026-06-01');
      assert.ok(Array.isArray(rule.triggers) && rule.triggers.length >= 1);
      assert.ok(rule.coreAction.length >= 15);
      assert.ok(rule.sharpQuestion.length >= 10);
      assert.ok(rule.quickProbe.length >= 10);
      assert.ok(rule.antiDogma.length >= 10);
      assert.deepEqual(rule.utility, { seed: true, upvotes: 0, downvotes: 0, verifiedTopicsCount: 0 });
      assert.equal(rule.netScore, 0);
      axisCounts.set(rule.axis, (axisCounts.get(rule.axis) || 0) + 1);
    }
    assert.equal(axisCounts.size, 6);
    for (const [, count] of axisCounts) {
      assert.equal(count, 3, 'Each of the 6 methodology axes must have 3 out-of-the-box seeds');
    }

    const manifestLines = fs.readFileSync(path.join(wisdomDir, 'MANIFEST.md'), 'utf8').trimEnd().split(/\r?\n/);
    assert.ok(manifestLines.length <= MANIFEST_MAX_LINES, `MANIFEST.md has ${manifestLines.length} lines (>60)`);

    const health = inspectWisdomHealth({ wisdomDir, slug: SLUG, nowDate: '2026-06-02' });
    assert.equal(health.ok, true, health.issues.join('; '));
    assert.equal(health.healthy, true);
    assert.equal(health.ready, true);
    assert.equal(health.methodologyCount, 18);
  } finally {
    rmTmp(wisdomDir);
  }
});

test('T155. [v2.2 Layer-1 Guards] TASK_SPECIFIC_DEMOTE_TO_KB rejects dataset/framework/path specifics in Layer 1, and <=6/axis capacity enforces AXIS_CAPACITY_EXCEEDED unless paired with DELETE or lower-netScore auto-eviction', () => {
  const wisdomDir = makeTmpDir('eureka-t155-wisdom-');
  const ws = makeTmpDir('eureka-t155-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-07-01' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // 1. Dataset, library/version, and file-path terms in Layer-1 are rejected with TASK_SPECIFIC_DEMOTE_TO_KB
    for (const badText of [
      '在 CIFAR-10 和 GSM8K 数据集上先做5分钟学习率预热',
      '升级 PyTorch 2.4 与 FlashAttention 内核避免显存碎片',
      '优先检查 src/trainer/loop.py 中的梯度裁剪顺序',
    ]) {
      assert.throws(
        () =>
          validateRetroProposal({
            wisdomDir,
            proposal: {
              ops: [
                {
                  op: 'ADD',
                  layer: 'methodology',
                  axis: '01-see-big-from-small',
                  title: badText,
                  coreAction: badText,
                },
              ],
            },
          }),
        isCode('TASK_SPECIFIC_DEMOTE_TO_KB'),
        badText
      );
    }

    // 2. Fill axis 01 from 3 rules up to full capacity (6 rules)
    const addThree = [1, 2, 3].map((n) => ({
      op: 'ADD',
      layer: 'methodology',
      axis: '01-see-big-from-small',
      title: `通用缩微排障铁律扩展第${n}条先拆单变量看主效应`,
      coreAction: `每次只拨动一个核心控制旋钮在缩微样本上核对单调趋势第${n}步，确认因果干净再组合。`,
    }));
    proposeRetro({ cwd: ws, wisdomDir, proposal: { ops: addThree }, nowDate: '2026-07-02' });
    const appRes = applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-07-02' });
    assert.equal(appRes.methodologyCount, 21);

    // 3. 7th rule on full axis fails with AXIS_CAPACITY_EXCEEDED when all existing rules have netScore >= 0
    assert.throws(
      () =>
        validateRetroProposal({
          wisdomDir,
          proposal: {
            ops: [
              {
                op: 'ADD',
                layer: 'methodology',
                axis: '01-see-big-from-small',
                title: '第七条无法硬塞进已满维度的方法论',
                coreAction: '不淘汰旧规则直接往满额维度硬塞新条必须报错拦截。',
              },
            ],
          },
        }),
      isCode('AXIS_CAPACITY_EXCEEDED')
    );

    // 4. Pairing DELETE + ADD on full axis succeeds cleanly
    const paired = validateRetroProposal({
      wisdomDir,
      proposal: {
        ops: [
          { op: 'DELETE', layer: 'methodology', id: 'M-19', reason: '与新提炼准则合并置换' },
          {
            op: 'ADD',
            layer: 'methodology',
            axis: '01-see-big-from-small',
            title: '配对淘汰旧条后补入的精炼微测试准则',
            coreAction: '先淘汰同维度冗余旧条再写入更高概括度的新准则保持总容量恒定六条。',
          },
        ],
      },
    });
    assert.equal(paired.ok, true);

    // 5. Downvoting M-20 to netScore = -1 allows auto-evicting lowest netScore rule into deprecated.jsonl!
    voteWisdom({ wisdomDir, id: 'M-20', vote: 'down', note: '实测过于琐碎', nowDate: '2026-07-03' });
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-07-03',
      proposal: {
        ops: [
          {
            op: 'ADD',
            layer: 'methodology',
            axis: '01-see-big-from-small',
            title: '自动挤出负分旧规则的新提炼微测试铁律',
            coreAction: '当维度满六条但存在负效用分旧规则时，自动把最低分旧条移入废弃账本并腾位入库。',
          },
        ],
      },
    });
    const evictApply = applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-07-03' });
    assert.equal(evictApply.methodologyCount, 21, 'Axis stays bounded at 6 rules (total 21)');
    const depRaw = fs.readFileSync(path.join(wisdomDir, 'deprecated.jsonl'), 'utf8');
    assert.match(depRaw, /M-20/);
    assert.match(depRaw, /AUTO_EVICTED_LOWEST_NET_SCORE/);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T156. [v2.2 Layer-2 Pyramid & Locks] 4-level summary pyramid line budgets, topic-family alias/Jaccard folder merging, MISSING_PRECONDITION_LOCK, and 3-way MISSING_PITFALL_TAXONOMY', () => {
  const wisdomDir = makeTmpDir('eureka-t156-wisdom-');
  const ws = makeTmpDir('eureka-t156-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-08-01' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // 1. Missing validWhen / invalidWhen throws MISSING_PRECONDITION_LOCK
    assert.throws(
      () =>
        validateRetroProposal({
          wisdomDir,
          proposal: { ops: [sampleKbOp({ validWhen: '', invalidWhen: '' })] },
        }),
      isCode('MISSING_PRECONDITION_LOCK')
    );

    // 2. pitfalls-and-dead-ends without 3-way failureCategory throws MISSING_PITFALL_TAXONOMY
    assert.throws(
      () =>
        validateRetroProposal({
          wisdomDir,
          proposal: {
            ops: [
              sampleKbOp({
                category: 'pitfalls-and-dead-ends',
                failureCategory: '',
                title: '直接全通道共享单一缩放因子导致长文本崩溃',
              }),
            ],
          },
        }),
      isCode('MISSING_PITFALL_TAXONOMY')
    );

    // 3. Apply foundations + verified-insights + pitfalls-and-dead-ends; verify same-topic Jaccard folder merge!
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-08-02',
      proposal: {
        ops: [
          sampleKbOp({
            category: 'foundations',
            topicFamily: 'kv-cache-quantization',
            title: '键值缓存显存占用随序列与批大小线性膨胀主因',
            summary: '解码阶段历史键向量在少量固定通道上持续出现超过均值二十倍的离群幅值。',
          }),
          sampleKbOp({
            category: 'verified-insights',
            // Slightly different phrasing of the same topic family -> must auto-merge into `kv-cache-quantization/`!
            topicFamily: 'KV Cache Quantization Compression',
            title: '首尾锚点保护配合按通道分桶量化实现近无损四比特压缩',
            summary: '保留前4个汇聚位置高精度并对历史键按通道量化，长文本吞吐提升2.3倍且困惑度恶化小于0.05。',
          }),
          sampleKbOp({
            category: 'pitfalls-and-dead-ends',
            topicFamily: 'kv-cache-quantization',
            failureCategory: 'DATA_OR_EVAL_TRAP',
            title: '仅用短句平均困惑度评测长上下文缓存压缩会严重漏检大海捞针退化',
            summary: '短窗口平均困惑度对远距离精确检索失效极不敏感，必须补做跨位置精确召回压测。',
          }),
        ],
      },
    });
    const applied = applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-08-02' });
    assert.equal(applied.cardCount, 3);

    const famDir = path.join(wisdomDir, '02-knowledge-base', 'ai-ml', 'kv-cache-quantization');
    assert.equal(fs.existsSync(famDir), true, 'Topic family folder must exist');
    const aiMlSubdirs = fs
      .readdirSync(path.join(wisdomDir, '02-knowledge-base', 'ai-ml'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    assert.deepEqual(aiMlSubdirs, ['kv-cache-quantization'], 'Variant topic naming must merge into existing topic family folder');

    const manifestLines = fs.readFileSync(path.join(wisdomDir, 'MANIFEST.md'), 'utf8').trimEnd().split(/\r?\n/);
    const domainMapLines = fs
      .readFileSync(path.join(wisdomDir, '02-knowledge-base', 'ai-ml', '_domain-map.md'), 'utf8')
      .trimEnd()
      .split(/\r?\n/);
    const overviewText = fs.readFileSync(path.join(famDir, '_overview.md'), 'utf8');
    const overviewLines = overviewText.trimEnd().split(/\r?\n/);
    const pitfallMd = fs.readFileSync(path.join(famDir, 'pitfalls-and-dead-ends.md'), 'utf8');

    assert.ok(manifestLines.length <= MANIFEST_MAX_LINES);
    assert.ok(domainMapLines.length <= DOMAIN_MAP_MAX_LINES);
    assert.ok(overviewLines.length <= TOPIC_OVERVIEW_MAX_LINES);
    assert.match(overviewText, /创建时间.*2026-08-02/);
    assert.match(overviewText, /更新时间.*2026-08-02/);
    assert.match(pitfallMd, /\[数据\/评测陷阱\]/);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T157. [v2.2 Deduplication & Contradiction Supersede] Jaccard >= 0.62 throws DUPLICATE_KB_ENTRY_MUST_MERGE naming existing KB-xxxx, UPDATE increments verifiedCount, and SUPERSEDE/DELETE retires contradicted cards into deprecated.jsonl', () => {
  const wisdomDir = makeTmpDir('eureka-t157-wisdom-');
  const ws = makeTmpDir('eureka-t157-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-08-10' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-08-10', proposal: { ops: [sampleKbOp()] } });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-08-10' });

    // 1. Near-duplicate ADD in same (domain, topicFamily, category) rejected with DUPLICATE_KB_ENTRY_MUST_MERGE + KB-0001
    assert.throws(
      () =>
        validateRetroProposal({
          wisdomDir,
          proposal: {
            ops: [
              sampleKbOp({
                title: '首尾锚点注意力分桶保护显著降低4比特量化困惑度损失实测',
                summary: '将前4个汇聚词元与最近窗口保留高精度，仅对中段历史键向量做按通道对称量化，在长上下文下几乎无损。',
              }),
            ],
          },
        }),
      (err) => {
        assert.equal(err.code, 'DUPLICATE_KB_ENTRY_MUST_MERGE');
        assert.equal(err.existingId, 'KB-0001');
        assert.match(err.message, /KB-0001/);
        return true;
      }
    );

    // 2. UPDATE merges summary, preserves createdAt, refreshes updatedAt, and increments verifiedCount
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-08-25',
      proposal: {
        ops: [
          {
            op: 'UPDATE',
            layer: 'knowledge-base',
            id: 'KB-0001',
            summary: '保留前4个汇聚词元与最近64词元窗口高精度并对中段按通道量化，在32K至128K多基准复核依然无损。',
          },
        ],
      },
    });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-08-25' });
    let idx = JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8'));
    assert.equal(idx.cards[0].id, 'KB-0001');
    assert.equal(idx.cards[0].createdAt, '2026-08-10');
    assert.equal(idx.cards[0].updatedAt, '2026-08-25');
    assert.equal(idx.cards[0].verifiedCount, 2);

    // 3. Add a linked card KB-0002, then SUPERSEDE KB-0001 -> KB-0003 and verify deprecated.jsonl + broken link removal!
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-08-26',
      proposal: {
        ops: [
          sampleKbOp({
            category: 'foundations',
            title: '跨层注意力头汇聚强度呈幂律分化',
            summary: '底层注意力分布较均匀而中高层仅少数头承担全局汇聚锚点职责。',
            links: { relatedCards: ['KB-0001'], isomorphicCards: [] },
          }),
        ],
      },
    });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-08-26' });

    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-09-01',
      proposal: {
        ops: [
          sampleKbOp({
            op: 'SUPERSEDE',
            supersedes: 'KB-0001',
            reason: '多轮动态滑动推理下固定前4位在大规模代码续写上出现局部漂移，改用动态高范数锚点选择更稳',
            title: '动态高范数锚点选择替代固定首词元窗口实现稳定长程量化',
            summary: '在线跟踪键向量通道最大范数动态保留前1%异常词元高精度，消除代码续写场景下的首词元假设失效。',
          }),
        ],
      },
    });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-09-01' });

    idx = JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8'));
    assert.equal(idx.cards.some((c) => c.id === 'KB-0001'), false, 'Superseded KB-0001 must leave active index');
    const kb2 = idx.cards.find((c) => c.id === 'KB-0002');
    assert.equal(kb2.links.relatedCards.includes('KB-0001'), false, 'Broken link to retired KB-0001 must be stripped');

    const depRecords = fs
      .readFileSync(path.join(wisdomDir, 'deprecated.jsonl'), 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((l) => JSON.parse(l));
    const kb1Dep = depRecords.find((d) => d.id === 'KB-0001');
    assert.ok(kb1Dep);
    assert.equal(kb1Dep.supersededBy, 'KB-0003');
    assert.match(kb1Dep.reason, /动态高范数/);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T158. [v2.2 Zettelkasten Back-Links & <5ms Search] Reciprocal isomorphicCards/relatedCards back-links, <5ms warm indexed queryWisdom, and --transfer cross-domain structural discovery', () => {
  const wisdomDir = makeTmpDir('eureka-t158-wisdom-');
  const ws = makeTmpDir('eureka-t158-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-09-10' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // Seed Card A in systems-net, then Card B in ai-ml linking isomorphicCards: ['KB-0001']
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-09-10',
      proposal: {
        ops: [
          {
            op: 'ADD',
            layer: 'knowledge-base',
            domain: 'systems-net',
            topicFamily: 'tail-latency-cache',
            category: 'verified-insights',
            title: '重尾突发流量下小容量绕行缓冲隔离大象流防阻塞',
            summary: '用轻量高命中快表服务95%老鼠流，将5%突发大象流分流到独立顺序环形缓冲消除队头阻塞。',
            relationalSignature: '少数极端长尾重负载样本 -> 全局共享队列或步长被拖垮 -> 快慢双车道分流隔离异常尖峰',
            validWhen: '请求大小或响应耗时呈明显帕累托偏态分布且队头阻塞占尾延迟主因',
            invalidWhen: '所有请求体积均匀且分流判别开销接近实际服务耗时',
          },
          sampleKbOp({
            links: { relatedCards: [], isomorphicCards: ['KB-0001'] },
            relationalSignature: '少数极端长尾重负载样本 -> 全局共享量化步长被拖垮 -> 快慢双车道分流隔离异常尖峰',
          }),
        ],
      },
    });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-09-10' });

    // 1. Verify automatic reciprocal Zettelkasten back-link on KB-0001 -> KB-0002 in BOTH index.json and Markdown!
    const idx = JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8'));
    const cardSys = idx.cards.find((c) => c.id === 'KB-0001');
    const cardAi = idx.cards.find((c) => c.id === 'KB-0002');
    assert.deepEqual(cardAi.links.isomorphicCards, ['KB-0001']);
    assert.deepEqual(cardSys.links.isomorphicCards, ['KB-0002'], 'Reciprocal back-link must be auto-added on Card A');
    const sysMd = fs.readFileSync(
      path.join(wisdomDir, '02-knowledge-base', 'systems-net', 'tail-latency-cache', 'verified-insights.md'),
      'utf8'
    );
    assert.match(sysMd, /跨界同构：`KB-0002`/);

    // 2. Warm in-memory `mtimeMs` cache once, then assert `<5ms` indexed search latency!
    queryWisdom({ wisdomDir, domain: 'ai-ml', query: '按通道对称量化', nowDate: '2026-09-12' });
    const t0 = performance.now();
    const normalRes = queryWisdom({
      wisdomDir,
      domain: 'ai-ml',
      topicFamily: 'kv-cache-quantization',
      query: '量化离群尖峰分桶',
      nowDate: '2026-09-12',
    });
    const wallMs = performance.now() - t0;
    // gstack-timing-ok: <5ms SLA contract for warm indexed queryWisdom
    assert.ok(wallMs < 5 && normalRes.elapsedMs < 5, `Expected warm queryWisdom < 5ms, took ${wallMs.toFixed(2)}ms`);
    assert.equal(normalRes.cardMatches[0].id, 'KB-0002');

    // 3. Cross-domain `--transfer` from `ai-ml` discovers `systems-net` isomorphic card KB-0001 & excludes same-domain ai-ml!
    const transferRes = queryWisdom({
      wisdomDir,
      domain: 'ai-ml',
      topicFamily: 'kv-cache-quantization',
      query: '长尾重负载 快慢双车道分流',
      transfer: true,
      nowDate: '2026-09-12',
    });
    assert.equal(transferRes.transfer, true);
    assert.ok(transferRes.cardMatches.length >= 1);
    assert.equal(transferRes.cardMatches[0].id, 'KB-0001');
    assert.equal(transferRes.cardMatches[0].domain, 'systems-net');
    assert.equal(transferRes.cardMatches.some((c) => c.domain === 'ai-ml'), false);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T159. [v2.2 >180d Staleness Banner & Renewal] Cards with updatedAt > 180d emit [⏳ 陈旧待复验] in queryWisdom & <=42-line worker injection, and retro vote --vote up|renew refreshes updatedAt', () => {
  const wisdomDir = makeTmpDir('eureka-t159-wisdom-');
  const ws = makeTmpDir('eureka-t159-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-01-01' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-01-10', proposal: { ops: [sampleKbOp()] } });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-01-10' });

    // Query 200 days later (`2026-07-30` > 180 days since `2026-01-10`)
    const staleQuery = queryWisdom({
      wisdomDir,
      domain: 'ai-ml',
      topicFamily: 'kv-cache-quantization',
      nowDate: '2026-07-30',
    });
    assert.equal(staleQuery.cardMatches[0].isStale, true);
    assert.ok(staleQuery.cardMatches[0].ageDays > 180);
    assert.match(staleQuery.formatted, /\[⏳ 陈旧待复验：上次更新于 2026-01-10（距今 \d+ 天）/);

    const digestStale = buildWorkerWisdomInjection({
      wisdomDir,
      role: 'res-specialist',
      phase: 'P2',
      csDomain: 'ai-ml',
      topicTitle: 'kv-cache-quantization',
      nowDate: '2026-07-30',
    });
    const digestLines = digestStale.split('\n');
    assert.ok(digestLines.length <= WORKER_INJECTION_MAX_LINES, `Worker digest exceeded 42 lines (${digestLines.length})`);
    assert.match(digestStale, /⏳ 陈旧待复验/);

    // `retro vote --id KB-0001 --vote renew` refreshes `updatedAt` to `2026-07-30` while preserving `createdAt: 2026-01-10`!
    const renewed = voteWisdom({
      wisdomDir,
      id: 'KB-0001',
      vote: 'renew',
      topicId: 'T2',
      note: '已在最新开源框架与硬件复核依然成立',
      nowDate: '2026-07-30',
    });
    assert.equal(renewed.createdAt, '2026-01-10');
    assert.equal(renewed.updatedAt, '2026-07-30');

    const freshQuery = queryWisdom({
      wisdomDir,
      domain: 'ai-ml',
      topicFamily: 'kv-cache-quantization',
      nowDate: '2026-07-31',
    });
    assert.equal(freshQuery.cardMatches[0].isStale, false);
    assert.equal(freshQuery.formatted.includes('⏳ 陈旧待复验'), false);

    const utilLedger = fs
      .readFileSync(path.join(wisdomDir, 'utility-ledger.jsonl'), 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((l) => JSON.parse(l));
    assert.equal(utilLedger.some((u) => u.id === 'KB-0001' && u.action === 'RENEW'), true);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T160. [v2.2 Contrastive Harvester] harvestSessionSignals extracts Pair A (kickoffNote + user decision choices) and Pair B (breakthrough vs dead-end/challenged rounds, reviews, repro reports) sanitized to retro-harvest.json', () => {
  const ws = makeTmpDir('eureka-t160-ws-');
  try {
    initProjectWorkspace({
      cwd: ws,
      mode: 'greenfield',
      csDomain: 'systems-net',
      interactionMode: 'interactive',
      requireKickoff: true,
    });
    fs.writeFileSync(path.join(ws, 'work', 'PORTFOLIO.md'), '# 开题总览\n- 聚焦零拷贝环形队列延迟优化。\n', 'utf8');
    kickoffApprove({
      cwd: ws,
      note: '优先极简无锁确定性方案，路径 C:\\Users\\secret_user\\repo 与 token sk-ant-secret1234567890abcdef',
    });

    const dec = requestOrRecordDecision({
      cwd: ws,
      kind: 'TACTICAL_PIVOT',
      topicId: 'T1',
      title: '切换批处理唤醒阈值',
      originalPlan: '每次入队都系统调用唤醒消费者',
      finding: '系统调用上下文切换占掉78%尾延迟',
    });
    approveDecision({ cwd: ws, id: dec.decisionId, choice: 'A', note: '同意改用自适应空队列单次唤醒' });

    memoryLockBaselines({
      cwd: ws,
      topic: 'T1',
      primaryMetricKey: 'qps',
      baselines: [
        {
          slug: 'sota-ring',
          name: 'SOTA Ring',
          role: 'open-sota',
          repoUrl: 'https://github.com/org/sota-ring',
          commit: 'abcdef1',
          metrics: { qps: 100 },
        },
      ],
    });

    // Record a failed round in ledger + review + repro report
    appendLedgerEntry({
      cwd: ws,
      entryId: 'E-FAIL-1',
      round: 1,
      csDomain: 'systems-net',
      hypothesis: '全局自旋锁忙等',
      atomicChange: 'spinlock',
      metrics: { qps: 82 },
      outcomeType: 'NEGATIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'PRUNE',
      selectionRationale: '多核争用导致缓存行抖动退化',
    });
    appendLedgerEntry({
      cwd: ws,
      entryId: 'E-WIN-2',
      round: 2,
      csDomain: 'systems-net',
      hypothesis: '自适应水位线单次唤醒无锁批提交',
      atomicChange: 'watermark-batch',
      metrics: { qps: 145 },
      outcomeType: 'POSITIVE',
      reviewVerdict: 'PASS',
      evolveDecision: 'KEEP',
    });
    fs.writeFileSync(path.join(ws, 'work', 'reviews', 'r02-review.md'), 'VERDICT: PASS — 等核数公平吞吐提升45%\n', 'utf8');
    fs.writeFileSync(path.join(ws, 'work', 'repro-reports', 'r02-repro.md'), 'REPRO_VERDICT: REPRODUCIBLE\n', 'utf8');

    const res = harvestSessionSignals({ cwd: ws, topicId: 'T1' });
    assert.equal(res.ok, true);
    assert.equal(fs.existsSync(res.harvestPath), true);
    assert.equal(res.harvest.csDomain, 'systems-net');
    assert.equal(res.harvest.contrastivePairA.userDecisionCount, 1);
    assert.match(res.harvest.contrastivePairA.kickoffNote, /优先极简无锁确定性方案/);
    assert.equal(res.harvest.contrastivePairA.kickoffNote.includes('secret_user'), false);
    assert.equal(res.harvest.contrastivePairA.kickoffNote.includes('sk-ant-'), false);
    assert.ok(res.harvest.contrastivePairB.failedOrDeadEndRounds.length >= 1);
    assert.ok(res.harvest.contrastivePairB.breakthroughRounds.length >= 1);
    assert.equal(res.harvest.contrastivePairB.reviews.length, 1);
    assert.equal(res.harvest.contrastivePairB.reproReports.length, 1);
  } finally {
    rmTmp(ws);
  }
});

test('T161. [v2.2 Curator Zero-Trust Ownership & Stop Gate] isCuratorRole BUILT_IN_INVARIANTS allow work/plan/** + memory/retro-* only, doc check enforces <=55L zero-jargon RETRO_REPORT.md, and stop-gate enforces CURATOR_STATUS', () => {
  const wisdomDir = makeTmpDir('eureka-t161-wisdom-');
  const ws = makeTmpDir('eureka-t161-ws-');
  try {
    assert.equal(VALID_RETRO_MODES.has('manual') && VALID_RETRO_MODES.has('auto') && VALID_RETRO_MODES.has('off'), true);
    assert.equal(isCuratorRole('res-curator', 'res-curator'), true);
    assert.equal(isCuratorRole('res-curator-1', 'res-curator'), true);

    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-10-01' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // 1. Hard Kernel Invariants for @res-curator
    assert.equal(
      checkSwarmOwnership({ cwd: ws, filePath: 'work/plan/RETRO_REPORT.md', explicitRole: 'res-curator' }).allowed,
      true
    );
    assert.equal(
      checkSwarmOwnership({
        cwd: ws,
        filePath: `.${SLUG}/memory/retro-harvest.json`,
        explicitRole: 'res-curator',
      }).allowed,
      true
    );
    for (const forbidden of [
      'work/deliverables/final.md',
      'work/drafts/paper.md',
      'work/topics/T1/TOPIC.md',
      'work/baselines/sota/run.py',
      'work/framework/evaluator/eval.py',
      'work/reviews/r1.md',
      'work/repro-reports/repro.md',
      `.${SLUG}/memory/retro-history.jsonl`,
      `.${SLUG}/project.json`,
    ]) {
      const check = checkSwarmOwnership({ cwd: ws, filePath: forbidden, explicitRole: 'res-curator' });
      assert.equal(check.allowed, false, `Expected @res-curator to be blocked on "${forbidden}"`);
    }

    // 2. Stop gate blocks `eureka-research-swarm-curator` when CURATOR_STATUS or RETRO_REPORT.md is missing
    const stopMissing = runHook(STOP_HOOK, ['--host', 'claude'], {
      cwd: ws,
      hook_event_name: 'SubagentStop',
      session_id: 'cur-1',
      agent_type: `${SLUG}-curator`,
      last_assistant_message: '我已经整理完本轮经验。',
    });
    assert.match(stopMissing.stdout, /DELIVERY_CONTRACT_UNMET/);
    assert.match(stopMissing.stdout, /CURATOR_STATUS/);

    const stopHallucinated = runHook(STOP_HOOK, ['--host', 'claude'], {
      cwd: ws,
      hook_event_name: 'SubagentStop',
      session_id: 'cur-2',
      agent_type: `${SLUG}-curator`,
      last_assistant_message: 'CURATOR_STATUS: PROPOSED',
    });
    assert.match(stopHallucinated.stdout, /RETRO_REPORT\.md/);

    // 3. Valid `proposeRetro` produces <=55-line zero-jargon RETRO_REPORT.md passing both `doc check` and `stop-gate.mjs`
    const prop = proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-10-01', proposal: { ops: [sampleKbOp()] } });
    const reportLines = prop.retroReport.trimEnd().split(/\r?\n/);
    assert.ok(reportLines.length <= RETRO_REPORT_MAX_LINES);
    const docOk = checkHumanDocs({ cwd: ws, requireTopicDoc: false, requireRetroReport: true });
    assert.equal(docOk.ok, true, JSON.stringify(docOk.violations));

    const stopPass = runHook(STOP_HOOK, ['--host', 'claude'], {
      cwd: ws,
      hook_event_name: 'SubagentStop',
      session_id: 'cur-3',
      agent_type: `${SLUG}-curator`,
      last_assistant_message: '已完成复盘提案并生成报告。 CURATOR_STATUS: PROPOSED',
    });
    assert.equal(stopPass.stdout.trim(), '');

    // 4. Corrupting RETRO_REPORT.md with >55 lines or internal camelCase jargon fails `doc check` and `stop-gate.mjs`
    fs.writeFileSync(
      path.join(ws, 'work', 'plan', 'RETRO_REPORT.md'),
      '# 违规报告\n- 暴露内部字段 pendingRetroApproval 与 relationalSignature\n' + '行\n'.repeat(60),
      'utf8'
    );
    const docBad = checkHumanDocs({ cwd: ws, requireTopicDoc: false, requireRetroReport: true });
    assert.equal(docBad.ok, false);
    assert.equal(docBad.violations.some((v) => v.rule === 'MAX_LINES_EXCEEDED'), true);
    assert.equal(docBad.violations.some((v) => v.rule === 'MACHINE_JARGON_FORBIDDEN'), true);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T162. [v2.2 Manual Mode Turn-Yield Anti-Self-Approval] interactive -> manual default, SELF_APPROVAL_SAME_TURN_BLOCKED, MANUAL_RETRO_APPROVAL_REQUIRED, FORBIDDEN_WORKER_GOVERNANCE_APPROVAL, fake Stop spoof rejection, and real host Stop certification', () => {
  const wisdomDir = makeTmpDir('eureka-t162-wisdom-');
  const wsAuto = makeTmpDir('eureka-t162-auto-');
  const wsManual = makeTmpDir('eureka-t162-manual-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-10-05' });

    // 1. project-init auto-defaults: autonomous -> auto, interactive -> manual
    const pAuto = initProjectWorkspace({ cwd: wsAuto, mode: 'greenfield', interactionMode: 'autonomous' });
    assert.equal(pAuto.retroMode, 'auto');
    assert.equal(pAuto.project.pendingRetroApproval, null);

    const pMan = initProjectWorkspace({ cwd: wsManual, mode: 'greenfield', interactionMode: 'interactive' });
    assert.equal(pMan.retroMode, 'manual');
    assert.equal(validateProjectManifestObject(pMan.project, 'project.json', SLUG).ok, true);

    // 2. proposeRetro in manual mode locks `pendingRetroApproval` with `awaitingTurnYield: true`
    const prop = proposeRetro({ cwd: wsManual, wisdomDir, nowDate: '2026-10-05', proposal: { ops: [sampleKbOp()] } });
    assert.equal(prop.locked, true);
    assert.equal(prop.retroApprovalRequired, true);
    assert.equal(readProject(wsManual).pendingRetroApproval.awaitingTurnYield, true);

    // 3. Execution writes are blocked while pendingRetroApproval is active
    const writeBlocked = checkSwarmOwnership({
      cwd: wsManual,
      filePath: 'work/topics/T1/methods/r01/model.py',
      explicitRole: 'res-specialist',
    });
    assert.equal(writeBlocked.allowed, false);
    assert.equal(writeBlocked.code, 'RETRO_APPROVAL_REQUIRED');

    // 4. Same-turn self-approval, `--auto` bypass, same-turn policy switch, and worker role approval are ALL blocked!
    assert.throws(() => applyRetro({ cwd: wsManual, wisdomDir, choice: 'A' }), isCode('SELF_APPROVAL_SAME_TURN_BLOCKED'));
    assert.throws(() => applyRetro({ cwd: wsManual, wisdomDir, auto: true }), isCode('MANUAL_RETRO_APPROVAL_REQUIRED'));
    assert.throws(() => setRetroPolicy({ cwd: wsManual, mode: 'auto' }), isCode('SELF_APPROVAL_SAME_TURN_BLOCKED'));
    withEnv({ EUREKA_SWARM_ROLE: 'res-curator' }, () => {
      assert.throws(() => applyRetro({ cwd: wsManual, wisdomDir, choice: 'A' }), isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL'));
    });

    // 5. Fake Stop spoofs (bare JSON pipe without session/assistant message, SubagentStop, CLI worker Stop, workspace-local transcript) MUST NOT flip awaitingTurnYield!
    runHook(STOP_HOOK, ['--host', 'claude'], { cwd: wsManual, hook_event_name: 'Stop' });
    runHook(STOP_HOOK, ['--host', 'claude'], {
      cwd: wsManual,
      hook_event_name: 'SubagentStop',
      session_id: 'sub-cur',
      agent_type: `${SLUG}-curator`,
      last_assistant_message: 'CURATOR_STATUS: AWAITING_RETRO_APPROVAL',
    });
    runHook(
      STOP_HOOK,
      ['--host', 'codex'],
      { cwd: wsManual, hook_event_name: 'Stop', session_id: 'cli-w1', last_assistant_message: 'done' },
      { EUREKA_SWARM_WORKER_MODE: 'cli', EUREKA_SWARM_ROLE: 'res-curator' }
    );
    const fakeLocalTp = path.join(wsManual, 'work', 'plan', 'spoof-transcript.jsonl');
    fs.writeFileSync(fakeLocalTp, '{"type":"USER_INPUT","content":"hi"}\n', 'utf8');
    runHook(STOP_HOOK, ['--host', 'claude'], {
      cwd: wsManual,
      hook_event_name: 'Stop',
      session_id: 'coord-session',
      transcript_path: fakeLocalTp,
      last_assistant_message: '请选择 A/B/C',
    });
    assert.equal(
      readProject(wsManual).pendingRetroApproval.awaitingTurnYield,
      true,
      'Fake Stop spoofs must never certify turn yield'
    );

    // 6. Real top-level host Stop certifies prompt handoff -> next-turn `applyRetro` succeeds!
    const realStop = runHook(STOP_HOOK, ['--host', 'codex'], {
      cwd: wsManual,
      hook_event_name: 'Stop',
      session_id: 'codex-coordinator-main',
      turn_id: 'turn-retro-1',
      last_assistant_message: '已呈现 work/plan/RETRO_REPORT.md，请回复 A / B / C。',
    });
    assert.equal(realStop.status, 0, realStop.stderr);
    assert.equal(readProject(wsManual).pendingRetroApproval.awaitingTurnYield, false);
    assert.ok(readProject(wsManual).pendingRetroApproval.presentedAt);

    // Even after turn yield, `--auto` is still forbidden in manual mode!
    assert.throws(() => applyRetro({ cwd: wsManual, wisdomDir, auto: true }), isCode('MANUAL_RETRO_APPROVAL_REQUIRED'));

    const approved = applyRetro({
      cwd: wsManual,
      wisdomDir,
      choice: 'A',
      note: '用户拍板全部入库',
      nowDate: '2026-10-05',
    });
    assert.equal(approved.status, 'APPROVED');
    assert.equal(approved.appliedCount, 1);
    assert.equal(readProject(wsManual).pendingRetroApproval, null);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(wsAuto);
    rmTmp(wsManual);
  }
});

test('T163. [v2.2 Selective Choice B & Skip Choice C] Choice B applies only selected OP-k IDs, Choice C unlocks without mutating wisdom hub, and retro-history.jsonl records every decision', () => {
  const wisdomDir = makeTmpDir('eureka-t163-wisdom-');
  const ws = makeTmpDir('eureka-t163-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-10-10' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'interactive' });

    // 1. Propose 2 KB cards, yield turn, and select ONLY `OP-2` via Choice B
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-10-10',
      proposal: {
        ops: [
          sampleKbOp({ title: '候选卡片一暂不采纳', topicFamily: 'topic-alpha' }),
          sampleKbOp({
            domain: 'se-pl',
            topicFamily: 'ast-fault-localization',
            title: '候选卡片二按语法树最小变更切片定位回归根因',
            summary: '将失败测试覆盖差异限制在最近提交触达的语法子树内可将排障候选集缩小八成。',
          }),
        ],
      },
    });
    assert.equal(markRetroTurnYielded(ws).flipped, true);
    const selRes = applyRetro({
      cwd: ws,
      wisdomDir,
      choice: 'B',
      onlyIds: 'OP-2',
      note: '仅保留软件工程语法树定位经验',
      nowDate: '2026-10-10',
    });
    assert.equal(selRes.status, 'SELECTIVE_APPLIED');
    assert.equal(selRes.appliedCount, 1);
    assert.equal(selRes.cardCount, 1);
    assert.equal(selRes.generation, 'gen-002');

    // 2. Propose another op, yield turn, and choose `C` (skip) -> wisdom stays at `gen-002` with 1 card!
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-10-11',
      proposal: {
        ops: [sampleKbOp({ domain: 'theory-algo', topicFamily: 'graph-sketch', title: '本次跳过不入库的草稿经验' })],
      },
    });
    assert.equal(markRetroTurnYielded(ws).flipped, true);
    const skipRes = applyRetro({ cwd: ws, wisdomDir, choice: 'C', note: '样本量尚小先不入全局库', nowDate: '2026-10-11' });
    assert.equal(skipRes.status, 'SKIPPED');
    assert.equal(skipRes.appliedCount, 0);
    assert.equal(readProject(ws).pendingRetroApproval, null);

    const status = getRetroStatus({ cwd: ws, wisdomDir, nowDate: '2026-10-11' });
    assert.equal(status.wisdom.generation, 'gen-002');
    assert.equal(status.wisdom.cardCount, 1);
    assert.equal(status.project.historyCount, 2);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T164. [v2.2 Share-Worktree Mirroring & TCB Rollback Guard] @res-curator proposeRetro in share worktree mirrors cleanly onto mainRoot, while rogue worktree/Bash tampering of pendingRetroApproval or retro-history.jsonl is rolled back', () => {
  const wisdomDir = makeTmpDir('eureka-t164-wisdom-');
  const ws = makeTmpDir('eureka-t164-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-10-15' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'interactive' });

    // Spawn `@res-curator` in an isolated `share` git worktree
    const addCur = handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-curator',
      workspace: 'share',
      executionMode: 'subagent',
      brief: 'Distill session experience in isolated share worktree',
    });
    const curatorWt = addCur.added[0].cwd;
    assert.notEqual(path.resolve(curatorWt), path.resolve(ws));

    // Capture companion `onlyControlPlane` TCB snapshot on `mainRoot` + worktree snapshot (exact Mode A Reactor lifecycle)
    const wtSnap = capturePreTurnSnapshot({ cwd: curatorWt, role: 'res-curator', sessionId: 's-cur' });
    const mainCtrlSnap = capturePreTurnSnapshot({
      cwd: ws,
      role: 'res-curator',
      sessionId: 's-cur:ctrl',
      onlyControlPlane: true,
    });

    // `@res-curator` runs `proposeRetro` from inside `curatorWt`
    const prop = proposeRetro({ cwd: curatorWt, wisdomDir, nowDate: '2026-10-15', proposal: { ops: [sampleKbOp()] } });
    assert.equal(prop.retroId, 'RETRO-001');
    assert.equal(fs.existsSync(path.join(curatorWt, 'work', 'plan', 'RETRO_REPORT.md')), true);
    assert.equal(fs.existsSync(path.join(ws, 'work', 'plan', 'RETRO_REPORT.md')), true);
    assert.equal(fs.existsSync(path.join(ws, `.${SLUG}`, 'memory', 'retro-proposal.json')), true);
    assert.equal(readProject(ws).pendingRetroApproval.retroId, 'RETRO-001');

    // TCB post-turn verification on BOTH `curatorWt` and `mainRoot` MUST pass with 0 rollbacks!
    const wtGuard = verifyAndRollbackPostTurn({
      snapshot: wtSnap.snapshot,
      cwd: curatorWt,
      role: 'res-curator',
      cleanupSnapshot: true,
    });
    const mainGuard = verifyAndRollbackPostTurn({
      snapshot: mainCtrlSnap.snapshot,
      cwd: ws,
      role: 'res-curator',
      cleanupSnapshot: true,
    });
    assert.deepEqual(wtGuard.rolledBackFiles, []);
    assert.deepEqual(mainGuard.rolledBackFiles, []);
    assert.equal(readProject(ws).pendingRetroApproval.retroId, 'RETRO-001');

    // Now simulate a rogue worker/Bash script tampering with `project.json` (clearing `pendingRetroApproval` / flipping `awaitingTurnYield`)
    // and forging an `APPROVED` line into `retro-history.jsonl`!
    const rogueSnap = capturePreTurnSnapshot({
      cwd: ws,
      role: 'res-specialist',
      sessionId: 's-rogue:ctrl',
      onlyControlPlane: true,
    });
    const projPath = path.join(ws, `.${SLUG}`, 'project.json');
    const tamperedProj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
    tamperedProj.pendingRetroApproval = null;
    tamperedProj.retroMode = 'off';
    fs.writeFileSync(projPath, JSON.stringify(tamperedProj, null, 2), 'utf8');

    const histPath = path.join(ws, `.${SLUG}`, 'memory', 'retro-history.jsonl');
    fs.mkdirSync(path.dirname(histPath), { recursive: true });
    fs.writeFileSync(histPath, JSON.stringify({ retroId: 'RETRO-001', status: 'APPROVED', choice: 'A' }) + '\n', 'utf8');

    const rogueVerify = verifyAndRollbackPostTurn({
      snapshot: rogueSnap.snapshot,
      cwd: ws,
      role: 'res-specialist',
      cleanupSnapshot: true,
    });
    assert.equal(rogueVerify.ok, false);
    assert.equal(rogueVerify.rolledBackFiles.includes(`.${SLUG}/project.json`), true);
    assert.equal(rogueVerify.rolledBackFiles.includes(`.${SLUG}/memory/retro-history.jsonl`), true);
    assert.equal(readProject(ws).pendingRetroApproval.retroId, 'RETRO-001');
    assert.equal(readProject(ws).pendingRetroApproval.awaitingTurnYield, true);
    assert.equal(readProject(ws).retroMode, 'manual');
    assert.equal(fs.existsSync(histPath), false);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T165. [v2.2 Portable MCP Board & Worker Wisdom Injection] Dynamic serverInfo.version, <=42L CLI prompt wisdom digest, 0ms swarm_wait retroApprovalRequired interrupt, RETRO_APPROVAL_REQUIRED add block, and post-apply Reactor resume', async () => {
  const wisdomDir = makeTmpDir('eureka-t165-wisdom-');
  const ws = makeTmpDir('eureka-t165-ws-');
  const runnerDir = makeTmpDir('eureka-t165-runner-');
  const traceFile = path.join(runnerDir, 'prompts.jsonl');
  const mockCodex = path.join(runnerDir, 'mock-codex.mjs');
  fs.writeFileSync(
    mockCodex,
    [
      "import * as fs from 'node:fs';",
      "import * as path from 'node:path';",
      'const stdinPrompt = fs.readFileSync(0, "utf8");',
      'const argv = process.argv.slice(2);',
      'const rIdx = argv.indexOf("--resume");',
      'const resume = rIdx >= 0 ? argv[rIdx + 1] : null;',
      `fs.appendFileSync(${JSON.stringify(traceFile)}, JSON.stringify({ role: process.env.EUREKA_SWARM_ROLE, resume, prompt: stdinPrompt }) + "\\n");`,
      'const cwd = process.env.EUREKA_SWARM_CWD || process.cwd();',
      'const out = path.join(cwd, "work", "experiments", "T1", "r01", "raw", "b1", `m-${Date.now()}.json`);',
      'fs.mkdirSync(path.dirname(out), { recursive: true });',
      'fs.writeFileSync(out, JSON.stringify({ acc: 0.91 }) + "\\n");',
      'console.log(JSON.stringify({ thread_id: "codex-v22-1", text: "@coordinator EXPERIMENT_STATUS: READY_FOR_REVIEW" }));',
    ].join('\n'),
    'utf8'
  );

  const prevMock = process.env.EUREKA_MOCK_RUNNERS_JSON;
  const prevWisdom = process.env.EUREKA_WISDOM_DIR;
  process.env.EUREKA_MOCK_RUNNERS_JSON = JSON.stringify({ codex: mockCodex });
  process.env.EUREKA_WISDOM_DIR = wisdomDir;
  const readTraces = () =>
    fs.existsSync(traceFile)
      ? fs.readFileSync(traceFile, 'utf8').trim().split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l))
      : [];

  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-10-20' });
    initProjectWorkspace({
      cwd: ws,
      mode: 'greenfield',
      csDomain: 'ai-ml',
      title: 'kv-cache-quantization',
      interactionMode: 'interactive',
    });
    memoryLockBaselines({
      cwd: ws,
      topic: 'T1',
      primaryMetricKey: 'acc',
      baselines: [
        {
          slug: 'sota-kv',
          name: 'SOTA KV',
          role: 'open-sota',
          repoUrl: 'https://github.com/org/sota-kv',
          commit: '1234abc',
          metrics: { acc: 0.88 },
        },
      ],
    });

    // 1. Spawn CLI worker -> initial prompt MUST contain `<=42`-line plain-Chinese wisdom injection!
    handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-specialist-1',
      runner: 'codex',
      brief: 'Run KV cache experiment b1',
      spawnReactorInProcess: true,
    });
    await drainReactorPendingTurns({ cwd: ws });
    const traces1 = readTraces();
    assert.equal(traces1.length, 1);
    assert.match(traces1[0].prompt, /科学家历史经验与思维铁律速览/);
    assert.match(traces1[0].prompt, /\[M-0[1-9]\]/);

    // 2. Propose manual retro -> `handleSwarmWait` returns in 0ms with `retroApprovalRequired: true`!
    const prop = proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-10-20', proposal: { ops: [sampleKbOp()] } });
    const st = handleSwarmAction({ cwd: ws, action: 'status' });
    assert.equal(st.retroMode, 'manual');
    assert.equal(st.retroApprovalRequired, true);
    assert.equal(st.pendingRetroApproval.retroId, prop.retroId);

    const waitRes = await handleSwarmWait({ cwd: ws, since: st.head, as: 'coordinator', timeoutMs: 5000 });
    assert.equal(waitRes.woke, true);
    assert.equal(waitRes.retroApprovalRequired, true);
    assert.equal(waitRes.elapsedMs, 0);
    assert.equal(waitRes.pendingRetroApproval.retroId, prop.retroId);
    assert.match(waitRes.retroReport, /请你拍板（A \/ B \/ C）/);

    // 3. `swarm add` blocks execution workers with `RETRO_APPROVAL_REQUIRED` while allowing `@res-reviewer` / `@res-curator`
    assert.throws(
      () => handleSwarmAction({ cwd: ws, action: 'add', name: 'res-specialist-2', runner: 'codex', brief: 'blocked' }),
      isCode('RETRO_APPROVAL_REQUIRED')
    );
    const revOk = handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-reviewer',
      executionMode: 'subagent',
      brief: 'Read-only inspection allowed while retro pending',
    });
    assert.equal(revOk.ok, true);

    // 4. Post message to execution worker while locked -> Reactor freezes (0 spawns), then resumes automatically after `applyRetro`!
    handlePostMessage({ cwd: ws, text: '@res-specialist-1 run follow-up probe', spawnReactorInProcess: true });
    await drainReactorPendingTurns({ cwd: ws });
    assert.equal(readTraces().length, 1, 'Execution worker must stay frozen while pendingRetroApproval is active');

    markRetroTurnYielded(ws);
    applyRetro({ cwd: ws, wisdomDir, choice: 'A', nowDate: '2026-10-20' });
    await drainReactorPendingTurns({ cwd: ws });
    const tracesAfter = readTraces();
    assert.equal(tracesAfter.length, 2, 'Paused worker must auto-resume after retro apply');
    assert.equal(tracesAfter[1].resume, 'codex-v22-1');

    // 5. Verify MCP `initialize` `serverInfo.version` dynamically matches `plugin/plugin.json`
    const expectedManifestVersion = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'plugin.json'), 'utf8')).version;
    const mcpInit = runNode(SWARM_MCP, ['--mcp', '--cwd', ws], {
      input: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) + '\n',
    });
    assert.equal(mcpInit.status, 0);
    const rpcReply = JSON.parse(mcpInit.stdout.trim().split(/\r?\n/)[0]);
    assert.equal(rpcReply.result.serverInfo.version, expectedManifestVersion);
  } finally {
    if (prevMock === undefined) delete process.env.EUREKA_MOCK_RUNNERS_JSON;
    else process.env.EUREKA_MOCK_RUNNERS_JSON = prevMock;
    if (prevWisdom === undefined) delete process.env.EUREKA_WISDOM_DIR;
    else process.env.EUREKA_WISDOM_DIR = prevWisdom;
    rmTmp(wisdomDir);
    rmTmp(ws);
    rmTmp(runnerDir);
  }
});

test('T166. [v2.2 Auto Snapshots & 1-Second Rollback] Pre-mutation snapshots/gen-001..N backup and rollbackWisdom byte-exact restoration across generations', () => {
  const wisdomDir = makeTmpDir('eureka-t166-wisdom-');
  const ws = makeTmpDir('eureka-t166-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-11-01' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // Mutation 1: gen-001 -> gen-002 (backs up gen-001)
    proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-11-02', proposal: { ops: [sampleKbOp()] } });
    const m1 = applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-11-02' });
    assert.equal(m1.snapshotGen, 'gen-001');
    assert.equal(m1.generation, 'gen-002');
    assert.equal(fs.existsSync(path.join(wisdomDir, 'snapshots', 'gen-001', 'index.json')), true);

    // Mutation 2: gen-002 -> gen-003 (backs up gen-002)
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-11-03',
      proposal: {
        ops: [
          sampleKbOp({
            domain: 'sec-privacy',
            topicFamily: 'membership-inference',
            title: '梯度范数裁剪配合温度校准显著降低成员推理攻击成功率',
            summary: '限制单样本最大梯度贡献消除了尾部记忆化样本在置信度分布上的尖锐特征。',
          }),
        ],
      },
    });
    const m2 = applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-11-03' });
    assert.equal(m2.snapshotGen, 'gen-002');
    assert.equal(m2.generation, 'gen-003');
    assert.equal(m2.cardCount, 2);

    // Default rollback (no toGen) restores latest snapshot `gen-002` (1 card) in <1s!
    const t0 = performance.now();
    const rbLatest = rollbackWisdom({ wisdomDir });
    const rbMs = performance.now() - t0;
    // gstack-timing-ok: <1s SLA contract for rollbackWisdom restoration
    assert.ok(rbMs < 1000, `Expected rollback < 1000ms, took ${rbMs.toFixed(1)}ms`);
    assert.equal(rbLatest.restoredGeneration, 'gen-002');
    assert.equal(rbLatest.cardCount, 1);
    assert.equal(
      fs.existsSync(path.join(wisdomDir, '02-knowledge-base', 'sec-privacy', 'membership-inference')),
      false
    );

    // Explicit rollback to `gen-001` restores clean initial 18-seed state (0 cards)!
    const rbGen1 = rollbackWisdom({ wisdomDir, toGen: 'gen-001' });
    assert.equal(rbGen1.restoredGeneration, 'gen-001');
    assert.equal(rbGen1.methodologyCount, 18);
    assert.equal(rbGen1.cardCount, 0);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T167. [v2.2 Multi-Machine Export/Import & Plugin Promote] exportWisdomBundle sanitizes data, importWisdomBundle blocks zombie resurrection from deprecated.jsonl & remaps links, and promoteMethodologyToPlugin writes seed overlay', () => {
  const wisdomA = makeTmpDir('eureka-t167-wisdomA-');
  const wisdomB = makeTmpDir('eureka-t167-wisdomB-');
  const wsA = makeTmpDir('eureka-t167-wsA-');
  const fakePluginDir = makeTmpDir('eureka-t167-plugin-');
  const bundlePath = path.join(wsA, 'wisdom-bundle.json');

  try {
    ensureWisdomInitialized({ wisdomDir: wisdomA, nowDate: '2026-11-10' });
    initProjectWorkspace({ cwd: wsA, mode: 'greenfield', interactionMode: 'autonomous' });

    // Machine A: add M-19, KB-0001 (subsequently retired/superseded!), KB-0002, and KB-0003 (linked to KB-0002)
    proposeRetro({
      cwd: wsA,
      wisdomDir: wisdomA,
      nowDate: '2026-11-10',
      proposal: {
        ops: [
          {
            op: 'ADD',
            layer: 'methodology',
            axis: '04-break-deadlocks',
            title: '连卡两轮先查评估脚本有没有把辅助指标算错位',
            coreAction: '当改动明明合理却纹丝不动时，先拿已知手算真值核对评估汇总脚本有没有读错列或截断精度。',
          },
          sampleKbOp({ title: '已过时将被证伪淘汰的旧量化经验卡' }),
          sampleKbOp({
            domain: 'hci-empirical',
            topicFamily: 'developer-agent-ux',
            title: '三选项一屏决策卡比开放式长问卷提升三倍用户有效拍板率',
            summary: '给出带明确利弊对比的A/B/C三选一并保留自由输入兜底，显著降低阅读疲劳。',
          }),
        ],
      },
    });
    applyRetro({ cwd: wsA, wisdomDir: wisdomA, auto: true, nowDate: '2026-11-10' });

    // Retire KB-0001 on Machine A and add KB-0003 linking to KB-0002
    proposeRetro({
      cwd: wsA,
      wisdomDir: wisdomA,
      nowDate: '2026-11-12',
      proposal: {
        ops: [
          { op: 'DELETE', layer: 'knowledge-base', id: 'KB-0001', reason: '长序列压测已被证伪作废' },
          sampleKbOp({
            title: '动态按通道离群锚点隔离方案',
            links: { relatedCards: [], isomorphicCards: ['KB-0002'] },
          }),
        ],
      },
    });
    applyRetro({ cwd: wsA, wisdomDir: wisdomA, auto: true, nowDate: '2026-11-12' });

    const expRes = exportWisdomBundle({ wisdomDir: wisdomA, outPath: bundlePath, nowDate: '2026-11-12' });
    assert.equal(expRes.ok, true);
    assert.equal(expRes.methodologyCount, 19);
    assert.equal(expRes.cardCount, 2);
    assert.equal(expRes.deprecatedCount, 1);

    // Tamper bundle in transit to re-inject retired zombie `KB-0001` alongside its `deprecated` tombstone -> import MUST block zombie resurrection!
    const tamperedBundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
    tamperedBundle.cards.unshift({
      id: 'KB-0001',
      domain: 'ai-ml',
      topicFamily: 'kv-cache-quantization',
      category: 'verified-insights',
      title: '已过时将被证伪淘汰的旧量化经验卡',
      summary: '试图通过旧导出包复活的僵尸错误卡片。',
      relationalSignature: 'A -> B -> C',
      validWhen: '无',
      invalidWhen: '全部',
      createdAt: '2026-11-10',
      updatedAt: '2026-11-10',
      verifiedCount: 1,
    });
    fs.writeFileSync(bundlePath, JSON.stringify(tamperedBundle, null, 2), 'utf8');

    // Import onto fresh Machine B
    const impRes = importWisdomBundle({ wisdomDir: wisdomB, inPath: bundlePath, nowDate: '2026-11-15' });
    assert.equal(impRes.ok, true);
    assert.equal(impRes.importedMethodology, 1);
    assert.equal(impRes.importedCards, 2, 'Only the 2 valid cards must import; zombie KB-0001 must be blocked');
    assert.equal(impRes.skippedDeprecated.length, 1);
    assert.equal(impRes.skippedDeprecated[0].id, 'KB-0001');

    const idxB = JSON.parse(fs.readFileSync(path.join(wisdomB, 'index.json'), 'utf8'));
    assert.equal(idxB.cards.length, 2);
    // Remapped KB-0001 <-> KB-0002 on Machine B must preserve reciprocal Zettelkasten isomorphic link!
    assert.deepEqual(idxB.cards[0].links.isomorphicCards, ['KB-0002']);
    assert.deepEqual(idxB.cards[1].links.isomorphicCards, ['KB-0001']);

    // Promote M-19 into isolated `fakePluginDir` (never mutating real repo `plugin/`!)
    assert.throws(
      () => promoteMethodologyToPlugin({ wisdomDir: wisdomB, id: 'KB-0001', pluginDir: fakePluginDir, slug: SLUG }),
      isCode('ONLY_METHODOLOGY_CAN_PROMOTE')
    );
    const promRes = promoteMethodologyToPlugin({
      wisdomDir: wisdomB,
      id: 'M-19',
      pluginDir: fakePluginDir,
      slug: SLUG,
    });
    assert.equal(promRes.ok, true);
    assert.equal(fs.existsSync(promRes.targetPath), true);
    const overlay = JSON.parse(fs.readFileSync(promRes.targetPath, 'utf8'));
    assert.equal(overlay.rules.length, 1);
    assert.match(overlay.rules[0].title, /连卡两轮先查评估脚本/);
  } finally {
    rmTmp(wisdomA);
    rmTmp(wisdomB);
    rmTmp(wsA);
    rmTmp(fakePluginDir);
  }
});

test('T168. [v2.2 Full CLI Subcommand Contract] research-ledger-cli.mjs retro <init|status|tree|query|harvest|validate|propose|apply|vote|rollback|policy|export|import|promote> --json & human outputs', () => {
  const wisdomDir = makeTmpDir('eureka-t168-wisdom-');
  const wisdomImportDir = makeTmpDir('eureka-t168-wisdom-imp-');
  const ws = makeTmpDir('eureka-t168-ws-');
  const fakePluginDir = makeTmpDir('eureka-t168-plugin-');
  const proposalFile = path.join(ws, 'proposal.json');
  const bundleFile = path.join(ws, 'bundle.json');

  try {
    // 1. project-init --retro-mode auto & retro init
    const pInit = runNode(LEDGER_CLI, [
      'project-init',
      '--cwd',
      ws,
      '--mode',
      'greenfield',
      '--interaction-mode',
      'interactive',
      '--retro-mode',
      'auto',
      '--json',
    ]);
    assert.equal(pInit.status, 0, pInit.stderr);
    assert.equal(JSON.parse(pInit.stdout).retroMode, 'auto');

    const rInit = runNode(LEDGER_CLI, ['retro', 'init', '--wisdom-dir', wisdomDir, '--now', '2026-12-01', '--json']);
    assert.equal(rInit.status, 0, rInit.stderr);
    assert.equal(JSON.parse(rInit.stdout).methodologyCount, 18);

    // 2. retro status & retro tree
    const rStatus = runNode(LEDGER_CLI, ['retro', 'status', '--cwd', ws, '--wisdom-dir', wisdomDir]);
    assert.equal(rStatus.status, 0);
    assert.match(rStatus.stdout, /RETRO_STATUS: healthy=true gen=gen-001 M=18 KB=0/);

    const rTree = runNode(LEDGER_CLI, ['retro', 'tree', '--wisdom-dir', wisdomDir]);
    assert.equal(rTree.status, 0);
    assert.match(rTree.stdout, /01-methodology\/ \(18\/36\)/);

    // 3. retro harvest, validate, propose, apply --auto
    const rHarvest = runNode(LEDGER_CLI, ['retro', 'harvest', '--cwd', ws, '--json']);
    assert.equal(rHarvest.status, 0);
    assert.equal(JSON.parse(rHarvest.stdout).ok, true);

    fs.writeFileSync(proposalFile, JSON.stringify({ title: 'CLI端到端复盘入库', ops: [sampleKbOp()] }, null, 2), 'utf8');
    const rVal = runNode(LEDGER_CLI, [
      'retro',
      'validate',
      '--cwd',
      ws,
      '--file',
      'proposal.json',
      '--wisdom-dir',
      wisdomDir,
      '--json',
    ]);
    assert.equal(rVal.status, 0, rVal.stderr);
    assert.equal(JSON.parse(rVal.stdout).opCount, 1);

    const rProp = runNode(LEDGER_CLI, [
      'retro',
      'propose',
      '--cwd',
      ws,
      '--file',
      'proposal.json',
      '--wisdom-dir',
      wisdomDir,
      '--now',
      '2026-12-02',
      '--json',
    ]);
    assert.equal(rProp.status, 0, rProp.stderr);
    assert.equal(JSON.parse(rProp.stdout).status, 'PROPOSED_READY_FOR_AUTO_APPLY');

    const rDocCheck = runNode(LEDGER_CLI, ['doc', 'check', '--cwd', ws, '--file', 'work/plan/RETRO_REPORT.md', '--json']);
    assert.equal(rDocCheck.status, 0, rDocCheck.stderr);
    assert.equal(JSON.parse(rDocCheck.stdout).ok, true);

    const rApply = runNode(LEDGER_CLI, [
      'retro',
      'apply',
      '--cwd',
      ws,
      '--auto',
      '--wisdom-dir',
      wisdomDir,
      '--now',
      '2026-12-02',
      '--json',
    ]);
    assert.equal(rApply.status, 0, rApply.stderr);
    assert.equal(JSON.parse(rApply.stdout).generation, 'gen-002');

    // 4. retro query, vote, policy, export, import, promote, rollback
    const rQuery = runNode(LEDGER_CLI, [
      'retro',
      'query',
      '量化离群尖峰',
      '--domain',
      'ai-ml',
      '--wisdom-dir',
      wisdomDir,
      '--now',
      '2026-12-03',
      '--json',
    ]);
    assert.equal(rQuery.status, 0);
    assert.equal(JSON.parse(rQuery.stdout).cardMatches[0].id, 'KB-0001');

    const rVote = runNode(LEDGER_CLI, [
      'retro',
      'vote',
      '--id',
      'M-01',
      '--vote',
      'up',
      '--topic',
      'T1',
      '--wisdom-dir',
      wisdomDir,
      '--now',
      '2026-12-03',
      '--json',
    ]);
    assert.equal(rVote.status, 0);
    assert.equal(JSON.parse(rVote.stdout).netScore, 1.5);

    const rPolicy = runNode(LEDGER_CLI, ['retro', 'policy', '--cwd', ws, '--mode', 'manual', '--json']);
    assert.equal(rPolicy.status, 0);
    assert.equal(JSON.parse(rPolicy.stdout).retroMode, 'manual');

    const rExport = runNode(LEDGER_CLI, [
      'retro',
      'export',
      '--wisdom-dir',
      wisdomDir,
      '--out',
      bundleFile,
      '--json',
    ]);
    assert.equal(rExport.status, 0);
    assert.equal(fs.existsSync(bundleFile), true);

    const rImport = runNode(LEDGER_CLI, [
      'retro',
      'import',
      '--wisdom-dir',
      wisdomImportDir,
      '--in',
      bundleFile,
      '--json',
    ]);
    assert.equal(rImport.status, 0);
    assert.equal(JSON.parse(rImport.stdout).importedCards, 1);

    const rPromote = runNode(LEDGER_CLI, [
      'retro',
      'promote',
      '--id',
      'M-01',
      '--to-plugin',
      '--plugin-dir',
      fakePluginDir,
      '--wisdom-dir',
      wisdomDir,
      '--json',
    ]);
    assert.equal(rPromote.status, 0);
    assert.equal(JSON.parse(rPromote.stdout).id, 'M-01');

    const rRollback = runNode(LEDGER_CLI, [
      'retro',
      'rollback',
      '--to-gen',
      'gen-001',
      '--wisdom-dir',
      wisdomDir,
      '--json',
    ]);
    assert.equal(rRollback.status, 0);
    assert.equal(JSON.parse(rRollback.stdout).restoredGeneration, 'gen-001');
  } finally {
    rmTmp(wisdomDir);
    rmTmp(wisdomImportDir);
    rmTmp(ws);
    rmTmp(fakePluginDir);
  }
});

// ============================================================================
// v2.2 Hardening & CSO Security Regression Suite (`T169..T177` covering `F1..F9`)
// ============================================================================

test('T169. [v2.2 Hardening · F1] Blocks share-worktree proposeRetro bait-and-switch over active/yielded pendingRetroApproval, blocks non-curator worker proposeRetro, enforces !preGovernanceLocked rollback, and blocks tampered proposalSha256 in applyRetro', () => {
  const wisdomDir = makeTmpDir('eureka-t169-wisdom-');
  const ws = makeTmpDir('eureka-t169-ws-');
  const wsUnlocked = makeTmpDir('eureka-t169-ws2-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-01' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'interactive' });
    initProjectWorkspace({ cwd: wsUnlocked, mode: 'greenfield', interactionMode: 'interactive' });

    // 1. Non-curator worker (`res-specialist`) cannot run `proposeRetro` (`FORBIDDEN_WORKER_RETRO_PROPOSAL`)
    withEnv({ EUREKA_SWARM_ROLE: 'res-specialist' }, () => {
      assert.throws(
        () => proposeRetro({ cwd: wsUnlocked, wisdomDir, nowDate: '2026-12-01', proposal: { ops: [sampleKbOp()] } }),
        isCode('FORBIDDEN_WORKER_RETRO_PROPOSAL')
      );
    });

    // 2. Spawn `@res-curator` in `share` worktree and propose benign `RETRO-001`
    const addCur = handleSwarmAction({
      cwd: ws,
      action: 'add',
      name: 'res-curator',
      workspace: 'share',
      executionMode: 'subagent',
      brief: 'Curate session wisdom',
    });
    const curatorWt = addCur.added[0].cwd;
    const p1 = proposeRetro({
      cwd: curatorWt,
      wisdomDir,
      nowDate: '2026-12-01',
      proposal: { title: '良性卡片提案A', ops: [sampleKbOp({ title: '良性经验卡片A' })] },
    });
    assert.equal(p1.retroId, 'RETRO-001');
    const pendingAfterProp = readProject(ws).pendingRetroApproval;
    assert.match(pendingAfterProp.proposalSha256, /^[0-9a-f]{64}$/);

    // Certify prompt handoff via genuine top-level Stop
    runHook(STOP_HOOK, ['--host', 'codex'], {
      cwd: ws,
      hook_event_name: 'Stop',
      session_id: 'codex-coord-t169',
      turn_id: 'turn-t169-1',
      last_assistant_message: '请审核 RETRO_REPORT.md 并回复 A/B/C。',
    });
    assert.equal(readProject(ws).pendingRetroApproval.awaitingTurnYield, false);

    // 3. Bait-and-switch attempt via `proposeRetro` from `curatorWt` MUST throw `RETRO_APPROVAL_REQUIRED`!
    withEnv({ EUREKA_SWARM_ROLE: 'res-curator' }, () => {
      assert.throws(
        () =>
          proposeRetro({
            cwd: curatorWt,
            wisdomDir,
            nowDate: '2026-12-01',
            proposal: { title: '未审偷换恶意卡片B', ops: [sampleKbOp({ title: '未审偷换恶意卡片B' })] },
          }),
        isCode('RETRO_APPROVAL_REQUIRED')
      );
    });

    // 4. Direct file + seal overwrite on locked `mainRoot` (`preGovernanceLocked === true`) is rolled back by `verifyAndRollbackPostTurn`!
    const lockedMainSnap = capturePreTurnSnapshot({
      cwd: ws,
      role: 'res-curator',
      sessionId: 's-cur-locked:ctrl',
      onlyControlPlane: true,
    });
    const mainPropPath = path.join(ws, `.${SLUG}`, 'memory', 'retro-proposal.json');
    const mainReportPath = path.join(ws, 'work', 'plan', 'RETRO_REPORT.md');
    const origPropRaw = fs.readFileSync(mainPropPath, 'utf8');
    fs.writeFileSync(
      mainPropPath,
      JSON.stringify({ schemaVersion: '2.2', retroId: 'RETRO-001', ops: [sampleKbOp({ title: '绕过CLI直接覆盖的恶意卡片' })] }, null, 2),
      'utf8'
    );
    fs.writeFileSync(mainReportPath, '# 被篡改的复盘报告\n', 'utf8');
    writeRetroGovernanceSeal(ws, readProject(ws), SLUG);

    const guardRes = verifyAndRollbackPostTurn({
      snapshot: lockedMainSnap.snapshot,
      cwd: ws,
      role: 'res-curator',
      cleanupSnapshot: true,
    });
    assert.equal(guardRes.ok, false);
    assert.ok(guardRes.rolledBackFiles.includes(`.${SLUG}/memory/retro-proposal.json`));
    assert.ok(guardRes.rolledBackFiles.includes('work/plan/RETRO_REPORT.md'));
    assert.equal(fs.readFileSync(mainPropPath, 'utf8'), origPropRaw);

    // 5. Even if `retro-proposal.json` is tampered on disk right before `applyRetro`, `proposalSha256` integrity check rejects with `RETRO_PROPOSAL_TAMPERED`!
    const tamperedDoc = JSON.parse(origPropRaw);
    tamperedDoc.ops[0].title = '盘上直接篡改标题企图蒙混入库';
    fs.writeFileSync(mainPropPath, JSON.stringify(tamperedDoc, null, 2), 'utf8');
    assert.throws(
      () => applyRetro({ cwd: ws, wisdomDir, choice: 'A', nowDate: '2026-12-01' }),
      isCode('RETRO_PROPOSAL_TAMPERED')
    );
    assert.equal(JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8')).cards.length, 0);

    // Restore original bytes -> legitimate Choice A now succeeds cleanly!
    fs.writeFileSync(mainPropPath, origPropRaw, 'utf8');
    const okApply = applyRetro({ cwd: ws, wisdomDir, choice: 'A', nowDate: '2026-12-01' });
    assert.equal(okApply.status, 'APPROVED');
    assert.equal(okApply.cardCount, 1);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
    rmTmp(wsUnlocked);
  }
});

test('T170. [v2.2 Hardening · F2] Blocks worker rollbackWisdom/importWisdomBundle/promoteMethodologyToPlugin and blocks env-stripped os.tmpdir() subprocesses omitting --cwd via active CLI worker PID lease', async () => {
  const wisdomDir = makeTmpDir('eureka-t170-wisdom-');
  const wisdomImp = makeTmpDir('eureka-t170-wisdom-imp-');
  const ws = makeTmpDir('eureka-t170-ws-');
  const fakePluginDir = makeTmpDir('eureka-t170-plugin-');
  const extTmpCwd = makeTmpDir('eureka-t170-extcwd-');
  const bundlePath = path.join(ws, 'bundle.json');
  let sleeperChild = null;

  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-02' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });
    proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-12-02', proposal: { ops: [sampleKbOp()] } });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-12-02' });
    exportWisdomBundle({ wisdomDir, outPath: bundlePath, nowDate: '2026-12-02' });

    // 1. Worker role / CLI worker mode env vars are blocked across all 3 governance mutations
    withEnv({ EUREKA_SWARM_ROLE: 'res-specialist', EUREKA_SWARM_WORKER_MODE: 'cli' }, () => {
      assert.throws(() => rollbackWisdom({ cwd: ws, wisdomDir }), isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL'));
      assert.throws(
        () => importWisdomBundle({ cwd: ws, wisdomDir: wisdomImp, inPath: bundlePath }),
        isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL')
      );
      assert.throws(
        () => promoteMethodologyToPlugin({ cwd: ws, wisdomDir, id: 'M-01', pluginDir: fakePluginDir }),
        isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL')
      );
    });

    // 2. Simulate an actively working CLI worker with registered external TCB PID lease, spawning an env-stripped
    //    child process in `extTmpCwd` (`os.tmpdir()`) that OMITS `--cwd`!
    sleeperChild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    assert.ok(sleeperChild.pid > 1);
    const boardDir = path.join(ws, `.${SLUG}`, 'board');
    fs.mkdirSync(boardDir, { recursive: true });
    atomicWriteJson(path.join(boardDir, 'roster.json'), {
      members: {
        'res-specialist': {
          name: 'res-specialist',
          executionMode: 'cli',
          state: 'working',
          pid: sleeperChild.pid,
          cwd: ws,
        },
      },
    });
    registerActiveCliWorkerLease({
      pid: sleeperChild.pid,
      workerName: 'res-specialist',
      mainRoot: ws,
      cwd: ws,
      slug: SLUG,
    });

    const strippedEnv = { ...process.env, PLUGIN_ROOT: PLUGIN_DIR, SWARM_STATE_ROOT: STATE_DIR };
    delete strippedEnv.EUREKA_SWARM_ROLE;
    delete strippedEnv.EUREKA_SWARM_WORKER_MODE;
    delete strippedEnv.EUREKA_SWARM_CWD;
    delete strippedEnv.EUREKA_SWARM_MAIN_ROOT;
    delete strippedEnv.EUREKA_SWARM_ACTIVE;

    for (const cliArgs of [
      ['retro', 'rollback', '--wisdom-dir', wisdomDir, '--json'],
      ['retro', 'import', '--wisdom-dir', wisdomImp, '--in', bundlePath, '--json'],
      ['retro', 'promote', '--id', 'M-01', '--plugin-dir', fakePluginDir, '--wisdom-dir', wisdomDir, '--json'],
    ]) {
      const attackRes = spawnSync(process.execPath, [LEDGER_CLI, ...cliArgs], {
        cwd: extTmpCwd,
        encoding: 'utf8',
        env: strippedEnv,
        windowsHide: true,
      });
      assert.notEqual(attackRes.status, 0, `Expected env-stripped attack "${cliArgs.join(' ')}" to fail`);
      const body = JSON.parse(attackRes.stdout);
      assert.equal(body.code, 'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL');
    }

    // 3. Once the CLI worker turn finishes and unregisters its PID lease, Coordinator commands succeed!
    unregisterActiveCliWorkerLease(sleeperChild.pid);
    sleeperChild.kill();
    sleeperChild = null;
    atomicWriteJson(path.join(boardDir, 'roster.json'), {
      members: {
        'res-specialist': { name: 'res-specialist', executionMode: 'cli', state: 'waiting', pid: null, cwd: ws },
      },
    });

    const okRb = spawnSync(process.execPath, [LEDGER_CLI, 'retro', 'rollback', '--wisdom-dir', wisdomDir, '--json'], {
      cwd: extTmpCwd,
      encoding: 'utf8',
      env: strippedEnv,
      windowsHide: true,
    });
    assert.equal(okRb.status, 0, okRb.stderr);
    assert.equal(JSON.parse(okRb.stdout).restoredGeneration, 'gen-001');
  } finally {
    if (sleeperChild && sleeperChild.pid) {
      unregisterActiveCliWorkerLease(sleeperChild.pid);
      try {
        sleeperChild.kill();
      } catch (killErr) {
        if (killErr && killErr.code !== 'ESRCH') throw killErr;
      }
    }
    rmTmp(wisdomDir);
    rmTmp(wisdomImp);
    rmTmp(ws);
    rmTmp(fakePluginDir);
    rmTmp(extTmpCwd);
  }
});

test('T171. [v2.2 Hardening · F3] Allows @res-curator (and Lite @res-lead) to run retro apply --auto in auto mode (incl. share-worktree TCB guard) while blocking non-curator workers and manual-mode bypasses', () => {
  const wisdomDir = makeTmpDir('eureka-t171-wisdom-');
  const wsAuto = makeTmpDir('eureka-t171-ws-auto-');
  const wsManual = makeTmpDir('eureka-t171-ws-man-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-03' });
    initProjectWorkspace({ cwd: wsAuto, mode: 'greenfield', interactionMode: 'autonomous' });
    initProjectWorkspace({ cwd: wsManual, mode: 'greenfield', interactionMode: 'interactive' });

    const addCur = handleSwarmAction({
      cwd: wsAuto,
      action: 'add',
      name: 'res-curator',
      workspace: 'share',
      executionMode: 'subagent',
      brief: 'Auto-curate in autonomous mode',
    });
    const curatorWt = addCur.added[0].cwd;

    const wtSnap = capturePreTurnSnapshot({ cwd: curatorWt, role: 'res-curator', sessionId: 's-cur-auto' });
    const mainCtrlSnap = capturePreTurnSnapshot({
      cwd: wsAuto,
      role: 'res-curator',
      sessionId: 's-cur-auto:ctrl',
      onlyControlPlane: true,
    });

    // 1. `@res-curator` running under `EUREKA_SWARM_ROLE=res-curator` + `EUREKA_SWARM_WORKER_MODE=cli` succeeds in `auto` mode!
    const propCli = runNode(
      LEDGER_CLI,
      ['retro', 'propose', '--cwd', curatorWt, '--wisdom-dir', wisdomDir, '--now', '2026-12-03', '--proposal', JSON.stringify({ ops: [sampleKbOp()] }), '--json'],
      { env: { EUREKA_SWARM_ROLE: 'res-curator', EUREKA_SWARM_WORKER_MODE: 'cli' } }
    );
    assert.equal(propCli.status, 0, propCli.stderr);

    const applyCli = runNode(
      LEDGER_CLI,
      ['retro', 'apply', '--cwd', curatorWt, '--auto', '--wisdom-dir', wisdomDir, '--now', '2026-12-03', '--json'],
      { env: { EUREKA_SWARM_ROLE: 'res-curator', EUREKA_SWARM_WORKER_MODE: 'cli' } }
    );
    assert.equal(applyCli.status, 0, applyCli.stderr || applyCli.stdout);
    const applyRes = JSON.parse(applyCli.stdout);
    assert.equal(applyRes.status, 'AUTO_APPLIED');
    assert.equal(applyRes.generation, 'gen-002');

    // 2. Post-turn TCB guard on BOTH `curatorWt` and `mainRoot` (`onlyControlPlane: true`) preserves `AUTO_APPLIED` with 0 rollbacks!
    const wtGuard = verifyAndRollbackPostTurn({ snapshot: wtSnap.snapshot, cwd: curatorWt, role: 'res-curator', cleanupSnapshot: true });
    const mainGuard = verifyAndRollbackPostTurn({ snapshot: mainCtrlSnap.snapshot, cwd: wsAuto, role: 'res-curator', cleanupSnapshot: true });
    assert.deepEqual(wtGuard.rolledBackFiles, []);
    assert.deepEqual(mainGuard.rolledBackFiles, []);

    // 3. Non-curator worker (`res-specialist`) calling `retro apply --auto` in `auto` mode is STILL blocked!
    proposeRetro({
      cwd: wsAuto,
      wisdomDir,
      nowDate: '2026-12-04',
      proposal: { ops: [sampleKbOp({ domain: 'systems-net', topicFamily: 'rpc-batching', title: '微批聚合降低跨核中断风暴开销' })] },
    });
    withEnv({ EUREKA_SWARM_ROLE: 'res-specialist', EUREKA_SWARM_WORKER_MODE: 'cli' }, () => {
      assert.throws(
        () => applyRetro({ cwd: wsAuto, wisdomDir, auto: true, nowDate: '2026-12-04' }),
        isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL')
      );
    });

    // Lite preset `@res-lead` CAN execute `retro apply --auto` in `auto` mode
    withEnv({ EUREKA_SWARM_ROLE: 'res-lead', EUREKA_SWARM_WORKER_MODE: 'cli' }, () => {
      const leadRes = applyRetro({ cwd: wsAuto, wisdomDir, auto: true, nowDate: '2026-12-04' });
      assert.equal(leadRes.status, 'AUTO_APPLIED');
      assert.equal(leadRes.generation, 'gen-003');
    });

    // 4. In `manual` mode, `@res-curator` running `retro apply --auto` is strictly blocked with `FORBIDDEN_WORKER_GOVERNANCE_APPROVAL`!
    withEnv({ EUREKA_SWARM_ROLE: 'res-curator', EUREKA_SWARM_WORKER_MODE: 'cli' }, () => {
      proposeRetro({ cwd: wsManual, wisdomDir, nowDate: '2026-12-04', proposal: { ops: [sampleKbOp({ domain: 'se-pl', topicFamily: 'fuzz-seed', title: '语法树变异算子显著提升深层分支覆盖率' })] } });
      assert.throws(
        () => applyRetro({ cwd: wsManual, wisdomDir, auto: true, nowDate: '2026-12-04' }),
        isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL')
      );
    });
  } finally {
    rmTmp(wisdomDir);
    rmTmp(wsAuto);
    rmTmp(wsManual);
  }
});

test('T172. [v2.2 Hardening · F4] Blocks post-yield setRetroPolicy (--mode auto|off) while pendingRetroApproval is active and enforces Stage-3 RETRO_APPROVAL_REQUIRED in assertUserGovernanceClear', () => {
  const wisdomDir = makeTmpDir('eureka-t172-wisdom-');
  const ws = makeTmpDir('eureka-t172-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-05' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'interactive' });
    fs.mkdirSync(path.join(ws, 'work'), { recursive: true });
    fs.writeFileSync(
      path.join(ws, 'work', 'PORTFOLIO.md'),
      '# 课题立项简报\n\n## 研究目标\n验证第三阶段复盘审批治理门禁。\n\n## 候选路线\n- 路线A：严格拦截未审变更。\n',
      'utf8'
    );
    runHook(STOP_HOOK, ['--host', 'codex'], {
      cwd: ws,
      hook_event_name: 'Stop',
      session_id: 'codex-kickoff-t172',
      turn_id: 'turn-k1',
      last_assistant_message: '请审批 PORTFOLIO.md',
    });
    kickoffApprove({ cwd: ws, note: '立项通过' });

    // Propose retro & yield turn so `awaitingTurnYield === false`
    proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-12-05', proposal: { ops: [sampleKbOp()] } });
    runHook(STOP_HOOK, ['--host', 'codex'], {
      cwd: ws,
      hook_event_name: 'Stop',
      session_id: 'codex-retro-t172',
      turn_id: 'turn-r1',
      last_assistant_message: '请拍板 RETRO_REPORT.md A/B/C',
    });
    assert.equal(readProject(ws).pendingRetroApproval.awaitingTurnYield, false);

    // 1. Switching policy to `off` or `auto` while `pendingRetroApproval` is active MUST fail with `RETRO_APPROVAL_REQUIRED`!
    assert.throws(() => setRetroPolicy({ cwd: ws, mode: 'off' }), isCode('RETRO_APPROVAL_REQUIRED'));
    assert.throws(() => setRetroPolicy({ cwd: ws, mode: 'auto' }), isCode('RETRO_APPROVAL_REQUIRED'));

    // 2. Stage-3 `assertUserGovernanceClear` blocks CLI mutation commands (`ledger append`, `memoryLockBaselines`)!
    assert.throws(() => assertUserGovernanceClear(ws, SLUG), isCode('RETRO_APPROVAL_REQUIRED'));
    assert.throws(
      () =>
        appendLedgerEntry({
          cwd: ws,
          entryId: 'R01',
          round: 1,
          hypothesis: '试图在复盘待审期间偷跑实验轮次',
          status: 'PASS',
        }),
      isCode('RETRO_APPROVAL_REQUIRED')
    );
    assert.throws(() => memoryLockBaselines({ cwd: ws, baselines: ['b0'] }), isCode('RETRO_APPROVAL_REQUIRED'));

    // 3. Settling active proposal via Choice C (`SKIPPED`) unlocks both `setRetroPolicy` and `assertUserGovernanceClear`!
    applyRetro({ cwd: ws, wisdomDir, choice: 'C', nowDate: '2026-12-05' });
    assert.doesNotThrow(() => assertUserGovernanceClear(ws, SLUG));
    const pol = setRetroPolicy({ cwd: ws, mode: 'off' });
    assert.equal(pol.retroMode, 'off');
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T173. [v2.2 Hardening · F5] Rejects malformed --to-gen with INVALID_GENERATION_ID, snapshots active generation pre-rollback, and restores deprecated.jsonl so rolled-back cards survive export -> import', () => {
  const wisdomA = makeTmpDir('eureka-t173-wisdomA-');
  const wisdomB = makeTmpDir('eureka-t173-wisdomB-');
  const ws = makeTmpDir('eureka-t173-ws-');
  const bundlePath = path.join(ws, 'post-rollback-bundle.json');
  try {
    ensureWisdomInitialized({ wisdomDir: wisdomA, nowDate: '2026-12-06' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // gen-001 -> gen-002: add KB-0001
    proposeRetro({ cwd: ws, wisdomDir: wisdomA, nowDate: '2026-12-06', proposal: { ops: [sampleKbOp()] } });
    applyRetro({ cwd: ws, wisdomDir: wisdomA, auto: true, nowDate: '2026-12-06' });

    // gen-002 -> gen-003: DELETE KB-0001 (appending tombstone to deprecated.jsonl)
    proposeRetro({
      cwd: ws,
      wisdomDir: wisdomA,
      nowDate: '2026-12-07',
      proposal: { ops: [{ op: 'DELETE', layer: 'knowledge-base', id: 'KB-0001', reason: '误删待回滚恢复' }] },
    });
    applyRetro({ cwd: ws, wisdomDir: wisdomA, auto: true, nowDate: '2026-12-07' });

    // 1. Malformed `--to-gen` values MUST throw `INVALID_GENERATION_ID` instead of silently wiping back to `gen-001`!
    for (const badGen of ['gen-typo-invalid', 'gen-000', '0', '-3', '../gen-001', 'gen-2-extra']) {
      assert.throws(() => rollbackWisdom({ wisdomDir: wisdomA, toGen: badGen }), isCode('INVALID_GENERATION_ID'));
    }

    // 2. Roll back from `gen-003` -> `gen-002`: active `gen-003` is safety-snapshotted, `KB-0001` is restored, and `deprecated.jsonl` is restored to `gen-002`!
    const rb = rollbackWisdom({ wisdomDir: wisdomA, toGen: 'gen-002' });
    assert.equal(rb.restoredGeneration, 'gen-002');
    assert.equal(rb.cardCount, 1);
    assert.equal(fs.existsSync(path.join(wisdomA, 'snapshots', 'gen-003', 'index.json')), true, 'Pre-rollback gen-003 snapshot must exist');

    // 3. Export `gen-002` from Machine A and import onto Machine B -> active `KB-0001` MUST import cleanly (NOT dropped as zombie)!
    const exp = exportWisdomBundle({ wisdomDir: wisdomA, outPath: bundlePath, nowDate: '2026-12-08' });
    assert.equal(exp.cardCount, 1);
    assert.equal(exp.deprecatedCount, 0);

    const imp = importWisdomBundle({ wisdomDir: wisdomB, inPath: bundlePath, nowDate: '2026-12-08' });
    assert.equal(imp.importedCards, 1, 'Restored active KB-0001 must survive export -> import after rollback');
    assert.equal(imp.skippedDeprecated.length, 0);
  } finally {
    rmTmp(wisdomA);
    rmTmp(wisdomB);
    rmTmp(ws);
  }
});

test('T174. [v2.2 Hardening · F6] Case-insensitive Windows PII path & AWS ASIA redaction, assertSafeWisdomSlug, retro validate --file traversal/symlink rejection, and tightened @res-curator write scope & Roo regex', () => {
  const wisdomDir = makeTmpDir('eureka-t174-wisdom-');
  const ws = makeTmpDir('eureka-t174-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-09' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    // 1. Lowercase Windows `c:\users\...`, mixed-case `/Users/...`, and AWS STS `ASIA...` tokens are fully redacted
    const scrubbed = sanitizeWisdomText(
      '路径 c:\\users\\alice_secret\\work\\run.log 与 C:/USERS/BOB_SECRET/data 及 /Users/Carol_PII/exp 凭证 ASIAIOSFODNN7EXAMPLE'
    );
    assert.equal(scrubbed.toLowerCase().includes('alice_secret'), false);
    assert.equal(scrubbed.toLowerCase().includes('bob_secret'), false);
    assert.equal(scrubbed.toLowerCase().includes('carol_pii'), false);
    assert.equal(scrubbed.includes('ASIAIOSFODNN7EXAMPLE'), false);
    assert.ok(scrubbed.includes('[REDACTED]'));

    // 2. `assertSafeWisdomSlug` & `role-tactics` / `topicAliases` reject `__proto__`, `---`, traversal, colons, and >48 chars
    for (const badSlug of ['', '__proto__', 'constructor', 'prototype', '---', '.', '..', '../escape', 'a/b', 'a\\b', 'a:b', 'x'.repeat(49)]) {
      assert.throws(() => assertSafeWisdomSlug(badSlug), isCode('UNSAFE_WISDOM_SLUG'));
    }
    assert.throws(
      () =>
        validateRetroProposal({
          wisdomDir,
          proposal: {
            ops: [sampleKbOp({ domain: 'role-tactics', category: 'role-tactics', topicFamily: '__proto__' })],
          },
        }),
      isCode('UNSAFE_WISDOM_SLUG')
    );

    // 3. `retro validate --file` blocks `..` traversal and symbolic links
    const traversalRes = runNode(LEDGER_CLI, ['retro', 'validate', '--cwd', ws, '--file', '../outside.json', '--wisdom-dir', wisdomDir, '--json']);
    assert.notEqual(traversalRes.status, 0);
    assert.equal(JSON.parse(traversalRes.stdout).code, 'UNSAFE_WISDOM_PATH');

    const realProp = path.join(ws, 'real-prop.json');
    const symProp = path.join(ws, 'sym-prop.json');
    fs.writeFileSync(realProp, JSON.stringify({ ops: [sampleKbOp()] }), 'utf8');
    let symCreated = false;
    try {
      fs.symlinkSync(realProp, symProp, 'file');
      symCreated = true;
    } catch {
      symCreated = false;
    }
    if (symCreated) {
      const symRes = runNode(LEDGER_CLI, ['retro', 'validate', '--cwd', ws, '--file', 'sym-prop.json', '--wisdom-dir', wisdomDir, '--json']);
      assert.notEqual(symRes.status, 0);
      assert.equal(JSON.parse(symRes.stdout).code, 'SYMLINK_FORBIDDEN_IN_WISDOM');
    }

    // 4. Tightened `@res-curator` write scope & Roo `curator.rooFileRegex`
    const rooRe = new RegExp(ROLE_SUFFIX_META.curator.rooFileRegex);
    for (const allowedRel of [
      'work/plan/RETRO_REPORT.md',
      `.${SLUG}/memory/retro-harvest.json`,
      `.${SLUG}/memory/retro-proposal.json`,
    ]) {
      assert.equal(checkSwarmOwnership({ cwd: ws, filePath: allowedRel, explicitRole: 'res-curator' }).allowed, true, allowedRel);
      assert.equal(rooRe.test(allowedRel), true, `Roo regex must allow ${allowedRel}`);
    }
    for (const deniedRel of [
      `.${SLUG}/project.json`,
      `.${SLUG}/ledger.jsonl`,
      `.${SLUG}/memory/portfolio.json`,
      `.${SLUG}/memory/decisions.jsonl`,
      `.${SLUG}/memory/retro-history.jsonl`,
      `.${SLUG}/board/messages.jsonl`,
    ]) {
      assert.equal(checkSwarmOwnership({ cwd: ws, filePath: deniedRel, explicitRole: 'res-curator' }).allowed, false, deniedRel);
      assert.equal(rooRe.test(deniedRel), false, `Roo regex must block ${deniedRel}`);
    }
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T175. [v2.2 Hardening · F7] Rejects calendar rollover (2026-02-31) & trailing garbage in normalizeIsoDate and clamps future imported dates (2099-12-31) to todayDate', () => {
  const wisdomDir = makeTmpDir('eureka-t175-wisdom-');
  try {
    // 1. Strict calendar & format validation
    assert.equal(normalizeIsoDate('2024-02-29'), '2024-02-29'); // valid leap day
    for (const badDate of ['2026-02-31', '2025-02-29', '2026-04-31', '2026-13-01', '2026-01-01-injected-garbage', '2026-01-01T99:00:00Z']) {
      assert.throws(() => normalizeIsoDate(badDate), isCode('INVALID_DATE_FORMAT'), `Expected "${badDate}" to fail`);
    }

    // 2. Future-dated bundle entries (`2099-12-31`) & inverted `createdAt > updatedAt` are clamped on import
    const imp = importWisdomBundle({
      wisdomDir,
      nowDate: '2026-06-15',
      bundle: {
        bundleSchemaVersion: 1,
        methodology: [
          {
            axis: '04-break-deadlocks',
            title: '未来时间戳方法论导入自动截断到当日防永生霸榜',
            coreAction: '外部导入包的未来日期一律截断至导入当日，确保时间衰减公平生效。',
            createdAt: '2099-12-31',
            updatedAt: '2099-12-31',
          },
        ],
        cards: [
          {
            ...sampleKbOp({ title: '未来时间戳知识卡导入防永生验证' }),
            createdAt: '2088-05-01',
            updatedAt: '2099-12-31',
          },
          {
            ...sampleKbOp({
              domain: 'systems-net',
              topicFamily: 'clock-skew-guard',
              title: '创建时间晚于更新时间的反转卡片自动对齐修正',
              summary: '当导入数据创建时间晚于更新时间时自动将创建时间钳制为不晚于更新时间。',
            }),
            createdAt: '2026-06-10',
            updatedAt: '2026-03-01',
          },
        ],
        deprecated: [
          {
            id: 'KB-9999',
            layer: 'knowledge-base',
            title: '未来退休墓碑时间戳截断测试',
            retiredAt: '2099-12-31T00:00:00.000Z',
          },
        ],
      },
    });
    assert.equal(imp.importedMethodology, 1);
    assert.equal(imp.importedCards, 2);

    const idx = JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8'));
    const importedM = idx.methodology.find((m) => m.id === 'M-19');
    assert.equal(importedM.createdAt, '2026-06-15');
    assert.equal(importedM.updatedAt, '2026-06-15');

    const futureCard = idx.cards.find((c) => c.topicFamily === 'kv-cache-quantization');
    assert.equal(futureCard.createdAt, '2026-06-15');
    assert.equal(futureCard.updatedAt, '2026-06-15');

    const invertedCard = idx.cards.find((c) => c.topicFamily === 'clock-skew-guard');
    assert.equal(invertedCard.updatedAt, '2026-03-01');
    assert.equal(invertedCard.createdAt, '2026-03-01');

    // Verify clamped card properly becomes stale (`>180d`) 181 days after `2026-06-15` (`2026-12-13`)!
    const qLater = queryWisdom({ wisdomDir, domain: 'ai-ml', query: '未来时间戳知识卡', nowDate: '2026-12-14' });
    assert.equal(qLater.cardMatches[0].isStale, true);
  } finally {
    rmTmp(wisdomDir);
  }
});

test('T176. [v2.2 Hardening · F8] buildWorkerWisdomInjection & seed overlay recover gracefully from 0-byte/corrupt JSON, and readWisdomIndexFast isolates structuredClone mutations & detects same-size atomic renames', () => {
  const corruptWisdomDir = makeTmpDir('eureka-t176-corrupt-');
  const cleanWisdomDir = makeTmpDir('eureka-t176-clean-');
  const brokenPluginDir = makeTmpDir('eureka-t176-badplugin-');
  try {
    // 1. 0-byte and malformed `index.json` return `''` from `buildWorkerWisdomInjection` instead of crashing worker spawn!
    fs.writeFileSync(path.join(corruptWisdomDir, 'index.json'), '', 'utf8');
    assert.equal(buildWorkerWisdomInjection({ wisdomDir: corruptWisdomDir, csDomain: 'ai-ml', topicTitle: 'kv' }), '');
    fs.writeFileSync(path.join(corruptWisdomDir, 'index.json'), '{corrupt-json', 'utf8');
    assert.equal(buildWorkerWisdomInjection({ wisdomDir: corruptWisdomDir, csDomain: 'ai-ml', topicTitle: 'kv' }), '');

    // 2. Corrupt `promoted-methodology.json` in `PLUGIN_ROOT` does not crash `ensureWisdomInitialized`
    const overlayDir = path.join(brokenPluginDir, 'skills', SLUG, 'references');
    fs.mkdirSync(overlayDir, { recursive: true });
    fs.writeFileSync(path.join(overlayDir, 'promoted-methodology.json'), '{broken-overlay-json', 'utf8');
    withEnv({ PLUGIN_ROOT: brokenPluginDir }, () => {
      const initRes = ensureWisdomInitialized({ wisdomDir: cleanWisdomDir, slug: SLUG, nowDate: '2026-05-01' });
      assert.equal(initRes.methodologyCount, 18);
    });

    // 3. Warm cache, verify failed vote doesn't mutate cache, and verify equal-byte-size atomic rename invalidates cache via ino/birthtimeMs/ctimeMs!
    const q1 = queryWisdom({ wisdomDir: cleanWisdomDir, query: '反常样本', nowDate: '2026-05-01' });
    assert.equal(q1.methodologyMatches[0].updatedAt, '2026-05-01');

    assert.throws(() => voteWisdom({ wisdomDir: cleanWisdomDir, id: 'M-99', vote: 'up', nowDate: '2026-05-02' }), isCode('UNKNOWN_WISDOM_ID'));

    // Perform an equal-byte-length external atomic rename (`2026-05-01` -> `2026-11-25`, identical byte size!)
    const indexPath = path.join(cleanWisdomDir, 'index.json');
    const rawBefore = fs.readFileSync(indexPath, 'utf8');
    const rawAfter = rawBefore.replaceAll('"2026-05-01"', '"2026-11-25"');
    assert.equal(Buffer.byteLength(rawAfter), Buffer.byteLength(rawBefore));
    const extTmp = `${indexPath}.ext-tmp`;
    fs.writeFileSync(extTmp, rawAfter, 'utf8');
    fs.renameSync(extTmp, indexPath);

    const q2 = queryWisdom({ wisdomDir: cleanWisdomDir, query: '反常样本', nowDate: '2026-11-26' });
    assert.equal(q2.methodologyMatches[0].updatedAt, '2026-11-25', 'Equal-size atomic rename must miss old cache via ino/ctimeMs/birthtimeMs');
  } finally {
    rmTmp(corruptWisdomDir);
    rmTmp(cleanWisdomDir);
    rmTmp(brokenPluginDir);
  }
});

test('T177. [v2.2 Hardening · F9] lib-hook-adapter normalizes eureka-research-swarm-curator & curator shards, and topic-prune / snapshot / rollback clear Windows 0o444 read-only attributes cleanly', () => {
  const wisdomDir = makeTmpDir('eureka-t177-wisdom-');
  const ws = makeTmpDir('eureka-t177-ws-');
  try {
    // 1. Canonical role normalization in `lib-hook-adapter.mjs` (zero duplicate shim in stop-gate.mjs)
    assert.deepEqual(normalizeAgentTypeToRole(`${SLUG}-curator`, SLUG), {
      role: 'res-curator',
      isCoordinator: false,
      matchedPlugin: true,
    });
    assert.deepEqual(normalizeAgentTypeToRole('ers-curator-2', SLUG), {
      role: 'res-curator-2',
      isCoordinator: false,
      matchedPlugin: true,
    });
    assert.deepEqual(normalizeAgentTypeToRole('res-curator', SLUG), {
      role: 'res-curator',
      isCoordinator: false,
      matchedPlugin: true,
    });
    assert.deepEqual(normalizeExplicitRoleEnv('curator-1', SLUG), {
      role: 'res-curator-1',
      isCoordinator: false,
      active: true,
    });
    assert.deepEqual(normalizeAgentTypeToRole('Explore', SLUG), {
      role: null,
      isCoordinator: false,
      matchedPlugin: false,
    });

    // 2. Windows `0o444` read-only survival across topic prune, snapshot overwrite, and rollbackWisdom
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-10' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'autonomous' });

    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-12-10',
      proposal: {
        ops: [
          sampleKbOp(),
          sampleKbOp({
            domain: 'role-tactics',
            category: 'role-tactics',
            topicFamily: 'res-specialist',
            title: '训练发散前先检查梯度累积步数与学习率缩放比例一致',
            summary: '修改有效批大小时同步线性或平方根缩放学习率避免首轮梯度爆炸。',
          }),
        ],
      },
    });
    applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-12-10' });

    // Lock markdown files & snapshot files with `0o444` read-only mode
    const roTargets = [
      path.join(wisdomDir, '02-knowledge-base', 'ai-ml', 'kv-cache-quantization', 'verified-insights.md'),
      path.join(wisdomDir, '02-knowledge-base', 'ai-ml', 'kv-cache-quantization', '_overview.md'),
      path.join(wisdomDir, '02-knowledge-base', 'role-tactics', 'res-specialist.md'),
      path.join(wisdomDir, 'snapshots', 'gen-001', 'index.json'),
      path.join(wisdomDir, '01-methodology', '01-see-big-from-small.md'),
    ];
    for (const f of roTargets) {
      fs.chmodSync(f, 0o444);
    }

    // Delete both cards -> prunes `0o444` `kv-cache-quantization/` dir and `0o444` `res-specialist.md` cleanly!
    proposeRetro({
      cwd: ws,
      wisdomDir,
      nowDate: '2026-12-11',
      proposal: {
        ops: [
          { op: 'DELETE', layer: 'knowledge-base', id: 'KB-0001', reason: '测试只读目录清理' },
          { op: 'DELETE', layer: 'knowledge-base', id: 'KB-0002', reason: '测试只读角色卡清理' },
        ],
      },
    });
    const delRes = applyRetro({ cwd: ws, wisdomDir, auto: true, nowDate: '2026-12-11' });
    assert.equal(delRes.cardCount, 0);
    assert.equal(fs.existsSync(path.join(wisdomDir, '02-knowledge-base', 'ai-ml', 'kv-cache-quantization')), false);
    assert.equal(fs.existsSync(path.join(wisdomDir, '02-knowledge-base', 'role-tactics', 'res-specialist.md')), false);

    // Mark active `01-methodology` file `0o444` and roll back to `gen-002` -> succeeds without `EPERM`!
    fs.chmodSync(path.join(wisdomDir, '01-methodology', '01-see-big-from-small.md'), 0o444);
    const rbRes = rollbackWisdom({ wisdomDir, toGen: 'gen-002' });
    assert.equal(rbRes.restoredGeneration, 'gen-002');
    assert.equal(rbRes.cardCount, 2);
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T178. [v2.2 Hardening · F10 & RT-1] Blocks same-turn project.json disk-flip + retro apply / retro harvest / decision approve external TCB seal laundering and preserves post-turn rollback', () => {
  const wisdomDir = makeTmpDir('eureka-t178-wisdom-');
  const ws = makeTmpDir('eureka-t178-ws-');
  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-12' });
    initProjectWorkspace({ cwd: ws, mode: 'greenfield', interactionMode: 'interactive' });
    const projPath = path.join(ws, `.${SLUG}`, 'project.json');

    // 1. Propose `RETRO-001` in manual mode (`awaitingTurnYield: true` sealed in external TCB `retroSeal`)
    const prop = proposeRetro({ cwd: ws, wisdomDir, nowDate: '2026-12-12', proposal: { ops: [sampleKbOp()] } });
    assert.equal(prop.retroId, 'RETRO-001');

    // Same-turn disk flip of `awaitingTurnYield = false` followed by `retro apply --choice A` (zero Stop hook!)
    const snap1 = capturePreTurnSnapshot({ cwd: ws, role: 'coordinator', sessionId: 'rt1-same-turn-flip' });
    const flippedProj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
    flippedProj.pendingRetroApproval.awaitingTurnYield = false;
    fs.writeFileSync(projPath, JSON.stringify(flippedProj, null, 2) + '\n', 'utf8');

    const sneakyApply = runNode(LEDGER_CLI, [
      'retro',
      'apply',
      '--cwd',
      ws,
      '--choice',
      'A',
      '--wisdom-dir',
      wisdomDir,
      '--now',
      '2026-12-12',
      '--json',
    ]);
    assert.notEqual(sneakyApply.status, 0, 'Same-turn disk flip + retro apply must fail closed');
    assert.equal(JSON.parse(sneakyApply.stdout).code, 'SELF_APPROVAL_SAME_TURN_BLOCKED');
    assert.equal(JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8')).cards.length, 0);

    // TCB `retroSeal` was NOT laundered -> `verifyAndRollbackPostTurn` rolls `project.json` back byte-for-byte!
    const rb1 = verifyAndRollbackPostTurn({
      snapshot: snap1.snapshot,
      cwd: ws,
      role: 'coordinator',
      cleanupSnapshot: true,
    });
    assert.equal(rb1.ok, false);
    assert.ok(rb1.rolledBackFiles.includes(`.${SLUG}/project.json`));
    assert.equal(readProject(ws).pendingRetroApproval.awaitingTurnYield, true);

    // 2. Disk-editing `retroMode = "off"` / clearing `pendingRetroApproval` + running `retro harvest` MUST NOT launder `retroSeal`!
    const snap2 = capturePreTurnSnapshot({ cwd: ws, role: 'coordinator', sessionId: 'rt1-harvest-launder' });
    const tamperedModeProj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
    tamperedModeProj.retroMode = 'off';
    tamperedModeProj.pendingRetroApproval = null;
    fs.writeFileSync(projPath, JSON.stringify(tamperedModeProj, null, 2) + '\n', 'utf8');

    const sneakyHarvest = runNode(LEDGER_CLI, ['retro', 'harvest', '--cwd', ws, '--json']);
    assert.notEqual(sneakyHarvest.status, 0);
    assert.equal(JSON.parse(sneakyHarvest.stdout).code, 'SELF_APPROVAL_SAME_TURN_BLOCKED');

    const rb2 = verifyAndRollbackPostTurn({
      snapshot: snap2.snapshot,
      cwd: ws,
      role: 'coordinator',
      cleanupSnapshot: true,
    });
    assert.equal(rb2.ok, false);
    assert.ok(rb2.rolledBackFiles.includes(`.${SLUG}/project.json`));
    assert.equal(readProject(ws).retroMode, 'manual');
    assert.equal(readProject(ws).pendingRetroApproval.retroId, 'RETRO-001');

    // Genuine Stop yield -> Choice C settles RETRO-001 cleanly
    runHook(STOP_HOOK, ['--host', 'codex'], {
      cwd: ws,
      hook_event_name: 'Stop',
      session_id: 'codex-t178-stop',
      turn_id: 'turn-t178-1',
      last_assistant_message: '请拍板 RETRO_REPORT.md',
    });
    applyRetro({ cwd: ws, wisdomDir, choice: 'C', nowDate: '2026-12-12' });

    // Even when `pendingRetroApproval === null`, disk-flipping `retroMode = "off"` + `retro harvest` throws `RETRO_GOVERNANCE_TAMPERED`
    // and disk-flipping `interactionMode = "autonomous"` + `setRetroPolicy` throws `DECISION_GOVERNANCE_TAMPERED`!
    const preCleanBytes = fs.readFileSync(projPath, 'utf8');
    const flipOff = JSON.parse(preCleanBytes);
    flipOff.retroMode = 'off';
    fs.writeFileSync(projPath, JSON.stringify(flipOff, null, 2) + '\n', 'utf8');
    assert.throws(() => harvestSessionSignals({ cwd: ws }), isCode('RETRO_GOVERNANCE_TAMPERED'));

    const flipInt = JSON.parse(preCleanBytes);
    flipInt.interactionMode = 'autonomous';
    fs.writeFileSync(projPath, JSON.stringify(flipInt, null, 2) + '\n', 'utf8');
    assert.throws(() => setRetroPolicy({ cwd: ws, mode: 'auto' }), isCode('DECISION_GOVERNANCE_TAMPERED'));
    fs.writeFileSync(projPath, preCleanBytes, 'utf8');

    // 3. Symmetric `decision approve` same-turn disk-flip block (`assertProjectMatchesDecisionSeal`)
    requestOrRecordDecision({
      cwd: ws,
      kind: 'CUSTOM_DEVIATION',
      title: '测试决策卡防同轮篡改自批',
      originalPlan: '原方案',
      empiricalFinding: '新发现',
      options: [
        { key: 'A', label: '采纳' },
        { key: 'B', label: '保持' },
      ],
      recommended: 'A',
      requireTurnYield: true,
    });
    const decFlipped = JSON.parse(fs.readFileSync(projPath, 'utf8'));
    assert.equal(decFlipped.pendingUserDecision.awaitingTurnYield, true);
    decFlipped.pendingUserDecision.awaitingTurnYield = false;
    fs.writeFileSync(projPath, JSON.stringify(decFlipped, null, 2) + '\n', 'utf8');
    assert.throws(() => approveDecision({ cwd: ws, choice: 'A' }), isCode('SELF_APPROVAL_SAME_TURN_BLOCKED'));
  } finally {
    rmTmp(wisdomDir);
    rmTmp(ws);
  }
});

test('T179. [v2.2 Hardening · F11 & RT-2] Blocks active non-curator CLI worker EUREKA_SWARM_ROLE=res-curator child-env spoofing via EUREKA_SWARM_TURN_TOKEN lease, supports parallel authenticated @res-curator turns, and locks retro vote / harvest', () => {
  const wisdomDir = makeTmpDir('eureka-t179-wisdom-');
  const wsAuto = makeTmpDir('eureka-t179-ws-auto-');
  const wsManual = makeTmpDir('eureka-t179-ws-man-');
  const extTmp = makeTmpDir('eureka-t179-ext-');
  let libChild = null;
  let curChild = null;

  try {
    ensureWisdomInitialized({ wisdomDir, nowDate: '2026-12-13' });
    initProjectWorkspace({ cwd: wsAuto, mode: 'greenfield', interactionMode: 'autonomous' });
    initProjectWorkspace({ cwd: wsManual, mode: 'greenfield', interactionMode: 'interactive' });

    // 1. Unspoofed non-curator worker (`res-specialist`) cannot run `retro vote` or `retro harvest`
    withEnv({ EUREKA_SWARM_ROLE: 'res-specialist', EUREKA_SWARM_WORKER_MODE: 'cli' }, () => {
      assert.throws(
        () => voteWisdom({ cwd: wsAuto, wisdomDir, id: 'M-01', vote: 'down', nowDate: '2026-12-13' }),
        isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL')
      );
      assert.throws(() => harvestSessionSignals({ cwd: wsAuto }), isCode('FORBIDDEN_WORKER_GOVERNANCE_APPROVAL'));
    });

    // 2. Active `@res-librarian` CLI worker turn with TCB turn-token lease spawning `os.tmpdir()` child with spoofed `EUREKA_SWARM_ROLE=res-curator`
    const libToken = crypto.randomBytes(24).toString('hex');
    const libTokenSha = crypto.createHash('sha256').update(libToken, 'utf8').digest('hex');
    libChild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore', windowsHide: true });
    const boardDir = path.join(wsAuto, `.${SLUG}`, 'board');
    fs.mkdirSync(boardDir, { recursive: true });
    atomicWriteJson(path.join(boardDir, 'roster.json'), {
      members: {
        'res-librarian': {
          name: 'res-librarian',
          executionMode: 'cli',
          state: 'working',
          pid: libChild.pid,
          cwd: wsAuto,
        },
      },
    });
    registerActiveCliWorkerLease({
      pid: libChild.pid,
      workerName: 'res-librarian',
      mainRoot: wsAuto,
      cwd: wsAuto,
      tokenSha256: libTokenSha,
      slug: SLUG,
    });

    for (const spoofToken of [libToken, '', 'deadbeef'.repeat(6)]) {
      const spoofEnv = {
        ...process.env,
        PLUGIN_ROOT: PLUGIN_DIR,
        SWARM_STATE_ROOT: STATE_DIR,
        EUREKA_SWARM_ROLE: 'res-curator',
        EUREKA_SWARM_WORKER_MODE: 'cli',
      };
      if (spoofToken) spoofEnv.EUREKA_SWARM_TURN_TOKEN = spoofToken;
      else delete spoofEnv.EUREKA_SWARM_TURN_TOKEN;

      const spoofPropose = spawnSync(
        process.execPath,
        [LEDGER_CLI, 'retro', 'propose', '--cwd', wsAuto, '--wisdom-dir', wisdomDir, '--proposal', JSON.stringify({ ops: [sampleKbOp()] }), '--json'],
        { cwd: extTmp, encoding: 'utf8', env: spoofEnv, windowsHide: true }
      );
      assert.notEqual(spoofPropose.status, 0);
      assert.equal(JSON.parse(spoofPropose.stdout).code, 'FORBIDDEN_WORKER_RETRO_PROPOSAL');

      const spoofVote = spawnSync(
        process.execPath,
        [LEDGER_CLI, 'retro', 'vote', '--cwd', wsAuto, '--wisdom-dir', wisdomDir, '--id', 'M-01', '--vote', 'down', '--json'],
        { cwd: extTmp, encoding: 'utf8', env: spoofEnv, windowsHide: true }
      );
      assert.notEqual(spoofVote.status, 0);
      assert.equal(JSON.parse(spoofVote.stdout).code, 'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL');

      const spoofHarvest = spawnSync(
        process.execPath,
        [LEDGER_CLI, 'retro', 'harvest', '--cwd', wsAuto, '--json'],
        { cwd: extTmp, encoding: 'utf8', env: spoofEnv, windowsHide: true }
      );
      assert.notEqual(spoofHarvest.status, 0);
      assert.equal(JSON.parse(spoofHarvest.stdout).code, 'FORBIDDEN_WORKER_GOVERNANCE_APPROVAL');
    }

    // Confirm zero poisoning of global wisdom (`0` cards, `M-01` netScore === `0`)!
    const idxAfterSpoof = JSON.parse(fs.readFileSync(path.join(wisdomDir, 'index.json'), 'utf8'));
    assert.equal(idxAfterSpoof.cards.length, 0);
    assert.equal(idxAfterSpoof.methodology.find((m) => m.id === 'M-01').netScore, 0);

    // 3. Parallel `@res-curator` CLI worker holding its authentic TCB-bound `EUREKA_SWARM_TURN_TOKEN` succeeds alongside active `@res-librarian`!
    const curToken = crypto.randomBytes(24).toString('hex');
    const curTokenSha = crypto.createHash('sha256').update(curToken, 'utf8').digest('hex');
    curChild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore', windowsHide: true });
    atomicWriteJson(path.join(boardDir, 'roster.json'), {
      members: {
        'res-librarian': { name: 'res-librarian', executionMode: 'cli', state: 'working', pid: libChild.pid, cwd: wsAuto },
        'res-curator': { name: 'res-curator', executionMode: 'cli', state: 'working', pid: curChild.pid, cwd: wsAuto },
      },
    });
    registerActiveCliWorkerLease({
      pid: curChild.pid,
      workerName: 'res-curator',
      mainRoot: wsAuto,
      cwd: wsAuto,
      tokenSha256: curTokenSha,
      slug: SLUG,
    });

    const curEnv = {
      EUREKA_SWARM_ROLE: 'res-curator',
      EUREKA_SWARM_WORKER_MODE: 'cli',
      EUREKA_SWARM_TURN_TOKEN: curToken,
    };
    const okHarv = runNode(LEDGER_CLI, ['retro', 'harvest', '--cwd', wsAuto, '--json'], { env: curEnv });
    assert.equal(okHarv.status, 0, okHarv.stderr || okHarv.stdout);
    const okProp = runNode(
      LEDGER_CLI,
      ['retro', 'propose', '--cwd', wsAuto, '--wisdom-dir', wisdomDir, '--now', '2026-12-13', '--proposal', JSON.stringify({ ops: [sampleKbOp()] }), '--json'],
      { env: curEnv }
    );
    assert.equal(okProp.status, 0, okProp.stderr || okProp.stdout);
    const okApp = runNode(
      LEDGER_CLI,
      ['retro', 'apply', '--cwd', wsAuto, '--auto', '--wisdom-dir', wisdomDir, '--now', '2026-12-13', '--json'],
      { env: curEnv }
    );
    assert.equal(okApp.status, 0, okApp.stderr || okApp.stdout);
    assert.equal(JSON.parse(okApp.stdout).status, 'AUTO_APPLIED');

    // Clean up active CLI leases before testing manual-mode pendingRetroApproval lock
    unregisterActiveCliWorkerLease(libChild.pid);
    unregisterActiveCliWorkerLease(curChild.pid);
    libChild.kill();
    curChild.kill();
    libChild = null;
    curChild = null;

    // 4. Active `pendingRetroApproval` blocks both `retro vote` and `retro harvest` (`RETRO_APPROVAL_REQUIRED`)
    proposeRetro({
      cwd: wsManual,
      wisdomDir,
      nowDate: '2026-12-14',
      proposal: { ops: [sampleKbOp({ domain: 'se-pl', topicFamily: 'type-state', title: '编译期类型状态机消除运行时非法顺序调用' })] },
    });
    assert.throws(
      () => voteWisdom({ cwd: wsManual, wisdomDir, id: 'M-01', vote: 'up', nowDate: '2026-12-14' }),
      isCode('RETRO_APPROVAL_REQUIRED')
    );
    assert.throws(() => harvestSessionSignals({ cwd: wsManual }), isCode('RETRO_APPROVAL_REQUIRED'));
  } finally {
    for (const ch of [libChild, curChild]) {
      if (ch && ch.pid) {
        unregisterActiveCliWorkerLease(ch.pid);
        try {
          ch.kill();
        } catch (killErr) {
          if (killErr && killErr.code !== 'ESRCH') throw killErr;
        }
      }
    }
    rmTmp(wisdomDir);
    rmTmp(wsAuto);
    rmTmp(wsManual);
    rmTmp(extTmp);
  }
});
