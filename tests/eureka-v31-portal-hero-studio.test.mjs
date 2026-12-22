/**
 * Eureka Research Swarm v3.1.0 — Layer 1.5 Hero Overview Interactive Studio
 * Comprehensive Red-Green TDD Suite (`tests/eureka-v31-portal-hero-studio.test.mjs`).
 *
 * Covers:
 *   1. `sanitizeHeroOverviewSvg` strict tag/attribute allowlist, XSS payload removal (`<script>`, `<foreignObject>`,
 *      `onload`, `javascript:`, external URLs), secret key (`sk-*`) & personal-path scrubbing, and malformed XML error reporting.
 *   2. 5 lifecycle states (`dormant_exploration` 38px banner, `null` hidden on `PIVOTED_*`, `loading` skeleton,
 *      `error` isolation inside Layer 1.5, and `ready` full studio) + independent `1.5 MiB` budget isolated from Layer 3's `2 MiB` budget.
 *   3. Interactive Layer 1.5 Studio: dark-mode `#FCFBF9` archival print-sheet mat, `[Fit|100%|150%|200%]` lossless zoom,
 *      4 anti-forgery verification badges, keyboard/mouse `.overview-module` click -> incident `.overview-edge` illumination
 *      (`0.32` dimming on unrelated nodes/edges) + `Code-Truth & Math Drawer` (`<= 28`-line real code excerpt, `formulaLatex`,
 *      `tensorOut`, `ablationDelta`), `#heroMod=` hash sync, and `T225` 3 hard compatibility red lines.
 *   4. Stage-1 AI Draft `⇄` Editable Vector split-curtain `<input type="range">`, Tier-3 pure parametric unconfigured-relay mode,
 *      1-click `B&W Print Check`, 6 semantic `<g>` layer visibility pills, `X-Ray` wireframe toggle, and `figure*` LaTeX export.
 *   5. `includeAllTopics: false` single-topic share zero sibling leak & zero secret leak + acyclic import & line-ceiling gates.
 */
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import test from 'node:test';
import * as vm from 'node:vm';

import {
  HERO_SEMANTIC_LAYERS,
  MAX_HERO_INLINE_ASSET_BYTES,
  MAX_HERO_STUDIO_BYTES,
  harvestTopicHeroOverview,
  sanitizeHeroOverviewSvg,
} from '../plugin/hooks/lib-portal-hero-studio.mjs';
import {
  MAX_TOTAL_FIGURES_BYTES,
  collectProjectPortalDataset,
} from '../plugin/hooks/lib-portal-collector.mjs';
import {
  buildProjectPortal,
  renderPortalHtml,
} from '../plugin/hooks/lib-portal-renderer.mjs';
import {
  initProjectWorkspace,
  memoryAddTopic,
  memoryConcludeTopic,
  memoryLockBaselines,
  memoryRecordRound,
} from '../plugin/hooks/research-ledger-cli.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const TINY_PNG_BUF = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=',
  'base64'
);

function makeSandbox(prefix) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const ws = path.join(base, 'hero-studio-lab');
  const stateDir = path.join(base, 'state-root');
  fs.mkdirSync(ws, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  return {
    base,
    ws,
    stateDir,
    cleanup() {
      fs.rmSync(base, { recursive: true, force: true, maxRetries: 4, retryDelay: 60 });
    },
  };
}

function withIsolatedState(stateDir, fn) {
  const prev = process.env.SWARM_STATE_ROOT;
  process.env.SWARM_STATE_ROOT = stateDir;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.SWARM_STATE_ROOT;
    else process.env.SWARM_STATE_ROOT = prev;
  }
}

function extractPortalParts(html) {
  const scripts = [...html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 2, `T225 Red Line #1: Expected strictly 2 <script> blocks, found ${scripts.length}`);
  const styleMatch = /<style>([\s\S]*?)<\/style>/i.exec(html);
  assert.ok(styleMatch, 'Expected inline <style> block in portal HTML');
  return {
    css: styleMatch[1],
    dataset: JSON.parse(scripts[0][1]),
    clientJs: scripts[1][1],
  };
}

