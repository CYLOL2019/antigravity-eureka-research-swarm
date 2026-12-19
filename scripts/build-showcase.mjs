#!/usr/bin/env node
/**
 * Zero-Dependency Standalone Showcase Bundler & Optical/Security Contract Validator
 * (`scripts/build-showcase.mjs`, Node.js >= 20, 0 external packages).
 *
 * Bundles:
 *   - docs/index.html
 *   - docs/css/liquid-glass.css      -> inlined <style>...</style>
 *   - docs/assets/logo.svg           -> data:image/svg+xml;base64,...
 *   - docs/js/showcase-data.js       -> inlined <script>...</script> before </body>
 *   - docs/js/showcase-app.js        -> inlined <script>...</script> before </body>
 * Into:
 *   - docs/eureka-showcase-standalone.html
 *
 * Modes:
 *   node scripts/build-showcase.mjs                  # Full build + self-validation
 *   node scripts/build-showcase.mjs --check          # Read-only validation (0 disk writes)
 *   node scripts/build-showcase.mjs --allow-partial  # Tolerates missing docs/js/*.js during staged dev
 *   node scripts/build-showcase.mjs --out <path>     # Custom output path
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

export const CANONICAL_GITHUB_URL = 'https://github.com/cxbrucewayen/antigravity-eureka-research-swarm';
export const CANONICAL_GITHUB_GIT_URL = `${CANONICAL_GITHUB_URL}.git`;

const W3C_XML_NAMESPACES = new Set([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/2000/xmlns/',
]);

export const REQUIRED_DOM_IDS = Object.freeze([
  'liquid-lens',
  'liquid-toast',
  'liquid-toast-text',
  'lang-toggle',
  'theme-toggle',
  'nav-github-link',
  'hero-section',
  'hero-eyebrow',
  'hero-title',
  'hero-subtitle',
  'hero-metrics',
  'btn-copy-hero-prompt',
  'btn-scroll-demo',
  'hero-dual-loop-card',
  'hero-diagram-root',
  'pain-points',
  'pain-points-grid',
  'pipeline-demo',
  'phase-tabs',
  'btn-phase-autoplay',
  'phase-user-pane',
  'phase-swarm-pane',
  'portal-demo',
  'portal-url-bar',
  'portal-layer-tabs',
  'portal-stage-body',
  'agents-bento',
  'agent-group-tabs',
  'agents-grid',
  'agent-detail-panel',
  'domains-section',
  'domain-tabs',
  'domain-detail-card',
  'wisdom-section',
  'wisdom-layer1-card',
  'wisdom-layer2-card',
  'install-section',
  'host-tabs',
  'host-detail-card',
  'ai-install-prompt-box',
  'btn-copy-ai-install',
  'cli-install-cmd-box',
  'btn-copy-cli-install',
]);

function parseCliArgs(argv) {
  const opts = {
    check: false,
    allowPartial: false,
    outPath: path.join(REPO_ROOT, 'docs', 'eureka-showcase-standalone.html'),
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') {
      opts.check = true;
    } else if (arg === '--allow-partial') {
      opts.allowPartial = true;
    } else if (arg === '--out' && argv[i + 1]) {
      opts.outPath = path.resolve(argv[++i]);
    }
  }
  return opts;
}

/**
 * Escapes closing `</style>` tags safely inside CSS text.
 */
export function escapeInlineCss(cssText) {
  return String(cssText).replace(/<\/(style)/gi, (_m, tag) => `<\\/${tag}`);
}

/**
 * Escapes closing `</script>` and `<!--` sequences safely inside inline JS so
 * HTML5 script tokenization never terminates early, without touching `$&`/`$'`.
 */
export function escapeInlineJs(jsText) {
  return String(jsText).replace(/<\/(script)/gi, (_m, tag) => `<\\/${tag}`);
}

/**
 * Encodes an SVG file into a self-contained base64 data URI.
 */
export function toSvgDataUri(svgContent) {
  const normalized = String(svgContent).trim();
  return `data:image/svg+xml;base64,${Buffer.from(normalized, 'utf8').toString('base64')}`;
}

/**
 * Validates HTML (either source shell or bundled standalone) against:
 *   1. Zero external CDN <script src>, <link href>, <img src>, or CSS @import url(http...)
 *   2. Strict GitHub-only external link rule
 *   3. Complete 8-section DOM ID contract
 *   4. Zero leftover un-inlined relative assets in standalone mode
 */
