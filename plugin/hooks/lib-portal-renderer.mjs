/**
 * Eureka Research Swarm v2.6.0 — Layer 2b Zero-CDN Interactive Portal Renderer, Clean-Room Web Sync & Read-Only Server.
 *
 * Architectural guarantees (High Cohesion, Low Coupling, Zero Circular Dependencies):
 *   1. Imports ONLY `node:*`, `./lib-swarm-scope.mjs`, `./lib-swarm-diagnostics.mjs`, and `./lib-portal-collector.mjs`.
 *   2. Zero external CDN/font/script dependencies: self-contained single-file HTML/CSS/SVG/JS (`<50ms` offline `file://`
 *      and mobile WeChat / desktop responsive) with strict XSS-proof JSON embedding (`\u003c`, `\u003e`, `\u0026`)
 *      and safe `createElement` / `textContent` client DOM construction.
 *   3. Unlisted capability-token URLs (`/<prefix>/<projectSlug>--<8charToken>/`) with CSPRNG token persistence,
 *      rotation, `--token off` short-slug support, `robots.txt` (`Disallow: /`), and non-enumerating root `index.html`.
 *   4. Hardened read-only `startPortalHttpServer` (`GET`/`HEAD` only, strict `realpathSync` containment, anti-symlink,
 *      dotfile blocking, `autoindex` off, CSP, and `X-Robots-Tag`).
 */
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  FORBIDDEN_OBJECT_KEYS,
  atomicWriteJson,
  hasWindowsAdsStream,
  homeDir,
  isPlainObject,
  isTrustedSystemSymlink,
  pluginSlug,
  resolveCanonicalProjectRoot,
  resolveDeepestRealPath,
  stateRoot,
} from './lib-swarm-scope.mjs';
import { redactDiagnosticText } from './lib-swarm-diagnostics.mjs';
import { collectProjectPortalDataset, scrubPortalText } from './lib-portal-collector.mjs';

const TOKEN_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const TOKEN_MAX_UNBIASED_BYTE = 252; // 36 * 7 = 252 (zero modulo bias)

export const ROBOTS_TXT_DISALLOW_ALL = 'User-agent: *\nDisallow: /\n';

const PORTAL_HTML_CSP_HEADER =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'";
const PORTAL_ASSET_CSP_HEADER =
  "default-src 'none'; style-src 'unsafe-inline'; sandbox";

function sanitizeParsedJson(val) {
  if (Array.isArray(val)) {
    return val.map(sanitizeParsedJson);
  }
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
      out[k] = sanitizeParsedJson(v);
    }
    return out;
  }
  return val;
}

export function computePortalWorkspaceId(canonicalRoot) {
  const absRoot = path.resolve(canonicalRoot || process.cwd());
  const wsKey = process.platform === 'win32' ? absRoot.toLowerCase() : absRoot;
  return crypto.createHash('sha256').update(wsKey, 'utf8').digest('hex').slice(0, 16);
}

function extractPortalWorkspaceIdFromHtml(htmlSnippet) {
  const m = /<meta\s+name="eureka-workspace-id"\s+content="([a-f0-9]{16})"\s*>/i.exec(String(htmlSnippet || ''));
  return m ? m[1].toLowerCase() : '';
}

function readHtmlHeadSnippetSafe(filePath, maxBytes = 4096) {
  const st = safeLstat(filePath);
  if (!st || st.isSymbolicLink() || !st.isFile() || st.size <= 0) return '';
  let fd = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const len = Math.min(st.size, maxBytes);
    const buf = Buffer.alloc(len);
    const bytesRead = fs.readSync(fd, buf, 0, len, 0);
    return buf.subarray(0, bytesRead).toString('utf8');
  } catch {
    return '';
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        /* ignore */
      }
    }
  }
}

function discoverWorkspaceTopicIdsQuick(canonicalRoot, slug = pluginSlug()) {
  const found = new Set();
  for (const dirAbs of [
    path.join(canonicalRoot, `.${slug}`, 'memory', 'topics'),
    path.join(canonicalRoot, 'work', 'topics'),
  ]) {
    const dSt = safeLstat(dirAbs);
    if (!dSt || dSt.isSymbolicLink() || !dSt.isDirectory()) continue;
    try {
      for (const e of fs.readdirSync(dirAbs, { withFileTypes: true })) {
        if (!e.isSymbolicLink() && e.isDirectory() && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(e.name)) {
          found.add(e.name);
        }
      }
    } catch {
      /* ignore */
    }
  }
  return [...found].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function makePortalError(code, message) {
  const err = new Error(`${code}: ${message}`);
  err.code = code;
  return err;
}

function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch {
    return null;
  }
}

function resolveHomeForEnv(env = process.env) {
  if (typeof env?.USERPROFILE === 'string' && env.USERPROFILE.trim()) return path.resolve(env.USERPROFILE.trim());
  if (typeof env?.HOME === 'string' && env.HOME.trim()) return path.resolve(env.HOME.trim());
  return path.resolve(homeDir());
}

function resolveStateRootForEnv(env = process.env) {
  if (typeof env?.SWARM_STATE_ROOT === 'string' && env.SWARM_STATE_ROOT.trim()) {
    return path.resolve(env.SWARM_STATE_ROOT.trim());
  }
  if (typeof env?.PLUGIN_DATA === 'string' && env.PLUGIN_DATA.trim()) {
    return path.resolve(env.PLUGIN_DATA.trim());
  }
  return path.resolve(stateRoot());
}

function assertNoSymlinkChain(anchorDir, targetAbs, errCode = 'SYMLINK_FORBIDDEN_IN_PORTAL') {
  if (hasWindowsAdsStream(targetAbs)) {
    throw makePortalError(errCode, `NTFS Alternate Data Stream path "${targetAbs}" is forbidden.`);
  }
  const anchorSt = safeLstat(anchorDir);
  if (anchorSt && anchorSt.isSymbolicLink()) {
    throw makePortalError(errCode, `Anchor directory "${anchorDir}" cannot be a symbolic link.`);
  }
  const rel = path.relative(anchorDir, targetAbs);
  if (rel.startsWith('..') || path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel)) {
    throw makePortalError('OUTSIDE_PORTAL_ROOT', `Target "${targetAbs}" escapes root "${anchorDir}".`);
  }
  if (!rel || rel === '.') return;
  let cur = anchorDir;
  for (const seg of rel.split(/[\\/]+/).filter(Boolean)) {
    cur = path.join(cur, seg);
    const st = safeLstat(cur);
    if (!st) break;
    if (st.isSymbolicLink()) {
      throw makePortalError(errCode, `Symbolic link "${cur}" is forbidden in portal output tree.`);
    }
  }
}

function isStrictlyInsideDir(rootAbs, targetAbs) {
  const rel = path.relative(rootAbs, targetAbs);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel) && !/^[A-Za-z]:/.test(rel);
}

/**
 * Re-expresses `targetAbs` under `rootAbs` when both name the same place on disk but are spelled
 * differently, e.g. macOS `/var/...` vs `/private/var/...` or Windows 8.3 short names (`RUNNER~1`).
 * A target that really lies outside the root is returned unchanged, so callers' guards still reject it.
 */
export function rebaseOntoProjectRoot(rootAbs, targetAbs) {
  const normRoot = path.resolve(rootAbs);
  const normTarget = path.resolve(targetAbs);
  if (isStrictlyInsideDir(normRoot, normTarget)) return normTarget;
  const realRoot = resolveDeepestRealPath(normRoot);
  const realTarget = resolveDeepestRealPath(normTarget);
  if (!isStrictlyInsideDir(realRoot, realTarget)) return normTarget;
  return path.join(normRoot, path.relative(realRoot, realTarget));
}

function assertExistingAncestorsNotSymlink(absTarget, errCode = 'SYMLINK_FORBIDDEN_IN_WEB_ROOT') {
  const resolved = path.resolve(absTarget);
  const parsed = path.parse(resolved);
  let cur = parsed.root;
  const rel = resolved.slice(parsed.root.length);
  for (const seg of rel.split(/[\\/]+/).filter(Boolean)) {
    cur = path.join(cur, seg);
    const st = safeLstat(cur);
    if (!st) break;
    if (st.isSymbolicLink()) {
      // OS-owned links such as macOS /var -> /private/var cannot be planted by the user or an agent.
      if (isTrustedSystemSymlink(cur, st)) continue;
      throw makePortalError(errCode, `Path segment "${cur}" cannot be a symbolic link.`);
    }
  }
}

function atomicWriteTextNoSymlink(anchorDir, targetPath, content, errCode = 'SYMLINK_FORBIDDEN_IN_PORTAL') {
  assertNoSymlinkChain(anchorDir, targetPath, errCode);
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const preSt = safeLstat(targetPath);
  if (preSt && (preSt.isSymbolicLink() || !preSt.isFile())) {
    throw makePortalError(errCode, `Refusing to overwrite symbolic link or non-file "${targetPath}".`);
  }
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tmpPath, String(content ?? ''), 'utf8');
  try {
    try {
      fs.renameSync(tmpPath, targetPath);
    } catch {
      const curSt = safeLstat(targetPath);
      if (curSt && (curSt.isSymbolicLink() || !curSt.isFile())) {
        throw makePortalError(errCode, `Refusing to copy over symbolic link or non-file "${targetPath}".`);
      }
      fs.copyFileSync(tmpPath, targetPath);
    }
  } finally {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      /* ignore tmp cleanup error */
    }
  }
}

// ============================================================================
// 1. Host & Project Configuration + Unlisted Capability-Token URL Suffix
// ============================================================================

export function resolvePortalHostConfigPath({ env = process.env, slug = pluginSlug() } = {}) {
  const explicit = typeof env?.EUREKA_PORTAL_HOST_CONFIG === 'string' ? env.EUREKA_PORTAL_HOST_CONFIG.trim() : '';
  if (explicit) {
    return path.resolve(explicit);
  }
  if (env?.SWARM_STATE_ROOT || env?.PLUGIN_DATA) {
    return path.join(resolveStateRootForEnv(env), 'portal-host.json');
  }
  const resolvedHome = resolveHomeForEnv(env);
  const realOsHome = path.resolve(os.homedir());
  const isRealHome =
    process.platform === 'win32'
      ? resolvedHome.toLowerCase() === realOsHome.toLowerCase()
      : resolvedHome === realOsHome;
  if (isRealHome && env?.EUREKA_FORCE_HOME_PORTAL !== '1' && (env?.NODE_TEST_CONTEXT || env?.npm_lifecycle_event === 'test')) {
    return path.join(os.tmpdir(), `${slug}-test-portal-host-${process.pid}.json`);
  }
  return path.join(resolvedHome, `.${slug}`, 'portal-host.json');
}

export function normalizePortalPrefix(rawPrefix = '/r') {
  const s = String(rawPrefix ?? '/r').trim();
  if (!s || s === '/') return '';
  if (s.includes('\0') || s.includes('\\') || s.includes('?') || s.includes('#') || /(?:^|\/)\.\.(?:\/|$)/.test(s)) {
    throw makePortalError('INVALID_PORTAL_PREFIX', `Invalid portal URL prefix "${rawPrefix}".`);
  }
  const withLead = s.startsWith('/') ? s : `/${s}`;
  const normalized = withLead.replace(/\/+$/g, '');
  if (!/^\/[A-Za-z0-9._/-]+$/.test(normalized)) {
    throw makePortalError('INVALID_PORTAL_PREFIX', `Portal prefix "${rawPrefix}" contains unsupported characters.`);
  }
  return normalized;
}

export function normalizePortalBaseUrl(rawBaseUrl = '') {
  const s = String(rawBaseUrl ?? '').trim();
  if (!s) return '';
  if (!/^https?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?(?:\/[A-Za-z0-9._~:/-]*)?$/i.test(s)) {
    throw makePortalError(
      'INVALID_PORTAL_BASE_URL',
      `Invalid --base-url "${rawBaseUrl}" (expected http:// or https:// URL without query/fragment).`
    );
  }
  return s.replace(/\/+$/g, '');
}

export function validateSafeWebRoot(rawWebRoot, slug = pluginSlug()) {
  const trimmed = String(rawWebRoot ?? '').trim();
  if (!trimmed || trimmed.includes('\0') || hasWindowsAdsStream(trimmed)) {
    throw makePortalError('INVALID_PORTAL_WEB_ROOT', `Invalid --web-root "${rawWebRoot}".`);
  }
  const absWebRoot = path.resolve(trimmed);
  assertExistingAncestorsNotSymlink(absWebRoot, 'SYMLINK_FORBIDDEN_IN_WEB_ROOT');

  const st = safeLstat(absWebRoot);
  if (st) {
    if (st.isSymbolicLink()) {
      throw makePortalError('SYMLINK_FORBIDDEN_IN_WEB_ROOT', `webRoot "${absWebRoot}" cannot be a symbolic link.`);
    }
    if (!st.isDirectory()) {
      throw makePortalError('INVALID_PORTAL_WEB_ROOT', `webRoot "${absWebRoot}" exists and is not a directory.`);
    }
  }

  const checkWorkspaceCollision = (dirToCheck) => {
    const manifestCandidate = path.join(dirToCheck, `.${slug}`, 'project.json');
    if (safeLstat(manifestCandidate)) {
      throw makePortalError(
        'WEB_ROOT_IS_PROJECT_WORKSPACE',
        `Refusing to use research project workspace "${dirToCheck}" (containing .${slug}/project.json) as public webRoot; choose an isolated clean-room directory such as ~/.${slug}/www.`
      );
    }
  };

  checkWorkspaceCollision(absWebRoot);
  if (st) {
    try {
      const realWeb = fs.realpathSync(absWebRoot);
      checkWorkspaceCollision(realWeb);
    } catch {
      /* handled above */
    }
  }
  return absWebRoot;
}

