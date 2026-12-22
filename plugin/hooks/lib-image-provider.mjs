/**
 * Eureka Research Swarm v3.1.0 — Custom OpenAI-Compatible Image Relay Manager, 0600 Secret Storage,
 * Per-Topic Non-Secret Overview Policy & Finalization-Only `@res-illustrator` Launch Gate.
 * Layer-0/1 foundation purity invariant: imports ONLY `node:*` built-ins and `./lib-swarm-scope.mjs`.
 */
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as https from 'node:https';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS, atomicWriteJson, homeDir, inspectTopicFinalizationEligibility,
  isPlainObject, pluginSlug, resolveCanonicalProjectRoot, stateRoot,
} from './lib-swarm-scope.mjs';

export const OVERVIEW_IMAGE_POLICIES = Object.freeze(['relay', 'tier3-approved', 'local-import']);
const VALID_POLICY_SET = new Set(OVERVIEW_IMAGE_POLICIES);
const VALID_WIRE_FORMATS = new Set(['auto', 'openai-images', 'chat-completions']);
const VALID_OVERVIEW_STYLES = new Set([
  'nature-gigapath', 'clean-swimlane-3d', 'systems-layered-stack',
  'agentic-code-loop', 'contrast-teaser-route', 'algebraic-matrix-duality',
]);
const TOPIC_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SECRET_SCRUB_RE = /\b(?:sk|rk|pk)-[A-Za-z0-9_-]{8,}\b/g;

const makeProviderError = (code, msg) => Object.assign(new Error(`${code}: ${msg}`), { code });
const safeLstat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const trimStr = (v) => (typeof v === 'string' ? v.trim() : '');

function scrubSecrets(text, explicitSecret = '') {
  let out = String(text || '');
  if (explicitSecret && explicitSecret.length >= 4) out = out.split(explicitSecret).join('[REDACTED]');
  return out.replace(SECRET_SCRUB_RE, '[REDACTED]');
}

function resolveHomeForEnv(env = process.env) {
  for (const k of ['EUREKA_USER_HOME', 'USERPROFILE', 'HOME']) {
    if (trimStr(env?.[k])) return path.resolve(trimStr(env[k]));
  }
  return path.resolve(homeDir() || os.homedir());
}

export function resolveImageProviderConfigPath(env = process.env) {
  if (trimStr(env?.EUREKA_IMAGE_CONFIG_PATH)) return path.resolve(trimStr(env.EUREKA_IMAGE_CONFIG_PATH));
  if (trimStr(env?.EUREKA_USER_HOME)) return path.join(path.resolve(trimStr(env.EUREKA_USER_HOME)), `.${pluginSlug()}`, 'image-provider.json');
  if (trimStr(env?.SWARM_STATE_ROOT)) return path.join(path.resolve(trimStr(env.SWARM_STATE_ROOT)), 'image-provider.json');
  return path.join(resolveHomeForEnv(env), `.${pluginSlug()}`, 'image-provider.json');
}

export function maskApiKey(rawKey) {
  const clean = trimStr(rawKey);
  if (!clean) return '';
  const prefix = /^sk-/i.test(clean) ? 'sk-' : /^[a-z]{2}-/i.test(clean) ? clean.slice(0, 3) : 'sk-';
  return clean.length < 10 ? `${prefix}****` : `${prefix}****${clean.slice(-4)}`;
}

export function normalizeRelayBaseUrl(rawBaseUrl) {
  const raw = trimStr(rawBaseUrl);
  if (!raw) throw makeProviderError('INVALID_IMAGE_BASE_URL', 'Image relay baseUrl must be a non-empty http(s) URL.');
  let parsed;
  try { parsed = new URL(raw); } catch {
    throw makeProviderError('INVALID_IMAGE_BASE_URL', `Invalid image relay baseUrl "${scrubSecrets(raw)}".`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw makeProviderError('INVALID_IMAGE_BASE_URL', `Image relay baseUrl must use http:// or https:// (got "${parsed.protocol}").`);
  }
  const pathname = parsed.pathname.replace(/\/+$/g, '')
    .replace(/\/images\/(?:generations|edits)$/i, '')
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '');
  const rootPath = /\/v1$/i.test(pathname) ? pathname.slice(0, -3) : pathname;
  const baseOrigin = `${parsed.origin}${rootPath}`, v1BaseUrl = `${baseOrigin}/v1`;
  return { baseOrigin, v1BaseUrl, generationsUrl: `${v1BaseUrl}/images/generations`, editsUrl: `${v1BaseUrl}/images/edits` };
}