export function validateShowcaseHtml(html, { label = 'HTML', isStandalone = false, allowPartial = false } = {}) {
  const errors = [];

  // 1. Verify required DOM contract IDs
  for (const id of REQUIRED_DOM_IDS) {
    const idRe = new RegExp(`\\bid\\s*=\\s*["']${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`);
    if (!idRe.test(html)) {
      errors.push(`[${label}] Missing required DOM contract element id="${id}".`);
    }
  }

  // 2. Verify zero external CDN <script src>, <link href>, <img src>, <iframe src>
  const externalAssetTagRe = /<(script|link|img|iframe)\b[^>]*?\b(?:src|href)\s*=\s*["']\s*(https?:\/\/|\/\/)[^"']*["'][^>]*>/gi;
  for (const match of html.matchAll(externalAssetTagRe)) {
    errors.push(`[${label}] External CDN/remote asset forbidden: ${match[0].slice(0, 120)}`);
  }

  // 3. Verify zero external @import or url(http...) inside <style> blocks
  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  for (const match of html.matchAll(styleBlockRe)) {
    const cssBody = match[1];
    if (/@import\s+(?:url\s*\()?\s*["']?\s*(?:https?:\/\/|\/\/)/i.test(cssBody)) {
      errors.push(`[${label}] External CSS @import forbidden inside <style>.`);
    }
    if (/url\s*\(\s*["']?\s*(?:https?:\/\/|\/\/)/i.test(cssBody)) {
      errors.push(`[${label}] External CSS url(http...) resource forbidden inside <style>.`);
    }
  }

  // 4. Verify every clickable <a href="..."> external URL points strictly to CANONICAL_GITHUB_URL
  const anchorHrefRe = /<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi;
  for (const match of html.matchAll(anchorHrefRe)) {
    const href = match[1].trim();
    if (/^(?:https?:\/\/|\/\/)/i.test(href)) {
      if (href !== CANONICAL_GITHUB_URL) {
        errors.push(`[${label}] Unauthorized external <a href="${href}"> (must be strictly "${CANONICAL_GITHUB_URL}").`);
      }
    }
  }

  // 5. Verify all http(s):// occurrences outside <pre>, #portal-url-bar, and W3C XML namespaces
  const scrubbedHtml = html
    .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, () => '')
    .replace(/<([a-z0-9-]+)\b[^>]*\bid\s*=\s*["']portal-url-bar["'][^>]*>[\s\S]*?<\/\1>/gi, () => '');

  const htmlWithoutScripts = scrubbedHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, () => '');
  const urlRe = /https?:\/\/[^\s"'`<>)\]]+/gi;

  for (const match of htmlWithoutScripts.matchAll(urlRe)) {
    const rawUrl = match[0].replace(/[.,;]+$/, '');
    if (W3C_XML_NAMESPACES.has(rawUrl)) continue;
    if (rawUrl !== CANONICAL_GITHUB_URL) {
      errors.push(`[${label}] Unauthorized URL in HTML markup: "${rawUrl}" (only "${CANONICAL_GITHUB_URL}" allowed).`);
    }
  }

  // 6. Inspect inline <script> blocks for unauthorized external URLs
  const scriptBlockRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(scriptBlockRe)) {
    const scriptBody = match[1];
    if (!scriptBody.trim()) continue;
    for (const urlMatch of scriptBody.matchAll(urlRe)) {
      const rawUrl = urlMatch[0].replace(/[.,;\\]+$/, '');
      if (W3C_XML_NAMESPACES.has(rawUrl)) continue;
      if (rawUrl === CANONICAL_GITHUB_URL || rawUrl === CANONICAL_GITHUB_GIT_URL) continue;
      if (/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i.test(rawUrl)) continue;
      errors.push(
        `[${label}] Unauthorized external URL inside inline <script>: "${rawUrl}" (only "${CANONICAL_GITHUB_URL}" or ".git" allowed).`
      );
    }
  }

  // 7. Standalone completeness assertions
  if (isStandalone) {
    if (/\bhref\s*=\s*["']\.\/css\/liquid-glass\.css["']/i.test(html)) {
      errors.push(`[${label}] Standalone bundle still references external "./css/liquid-glass.css".`);
    }
    if (/\b(?:href|src)\s*=\s*["']\.\/assets\/logo\.svg["']/i.test(html)) {
      errors.push(`[${label}] Standalone bundle still references un-inlined "./assets/logo.svg".`);
    }
    if (!allowPartial) {
      if (/\bsrc\s*=\s*["']\.\/js\/showcase-data\.js["']/i.test(html)) {
        errors.push(`[${label}] Standalone bundle still references un-inlined "./js/showcase-data.js".`);
      }
      if (/\bsrc\s*=\s*["']\.\/js\/showcase-app\.js["']/i.test(html)) {
        errors.push(`[${label}] Standalone bundle still references un-inlined "./js/showcase-app.js".`);
      }
    }
  }

  return errors;
}

/**
 * Builds the standalone HTML string from `docs/` source files.
 */
export function buildStandaloneBundle({ rootDir = REPO_ROOT, allowPartial = false } = {}) {
  const docsDir = path.join(rootDir, 'docs');
  const indexHtmlPath = path.join(docsDir, 'index.html');
  const cssPath = path.join(docsDir, 'css', 'liquid-glass.css');
  const logoPath = path.join(docsDir, 'assets', 'logo.svg');
  const dataJsPath = path.join(docsDir, 'js', 'showcase-data.js');
  const appJsPath = path.join(docsDir, 'js', 'showcase-app.js');

  const requiredAlways = [
    ['docs/index.html', indexHtmlPath],
    ['docs/css/liquid-glass.css', cssPath],
    ['docs/assets/logo.svg', logoPath],
  ];
  for (const [rel, full] of requiredAlways) {
    if (!fs.existsSync(full)) {
      throw new Error(`MISSING_REQUIRED_FILE: "${rel}" does not exist at "${full}".`);
    }
  }

  const hasDataJs = fs.existsSync(dataJsPath);
  const hasAppJs = fs.existsSync(appJsPath);
  if (!allowPartial && (!hasDataJs || !hasAppJs)) {
    const missing = [
      !hasDataJs ? 'docs/js/showcase-data.js' : null,
      !hasAppJs ? 'docs/js/showcase-app.js' : null,
    ].filter(Boolean);
    throw new Error(
      `MISSING_JS_BUNDLE_INPUTS: ${missing.join(', ')}. Pass --allow-partial only during staged development.`
    );
  }

  const rawHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const rawCss = fs.readFileSync(cssPath, 'utf8');
  const rawLogo = fs.readFileSync(logoPath, 'utf8');
  const rawDataJs = hasDataJs ? fs.readFileSync(dataJsPath, 'utf8') : '';
  const rawAppJs = hasAppJs ? fs.readFileSync(appJsPath, 'utf8') : '';

  // Validate source shell & CSS first
  if (/@import\s+(?:url\s*\()?\s*["']?\s*(?:https?:\/\/|\/\/)/i.test(rawCss) ||
      /url\s*\(\s*["']?\s*(?:https?:\/\/|\/\/)/i.test(rawCss)) {
    throw new Error('EXTERNAL_CSS_DEPENDENCY_FORBIDDEN: docs/css/liquid-glass.css contains an external http(s) URL.');
  }

  const sourceErrors = validateShowcaseHtml(rawHtml, {
    label: 'docs/index.html',
    isStandalone: false,
    allowPartial,
  });
  if (sourceErrors.length > 0) {
    throw new Error(`SOURCE_VALIDATION_FAILED:\n  - ${sourceErrors.join('\n  - ')}`);
  }

  const logoDataUri = toSvgDataUri(rawLogo);
  let bundled = rawHtml;

  // 1. Inline ./css/liquid-glass.css into <style>...</style> using function replacer
  const cssLinkRe = /<link\b[^>]*?\bhref\s*=\s*["']\.\/css\/liquid-glass\.css["'][^>]*>/i;
  if (!cssLinkRe.test(bundled)) {
    throw new Error('CSS_LINK_TAG_NOT_FOUND: Expected <link rel="stylesheet" href="./css/liquid-glass.css"> in docs/index.html.');
  }
  bundled = bundled.replace(cssLinkRe, () => `<style id="eureka-liquid-glass-css">\n${escapeInlineCss(rawCss)}\n  </style>`);

  // 2. Inline all ./assets/logo.svg references (href & src) as base64 SVG data URIs
  bundled = bundled.replace(
    /\b(href|src)\s*=\s*(["'])\.\/assets\/logo\.svg\2/gi,
    (_m, attr, quote) => `${attr}=${quote}${logoDataUri}${quote}`
  );

  // 3. Remove external <script defer src="./js/showcase-*.js"></script> from <head>
  //    and inject inlined <script> blocks right before </body> so DOM elements exist
  //    identically to `defer` execution timing!
  const dataScriptTagRe = /\s*<script\b[^>]*?\bsrc\s*=\s*["']\.\/js\/showcase-data\.js["'][^>]*>\s*<\/script>/i;
  const appScriptTagRe = /\s*<script\b[^>]*?\bsrc\s*=\s*["']\.\/js\/showcase-app\.js["'][^>]*>\s*<\/script>/i;

  if (!dataScriptTagRe.test(bundled) || !appScriptTagRe.test(bundled)) {
    throw new Error('JS_SCRIPT_TAGS_NOT_FOUND: Expected showcase-data.js and showcase-app.js <script> tags in docs/index.html.');
  }

  bundled = bundled.replace(dataScriptTagRe, () => '');
  bundled = bundled.replace(appScriptTagRe, () => '');

  const inlineScripts = [];
  if (hasDataJs) {
    inlineScripts.push(`  <script id="eureka-showcase-data">\n${escapeInlineJs(rawDataJs)}\n  </script>`);
  } else {
    inlineScripts.push('  <!-- [partial-build] docs/js/showcase-data.js omitted via --allow-partial -->');
  }

  if (hasAppJs) {
    inlineScripts.push(`  <script id="eureka-showcase-app">\n${escapeInlineJs(rawAppJs)}\n  </script>`);
  } else {
    inlineScripts.push('  <!-- [partial-build] docs/js/showcase-app.js omitted via --allow-partial -->');
  }

  if (!/<\/body>/i.test(bundled)) {
    throw new Error('MALFORMED_HTML: Missing closing </body> tag in docs/index.html.');
  }
  bundled = bundled.replace(/<\/body>/i, () => `${inlineScripts.join('\n')}\n</body>`);

  const bundleErrors = validateShowcaseHtml(bundled, {
    label: 'eureka-showcase-standalone.html (bundle)',
    isStandalone: true,
    allowPartial,
  });
  if (bundleErrors.length > 0) {
    throw new Error(`BUNDLE_VALIDATION_FAILED:\n  - ${bundleErrors.join('\n  - ')}`);
  }

  return {
    html: bundled,
    partial: !hasDataJs || !hasAppJs,
    bytes: Buffer.byteLength(bundled, 'utf8'),
  };
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const result = buildStandaloneBundle({
    rootDir: REPO_ROOT,
    allowPartial: opts.allowPartial,
  });

  if (opts.check) {
    if (fs.existsSync(opts.outPath)) {
      const existingDiskHtml = fs.readFileSync(opts.outPath, 'utf8');
      const diskErrors = validateShowcaseHtml(existingDiskHtml, {
        label: path.relative(REPO_ROOT, opts.outPath),
        isStandalone: true,
        allowPartial: opts.allowPartial,
      });
      if (diskErrors.length > 0) {
        throw new Error(`DISK_STANDALONE_VALIDATION_FAILED:\n  - ${diskErrors.join('\n  - ')}`);
      }
      if (!opts.allowPartial && existingDiskHtml !== result.html) {
        throw new Error(
          `STALE_STANDALONE_BUNDLE: ${path.relative(REPO_ROOT, opts.outPath)} is out of sync with docs/ sources. Run "npm run build:showcase".`
        );
      }
    } else if (!opts.allowPartial) {
      throw new Error(
        `MISSING_STANDALONE_BUNDLE: ${path.relative(REPO_ROOT, opts.outPath)} does not exist. Run "npm run build:showcase".`
      );
    }
    console.log(
      `[build-showcase --check] PASS · 0 external CDN dependencies · strict GitHub-only links · ${REQUIRED_DOM_IDS.length}/${REQUIRED_DOM_IDS.length} DOM IDs verified (${result.bytes} bytes${result.partial ? ', partial mode' : ''}).`
    );
    return;
  }

  fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
  fs.writeFileSync(opts.outPath, result.html, 'utf8');
  console.log(
    `[build-showcase] Wrote ${path.relative(REPO_ROOT, opts.outPath)} (${result.bytes} bytes${result.partial ? ', partial mode' : ''}) · 0 errors.`
  );
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  try {
    main();
  } catch (err) {
    console.error(`[build-showcase] ERROR: ${err?.message || err}`);
    process.exit(1);
  }
}