export function renderNonEnumeratingRootHtml() {
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex, nofollow, noarchive">',
    '<title>Eureka Research Portal</title>',
    '<style>',
    'body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;}',
    '.box{max-width:460px;margin:24px;padding:28px 32px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;}',
    '.tag{display:inline-block;font-size:12px;font-weight:600;letter-spacing:.04em;color:#4338ca;background:#eef2ff;padding:2px 8px;border-radius:4px;margin-bottom:12px;}',
    'h1{font-size:18px;margin:0 0 8px;font-weight:600;}',
    'p{font-size:14px;line-height:1.6;color:#475569;margin:0;}',
    '</style>',
    '</head>',
    '<body>',
    '<main class="box">',
    '<span class="tag">EUREKA RESEARCH PORTAL</span>',
    '<h1>Direct Project Link Required · 请通过课题专属链接访问</h1>',
    '<p>为保护未发表科研实验数据与双盲审稿隐私，本门户已关闭根目录索引。请使用包含项目防猜令牌的完整链接打开对应实验面板。</p>',
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

export function ensureCleanRoomWebRootIndex(webRoot, slug = pluginSlug()) {
  const absWebRoot = validateSafeWebRoot(webRoot, slug);
  fs.mkdirSync(absWebRoot, { recursive: true });
  atomicWriteTextNoSymlink(absWebRoot, path.join(absWebRoot, 'robots.txt'), ROBOTS_TXT_DISALLOW_ALL, 'SYMLINK_FORBIDDEN_IN_WEB_ROOT');
  atomicWriteTextNoSymlink(absWebRoot, path.join(absWebRoot, 'index.html'), renderNonEnumeratingRootHtml(), 'SYMLINK_FORBIDDEN_IN_WEB_ROOT');
  return absWebRoot;
}

export function readPortalHostConfig({ env = process.env, slug = pluginSlug() } = {}) {
  const configPath = resolvePortalHostConfigPath({ env, slug });
  let stored = null;
  const st = safeLstat(configPath);
  if (st) {
    if (st.isSymbolicLink() || !st.isFile()) {
      throw makePortalError('CORRUPT_PORTAL_HOST_CONFIG', `Portal host config "${configPath}" cannot be a symbolic link or non-file.`);
    }
    try {
      const parsed = sanitizeParsedJson(JSON.parse(fs.readFileSync(configPath, 'utf8')));
      if (!isPlainObject(parsed)) throw new Error('Root must be an object');
      stored = parsed;
    } catch (err) {
      throw makePortalError(
        'CORRUPT_PORTAL_HOST_CONFIG',
        `Invalid JSON in portal host config "${configPath}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const envWebRoot = typeof env?.EUREKA_PORTAL_WEB_ROOT === 'string' ? env.EUREKA_PORTAL_WEB_ROOT.trim() : '';
  const envBaseUrl = typeof env?.EUREKA_PORTAL_BASE_URL === 'string' ? env.EUREKA_PORTAL_BASE_URL.trim() : '';
  const envPrefix = typeof env?.EUREKA_PORTAL_PREFIX === 'string' ? env.EUREKA_PORTAL_PREFIX.trim() : '';

  const rawWebRoot = envWebRoot || (typeof stored?.webRoot === 'string' ? stored.webRoot.trim() : '');
  const rawBaseUrl = envBaseUrl || (typeof stored?.baseUrl === 'string' ? stored.baseUrl.trim() : '');
  const rawPrefix = envPrefix || (typeof stored?.prefix === 'string' ? stored.prefix : '/r');
  const enabled = stored ? stored.enabled !== false : Boolean(rawWebRoot || rawBaseUrl);

  const webRoot = rawWebRoot ? validateSafeWebRoot(rawWebRoot, slug) : '';
  const baseUrl = rawBaseUrl ? normalizePortalBaseUrl(rawBaseUrl) : '';
  const prefix = normalizePortalPrefix(rawPrefix);

  return {
    exists: Boolean(stored),
    configPath,
    enabled,
    baseUrl,
    webRoot,
    prefix: prefix || '/r',
    updatedAt: typeof stored?.updatedAt === 'string' ? stored.updatedAt : null,
  };
}

export function configurePortalHost({
  baseUrl,
  webRoot,
  prefix,
  enabled = true,
  env = process.env,
  slug = pluginSlug(),
} = {}) {
  const configPath = resolvePortalHostConfigPath({ env, slug });
  assertExistingAncestorsNotSymlink(configPath, 'SYMLINK_FORBIDDEN_IN_PORTAL');
  const prev = readPortalHostConfig({ env: { ...env, EUREKA_PORTAL_WEB_ROOT: '', EUREKA_PORTAL_BASE_URL: '' }, slug });

  const nextBaseUrl =
    baseUrl !== undefined ? normalizePortalBaseUrl(baseUrl) : prev.baseUrl;
  const nextWebRoot =
    webRoot !== undefined
      ? String(webRoot).trim()
        ? validateSafeWebRoot(webRoot, slug)
        : ''
      : prev.webRoot;
  const nextPrefix =
    prefix !== undefined ? normalizePortalPrefix(prefix) || '/' : prev.prefix || '/r';
  const nextEnabled = Boolean(enabled);
  const now = new Date().toISOString();

  const record = {
    schemaVersion: '2.6.0',
    enabled: nextEnabled,
    baseUrl: nextBaseUrl,
    webRoot: nextWebRoot,
    prefix: nextPrefix === '/' ? '/' : nextPrefix,
    updatedAt: now,
  };

  atomicWriteJson(configPath, record);
  if (nextEnabled && nextWebRoot) {
    ensureCleanRoomWebRootIndex(nextWebRoot, slug);
  }

  return {
    ok: true,
    configPath,
    ...record,
  };
}

export function generateCapabilityToken(length = 8) {
  const chars = [];
  while (chars.length < length) {
    const buf = crypto.randomBytes(length * 2);
    for (let i = 0; i < buf.length && chars.length < length; i++) {
      if (buf[i] < TOKEN_MAX_UNBIASED_BYTE) {
        chars.push(TOKEN_ALPHABET[buf[i] % TOKEN_ALPHABET.length]);
      }
    }
  }
  return chars.join('');
}

export function deriveProjectAsciiSlug(rawCandidate, canonicalRoot, strictExplicit = false) {
  const shortHash = crypto
    .createHash('sha256')
    .update(path.resolve(canonicalRoot || process.cwd()), 'utf8')
    .digest('hex')
    .slice(0, 6);

  const cleaned = String(rawCandidate ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (strictExplicit) {
    const capped = cleaned.slice(0, 40).replace(/-+$/g, '');
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(capped)) {
      throw makePortalError(
        'INVALID_PORTAL_SLUG',
        `Invalid project portal slug "${rawCandidate}" (expected 2..40 lowercase ASCII alphanumeric/hyphen characters).`
      );
    }
    return capped;
  }

  if (!cleaned || cleaned.length < 2) {
    return `research-${shortHash}`;
  }
  if (/^(?:work|tmp|temp|test|proj|project|topic|t\d+)$/.test(cleaned)) {
    return `${cleaned}-${shortHash}`.slice(0, 40).replace(/-+$/g, '');
  }
  const capped = cleaned.slice(0, 40).replace(/-+$/g, '');
  return /^[a-z0-9][a-z0-9-]{1,39}$/.test(capped) ? capped : `research-${shortHash}`;
}

export function buildProjectPortalUrls(baseUrl, projectUrlKey, topicIds = []) {
  const cleanBase = baseUrl ? String(baseUrl).replace(/\/+$/g, '') : '';
  if (!cleanBase || !projectUrlKey) {
    return {
      portalUrl: null,
      topicUrls: {},
      isolatedTopicUrls: {},
      topicHashUrl: () => null,
      isolatedTopicUrl: () => null,
    };
  }
  const portalUrl = `${cleanBase}/${projectUrlKey}/`;
  const topicHashUrl = (topicId, roundId = '', branchId = '') => {
    const parts = [];
    if (topicId) parts.push(`topic=${encodeURIComponent(topicId)}`);
    if (roundId) parts.push(`round=${encodeURIComponent(roundId)}`);
    if (branchId) parts.push(`branch=${encodeURIComponent(branchId)}`);
    return parts.length > 0 ? `${portalUrl}#${parts.join('&')}` : portalUrl;
  };
  const isolatedTopicUrl = (topicId) =>
    `${portalUrl}topics/${encodeURIComponent(topicId)}/explore.html`;

  const topicUrls = {};
  const isolatedTopicUrls = {};
  for (const tId of topicIds) {
    if (FORBIDDEN_OBJECT_KEYS.has(tId)) continue;
    topicUrls[tId] = topicHashUrl(tId);
    isolatedTopicUrls[tId] = isolatedTopicUrl(tId);
  }
  return {
    portalUrl,
    topicUrls,
    isolatedTopicUrls,
    topicHashUrl,
    isolatedTopicUrl,
  };
}

export function ensureProjectPortalConfig(
  cwd = process.cwd(),
  {
    slugName = '',
    tokenMode = '',
    rotateToken = false,
    title = '',
    topicIds = [],
    slug = pluginSlug(),
    env = process.env,
  } = {}
) {
  const canonicalRoot = resolveCanonicalProjectRoot(path.resolve(cwd || process.cwd()), slug);
  const ctrlDir = path.join(canonicalRoot, `.${slug}`);
  assertNoSymlinkChain(canonicalRoot, ctrlDir, 'SYMLINK_FORBIDDEN_IN_PORTAL');
  fs.mkdirSync(ctrlDir, { recursive: true });

  const configPath = path.join(ctrlDir, 'portal-config.json');
  const st = safeLstat(configPath);
  let existing = null;
  if (st) {
    if (st.isSymbolicLink() || !st.isFile()) {
      throw makePortalError('CORRUPT_PORTAL_CONFIG', `portal-config.json ("${configPath}") cannot be a symbolic link or non-file.`);
    }
    try {
      const parsed = sanitizeParsedJson(JSON.parse(fs.readFileSync(configPath, 'utf8')));
      if (isPlainObject(parsed)) existing = parsed;
    } catch (err) {
      throw makePortalError(
        'CORRUPT_PORTAL_CONFIG',
        `Invalid JSON in "${configPath}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const rawMode = String(tokenMode ?? '').trim().toLowerCase();
  if (rawMode && !['auto', 'off'].includes(rawMode)) {
    throw makePortalError('INVALID_PORTAL_TOKEN_MODE', `--token must be "auto" or "off" (got "${tokenMode}").`);
  }
  const effectiveTokenMode = rawMode || (existing?.tokenMode === 'off' ? 'off' : 'auto');

  let seedTitle = title;
  if (!seedTitle && !existing?.projectSlug) {
    const portJsonPath = path.join(ctrlDir, 'memory', 'portfolio.json');
    const portSt = safeLstat(portJsonPath);
    if (portSt && !portSt.isSymbolicLink() && portSt.isFile()) {
      try {
        const pObj = sanitizeParsedJson(JSON.parse(fs.readFileSync(portJsonPath, 'utf8')));
        if (typeof pObj?.topics?.[0]?.title === 'string' && !/^Primary Research Topic$/i.test(pObj.topics[0].title.trim())) {
          seedTitle = pObj.topics[0].title.trim();
        }
      } catch {
        /* ignore */
      }
    }
  }

  const existingValidSlug =
    typeof existing?.projectSlug === 'string' && /^[a-z0-9][a-z0-9-]{1,39}$/.test(existing.projectSlug)
      ? existing.projectSlug
      : '';
  const existingValidToken =
    typeof existing?.token === 'string' && /^[a-z0-9]{8}$/.test(existing.token) ? existing.token : '';

  const projectSlug = slugName
    ? deriveProjectAsciiSlug(slugName, canonicalRoot, true)
    : existingValidSlug
      ? existingValidSlug
      : deriveProjectAsciiSlug(seedTitle || path.basename(canonicalRoot), canonicalRoot, false);

  let token = existingValidToken;
  if (effectiveTokenMode === 'off') {
    if (rotateToken) token = generateCapabilityToken(8);
  } else if (rotateToken || !token) {
    let candidate = generateCapabilityToken(8);
    while (rotateToken && candidate === token) {
      candidate = generateCapabilityToken(8);
    }
    token = candidate;
  }

  const projectUrlKey = effectiveTokenMode === 'off' ? projectSlug : `${projectSlug}--${token}`;
  const isConsistentPreviousKey =
    Boolean(existingValidSlug) &&
    typeof existing?.projectUrlKey === 'string' &&
    (existing.projectUrlKey === existingValidSlug ||
      (Boolean(existingValidToken) && existing.projectUrlKey === `${existingValidSlug}--${existingValidToken}`));
  const previousUrlKey =
    isConsistentPreviousKey && existing.projectUrlKey !== projectUrlKey
      ? existing.projectUrlKey
      : null;

  const needsWrite =
    !existing ||
    existing.projectSlug !== projectSlug ||
    existing.tokenMode !== effectiveTokenMode ||
    existing.token !== token ||
    existing.projectUrlKey !== projectUrlKey;

  const now = new Date().toISOString();
  const savedRecord = {
    schemaVersion: '2.6.0',
    projectSlug,
    tokenMode: effectiveTokenMode,
    token,
    projectUrlKey,
    createdAt: typeof existing?.createdAt === 'string' ? existing.createdAt : now,
    updatedAt: needsWrite ? now : existing.updatedAt || now,
  };

  if (needsWrite) {
    atomicWriteJson(configPath, savedRecord);
    writePortalGovernanceSealSafe(canonicalRoot, [configPath], env, slug);
  }

  const effectiveTopicIds =
    Array.isArray(topicIds) && topicIds.length > 0 ? topicIds : discoverWorkspaceTopicIdsQuick(canonicalRoot, slug);
  const hostCfg = readPortalHostConfig({ env, slug });
  const urls = buildProjectPortalUrls(hostCfg.enabled ? hostCfg.baseUrl : '', projectUrlKey, effectiveTopicIds);

  // Revoke stale URL directory in clean-room webRoot ONLY when structurally & cryptographically owned by this workspace
  if (previousUrlKey && hostCfg.webRoot && /^[a-z0-9][a-z0-9-]{1,52}$/.test(previousUrlKey)) {
    const staleDir = path.join(hostCfg.webRoot, previousUrlKey);
    const staleSt = safeLstat(staleDir);
    if (staleSt && !staleSt.isSymbolicLink() && staleSt.isDirectory()) {
      let safeToDelete = false;
      try {
        const realWebRoot = fs.realpathSync(hostCfg.webRoot);
        const realStaleDir = fs.realpathSync(staleDir);
        if (realStaleDir !== realWebRoot && isRealPathInside(realWebRoot, realStaleDir)) {
          const headSnippet = readHtmlHeadSnippetSafe(path.join(staleDir, 'index.html'));
          const ownerWsId = extractPortalWorkspaceIdFromHtml(headSnippet);
          if (ownerWsId && ownerWsId === computePortalWorkspaceId(canonicalRoot)) {
            safeToDelete = true;
          }
        }
      } catch {
        safeToDelete = false;
      }
      if (safeToDelete) {
        fs.rmSync(staleDir, { recursive: true, force: true });
      }
    }
  }

  return {
    ok: true,
    canonicalRoot,
    configPath,
    ...savedRecord,
    previousUrlKey,
    hostConfig: hostCfg,
    urls,
  };
}

// ============================================================================
// 2. Zero-CDN Self-Contained Interactive HTML/SVG Renderer (`renderPortalHtml`)
// ============================================================================

export function escapeHtmlText(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeSerializeJsonForHtmlScript(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildInlinePortalStyles() {
  return [
    ':root {',
    '  --bg: #f8fafc;',
    '  --surface: #ffffff;',
    '  --surface-subtle: #f1f5f9;',
    '  --border: #e2e8f0;',
    '  --border-strong: #cbd5e1;',
    '  --ink: #0f172a;',
    '  --ink-secondary: #334155;',
    '  --ink-muted: #64748b;',
    '  --accent: #3730a3;',
    '  --accent-soft: #eef2ff;',
    '  --accent-border: #c7d2fe;',
    '  --emerald: #047857;',
    '  --emerald-soft: #ecfdf5;',
    '  --emerald-border: #a7f3d0;',
    '  --amber: #b45309;',
    '  --amber-soft: #fffbeb;',
    '  --amber-border: #fde68a;',
    '  --coral: #be123c;',
    '  --coral-soft: #fff1f2;',
    '  --coral-border: #fecdd3;',
    '  --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;',
    '  --font-serif: "Source Serif 4", Georgia, "Noto Serif CJK SC", "Songti SC", "SimSun", serif;',
    '  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;',
    '}',
    '[data-theme="dark"] {',
    '  --bg: #0b1120;',
    '  --surface: #111827;',
    '  --surface-subtle: #1e293b;',
    '  --border: #1f2937;',
    '  --border-strong: #334155;',
    '  --ink: #f1f5f9;',
    '  --ink-secondary: #cbd5e1;',
    '  --ink-muted: #94a3b8;',
    '  --accent: #818cf8;',
    '  --accent-soft: rgba(99, 102, 241, 0.14);',
    '  --accent-border: rgba(129, 140, 248, 0.35);',
    '  --emerald: #34d399;',
    '  --emerald-soft: rgba(16, 185, 129, 0.14);',
    '  --emerald-border: rgba(52, 211, 153, 0.35);',
    '  --amber: #fbbf24;',
    '  --amber-soft: rgba(245, 158, 11, 0.14);',
    '  --amber-border: rgba(251, 191, 36, 0.35);',
    '  --coral: #fb7185;',
    '  --coral-soft: rgba(244, 63, 94, 0.14);',
    '  --coral-border: rgba(251, 113, 133, 0.35);',
    '}',
    '*, *::before, *::after { box-sizing: border-box; }',
    'body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--font-sans); font-size: 14px; line-height: 1.55; -webkit-font-smoothing: antialiased; }',
    '.num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }',
    '.shell { max-width: 1360px; margin: 0 auto; padding: 0 20px 64px; }',
    '.topbar { position: sticky; top: 0; z-index: 30; background: var(--surface); border-bottom: 1px solid var(--border); padding: 12px 20px; }',
    '.topbar-inner { max-width: 1360px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }',
    '.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }',
    '.brand-mark { width: 28px; height: 28px; border-radius: 6px; background: var(--accent); color: #fff; font-family: var(--font-serif); font-weight: 700; font-size: 16px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }',
    '[data-theme="dark"] .brand-mark { color: #0b1120; }',
    '.brand-title { font-size: 16px; font-weight: 600; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 540px; }',
    '.toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',
    '.btn { appearance: none; border: 1px solid var(--border-strong); background: var(--surface); color: var(--ink-secondary); font-family: inherit; font-size: 12.5px; font-weight: 500; padding: 5px 11px; border-radius: 5px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; transition: border-color .12s, background .12s; }',
    '.btn:hover { border-color: var(--accent); color: var(--ink); background: var(--surface-subtle); }',
    '.btn-active { background: var(--accent-soft); border-color: var(--accent-border); color: var(--accent); font-weight: 600; }',
    '.badge { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 4px; border: 1px solid var(--border); background: var(--surface-subtle); color: var(--ink-secondary); white-space: nowrap; }',
    '.badge-emerald { background: var(--emerald-soft); border-color: var(--emerald-border); color: var(--emerald); }',
    '.badge-accent { background: var(--accent-soft); border-color: var(--accent-border); color: var(--accent); }',
    '.badge-amber { background: var(--amber-soft); border-color: var(--amber-border); color: var(--amber); }',
    '.badge-coral { background: var(--coral-soft); border-color: var(--coral-border); color: var(--coral); }',
    '.topic-bar { background: var(--surface); border-bottom: 1px solid var(--border); padding: 8px 20px; overflow-x: auto; }',
    '.topic-bar-inner { max-width: 1360px; margin: 0 auto; display: flex; align-items: center; gap: 6px; }',
    '.topic-pill { appearance: none; border: 1px solid var(--border); background: var(--surface-subtle); color: var(--ink-secondary); padding: 6px 12px; border-radius: 5px; font-size: 12.5px; font-weight: 500; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; }',
    '.topic-pill:hover { border-color: var(--border-strong); color: var(--ink); }',
    '.topic-pill.active { background: var(--accent); border-color: var(--accent); color: #ffffff; font-weight: 600; }',
    '[data-theme="dark"] .topic-pill.active { color: #0b1120; }',
    '.layer-section { margin-top: 24px; }',
    '.layer-header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }',
    '.layer-tag { font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--accent); }',
    '.layer-title { font-size: 17px; font-weight: 600; margin: 2px 0 0; font-family: var(--font-serif); }',
    '.layer-sub { font-size: 12.5px; color: var(--ink-muted); margin: 0; }',
    '.panel { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 16px 18px; }',
    '.callout-decision { background: var(--amber-soft); border: 1px solid var(--amber-border); border-left: 4px solid var(--amber); border-radius: 6px; padding: 14px 18px; margin-top: 18px; }',
    '.scorecard-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }',
    '.kpi-card { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 14px 16px; display: flex; flex-direction: column; justify-content: space-between; }',
    '.kpi-card.champion-card { border-color: var(--accent-border); }',
    '.kpi-label { font-size: 12px; color: var(--ink-muted); font-weight: 500; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between; gap: 4px; }',
    '.kpi-val { font-size: 24px; font-weight: 700; line-height: 1.2; color: var(--ink); letter-spacing: -0.02em; }',
    '.kpi-std { font-size: 13px; font-weight: 500; color: var(--ink-muted); margin-left: 4px; }',
    '.kpi-foot { font-size: 12px; color: var(--ink-secondary); margin-top: 8px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }',
    '.seals-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }',
    '.seal-item { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 10px 14px; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }',
    '.seal-name { font-size: 12.5px; font-weight: 600; color: var(--ink); }',
    '.seal-detail { font-size: 11.5px; color: var(--ink-muted); margin-top: 2px; }',
    '.finding-box { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 16px 18px; }',
    '.finding-headline { font-size: 15px; font-weight: 600; color: var(--ink); margin: 0 0 12px; line-height: 1.5; padding-left: 10px; border-left: 3px solid var(--accent); }',
    '.pillars-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }',
    '.pillar-col { background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 5px; padding: 11px 13px; }',
    '.pillar-title { font-size: 12px; font-weight: 600; color: var(--ink-secondary); margin-bottom: 4px; }',
    '.pillar-body { font-size: 13px; color: var(--ink); margin: 0; line-height: 1.55; }',
    '.advisor-nav-box { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 14px 18px; margin-top: 12px; }',
    '.advisor-nav-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }',
    '.advisor-nav-title { font-size: 13.5px; font-weight: 700; color: var(--ink); display: flex; align-items: center; gap: 8px; }',
    '.advisor-rationale { font-size: 13px; color: var(--ink-secondary); margin: 0 0 10px; line-height: 1.55; }',
    '.advisor-axes-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }',
    '.advisor-axis-card { background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 5px; padding: 11px 13px; }',
    '.advisor-axis-card.axis-primary { background: var(--accent-soft); border-color: var(--accent-border); }',
    '.advisor-axis-head { font-size: 12.5px; font-weight: 600; color: var(--ink); margin-bottom: 4px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }',
    '.advisor-axis-body { font-size: 12.5px; color: var(--ink); margin: 0; line-height: 1.55; }',
    '.badge-thinking-ultra { background: var(--accent); border-color: var(--accent); color: #fff; }',
    '[data-theme="dark"] .badge-thinking-ultra { color: #0b1120; }',
    '.badge-thinking-lite { background: var(--emerald-soft); border-color: var(--emerald-border); color: var(--emerald); font-weight: 600; }',
    '.badge-thinking-standard { background: var(--surface-subtle); border-color: var(--border-strong); color: var(--ink-secondary); }',
    '.reality-deviation-note { margin-top: 4px !important; font-size: 12px !important; color: var(--ink-secondary) !important; border-left: 2px solid var(--accent-border); padding-left: 8px; }',
    '.six-bridge-box { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 14px 18px; margin-top: 12px; }',
    '.bridge-progress-track { width: 100%; height: 8px; background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 999px; overflow: hidden; margin: 8px 0 10px; }',
    '.bridge-progress-fill { height: 100%; background: var(--emerald); transition: width .2s ease; }',
    '.bridges-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }',
    '.bridge-chip { background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 5px; padding: 8px 10px; font-size: 12px; }',
    '.bridge-chip.bridge-verified { border-color: var(--emerald-border); background: var(--emerald-soft); }',
    '.bridge-chip.bridge-missing { border-color: var(--amber-border); background: var(--amber-soft); }',
    '.ideation-box { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 14px 18px; margin-top: 12px; }',
    '.salvage-pre { background: var(--surface-subtle); border: 1px dashed var(--border-strong); border-radius: 5px; padding: 10px 12px; font-size: 12px; white-space: pre-wrap; word-break: break-word; margin: 8px 0 0; }',
    '.chart-wrap { position: relative; overflow-x: auto; padding-bottom: 4px; }',
    '.chart-svg { width: 100%; min-width: 620px; height: auto; display: block; user-select: none; }',
    '.chart-legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--ink-muted); margin-bottom: 8px; align-items: center; }',
    '.legend-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; margin-right: 5px; vertical-align: middle; }',
    '.svg-tooltip { position: fixed; z-index: 80; pointer-events: none; background: var(--surface); color: var(--ink); border: 1px solid var(--border-strong); border-radius: 6px; padding: 8px 11px; font-size: 12px; max-width: 300px; box-shadow: 0 4px 12px rgba(15,23,42,0.12); display: none; }',
    '.filter-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 14px 0 12px; }',
    '.pill-group { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }',
    '.filter-pill { appearance: none; border: 1px solid var(--border); background: var(--surface); color: var(--ink-secondary); font-size: 12px; padding: 4px 10px; border-radius: 4px; cursor: pointer; }',
    '.filter-pill.active { background: var(--accent-soft); border-color: var(--accent-border); color: var(--accent); font-weight: 600; }',
    '.search-input { border: 1px solid var(--border-strong); background: var(--surface); color: var(--ink); font-size: 12.5px; padding: 5px 10px; border-radius: 5px; min-width: 220px; }',
    '.attempts-list { display: grid; grid-template-columns: 1fr; gap: 10px; }',
    '.attempt-card { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 14px 16px; transition: border-color .15s; }',
    '.attempt-card.selected { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }',
    '.attempt-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }',
    '.meta-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }',
    '.attempt-hyp { font-size: 13.5px; color: var(--ink); margin: 0 0 8px; line-height: 1.55; }',
    '.metrics-strip { display: flex; flex-wrap: wrap; gap: 14px; padding: 8px 12px; background: var(--surface-subtle); border-radius: 5px; font-size: 12.5px; margin-bottom: 8px; }',
    '.verdict-line { font-size: 12.5px; color: var(--ink-secondary); margin: 0; }',
    'details.doc-drawer { margin-top: 8px; border-top: 1px dashed var(--border); padding-top: 8px; }',
    'details.doc-drawer summary { cursor: pointer; font-size: 12px; font-weight: 600; color: var(--accent); }',
    '.pre-clean { background: var(--surface-subtle); border: 1px solid var(--border); border-radius: 5px; padding: 12px; font-family: var(--font-mono); font-size: 12px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; overflow-x: auto; max-height: 420px; margin: 8px 0 0; }',
    '.table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); }',
    'table.acad-table { width: 100%; border-collapse: collapse; font-size: 13px; }',
    'table.acad-table thead th { border-top: 2px solid var(--ink); border-bottom: 1px solid var(--ink); padding: 8px 12px; text-align: left; font-weight: 600; color: var(--ink); cursor: pointer; white-space: nowrap; user-select: none; background: var(--surface); }',
    'table.acad-table thead th.num-col, table.acad-table tbody td.num-col { text-align: right; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }',
    'table.acad-table tbody td { padding: 7px 12px; border-bottom: 1px solid var(--border); color: var(--ink-secondary); vertical-align: top; }',
    'table.acad-table tbody tr:last-child td { border-bottom: 2px solid var(--ink); }',
    'table.acad-table tbody tr:hover td { background: var(--surface-subtle); }',
    '.rank-best { font-weight: 700; color: var(--ink); }',
    '.rank-second { text-decoration: underline; text-underline-offset: 3px; }',
    '.delta-good { color: var(--emerald); font-weight: 600; }',
    '.delta-bad { color: var(--coral); font-weight: 600; }',
    '.figures-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; }',
    '.figure-card { background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }',
    '.figure-card img { width: 100%; max-height: 280px; object-fit: contain; background: #fff; border: 1px solid var(--border); border-radius: 4px; cursor: zoom-in; }',
    '.timeline-list { display: flex; flex-direction: column; gap: 8px; }',
    '.timeline-item { background: var(--surface); border: 1px solid var(--border); border-left: 3px solid var(--accent); border-radius: 5px; padding: 10px 14px; }',
    '.lightbox { position: fixed; inset: 0; z-index: 100; background: rgba(15,23,42,0.82); display: none; align-items: center; justify-content: center; padding: 24px; }',
    '.lightbox.open { display: flex; }',
    '.lightbox-inner { max-width: 94vw; max-height: 92vh; background: var(--surface); padding: 14px; border-radius: 8px; display: flex; flex-direction: column; gap: 10px; }',
    '.lightbox-inner img { max-width: 90vw; max-height: 80vh; object-fit: contain; background: #fff; }',
    '.toast { position: fixed; bottom: 20px; right: 20px; z-index: 90; background: var(--ink); color: var(--surface); padding: 8px 14px; border-radius: 5px; font-size: 12.5px; font-weight: 500; display: none; }',
    '@media (max-width: 960px) {',
    '  .scorecard-grid, .seals-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    '  .pillars-grid, .advisor-axes-grid { grid-template-columns: 1fr; }',
    '}',
    '@media (max-width: 560px) {',
    '  .shell { padding: 0 12px 48px; }',
    '  .topbar { padding: 10px 12px; }',
    '  .topic-bar { padding: 8px 12px; }',
    '  .scorecard-grid, .seals-grid { grid-template-columns: 1fr; }',
    '  .brand-title { max-width: 240px; font-size: 15px; }',
    '  .search-input { width: 100%; min-width: 0; }',
    '}',
  ].join('\n');
}

function buildInlinePortalClientScript() {
  return [
    '(function() {',
    '  "use strict";',
    '  var BS = String.fromCharCode(92);',
    '  var SVG_NS = "http://www.w3.org/2000/svg";',
    '',
    '  function parseLeadingNumeric(rawCell) {',
    '    if (rawCell === null || rawCell === undefined) return null;',
    '    if (typeof rawCell === "number") return isFinite(rawCell) ? rawCell : null;',
    '    var s = String(rawCell).trim().replace(/^\\*\\*|\\*\\*$/g, "").replace(/^`|`$/g, "").trim();',
    '    if (!s || s === "-" || s === "—" || /^(?:true|false|n\\/a|none)$/i.test(s)) return null;',
    '    if (/^(?:r\\d+|b\\d+|g\\d+|t\\d+|L[1-4])$/i.test(s)) return null;',
    '    var m = /^([-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?)(?:\\s*(?:%|\\u00b1|\\+-|\\+\\/-|\\(|ms|s|GB|MB|M|G))?$/i.exec(s);',
    '    if (!m) {',
    '      var pm = /^([-+]?(?:\\d+\\.?\\d*|\\.\\d+))\\s*(?:\\u00b1|\\+\\/-|\\+-)\\s*(?:\\d+\\.?\\d*|\\.\\d+)%?$/i.exec(s);',
    '      if (!pm) return null;',
    '      var pv = Number(pm[1]);',
    '      return isFinite(pv) ? pv : null;',
    '    }',
    '    var val = Number(m[1]);',
    '    return isFinite(val) ? val : null;',
    '  }',
    '',
    '  function computeTableColumnRanks(table) {',
    '    var headers = Array.isArray(table && table.headers) ? table.headers : [];',
    '    var rows = Array.isArray(table && table.rows) ? table.rows : [];',
    '    var dirs = Array.isArray(table && table.columnDirections) ? table.columnDirections : [];',
    '    var colMeta = [];',
    '    for (var c = 0; c < headers.length; c++) {',
    '      var dir = dirs[c] || "none";',
    '      var vals = [];',
    '      var numericHits = 0;',
    '      for (var r = 0; r < rows.length; r++) {',
    '        var nv = parseLeadingNumeric(rows[r] ? rows[r][c] : null);',
    '        if (nv !== null) {',
    '          numericHits++;',
    '          vals.push(nv);',
    '        }',
    '      }',
    '      var isNumeric = numericHits > 0 && numericHits >= Math.ceil(rows.length * 0.5);',
    '      var best = null;',
    '      var second = null;',
    '      if (isNumeric && dir !== "none" && c > 0 && rows.length >= 2) {',
    '        var uniq = [];',
    '        for (var u = 0; u < vals.length; u++) {',
    '          if (uniq.indexOf(vals[u]) === -1) uniq.push(vals[u]);',
    '        }',
    '        uniq.sort(function(a, b) { return dir === "lower" ? a - b : b - a; });',
    '        if (uniq.length >= 1) best = uniq[0];',
    '        if (uniq.length >= 2) second = uniq[1];',
    '      }',
    '      colMeta.push({ isNumeric: isNumeric, direction: dir, best: best, second: second });',
    '    }',
    '    return colMeta;',
    '  }',
    '',
    '  function escapeLatexCell(raw) {',
    '    var s = String(raw === null || raw === undefined ? "" : raw).replace(/\\r?\\n+/g, " ").trim();',
    '    var out = "";',
    '    for (var i = 0; i < s.length; i++) {',
    '      var ch = s[i];',
    '      if (ch === BS) out += BS + "textbackslash{}";',
    '      else if (ch === "&" || ch === "%" || ch === "$" || ch === "#" || ch === "_" || ch === "{" || ch === "}") out += BS + ch;',
    '      else if (ch === "~") out += BS + "textasciitilde{}";',
    '      else if (ch === "^") out += BS + "textasciicircum{}";',
    '      else if (ch === "\\u00b1") out += "$" + BS + "pm$";',
    '      else out += ch;',
    '    }',
    '    return out || "---";',
    '  }',
    '',
    '  function convertTableToLatexTabular(table) {',
    '    var headers = Array.isArray(table && table.headers) ? table.headers : [];',
    '    var rows = Array.isArray(table && table.rows) ? table.rows : [];',
    '    var meta = computeTableColumnRanks(table);',
    '    var align = [];',
    '    for (var c = 0; c < headers.length; c++) {',
    '      align.push(c === 0 ? "l" : (meta[c] && meta[c].isNumeric ? "r" : "l"));',
    '    }',
    '    var lines = [];',
    '    lines.push(BS + "begin{tabular}{" + (align.join("") || "l") + "}");',
    '    lines.push(BS + "toprule");',
    '    lines.push(headers.map(escapeLatexCell).join(" & ") + " " + BS + BS);',
    '    lines.push(BS + "midrule");',
    '    for (var r = 0; r < rows.length; r++) {',
    '      var cells = [];',
    '      for (var j = 0; j < headers.length; j++) {',
    '        var rawVal = rows[r] && rows[r][j] !== undefined ? rows[r][j] : "";',
    '        var esc = escapeLatexCell(rawVal);',
    '        var numVal = parseLeadingNumeric(rawVal);',
    '        if (numVal !== null && meta[j] && meta[j].best !== null && numVal === meta[j].best) {',
    '          esc = BS + "textbf{" + esc + "}";',
    '        } else if (numVal !== null && meta[j] && meta[j].second !== null && numVal === meta[j].second) {',
    '          esc = BS + "underline{" + esc + "}";',
    '        }',
    '        cells.push(esc);',
    '      }',
    '      lines.push(cells.join(" & ") + " " + BS + BS);',
    '    }',
    '    lines.push(BS + "bottomrule");',
    '    lines.push(BS + "end{tabular}");',
    '    return lines.join("\\n");',
    '  }',
    '',
    '  function convertTableToMarkdown(table) {',
    '    var headers = Array.isArray(table && table.headers) ? table.headers : [];',
    '    var rows = Array.isArray(table && table.rows) ? table.rows : [];',
    '    var meta = computeTableColumnRanks(table);',
    '    var escMd = function(v) { return String(v === null || v === undefined ? "" : v).replace(/\\|/g, BS + "|").replace(/\\r?\\n+/g, " ").trim() || "-"; };',
    '    var sep = headers.map(function(_, idx) { return idx > 0 && meta[idx] && meta[idx].isNumeric ? "---:" : ":---"; });',
    '    var lines = [',
    '      "| " + headers.map(escMd).join(" | ") + " |",',
    '      "| " + sep.join(" | ") + " |"',
    '    ];',
    '    for (var r = 0; r < rows.length; r++) {',
    '      var cells = [];',
    '      for (var c = 0; c < headers.length; c++) {',
    '        var rawVal = rows[r] && rows[r][c] !== undefined ? rows[r][c] : "";',
    '        var txt = escMd(rawVal);',
    '        var nv = parseLeadingNumeric(rawVal);',
    '        if (nv !== null && meta[c] && meta[c].best !== null && nv === meta[c].best) txt = "**" + txt + "**";',
    '        cells.push(txt);',
    '      }',
    '      lines.push("| " + cells.join(" | ") + " |");',
    '    }',
    '    return lines.join("\\n");',
    '  }',
    '',
    '  function convertTableToCsv(table) {',
    '    var headers = Array.isArray(table && table.headers) ? table.headers : [];',
    '    var rows = Array.isArray(table && table.rows) ? table.rows : [];',
    '    var escCsv = function(v) {',
    '      if (v === null || v === undefined) return "";',
    '      if (typeof v === "number" || typeof v === "boolean") return String(v);',
    '      var rawStr = String(v);',
    '      var s = rawStr.replace(/\\r?\\n+/g, " ").trim();',
    '      if (!s) return "";',
    '      var isPureNum = /^[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?$/i.test(s);',
    '      var hasFormulaPrefix = /^[=+\\-@]/.test(s) || /^[\\t\\r]/.test(rawStr);',
    '      var safeStr = !isPureNum && hasFormulaPrefix ? "\'" + s : s;',
    '      if (safeStr.indexOf(",") !== -1 || safeStr.indexOf("\\"") !== -1 || safeStr.indexOf("\'") !== -1 || safeStr !== s) {',
    '        return "\\"" + safeStr.replace(/\\"/g, "\\"\\"") + "\\"";',
    '      }',
    '      return safeStr;',
    '    };',
    '    var out = [headers.map(escCsv).join(",")];',
    '    for (var r = 0; r < rows.length; r++) {',
    '      var line = [];',
    '      for (var c = 0; c < headers.length; c++) {',
    '        line.push(escCsv(rows[r] && rows[r][c] !== undefined ? rows[r][c] : ""));',
    '      }',
    '      out.push(line.join(","));',
    '    }',
    '    return out.join("\\n");',
    '  }',
    '',
    '  function parseHashRoute(hashStr) {',
    '    var clean = String(hashStr || "").replace(/^#+/, "").trim();',
    '    var out = { topic: "", round: "", branch: "" };',
    '    if (!clean) return out;',
    '    var parts = clean.split("&");',
    '    for (var i = 0; i < parts.length; i++) {',
    '      var kv = parts[i].split("=");',
    '      if (kv.length >= 2) {',
    '        var k = decodeURIComponent(kv[0]).trim().toLowerCase();',
    '        var v = decodeURIComponent(kv.slice(1).join("=")).trim();',
    '        if (k === "topic" || k === "round" || k === "branch") out[k] = v;',
    '      }',
    '    }',
    '    return out;',
    '  }',
    '',
    '  function formatHashRoute(state) {',
    '    var p = [];',
    '    if (state.topic) p.push("topic=" + encodeURIComponent(state.topic));',
    '    if (state.round) p.push("round=" + encodeURIComponent(state.round));',
    '    if (state.branch) p.push("branch=" + encodeURIComponent(state.branch));',
    '    return p.length ? "#" + p.join("&") : "";',
    '  }',
    '',
    '  globalThis.EurekaPortalEngine = {',
    '    parseLeadingNumeric: parseLeadingNumeric,',
    '    computeTableColumnRanks: computeTableColumnRanks,',
    '    escapeLatexCell: escapeLatexCell,',
    '    convertTableToLatexTabular: convertTableToLatexTabular,',
    '    convertTableToMarkdown: convertTableToMarkdown,',
    '    convertTableToCsv: convertTableToCsv,',
    '    parseHashRoute: parseHashRoute,',
    '    formatHashRoute: formatHashRoute',
    '  };',
    '',
    '  if (typeof document === "undefined" || !document || typeof document.getElementById !== "function") {',
    '    return;',
    '  }',
    '',
    '  var dataNode = document.getElementById("eureka-portal-data");',
    '  if (!dataNode) return;',
    '  var DATASET = null;',
    '  try { DATASET = JSON.parse(dataNode.textContent || "{}"); } catch (e) { return; }',
    '  if (!DATASET || !Array.isArray(DATASET.topics) || DATASET.topics.length === 0) return;',
    '',
    '  var UI = {',
    '    lang: "zh",',
    '    theme: "light",',
    '    showOverviewMatrix: false,',
    '    topicId: DATASET.defaultTopicId || DATASET.topics[0].topicId,',
    '    roundFilter: "ALL",',
    '    statusFilter: "ALL",',
    '    searchQuery: "",',
    '    selectedRound: "",',
    '    selectedBranch: "",',
    '    compareIds: [],',
    '    tableSort: {}',
    '  };',
    '',
    '  try {',
    '    var savedTheme = window.localStorage && window.localStorage.getItem("eureka_portal_theme");',
    '    if (savedTheme === "dark" || savedTheme === "light") UI.theme = savedTheme;',
    '  } catch (e) {}',
    '',
    '  function tr(zh, en) { return UI.lang === "en" ? en : zh; }',
    '  function trObj(labelObj, fallback) {',
    '    if (!labelObj) return fallback || "—";',
    '    return (UI.lang === "en" ? labelObj.en : labelObj.zh) || labelObj.zh || labelObj.code || fallback || "—";',
    '  }',
    '  function fmtNum(n, digits) {',
    '    if (typeof n !== "number" || !isFinite(n)) return "—";',
    '    if (digits !== undefined) return n.toFixed(digits);',
    '    if (Math.abs(n) >= 100 && Math.floor(n) === n) return String(n);',
    '    return Number(n.toFixed(4)).toString();',
    '  }',
    '',
    '  function el(tag, attrs, children) {',
    '    var node = document.createElement(tag);',
    '    if (attrs) {',
    '      var keys = Object.keys(attrs);',
    '      for (var i = 0; i < keys.length; i++) {',
    '        var k = keys[i];',
    '        var v = attrs[k];',
    '        if (v === null || v === undefined || v === false) continue;',
    '        if (k === "className") node.className = String(v);',
    '        else if (k === "text") node.textContent = String(v);',
    '        else if (k === "onclick" && typeof v === "function") node.addEventListener("click", v);',
    '        else if (k === "oninput" && typeof v === "function") node.addEventListener("input", v);',
    '        else if (k === "onchange" && typeof v === "function") node.addEventListener("change", v);',
    '        else if (k === "checked") node.checked = Boolean(v);',
    '        else if (k === "open") { if (v) node.setAttribute("open", ""); }',
    '        else if (k === "src") {',
    '          var sv = String(v);',
    '          if (/^data:image\\/(?:svg\\+xml|png|jpeg|webp);base64,/i.test(sv)) node.setAttribute("src", sv);',
    '        }',
    '        else if (k === "href") {',
    '          var hv = String(v);',
    '          if (/^(?:https?:\\/\\/|data:image\\/)/i.test(hv)) node.setAttribute("href", hv);',
    '        }',
    '        else if (!/^on/i.test(k)) node.setAttribute(k, String(v));',
    '      }',
    '    }',
    '    if (Array.isArray(children)) {',
    '      for (var c = 0; c < children.length; c++) {',
    '        var ch = children[c];',
    '        if (ch === null || ch === undefined || ch === false) continue;',
    '        if (typeof ch === "string" || typeof ch === "number") node.appendChild(document.createTextNode(String(ch)));',
    '        else node.appendChild(ch);',
    '      }',
    '    } else if (typeof children === "string" || typeof children === "number") {',
    '      node.textContent = String(children);',
    '    }',
    '    return node;',
    '  }',
    '',
    '  function svgEl(tag, attrs, children) {',
    '    var node = document.createElementNS(SVG_NS, tag);',
    '    if (attrs) {',
    '      var keys = Object.keys(attrs);',
    '      for (var i = 0; i < keys.length; i++) {',
    '        var k = keys[i];',
    '        var v = attrs[k];',
    '        if (v !== null && v !== undefined && !/^on/i.test(k)) node.setAttribute(k, String(v));',
    '      }',
    '    }',
    '    if (Array.isArray(children)) {',
    '      for (var c = 0; c < children.length; c++) {',
    '        if (children[c]) node.appendChild(children[c]);',
    '      }',
    '    } else if (typeof children === "string") {',
    '      node.textContent = children;',
    '    }',
    '    return node;',
    '  }',
    '',
    '  var toastTimer = null;',
    '  function showToast(msg) {',
    '    var t = document.getElementById("portal-toast");',
    '    if (!t) return;',
    '    t.textContent = msg;',
    '    t.style.display = "block";',
    '    if (toastTimer) clearTimeout(toastTimer);',
    '    toastTimer = setTimeout(function() { t.style.display = "none"; }, 2200);',
    '  }',
    '',
    '  function copyTextToClipboard(text, label) {',
    '    var done = function() { showToast(tr("已复制：", "Copied: ") + label); };',
    '    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {',
    '      navigator.clipboard.writeText(text).then(done, function() { fallbackCopy(text, done); });',
    '    } else {',
    '      fallbackCopy(text, done);',
    '    }',
    '  }',
    '',
    '  function fallbackCopy(text, cb) {',
    '    var ta = el("textarea", { style: "position:fixed;left:-9999px;top:0;" });',
    '    ta.value = text;',
    '    document.body.appendChild(ta);',
    '    ta.select();',
    '    try { document.execCommand("copy"); if (cb) cb(); } catch (e) {}',
    '    document.body.removeChild(ta);',
    '  }',
    '',
    '  function getCurrentTopic() {',
    '    for (var i = 0; i < DATASET.topics.length; i++) {',
    '      if (DATASET.topics[i].topicId === UI.topicId) return DATASET.topics[i];',
    '    }',
    '    return DATASET.topics[0];',
    '  }',
    '',
    '  function syncHashFromState(replaceOnly) {',
    '    var nextHash = formatHashRoute({',
    '      topic: UI.topicId,',
    '      round: UI.selectedRound,',
    '      branch: UI.selectedBranch',
    '    });',
    '    if (window.location.hash === nextHash) return;',
    '    if (replaceOnly && window.history && typeof window.history.replaceState === "function") {',
    '      window.history.replaceState(null, "", nextHash || window.location.pathname);',
    '    } else {',
    '      window.location.hash = nextHash;',
    '    }',
    '  }',
    '',
    '  function applyHashToState() {',
    '    var parsed = parseHashRoute(window.location.hash);',
    '    if (parsed.topic) {',
    '      for (var i = 0; i < DATASET.topics.length; i++) {',
    '        if (DATASET.topics[i].topicId.toLowerCase() === parsed.topic.toLowerCase()) {',
    '          if (UI.topicId !== DATASET.topics[i].topicId) {',
    '            UI.topicId = DATASET.topics[i].topicId;',
    '            UI.roundFilter = "ALL";',
    '            UI.compareIds = [];',
    '          }',
    '          break;',
    '        }',
    '      }',
    '    }',
    '    UI.selectedRound = parsed.round || "";',
    '    UI.selectedBranch = parsed.branch || "";',
    '  }',
    '',
    '  function statusBadgeClass(status) {',
    '    var s = String(status || "").toUpperCase();',
    '    if (s === "SUCCEEDED" || s === "WINNER" || s === "VERIFIED" || s === "PASS") return "badge badge-emerald";',
    '    if (s === "ACTIVE" || s === "COMPLEMENTARY") return "badge badge-accent";',
    '    if (s === "AWAITING_DECISION" || s === "PENDING" || s === "WARNING") return "badge badge-amber";',
    '    if (s.indexOf("PIVOTED") === 0 || s === "DEAD_END" || s === "FAILED" || s === "REJECTED" || s === "PRUNED") return "badge badge-coral";',
    '    return "badge";',
    '  }',
    '',
    '  function renderHeaderAndTopicBar(root, topic) {',
    '    var overallMap = {',
    '      SUCCEEDED: { zh: "已突破开源 SOTA", en: "SOTA Verified" },',
    '      AWAITING_DECISION: { zh: "等待决策拍板", en: "Decision Required" },',
    '      ACTIVE: { zh: "实验演进中", en: "Active Iteration" },',
    '      CONCLUDED_NEGATIVE: { zh: "诚实负结果封存", en: "Concluded (Negative)" },',
    '      INITIALIZED: { zh: "已初始化", en: "Initialized" }',
    '    };',
    '    var ov = overallMap[DATASET.project.overallStatus] || overallMap.ACTIVE;',
    '    var brandChildren = [',
    '      el("span", { className: "brand-mark", text: "E" }),',
    '      el("h1", { className: "brand-title", text: DATASET.project.title }),',
    '      el("span", { className: statusBadgeClass(DATASET.project.overallStatus), text: tr(ov.zh, ov.en) })',
    '    ];',
    '    if (DATASET.hardwareSummary && DATASET.hardwareSummary.gpuModelSummary) {',
    '      brandChildren.push(el("span", { className: "badge num", text: DATASET.hardwareSummary.gpuModelSummary }));',
    '    }',
    '',
    '    var tools = [];',
    '    if (!DATASET.isolatedSingleTopic && DATASET.topics.length > 1) {',
    '      tools.push(el("button", {',
    '        type: "button",',
    '        className: "btn" + (UI.showOverviewMatrix ? " btn-active" : ""),',
    '        text: tr("全局课题对比总表 (" + DATASET.topics.length + ")", "All-Topic Matrix (" + DATASET.topics.length + ")"),',
    '        onclick: function() { UI.showOverviewMatrix = !UI.showOverviewMatrix; renderAll(); }',
    '      }));',
    '    }',
    '    tools.push(el("button", {',
    '      type: "button",',
    '      className: "btn",',
    '      text: UI.theme === "dark" ? tr("浅色模式", "Light") : tr("深色模式", "Dark"),',
    '      onclick: function() {',
    '        UI.theme = UI.theme === "dark" ? "light" : "dark";',
    '        try { window.localStorage && window.localStorage.setItem("eureka_portal_theme", UI.theme); } catch (e) {}',
    '        renderAll();',
    '      }',
    '    }));',
    '    tools.push(el("button", {',
    '      type: "button",',
    '      className: "btn",',
    '      text: UI.lang === "zh" ? "中 / EN" : "EN / 中文",',
    '      onclick: function() { UI.lang = UI.lang === "zh" ? "en" : "zh"; renderAll(); }',
    '    }));',
    '    tools.push(el("button", {',
    '      type: "button",',
    '      className: "btn",',
    '      text: tr("复制当前视图深链接", "Copy View Link"),',
    '      onclick: function() {',
    '        syncHashFromState(false);',
    '        copyTextToClipboard(window.location.href, tr("当前视图链接", "Deep Link"));',
    '      }',
    '    }));',
    '',
    '    root.appendChild(el("header", { className: "topbar" }, [',
    '      el("div", { className: "topbar-inner" }, [',
    '        el("div", { className: "brand" }, brandChildren),',
    '        el("div", { className: "toolbar" }, tools)',
    '      ])',
    '    ]));',
    '',
    '    if (DATASET.isolatedSingleTopic && DATASET.topics.length === 1) {',
    '      root.appendChild(el("nav", { className: "topic-bar" }, [',
    '        el("div", { className: "topic-bar-inner" }, [',
    '          el("span", { className: "badge badge-accent", text: tr("独立课题分享视图 · " + topic.topicId, "Isolated Topic Share · " + topic.topicId) }),',
    '          el("span", { style: "font-size:12.5px;color:var(--ink-muted);", text: topic.title })',
    '        ])',
    '      ]));',
    '    } else {',
    '      var pills = DATASET.topics.map(function(t) {',
    '        var isAct = t.topicId === topic.topicId;',
    '        var mark = t.status === "SUCCEEDED" ? " \\ud83c\\udfc6" : (t.status.indexOf("PIVOTED") === 0 ? " \\u00b7 " + tr("止损", "Stopped") : " \\u00b7 R" + t.completedRounds);',
    '        return el("button", {',
    '          type: "button",',
    '          className: "topic-pill" + (isAct ? " active" : ""),',
    '          text: t.topicId + mark + " (" + t.title.slice(0, 22) + (t.title.length > 22 ? "…" : "") + ")",',
    '          onclick: function() {',
    '            UI.topicId = t.topicId;',
    '            UI.roundFilter = "ALL";',
    '            UI.selectedRound = "";',
    '            UI.selectedBranch = "";',
    '            UI.compareIds = [];',
    '            syncHashFromState(false);',
    '            renderAll();',
    '          }',
    '        });',
    '      });',
    '      root.appendChild(el("nav", { className: "topic-bar" }, [',
    '        el("div", { className: "topic-bar-inner" }, pills)',
    '      ]));',
    '    }',
    '  }',
    '',
    '  function renderPortfolioOverviewMatrix(shell) {',
    '    if (!UI.showOverviewMatrix || DATASET.isolatedSingleTopic) return;',
    '    var ov = DATASET.portfolioOverview;',
    '    if (!ov || !Array.isArray(ov.topics)) return;',
    '    var rows = ov.topics.map(function(t) {',
    '      var deltaStr = typeof t.deltaVsSotaPct === "number" ? (t.deltaVsSotaPct >= 0 ? "+" : "") + t.deltaVsSotaPct.toFixed(2) + "%" : "—";',
    '      return el("tr", {}, [',
    '        el("td", {}, [el("button", {',
    '          type: "button",',
    '          className: "btn",',
    '          text: t.topicId + (t.status === "SUCCEEDED" ? " \\ud83c\\udfc6" : ""),',
    '          onclick: function() { UI.topicId = t.topicId; UI.showOverviewMatrix = false; syncHashFromState(false); renderAll(); }',
    '        })]),',
    '        el("td", { text: t.title }),',
    '        el("td", {}, [el("span", { className: statusBadgeClass(t.status), text: trObj(t.statusLabel, t.status) })]),',
    '        el("td", { className: "num-col", text: t.completedRounds + " / " + t.roundsPerTopic }),',
    '        el("td", { text: t.primaryMetricKey + (t.higherIsBetter ? " \\u2191" : " \\u2193") }),',
    '        el("td", { className: "num-col", text: fmtNum(t.sotaMetric) }),',
    '        el("td", { className: "num-col", text: t.championMetric !== null ? fmtNum(t.championMetric) + (t.championStd !== null ? " \\u00b1 " + fmtNum(t.championStd) : "") : "—" }),',
    '        el("td", { className: "num-col " + (t.isFavorableVsSota === true ? "delta-good" : (t.isFavorableVsSota === false ? "delta-bad" : "")), text: deltaStr }),',
    '        el("td", { text: t.coreFinding.slice(0, 72) + (t.coreFinding.length > 72 ? "…" : "") })',
    '      ]);',
    '    });',
    '    shell.appendChild(el("section", { className: "layer-section" }, [',
    '      el("div", { className: "layer-header" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "layer-tag", text: "PORTFOLIO OVERVIEW" }),',
    '          el("h2", { className: "layer-title", text: tr("多候选课题全局对比总表", "Multi-Topic Research Portfolio Matrix") })',
    '        ])',
    '      ]),',
    '      el("div", { className: "table-wrap" }, [',
    '        el("table", { className: "acad-table" }, [',
    '          el("thead", {}, [el("tr", {}, [',
    '            el("th", { text: tr("课题", "Topic") }),',
    '            el("th", { text: tr("研究命题", "Title") }),',
    '            el("th", { text: tr("当前状态", "Status") }),',
    '            el("th", { className: "num-col", text: tr("轮次", "Rounds") }),',
    '            el("th", { text: tr("主指标", "Metric") }),',
    '            el("th", { className: "num-col", text: tr("开源 SOTA", "Open SOTA") }),',
    '            el("th", { className: "num-col", text: tr("课题最优", "Champion") }),',
    '            el("th", { className: "num-col", text: tr("相对提升", "Gain %") }),',
    '            el("th", { text: tr("阶段结论摘要", "Core Takeaway") })',
    '          ])]),',
    '          el("tbody", {}, rows)',
    '        ])',
    '      ])',
    '    ]));',
    '  }',
    '',
    '  function renderLayer1Advisor(shell, topic) {',
    '    if (DATASET.pendingDecision) {',
    '      var pd = DATASET.pendingDecision;',
    '      var calloutKids = [',
    '        el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px;" }, [',
    '          el("span", { className: "badge badge-amber", text: pd.decisionId + " · " + trObj(pd.kindLabel, pd.kind) }),',
    '          el("strong", { text: pd.title })',
    '        ]),',
    '        el("p", { style: "margin:0;font-size:13px;color:var(--ink-secondary);", text: tr("当前实验处于计划外路线决策门禁挂起状态，请查阅决策简报并回复 A / B / C 拍板解锁。", "Experiment paused awaiting advisor/lead decision approval on DECISION_BRIEF.md.") })',
    '      ];',
    '      if (pd.briefExcerpt) {',
    '        calloutKids.push(el("details", { className: "doc-drawer" }, [',
    '          el("summary", { text: tr("展开查看一页决策请示卡 (DECISION_BRIEF.md)", "Expand DECISION_BRIEF.md") }),',
    '          el("pre", { className: "pre-clean", text: pd.briefExcerpt })',
    '        ]));',
    '      }',
    '      shell.appendChild(el("div", { className: "callout-decision" }, calloutKids));',
    '    }',
    '',
    '    var dirHint = topic.higherIsBetter ? tr("↑ 越高越好", "↑ Higher is better") : tr("↓ 越低越好", "↓ Lower is better");',
    '    var m0 = topic.m0Baseline;',
    '    var sota = topic.bestOpenSota;',
    '    var champ = topic.champion;',
    '',
    '    var deltaBadge = null;',
    '    if (typeof topic.deltaVsSotaPct === "number") {',
    '      var sign = topic.deltaVsSotaPct >= 0 ? "+" : "";',
    '      deltaBadge = el("span", {',
    '        className: topic.isFavorableVsSota ? "badge badge-emerald num" : "badge badge-coral num",',
    '        text: (topic.isFavorableVsSota ? "vs SOTA " : "vs SOTA ") + sign + topic.deltaVsSotaPct.toFixed(2) + "%"',
    '      });',
    '    }',
    '',
    '    var worstValStr = champ && champ.worstSlice ? fmtNum(champ.worstSlice.value) : (sota && m0 && m0.worstSlice ? fmtNum(m0.worstSlice.value) : "—");',
    '    var worstLabelStr = champ && champ.worstSlice ? tr(champ.worstSlice.labelZh, champ.worstSlice.labelEn) : tr("最弱短板子群切片", "Weakest Subgroup Slice");',
    '    var overheadStr = champ && Array.isArray(champ.overhead) && champ.overhead.length > 0',
    '      ? champ.overhead.slice(0, 2).map(function(o) { return tr(o.labelZh, o.labelEn) + ": " + fmtNum(o.value) + o.unit; }).join(" · ")',
    '      : tr("开销受控于公平基线预算", "Within matched compute budget");',
    '',
    '    var cards = [',
    '      el("div", { className: "kpi-card" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "kpi-label" }, [',
    '            el("span", { text: tr("R0 初始锚点基线", "R0 Anchor Baseline") }),',
    '            el("span", { className: "num", text: topic.primaryMetricKey })',
    '          ]),',
    '          el("div", { className: "kpi-val num", text: m0 ? fmtNum(m0.primaryMetric) : "—" })',
    '        ]),',
    '        el("div", { className: "kpi-foot" }, [',
    '          el("span", { text: m0 ? m0.name + (m0.commit ? " (" + m0.commit + ")" : "") : tr("待 R0 校准锁定", "Pending R0 Lock") })',
    '        ])',
    '      ]),',
    '      el("div", { className: "kpi-card" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "kpi-label" }, [',
    '            el("span", { text: tr("最强开源 SOTA 基线", "Best Open-Source SOTA") }),',
    '            el("span", { text: dirHint })',
    '          ]),',
    '          el("div", { className: "kpi-val num", text: sota ? fmtNum(sota.primaryMetric) : "—" })',
    '        ]),',
    '        el("div", { className: "kpi-foot" }, [',
    '          el("span", { text: sota ? sota.name + (sota.hasE1 ? " · " + tr("含同算力增强基线 ", "Incl. Matched ") + fmtNum(sota.e1Metric) : "") : tr("待校准开源基线", "Pending Open SOTA") })',
    '        ])',
    '      ]),',
    '      el("div", { className: "kpi-card champion-card" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "kpi-label" }, [',
    '            el("span", { text: tr("当前最优方案 Champion", "Current Champion") }),',
    '            deltaBadge',
    '          ]),',
    '          el("div", { className: "kpi-val num" }, [',
    '            el("span", { text: champ ? fmtNum(champ.primaryMetric) : "—" }),',
    '            champ && champ.std !== null ? el("span", { className: "kpi-std", text: "\\u00b1" + fmtNum(champ.std) }) : null',
    '          ])',
    '        ]),',
    '        el("div", { className: "kpi-foot" }, [',
    '          el("span", { text: champ ? champ.roundId + "/" + champ.branchId + " · " + trObj(champ.operatorLabel, "") + " @ " + champ.site : tr("尚无晋级轮次", "No completed round yet") })',
    '        ])',
    '      ]),',
    '      el("div", { className: "kpi-card" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "kpi-label" }, [',
    '            el("span", { text: worstLabelStr }),',
    '            el("span", { text: tr("稳健性底线", "Guardrail") })',
    '          ]),',
    '          el("div", { className: "kpi-val num", text: worstValStr })',
    '        ]),',
    '        el("div", { className: "kpi-foot" }, [el("span", { text: overheadStr })])',
    '      ])',
    '    ];',
    '',
    '    var sealsSpec = [',
    '      { titleZh: "测试集样本守恒", titleEn: "Test Split Conservation", data: topic.integritySeals.testSampleConservation },',
    '      { titleZh: "防数据泄漏探针", titleEn: "Anti-Leakage Canary", data: topic.integritySeals.antiLeakageCanary },',
    '      { titleZh: "五通道文献查重", titleEn: "5-Channel Novelty", data: topic.integritySeals.fiveChannelNovelty },',
    '      { titleZh: "无权重洁净室盲测复现", titleEn: "Clean-Room Blind Repro", data: topic.integritySeals.cleanRoomRepro }',
    '    ];',
    '    var sealNodes = sealsSpec.map(function(s) {',
    '      var st = s.data ? s.data.status : "PENDING";',
    '      var icon = st === "VERIFIED" ? "\\u2705" : (st === "FAILED" ? "\\u274c" : (st === "WARNING" ? "\\u26a0\\ufe0f" : "\\u23f3"));',
    '      return el("div", { className: "seal-item" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "seal-name", text: tr(s.titleZh, s.titleEn) }),',
    '          el("div", { className: "seal-detail", text: s.data ? tr(s.data.labelZh, s.data.labelEn) + (s.data.detail ? " · " + s.data.detail : "") : "—" })',
    '        ]),',
    '        el("span", { className: statusBadgeClass(st), text: icon + " " + st })',
    '      ]);',
    '    });',
    '',
    '    var findingBox = el("div", { className: "finding-box" }, [',
    '      el("p", { className: "finding-headline", text: topic.coreFinding }),',
    '      el("div", { className: "pillars-grid" }, [',
    '        el("div", { className: "pillar-col" }, [',
    '          el("div", { className: "pillar-title", text: tr("① 支撑依据 (Supporting Evidence)", "1. Supporting Evidence") }),',
    '          el("p", { className: "pillar-body", text: topic.threePillars.evidence })',
    '        ]),',
    '        el("div", { className: "pillar-col" }, [',
    '          el("div", { className: "pillar-title", text: tr("② 适用条件与成立边界 (Applicable Boundaries)", "2. Applicable Conditions & Boundaries") }),',
    '          el("p", { className: "pillar-body", text: topic.threePillars.applicableBoundary })',
    '        ]),',
    '        el("div", { className: "pillar-col" }, [',
    '          el("div", { className: "pillar-title", text: tr("③ 未决问题 (Open Questions)", "3. Open Questions") }),',
    '          el("p", { className: "pillar-body", text: topic.threePillars.openQuestions })',
    '        ])',
    '      ])',
    '    ]);',
    '',
    '    var advisorNavBox = null;',
    '    if (topic.explorationAdvisor && topic.explorationAdvisor.recommendedAxis) {',
    '      var adv = topic.explorationAdvisor;',
    '      var ax = String(adv.recommendedAxis || "VERTICAL_METHOD_ITERATION").toUpperCase();',
    '      var axBadgeCls = ax === "CONVERGED_READY_TO_FINALIZE" ? "badge badge-emerald" : (ax === "HORIZONTAL_TOPIC_PIVOT" ? "badge badge-coral" : (ax === "BALANCED_DUAL_TRACK" ? "badge badge-amber" : "badge badge-accent"));',
    '      var vPrimary = ax === "VERTICAL_METHOD_ITERATION" || ax === "BALANCED_DUAL_TRACK";',
    '      var hPrimary = ax === "HORIZONTAL_TOPIC_PIVOT" || ax === "BALANCED_DUAL_TRACK" || ax === "CONVERGED_READY_TO_FINALIZE";',
    '      var vRoleText = ax === "VERTICAL_METHOD_ITERATION" ? tr("当前主推", "Primary") : (ax === "BALANCED_DUAL_TRACK" ? tr("对等双选", "Equal Option") : tr("备选参考", "Alternative"));',
    '      var hRoleText = ax === "HORIZONTAL_TOPIC_PIVOT" ? tr("当前主推", "Primary") : (ax === "BALANCED_DUAL_TRACK" ? tr("对等双选", "Equal Option") : (ax === "CONVERGED_READY_TO_FINALIZE" ? tr("结题 / 扩展", "Finalize / Expand") : tr("备选参考", "Alternative")));',
    '      advisorNavBox = el("div", { className: "advisor-nav-box", id: "topic-exploration-advisor" }, [',
    '        el("div", { className: "advisor-nav-head" }, [',
    '          el("div", { className: "advisor-nav-title" }, [',
    '            el("span", { text: tr("纵横探索导航 / Depth \\u00d7 Breadth Advisor", "Depth \\u00d7 Breadth Advisor / 纵横探索导航") })',
    '          ]),',
    '          el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;gap:6px;" }, [',
    '            el("span", { className: axBadgeCls, text: tr(adv.axisLabelZh || ax, adv.axisLabelEn || ax) }),',
    '            el("span", { className: "badge num", text: ax })',
    '          ])',
    '        ]),',
    '        el("p", { className: "advisor-rationale", text: tr(adv.rationaleZh || "", adv.rationaleEn || adv.rationaleZh || "") }),',
    '        el("div", { className: "advisor-axes-grid" }, [',
    '          el("div", { className: "advisor-axis-card" + (vPrimary ? " axis-primary" : "") }, [',
    '            el("div", { className: "advisor-axis-head" }, [',
    '              el("span", { text: tr("\\ud83d\\udd2c 纵向方法自迭代", "\\ud83d\\udd2c Vertical Method Self-Iteration") }),',
    '              el("span", { className: vPrimary ? "badge badge-accent" : "badge", text: vRoleText })',
    '            ]),',
    '            el("p", { className: "advisor-axis-body", text: tr(adv.verticalPlanZh || "", adv.verticalPlanEn || adv.verticalPlanZh || "") })',
    '          ]),',
    '          el("div", { className: "advisor-axis-card" + (hPrimary ? " axis-primary" : "") }, [',
    '            el("div", { className: "advisor-axis-head" }, [',
    '              el("span", { text: tr("\\ud83e\\udded 横向课题拓展", "\\ud83e\\udded Horizontal Topic Breadth") }),',
    '              el("span", { className: hPrimary ? "badge badge-accent" : "badge", text: hRoleText })',
    '            ]),',
    '            el("p", { className: "advisor-axis-body", text: tr(adv.horizontalPlanZh || "", adv.horizontalPlanEn || adv.horizontalPlanZh || "") })',
    '          ])',
    '        ])',
    '      ]);',
    '    }',
    '',
    '    var tMode = topic.thinkingMode === "lite" ? "lite" : (topic.thinkingMode === "ultra" ? "ultra" : "standard");',
    '    var tModeBadge = el("span", {',
    '      className: "badge " + (tMode === "ultra" ? "badge-thinking-ultra" : (tMode === "lite" ? "badge-thinking-lite" : "badge-thinking-standard")),',
    '      text: tMode === "ultra" ? tr("ULTRA 理论引路·实测为王", "ULTRA Reality-First Mode") : (tMode === "lite" ? tr("LITE 轻装多探索", "LITE Exploration Mode") : tr("STANDARD 前松后实", "STANDARD Balanced Mode"))',
    '    });',
    '    var gearBadge = (topic.thinkingGearShift && topic.thinkingGearShift.recommendUltraUpgrade)',
    '      ? el("span", { className: "badge badge-amber", text: tr("建议升档 ULTRA", "Recommend ULTRA Upgrade") })',
    '      : null;',
    '',
    '    var sixBridgeBox = null;',
    '    if (topic.sixBridgeRadar && Array.isArray(topic.sixBridgeRadar.bridges)) {',
    '      var sbr = topic.sixBridgeRadar;',
    '      var connCnt = Number(sbr.connectedCount || 0);',
    '      var totCnt = Math.max(1, Number(sbr.totalBridges || 6));',
    '      var pctWidth = Math.min(100, Math.max(0, Math.round((connCnt / totCnt) * 100))) + "%";',
    '      var phaseBadgeCls = sbr.phase === "convergence" ? (sbr.allComplete ? "badge badge-emerald" : "badge badge-amber") : "badge badge-accent";',
    '      var phaseText = sbr.phase === "convergence" ? tr("收敛完备期 (Convergence)", "Convergence Phase") : tr("轻装探索期 (Exploration)", "Exploration Phase");',
    '      var bridgeNodes = sbr.bridges.map(function(b) {',
    '        var bCls = "bridge-chip" + (b.verified ? " bridge-verified" : (b.status === "missing" ? " bridge-missing" : ""));',
    '        var bIcon = b.verified ? "\\u2713" : (b.status === "missing" ? "!" : "\\u00b7");',
    '        return el("div", { className: bCls }, [',
    '          el("div", { style: "display:flex;justify-content:space-between;gap:6px;font-weight:600;" }, [',
    '            el("span", { text: bIcon + " " + b.id + " " + b.title }),',
    '            el("span", { className: "num", text: b.code })',
    '          ]),',
    '          el("div", { style: "color:var(--ink-secondary);margin-top:3px;font-size:11.5px;", text: b.criteria })',
    '        ]);',
    '      });',
    '      sixBridgeBox = el("div", { className: "six-bridge-box", id: "topic-six-bridge-radar" }, [',
    '        el("div", { className: "advisor-nav-head" }, [',
    '          el("div", { className: "advisor-nav-title" }, [',
    '            el("span", { text: tr("六座证据桥系统完备性雷达 / 6-Bridge Epistemic Completeness Radar", "6-Bridge Epistemic Completeness Radar") })',
    '          ]),',
    '          el("div", { style: "display:flex;align-items:center;gap:6px;flex-wrap:wrap;" }, [',
    '            el("span", { className: phaseBadgeCls, text: phaseText }),',
    '            el("span", { className: "badge num", text: connCnt + " / " + totCnt + " Bridges" })',
    '          ])',
    '        ]),',
    '        el("div", { className: "bridge-progress-track", role: "progressbar" }, [',
    '          el("div", { className: "bridge-progress-fill", style: "width:" + pctWidth + ";" })',
    '        ]),',
    '        el("p", { className: "advisor-rationale", text: sbr.claimRangeAdvice || "" }),',
    '        el("div", { className: "bridges-grid" }, bridgeNodes)',
    '      ]);',
    '    }',
    '',
    '    var ideationBox = null;',
    '    if (topic.ultraTransfer || topic.brainstorm) {',
    '      var ut = topic.ultraTransfer;',
    '      var bs = topic.brainstorm;',
    '      var idChildren = [',
    '        el("div", { className: "advisor-nav-head" }, [',
    '          el("div", { className: "advisor-nav-title" }, [',
    '            el("span", { text: ut ? tr("Ultra 跨学科硬定理迁移与微探针验真", "Ultra Hard-Theorem Transfer & Micro-Probes") : tr("认识论脑暴与路线筛选", "Epistemic Brainstorm & Route Selection") })',
    '          ]),',
    '          tModeBadge.cloneNode(true)',
    '        ])',
    '      ];',
      '      if (ut) {',
      '        if (ut.structuralProblem) idChildren.push(el("p", { className: "advisor-rationale", text: tr("脱壳结构矛盾（理论引路，实测为王）：", "De-jargonized Structural Contradiction (Reality-First): ") + ut.structuralProblem }));',
      '        var routeItems = (Array.isArray(ut.survivingRoutes) ? ut.survivingRoutes : []).map(function(sr) {',
      '          var probeTxt = sr.microProbe ? (sr.microProbe.passed ? (sr.microProbe.empiricalVerdict || "VALIDATED_BY_REALITY") + " (" + sr.microProbe.durationSec + "s/" + sr.microProbe.lineCount + "L)" : (sr.microProbe.empiricalVerdict || "FALSIFIED_BY_REALITY")) : "Micro-Probe Pending";',
      '          var devTxt = (sr.microProbe && sr.microProbe.theoryDeviationNote) || sr.assumptionDeviations || "";',
      '          var takeTxt = (sr.microProbe && sr.microProbe.empiricalTakeaway) || sr.empiricalTakeaway || "";',
      '          var cardKids = [',
      '            el("div", { className: "advisor-axis-head" }, [',
      '              el("span", { text: "[" + sr.candidateId + "] " + sr.title + " (" + sr.sourceDomain + ")" }),',
      '              el("span", { className: sr.microProbe && sr.microProbe.passed ? "badge badge-emerald" : "badge", text: probeTxt })',
      '            ]),',
      '            el("p", { className: "advisor-axis-body", text: sr.sourceTheoremOrEquation + (sr.microProbe && sr.microProbe.signalSummary ? " · " + sr.microProbe.signalSummary : "") })',
      '          ];',
      '          if (devTxt) cardKids.push(el("p", { className: "advisor-axis-body reality-deviation-note", text: tr("理论与现实偏差实录：", "Theory-vs-Reality Deviation: ") + devTxt + (takeTxt ? " · " + takeTxt : "") }));',
      '          return el("div", { className: "advisor-axis-card", style: "margin-bottom:8px;" }, cardKids);',
      '        });',
    '        for (var ri = 0; ri < routeItems.length; ri++) idChildren.push(routeItems[ri]);',
    '        if (ut.salvageBoxMarkdown) idChildren.push(el("div", { className: "salvage-pre", text: ut.salvageBoxMarkdown }));',
    '      } else if (bs) {',
    '        if (bs.summary) idChildren.push(el("p", { className: "advisor-rationale", text: bs.summary }));',
    '        if (bs.salvageBoxMarkdown) idChildren.push(el("div", { className: "salvage-pre", text: bs.salvageBoxMarkdown }));',
    '      }',
    '      ideationBox = el("div", { className: "ideation-box", id: "topic-ideation-box" }, idChildren);',
    '    }',
    '',
    '    shell.appendChild(el("section", { className: "layer-section", id: "layer-1-advisor" }, [',
    '      el("div", { className: "layer-header" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "layer-tag", text: tr("第一层 · 面向导师 / PI 30 秒决策层", "LAYER 1 · ADVISOR 30-SECOND EXECUTIVE VIEW") }),',
    '          el("h2", { className: "layer-title", text: topic.topicId + "：" + topic.title })',
    '        ]),',
    '        el("div", { style: "display:flex;align-items:center;gap:8px;flex-wrap:wrap;" }, [',
    '          tModeBadge,',
    '          gearBadge,',
    '          el("span", { className: statusBadgeClass(topic.status), text: trObj(topic.statusLabel, topic.status) }),',
    '          el("span", { className: "badge num", text: tr("进度 ", "Rounds ") + topic.completedRounds + " / " + topic.roundsPerTopic })',
    '        ])',
    '      ]),',
    '      el("div", { className: "scorecard-grid" }, cards),',
    '      el("div", { className: "seals-grid" }, sealNodes),',
    '      findingBox,',
    '      sixBridgeBox,',
    '      ideationBox,',
    '      advisorNavBox',
    '    ]));',
    '  }',
    '',
    '  function renderEvolutionSvgChart(topic) {',
    '    var attempts = Array.isArray(topic.attempts) ? topic.attempts : [];',
    '    var roundIds = Array.isArray(topic.roundIds) ? topic.roundIds : [];',
    '    var xSlots = ["R0"].concat(roundIds);',
    '    var allVals = [];',
    '    if (topic.m0Baseline && typeof topic.m0Baseline.primaryMetric === "number") allVals.push(topic.m0Baseline.primaryMetric);',
    '    if (topic.bestOpenSota && typeof topic.bestOpenSota.primaryMetric === "number") allVals.push(topic.bestOpenSota.primaryMetric);',
    '    for (var i = 0; i < attempts.length; i++) {',
    '      var a = attempts[i];',
    '      if (typeof a.primaryMetric === "number" && isFinite(a.primaryMetric)) {',
    '        var sd = typeof a.std === "number" ? a.std : 0;',
    '        allVals.push(a.primaryMetric - sd, a.primaryMetric + sd);',
    '      }',
    '    }',
    '    if (allVals.length === 0) {',
    '      return el("div", { className: "panel", style: "color:var(--ink-muted);text-align:center;padding:28px;", text: tr("暂无已完成实测指标点，完成首轮实验记账后自动绘制多分支演化图。", "No empirical metric points recorded yet.") });',
    '    }',
    '',
    '    var minV = Math.min.apply(null, allVals);',
    '    var maxV = Math.max.apply(null, allVals);',
    '    var span = maxV - minV;',
    '    if (span <= 0) { span = Math.abs(maxV) * 0.1 || 1; }',
    '    var yMin = minV - span * 0.16;',
    '    var yMax = maxV + span * 0.18;',
    '',
    '    var W = Math.max(760, xSlots.length * 92 + 120);',
    '    var H = 300;',
    '    var padL = 66, padR = 44, padT = 24, padB = 42;',
    '    var plotW = W - padL - padR;',
    '    var plotH = H - padT - padB;',
    '',
    '    var xForSlot = function(idx) {',
    '      if (xSlots.length <= 1) return padL + plotW / 2;',
    '      return padL + (idx / (xSlots.length - 1)) * plotW;',
    '    };',
    '    var yForVal = function(v) {',
    '      return padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;',
    '    };',
    '',
    '    var svgKids = [];',
    '    for (var g = 0; g <= 4; g++) {',
    '      var gv = yMin + (g / 4) * (yMax - yMin);',
    '      var gy = yForVal(gv);',
    '      svgKids.push(svgEl("line", { x1: padL, y1: gy, x2: W - padR, y2: gy, stroke: "var(--border)", "stroke-width": 1 }));',
    '      svgKids.push(svgEl("text", { x: padL - 8, y: gy + 4, "text-anchor": "end", fill: "var(--ink-muted)", "font-size": 11, "font-family": "var(--font-mono)" }, fmtNum(gv, 3)));',
    '    }',
    '',
    '    for (var sIdx = 0; sIdx < xSlots.length; sIdx++) {',
    '      var sx = xForSlot(sIdx);',
    '      svgKids.push(svgEl("text", { x: sx, y: H - 14, "text-anchor": "middle", fill: "var(--ink-secondary)", "font-size": 11.5, "font-family": "var(--font-mono)", "font-weight": 600 }, xSlots[sIdx]));',
    '    }',
    '',
    '    if (topic.m0Baseline && typeof topic.m0Baseline.primaryMetric === "number") {',
    '      var m0Y = yForVal(topic.m0Baseline.primaryMetric);',
    '      svgKids.push(svgEl("line", { x1: padL, y1: m0Y, x2: W - padR, y2: m0Y, stroke: "var(--ink-muted)", "stroke-width": 1.2, "stroke-dasharray": "4 4" }));',
    '      svgKids.push(svgEl("text", { x: W - padR - 6, y: m0Y - 5, "text-anchor": "end", fill: "var(--ink-muted)", "font-size": 10.5 }, "R0 Anchor (" + fmtNum(topic.m0Baseline.primaryMetric) + ")"));',
    '    }',
    '    if (topic.bestOpenSota && typeof topic.bestOpenSota.primaryMetric === "number") {',
    '      var sotaY = yForVal(topic.bestOpenSota.primaryMetric);',
    '      svgKids.push(svgEl("line", { x1: padL, y1: sotaY, x2: W - padR, y2: sotaY, stroke: "var(--amber)", "stroke-width": 1.5, "stroke-dasharray": "6 3" }));',
    '      svgKids.push(svgEl("text", { x: W - padR - 6, y: sotaY - 6, "text-anchor": "end", fill: "var(--amber)", "font-size": 11, "font-weight": 600 }, "Open SOTA (" + fmtNum(topic.bestOpenSota.primaryMetric) + ")"));',
    '    }',
    '',
    '    var roundGroupMap = {};',
    '    var byRound = {};',
    '    for (var k = 0; k < attempts.length; k++) {',
    '      var att = attempts[k];',
    '      if (!byRound[att.roundId]) byRound[att.roundId] = [];',
    '      byRound[att.roundId].push(att);',
    '      if (!roundGroupMap[att.roundId]) roundGroupMap[att.roundId] = { groupId: att.groupId, label: att.protocolLabel };',
    '    }',
    '',
    '    var prevGroup = null;',
    '    for (var rIdx = 0; rIdx < roundIds.length; rIdx++) {',
    '      var rId = roundIds[rIdx];',
    '      var gInfo = roundGroupMap[rId];',
    '      if (prevGroup && gInfo && gInfo.groupId !== prevGroup) {',
    '        var divX = (xForSlot(rIdx) + xForSlot(rIdx + 1)) / 2;',
    '        svgKids.push(svgEl("line", { x1: divX, y1: padT, x2: divX, y2: H - padB, stroke: "var(--accent)", "stroke-width": 1.3, "stroke-dasharray": "3 3" }));',
    '        svgKids.push(svgEl("text", { x: divX + 5, y: padT + 12, fill: "var(--accent)", "font-size": 10.5, "font-weight": 600 }, trObj(gInfo.label, gInfo.groupId)));',
    '      }',
    '      if (gInfo) prevGroup = gInfo.groupId;',
    '    }',
    '',
    '    var polySegments = [];',
    '    var currentSeg = [];',
    '    var currentSegGroup = "g1";',
    '    if (topic.m0Baseline && typeof topic.m0Baseline.primaryMetric === "number") {',
    '      currentSeg.push(xForSlot(0).toFixed(1) + "," + yForVal(topic.m0Baseline.primaryMetric).toFixed(1));',
    '    }',
    '    for (var ri = 0; ri < roundIds.length; ri++) {',
    '      var rName = roundIds[ri];',
    '      var rAtts = byRound[rName] || [];',
    '      var winAtt = null;',
    '      for (var wi = 0; wi < rAtts.length; wi++) {',
    '        if (rAtts[wi].status === "WINNER" && typeof rAtts[wi].primaryMetric === "number") { winAtt = rAtts[wi]; break; }',
    '      }',
    '      if (!winAtt) continue;',
    '      if (winAtt.groupId !== currentSegGroup) {',
    '        if (currentSeg.length >= 2) polySegments.push(currentSeg);',
    '        currentSeg = [];',
    '        currentSegGroup = winAtt.groupId;',
    '      }',
    '      currentSeg.push(xForSlot(ri + 1).toFixed(1) + "," + yForVal(winAtt.primaryMetric).toFixed(1));',
    '    }',
    '    if (currentSeg.length >= 2) polySegments.push(currentSeg);',
    '    for (var ps = 0; ps < polySegments.length; ps++) {',
    '      svgKids.push(svgEl("polyline", { points: polySegments[ps].join(" "), fill: "none", stroke: "var(--accent)", "stroke-width": 2.2 }));',
    '    }',
    '',
    '    var tooltip = document.getElementById("portal-svg-tooltip");',
    '    var attachPointEvents = function(circleNode, aItem) {',
    '      circleNode.style.cursor = "pointer";',
    '      circleNode.addEventListener("mouseenter", function(ev) {',
    '        if (!tooltip) return;',
    '        tooltip.replaceChildren(',
    '          el("div", { style: "font-weight:700;margin-bottom:2px;", text: aItem.roundId + " / " + aItem.branchId + " · " + trObj(aItem.statusLabel, aItem.status) }),',
    '          el("div", { className: "num", style: "color:var(--accent);font-weight:600;", text: topic.primaryMetricKey + " = " + fmtNum(aItem.primaryMetric) + (aItem.std !== null ? " \\u00b1 " + fmtNum(aItem.std) : "") }),',
    '          el("div", { style: "color:var(--ink-secondary);margin-top:3px;", text: trObj(aItem.operatorLabel, aItem.operator) + " @ " + aItem.site }),',
    '          aItem.hypothesis ? el("div", { style: "color:var(--ink-muted);margin-top:3px;", text: aItem.hypothesis.slice(0, 88) + (aItem.hypothesis.length > 88 ? "…" : "") }) : null',
    '        );',
    '        tooltip.style.display = "block";',
    '        tooltip.style.left = Math.min(window.innerWidth - 310, ev.clientX + 12) + "px";',
    '        tooltip.style.top = Math.max(12, ev.clientY - 24) + "px";',
    '      });',
    '      circleNode.addEventListener("mousemove", function(ev) {',
    '        if (!tooltip) return;',
    '        tooltip.style.left = Math.min(window.innerWidth - 310, ev.clientX + 12) + "px";',
    '        tooltip.style.top = Math.max(12, ev.clientY - 24) + "px";',
    '      });',
    '      circleNode.addEventListener("mouseleave", function() { if (tooltip) tooltip.style.display = "none"; });',
    '      circleNode.addEventListener("click", function() {',
    '        if (tooltip) tooltip.style.display = "none";',
    '        UI.roundFilter = "ALL";',
    '        UI.statusFilter = "ALL";',
    '        UI.selectedRound = aItem.roundId;',
    '        UI.selectedBranch = aItem.branchId;',
    '        syncHashFromState(false);',
    '        renderAll();',
    '        var cardEl = document.getElementById("attempt-card-" + aItem.roundId + "-" + aItem.branchId);',
    '        if (cardEl && typeof cardEl.scrollIntoView === "function") {',
    '          cardEl.scrollIntoView({ behavior: "smooth", block: "center" });',
    '        }',
    '      });',
    '    };',
    '',
    '    for (var rj = 0; rj < roundIds.length; rj++) {',
    '      var slotAtts = byRound[roundIds[rj]] || [];',
    '      var baseCx = xForSlot(rj + 1);',
    '      for (var bi = 0; bi < slotAtts.length; bi++) {',
    '        var item = slotAtts[bi];',
    '        if (typeof item.primaryMetric !== "number" || !isFinite(item.primaryMetric)) continue;',
    '        var jitter = item.status === "WINNER" ? 0 : (bi - (slotAtts.length - 1) / 2) * 11;',
    '        if (jitter === 0 && item.status !== "WINNER" && slotAtts.length > 1) jitter = 11;',
    '        var cx = baseCx + jitter;',
    '        var cy = yForVal(item.primaryMetric);',
    '        if (typeof item.std === "number" && item.std > 0) {',
    '          var yTop = yForVal(item.primaryMetric + item.std);',
    '          var yBot = yForVal(item.primaryMetric - item.std);',
    '          svgKids.push(svgEl("line", { x1: cx, y1: yTop, x2: cx, y2: yBot, stroke: "var(--ink-muted)", "stroke-width": 1.2 }));',
    '          svgKids.push(svgEl("line", { x1: cx - 4, y1: yTop, x2: cx + 4, y2: yTop, stroke: "var(--ink-muted)", "stroke-width": 1.2 }));',
    '          svgKids.push(svgEl("line", { x1: cx - 4, y1: yBot, x2: cx + 4, y2: yBot, stroke: "var(--ink-muted)", "stroke-width": 1.2 }));',
    '        }',
    '        var isSel = UI.selectedRound === item.roundId && UI.selectedBranch === item.branchId;',
    '        if (isSel) {',
    '          svgKids.push(svgEl("circle", { cx: cx, cy: cy, r: 10, fill: "none", stroke: "var(--accent)", "stroke-width": 2 }));',
    '        }',
    '        var fill = item.status === "WINNER" ? (item.beatSota ? "var(--emerald)" : "var(--accent)") : "var(--surface)";',
    '        var stroke = item.status === "WINNER" ? fill : (item.status === "COMPLEMENTARY" ? "var(--accent)" : "var(--coral)");',
    '        var pt = svgEl("circle", {',
    '          cx: cx,',
    '          cy: cy,',
    '          r: item.status === "WINNER" ? 6 : 5,',
    '          fill: fill,',
    '          stroke: stroke,',
    '          "stroke-width": 2,',
    '          "data-round": item.roundId,',
    '          "data-branch": item.branchId',
    '        });',
    '        attachPointEvents(pt, item);',
    '        svgKids.push(pt);',
    '      }',
    '    }',
    '',
    '    var svg = svgEl("svg", { class: "chart-svg", viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Evolution Trajectory" }, svgKids);',
    '    return el("div", { className: "panel" }, [',
    '      el("div", { className: "chart-legend" }, [',
    '        el("span", {}, [el("span", { className: "legend-dot", style: "background:var(--emerald);" }), tr("超越开源 SOTA 晋级点", "SOTA-Beating Winner")]),',
    '        el("span", {}, [el("span", { className: "legend-dot", style: "background:var(--accent);" }), tr("本轮晋级主干点", "Round Winner")]),',
    '        el("span", {}, [el("span", { className: "legend-dot", style: "border:2px solid var(--accent);background:var(--surface);" }), tr("互补保留分支", "Complementary Donor")]),',
    '        el("span", {}, [el("span", { className: "legend-dot", style: "border:2px solid var(--coral);background:var(--surface);" }), tr("淘汰裁剪 / 证伪死路分支 (点击任意散点定位详情)", "Pruned / Dead-End Branch (Click any point to inspect)")])',
    '      ]),',
    '      el("div", { className: "chart-wrap" }, [svg])',
    '    ]);',
    '  }',
    '',
    '  function renderDiffWorkbench(topic) {',
    '    var attempts = Array.isArray(topic.attempts) ? topic.attempts : [];',
    '    var selected = [];',
    '    for (var i = 0; i < UI.compareIds.length; i++) {',
    '      for (var j = 0; j < attempts.length; j++) {',
    '        if (attempts[j].attemptId === UI.compareIds[i]) { selected.push(attempts[j]); break; }',
    '      }',
    '    }',
    '    var headerActions = [];',
    '    if (attempts.length >= 2 && selected.length < 2) {',
    '      headerActions.push(el("button", {',
    '        type: "button",',
    '        className: "btn",',
    '        text: tr("一键填入：首轮尝试 vs 最优尝试", "Quick Compare: First vs Best"),',
    '        onclick: function() {',
    '          var first = attempts[0];',
    '          var best = attempts[attempts.length - 1];',
    '          for (var k = 0; k < attempts.length; k++) {',
    '            if (topic.champion && attempts[k].roundId === topic.champion.roundId && attempts[k].branchId === topic.champion.branchId) {',
    '              best = attempts[k]; break;',
    '            }',
    '          }',
    '          UI.compareIds = first.attemptId === best.attemptId && attempts.length > 1 ? [attempts[0].attemptId, attempts[1].attemptId] : [first.attemptId, best.attemptId];',
    '          renderAll();',
    '        }',
    '      }));',
    '    }',
    '    if (selected.length > 0) {',
    '      headerActions.push(el("button", {',
    '        type: "button",',
    '        className: "btn",',
    '        text: tr("清空对比选择", "Clear Diff"),',
    '        onclick: function() { UI.compareIds = []; renderAll(); }',
    '      }));',
    '    }',
    '',
    '    if (selected.length < 2) {',
    '      return el("div", { className: "panel", style: "margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;" }, [',
    '        el("span", { style: "font-size:13px;color:var(--ink-muted);", text: tr("A/B 尝试并排对照台：在下方任意两张尝试档案卡勾选「加入对比」(当前已选 " + selected.length + "/2 项)，即可并排高亮机制改动与细分指标涨跌。", "A/B Attempt Diff Workbench: select up to 2 attempt cards below (" + selected.length + "/2 selected) for side-by-side method & metric delta comparison.") }),',
    '        el("div", { style: "display:flex;gap:8px;" }, headerActions)',
    '      ]);',
    '    }',
    '',
    '    var A = selected[0], B = selected[1];',
    '    var rawDiff = (typeof A.primaryMetric === "number" && typeof B.primaryMetric === "number") ? (B.primaryMetric - A.primaryMetric) : null;',
    '    var goodDiff = rawDiff !== null ? (topic.higherIsBetter ? rawDiff > 0 : rawDiff < 0) : null;',
    '    var diffStr = rawDiff !== null ? (rawDiff >= 0 ? "+" : "") + fmtNum(rawDiff, 4) : "—";',
    '',
    '    var buildRow = function(label, valA, valB, deltaCell) {',
    '      var changed = valA !== valB;',
    '      return el("tr", {}, [',
    '        el("td", { style: "font-weight:600;width:160px;", text: label }),',
    '        el("td", { text: valA }),',
    '        el("td", { style: changed ? "font-weight:600;color:var(--ink);" : "", text: valB }),',
    '        deltaCell || el("td", { text: changed ? tr("已变更", "Changed") : tr("一致", "Same") })',
    '      ]);',
    '    };',
    '',
    '    return el("div", { className: "panel", style: "margin-top:14px;" }, [',
    '      el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;" }, [',
    '        el("strong", { text: tr("A/B 两次尝试并排对照台：", "A/B Side-by-Side Diff: ") + A.attemptId + "  vs  " + B.attemptId }),',
    '        el("div", { style: "display:flex;gap:8px;" }, headerActions)',
    '      ]),',
    '      el("div", { className: "table-wrap" }, [',
    '        el("table", { className: "acad-table" }, [',
    '          el("thead", {}, [el("tr", {}, [',
    '            el("th", { text: tr("对照维度", "Dimension") }),',
    '            el("th", { text: "A: " + A.roundId + " / " + A.branchId + " (" + trObj(A.statusLabel, A.status) + ")" }),',
    '            el("th", { text: "B: " + B.roundId + " / " + B.branchId + " (" + trObj(B.statusLabel, B.status) + ")" }),',
    '            el("th", { text: tr("差异 / 净涨跌 (B - A)", "Delta (B - A)") })',
    '          ])]),',
    '          el("tbody", {}, [',
    '            buildRow(tr("父代与数据血缘", "Lineage"), "Parent " + A.parent + " · Data " + A.dataParent, "Parent " + B.parent + " · Data " + B.dataParent),',
    '            buildRow(tr("切入层级", "Layer"), trObj(A.layerLabel, A.layer), trObj(B.layerLabel, B.layer)),',
    '            buildRow(tr("演化策略与形态", "Strategy & Modality"), trObj(A.operatorLabel, A.operator) + " · " + trObj(A.modalityLabel, A.modality), trObj(B.operatorLabel, B.operator) + " · " + trObj(B.modalityLabel, B.modality)),',
    '            buildRow(tr("具体作用部位", "Intervention Site"), A.site, B.site),',
    '            buildRow(tr("主指标 (" + topic.primaryMetricKey + ")", "Primary (" + topic.primaryMetricKey + ")"), fmtNum(A.primaryMetric) + (A.std !== null ? " \\u00b1 " + fmtNum(A.std) : ""), fmtNum(B.primaryMetric) + (B.std !== null ? " \\u00b1 " + fmtNum(B.std) : ""), el("td", { className: "num " + (goodDiff === true ? "delta-good" : (goodDiff === false ? "delta-bad" : "")), text: diffStr })),',
    '            buildRow(tr("最弱短板子群", "Weakest Slice"), A.worstSlice ? fmtNum(A.worstSlice.value) : "—", B.worstSlice ? fmtNum(B.worstSlice.value) : "—"),',
    '            buildRow(tr("核心假设与改动", "Hypothesis"), A.hypothesis || "—", B.hypothesis || "—"),',
    '            buildRow(tr("留淘判词", "Verdict Rationale"), A.keepPruneReason, B.keepPruneReason)',
    '          ])',
    '        ])',
    '      ])',
    '    ]);',
    '  }',
    '',
    '  function renderLayer2Explorer(shell, topic) {',
    '    var attempts = Array.isArray(topic.attempts) ? topic.attempts : [];',
    '    var winCount = 0, prunedCount = 0, deadCount = 0;',
    '    for (var i = 0; i < attempts.length; i++) {',
    '      if (attempts[i].filterBucket === "winner") winCount++;',
    '      else if (attempts[i].filterBucket === "dead_end") deadCount++;',
    '      else prunedCount++;',
    '    }',
    '',
    '    var roundPills = [',
    '      el("button", {',
    '        type: "button",',
    '        className: "filter-pill" + (UI.roundFilter === "ALL" ? " active" : ""),',
    '        text: tr("全部轮次", "All Rounds"),',
    '        onclick: function() { UI.roundFilter = "ALL"; renderAll(); }',
    '      }),',
    '      el("button", {',
    '        type: "button",',
    '        className: "filter-pill" + (UI.roundFilter === "R0" ? " active" : ""),',
    '        text: "R0 (" + topic.baselines.length + ")",',
    '        onclick: function() { UI.roundFilter = "R0"; renderAll(); }',
    '      })',
    '    ];',
    '    for (var r = 0; r < topic.roundIds.length; r++) {',
    '      (function(rId) {',
    '        roundPills.push(el("button", {',
    '          type: "button",',
    '          className: "filter-pill" + (UI.roundFilter === rId ? " active" : ""),',
    '          text: rId,',
    '          onclick: function() { UI.roundFilter = rId; renderAll(); }',
    '        }));',
    '      })(topic.roundIds[r]);',
    '    }',
    '',
    '    var statusSpecs = [',
    '      { id: "ALL", zh: "全部尝试 (" + attempts.length + ")", en: "All (" + attempts.length + ")" },',
    '      { id: "winner", zh: "\\ud83c\\udfc6 晋级胜出 (" + winCount + ")", en: "\\ud83c\\udfc6 Winners (" + winCount + ")" },',
    '      { id: "pruned", zh: "\\u274c 淘汰裁剪 (" + prunedCount + ")", en: "\\u274c Pruned (" + prunedCount + ")" },',
    '      { id: "dead_end", zh: "\\u26a0\\ufe0f 吹哨/死路 (" + deadCount + ")", en: "\\u26a0\\ufe0f Dead-End/Challenged (" + deadCount + ")" }',
    '    ];',
    '    var statusPills = statusSpecs.map(function(sp) {',
    '      return el("button", {',
    '        type: "button",',
    '        className: "filter-pill" + (UI.statusFilter === sp.id ? " active" : ""),',
    '        text: tr(sp.zh, sp.en),',
    '        onclick: function() { UI.statusFilter = sp.id; renderAll(); }',
    '      });',
    '    });',
    '',
    '    var searchBox = el("input", {',
    '      type: "search",',
    '      className: "search-input",',
    '      value: UI.searchQuery,',
    '      placeholder: tr("搜索假设、改动部位、算子或判词…", "Filter by hypothesis, site, operator…"),',
    '      oninput: function(ev) {',
    '        UI.searchQuery = ev.target.value || "";',
    '        renderCardsOnly(cardsContainer, topic);',
    '      }',
    '    });',
    '',
    '    var cardsContainer = el("div", { className: "attempts-list" });',
    '    renderCardsOnly(cardsContainer, topic);',
    '',
    '    var topicDecisions = DATASET.decisions.filter(function(d) { return !d.topicId || d.topicId === topic.topicId; });',
    '    var timelineNodes = [];',
    '    for (var chIdx = 0; chIdx < topic.challenges.length; chIdx++) {',
    '      var ch = topic.challenges[chIdx];',
    '      timelineNodes.push(el("div", { className: "timeline-item", style: "border-left-color:var(--amber);" }, [',
    '        el("div", { style: "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px;" }, [',
    '          el("span", { className: "badge badge-amber", text: ch.challengeId + " · " + ch.roundId }),',
    '          el("strong", { text: trObj(ch.kindLabel, ch.kind) }),',
    '          ch.audit ? el("span", { className: "badge badge-accent", text: trObj(ch.audit.verdictLabel, ch.audit.verdict) }) : null',
    '        ]),',
    '        el("div", { style: "font-size:13px;color:var(--ink);", text: ch.claim }),',
    '        ch.audit ? el("div", { style: "font-size:12px;color:var(--ink-muted);margin-top:4px;", text: tr("四问客观核查结论：", "4-Question Audit: ") + ch.audit.rationale }) : null',
    '      ]));',
    '    }',
    '    for (var dIdx = 0; dIdx < topicDecisions.length; dIdx++) {',
    '      var dc = topicDecisions[dIdx];',
    '      timelineNodes.push(el("div", { className: "timeline-item" }, [',
    '        el("div", { style: "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px;" }, [',
    '          el("span", { className: "badge badge-accent", text: dc.decisionId + (dc.roundId ? " · " + dc.roundId : "") }),',
    '          el("strong", { text: dc.title || trObj(dc.kindLabel, dc.kind) }),',
    '          el("span", { className: "badge", text: dc.status + (dc.choice ? " (" + dc.choice + ")" : "") })',
    '        ]),',
    '        dc.empiricalFinding ? el("div", { style: "font-size:12.5px;color:var(--ink-secondary);", text: dc.empiricalFinding }) : null',
    '      ]));',
    '    }',
    '',
    '    var secKids = [',
    '      el("div", { className: "layer-header" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "layer-tag", text: tr("第二层 · 面向科研员 / 学生 10 分钟脉络与试错复盘层", "LAYER 2 · RESEARCHER 10-MINUTE LINEAGE & ATTEMPT EXPLORER") }),',
    '          el("h2", { className: "layer-title", text: tr("演化轨迹散点图、全分支试错档案与并排 Diff 台", "Evolution Scatter Trajectory, Branch Archives & A/B Diff") })',
    '        ])',
    '      ]),',
    '      renderEvolutionSvgChart(topic),',
    '      renderDiffWorkbench(topic),',
    '      el("div", { className: "filter-bar" }, [',
    '        el("div", { className: "pill-group" }, roundPills),',
    '        el("div", { className: "pill-group" }, statusPills),',
    '        searchBox',
    '      ]),',
    '      cardsContainer',
    '    ];',
    '',
    '    if (timelineNodes.length > 0) {',
    '      secKids.push(el("div", { style: "margin-top:18px;" }, [',
    '        el("h3", { style: "font-size:14.5px;margin:0 0 8px;", text: tr("历次路线转折与实证吹哨时间线", "Route Pivots & Empirical Audits Timeline") }),',
    '        el("div", { className: "timeline-list" }, timelineNodes)',
    '      ]));',
    '    }',
    '',
    '    shell.appendChild(el("section", { className: "layer-section", id: "layer-2-explorer" }, secKids));',
    '  }',
    '',
    '  function renderCardsOnly(container, topic) {',
    '    if (UI.roundFilter === "R0") {',
    '      var baseCards = topic.baselines.map(function(b) {',
    '        return el("div", { className: "attempt-card" }, [',
    '          el("div", { className: "attempt-top" }, [',
    '            el("div", { style: "display:flex;gap:8px;align-items:center;" }, [',
    '              el("span", { className: "badge badge-accent num", text: "R0 · " + b.slug }),',
    '              el("strong", { text: b.name }),',
    '              b.isE1 ? el("span", { className: "badge badge-emerald", text: tr("同算力公平增强基线", "Compute-Matched Enhanced Baseline") }) : null',
    '            ]),',
    '            el("span", { className: "num", style: "font-weight:700;font-size:15px;", text: topic.primaryMetricKey + " = " + fmtNum(b.primaryMetric) })',
    '          ]),',
    '          el("div", { style: "font-size:12.5px;color:var(--ink-muted);" }, [',
    '            b.repoUrl ? el("a", { href: b.repoUrl, target: "_blank", rel: "noopener noreferrer", style: "color:var(--accent);", text: b.repoUrl }) : el("span", { text: "—" }),',
    '            b.commit ? el("span", { className: "num", text: " @ " + b.commit }) : null',
    '          ])',
    '        ]);',
    '      });',
    '      container.replaceChildren.apply(container, baseCards.length > 0 ? baseCards : [el("div", { className: "panel", text: tr("R0 暂无已锁定开源基线记录。", "No locked R0 baselines recorded yet.") })]);',
    '      return;',
    '    }',
    '',
    '    var q = UI.searchQuery.trim().toLowerCase();',
    '    var filtered = topic.attempts.filter(function(a) {',
    '      if (UI.roundFilter !== "ALL" && a.roundId !== UI.roundFilter) return false;',
    '      if (UI.statusFilter !== "ALL" && a.filterBucket !== UI.statusFilter) return false;',
    '      if (q) {',
    '        var hay = [a.attemptId, a.site, a.hypothesis, a.summary, a.keepPruneReason, a.layerLabel.zh, a.layerLabel.en, a.operatorLabel.zh, a.operatorLabel.en, a.roundDocExcerpt].join(" ").toLowerCase();',
    '        if (hay.indexOf(q) === -1) return false;',
    '      }',
    '      return true;',
    '    });',
    '',
    '    if (filtered.length === 0) {',
    '      container.replaceChildren(el("div", { className: "panel", style: "color:var(--ink-muted);", text: tr("当前筛选条件下无匹配实验尝试。", "No experiment attempts match current filters.") }));',
    '      return;',
    '    }',
    '',
    '    var nodes = filtered.map(function(a) {',
    '      var isSel = UI.selectedRound === a.roundId && UI.selectedBranch === a.branchId;',
    '      var isCompared = UI.compareIds.indexOf(a.attemptId) !== -1;',
    '      var metricChips = [',
    '        el("span", {}, [el("strong", { text: topic.primaryMetricKey + ": " }), el("span", { className: "num", text: fmtNum(a.primaryMetric) + (a.std !== null ? " \\u00b1 " + fmtNum(a.std) : "") })])',
    '      ];',
    '      if (a.worstSlice) {',
    '        metricChips.push(el("span", {}, [el("span", { style: "color:var(--ink-muted);", text: tr(a.worstSlice.labelZh, a.worstSlice.labelEn) + ": " }), el("span", { className: "num", text: fmtNum(a.worstSlice.value) })]));',
    '      }',
    '      for (var sm = 0; sm < a.sliceMetrics.length && sm < 3; sm++) {',
    '        metricChips.push(el("span", {}, [el("span", { style: "color:var(--ink-muted);", text: a.sliceMetrics[sm].key + ": " }), el("span", { className: "num", text: fmtNum(a.sliceMetrics[sm].value) })]));',
    '      }',
    '      for (var oh = 0; oh < a.overhead.length && oh < 2; oh++) {',
    '        metricChips.push(el("span", {}, [el("span", { style: "color:var(--ink-muted);", text: tr(a.overhead[oh].labelZh, a.overhead[oh].labelEn) + ": " }), el("span", { className: "num", text: fmtNum(a.overhead[oh].value) + a.overhead[oh].unit })]));',
    '      }',
    '',
    '      var lineageText = tr("父代 ", "Parent ") + a.parent + (a.dataParent && a.dataParent !== "R0" ? " · " + tr("数据管线 ", "Data ") + a.dataParent : "") + (a.donors.length ? " · " + tr("融合 ", "Donors ") + a.donors.join(",") : "");',
    '',
    '      return el("article", {',
    '        id: "attempt-card-" + a.roundId + "-" + a.branchId,',
    '        className: "attempt-card" + (isSel ? " selected" : "")',
    '      }, [',
    '        el("div", { className: "attempt-top" }, [',
    '          el("div", { style: "display:flex;flex-wrap:wrap;gap:6px;align-items:center;" }, [',
    '            el("button", {',
    '              type: "button",',
    '              className: "btn num",',
    '              style: "font-weight:700;padding:2px 8px;",',
    '              text: a.roundId + " · " + a.branchId,',
    '              onclick: function() {',
    '                UI.selectedRound = a.roundId;',
    '                UI.selectedBranch = a.branchId;',
    '                syncHashFromState(false);',
    '                renderAll();',
    '              }',
    '            }),',
    '            el("span", { className: statusBadgeClass(a.status), text: trObj(a.statusLabel, a.status) }),',
    '            a.beatSota ? el("span", { className: "badge badge-emerald", text: tr("\\ud83c\\udfc6 超越开源 SOTA", "\\ud83c\\udfc6 Beats Open SOTA") }) : null,',
    '            el("span", { className: "badge", text: trObj(a.roundModeLabel, a.roundMode) + " · " + trObj(a.kindLabel, a.kind) })',
    '          ]),',
    '          el("label", { style: "display:inline-flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;color:var(--ink-secondary);" }, [',
    '            el("input", {',
    '              type: "checkbox",',
    '              checked: isCompared,',
    '              onchange: function(ev) {',
    '                if (ev.target.checked) {',
    '                  if (UI.compareIds.length >= 2) UI.compareIds.shift();',
    '                  if (UI.compareIds.indexOf(a.attemptId) === -1) UI.compareIds.push(a.attemptId);',
    '                } else {',
    '                  UI.compareIds = UI.compareIds.filter(function(x) { return x !== a.attemptId; });',
    '                }',
    '                renderAll();',
    '              }',
    '            }),',
    '            tr("加入对比 (最多2项)", "Compare (max 2)")',
    '          ])',
    '        ]),',
    '        el("div", { className: "meta-row" }, [',
    '          el("span", { className: "badge", text: trObj(a.layerLabel, a.layer) }),',
    '          el("span", { className: "badge", text: trObj(a.operatorLabel, a.operator) }),',
    '          el("span", { className: "badge", text: trObj(a.modalityLabel, a.modality) + " @ " + a.site }),',
    '          el("span", { className: "badge num", text: lineageText }),',
    '          el("span", { className: "badge", text: trObj(a.protocolLabel, a.groupId) })',
    '        ]),',
    '        a.hypothesis ? el("p", { className: "attempt-hyp", text: a.hypothesis }) : null,',
    '        el("div", { className: "metrics-strip" }, metricChips),',
    '        el("p", { className: "verdict-line" }, [',
    '          el("strong", { text: tr("独立评审与留淘结论 (" + a.reviewVerdict + ")：", "Review & Disposition (" + a.reviewVerdict + "): ") }),',
    '          a.keepPruneReason',
    '        ]),',
    '        a.roundDocExcerpt ? el("details", { className: "doc-drawer", open: isSel }, [',
    '          el("summary", { text: tr("展开本轮实验电子笔记 (" + a.roundDocRelPath + ")", "Expand Round Brief (" + a.roundDocRelPath + ")") }),',
    '          el("pre", { className: "pre-clean", text: a.roundDocExcerpt })',
    '        ]) : null',
    '      ]);',
    '    });',
    '    container.replaceChildren.apply(container, nodes);',
    '  }',
    '',
    '  function renderInsightMiniSvg(chart) {',
    '    var items = chart.items || [];',
    '    if (items.length === 0) return null;',
    '    var vals = items.map(function(x) { return x.value; });',
    '    var maxV = Math.max.apply(null, vals);',
    '    var minV = Math.min(0, Math.min.apply(null, vals));',
    '    var span = (maxV - minV) || 1;',
    '    var W = 460, H = Math.max(130, items.length * 30 + 28);',
    '    var padL = 152, padR = 64, padT = 12;',
    '    var barW = W - padL - padR;',
    '    var kids = [];',
    '    for (var i = 0; i < items.length; i++) {',
    '      var it = items[i];',
    '      var y = padT + i * 28;',
    '      var w = Math.max(3, ((it.value - minV) / span) * barW);',
    '      var hi = typeof it.isHighlight === "boolean" ? it.isHighlight : i === items.length - 1;',
    '      kids.push(svgEl("text", { x: padL - 8, y: y + 14, "text-anchor": "end", fill: "var(--ink-secondary)", "font-size": 11.5 }, String(it.label || "").slice(0, 24)));',
    '      kids.push(svgEl("rect", { x: padL, y: y + 3, width: w, height: 15, rx: 3, fill: hi ? "var(--accent)" : "var(--border-strong)" }));',
    '      kids.push(svgEl("text", { x: padL + w + 6, y: y + 14, fill: "var(--ink)", "font-size": 11.5, "font-family": "var(--font-mono)" }, fmtNum(it.value)));',
    '    }',
    '    return el("div", { className: "panel" }, [',
    '      el("div", { style: "font-weight:600;margin-bottom:6px;", text: chart.title + (chart.metricLabel ? " (" + chart.metricLabel + ")" : "") }),',
    '      svgEl("svg", { viewBox: "0 0 " + W + " " + H, style: "width:100%;height:auto;display:block;" }, kids)',
    '    ]);',
    '  }',
    '',
    '  function renderInteractiveTableCard(table, topicId) {',
    '    var sortKey = topicId + ":" + table.id;',
    '    var sortState = UI.tableSort[sortKey] || { col: -1, asc: false };',
    '    var meta = computeTableColumnRanks(table);',
    '    var rows = table.rows.slice();',
    '    if (sortState.col >= 0 && sortState.col < table.headers.length) {',
    '      var sc = sortState.col;',
    '      rows.sort(function(ra, rb) {',
    '        var na = parseLeadingNumeric(ra[sc]);',
    '        var nb = parseLeadingNumeric(rb[sc]);',
    '        if (na !== null && nb !== null) return sortState.asc ? na - nb : nb - na;',
    '        return sortState.asc',
    '          ? String(ra[sc] || "").localeCompare(String(rb[sc] || ""))',
    '          : String(rb[sc] || "").localeCompare(String(ra[sc] || ""));',
    '      });',
    '    }',
    '    var workingTable = { headers: table.headers, rows: rows, columnDirections: table.columnDirections };',
    '',
    '    var ths = table.headers.map(function(h, idx) {',
    '      var arrow = sortState.col === idx ? (sortState.asc ? " \\u25b2" : " \\u25bc") : "";',
    '      return el("th", {',
    '        className: idx > 0 && meta[idx] && meta[idx].isNumeric ? "num-col" : "",',
    '        text: h + arrow,',
    '        onclick: function() {',
    '          if (sortState.col === idx) UI.tableSort[sortKey] = { col: idx, asc: !sortState.asc };',
    '          else UI.tableSort[sortKey] = { col: idx, asc: meta[idx] && meta[idx].direction === "lower" };',
    '          renderAll();',
    '        }',
    '      });',
    '    });',
    '',
    '    var trs = rows.map(function(r) {',
    '      var tds = table.headers.map(function(_, cIdx) {',
    '        var val = r[cIdx] !== undefined ? r[cIdx] : "";',
    '        var nv = parseLeadingNumeric(val);',
    '        var cls = [];',
    '        if (cIdx > 0 && meta[cIdx] && meta[cIdx].isNumeric) cls.push("num-col");',
    '        if (nv !== null && meta[cIdx] && meta[cIdx].best !== null && nv === meta[cIdx].best) cls.push("rank-best");',
    '        else if (nv !== null && meta[cIdx] && meta[cIdx].second !== null && nv === meta[cIdx].second) cls.push("rank-second");',
    '        return el("td", { className: cls.join(" "), text: val || "—" });',
    '      });',
    '      return el("tr", {}, tds);',
    '    });',
    '',
    '    return el("div", { className: "panel", style: "margin-bottom:14px;" }, [',
    '      el("div", { style: "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;" }, [',
    '        el("div", {}, [',
    '          el("strong", { style: "font-size:14.5px;", text: tr(table.titleZh, table.titleEn) }),',
    '          el("span", { className: "num", style: "font-size:11.5px;color:var(--ink-muted);margin-left:8px;", text: table.sourceRel })',
    '        ]),',
    '        el("div", { style: "display:flex;flex-wrap:wrap;gap:6px;" }, [',
    '          el("button", {',
    '            type: "button",',
    '            className: "btn",',
    '            text: tr("一键复制 LaTeX tabular", "Copy LaTeX tabular"),',
    '            onclick: function() { copyTextToClipboard(convertTableToLatexTabular(workingTable), "LaTeX tabular (" + table.id + ")"); }',
    '          }),',
    '          el("button", {',
    '            type: "button",',
    '            className: "btn",',
    '            text: tr("复制 Markdown", "Copy Markdown"),',
    '            onclick: function() { copyTextToClipboard(convertTableToMarkdown(workingTable), "Markdown (" + table.id + ")"); }',
    '          }),',
    '          el("button", {',
    '            type: "button",',
    '            className: "btn",',
    '            text: tr("复制 CSV", "Copy CSV"),',
    '            onclick: function() { copyTextToClipboard(convertTableToCsv(workingTable), "CSV (" + table.id + ")"); }',
    '          })',
    '        ])',
    '      ]),',
    '      el("div", { className: "table-wrap" }, [',
    '        el("table", { className: "acad-table" }, [',
    '          el("thead", {}, [el("tr", {}, ths)]),',
    '          el("tbody", {}, trs)',
    '        ])',
    '      ])',
    '    ]);',
    '  }',
    '',
    '  function renderLayer3PaperKit(shell, topic) {',
    '    var pk = topic.paperKit;',
    '    if (!pk) return;',
    '',
    '    var kids = [',
    '      el("div", { className: "layer-header" }, [',
    '        el("div", {}, [',
    '          el("div", { className: "layer-tag", text: tr("第三层 · 论文执笔与组会汇报弹药提取层", "LAYER 3 · PAPER WRITING & SEMINAR ASSET EXTRACTION") }),',
    '          el("h2", { className: "layer-title", text: tr("可排序论文实验表 (一键 LaTeX tabular)、矢量图表画廊与复现锚点", "Sortable Paper Tables (1-Click LaTeX), Figures Gallery & Repro Kit") })',
    '        ]),',
    '        el("span", { className: "badge badge-emerald num", text: pk.relDir })',
    '      ])',
    '    ];',
    '',
    '    if (pk.domainInsights) {',
    '      var di = pk.domainInsights;',
    '      var hlNodes = (di.highlights || []).map(function(h) {',
    '        return el("div", { className: "pillar-col" }, [',
    '          h.title || h.metric ? el("div", { className: "pillar-title", text: (h.title || "") + (h.metric ? " · " + h.metric : "") }) : null,',
    '          el("p", { className: "pillar-body", text: h.detail })',
    '        ]);',
    '      });',
    '      var chartNodes = (di.charts || []).map(renderInsightMiniSvg).filter(Boolean);',
    '      kids.push(el("div", { className: "panel", style: "margin-bottom:14px;" }, [',
    '        el("div", { style: "font-weight:600;margin-bottom:6px;", text: tr("学科专属因果洞察与细分剖析", "Domain-Specific Empirical Insights") }),',
    '        di.summary ? el("p", { style: "margin:0 0 10px;color:var(--ink-secondary);", text: di.summary }) : null,',
    '        hlNodes.length > 0 ? el("div", { className: "pillars-grid", style: "margin-bottom:10px;" }, hlNodes) : null,',
    '        chartNodes.length > 0 ? el("div", { className: "figures-grid" }, chartNodes) : null',
    '      ]));',
    '    }',
    '',
    '    if (Array.isArray(pk.tables)) {',
    '      for (var t = 0; t < pk.tables.length; t++) {',
    '        kids.push(renderInteractiveTableCard(pk.tables[t], topic.topicId));',
    '      }',
    '    }',
    '',
    '    if (Array.isArray(pk.figures) && pk.figures.length > 0) {',
    '      var figCards = pk.figures.map(function(fg) {',
    '        return el("div", { className: "figure-card" }, [',
    '          el("img", {',
    '            src: fg.dataUri,',
    '            alt: fg.title,',
    '            onclick: function() { openLightbox(fg); }',
    '          }),',
    '          el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" }, [',
    '            el("span", { style: "font-size:12.5px;font-weight:600;", text: fg.fileName }),',
    '            el("a", {',
    '              className: "btn",',
    '              href: fg.dataUri,',
    '              download: fg.fileName,',
    '              text: tr("下载 ." + fg.ext, "Download ." + fg.ext)',
    '            })',
    '          ])',
    '        ]);',
    '      });',
    '      kids.push(el("div", { style: "margin-bottom:14px;" }, [',
    '        el("h3", { style: "font-size:14.5px;margin:0 0 8px;", text: tr("高清实验图表画廊 (点击放大预览 / 一键下载原图)", "Figures Gallery (Click to Zoom / 1-Click Download)") }),',
    '        el("div", { className: "figures-grid" }, figCards)',
    '      ]));',
    '    }',
    '',
    '    var assetPanels = [];',
    '    if (pk.draftPreview) {',
    '      assetPanels.push(el("div", { className: "panel" }, [',
    '        el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" }, [',
    '          el("strong", { text: tr("核心方法与实验两章手稿 (method_and_experiments_draft.md)", "Core 2-Chapter Manuscript Draft") }),',
    '          el("button", { type: "button", className: "btn", text: tr("复制初稿全文", "Copy Draft"), onclick: function() { copyTextToClipboard(pk.draftPreview, "method_and_experiments_draft.md"); } })',
    '        ]),',
    '        el("details", { className: "doc-drawer" }, [',
    '          el("summary", { text: tr("展开阅读核心公式、算法伪代码与实验章节全文", "Expand Full Method & Experiments Draft") }),',
    '          el("pre", { className: "pre-clean", text: pk.draftPreview })',
    '        ])',
    '      ]));',
    '    }',
    '    if (pk.manifestPreview) {',
    '      assetPanels.push(el("div", { className: "panel" }, [',
    '        el("strong", { text: tr("主张—原始证据审计映射单 (MANIFEST.md)", "Claim-to-Evidence Audit Manifest (MANIFEST.md)") }),',
    '        el("details", { className: "doc-drawer" }, [',
    '          el("summary", { text: tr("展开核对论文主张与落盘数据路径映射", "Expand Claim-Evidence Mapping") }),',
    '          el("pre", { className: "pre-clean", text: pk.manifestPreview })',
    '        ])',
    '      ]));',
    '    }',
    '    if (pk.refsBibText) {',
    '      assetPanels.push(el("div", { className: "panel" }, [',
    '        el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" }, [',
    '          el("strong", { text: tr("已核验 BibTeX 参考文献库 (refs.bib · " + pk.bibEntries.length + " 篇)", "Verified BibTeX References (refs.bib · " + pk.bibEntries.length + ")") }),',
    '          el("button", { type: "button", className: "btn", text: tr("一键复制 BibTeX", "Copy BibTeX"), onclick: function() { copyTextToClipboard(pk.refsBibText, "refs.bib"); } })',
    '        ]),',
    '        el("details", { className: "doc-drawer" }, [',
    '          el("summary", { text: tr("展开预览 BibTeX 条目", "Expand BibTeX Entries") }),',
    '          el("pre", { className: "pre-clean", text: pk.refsBibText })',
    '        ])',
    '      ]));',
    '    }',
    '    var reproCmd = pk.reproduceCommands && (pk.reproduceCommands.sh || pk.reproduceCommands.ps1);',
    '    if (reproCmd) {',
    '      assetPanels.push(el("div", { className: "panel" }, [',
    '        el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" }, [',
    '          el("strong", { text: tr("洁净室一键复跑命令锚点 (code/reproduce.sh)", "Clean-Room Reproduction Command") }),',
    '          el("button", { type: "button", className: "btn", text: tr("复制复跑命令", "Copy Repro Script"), onclick: function() { copyTextToClipboard(reproCmd, "reproduce command"); } })',
    '        ]),',
    '        el("pre", { className: "pre-clean", text: reproCmd })',
    '      ]));',
    '    }',
    '    if (assetPanels.length > 0) {',
    '      kids.push(el("div", { style: "display:grid;grid-template-columns:1fr;gap:12px;" }, assetPanels));',
    '    }',
    '',
    '    shell.appendChild(el("section", { className: "layer-section", id: "layer-3-paperkit" }, kids));',
    '  }',
    '',
    '  function openLightbox(fg) {',
    '    var lb = document.getElementById("portal-lightbox");',
    '    if (!lb) return;',
    '    lb.replaceChildren(el("div", { className: "lightbox-inner" }, [',
    '      el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:12px;" }, [',
    '        el("strong", { text: fg.fileName }),',
    '        el("button", { type: "button", className: "btn", text: tr("关闭预览", "Close"), onclick: function() { lb.classList.remove("open"); } })',
    '      ]),',
    '      el("img", { src: fg.dataUri, alt: fg.title })',
    '    ]));',
    '    lb.classList.add("open");',
    '  }',
    '',
    '  function renderAll() {',
    '    document.documentElement.setAttribute("data-theme", UI.theme);',
    '    document.documentElement.setAttribute("lang", UI.lang === "en" ? "en" : "zh-CN");',
    '    var root = document.getElementById("portal-app");',
    '    if (!root) return;',
    '    root.replaceChildren();',
    '    var topic = getCurrentTopic();',
    '    renderHeaderAndTopicBar(root, topic);',
    '    var shell = el("main", { className: "shell" });',
    '    renderPortfolioOverviewMatrix(shell);',
    '    renderLayer1Advisor(shell, topic);',
    '    renderLayer2Explorer(shell, topic);',
    '    renderLayer3PaperKit(shell, topic);',
    '    root.appendChild(shell);',
    '  }',
    '',
    '  applyHashToState();',
    '  window.addEventListener("hashchange", function() { applyHashToState(); renderAll(); });',
    '  renderAll();',
    '})();',
  ].join('\n');
}

export function renderPortalHtml(dataset, { mode = 'portal', focusTopic = '', workspaceId = '' } = {}) {
  const safeDataset = isPlainObject(dataset) ? { ...dataset } : { topics: [] };
  if (mode === 'topic' && safeDataset.topics?.length === 1) {
    safeDataset.isolatedSingleTopic = true;
  }
  if (focusTopic && Array.isArray(safeDataset.topics) && safeDataset.topics.some((t) => t.topicId === focusTopic)) {
    safeDataset.defaultTopicId = focusTopic;
  }

  const rawTitle =
    safeDataset.isolatedSingleTopic && safeDataset.topics?.[0]
      ? `${safeDataset.topics[0].topicId} · ${safeDataset.topics[0].title} — Eureka Experiment Explorer`
      : `${safeDataset.project?.title || 'Eureka Research Project'} — Experiment Portal`;

  const esc = escapeHtmlText;
  const safeTitle = esc(scrubPortalText(rawTitle, 180));
  const cleanWsId = /^[a-f0-9]{16}$/i.test(String(workspaceId || '')) ? String(workspaceId).toLowerCase() : '';
  const serializedJson = safeSerializeJsonForHtmlScript(safeDataset);

  const primaryTopic =
    Array.isArray(safeDataset.topics) && safeDataset.topics.length > 0
      ? safeDataset.topics.find((t) => t.topicId === safeDataset.defaultTopicId) || safeDataset.topics[0]
      : null;
  const noscriptAdvisor =
    primaryTopic && isPlainObject(primaryTopic.explorationAdvisor) ? primaryTopic.explorationAdvisor : null;
  const nsMode = primaryTopic?.thinkingMode === 'lite' ? 'lite' : primaryTopic?.thinkingMode === 'ultra' ? 'ultra' : 'standard';
  const nsModeBadgeCls =
    nsMode === 'ultra' ? 'badge-thinking-ultra' : nsMode === 'lite' ? 'badge-thinking-lite' : 'badge-thinking-standard';
  const nsModeBadgeLabel = nsMode === 'ultra' ? 'ULTRA' : nsMode === 'lite' ? 'LITE' : 'STANDARD';
  const nsRadar = primaryTopic && isPlainObject(primaryTopic.sixBridgeRadar) ? primaryTopic.sixBridgeRadar : null;
  const nsConn = nsRadar ? Math.max(0, Math.min(6, Number(nsRadar.connectedCount || 0))) : 0;
  const nsPct = Math.round((nsConn / 6) * 100);
  const nsUltra = primaryTopic && isPlainObject(primaryTopic.ultraTransfer) ? primaryTopic.ultraTransfer : null;
  const nsBrain = primaryTopic && isPlainObject(primaryTopic.brainstorm) ? primaryTopic.brainstorm : null;
  const nsRadarHtml = nsRadar
    ? [
        '<div class="six-bridge-box">',
        `<div class="advisor-nav-head"><span class="advisor-nav-title">六座证据桥系统完备性雷达</span><span class="badge ${nsModeBadgeCls}">${nsModeBadgeLabel}</span><span class="badge num">${nsConn} / 6 Bridges</span></div>`,
        `<div class="bridge-progress-track" role="progressbar"><div class="bridge-progress-fill" style="width:${nsPct}%;"></div></div>`,
        `<div class="bridges-grid">${(Array.isArray(nsRadar.bridges) ? nsRadar.bridges : [])
          .map((b) => `<div class="bridge-chip${b.verified ? ' bridge-verified' : ''}"><span class="num">${esc(scrubPortalText(b.id || '', 8))}</span> ${esc(scrubPortalText(b.title || '', 80))} (${esc(scrubPortalText(b.code || '', 24))})</div>`)
          .join('')}</div>`,
        '</div>',
      ].join('')
    : '';
  const nsUltraDevHtml = nsUltra && Array.isArray(nsUltra.survivingRoutes)
    ? nsUltra.survivingRoutes
        .map((sr) => {
          const dev = scrubPortalText(sr?.microProbe?.theoryDeviationNote || sr?.assumptionDeviations || '', 360);
          return dev ? `<p class="advisor-axis-body reality-deviation-note">理论与现实偏差实录 [${esc(scrubPortalText(sr?.candidateId || 'U1', 24))}]：${esc(dev)}</p>` : '';
        })
        .filter(Boolean)
        .join('')
    : '';
  const nsIdeationHtml =
    nsUltra || nsBrain
      ? `<div class="ideation-box">${
          nsUltra
            ? `<p class="advisor-rationale">${esc(scrubPortalText(nsUltra.structuralProblem || '', 360))}</p>${nsUltraDevHtml}<div class="salvage-pre">${esc(scrubPortalText(nsUltra.salvageBoxMarkdown || '', 900))}</div>`
            : `<p class="advisor-rationale">${esc(scrubPortalText(nsBrain.summary || '', 300))}</p><div class="salvage-pre">${esc(scrubPortalText(nsBrain.salvageBoxMarkdown || '', 900))}</div>`
        }</div>`
      : '';
  const noscriptBlock = noscriptAdvisor
    ? [
        '<noscript><section class="shell">',
        nsRadarHtml,
        nsIdeationHtml,
        '<div class="advisor-nav-box">',
        '<div class="advisor-nav-head">',
        '<span class="advisor-nav-title">纵横探索导航 / Depth &times; Breadth Advisor</span>',
        `<span class="badge num">${esc(scrubPortalText(noscriptAdvisor.recommendedAxis || '', 64))}</span>`,
        '</div>',
        `<p class="advisor-rationale">${esc(scrubPortalText(noscriptAdvisor.rationaleZh || noscriptAdvisor.rationaleEn || '', 600))}</p>`,
        '<div class="advisor-axes-grid">',
        `<div class="advisor-axis-card"><div class="advisor-axis-head"><span>🔬 纵向方法自迭代</span></div><p class="advisor-axis-body">${esc(
          scrubPortalText(noscriptAdvisor.verticalPlanZh || noscriptAdvisor.verticalPlanEn || '', 600)
        )}</p></div>`,
        `<div class="advisor-axis-card"><div class="advisor-axis-head"><span>🧭 横向课题拓展</span></div><p class="advisor-axis-body">${esc(
          scrubPortalText(noscriptAdvisor.horizontalPlanZh || noscriptAdvisor.horizontalPlanEn || '', 600)
        )}</p></div>`,
        '</div></div></section></noscript>',
      ].join('')
    : nsRadarHtml || nsIdeationHtml
      ? `<noscript><section class="shell">${nsRadarHtml}${nsIdeationHtml}</section></noscript>`
      : '';

  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN" data-theme="light">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex, nofollow, noarchive">',
    ...(cleanWsId ? [`<meta name="eureka-workspace-id" content="${cleanWsId}">`] : []),
    `<title>${safeTitle}</title>`,
    '<style>',
    buildInlinePortalStyles(),
    '</style>',
    '</head>',
    '<body>',
    `<div id="portal-app">${noscriptBlock}</div>`,
    '<div id="portal-svg-tooltip" class="svg-tooltip"></div>',
    '<div id="portal-lightbox" class="lightbox"></div>',
    '<div id="portal-toast" class="toast"></div>',
    `<script id="eureka-portal-data" type="application/json">${serializedJson}</script>`,
    '<script>',
    buildInlinePortalClientScript(),
    '</script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

// ============================================================================
// 3. Dual-Track Build & Clean-Room Web Publish (`buildProjectPortal`)
// ============================================================================

function writePortalGovernanceSealSafe(canonicalRoot, absFilePaths, env = process.env, slug = pluginSlug()) {
  try {
    const absRoot = path.resolve(canonicalRoot);
    const wsKey = process.platform === 'win32' ? absRoot.toLowerCase() : absRoot;
    const wsHash = crypto.createHash('sha256').update(wsKey, 'utf8').digest('hex').slice(0, 16);
    const sealsDir = path.join(resolveStateRootForEnv(env), 'guards', 'portal-seals');
    fs.mkdirSync(sealsDir, { recursive: true });
    const sealPath = path.join(sealsDir, `${wsHash}.json`);

    let filesMap = {};
    let dirsMap = {};
    const existingSt = safeLstat(sealPath);
    if (existingSt && !existingSt.isSymbolicLink() && existingSt.isFile()) {
      try {
        const prev = sanitizeParsedJson(JSON.parse(fs.readFileSync(sealPath, 'utf8')));
        if (isPlainObject(prev?.files)) filesMap = { ...prev.files };
        if (isPlainObject(prev?.dirs)) dirsMap = { ...prev.dirs };
      } catch {
        filesMap = {};
        dirsMap = {};
      }
    }

    const ctrlConfigRel = `.${slug}/portal-config.json`;
    const ctrlPortalPrefix = `.${slug}/portal/`;
    const ctrlPortalDir = `.${slug}/portal`;
    let mutated = false;

    for (const absFile of absFilePaths) {
      const lst = safeLstat(absFile);
      if (!lst || lst.isSymbolicLink() || !lst.isFile()) continue;
      const relPosix = path.relative(absRoot, absFile).replace(/\\/g, '/');
      if (!relPosix || relPosix.startsWith('..') || FORBIDDEN_OBJECT_KEYS.has(relPosix)) continue;
      if (relPosix !== ctrlConfigRel && !relPosix.startsWith(ctrlPortalPrefix)) continue;

      const sha256 = crypto.createHash('sha256').update(fs.readFileSync(absFile)).digest('hex');
      filesMap[relPosix] = sha256;

      const parts = relPosix.split('/');
      let curDir = '';
      for (let i = 0; i < parts.length - 1; i++) {
        curDir = curDir ? `${curDir}/${parts[i]}` : parts[i];
        if (
          !FORBIDDEN_OBJECT_KEYS.has(curDir) &&
          (curDir === ctrlPortalDir || curDir.startsWith(ctrlPortalPrefix))
        ) {
          dirsMap[curDir] = true;
        }
      }
      mutated = true;
    }

    if (mutated) {
      atomicWriteJson(sealPath, {
        schemaVersion: '2.6.0',
        updatedAt: new Date().toISOString(),
        files: filesMap,
        dirs: dirsMap,
      });
    }
  } catch {
    /* non-fatal portal seal sync */
  }
}

export function buildProjectPortal({
  cwd = process.cwd(),
  includeDeliverables = false,
  outExplorerPath = '',
  focusTopic = '',
  syncWeb = true,
  slug = pluginSlug(),
  env = process.env,
} = {}) {
  const canonicalRoot = resolveCanonicalProjectRoot(path.resolve(cwd || process.cwd()), slug);
  const fullDataset = collectProjectPortalDataset({
    cwd: canonicalRoot,
    focusTopic,
    includeAllTopics: true,
    slug,
    env,
  });

  const portalCfg = ensureProjectPortalConfig(canonicalRoot, {
    title: fullDataset.project?.title || '',
    topicIds: fullDataset.topicIds || [],
    slug,
    env,
  });

  const workspaceId = computePortalWorkspaceId(canonicalRoot);
  const effectiveFocus = focusTopic || fullDataset.defaultTopicId || fullDataset.topicIds?.[0] || 'T1';
  const multiTopicPortalHtml = renderPortalHtml(fullDataset, {
    mode: 'portal',
    focusTopic: effectiveFocus,
    workspaceId,
  });

  // Render strictly isolated single-topic pages (`includeAllTopics: false`) for `/topics/<T>/explore.html` & per-topic `paper-kit/results/explore.html`
  const isolatedHtmlByTopic = new Map();
  for (const tId of fullDataset.topicIds || []) {
    const isolatedDataset = collectProjectPortalDataset({
      cwd: canonicalRoot,
      focusTopic: tId,
      includeAllTopics: false,
      slug,
      env,
    });
    isolatedHtmlByTopic.set(
      tId,
      renderPortalHtml(isolatedDataset, {
        mode: 'topic',
        focusTopic: tId,
        workspaceId,
      })
    );
  }

  // Track 1 (Always): Control-plane live copies (`.eureka-research-swarm/portal/**`)
  const controlPortalDir = path.join(canonicalRoot, `.${slug}`, 'portal');
  const controlPortalIndexPath = path.join(controlPortalDir, 'index.html');
  atomicWriteTextNoSymlink(canonicalRoot, controlPortalIndexPath, multiTopicPortalHtml);

  const controlIsolatedPaths = {};
  for (const [tId, html] of isolatedHtmlByTopic.entries()) {
    const tOut = path.join(controlPortalDir, 'topics', tId, 'explore.html');
    atomicWriteTextNoSymlink(canonicalRoot, tOut, html);
    controlIsolatedPaths[tId] = tOut;
  }

  writePortalGovernanceSealSafe(
    canonicalRoot,
    [portalCfg.configPath, controlPortalIndexPath, ...Object.values(controlIsolatedPaths)],
    env,
    slug
  );

  // Track 2 (Deliverables phase / retroactive `portal build` ONLY — never touches `work/deliverables/**` during live round recording!)
  let deliverablePortalPath = null;
  const deliverableExplorerPaths = [];
  const writtenSet = new Set();
  const writeExplorerTarget = (targetAbs, topicToFocus) => {
    const normAbs = path.resolve(targetAbs);
    if (writtenSet.has(normAbs)) return;
    assertNoSymlinkChain(canonicalRoot, normAbs, 'SYMLINK_FORBIDDEN_IN_PORTAL');
    const focusId = topicToFocus || effectiveFocus;
    let explorerHtml = isolatedHtmlByTopic.get(focusId);
    if (!explorerHtml) {
      const isolatedFallback = collectProjectPortalDataset({
        cwd: canonicalRoot,
        focusTopic: focusId,
        includeAllTopics: false,
        slug,
        env,
      });
      explorerHtml = renderPortalHtml(isolatedFallback, {
        mode: 'topic',
        focusTopic: focusId,
        workspaceId,
      });
    }
    atomicWriteTextNoSymlink(canonicalRoot, normAbs, explorerHtml);
    writtenSet.add(normAbs);
    deliverableExplorerPaths.push(normAbs);
  };

  if (outExplorerPath && String(outExplorerPath).trim()) {
    const absOut = rebaseOntoProjectRoot(canonicalRoot, path.resolve(canonicalRoot, String(outExplorerPath).trim()));
    writeExplorerTarget(absOut, effectiveFocus);
  }

  if (includeDeliverables === true) {
    deliverablePortalPath = path.join(canonicalRoot, 'work', 'deliverables', 'portal', 'index.html');
    atomicWriteTextNoSymlink(canonicalRoot, deliverablePortalPath, multiTopicPortalHtml);

    const sharedPkDir = path.join(canonicalRoot, 'work', 'deliverables', 'paper-kit');
    const sharedPkSt = safeLstat(sharedPkDir);
    if (sharedPkSt && !sharedPkSt.isSymbolicLink() && sharedPkSt.isDirectory()) {
      let sharedTopic = effectiveFocus;
      const seriesPath = path.join(sharedPkDir, 'results', 'evolution_series.json');
      const serSt = safeLstat(seriesPath);
      if (serSt && !serSt.isSymbolicLink() && serSt.isFile()) {
        try {
          const serObj = sanitizeParsedJson(JSON.parse(fs.readFileSync(seriesPath, 'utf8')));
          if (typeof serObj?.topicId === 'string' && serObj.topicId.trim()) {
            sharedTopic = serObj.topicId.trim();
          }
        } catch {
          /* ignore */
        }
      }
      writeExplorerTarget(path.join(sharedPkDir, 'results', 'explore.html'), sharedTopic);
    }

    for (const tId of fullDataset.topicIds || []) {
      const perTopicPkDir = path.join(canonicalRoot, 'work', 'deliverables', tId, 'paper-kit');
      const ptSt = safeLstat(perTopicPkDir);
      if (ptSt && !ptSt.isSymbolicLink() && ptSt.isDirectory()) {
        writeExplorerTarget(path.join(perTopicPkDir, 'results', 'explore.html'), tId);
      }
    }
  }

  // Track 3 (Clean-room `webRoot` atomic sync when configured)
  let webSynced = false;
  let webProjectDir = null;
  const hostCfg = portalCfg.hostConfig;
  if (syncWeb !== false && hostCfg.enabled && hostCfg.webRoot) {
    const cleanWebRoot = ensureCleanRoomWebRootIndex(hostCfg.webRoot, slug);
    webProjectDir = path.join(cleanWebRoot, portalCfg.projectUrlKey);
    const existingWebIndex = path.join(webProjectDir, 'index.html');
    const existingSnippet = readHtmlHeadSnippetSafe(existingWebIndex);
    const existingOwnerWsId = extractPortalWorkspaceIdFromHtml(existingSnippet);
    if (existingOwnerWsId && existingOwnerWsId !== workspaceId) {
      throw makePortalError(
        'PORTAL_WEB_SLUG_COLLISION',
        `Refusing to overwrite webRoot directory "${webProjectDir}" owned by a different workspace (${existingOwnerWsId} != ${workspaceId}).`
      );
    }
    atomicWriteTextNoSymlink(cleanWebRoot, path.join(webProjectDir, 'robots.txt'), ROBOTS_TXT_DISALLOW_ALL, 'SYMLINK_FORBIDDEN_IN_WEB_ROOT');
    atomicWriteTextNoSymlink(cleanWebRoot, path.join(webProjectDir, 'index.html'), multiTopicPortalHtml, 'SYMLINK_FORBIDDEN_IN_WEB_ROOT');
    for (const [tId, singleHtml] of isolatedHtmlByTopic.entries()) {
      atomicWriteTextNoSymlink(
        cleanWebRoot,
        path.join(webProjectDir, 'topics', tId, 'explore.html'),
        singleHtml,
        'SYMLINK_FORBIDDEN_IN_WEB_ROOT'
      );
    }
    webSynced = true;
  }

  return {
    ok: true,
    canonicalRoot,
    topicIds: fullDataset.topicIds,
    defaultTopicId: effectiveFocus,
    projectSlug: portalCfg.projectSlug,
    tokenMode: portalCfg.tokenMode,
    projectUrlKey: portalCfg.projectUrlKey,
    portalUrl: portalCfg.urls.portalUrl,
    topicUrls: portalCfg.urls.topicUrls,
    isolatedTopicUrls: portalCfg.urls.isolatedTopicUrls,
    controlPortalPath: controlPortalIndexPath,
    controlIsolatedPaths,
    deliverablePortalPath,
    deliverableExplorerPaths,
    webSynced,
    webRoot: hostCfg.webRoot || null,
    webProjectDir,
  };
}

/**
 * Fail-safe non-intrusive live portal refresh wrapper (`never throws`).
 */
export function autoRefreshProjectPortalSafe(cwd = process.cwd(), opts = {}) {
  try {
    const slug = opts?.slug || pluginSlug();
    const canonicalRoot = resolveCanonicalProjectRoot(path.resolve(cwd || process.cwd()), slug);
    const projFile = path.join(canonicalRoot, `.${slug}`, 'project.json');
    const st = safeLstat(projFile);
    if (!st || st.isSymbolicLink() || !st.isFile()) {
      return null;
    }
    return buildProjectPortal({
      cwd: canonicalRoot,
      includeDeliverables: false,
      ...opts,
    });
  } catch {
    return null;
  }
}

export function getPortalStatus({ cwd = process.cwd(), slug = pluginSlug(), env = process.env } = {}) {
  const canonicalRoot = resolveCanonicalProjectRoot(path.resolve(cwd || process.cwd()), slug);
  const hostCfg = readPortalHostConfig({ env, slug });
  const projConfigPath = path.join(canonicalRoot, `.${slug}`, 'portal-config.json');
  const projJsonExists = Boolean(safeLstat(path.join(canonicalRoot, `.${slug}`, 'project.json'))?.isFile());
  const cfgSt = safeLstat(projConfigPath);
  if (cfgSt && (cfgSt.isSymbolicLink() || !cfgSt.isFile())) {
    throw makePortalError('CORRUPT_PORTAL_CONFIG', `portal-config.json ("${projConfigPath}") cannot be a symbolic link or non-file.`);
  }

  let projectCfg = null;
  if (projJsonExists || cfgSt?.isFile()) {
    const tIds = discoverWorkspaceTopicIdsQuick(canonicalRoot, slug);
    let storedCfg = null;
    if (cfgSt?.isFile()) {
      try {
        const parsed = sanitizeParsedJson(JSON.parse(fs.readFileSync(projConfigPath, 'utf8')));
        if (isPlainObject(parsed)) storedCfg = parsed;
      } catch (err) {
        throw makePortalError(
          'CORRUPT_PORTAL_CONFIG',
          `Invalid JSON in "${projConfigPath}": ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
    const validSlug =
      typeof storedCfg?.projectSlug === 'string' && /^[a-z0-9][a-z0-9-]{1,39}$/.test(storedCfg.projectSlug)
        ? storedCfg.projectSlug
        : deriveProjectAsciiSlug(path.basename(canonicalRoot), canonicalRoot, false);
    const tokenMode = storedCfg?.tokenMode === 'off' ? 'off' : 'auto';
    const validToken =
      typeof storedCfg?.token === 'string' && /^[a-z0-9]{8}$/.test(storedCfg.token) ? storedCfg.token : '';
    const expectedUrlKey = tokenMode === 'off' ? validSlug : validToken ? `${validSlug}--${validToken}` : null;
    const projectUrlKey =
      expectedUrlKey && (!storedCfg?.projectUrlKey || storedCfg.projectUrlKey === expectedUrlKey)
        ? expectedUrlKey
        : expectedUrlKey;
    const urls = buildProjectPortalUrls(
      hostCfg.enabled && projectUrlKey ? hostCfg.baseUrl : '',
      projectUrlKey || '',
      tIds
    );
    projectCfg = {
      configured: Boolean(storedCfg && projectUrlKey),
      configPath: projConfigPath,
      projectSlug: validSlug,
      tokenMode,
      projectUrlKey,
      portalUrl: urls.portalUrl,
      topicUrls: urls.topicUrls,
      isolatedTopicUrls: urls.isolatedTopicUrls,
    };
  }

  const controlPortalPath = path.join(canonicalRoot, `.${slug}`, 'portal', 'index.html');
  const deliverablePortalPath = path.join(canonicalRoot, 'work', 'deliverables', 'portal', 'index.html');

  return {
    ok: true,
    canonicalRoot,
    host: hostCfg,
    project: projectCfg,
    files: {
      controlPortalExists: Boolean(safeLstat(controlPortalPath)?.isFile()),
      controlPortalPath,
      deliverablePortalExists: Boolean(safeLstat(deliverablePortalPath)?.isFile()),
      deliverablePortalPath,
      webPublishedExists:
        Boolean(hostCfg.webRoot && projectCfg?.projectUrlKey) &&
        Boolean(safeLstat(path.join(hostCfg.webRoot, projectCfg.projectUrlKey, 'index.html'))?.isFile()),
    },
  };
}

// ============================================================================
// 4. Hardened Read-Only Static HTTP Server (`startPortalHttpServer`)
// ============================================================================

const CONTENT_TYPES_BY_EXT = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
});

function setHardenedPortalHeaders(res, contentType = 'text/plain; charset=utf-8') {
  const isHtml = String(contentType || '').trim().toLowerCase().startsWith('text/html');
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Content-Security-Policy', isHtml ? PORTAL_HTML_CSP_HEADER : PORTAL_ASSET_CSP_HEADER);
}

function sendErrorResponse(req, res, statusCode, message) {
  setHardenedPortalHeaders(res, 'text/plain; charset=utf-8');
  if (statusCode === 405) {
    res.setHeader('Allow', 'GET, HEAD');
  }
  const body = Buffer.from(`${statusCode} ${message}\n`, 'utf8');
  res.setHeader('Content-Length', body.length);
  res.writeHead(statusCode);
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}

function isRealPathInside(realRoot, realCandidate) {
  const normRoot = process.platform === 'win32' ? realRoot.toLowerCase() : realRoot;
  const normCand = process.platform === 'win32' ? realCandidate.toLowerCase() : realCandidate;
  const rel = path.relative(normRoot, normCand);
  return Boolean(rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel) && !/^[a-zA-Z]:/.test(rel)));
}

export function startPortalHttpServer({
  webRoot = '',
  host = '127.0.0.1',
  port = 8788,
  prefix = '/r',
  slug = pluginSlug(),
  env = process.env,
} = {}) {
  const hostCfg = readPortalHostConfig({ env, slug });
  const rawRoot =
    String(webRoot || '').trim() ||
    hostCfg.webRoot ||
    path.join(resolveHomeForEnv(env), `.${slug}`, 'www');

  const safeWebRoot = ensureCleanRoomWebRootIndex(rawRoot, slug);
  const realWebRoot = fs.realpathSync(safeWebRoot);
  const normPrefix = normalizePortalPrefix(prefix !== undefined ? prefix : hostCfg.prefix || '/r');
  const numPort = Number(port);
  if (!Number.isInteger(numPort) || numPort < 0 || numPort > 65535) {
    throw makePortalError('INVALID_PORTAL_PORT', `--port must be an integer between 0 and 65535 (got "${port}").`);
  }
  const bindHost = String(host || '127.0.0.1').trim() || '127.0.0.1';

  const server = http.createServer((req, res) => {
    try {
      const method = String(req.method || '').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') {
        return sendErrorResponse(req, res, 405, 'Method Not Allowed');
      }

      const rawUrl = String(req.url || '/');
      const qIdx = rawUrl.search(/[?#]/);
      const rawPathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;

      if (!rawPathname.startsWith('/') || rawPathname.includes('\0') || /%00/i.test(rawPathname)) {
        return sendErrorResponse(req, res, 400, 'Bad Request');
      }
      if (rawPathname.includes('\\') || /%5c/i.test(rawPathname) || /(?:^|\/)(?:\.\.|%2e%2e|%2e\.|\.%2e)(?:\/|$)/i.test(rawPathname)) {
        return sendErrorResponse(req, res, 403, 'Forbidden');
      }

      let decodedPath;
      try {
        decodedPath = decodeURIComponent(rawPathname);
      } catch {
        return sendErrorResponse(req, res, 400, 'Malformed URI');
      }
      if (decodedPath.includes('\0')) {
        return sendErrorResponse(req, res, 400, 'Bad Request');
      }
      if (decodedPath.includes('\\')) {
        return sendErrorResponse(req, res, 403, 'Forbidden');
      }

      const rawCheckSegs = decodedPath.split('/').filter(Boolean);
      if (rawCheckSegs.some((s) => s === '.' || s === '..')) {
        return sendErrorResponse(req, res, 403, 'Forbidden');
      }

      let subPath = '';
      if (decodedPath === '/robots.txt') {
        subPath = '/robots.txt';
      } else if (!normPrefix) {
        subPath = decodedPath;
      } else if (decodedPath === normPrefix || decodedPath === `${normPrefix}/`) {
        subPath = '/';
      } else if (decodedPath.startsWith(`${normPrefix}/`)) {
        subPath = decodedPath.slice(normPrefix.length);
      } else {
        return sendErrorResponse(req, res, 404, 'Not Found');
      }

      const segments = subPath.split('/').filter(Boolean);
      for (const seg of segments) {
        if (seg === '.' || seg === '..' || seg.startsWith('.') || hasWindowsAdsStream(seg)) {
          return sendErrorResponse(req, res, 403, 'Forbidden');
        }
      }

      // Walk segments strictly via `lstatSync` to block all symlinks & NTFS junctions (`403`)
      let curAbs = realWebRoot;
      for (const seg of segments) {
        curAbs = path.join(curAbs, seg);
        const st = safeLstat(curAbs);
        if (!st) {
          return sendErrorResponse(req, res, 404, 'Not Found');
        }
        if (st.isSymbolicLink()) {
          return sendErrorResponse(req, res, 403, 'Forbidden');
        }
      }

      const targetSt = safeLstat(curAbs);
      if (!targetSt) {
        return sendErrorResponse(req, res, 404, 'Not Found');
      }
      if (targetSt.isSymbolicLink()) {
        return sendErrorResponse(req, res, 403, 'Forbidden');
      }

      let fileToServe = curAbs;
      if (targetSt.isDirectory()) {
        // Strictly `autoindex off`: serve `index.html` ONLY if regular non-symlink file exists
        const indexCandidate = path.join(curAbs, 'index.html');
        const idxSt = safeLstat(indexCandidate);
        if (!idxSt) {
          return sendErrorResponse(req, res, 404, 'Not Found');
        }
        if (idxSt.isSymbolicLink()) {
          return sendErrorResponse(req, res, 403, 'Forbidden');
        }
        if (!idxSt.isFile()) {
          return sendErrorResponse(req, res, 404, 'Not Found');
        }
        fileToServe = indexCandidate;
      } else if (!targetSt.isFile()) {
        return sendErrorResponse(req, res, 404, 'Not Found');
      }

      let realFile;
      try {
        realFile = fs.realpathSync(fileToServe);
      } catch {
        return sendErrorResponse(req, res, 404, 'Not Found');
      }
      if (!isRealPathInside(realWebRoot, realFile)) {
        return sendErrorResponse(req, res, 403, 'Forbidden');
      }

      const ext = path.extname(realFile).toLowerCase();
      const contentType = Object.hasOwn(CONTENT_TYPES_BY_EXT, ext)
        ? CONTENT_TYPES_BY_EXT[ext]
        : 'application/octet-stream';
      const body = fs.readFileSync(realFile);

      setHardenedPortalHeaders(res, contentType);
      res.setHeader('Content-Length', body.length);
      res.writeHead(200);
      if (method === 'HEAD') res.end();
      else res.end(body);
    } catch (err) {
      void redactDiagnosticText(err instanceof Error ? err.message : String(err), 120);
      return sendErrorResponse(req, res, 500, 'Internal Server Error');
    }
  });

  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : numPort;
      const displayHost = bindHost.includes(':') && !bindHost.startsWith('[') ? `[${bindHost}]` : bindHost;
      resolve({
        ok: true,
        server,
        host: bindHost,
        port: actualPort,
        prefix: normPrefix || '/',
        webRoot: realWebRoot,
        baseUrl: `http://${displayHost}:${actualPort}${normPrefix}`,
        close: () =>
          new Promise((resClose) => {
            server.close(() => resClose());
          }),
      });
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(numPort, bindHost);
  });
}