function bootPortalClientDom(html, { initialHash = '', savedStorage = {} } = {}) {
  const { dataset, clientJs } = extractPortalParts(html);

  class MiniNode {
    constructor(tagName, ns = null) {
      this.nodeType = tagName === '#text' ? 3 : 1;
      this.tagName = String(tagName || 'div').toUpperCase();
      this.namespaceURI = ns;
      this.parentNode = null;
      this.children = [];
      this._attrs = new Map();
      this._listeners = new Map();
      this._text = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this._styleMap = new Map();
      const self = this;
      this.style = new Proxy(
        {
          setProperty(k, v) { self._styleMap.set(k, String(v)); },
          getPropertyValue(k) { return self._styleMap.get(k) || ''; },
        },
        {
          get(target, prop) { return prop in target ? target[prop] : self._styleMap.get(String(prop)) || ''; },
          set(target, prop, val) {
            if (prop in target) target[prop] = val;
            else self._styleMap.set(String(prop), String(val ?? ''));
            return true;
          },
        }
      );
      this.classList = {
        _getSet: () => new Set(String(self._attrs.get('class') || '').split(/\s+/).filter(Boolean)),
        _commit: (s) => {
          const joined = [...s].join(' ');
          if (joined) self._attrs.set('class', joined);
          else self._attrs.delete('class');
        },
        add: (...tokens) => { const s = self.classList._getSet(); for (const t of tokens) if (t) s.add(t); self.classList._commit(s); },
        remove: (...tokens) => { const s = self.classList._getSet(); for (const t of tokens) s.delete(t); self.classList._commit(s); },
        contains: (token) => self.classList._getSet().has(token),
      };
    }
    get id() { return this._attrs.get('id') || ''; }
    set id(v) { if (!v) this._attrs.delete('id'); else this._attrs.set('id', String(v)); }
    get className() { return this._attrs.get('class') || ''; }
    set className(v) { if (!v) this._attrs.delete('class'); else this._attrs.set('class', String(v)); }
    get textContent() {
      if (this.nodeType === 3) return this._text;
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) { this.children = []; this._text = v === undefined || v === null ? '' : String(v); }
    setAttribute(k, v) {
      const s = String(v);
      this._attrs.set(k, s);
      if (k === 'value') this.value = s;
      if (k === 'style') {
        this._styleMap.clear();
        for (const decl of s.split(';')) {
          const idx = decl.indexOf(':');
          if (idx > 0) this._styleMap.set(decl.slice(0, idx).trim(), decl.slice(idx + 1).trim());
        }
      }
    }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k); }
    removeAttribute(k) { this._attrs.delete(k); }
    appendChild(ch) {
      if (!ch) return ch;
      if (ch.parentNode) ch.parentNode.removeChild(ch);
      ch.parentNode = this;
      this.children.push(ch);
      return ch;
    }
    removeChild(ch) {
      const idx = this.children.indexOf(ch);
      if (idx !== -1) { this.children.splice(idx, 1); ch.parentNode = null; }
      return ch;
    }
    replaceChildren(...nodes) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this._text = '';
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { const tn = new MiniNode('#text'); tn._text = n; this.appendChild(tn); }
        else this.appendChild(n);
      }
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    dispatchEvent(type, extra = {}) {
      const list = this._listeners.get(type) || [];
      for (const fn of list) {
        fn({ type, target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, ...extra });
      }
    }
    select() {}
    focus() {}
    matches(sel) {
      if (this.nodeType !== 1) return false;
      return String(sel).split(',').some((part) => {
        const s = part.trim();
        if (!s) return false;
        const tagM = /^[a-zA-Z0-9-]+/.exec(s);
        if (tagM && this.tagName !== tagM[0].toUpperCase()) return false;
        for (const idM of s.matchAll(/#([a-zA-Z0-9_-]+)/g)) if (this.id !== idM[1]) return false;
        for (const clsM of s.matchAll(/\.([a-zA-Z0-9_-]+)/g)) if (!this.classList.contains(clsM[1])) return false;
        for (const attrM of s.matchAll(/\[([a-zA-Z0-9_:-]+)(?:=["']?([^"'\]]+)["']?)?\]/g)) {
          if (!this.hasAttribute(attrM[1])) return false;
          if (attrM[2] !== undefined && this.getAttribute(attrM[1]) !== attrM[2]) return false;
        }
        return true;
      });
    }
    querySelectorAll(sel) {
      const out = [];
      const groups = String(sel).split(',').map((g) => g.trim().split(/\s+/).filter(Boolean)).filter((t) => t.length > 0);
      const matchesChain = (node, tokens) => {
        if (!node.matches(tokens[tokens.length - 1])) return false;
        let cur = node.parentNode;
        for (let i = tokens.length - 2; i >= 0; i--) {
          while (cur && cur.nodeType === 1 && !cur.matches(tokens[i])) cur = cur.parentNode;
          if (!cur || cur.nodeType !== 1) return false;
          cur = cur.parentNode;
        }
        return true;
      };
      const walk = (n) => {
        for (const c of n.children) {
          if (c.nodeType === 1) {
            if (groups.some((tokens) => matchesChain(c, tokens))) out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  const docEl = new MiniNode('html');
  docEl.setAttribute('data-theme', 'light');
  const body = new MiniNode('body');
  docEl.appendChild(body);
  for (const id of ['portal-app', 'portal-svg-tooltip', 'portal-lightbox', 'portal-toast']) {
    const d = new MiniNode('div');
    d.id = id;
    body.appendChild(d);
  }
  const dataScript = new MiniNode('script');
  dataScript.id = 'eureka-portal-data';
  dataScript.textContent = JSON.stringify(dataset);
  body.appendChild(dataScript);

  const storage = new Map(Object.entries(savedStorage));
  const copiedTexts = [];
  const downloads = [];
  const createdBlobs = [];
  const docListeners = new Map();
  const winListeners = new Map();

  class FakeBlob {
    constructor(parts, opts = {}) {
      this.content = (parts || []).join('');
      this.type = opts.type || '';
      createdBlobs.push(this);
    }
  }

  const locationObj = {
    href: `file:///observatory/index.html${initialHash}`,
    pathname: '/observatory/index.html',
    _hash: initialHash,
    get hash() { return this._hash; },
    set hash(v) { this._hash = v ? (String(v).startsWith('#') ? String(v) : `#${v}`) : ''; },
  };

  const documentObj = {
    documentElement: docEl,
    body,
    createElement(tag) {
      const n = new MiniNode(tag);
      if (String(tag).toLowerCase() === 'a') {
        n.click = () => downloads.push({ download: n.getAttribute('download') || '', href: n.getAttribute('href') || '' });
      }
      return n;
    },
    createElementNS(ns, tag) { return new MiniNode(tag, ns); },
    createTextNode(txt) { const tn = new MiniNode('#text'); tn._text = String(txt ?? ''); return tn; },
    getElementById(id) { return docEl.querySelector(`#${id}`); },
    querySelector(sel) { return docEl.querySelector(sel); },
    querySelectorAll(sel) { return docEl.querySelectorAll(sel); },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchKeydown(key) {
      for (const fn of docListeners.get('keydown') || []) fn({ key, preventDefault() {}, stopPropagation() {} });
    },
    execCommand(cmd) {
      if (cmd === 'copy') {
        const ta = body.querySelector('textarea');
        if (ta) copiedTexts.push(ta.value);
        return true;
      }
      return false;
    },
  };

  const windowObj = {
    innerWidth: 1440,
    innerHeight: 900,
    location: locationObj,
    history: {
      replaceState(_s, _t, url) {
        const hIdx = String(url || '').indexOf('#');
        locationObj._hash = hIdx >= 0 ? String(url).slice(hIdx) : '';
      },
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    document: documentObj,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
  };

  const vmCtx = vm.createContext({
    window: windowObj,
    document: documentObj,
    navigator: {},
    Blob: FakeBlob,
    URL: {
      createObjectURL: (blob) => `blob:hero-mock/${createdBlobs.indexOf(blob)}`,
      revokeObjectURL() {},
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
  });
  vmCtx.globalThis = vmCtx;
  vm.runInContext(clientJs, vmCtx);

  return {
    window: windowObj,
    document: documentObj,
    engine: vmCtx.EurekaPortalEngine,
    copiedTexts,
    downloads,
    createdBlobs,
  };
}

function buildSampleSixLayerSvg({ extraText = '' } = {}) {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 760">',
    '  <defs><linearGradient id="morandiGrad"><stop offset="0%" stop-color="#DCEBFA"/><stop offset="100%" stop-color="#DCF0DC"/></linearGradient></defs>',
    '  <g id="layer_01_zones"><rect x="16" y="16" width="1368" height="728" fill="#FAF8F5" stroke="#E2E8F0"/></g>',
    '  <g id="layer_02_containers">',
    '    <g class="overview-module" data-module-id="M1" data-panel="(a) Input Encoding"><rect x="60" y="160" width="220" height="120" fill="#DCEBFA" stroke="#1E293B"/></g>',
    '    <g class="overview-module" data-module-id="M2" data-panel="(b) Core Mechanism"><rect x="420" y="160" width="260" height="140" fill="#F4D0D2" stroke="#1E293B"/></g>',
    '    <g class="overview-module" data-module-id="M3" data-panel="(c) Readout Head"><rect x="820" y="160" width="220" height="120" fill="#DCF0DC" stroke="#1E293B"/></g>',
    '    <g class="overview-module" data-module-id="M_AUX" data-panel="(d) Auxiliary Probe"><rect x="420" y="420" width="240" height="100" fill="#FFECC8" stroke="#1E293B"/></g>',
    '  </g>',
    '  <g id="layer_03_illustrations"><circle cx="550" cy="230" r="24" fill="url(#morandiGrad)"/></g>',
    '  <g id="layer_04_connectors">',
    '    <path class="overview-edge" data-edge-id="E1" data-source="M1" data-target="M2" d="M280 220 L420 220" stroke="#1E293B" stroke-width="1.5" fill="none"/>',
    '    <path class="overview-edge" data-edge-id="E2" data-source="M2" data-target="M3" d="M680 220 L820 220" stroke="#1E293B" stroke-width="1.5" fill="none"/>',
    '    <path class="overview-edge" data-edge-id="E_AUX" data-source="M1" data-target="M_AUX" d="M170 280 L420 470" stroke="#64748B" stroke-dasharray="4 3" fill="none"/>',
    '  </g>',
    '  <g id="layer_05_typography_and_math">',
    '    <text x="80" y="215" font-size="13">Patch Tokenizer</text>',
    '    <text x="445" y="215" font-size="13">Dual-Anchor Gate</text>',
    '    <text x="845" y="215" font-size="13">Spectral Readout</text>',
    extraText ? `    <text x="80" y="680" font-size="11">${extraText}</text>` : '',
    '  </g>',
    '  <g id="layer_06_panel_annotations"><text x="60" y="135" font-weight="700">a</text><text x="420" y="135" font-weight="700">b</text></g>',
    '</svg>',
  ].filter(Boolean).join('\n');
}

test('T360. [v3.1 SVG Whitelist Sanitizer & Secret/Path Scrubber] Strips XSS subtrees, event handlers, external URLs, sk-* keys & personal paths while preserving 6 semantic layers and data-* hooks', () => {
  const dynamicWinUserPath = ['C:', 'Users', 'alice_researcher', 'secret_lab', 'run.py'].join('\\');
  const dynamicPosixUserPath = ['', 'home', 'bob_scientist', 'model.py'].join('/');
  const validInlinePng = `data:image/png;base64,${TINY_PNG_BUF.toString('base64')}`;

  const hostileSvg = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE svg [<!ENTITY xxe "evil">]>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 760" onload="alert(1)">',
    '  <script>window.__pwned = true;</script>',
    '  <foreignObject width="100" height="100"><iframe src="https://evil.example/frame"></iframe><script>alert(2)</script></foreignObject>',
    '  <set attributeName="onload" to="alert(3)"/>',
    '  <g id="layer_01_zones" onclick="evilClick()"><rect x="0" y="0" width="1400" height="760" fill="#FAF8F5" style="background:url(https://evil.example/track.png);opacity:1"/></g>',
    '  <g id="layer_02_containers"><g class="overview-module" data-module-id="M_GATE" onmouseover="steal()" data-code-file="work/topics/T1/gate.py"><rect x="20" y="20" width="120" height="60" fill="#F4D0D2"/></g></g>',
    `  <g id="layer_03_illustrations"><image href="https://evil.example/remote.png" width="40" height="40"/><image xlink:href="${validInlinePng}" width="24" height="24"/></g>`,
    '  <g id="layer_04_connectors"><line class="overview-edge" data-edge-id="E1" data-source="M_GATE" data-target="M_OUT" x1="140" y1="50" x2="260" y2="50" stroke="#1E293B"/></g>',
    `  <g id="layer_05_typography_and_math"><text x="30" y="50">Key sk-live-9876543210abcdef at ${dynamicWinUserPath} and ${dynamicPosixUserPath}</text></g>`,
    '  <g id="layer_06_panel_annotations"><a href="javascript:alert(9)"><text x="20" y="15">a</text></a></g>',
    '</svg>',
  ].join('\n');

  const res = sanitizeHeroOverviewSvg(hostileSvg);
  assert.equal(res.ok, true);
  assert.equal(res.layerIdsFound.length, 6);
  assert.deepEqual(res.moduleIdsFound, ['M_GATE']);
  assert.deepEqual(res.edgeIdsFound, ['E1']);

  assert.equal(/<script\b/i.test(res.sanitizedSvg), false);
  assert.equal(/<foreignObject\b/i.test(res.sanitizedSvg), false);
  assert.equal(/<iframe\b/i.test(res.sanitizedSvg), false);
  assert.equal(/<set\b/i.test(res.sanitizedSvg), false);
  assert.equal(/\bon[a-z]+\s*=/i.test(res.sanitizedSvg), false);
  assert.equal(/javascript:/i.test(res.sanitizedSvg), false);
  assert.equal(/evil\.example/i.test(res.sanitizedSvg), false);
  assert.equal(res.sanitizedSvg.includes('sk-live-9876543210abcdef'), false);
  assert.equal(res.sanitizedSvg.includes('alice_researcher'), false);
  assert.equal(res.sanitizedSvg.includes('bob_scientist'), false);
  assert.match(res.sanitizedSvg, /\[REDACTED_KEY\]/);
  assert.ok(res.sanitizedSvg.includes(validInlinePng), 'Base64 PNG data URI on <image> must be preserved');

  // Malformed unclosed SVG returns graceful E_SVG_PARSE_BROKEN
  const broken = sanitizeHeroOverviewSvg('<svg viewBox="0 0 100 100"><g id="layer_01_zones"><rect x="0" y="0"></svg>');
  assert.equal(broken.ok, false);
  assert.equal(broken.errorCode, 'E_SVG_PARSE_BROKEN');
});

test('T361. [v3.1 5 Lifecycle States & Independent 1.5 MiB Budget] Verifies dormant_exploration (0-Token), PIVOTED null hiding, loading skeleton, error isolation, and Layer 1.5 vs Layer 3 budget independence', () => {
  assert.equal(MAX_HERO_STUDIO_BYTES, Math.floor(1.5 * 1024 * 1024));
  assert.equal(MAX_HERO_INLINE_ASSET_BYTES, 384 * 1024);
  assert.equal(MAX_TOTAL_FIGURES_BYTES, 2 * 1024 * 1024);
  assert.equal(HERO_SEMANTIC_LAYERS.length, 6);

  const sb = makeSandbox('eureka-t361-states-');
  try {
    withIsolatedState(sb.stateDir, () => {
      initProjectWorkspace({ cwd: sb.ws, mode: 'greenfield', topic: 'T1', title: 'Active Exploration Topic', roundsPerTopic: 1 });
      memoryAddTopic({ cwd: sb.ws, topic: 'T2', title: 'Pivoted Dead-End Topic' });
      const t2BbPath = path.join(sb.ws, '.eureka-research-swarm', 'memory', 'topics', 'T2', 'blackboard.json');
      const t2Bb = JSON.parse(fs.readFileSync(t2BbPath, 'utf8'));
      t2Bb.status = 'PIVOTED_DEAD_END';
      t2Bb.verdict = 'PIVOTED_DEAD_END';
      fs.writeFileSync(t2BbPath, JSON.stringify(t2Bb, null, 2), 'utf8');

      memoryAddTopic({ cwd: sb.ws, topic: 'T3', title: 'Loading Synthesis Topic' });
      memoryAddTopic({ cwd: sb.ws, topic: 'T4', title: 'Oversized Corrupt Topic' });

      // T3 has overview-policy.json in GENERATING state
      const t3PolDir = path.join(sb.ws, '.eureka-research-swarm', 'memory', 'topics', 'T3');
      fs.mkdirSync(t3PolDir, { recursive: true });
      fs.writeFileSync(path.join(t3PolDir, 'overview-policy.json'), JSON.stringify({ status: 'GENERATING', stylePreset: 'cyber-tensor' }), 'utf8');

      // T4 has an oversized > 1.5 MiB SVG so Layer 1.5 isolates the error without crashing Layer 1/2/3
      const t4ExpDir = path.join(sb.ws, 'work', 'overview', 'T4', 'export');
      fs.mkdirSync(t4ExpDir, { recursive: true });
      const hugeCommentPad = ' '.repeat(MAX_HERO_STUDIO_BYTES + 2048);
      fs.writeFileSync(path.join(t4ExpDir, 'fig1_method_overview.svg'), `<svg>${hugeCommentPad}</svg>`, 'utf8');

      const ds = collectProjectPortalDataset({ cwd: sb.ws, includeAllTopics: true });
      const t1 = ds.topics.find((t) => t.topicId === 'T1');
      const t2 = ds.topics.find((t) => t.topicId === 'T2');
      const t3 = ds.topics.find((t) => t.topicId === 'T3');
      const t4 = ds.topics.find((t) => t.topicId === 'T4');

      assert.equal(t1.heroOverview.state, 'dormant_exploration');
      assert.equal(t2.heroOverview, null, 'PIVOTED topic without overview must return null (hidden)');
      assert.equal(t3.heroOverview.state, 'loading');
      assert.equal(t4.heroOverview.state, 'error');
      assert.equal(t4.heroOverview.errorCode, 'E_HERO_BUDGET_EXCEEDED');

      // Render T1 dormant banner, T2 hidden, T3 skeleton, T4 isolated error box
      const dom1 = bootPortalClientDom(renderPortalHtml(ds, { focusTopic: 'T1' }));
      assert.ok(dom1.document.querySelector('[data-hero-state="dormant_exploration"]'));

      const dom2 = bootPortalClientDom(renderPortalHtml(ds, { focusTopic: 'T2' }));
      assert.equal(dom2.document.getElementById('layer-1-5-hero-studio'), null);

      const dom3 = bootPortalClientDom(renderPortalHtml(ds, { focusTopic: 'T3' }));
      assert.ok(dom3.document.querySelector('[data-hero-state="loading"]'));

      const dom4 = bootPortalClientDom(renderPortalHtml(ds, { focusTopic: 'T4' }));
      const errBox = dom4.document.querySelector('[data-hero-state="error"]');
      assert.ok(errBox, 'Expected isolated error state box inside Layer 1.5');
      assert.match(errBox.textContent, /E_HERO_BUDGET_EXCEEDED/);
      assert.ok(dom4.document.querySelector('.kpi-strip'), 'Layer 1 KPI strip must remain intact when Layer 1.5 errors');
    });
  } finally {
    sb.cleanup();
  }
});

test('T362. [v3.1 Layer 1.5 Interactive Studio: 4 Badges, Dark #FCFBF9 Mat, Module Click -> Lineage Illumination & Code-Truth Drawer, Ablation Match & T225 Red Lines]', () => {
  const sb = makeSandbox('eureka-t362-studio-');
  try {
    withIsolatedState(sb.stateDir, () => {
      initProjectWorkspace({ cwd: sb.ws, mode: 'greenfield', topic: 'T9', title: 'Dual-Anchor Spectral Operator', roundsPerTopic: 1 });
      memoryLockBaselines({
        cwd: sb.ws,
        topic: 'T9',
        primaryMetricKey: 'accuracy',
        higherIsBetter: true,
        canonicalTestCount: 1000,
        baselines: [
          { slug: 'vanilla-spec', name: 'VanillaSpec (R0)', role: 'anchor', repoUrl: 'https://github.com/org/spec', commit: '111aaaa', metrics: { accuracy: 76.4, n_test: 1000 } },
          { slug: 'specnet-e1', name: 'SpecNet-E1', role: 'e1-enhanced', repoUrl: 'https://github.com/org/spec2', commit: '222bbbb', metrics: { accuracy: 78.1, n_test: 1000 } },
        ],
      });
      memoryRecordRound({
        cwd: sb.ws,
        topic: 'T9',
        round: 1,
        site: 'dual-anchor-spectral-gate',
        kind: 'multiseed',
        checklistItems: 'ablation,leanDown,stress,scaling,multiseed',
        beatSota: true,
        metrics: { accuracy: 81.2, std: 0.25, n_test: 1000 },
        summary: 'Dual-anchor spectral gating improves high-frequency retention.',
      });
      memoryConcludeTopic({ cwd: sb.ws, topic: 'T9', reproPassed: true, noveltyClear: true });

      // Write real winning source file (36 lines; verify excerpt is capped to <= 28 lines!)
      const srcDir = path.join(sb.ws, 'work', 'topics', 'T9', 'methods');
      fs.mkdirSync(srcDir, { recursive: true });
      const pyLines = [
        'import torch',
        'class DualAnchorGate(torch.nn.Module):',
        '    def __init__(self, dim: int):',
        '        super().__init__()',
        '        self.proj_low = torch.nn.Linear(dim, dim)',
        '        self.proj_high = torch.nn.Linear(dim, dim)',
        '    def forward(self, z_low, z_high):',
        '        alpha = torch.sigmoid(self.proj_low(z_low) + self.proj_high(z_high))',
        '        z_hat = alpha * z_low + (1.0 - alpha) * z_high',
        '        return z_hat',
        ...Array.from({ length: 26 }, (_, idx) => `    # trailing implementation line ${idx + 11}`),
      ];
      fs.writeFileSync(path.join(srcDir, 'dual_anchor.py'), pyLines.join('\n'), 'utf8');

      // Write Paper-Kit with results/ablation_study.md so Layer 1.5 cross-references ablationDelta automatically
      const pkResultsDir = path.join(sb.ws, 'work', 'deliverables', 'T9', 'paper-kit', 'results');
      fs.mkdirSync(pkResultsDir, { recursive: true });
      fs.writeFileSync(
        path.join(pkResultsDir, 'ablation_study.md'),
        [
          '| Variant | Accuracy (%) | Params (M) |',
          '| :--- | ---: | ---: |',
          '| Ours (Full) | 81.20 ± 0.25 | 14.2 |',
          '| w/o Dual-Anchor Gate | 77.80 ± 0.31 | 13.9 |',
          '| w/o Spectral Readout | 79.50 ± 0.28 | 14.0 |',
        ].join('\n'),
        'utf8'
      );

      // Write work/overview/T9/{blueprint,drafts,preview,export} + visual-reviews ART_VERDICT
      const ovRoot = path.join(sb.ws, 'work', 'overview', 'T9');
      for (const sub of ['blueprint', 'drafts', 'preview', 'export']) {
        fs.mkdirSync(path.join(ovRoot, sub), { recursive: true });
      }
      fs.writeFileSync(path.join(ovRoot, 'export', 'fig1_method_overview.svg'), buildSampleSixLayerSvg(), 'utf8');
      fs.writeFileSync(path.join(ovRoot, 'export', 'fig1_method_overview.drawio'), '<mxfile><diagram id="d1"/></mxfile>', 'utf8');
      fs.writeFileSync(path.join(ovRoot, 'export', 'fig1_method_overview.pdf'), Buffer.from('%PDF-1.4\n%EOF\n'));
      fs.writeFileSync(path.join(ovRoot, 'export', 'fig1_method_overview.png'), TINY_PNG_BUF);
      fs.writeFileSync(path.join(ovRoot, 'drafts', 'stage1_style_master.png'), TINY_PNG_BUF);
      fs.writeFileSync(path.join(ovRoot, 'preview', 'fig1_method_overview_gray.png'), TINY_PNG_BUF);

      fs.writeFileSync(
        path.join(ovRoot, 'blueprint', 'overview-blueprint.json'),
        JSON.stringify({
          topicId: 'T9',
          stylePreset: 'nature-gigapath',
          layoutArchetype: '15-SubA',
          captionTitle: 'Overview of the Dual-Anchor Spectral Operator',
          captionBody: 'Three-stage spectral decomposition and gated readout across multi-scale frequency bands.',
          modules: [
            {
              id: 'M1',
              label: 'Patch Tokenizer',
              panel: '(a) Input Encoding',
              kind: 'encoder',
              tensorIn: 'B×C×H×W',
              tensorOut: 'B×N×D',
              formulaLatex: 'Z_0 = \\mathrm{PatchEmbed}(X)',
              codeAnchor: { file: 'work/topics/T9/methods/dual_anchor.py', symbol: 'DualAnchorGate', lineStart: 1, lineEnd: 6 },
            },
            {
              id: 'M2',
              label: 'Dual-Anchor Gate',
              panel: '(b) Core Mechanism',
              kind: 'operator',
              ablationRef: 'Dual-Anchor Gate',
              tensorIn: 'B×N×D',
              tensorOut: 'B×N×D',
              formulaLatex: '\\hat{Z} = \\sigma(W_l Z_l + W_h Z_h) \\odot Z_l + (1-\\alpha) \\odot Z_h',
              codeAnchor: { file: 'work/topics/T9/methods/dual_anchor.py', symbol: 'DualAnchorGate', lineStart: 2, lineEnd: 35 },
            },
            {
              id: 'M3',
              label: 'Spectral Readout',
              panel: '(c) Readout Head',
              kind: 'head',
              ablationRef: 'Spectral Readout',
              tensorIn: 'B×N×D',
              tensorOut: 'B×K',
              formulaLatex: '\\hat{y} = W_o \\mathrm{Pool}(\\hat{Z})',
              codeAnchor: { file: 'work/topics/T9/methods/dual_anchor.py', symbol: 'DualAnchorGate.forward', lineStart: 7, lineEnd: 10 },
            },
          ],
          edges: [
            { id: 'E1', source: 'M1', target: 'M2', tensorShape: 'B×N×D' },
            { id: 'E2', source: 'M2', target: 'M3', tensorShape: 'B×N×D' },
          ],
        }),
        'utf8'
      );

      const vrDir = path.join(sb.ws, 'work', 'visual-reviews');
      fs.mkdirSync(vrDir, { recursive: true });
      fs.writeFileSync(path.join(vrDir, 'T9-overview-strike-01.md'), '# Critique\nART_VERDICT: REVISE_REQUIRED\n', 'utf8');
      fs.writeFileSync(path.join(vrDir, 'T9-overview-strike-02.md'), '# Critique\nART_VERDICT: PASS\n', 'utf8');

      const ds = collectProjectPortalDataset({ cwd: sb.ws, includeAllTopics: true });
      const html = renderPortalHtml(ds, { focusTopic: 'T9' });
      const { css } = extractPortalParts(html);

      // Dark-mode warm-white archival print sheet (#FCFBF9) & mobile 44px touch targets
      assert.match(css, /:root\s*\{\s*--hero-paper-mat:\s*#FFFFFF/);
      assert.match(css, /\[data-theme="dark"\]\s*\{\s*--hero-paper-mat:\s*#FCFBF9/);
      assert.match(css, /min-height:\s*44px/);
      assert.match(css, /opacity:\s*0\.32\s*!important/);

      const dom = bootPortalClientDom(html);

      // T225 Red Lines #2 & #3 preserved
      assert.deepEqual({ ...dom.engine.parseHashRoute('#topic=T9&round=r01&branch=b01') }, { topic: 'T9', round: 'r01', branch: 'b01' });
      assert.deepEqual({ ...dom.engine.parseHashRoute('#topic=T9&heroMod=M2') }, { topic: 'T9', heroMod: 'M2' });
      const singleLatex = dom.engine.convertTableToLatexTabular(ds.topics[0].paperKit.tables[0]);
      assert.equal(/\\multirow/.test(singleLatex), false, 'Default convertTableToLatexTabular must remain single-row booktabs');

      // 4 Anti-Forgery Verification Badges
      assert.equal(dom.document.querySelector('[data-hero-badge="code-anchored"]').textContent, 'CODE-ANCHORED 1:1 (3/3 Modules)');
      assert.equal(dom.document.querySelector('[data-hero-badge="editable-svg"]').textContent, '6-LAYER EDITABLE SVG');
      assert.equal(dom.document.querySelector('[data-hero-badge="style-preset"]').textContent, 'STYLE: nature-gigapath · 15-SubA');
      assert.equal(dom.document.querySelector('[data-hero-badge="art-verdict"]').textContent, 'ART_VERDICT: PASS');

      // Click module M2 -> illuminates M2 + incident edges E1/E2 + neighbor modules M1/M3, dims unrelated M_AUX & E_AUX, AND mounts live hero-clear-pin button immediately without reload (TC-004)
      assert.equal(dom.document.querySelector('[data-action="hero-clear-pin"]'), null, 'Before pin, hero-clear-pin must not render');
      const m2Node = dom.document.querySelector('.hero-svg-mount svg .overview-module[data-module-id="M2"]');
      assert.ok(m2Node, 'Expected interactive .overview-module[data-module-id="M2"] mounted inside .hero-svg-mount via createElementNS');
      assert.equal(m2Node.getAttribute('tabindex'), '0');
      assert.equal(m2Node.getAttribute('role'), 'button');
      m2Node.dispatchEvent('click');

      const clearPinBtn = dom.document.querySelector('[data-action="hero-clear-pin"]');
      assert.ok(clearPinBtn, 'TC-004: Clicking module must immediately mount button[data-action="hero-clear-pin"] without requiring F5 reload');
      assert.equal(m2Node.classList.contains('is-hero-active'), true);
      assert.equal(dom.document.querySelector('.overview-module[data-module-id="M1"]').classList.contains('is-hero-connected'), true);
      assert.equal(dom.document.querySelector('.overview-module[data-module-id="M3"]').classList.contains('is-hero-connected'), true);
      assert.equal(dom.document.querySelector('.overview-module[data-module-id="M_AUX"]').classList.contains('is-hero-dimmed'), true);
      assert.equal(dom.document.querySelector('.overview-edge[data-edge-id="E1"]').classList.contains('is-hero-connected'), true);
      assert.equal(dom.document.querySelector('.overview-edge[data-edge-id="E2"]').classList.contains('is-hero-connected'), true);
      assert.equal(dom.document.querySelector('.overview-edge[data-edge-id="E_AUX"]').classList.contains('is-hero-dimmed'), true);
      assert.match(dom.window.location.hash, /heroMod=M2/);

      // Code-Truth & Math Drawer verifies <=28-line excerpt cap, data-* hooks, formula copy, tensor shapes & matched ablationDelta
      const drawer = dom.document.querySelector('.hero-code-drawer');
      assert.equal(drawer.querySelector('[data-hero-drawer-verified]').getAttribute('data-hero-drawer-verified'), 'true');
      assert.match(drawer.querySelector('[data-hero-drawer-anchor]').getAttribute('data-hero-drawer-anchor'), /dual_anchor\.py:L2–L29 · DualAnchorGate/);
      drawer.querySelector('[data-action="hero-copy-formula"]').dispatchEvent('click');
      assert.match(dom.copiedTexts[dom.copiedTexts.length - 1], /\\hat\{Z\} = \\sigma/);
      assert.match(drawer.textContent, /Dual-Anchor Gate \(M2\)/);
      assert.match(drawer.textContent, /work\/topics\/T9\/methods\/dual_anchor\.py:L2–L29 · DualAnchorGate/);
      const codePre = drawer.querySelector('.hero-code-pre');
      assert.ok(codePre);
      assert.equal(codePre.textContent.split('\n').length, 28, 'Code excerpt must be capped at 28 lines');
      assert.match(codePre.textContent, /class DualAnchorGate/);
      assert.match(drawer.textContent, /\\hat\{Z\} = \\sigma/);
      assert.match(drawer.textContent, /B×N×D → B×N×D/);
      assert.match(drawer.textContent, /w\/o Dual-Anchor Gate: 77\.80 ± 0\.31 \(-3\.40 vs Full 81\.20 ± 0\.25\)/);

      // Clicking hero-clear-pin immediately unpins & removes button without reload; re-pinning and pressing Escape also clears
      clearPinBtn.dispatchEvent('click');
      assert.equal(dom.document.querySelector('[data-action="hero-clear-pin"]'), null);
      assert.equal(dom.document.querySelector('.overview-module[data-module-id="M_AUX"]').classList.contains('is-hero-dimmed'), false);
      m2Node.dispatchEvent('click');
      assert.ok(dom.document.querySelector('[data-action="hero-clear-pin"]'));

      // Zoom 150% updates stage stack width
      dom.document.querySelector('[data-hero-zoom="150"]').dispatchEvent('click');
      assert.match(dom.document.querySelector('.hero-stage-stack').getAttribute('style'), /width:150%/);

      // Escape key clears pinned module
      dom.document.dispatchKeydown('Escape');
      assert.equal(dom.document.querySelector('.overview-module[data-module-id="M_AUX"]').classList.contains('is-hero-dimmed'), false);
    });
  } finally {
    sb.cleanup();
  }
});

test('T363. [v3.1 Split-Curtain Slider, Tier-3 Parametric Unconfigured-Relay Mode, B&W Print Check, 6-Layer Toggles, X-Ray Wireframe & figure* LaTeX Copy]', () => {
  const sb = makeSandbox('eureka-t363-controls-');
  try {
    withIsolatedState(sb.stateDir, () => {
      initProjectWorkspace({ cwd: sb.ws, mode: 'greenfield', topic: 'T1', title: 'Hybrid Curtain & Export Studio' });
      memoryAddTopic({ cwd: sb.ws, topic: 'T2', title: 'Tier-3 Pure Parametric Topic', activate: false });

      // T1: Hybrid mode with stage1_style_master.png, gray preview, and PDF
      const ov1 = path.join(sb.ws, 'work', 'overview', 'T1');
      for (const s of ['drafts', 'preview', 'export']) fs.mkdirSync(path.join(ov1, s), { recursive: true });
      fs.writeFileSync(path.join(ov1, 'export', 'fig1_method_overview.svg'), buildSampleSixLayerSvg(), 'utf8');
      fs.writeFileSync(path.join(ov1, 'export', 'fig1_method_overview.pdf'), Buffer.from('%PDF-1.4\n%EOF\n'));
      fs.writeFileSync(path.join(ov1, 'drafts', 'stage1_style_master.png'), TINY_PNG_BUF);
      fs.writeFileSync(path.join(ov1, 'preview', 'fig1_method_overview_gray.png'), TINY_PNG_BUF);

      // T2: Real Tier-3 pure parametric workflow (`image-config set-policy --policy tier3-approved` + `compile --image-mode tier3-only`)
      const ov2 = path.join(sb.ws, 'work', 'overview', 'T2', 'export');
      fs.mkdirSync(ov2, { recursive: true });
      fs.writeFileSync(path.join(ov2, 'fig1_method_overview.svg'), buildSampleSixLayerSvg(), 'utf8');
      fs.writeFileSync(
        path.join(ov2, 'overview-manifest.json'),
        JSON.stringify({ imageMode: 'tier3-only', tierMode: 'tier3_parametric', stylePreset: 'clean-swimlane-3d' }),
        'utf8'
      );
      const pol2Dir = path.join(sb.ws, '.eureka-research-swarm', 'memory', 'topics', 'T2');
      fs.mkdirSync(pol2Dir, { recursive: true });
      fs.writeFileSync(
        path.join(pol2Dir, 'overview-policy.json'),
        JSON.stringify({ policy: 'tier3-approved' }),
        'utf8'
      );

      const ds = collectProjectPortalDataset({ cwd: sb.ws, includeAllTopics: true });

      // 1. T1 Hybrid controls
      const dom1 = bootPortalClientDom(renderPortalHtml(ds, { focusTopic: 'T1' }));
      const slider = dom1.document.querySelector('[data-action="hero-curtain-range"]');
      assert.ok(slider, 'Hybrid mode with stage1_style_master.png must render split-curtain range slider');
      slider.value = '68';
      slider.dispatchEvent('input');
      assert.match(dom1.document.querySelector('.hero-stage1-overlay').getAttribute('style'), /--curtain-pct:68%/);
      assert.equal(dom1.document.querySelector('[data-hero-curtain-val="1"]').textContent, '68%');

      // Toggle 6-layer pill (#layer_04_connectors)
      const connPill = dom1.document.querySelector('[data-hero-layer="layer_04_connectors"]');
      connPill.dispatchEvent('click');
      const layer04 = dom1.document.querySelector('#layer_04_connectors');
      assert.equal(layer04.getAttribute('data-layer-hidden'), '1');
      assert.match(layer04.getAttribute('style'), /display:none/);

      // Toggle X-Ray wireframe mode
      dom1.document.querySelector('[data-action="hero-toggle-xray"]').dispatchEvent('click');
      assert.equal(dom1.document.querySelector('.hero-print-mat').classList.contains('hero-xray-mode'), true);

      // Toggle B&W Print Check (swaps to grayDataUri raster)
      dom1.document.querySelector('[data-action="hero-toggle-bw"]').dispatchEvent('click');
      assert.ok(dom1.document.querySelector('.hero-bw-raster'), 'B&W check must display BT.709 grayDataUri raster');

      // Download .svg & Copy LaTeX figure*
      dom1.document.querySelector('[data-hero-download="svg"]').dispatchEvent('click');
      assert.equal(dom1.createdBlobs.length, 1);
      assert.match(dom1.createdBlobs[0].content, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);

      dom1.document.querySelector('[data-action="hero-copy-figure-star"]').dispatchEvent('click');
      const latexStar = dom1.copiedTexts[dom1.copiedTexts.length - 1];
      assert.match(latexStar, /\\begin\{figure\*\}\[t\]/);
      assert.match(latexStar, /\\includegraphics\[width=\\textwidth\]\{figures\/fig1_method_overview\.pdf\}/);
      assert.match(latexStar, /\\caption\{\\textbf\{/);
      assert.match(latexStar, /\\label\{fig:method_overview\}/);
      assert.match(latexStar, /\\end\{figure\*\}/);

      // 2. T2 Tier-3 Parametric mode (no slider, Pure Parametric Vector Mode badge + unconfigured relay hint + copy button + CSS B&W fallback)
      const dom2 = bootPortalClientDom(renderPortalHtml(ds, { focusTopic: 'T2' }));
      assert.equal(dom2.document.querySelector('[data-action="hero-curtain-range"]'), null, 'Tier-3 mode without Stage-1 draft must omit curtain slider');
      assert.ok(dom2.document.querySelector('[data-hero-badge="parametric-mode"]'));
      assert.ok(dom2.document.querySelector('[data-hero-notice="unconfigured-relay"]'));
      const relayCopyBtn = dom2.document.querySelector('[data-action="hero-copy-relay-cmd"]');
      assert.ok(relayCopyBtn, 'TC-005: Expected button[data-action="hero-copy-relay-cmd"] inside .hero-relay-hint');
      relayCopyBtn.dispatchEvent('click');
      assert.match(dom2.copiedTexts[dom2.copiedTexts.length - 1], /--configure-provider/);
      assert.match(dom2.document.querySelector('[data-hero-badge="style-preset"]').textContent, /clean-swimlane-3d/);
      dom2.document.querySelector('[data-action="hero-toggle-bw"]').dispatchEvent('click');
      assert.equal(dom2.document.querySelector('.hero-print-mat').classList.contains('is-bw-fallback'), true);
    });
  } finally {
    sb.cleanup();
  }
});

test('T364. [v3.1 Single-Topic Share Isolation & Zero Secret Leakage] includeAllTopics: false leaks 0 sibling topic IDs/titles/modules and 0 sk-* API keys', () => {
  const sb = makeSandbox('eureka-t364-isolation-');
  try {
    withIsolatedState(sb.stateDir, () => {
      initProjectWorkspace({ cwd: sb.ws, mode: 'greenfield', topic: 'T1', title: 'CANARY_T1_CONFIDENTIAL_SIBLING_TOPIC', roundsPerTopic: 1 });
      memoryAddTopic({ cwd: sb.ws, topic: 'T9', title: 'Published Focal Topic' });
      memoryLockBaselines({
        cwd: sb.ws,
        topic: 'T9',
        primaryMetricKey: 'acc',
        higherIsBetter: true,
        canonicalTestCount: 500,
        baselines: [
          { slug: 'base-r0', name: 'Base-R0', role: 'anchor', repoUrl: 'https://github.com/org/b', commit: 'abc1234', metrics: { acc: 70.0, n_test: 500 } },
          { slug: 'base-e1', name: 'Base-E1', role: 'e1-enhanced', repoUrl: 'https://github.com/org/b1', commit: 'def5678', metrics: { acc: 72.0, n_test: 500 } },
        ],
      });
      memoryRecordRound({
        cwd: sb.ws,
        topic: 'T9',
        round: 1,
        site: 'focal-gate',
        kind: 'multiseed',
        checklistItems: 'ablation,leanDown,stress,scaling,multiseed',
        beatSota: true,
        metrics: { acc: 75.5, std: 0.12, n_test: 500 },
        summary: 'Outperformed backup topic T1.',
      });
      memoryConcludeTopic({ cwd: sb.ws, topic: 'T9', reproPassed: true, noveltyClear: true });
      fs.mkdirSync(path.join(sb.ws, 'work', 'deliverables', 'T9', 'paper-kit', 'results'), { recursive: true });

      // Sibling T1 has its own private Hero Overview
      const ov1 = path.join(sb.ws, 'work', 'overview', 'T1', 'export');
      fs.mkdirSync(ov1, { recursive: true });
      fs.writeFileSync(path.join(ov1, 'fig1_method_overview.svg'), buildSampleSixLayerSvg({ extraText: 'T1_PRIVATE_MODULE_SECRET' }), 'utf8');

      // Focal T9 mentions sibling T1 and an accidental API key in SVG text & blueprint caption
      const ov9 = path.join(sb.ws, 'work', 'overview', 'T9');
      fs.mkdirSync(path.join(ov9, 'export'), { recursive: true });
      fs.mkdirSync(path.join(ov9, 'blueprint'), { recursive: true });
      fs.writeFileSync(
        path.join(ov9, 'export', 'fig1_method_overview.svg'),
        buildSampleSixLayerSvg({ extraText: 'Derived after pivoting from topic T1 with token sk-proj-112233445566778899' }),
        'utf8'
      );
      fs.writeFileSync(
        path.join(ov9, 'blueprint', 'overview-blueprint.json'),
        JSON.stringify({
          topicId: 'T9',
          captionTitle: 'Focal Architecture superseding CANARY_T1_CONFIDENTIAL_SIBLING_TOPIC',
          captionBody: 'Replaces candidate topic T1 using api_key=sk-secret-abcdef1234567890.',
          modules: [],
        }),
        'utf8'
      );

      const built = buildProjectPortal({ cwd: sb.ws, focusTopic: 'T9', includeDeliverables: true, syncWeb: false });
      assert.equal(built.ok, true);

      for (const isolatedExplorePath of [
        path.join(sb.ws, '.eureka-research-swarm', 'portal', 'topics', 'T9', 'explore.html'),
        path.join(sb.ws, 'work', 'deliverables', 'T9', 'paper-kit', 'results', 'explore.html'),
      ]) {
        const isolatedHtml = fs.readFileSync(isolatedExplorePath, 'utf8');
        assert.equal(isolatedHtml.includes('CANARY_T1_CONFIDENTIAL_SIBLING_TOPIC'), false);
        assert.equal(isolatedHtml.includes('T1_PRIVATE_MODULE_SECRET'), false);
        assert.equal(isolatedHtml.includes('sk-proj-112233445566778899'), false);
        assert.equal(isolatedHtml.includes('sk-secret-abcdef1234567890'), false);
        assert.equal(/(?<![A-Za-z0-9])T1(?![A-Za-z0-9])/.test(isolatedHtml), false, 'Sibling ID T1 must not leak into isolated T9 explore.html');
      }
    });
  } finally {
    sb.cleanup();
  }
});

test('T365. [v3.1 Acyclic Module Boundary, Zero Personal Paths & Hard Line Ceilings] lib-portal-hero-studio.mjs <= 950L, collector/renderer <= 3800L, 0 personal paths', () => {
  const heroSrc = fs.readFileSync(path.join(REPO_ROOT, 'plugin', 'hooks', 'lib-portal-hero-studio.mjs'), 'utf8');
  const localImports = [...heroSrc.matchAll(/\bfrom\s+['"](\.\/[^'"]+\.mjs)['"]/g)].map((m) => m[1]);
  assert.deepEqual(localImports, ['./lib-swarm-scope.mjs'], 'lib-portal-hero-studio.mjs must depend ONLY on ./lib-swarm-scope.mjs');

  const ceilings = [
    ['plugin/hooks/lib-portal-hero-studio.mjs', 950],
    ['plugin/hooks/lib-portal-collector.mjs', 3800],
    ['plugin/hooks/lib-portal-renderer.mjs', 3800],
  ];
  for (const [rel, maxLines] of ceilings) {
    const count = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').split(/\r?\n/).length;
    assert.ok(count <= maxLines, `${rel} (${count} lines) exceeds hard ceiling of ${maxLines} lines`);
  }

  const personalPathRe = new RegExp('(?:[A-Za-z]:\\\\(?:Users|Program Files)|\\/(?:Users|home)\\/[A-Za-z0-9._-]+)', 'i');
  const filesToAudit = [
    'plugin/hooks/lib-portal-hero-studio.mjs',
    'plugin/hooks/lib-portal-collector.mjs',
    'plugin/hooks/lib-portal-renderer.mjs',
    'docs/index.html',
    'docs/eureka-showcase-standalone.html',
    'docs/js/showcase-data.js',
    'docs/js/showcase-app.js',
    'docs/css/liquid-glass.css',
    'tests/showcase-ui.test.mjs',
    'tests/eureka-v30-portal-observatory.test.mjs',
    'tests/eureka-v31-portal-hero-studio.test.mjs',
  ];
  for (const rel of filesToAudit) {
    const text = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.equal(personalPathRe.test(text), false, `Forbidden personal host path detected in ${rel}`);
  }
});