function readPersistedConfigSafe(env = process.env) {
  const primaryPath = resolveImageProviderConfigPath(env);
  const candidates = [primaryPath];
  if (!trimStr(env?.EUREKA_IMAGE_CONFIG_PATH) && !trimStr(env?.EUREKA_USER_HOME) && !trimStr(env?.SWARM_STATE_ROOT)) {
    const fallbackStatePath = path.join(path.resolve(stateRoot()), 'image-provider.json');
    if (fallbackStatePath !== primaryPath) candidates.push(fallbackStatePath);
  }
  for (const cfgPath of candidates) {
    const st = safeLstat(cfgPath);
    if (!st || st.isSymbolicLink() || !st.isFile() || st.size === 0) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (isPlainObject(parsed)) return { cfgPath, data: parsed };
    } catch { /* ignore corrupt file */ }
  }
  return { cfgPath: primaryPath, data: null };
}

function writeRestrictedJson0600(targetPath, obj) {
  const dir = path.dirname(targetPath), dirSt = safeLstat(dir);
  if (dirSt && dirSt.isSymbolicLink()) throw makeProviderError('SYMLINK_FORBIDDEN_IN_IMAGE_CONFIG', `Refusing symlink dir "${dir}".`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const curSt = safeLstat(targetPath);
  if (curSt && (curSt.isSymbolicLink() || !curSt.isFile())) {
    throw makeProviderError('SYMLINK_FORBIDDEN_IN_IMAGE_CONFIG', `Refusing symlink/non-file "${targetPath}".`);
  }
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(obj, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(tmpPath, 0o600); } catch { /* Windows best-effort */ }
  try {
    try { fs.renameSync(tmpPath, targetPath); } catch { fs.copyFileSync(tmpPath, targetPath); }
    try { fs.chmodSync(targetPath, 0o600); } catch { /* Windows best-effort */ }
  } finally {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch { /* ignore */ }
  }
}

export function resolveEffectiveImageProvider({ includeSecret = false, env = process.env } = {}) {
  const { cfgPath, data: fileCfg } = readPersistedConfigSafe(env);
  const envKey = trimStr(env?.EUREKA_IMAGE_API_KEY), envUrl = trimStr(env?.EUREKA_IMAGE_BASE_URL);
  const envModel = trimStr(env?.EUREKA_IMAGE_MODEL), envWire = trimStr(env?.EUREKA_IMAGE_WIRE_FORMAT);
  const fileKey = trimStr(fileCfg?.apiKey), fileUrl = trimStr(fileCfg?.baseUrl);
  const oaKey = trimStr(env?.OPENAI_API_KEY), oaUrl = trimStr(env?.OPENAI_BASE_URL);

  let source = 'none', rawKey = '', rawUrl = '', model = 'gpt-image-1.5', wireFormat = 'auto', providerName = '', timeoutMs = 90000;
  if (envKey) {
    source = 'env:EUREKA_IMAGE'; rawKey = envKey; rawUrl = envUrl || fileUrl || oaUrl || 'https://api.openai.com/v1';
    model = envModel || fileCfg?.model || 'gpt-image-1.5'; wireFormat = envWire || fileCfg?.wireFormat || 'auto';
    providerName = 'env-eureka-image-relay';
  } else if (fileKey && fileUrl) {
    source = 'config:image-provider.json'; rawKey = fileKey; rawUrl = envUrl || fileUrl;
    model = envModel || fileCfg.model || 'gpt-image-1.5'; wireFormat = fileCfg.wireFormat || 'auto';
    providerName = fileCfg.providerName || 'custom-openai-relay';
    timeoutMs = Number(fileCfg.timeoutMs) > 0 ? Number(fileCfg.timeoutMs) : 90000;
  } else if (oaKey) {
    source = 'env:OPENAI'; rawKey = oaKey; rawUrl = envUrl || oaUrl || 'https://api.openai.com/v1';
    model = envModel || 'gpt-image-1.5'; providerName = oaUrl ? 'env-openai-custom-base' : 'env-openai-default';
  }

  const emptyBase = {
    configured: false, source: 'none', configPath: cfgPath, providerName: '', baseUrl: '', v1BaseUrl: '',
    generationsUrl: '', editsUrl: '', model: 'gpt-image-1.5', wireFormat: 'auto', timeoutMs: 90000,
    maskedKey: '', lastVerifiedAt: null, lastVerifyStatus: null,
  };
  if (!rawKey || !rawUrl) return emptyBase;
  let norm;
  try { norm = normalizeRelayBaseUrl(rawUrl); } catch {
    return { ...emptyBase, source, providerName, model, wireFormat, timeoutMs, maskedKey: maskApiKey(rawKey), lastVerifyStatus: 'ERROR' };
  }
  const fromFile = source === 'config:image-provider.json';
  const out = {
    configured: true, source, configPath: cfgPath, providerName, baseUrl: norm.v1BaseUrl, baseOrigin: norm.baseOrigin,
    v1BaseUrl: norm.v1BaseUrl, generationsUrl: norm.generationsUrl, editsUrl: norm.editsUrl,
    model: trimStr(model) || 'gpt-image-1.5', wireFormat: VALID_WIRE_FORMATS.has(wireFormat) ? wireFormat : 'auto',
    timeoutMs, maskedKey: maskApiKey(rawKey),
    lastVerifiedAt: fromFile ? (fileCfg?.lastVerifiedAt || null) : null,
    lastVerifyStatus: fromFile ? (fileCfg?.lastVerifyStatus || null) : null,
  };
  if (includeSecret === true) out.apiKey = rawKey;
  return out;
}

export function saveImageProviderConfig({
  baseUrl, apiKey, model = 'gpt-image-1.5', wireFormat = 'auto',
  providerName = 'custom-openai-relay', timeoutMs = 90000, env = process.env,
} = {}) {
  const norm = normalizeRelayBaseUrl(baseUrl), cleanKey = trimStr(apiKey);
  if (!cleanKey) throw makeProviderError('MISSING_IMAGE_API_KEY', 'A non-empty --api-key is required for image-config set.');
  const cleanFormat = String(wireFormat || 'auto').trim().toLowerCase();
  if (!VALID_WIRE_FORMATS.has(cleanFormat)) {
    throw makeProviderError('INVALID_WIRE_FORMAT', `wireFormat must be auto, openai-images, or chat-completions (got "${wireFormat}").`);
  }
  const cleanModel = trimStr(model) || 'gpt-image-1.5';
  const cleanProvider = trimStr(providerName) || 'custom-openai-relay';
  const numTimeout = Math.max(1000, Math.floor(Number(timeoutMs) || 90000));
  const cfgPath = resolveImageProviderConfigPath(env), updatedAt = new Date().toISOString();
  writeRestrictedJson0600(cfgPath, {
    schemaVersion: '3.1.0', providerName: cleanProvider, baseUrl: norm.v1BaseUrl, apiKey: cleanKey,
    model: cleanModel, wireFormat: cleanFormat, timeoutMs: numTimeout, updatedAt, lastVerifiedAt: null, lastVerifyStatus: null,
  });
  return {
    ok: true, configPath: cfgPath, providerName: cleanProvider, baseUrl: norm.v1BaseUrl, v1BaseUrl: norm.v1BaseUrl,
    generationsUrl: norm.generationsUrl, editsUrl: norm.editsUrl, model: cleanModel, wireFormat: cleanFormat,
    timeoutMs: numTimeout, maskedKey: maskApiKey(cleanKey), updatedAt,
  };
}

export function clearImageProviderConfig({ env = process.env } = {}) {
  const cfgPath = resolveImageProviderConfigPath(env), existed = Boolean(safeLstat(cfgPath));
  if (existed) fs.rmSync(cfgPath, { force: true });
  return { ok: true, cleared: existed, configPath: cfgPath };
}

function sendHttpJsonRequest({ method, targetUrl, apiKey, bodyObj = null, timeoutMs = 15000 }) {
  return new Promise((resolve) => {
    const parsed = new URL(targetUrl), transport = parsed.protocol === 'https:' ? https : http;
    const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;
    const started = Date.now();
    let settled = false;
    const finish = (res) => { if (!settled) { settled = true; resolve({ ...res, latencyMs: Date.now() - started }); } };
    const req = transport.request({
      protocol: parsed.protocol, hostname: parsed.hostname, port: parsed.port || undefined,
      path: `${parsed.pathname}${parsed.search}`, method,
      headers: {
        Authorization: `Bearer ${apiKey}`, Accept: 'application/json',
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': String(payload.length) } : {}),
      },
    }, (res) => {
      const chunks = []; let total = 0;
      res.on('data', (c) => { if (total < 262144) { chunks.push(c); total += c.length; } });
      res.on('end', () => finish({
        okHttp: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 300,
        status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.setTimeout(Math.max(500, Number(timeoutMs) || 15000), () => req.destroy(new Error(`Request timed out after ${timeoutMs}ms`)));
    req.on('error', (err) => finish({ okHttp: false, status: 0, body: '', error: err instanceof Error ? err.message : String(err) }));
    if (payload) req.write(payload);
    req.end();
  });
}

export async function probeImageProviderConnectivity({ prompt = '', quick = false, timeoutMs = 15000, env = process.env } = {}) {
  const eff = resolveEffectiveImageProvider({ includeSecret: true, env });
  if (!eff.configured || !eff.apiKey) {
    return { ok: false, configured: false, code: 'IMAGE_PROVIDER_UNCONFIGURED', maskedKey: '', error: 'No image provider credentials found.' };
  }
  const secret = eff.apiKey;
  let resp = null, validPayload = false;
  if (quick) {
    resp = await sendHttpJsonRequest({ method: 'GET', targetUrl: `${eff.v1BaseUrl}/models`, apiKey: secret, timeoutMs });
    if (resp.okHttp) validPayload = true;
    else if (resp.status === 404 || resp.status === 405) resp = null;
  }
  if (!resp) {
    resp = await sendHttpJsonRequest({
      method: 'POST', targetUrl: eff.generationsUrl, apiKey: secret, timeoutMs,
      bodyObj: { model: eff.model || 'gpt-image-1.5', prompt: trimStr(prompt) || 'minimalist flat geometric square icon, zero text', size: '1024x1024', n: 1 },
    });
    if (resp.okHttp) {
      try {
        const parsed = JSON.parse(resp.body || '{}'), first = Array.isArray(parsed?.data) ? parsed.data[0] : null;
        validPayload = Boolean((isPlainObject(first) && (typeof first.b64_json === 'string' || typeof first.url === 'string')) || (Array.isArray(parsed?.choices) && parsed.choices.length > 0));
      } catch { validPayload = false; }
    }
  }
  const ok = Boolean(resp.okHttp && validPayload), now = new Date().toISOString(), verifyStatus = ok ? 'OK' : 'ERROR';
  const persisted = readPersistedConfigSafe(env);
  if (persisted.data && eff.source === 'config:image-provider.json') {
    try { writeRestrictedJson0600(persisted.cfgPath, { ...persisted.data, lastVerifiedAt: now, lastVerifyStatus: verifyStatus }); } catch { /* ignore */ }
  }
  const rawErr = resp.error || (resp.status ? `HTTP ${resp.status}: ${String(resp.body || '').slice(0, 180)}` : 'Invalid non-JSON image relay payload');
  return {
    ok, configured: true, source: eff.source, baseUrl: eff.v1BaseUrl, model: eff.model, maskedKey: eff.maskedKey,
    status: resp.status, latencyMs: resp.latencyMs, lastVerifiedAt: now, lastVerifyStatus: verifyStatus,
    ...(ok ? {} : { code: 'IMAGE_PROVIDER_PROBE_FAILED', error: scrubSecrets(rawErr, secret) }),
  };
}

function resolveOverviewPolicyPath(cwd, topicId, slug = pluginSlug()) {
  const cleanTopic = trimStr(topicId);
  if (!cleanTopic || FORBIDDEN_OBJECT_KEYS.has(cleanTopic) || !TOPIC_ID_RE.test(cleanTopic)) {
    throw makeProviderError('INVALID_TOPIC_ID', `Invalid topic identifier "${topicId}".`);
  }
  const canonicalRoot = resolveCanonicalProjectRoot(path.resolve(cwd || process.cwd()), slug);
  return { canonicalRoot, cleanTopic, policyPath: path.join(canonicalRoot, `.${slug}`, 'memory', 'topics', cleanTopic, 'overview-policy.json') };
}

export function readTopicOverviewPolicy(cwd, topicId, slug = pluginSlug()) {
  try {
    const { policyPath } = resolveOverviewPolicyPath(cwd, topicId, slug), st = safeLstat(policyPath);
    if (!st || st.isSymbolicLink() || !st.isFile() || st.size === 0) return null;
    const parsed = JSON.parse(fs.readFileSync(policyPath, 'utf8'));
    if (!isPlainObject(parsed) || !VALID_POLICY_SET.has(parsed.policy)) return null;
    return {
      topicId: String(parsed.topicId || topicId), policy: parsed.policy,
      overviewStyle: VALID_OVERVIEW_STYLES.has(parsed.overviewStyle) ? parsed.overviewStyle : 'nature-gigapath',
      note: typeof parsed.note === 'string' ? scrubSecrets(parsed.note) : '', updatedAt: parsed.updatedAt || null,
    };
  } catch { return null; }
}

export function setTopicOverviewPolicy(cwd, { topic, policy, overviewStyle = 'nature-gigapath', note = '' } = {}, slug = pluginSlug()) {
  const cleanPolicy = trimStr(policy).toLowerCase();
  if (!VALID_POLICY_SET.has(cleanPolicy)) {
    throw makeProviderError('INVALID_OVERVIEW_IMAGE_POLICY', `--policy must be one of [${OVERVIEW_IMAGE_POLICIES.join(', ')}] (got "${policy}").`);
  }
  const cleanStyle = trimStr(overviewStyle).toLowerCase() || 'nature-gigapath';
  if (!VALID_OVERVIEW_STYLES.has(cleanStyle)) {
    throw makeProviderError('INVALID_OVERVIEW_STYLE', `--overview-style must be one of [${[...VALID_OVERVIEW_STYLES].join(', ')}] (got "${overviewStyle}").`);
  }
  const elig = inspectTopicFinalizationEligibility(cwd, { topic, slug });
  if (elig.isPivotedOrQueued) throw makeProviderError('HERO_OVERVIEW_RESERVED_FOR_FINALIZATION', elig.reason);
  const { policyPath, cleanTopic } = resolveOverviewPolicyPath(cwd, topic ? trimStr(topic) : (elig.topicId || 'T1'), slug);
  const record = {
    schemaVersion: '3.1.0', topicId: cleanTopic, policy: cleanPolicy, overviewStyle: cleanStyle,
    note: scrubSecrets(trimStr(note)), updatedAt: new Date().toISOString(),
  };
  atomicWriteJson(policyPath, record);
  return { ok: true, policyPath, ...record };
}

function buildImageProviderReminderCard(topicId, providerSummary) {
  const stateHint = providerSummary.configured
    ? `检测到已配置中转站 (${providerSummary.baseUrl}, key=${providerSummary.maskedKey}) 最近一次连通性状态为 ERROR。`
    : '当前尚未检测到第三方 OpenAI-compatible (/v1) 生图中转站配置。';
  return [
    `[Eureka v3.1.0 · 结题论文总览图 (Figure 1) 图像引擎配置提醒 — 课题 ${topicId}]`, stateHint,
    '请选择以下三项之一以启动 @res-illustrator 结题全览图双源编译：',
    '  [A] 配置自定义 OpenAI-compatible (/v1) 生图中转站 Base URL + API Key（0600 落盘 ~/.eureka-research-swarm/image-provider.json，后续项目免重复配置）',
    '  [B] 授权「纯参数化矢量出版模式 (tier3-approved)」（0 API 调用，100% 走 nature-gigapath 等轴测 3D/矩阵原语 + 精确公式矢量编译）',
    `  [C] 本地导入已有透明图标素材 (local-import)（放入 work/overview/${topicId}/assets/ 并执行四角 Flood-Fill 抠图嵌入）`,
  ].join('\n');
}

export function evaluateIllustratorLaunchGate(cwd, { topic = '', slug = pluginSlug(), env = process.env } = {}) {
  const elig = inspectTopicFinalizationEligibility(cwd, { topic, slug });
  if (!elig.eligible) {
    return { ok: false, code: elig.code || 'HERO_OVERVIEW_RESERVED_FOR_FINALIZATION', topicId: elig.topicId, topicStatus: elig.topicStatus, reason: elig.reason };
  }
  const policyObj = readTopicOverviewPolicy(cwd, elig.topicId, slug);
  const overviewStyle = policyObj?.overviewStyle || 'nature-gigapath';
  const providerSummary = resolveEffectiveImageProvider({ includeSecret: false, env });
  if (policyObj && (policyObj.policy === 'tier3-approved' || policyObj.policy === 'local-import')) {
    return { ok: true, topicId: elig.topicId, imageMode: policyObj.policy, overviewStyle, policySource: 'topic-overview-policy', providerSummary };
  }
  if (providerSummary.configured && providerSummary.lastVerifyStatus !== 'ERROR') {
    return {
      ok: true, topicId: elig.topicId, imageMode: 'relay', overviewStyle,
      policySource: policyObj?.policy === 'relay' ? 'topic-overview-policy' : providerSummary.source, providerSummary,
    };
  }
  return {
    ok: false, code: 'IMAGE_PROVIDER_REMINDER_REQUIRED', topicId: elig.topicId, reminderRequired: true,
    overviewStyle, providerSummary, options: ['A', 'B', 'C'],
    reminderCard: buildImageProviderReminderCard(elig.topicId, providerSummary),
    reason: `IMAGE_PROVIDER_REMINDER_REQUIRED: Topic "${elig.topicId}" is ready for Phase 3 Hero Overview synthesis, but no verified image relay or explicit overview policy (tier3-approved | local-import) is active. Present the A/B/C reminder card to the user first.`,
  };
}

export async function runImageConfigCliCommand({ sub = 'status', flags = {}, cwd = process.cwd(), asJson = false, env = process.env } = {}) {
  const action = trimStr(sub || 'status').toLowerCase();
  if (action === 'set') {
    const res = saveImageProviderConfig({
      baseUrl: flags['base-url'] ?? flags.url ?? '', apiKey: flags['api-key'] ?? flags.key ?? '',
      model: flags.model || 'gpt-image-1.5', wireFormat: flags['wire-format'] || 'auto',
      providerName: flags['provider-name'] || 'custom-openai-relay', timeoutMs: flags['timeout-ms'] ?? 90000, env,
    });
    console.log(asJson ? JSON.stringify(res, null, 2) : `IMAGE_CONFIG_SAVED: baseUrl=${res.baseUrl} model=${res.model} key=${res.maskedKey} (${res.configPath})`);
    return { exitCode: 0, result: res };
  }
  if (action === 'clear') {
    const res = clearImageProviderConfig({ env });
    console.log(asJson ? JSON.stringify(res, null, 2) : `IMAGE_CONFIG_CLEARED: cleared=${res.cleared} (${res.configPath})`);
    return { exitCode: 0, result: res };
  }
  if (action === 'test') {
    const res = await probeImageProviderConnectivity({
      prompt: flags.prompt ? String(flags.prompt) : '', quick: Boolean(flags.quick || flags['probe-quick']),
      timeoutMs: flags['timeout-ms'] ?? 15000, env,
    });
    console.log(asJson ? JSON.stringify(res, null, 2) : (res.ok ? `IMAGE_CONFIG_TEST_OK: ${res.baseUrl} model=${res.model} key=${res.maskedKey} (${res.latencyMs}ms)` : `IMAGE_CONFIG_TEST_FAILED: ${res.error}`));
    return { exitCode: res.ok ? 0 : 1, result: res };
  }
  if (action === 'set-policy') {
    const res = setTopicOverviewPolicy(cwd, {
      topic: flags.topic ? String(flags.topic) : '', policy: flags.policy ? String(flags.policy) : '',
      overviewStyle: flags['overview-style'] || flags.style || 'nature-gigapath', note: flags.note ? String(flags.note) : '',
    });
    console.log(asJson ? JSON.stringify(res, null, 2) : `IMAGE_OVERVIEW_POLICY_SET: topic=${res.topicId} policy=${res.policy} style=${res.overviewStyle}`);
    return { exitCode: 0, result: res };
  }
  if (action === 'status') {
    const probe = (flags['probe-quick'] || flags.probe) ? await probeImageProviderConnectivity({ quick: true, timeoutMs: flags['timeout-ms'] ?? 8000, env }) : null;
    const provider = resolveEffectiveImageProvider({ includeSecret: false, env }), topicId = trimStr(flags.topic);
    const topicPolicy = topicId ? readTopicOverviewPolicy(cwd, topicId) : null;
    const launchGate = topicId ? evaluateIllustratorLaunchGate(cwd, { topic: topicId, env }) : null;
    const res = { ok: true, provider, ...(probe ? { probe } : {}), ...(topicId ? { topicId, topicPolicy, launchGate } : {}) };
    console.log(asJson ? JSON.stringify(res, null, 2) : `IMAGE_CONFIG_STATUS: configured=${provider.configured} source=${provider.source} baseUrl=${provider.baseUrl || 'none'} key=${provider.maskedKey || 'none'}${launchGate ? ` gate=${launchGate.ok ? 'READY' : launchGate.code}` : ''}`);
    return { exitCode: 0, result: res };
  }
  throw makeProviderError('UNKNOWN_IMAGE_CONFIG_SUBCOMMAND', `Unknown image-config subcommand "${sub}" (expected set, status, test, set-policy, or clear).`);
}
