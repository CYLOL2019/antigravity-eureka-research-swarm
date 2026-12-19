/* Eureka Research Swarm v2.8.1 — 60fps iOS 26 Liquid-Glass Interactive Showcase Engine (Classic <script defer>, XSS & file:// Safe) */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var STORAGE_LANG_KEY = 'eureka_showcase_lang';
  var STORAGE_THEME_KEY = 'eureka_showcase_theme';
  var PHASE_AUTOPLAY_MS = 4500;

  var DATA = typeof window !== 'undefined' ? window.EUREKA_SHOWCASE_DATA : null;
  if (!DATA) {
    return;
  }

  /* --------------------------------------------------------------------------
   * 1. Sandbox-Safe Storage & Pure XSS-Safe DOM Builders
   * -------------------------------------------------------------------------- */
  function safeStorageGet(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v ? v : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function safeStorageSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_err) {
      /* file:// strict origin sandbox safe */
    }
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i += 1) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return node;
  }

  function pick(bilingualObj, lang) {
    if (bilingualObj === null || bilingualObj === undefined) return '';
    if (typeof bilingualObj === 'string') return bilingualObj;
    return bilingualObj[lang] || bilingualObj.zh || bilingualObj.en || '';
  }

  function t(key, lang) {
    var dict = DATA.i18n[lang] || DATA.i18n.zh;
    if (Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    return key;
  }

  /* --------------------------------------------------------------------------
   * 2. Scoped Micro-Widget Styles (.ei-* only — zero collision with liquid-glass.css)
   * -------------------------------------------------------------------------- */
  function injectScopedSubgridStyles() {
    if (document.getElementById('eureka-interactive-subgrid')) return;
    var style = document.createElement('style');
    style.id = 'eureka-interactive-subgrid';
    style.textContent = [
      '.ei-badges-wrap{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px;min-width:0;max-width:100%}',
      '.ei-hero-badge{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;font-size:0.84rem;font-weight:600;line-height:1.35;white-space:normal;max-width:100%;background:rgba(255,255,255,0.58);border:1px solid rgba(255,255,255,0.82);box-shadow:0 4px 14px rgba(15,23,42,0.06);color:#0f172a;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}',
      'html[data-theme="midnight"] .ei-hero-badge{background:rgba(15,28,52,0.68);border-color:rgba(148,163,184,0.24);color:#f1f5f9}',
      '.ei-badge-icon{display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;background:rgba(15,118,110,0.13);color:#0f766e;font-variant-numeric:tabular-nums;flex-shrink:0}',
      'html[data-theme="midnight"] .ei-badge-icon{background:rgba(45,212,191,0.18);color:#5eead4}',
      '.ei-diagram-shell{display:flex;flex-direction:column;gap:14px}',
      '.ei-diagram-head{display:flex;flex-direction:column;gap:4px;margin-bottom:2px}',
      '.ei-diagram-title{font-size:1.02rem;font-weight:700;letter-spacing:-0.01em}',
      '.ei-diagram-sub{font-size:0.82rem;opacity:0.78;line-height:1.45}',
      '.ei-loop-stack{display:flex;flex-direction:column;gap:8px}',
      '.ei-loop-node{padding:12px 14px;border-radius:18px;background:rgba(255,255,255,0.66);border:1px solid rgba(255,255,255,0.84);display:flex;flex-direction:column;gap:4px;min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word}',
      'html[data-theme="midnight"] .ei-loop-node{background:rgba(10,18,34,0.72);border-color:rgba(148,163,184,0.2)}',
      '.ei-loop-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;min-width:0;max-width:100%}',
      '.ei-loop-tag{font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#0f766e}',
      'html[data-theme="midnight"] .ei-loop-tag{color:#5eead4}',
      '.ei-mono-pill{font-family:"SF Mono",ui-monospace,"Cascadia Code",monospace;font-size:0.75rem;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(29,78,216,0.1);color:#1e40af;font-variant-numeric:tabular-nums;max-width:100%;overflow-wrap:anywhere;word-break:break-word}',
      'html[data-theme="midnight"] .ei-mono-pill{background:rgba(96,165,250,0.16);color:#93c5fd}',
      '.ei-loop-name{font-size:0.95rem;font-weight:700}',
      '.ei-loop-desc{font-size:0.81rem;line-height:1.48;opacity:0.86}',
      '.ei-loop-edge{display:flex;align-items:center;justify-content:center;gap:6px;font-size:0.74rem;font-weight:600;color:#0369a1;padding:1px 0}',
      'html[data-theme="midnight"] .ei-loop-edge{color:#7dd3fc}',
      '.ei-pillars-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-top:4px}',
      '.ei-pillar-box{padding:10px 12px;border-radius:16px;background:rgba(15,118,110,0.08);border:1px solid rgba(15,118,110,0.2);display:flex;flex-direction:column;gap:3px;min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word}',
      'html[data-theme="midnight"] .ei-pillar-box{background:rgba(45,212,191,0.09);border-color:rgba(45,212,191,0.24)}',
      '.ei-pillar-title{font-size:0.82rem;font-weight:700}',
      '.ei-pillar-desc{font-size:0.75rem;line-height:1.42;opacity:0.84}',
      '.ei-pain-card{padding:22px;display:flex;flex-direction:column;gap:14px}',
      '.ei-pain-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.ei-pain-num{font-family:"SF Mono",ui-monospace,monospace;font-size:0.8rem;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(15,23,42,0.08)}',
      'html[data-theme="midnight"] .ei-pain-num{background:rgba(255,255,255,0.1)}',
      '.ei-pain-title{font-size:1.08rem;font-weight:700;margin:0}',
      '.ei-pain-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}',
      '.ei-pain-box{padding:14px 16px;border-radius:18px;display:flex;flex-direction:column;gap:6px;line-height:1.55;font-size:0.87rem;min-width:0;max-width:100%;overflow-wrap:anywhere;word-break:break-word}',
      '.ei-pain-legacy{background:rgba(225,29,72,0.06);border:1px solid rgba(225,29,72,0.18)}',
      'html[data-theme="midnight"] .ei-pain-legacy{background:rgba(244,63,94,0.1);border-color:rgba(244,63,94,0.26)}',
      '.ei-pain-eureka{background:rgba(15,118,110,0.08);border:1px solid rgba(15,118,110,0.25)}',
      'html[data-theme="midnight"] .ei-pain-eureka{background:rgba(20,184,166,0.12);border-color:rgba(45,212,191,0.3)}',
      '.ei-box-kicker{font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;opacity:0.85}',
      '.ei-pane-stack{display:flex;flex-direction:column;gap:12px}',
      '.ei-pane-kicker{font-size:0.76rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#0f766e}',
      'html[data-theme="midnight"] .ei-pane-kicker{color:#5eead4}',
      '.ei-phase-heading{font-size:1.05rem;font-weight:700;margin:0}',
      '.ei-phase-summary{font-size:0.86rem;line-height:1.55;opacity:0.88;margin:0}',
      '.ei-chat-bubble{padding:12px 14px;border-radius:16px;font-size:0.85rem;line-height:1.56;white-space:pre-line}',
      '.ei-chat-user{background:rgba(29,78,216,0.09);border:1px solid rgba(29,78,216,0.2)}',
      'html[data-theme="midnight"] .ei-chat-user{background:rgba(59,130,246,0.15);border-color:rgba(96,165,250,0.28)}',
      '.ei-chat-agent{background:rgba(255,255,255,0.72);border:1px solid rgba(15,23,42,0.1)}',
      'html[data-theme="midnight"] .ei-chat-agent{background:rgba(8,14,28,0.82);border-color:rgba(148,163,184,0.2)}',
      '.ei-decision-list{display:flex;flex-direction:column;gap:7px;margin-top:4px}',
      '.ei-decision-btn{text-align:left;white-space:normal;max-width:100%;padding:9px 12px;border-radius:13px;border:1px solid rgba(15,118,110,0.28);background:rgba(255,255,255,0.68);color:inherit;font:inherit;font-size:0.82rem;cursor:pointer;transition:transform 0.2s ease,background 0.2s ease}',
      'html[data-theme="midnight"] .ei-decision-btn{background:rgba(15,28,50,0.76);border-color:rgba(45,212,191,0.28)}',
      '.ei-decision-btn:hover,.ei-decision-btn.is-picked{background:rgba(15,118,110,0.14);transform:translateX(2px);font-weight:600}',
      '.ei-guard-banner{padding:9px 12px;border-radius:12px;background:rgba(15,118,110,0.11);border:1px solid rgba(15,118,110,0.28);font-size:0.8rem;font-weight:700;color:#0f766e}',
      'html[data-theme="midnight"] .ei-guard-banner{background:rgba(45,212,191,0.13);border-color:rgba(45,212,191,0.3);color:#5eead4}',
      '.ei-log-list{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:14px;background:rgba(15,23,42,0.05);font-family:"SF Mono",ui-monospace,monospace;font-size:0.78rem;line-height:1.5}',
      'html[data-theme="midnight"] .ei-log-list{background:rgba(2,6,18,0.62)}',
      '.ei-progress-track{height:3px;border-radius:999px;background:rgba(15,118,110,0.15);overflow:hidden;margin-top:4px}',
      '@keyframes ei-autoplay-fill{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}',
      '.ei-progress-bar{height:100%;width:100%;transform-origin:left center;background:linear-gradient(90deg,#0f766e,#2563eb);animation:ei-autoplay-fill 4500ms linear forwards}',
      '.ei-portal-wrap{display:flex;flex-direction:column;gap:18px;padding:4px 0}',
      '.ei-scoreboard{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}',
      '.ei-score-card{padding:16px 18px;border-radius:20px;background:rgba(255,255,255,0.72);border:1px solid rgba(15,23,42,0.1);display:flex;flex-direction:column;gap:5px}',
      'html[data-theme="midnight"] .ei-score-card{background:rgba(9,16,32,0.78);border-color:rgba(148,163,184,0.2)}',
      '.ei-score-card.is-winner{background:linear-gradient(135deg,rgba(15,118,110,0.14),rgba(29,78,216,0.12));border-color:rgba(15,118,110,0.42)}',
      'html[data-theme="midnight"] .ei-score-card.is-winner{background:linear-gradient(135deg,rgba(20,184,166,0.22),rgba(37,99,235,0.2));border-color:rgba(45,212,191,0.48)}',
      '.ei-score-val{font-size:1.72rem;font-weight:800;letter-spacing:-0.03em;font-variant-numeric:tabular-nums}',
      '.ei-three-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}',
      '.ei-seals-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px}',
      '.ei-seal-pill{padding:10px 13px;border-radius:16px;background:rgba(15,118,110,0.09);border:1px solid rgba(15,118,110,0.24);display:flex;flex-direction:column;gap:3px}',
      'html[data-theme="midnight"] .ei-seal-pill{background:rgba(45,212,191,0.1);border-color:rgba(45,212,191,0.25)}',
      '.ei-student-top{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:14px;align-items:stretch}',
      '@media (max-width:860px){.ei-student-top{grid-template-columns:1fr}}',
      '.ei-svg-box{padding:14px;border-radius:20px;background:rgba(255,255,255,0.74);border:1px solid rgba(15,23,42,0.1);display:flex;flex-direction:column;gap:8px}',
      'html[data-theme="midnight"] .ei-svg-box{background:rgba(7,13,26,0.8);border-color:rgba(148,163,184,0.2)}',
      '.ei-curve-svg{width:100%;height:auto;display:block;overflow:visible}',
      '.ei-svg-node{cursor:pointer}',
      '.ei-diff-panel{padding:16px;border-radius:20px;background:rgba(255,255,255,0.72);border:1px solid rgba(15,23,42,0.1);display:flex;flex-direction:column;gap:12px}',
      'html[data-theme="midnight"] .ei-diff-panel{background:rgba(8,14,28,0.78);border-color:rgba(148,163,184,0.2)}',
      '.ei-diff-controls{display:flex;flex-wrap:wrap;align-items:center;gap:12px}',
      '.ei-select-wrap{display:flex;align-items:center;gap:8px;font-size:0.83rem;font-weight:600}',
      '.ei-select{padding:6px 12px;border-radius:999px;border:1px solid rgba(15,118,110,0.35);background:rgba(255,255,255,0.85);color:#0f172a;font:inherit;font-size:0.83rem;font-weight:600;cursor:pointer}',
      'html[data-theme="midnight"] .ei-select{background:rgba(15,28,52,0.92);color:#f8fafc;border-color:rgba(45,212,191,0.38)}',
      '.ei-diff-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}',
      '.ei-table-scroll{overflow-x:auto;border-radius:18px;border:1px solid rgba(15,23,42,0.1);background:rgba(255,255,255,0.76)}',
      'html[data-theme="midnight"] .ei-table-scroll{background:rgba(8,13,26,0.8);border-color:rgba(148,163,184,0.2)}',
      '.ei-table{width:100%;border-collapse:collapse;font-size:0.84rem;font-variant-numeric:tabular-nums}',
      '.ei-table th,.ei-table td{padding:10px 13px;text-align:left;border-bottom:1px solid rgba(148,163,184,0.18)}',
      '.ei-table tr.is-winner{background:rgba(15,118,110,0.11);font-weight:700}',
      'html[data-theme="midnight"] .ei-table tr.is-winner{background:rgba(45,212,191,0.14)}',
      '.ei-toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}',
      '.ei-agent-tile{text-align:left;padding:16px 18px;cursor:pointer;display:flex;flex-direction:column;gap:8px;width:100%;color:inherit;font:inherit;transition:transform 0.24s cubic-bezier(0.22,1.28,0.36,1),border-color 0.2s ease}',
      '.ei-agent-tile.is-selected{outline:2px solid #0f766e;outline-offset:-2px}',
      'html[data-theme="midnight"] .ei-agent-tile.is-selected{outline-color:#2dd4bf}',
      '.ei-inspector-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:10px;min-width:0;max-width:100%}',
      '.ei-domain-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin:14px 0}',
      '.ei-clean-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:0.85rem;line-height:1.52}',
      '.ei-tactic-pills{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}',
      '.ei-chip-btn{white-space:normal;text-align:left;max-width:100%;padding:6px 13px;border-radius:999px;border:1px solid rgba(15,23,42,0.14);background:rgba(255,255,255,0.62);color:inherit;font:inherit;font-size:0.8rem;font-weight:600;cursor:pointer;transition:all 0.2s ease}',
      'html[data-theme="midnight"] .ei-chip-btn{background:rgba(15,25,45,0.72);border-color:rgba(148,163,184,0.24)}',
      '.ei-chip-btn.is-active{background:linear-gradient(135deg,rgba(15,118,110,0.9),rgba(29,78,216,0.88));color:#ffffff;border-color:transparent}',
      '.ei-diag-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;margin-top:8px}',
      '.ei-diag-chip{padding:8px 10px;border-radius:12px;background:rgba(15,23,42,0.05);font-size:0.78rem;line-height:1.4}',
      'html[data-theme="midnight"] .ei-diag-chip{background:rgba(255,255,255,0.06)}'
    ].join('\n');
    document.head.appendChild(style);
  }

  /* --------------------------------------------------------------------------
   * 3. Reactive UI State
   * -------------------------------------------------------------------------- */
  var initialDocTheme = document.documentElement.getAttribute('data-theme');
  var storedTheme = safeStorageGet(STORAGE_THEME_KEY, initialDocTheme || 'daylight');
  var storedLang = safeStorageGet(STORAGE_LANG_KEY, 'zh');

  var state = {
    lang: storedLang === 'en' ? 'en' : 'zh',
    theme: storedTheme === 'midnight' ? 'midnight' : 'daylight',
    phaseIdx: 0,
    phasePickedOption: {},
    autoplayActive: false,
    autoplayTimer: null,
    portalLayer: 'advisor',
    selectedNodeId: DATA.portalDemo.student.defaultNodeId || 'r04-slim',
    diffRoundA: DATA.portalDemo.student.defaultDiffA || 'r02-b2',
    diffRoundB: DATA.portalDemo.student.defaultDiffB || 'r04-slim',
    paperFormat: 'latex',
    agentGroup: 'all',
    selectedAgentId: 'user-liaison',
    domainId: 'ai-ml',
    wisdomAxisIdx: 0,
    wisdomTacticIdx: 0,
    hostId: 'antigravity',
    toastTimer: null
  };

  /* --------------------------------------------------------------------------
   * 4. Segmented Liquid-Capsule Thumb Measurement Engine
   * -------------------------------------------------------------------------- */
  var observedSegmentedBars = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  var segmentedResizeObserver = null;

  function syncCapsuleThumb(bar) {
    if (!bar) return;
    var thumb = bar.querySelector('.capsule-thumb');
    var activeBtn = bar.querySelector('.seg-btn.is-active');
    if (!thumb || !activeBtn) return;
    var x = activeBtn.offsetLeft;
    var y = activeBtn.offsetTop !== undefined ? activeBtn.offsetTop : 4;
    var w = activeBtn.offsetWidth;
    var h = activeBtn.offsetHeight;
    bar.style.setProperty('--thumb-x', x + 'px');
    bar.style.setProperty('--thumb-y', y + 'px');
    bar.style.setProperty('--thumb-w', w + 'px');
    if (h) {
      bar.style.setProperty('--thumb-h', h + 'px');
    }
    thumb.style.setProperty('--thumb-x', x + 'px');
    thumb.style.setProperty('--thumb-y', y + 'px');
    thumb.style.setProperty('--thumb-w', w + 'px');
    if (h) {
      thumb.style.setProperty('--thumb-h', h + 'px');
    }
  }

  function syncAllCapsuleThumbs() {
    var bars = document.querySelectorAll('.liquid-segmented');
    for (var i = 0; i < bars.length; i += 1) {
      observeSegmentedBar(bars[i]);
      syncCapsuleThumb(bars[i]);
    }
  }

  function observeSegmentedBar(bar) {
    if (!bar || !observedSegmentedBars || observedSegmentedBars.has(bar)) return;
    observedSegmentedBars.add(bar);
    if (typeof ResizeObserver === 'function') {
      if (!segmentedResizeObserver) {
        segmentedResizeObserver = new ResizeObserver(function (entries) {
          for (var i = 0; i < entries.length; i += 1) {
            syncCapsuleThumb(entries[i].target);
          }
        });
      }
      segmentedResizeObserver.observe(bar);
    }
  }

  function centerActivePillHorizontally(bar, btn) {
    if (!bar || !btn || bar.scrollWidth <= bar.clientWidth + 4) return;
    var targetLeft = btn.offsetLeft - (bar.clientWidth - btn.offsetWidth) / 2;
    try {
      bar.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    } catch (_err) {
      bar.scrollLeft = Math.max(0, targetLeft);
    }
  }

  function ensureSegmentedButtons(bar, dataAttr, items, activeValue, labelGetter) {
    if (!bar) return;
    var thumb = bar.querySelector('.capsule-thumb');
    if (!thumb) {
      thumb = el('span', 'capsule-thumb');
      bar.insertBefore(thumb, bar.firstChild);
    }
    var existing = bar.querySelectorAll('.seg-btn[' + dataAttr + ']');
    if (existing.length === items.length) {
      for (var i = 0; i < items.length; i += 1) {
        var btn = existing[i];
        var val = btn.getAttribute(dataAttr);
        var matchedItem = items[i];
        for (var j = 0; j < items.length; j += 1) {
          if (String(items[j].val) === String(val)) {
            matchedItem = items[j];
            break;
          }
        }
        btn.textContent = labelGetter(matchedItem);
        var isAct = String(val) === String(activeValue);
        btn.classList.toggle('is-active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        if (btn.hasAttribute('aria-selected') || btn.getAttribute('role') === 'tab') {
          btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        }
      }
    } else {
      clearNode(bar);
      bar.appendChild(thumb);
      for (var k = 0; k < items.length; k += 1) {
        var item = items[k];
        var newBtn = el('button', 'seg-btn', labelGetter(item));
        newBtn.type = 'button';
        newBtn.setAttribute(dataAttr, String(item.val));
        var active = String(item.val) === String(activeValue);
        if (active) newBtn.classList.add('is-active');
        newBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
        newBtn.setAttribute('aria-selected', active ? 'true' : 'false');
        bar.appendChild(newBtn);
      }
    }
    observeSegmentedBar(bar);
    syncCapsuleThumb(bar);
  }

  /* --------------------------------------------------------------------------
   * 5. Universal Clipboard Engine (HTTPS + file:// Fallback) & Dynamic Island Toast
   * -------------------------------------------------------------------------- */
  function showLiquidToast(message) {
    var toast = document.getElementById('liquid-toast');
    if (!toast) return;
    var textNode = document.getElementById('liquid-toast-text') || toast;
    textNode.textContent = message;

    toast.removeAttribute('hidden');
    toast.setAttribute('aria-hidden', 'false');
    toast.setAttribute('data-visible', 'true');
    toast.classList.add('is-visible', 'is-active', 'show');

    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
    }
    state.toastTimer = setTimeout(function () {
      toast.classList.remove('is-visible', 'is-active', 'show');
      toast.setAttribute('aria-hidden', 'true');
      toast.removeAttribute('data-visible');
    }, 2600);
  }

  function execCommandCopyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'readonly');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    var prevFocus = document.activeElement;
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      ta.setSelectionRange(0, text.length);
    } catch (_err) {
      /* ignore older engines */
    }
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_err2) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (prevFocus && typeof prevFocus.focus === 'function') {
      try {
        prevFocus.focus({ preventScroll: true });
      } catch (_err3) {
        /* ignore */
      }
    }
    return ok;
  }

  function copyTextUniversal(text, toastKey) {
    var msg = t(toastKey || 'toast.copied', state.lang);
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function' &&
      window.isSecureContext
    ) {
      navigator.clipboard.writeText(text).then(
        function () {
          showLiquidToast(msg);
        },
        function () {
          execCommandCopyFallback(text);
          showLiquidToast(msg);
        }
      );
      return;
    }
    execCommandCopyFallback(text);
    showLiquidToast(msg);
  }

  /* --------------------------------------------------------------------------
   * 6. 60fps Pointer Specular Glare (Respecting prefers-reduced-motion)
   * -------------------------------------------------------------------------- */
  function initPointerSpecularGlare() {
    var reducedQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

    var pendingCard = null;
    var lastX = 0;
    var lastY = 0;
    var rafId = 0;

    function flushGlare() {
      rafId = 0;
      if (!pendingCard) return;
      var rect = pendingCard.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        var pctX = Math.max(0, Math.min(100, ((lastX - rect.left) / rect.width) * 100));
        var pctY = Math.max(0, Math.min(100, ((lastY - rect.top) / rect.height) * 100));
        pendingCard.style.setProperty('--mx', pctX.toFixed(1) + '%');
        pendingCard.style.setProperty('--my', pctY.toFixed(1) + '%');
      }
      pendingCard = null;
    }

    document.addEventListener(
      'pointermove',
      function (ev) {
        if (reducedQuery && reducedQuery.matches) return;
        if (!ev.target || typeof ev.target.closest !== 'function') return;
        var card = ev.target.closest('.liquid-card');
        if (!card) return;
        pendingCard = card;
        lastX = ev.clientX;
        lastY = ev.clientY;
        if (!rafId) {
          rafId = window.requestAnimationFrame(flushGlare);
        }
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
   * 7. Section Renderers
   * -------------------------------------------------------------------------- */
  function applyThemeToDocument() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    var label = state.theme === 'daylight' ? t('nav.themeDay', state.lang) : t('nav.themeNight', state.lang);
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.setAttribute('data-theme-state', state.theme);

    /* Only populate fallback icon if index.html left #theme-toggle empty */
    if (btn.children.length === 0) {
      btn.textContent = state.theme === 'daylight' ? '☾' : '☀';
    }
  }

  function applyStaticI18n() {
    var lang = state.lang;
    document.documentElement.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en');

    var langToggle = document.getElementById('lang-toggle');
    if (langToggle) {
      var btns = langToggle.querySelectorAll('.seg-btn[data-set-lang]');
      for (var i = 0; i < btns.length; i += 1) {
        var isAct = btns[i].getAttribute('data-set-lang') === lang;
        btns[i].classList.toggle('is-active', isAct);
        btns[i].setAttribute('aria-pressed', isAct ? 'true' : 'false');
      }
      syncCapsuleThumb(langToggle);
    }

    var dict = DATA.i18n[lang] || DATA.i18n.zh;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var j = 0; j < nodes.length; j += 1) {
      var key = nodes[j].getAttribute('data-i18n');
      if (key && Object.prototype.hasOwnProperty.call(dict, key)) {
        nodes[j].textContent = dict[key];
      }
    }
  }

  /* Section 1: Hero Metrics & Dual-Loop Glass Diagram */
  function renderHero() {
    var lang = state.lang;
    var metricsRoot = document.getElementById('hero-metrics');
    if (metricsRoot) {
      clearNode(metricsRoot);
      var wrap = el('div', 'ei-badges-wrap');
      for (var i = 0; i < DATA.hero.badges.length; i += 1) {
        var b = DATA.hero.badges[i];
        var pill = el('span', 'liquid-pill ei-hero-badge');
        pill.appendChild(el('span', 'ei-badge-icon', b.value));
        pill.appendChild(el('span', '', pick(b, lang)));
        wrap.appendChild(pill);
      }
      metricsRoot.appendChild(wrap);
    }

    var diagRoot = document.getElementById('hero-diagram-root');
    if (diagRoot) {
      clearNode(diagRoot);
      var shell = el('div', 'ei-diagram-shell');

      var head = el('div', 'ei-diagram-head');
      head.appendChild(el('div', 'ei-diagram-title', t('hero.diagramTitle', lang)));
      head.appendChild(el('div', 'ei-diagram-sub', t('hero.diagramSubtitle', lang)));
      shell.appendChild(head);

      var stack = el('div', 'ei-loop-stack');
      var nodes = DATA.hero.dualLoop.nodes;
      for (var n = 0; n < nodes.length; n += 1) {
        var item = nodes[n];
        var box = el('div', 'liquid-well ei-loop-node');
        var top = el('div', 'ei-loop-top');
        top.appendChild(el('span', 'ei-loop-tag', pick(item.loopTag, lang)));
        top.appendChild(el('span', 'ei-mono-pill', item.role));
        box.appendChild(top);
        box.appendChild(el('div', 'ei-loop-name', pick(item.title, lang)));
        box.appendChild(el('div', 'ei-loop-desc', pick(item.desc, lang)));
        stack.appendChild(box);

        if (item.linkToNext) {
          stack.appendChild(el('div', 'ei-loop-edge', '⇅ ' + pick(item.linkToNext, lang)));
        }
      }
      shell.appendChild(stack);

      var pillarsGrid = el('div', 'ei-pillars-grid');
      var pillars = DATA.hero.dualLoop.pillars;
      for (var p = 0; p < pillars.length; p += 1) {
        var pil = pillars[p];
        var pBox = el('div', 'ei-pillar-box');
        pBox.appendChild(el('span', 'ei-loop-tag', pil.badge));
        pBox.appendChild(el('div', 'ei-pillar-title', pick(pil.title, lang)));
        pBox.appendChild(el('div', 'ei-pillar-desc', pick(pil.desc, lang)));
        pillarsGrid.appendChild(pBox);
      }
      shell.appendChild(pillarsGrid);

      diagRoot.appendChild(shell);
    }
  }

  /* Section 2: 5 Pain-Point Comparisons */
  function renderPainPoints() {
    var grid = document.getElementById('pain-points-grid');
    if (!grid) return;
    var lang = state.lang;
    clearNode(grid);

    for (var i = 0; i < DATA.painPoints.length; i += 1) {
      var item = DATA.painPoints[i];
      var card = el('article', 'liquid-card ei-pain-card');

      var head = el('div', 'ei-pain-head');
      var leftHead = el('div', 'ei-toolbar');
      leftHead.appendChild(el('span', 'ei-pain-num', '#' + item.num));
      leftHead.appendChild(el('h3', 'ei-pain-title', pick(item.title, lang)));
      head.appendChild(leftHead);
      head.appendChild(el('span', 'ei-mono-pill', item.guard));
      card.appendChild(head);

      var cols = el('div', 'ei-pain-cols');

      var legacyBox = el('div', 'liquid-well ei-pain-box ei-pain-legacy');
      legacyBox.appendChild(el('div', 'ei-box-kicker', '✕ ' + t('pain.legacyLabel', lang)));
      legacyBox.appendChild(el('div', '', pick(item.legacy, lang)));
      cols.appendChild(legacyBox);

      var eurekaBox = el('div', 'liquid-well ei-pain-box ei-pain-eureka');
      eurekaBox.appendChild(el('div', 'ei-box-kicker', '✓ ' + t('pain.eurekaLabel', lang)));
      eurekaBox.appendChild(el('div', '', pick(item.eureka, lang)));
      cols.appendChild(eurekaBox);

      card.appendChild(cols);
      grid.appendChild(card);
    }
  }

  /* Section 3: 4-Phase Pipeline Simulator & 4.5s Auto-Play */
  function renderPipeline() {
    var lang = state.lang;
    var phaseTabs = document.getElementById('phase-tabs');
    var tabItems = [];
    for (var i = 0; i < DATA.phases.length; i += 1) {
      tabItems.push({ val: i, phase: DATA.phases[i] });
    }
    ensureSegmentedButtons(phaseTabs, 'data-phase', tabItems, state.phaseIdx, function (entry) {
      return entry.phase.code + ' · ' + pick(entry.phase.shortTitle, lang);
    });

    var autoBtn = document.getElementById('btn-phase-autoplay');
    if (autoBtn) {
      autoBtn.textContent = state.autoplayActive
        ? t('pipeline.autoplayPause', lang)
        : t('pipeline.autoplayStart', lang);
      autoBtn.setAttribute('aria-pressed', state.autoplayActive ? 'true' : 'false');
    }

    var phase = DATA.phases[state.phaseIdx] || DATA.phases[0];

    var userPane = document.getElementById('phase-user-pane');
    if (userPane) {
      clearNode(userPane);
      var uStack = el('div', 'ei-pane-stack');
      uStack.appendChild(el('div', 'ei-pane-kicker', t('pipeline.userPaneTitle', lang)));
      uStack.appendChild(el('h3', 'ei-phase-heading', pick(phase.title, lang)));
      uStack.appendChild(el('p', 'ei-phase-summary', pick(phase.summary, lang)));

      if (state.autoplayActive) {
        var track = el('div', 'ei-progress-track');
        var bar = el('div', 'ei-progress-bar');
        bar.id = 'ei-phase-autoplay-bar';
        track.appendChild(bar);
        uStack.appendChild(track);
      }

      uStack.appendChild(el('div', 'ei-chat-bubble ei-chat-user', pick(phase.userAction, lang)));
      uStack.appendChild(el('div', 'ei-chat-bubble ei-chat-agent', pick(phase.chatPreview, lang)));

      if (phase.decisionOptions && phase.decisionOptions.length > 0) {
        var decWrap = el('div', 'ei-decision-list');
        decWrap.appendChild(el('div', 'ei-box-kicker', t('pipeline.decisionTitle', lang)));
        var pickedKey = state.phasePickedOption[phase.id] || phase.decisionOptions[0].key;
        for (var d = 0; d < phase.decisionOptions.length; d += 1) {
          var opt = phase.decisionOptions[d];
          var optBtn = el(
            'button',
            'ei-decision-btn' + (pickedKey === opt.key ? ' is-picked' : ''),
            pick(opt, lang)
          );
          optBtn.type = 'button';
          optBtn.setAttribute('data-pick-decision', opt.key);
          decWrap.appendChild(optBtn);
        }
        uStack.appendChild(decWrap);
      }

      userPane.appendChild(uStack);
    }

    var swarmPane = document.getElementById('phase-swarm-pane');
    if (swarmPane) {
      clearNode(swarmPane);
      var sStack = el('div', 'ei-pane-stack');
      sStack.appendChild(el('div', 'ei-pane-kicker', t('pipeline.swarmPaneTitle', lang)));
      sStack.appendChild(el('div', 'ei-guard-banner', '🛡 ' + pick(phase.guardBadge, lang)));

      sStack.appendChild(el('div', 'ei-box-kicker', t('pipeline.activeAgentsLabel', lang)));
      var agentRow = el('div', 'ei-badges-wrap');
      for (var a = 0; a < phase.activeAgents.length; a += 1) {
        agentRow.appendChild(el('span', 'ei-mono-pill', phase.activeAgents[a]));
      }
      sStack.appendChild(agentRow);

      sStack.appendChild(el('div', 'ei-box-kicker', t('pipeline.boardTraceLabel', lang)));
      var logBox = el('div', 'ei-log-list');
      for (var l = 0; l < phase.boardLog.length; l += 1) {
        logBox.appendChild(el('div', '', pick(phase.boardLog[l], lang)));
      }
      sStack.appendChild(logBox);

      sStack.appendChild(el('div', 'ei-box-kicker', t('pipeline.artifactsLabel', lang)));
      var artRow = el('div', 'ei-badges-wrap');
      for (var r = 0; r < phase.artifacts.length; r += 1) {
        artRow.appendChild(el('span', 'ei-mono-pill', phase.artifacts[r]));
      }
      sStack.appendChild(artRow);

      swarmPane.appendChild(sStack);
    }
  }

  function stopPhaseAutoplay() {
    state.autoplayActive = false;
    if (state.autoplayTimer) {
      clearInterval(state.autoplayTimer);
      state.autoplayTimer = null;
    }
  }

  function startPhaseAutoplay() {
    stopPhaseAutoplay();
    state.autoplayActive = true;
    renderPipeline();
    state.autoplayTimer = setInterval(function () {
      state.phaseIdx = (state.phaseIdx + 1) % DATA.phases.length;
      renderPipeline();
    }, PHASE_AUTOPLAY_MS);
  }

  /* Section 4: 3-Layer Live Experiment Portal Mini-Demo */
  function findPortalNode(nodeId) {
    var list = DATA.portalDemo.student.nodes;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === nodeId) return list[i];
    }
    return list[list.length - 1];
  }

  function renderPortalNodeDetail(container) {
    if (!container) return;
    clearNode(container);
    var lang = state.lang;
    var node = findPortalNode(state.selectedNodeId);

    var top = el('div', 'ei-loop-top');
    top.appendChild(el('span', 'ei-mono-pill', node.id));
    top.appendChild(el('span', 'ei-loop-tag', pick(node.statusBadge, lang)));
    container.appendChild(top);

    var scoreLine = el('div', 'ei-score-val', 'P99: ' + node.score);
    container.appendChild(scoreLine);

    container.appendChild(
      el('div', 'ei-box-kicker', 'P99.9: ' + node.worstSlice + '  ·  ' + node.overhead)
    );
    container.appendChild(el('div', 'ei-loop-name', pick(node.operator, lang)));
    container.appendChild(el('p', 'ei-phase-summary', pick(node.summary, lang)));
    container.appendChild(el('div', 'ei-loop-desc', '▸ ' + pick(node.keyChange, lang)));
    container.appendChild(el('div', 'ei-guard-banner', pick(node.verdictReason, lang)));
  }

  function formatLatencyDiff(numA, numB, lang) {
    var delta = numB - numA;
    var pct = numA !== 0 ? (delta / numA) * 100 : 0;
    var sign = delta > 0 ? '+' : '';
    var verdictWord;
    if (Math.abs(delta) < 0.005) {
      verdictWord = lang === 'zh' ? '持平' : 'tie';
    } else if (delta < 0) {
      verdictWord = lang === 'zh' ? '降低 (更优)' : 'faster (better)';
    } else {
      verdictWord = lang === 'zh' ? '恶化 (倒退)' : 'slower (regressed)';
    }
    return (
      numA.toFixed(2) +
      ' ms → ' +
      numB.toFixed(2) +
      ' ms (' +
      sign +
      delta.toFixed(2) +
      ' ms / ' +
      sign +
      pct.toFixed(1) +
      '% ' +
      verdictWord +
      ')'
    );
  }

  function renderPortalAbDiffResults(container) {
    if (!container) return;
    clearNode(container);
    var lang = state.lang;
    var nodeA = findPortalNode(state.diffRoundA);
    var nodeB = findPortalNode(state.diffRoundB);

    var c1 = el('div', 'liquid-well ei-loop-node');
    c1.appendChild(el('div', 'ei-loop-tag', t('portal.diffDeltaScore', lang)));
    c1.appendChild(el('div', 'ei-loop-name', formatLatencyDiff(nodeA.scoreNum, nodeB.scoreNum, lang)));
    container.appendChild(c1);

    var c2 = el('div', 'liquid-well ei-loop-node');
    c2.appendChild(el('div', 'ei-loop-tag', t('portal.diffWorstSlice', lang)));
    c2.appendChild(
      el('div', 'ei-loop-name', formatLatencyDiff(nodeA.worstSliceNum, nodeB.worstSliceNum, lang))
    );
    container.appendChild(c2);

    var c3 = el('div', 'liquid-well ei-loop-node');
    c3.appendChild(el('div', 'ei-loop-tag', t('portal.diffOperator', lang)));
    c3.appendChild(
      el(
        'div',
        'ei-loop-desc',
        '[' + nodeA.id + '] ' + pick(nodeA.operator, lang) + '\n↓\n[' + nodeB.id + '] ' + pick(nodeB.operator, lang)
      )
    );
    c3.style.whiteSpace = 'pre-line';
    container.appendChild(c3);

    var c4 = el('div', 'liquid-well ei-loop-node');
    c4.appendChild(el('div', 'ei-loop-tag', t('portal.diffVerdict', lang)));
    c4.appendChild(
      el(
        'div',
        'ei-loop-desc',
        '[' + nodeA.id + '] ' + pick(nodeA.verdictReason, lang) + '\n↓\n[' + nodeB.id + '] ' + pick(nodeB.verdictReason, lang)
      )
    );
    c4.style.whiteSpace = 'pre-line';
    container.appendChild(c4);
  }

  function buildStudentTrajectorySvg(lang) {
    var st = DATA.portalDemo.student;
    var svg = svgEl('svg', {
      viewBox: '0 0 680 245',
      class: 'ei-curve-svg',
      role: 'img',
      'aria-label': pick(DATA.portalDemo.topicBadge, lang)
    });

    var isDark = state.theme === 'midnight';
    var gridStroke = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.09)';
    var labelFill = isDark ? '#cbd5e1' : '#334155';
    var trunkStroke = isDark ? '#2dd4bf' : '#0f766e';
    var prunedStroke = isDark ? '#fb7185' : '#e11d48';
    var donorStroke = isDark ? '#60a5fa' : '#2563eb';

    var gridYs = [50, 112, 170, 215];
    for (var g = 0; g < gridYs.length; g += 1) {
      svg.appendChild(
        svgEl('line', {
          x1: 42,
          y1: gridYs[g],
          x2: 650,
          y2: gridYs[g],
          stroke: gridStroke,
          'stroke-width': 1
        })
      );
    }

    /* Open-SOTA Reference Dashed Line */
    svg.appendChild(
      svgEl('line', {
        x1: 42,
        y1: st.sotaLineY,
        x2: 650,
        y2: st.sotaLineY,
        stroke: donorStroke,
        'stroke-width': 1.5,
        'stroke-dasharray': '5 4'
      })
    );
    var sotaTxt = svgEl('text', {
      x: 48,
      y: st.sotaLineY - 7,
      fill: donorStroke,
      'font-size': '11',
      'font-weight': '600'
    });
    sotaTxt.textContent = pick(st.sotaLabel, lang);
    svg.appendChild(sotaTxt);

    /* Trajectory Edges */
    for (var e = 0; e < st.edges.length; e += 1) {
      var edge = st.edges[e];
      var fromNode = findPortalNode(edge.from);
      var toNode = findPortalNode(edge.to);
      if (edge.kind === 'donor') {
        var midX = ((fromNode.x + toNode.x) / 2).toFixed(1);
        var pathD = 'M ' + fromNode.x + ' ' + fromNode.y + ' Q ' + midX + ' 232 ' + toNode.x + ' ' + toNode.y;
        svg.appendChild(
          svgEl('path', {
            d: pathD,
            fill: 'none',
            stroke: donorStroke,
            'stroke-width': 1.8,
            'stroke-dasharray': '4 4',
            opacity: '0.75'
          })
        );
      } else {
        svg.appendChild(
          svgEl('line', {
            x1: fromNode.x,
            y1: fromNode.y,
            x2: toNode.x,
            y2: toNode.y,
            stroke: edge.kind === 'pruned' ? prunedStroke : trunkStroke,
            'stroke-width': edge.kind === 'pruned' ? 2 : 3,
            'stroke-dasharray': edge.kind === 'pruned' ? '6 4' : ''
          })
        );
      }
    }

    /* Clickable Trajectory Nodes */
    for (var n = 0; n < st.nodes.length; n += 1) {
      var node = st.nodes[n];
      var selected = node.id === state.selectedNodeId;
      var fill = trunkStroke;
      if (node.status === 'pruned') fill = prunedStroke;
      if (node.status === 'baseline') fill = isDark ? '#94a3b8' : '#475569';
      if (node.status === 'champion') fill = isDark ? '#34d399' : '#059669';

      var gNode = svgEl('g', {
        class: 'ei-svg-node',
        tabindex: '0',
        role: 'button',
        'data-node-id': node.id,
        'aria-label': node.id + ' ' + node.score
      });

      if (selected) {
        gNode.appendChild(
          svgEl('circle', {
            cx: node.x,
            cy: node.y,
            r: 15,
            fill: 'none',
            stroke: fill,
            'stroke-width': 2.5,
            opacity: '0.55'
          })
        );
      }

      gNode.appendChild(
        svgEl('circle', {
          cx: node.x,
          cy: node.y,
          r: node.status === 'champion' ? 9.5 : 7.5,
          fill: fill,
          stroke: isDark ? '#050a14' : '#ffffff',
          'stroke-width': 2.2
        })
      );

      var yOffset = node.status === 'pruned' ? -15 : 22;
      var lbl = svgEl('text', {
        x: node.x,
        y: node.y + yOffset,
        fill: labelFill,
        'font-size': '11.5',
        'font-weight': selected ? '800' : '600',
        'text-anchor': 'middle'
      });
      lbl.textContent = node.id;
      gNode.appendChild(lbl);

      var valTxt = svgEl('text', {
        x: node.x,
        y: node.y + (node.status === 'pruned' ? -28 : 35),
        fill: fill,
        'font-size': '11',
        'font-weight': '700',
        'text-anchor': 'middle'
      });
      valTxt.textContent = node.score;
      gNode.appendChild(valTxt);

      svg.appendChild(gNode);
    }

    return svg;
  }

  function renderPortal() {
    var lang = state.lang;
    var urlBar = document.getElementById('portal-url-bar');
    if (urlBar) {
      var fullDualPath =
        '/r/kv-skew-p99--8f3a9c12/#topic=T1&round=' +
        state.selectedNodeId +
        ' · .eureka-research-swarm/portal/index.html';
      urlBar.setAttribute('title', fullDualPath);
      urlBar.textContent = '/r/kv-skew-p99--8f3a9c12/#topic=T1&round=' + state.selectedNodeId;
    }

    var layerTabs = document.getElementById('portal-layer-tabs');
    ensureSegmentedButtons(
      layerTabs,
      'data-portal-layer',
      [
        { val: 'advisor', key: 'portal.tabAdvisor' },
        { val: 'student', key: 'portal.tabStudent' },
        { val: 'paper', key: 'portal.tabPaper' }
      ],
      state.portalLayer,
      function (item) {
        return t(item.key, lang);
      }
    );

    var stage = document.getElementById('portal-stage-body');
    if (!stage) return;
    clearNode(stage);

    var wrap = el('div', 'ei-portal-wrap');
    wrap.appendChild(el('div', 'ei-pane-kicker', pick(DATA.portalDemo.topicBadge, lang)));

    if (state.portalLayer === 'advisor') {
      var adv = DATA.portalDemo.advisor;
      var headlineWell = el('div', 'liquid-well ei-pain-box ei-pain-eureka', pick(adv.headline, lang));
      wrap.appendChild(headlineWell);

      var board = el('div', 'ei-scoreboard');
      for (var s = 0; s < adv.scoreboard.length; s += 1) {
        var sc = adv.scoreboard[s];
        var sCard = el('div', 'liquid-well ei-score-card' + (sc.tone === 'winner' ? ' is-winner' : ''));
        sCard.appendChild(el('div', 'ei-loop-tag', pick(sc.tag, lang)));
        sCard.appendChild(el('div', 'ei-loop-name', pick(sc.name, lang)));
        sCard.appendChild(el('div', 'ei-score-val', sc.metric));
        sCard.appendChild(el('div', 'ei-mono-pill', pick(sc.delta, lang)));
        sCard.appendChild(el('div', 'ei-loop-desc', pick(sc.subMetric, lang)));
        board.appendChild(sCard);
      }
      wrap.appendChild(board);

      wrap.appendChild(el('div', 'ei-box-kicker', t('portal.threeElementsTitle', lang)));
      var threeGrid = el('div', 'ei-three-grid');
      for (var e = 0; e < adv.threeElements.length; e += 1) {
        var elem = adv.threeElements[e];
        var eCard = el('div', 'liquid-well ei-loop-node');
        eCard.appendChild(el('div', 'ei-loop-tag', pick(elem.label, lang)));
        eCard.appendChild(el('div', 'ei-loop-desc', pick(elem.text, lang)));
        threeGrid.appendChild(eCard);
      }
      wrap.appendChild(threeGrid);

      wrap.appendChild(el('div', 'ei-box-kicker', t('portal.sealsTitle', lang)));
      var sealsRow = el('div', 'ei-seals-row');
      for (var c = 0; c < adv.seals.length; c += 1) {
        var seal = adv.seals[c];
        var sealBox = el('div', 'ei-seal-pill');
        sealBox.appendChild(el('span', 'ei-loop-tag', '✓ ' + seal.code));
        sealBox.appendChild(el('span', 'ei-pillar-desc', pick(seal, lang)));
        sealsRow.appendChild(sealBox);
      }
      wrap.appendChild(sealsRow);
    } else if (state.portalLayer === 'student') {
      var topGrid = el('div', 'ei-student-top');

      var svgContainer = el('div', 'liquid-well ei-svg-box');
      svgContainer.appendChild(el('div', 'ei-box-kicker', t('portal.curveHint', lang)));
      svgContainer.appendChild(buildStudentTrajectorySvg(lang));
      topGrid.appendChild(svgContainer);

      var detailWell = el('div', 'liquid-well ei-pane-stack');
      detailWell.id = 'portal-node-detail';
      detailWell.style.padding = '16px';
      detailWell.style.borderRadius = '20px';
      renderPortalNodeDetail(detailWell);
      topGrid.appendChild(detailWell);

      wrap.appendChild(topGrid);

      var diffPanel = el('div', 'liquid-well ei-diff-panel');
      var diffHead = el('div', 'ei-toolbar');
      diffHead.appendChild(el('div', 'ei-diagram-title', t('portal.abDiffTitle', lang)));

      var ctrls = el('div', 'ei-diff-controls');
      var nodes = DATA.portalDemo.student.nodes;

      var wrapA = el('label', 'ei-select-wrap', t('portal.roundALabel', lang));
      var selA = el('select', 'ei-select');
      selA.id = 'diff-round-a';
      for (var ia = 0; ia < nodes.length; ia += 1) {
        var optA = el('option', '', nodes[ia].id + ' (' + nodes[ia].score + ')');
        optA.value = nodes[ia].id;
        if (nodes[ia].id === state.diffRoundA) optA.selected = true;
        selA.appendChild(optA);
      }
      wrapA.appendChild(selA);
      ctrls.appendChild(wrapA);

      var wrapB = el('label', 'ei-select-wrap', t('portal.roundBLabel', lang));
      var selB = el('select', 'ei-select');
      selB.id = 'diff-round-b';
      for (var ib = 0; ib < nodes.length; ib += 1) {
        var optB = el('option', '', nodes[ib].id + ' (' + nodes[ib].score + ')');
        optB.value = nodes[ib].id;
        if (nodes[ib].id === state.diffRoundB) optB.selected = true;
        selB.appendChild(optB);
      }
      wrapB.appendChild(selB);
      ctrls.appendChild(wrapB);

      diffHead.appendChild(ctrls);
      diffPanel.appendChild(diffHead);

      var diffGrid = el('div', 'ei-diff-grid');
      diffGrid.id = 'portal-ab-diff-output';
      renderPortalAbDiffResults(diffGrid);
      diffPanel.appendChild(diffGrid);

      wrap.appendChild(diffPanel);
    } else {
      var pap = DATA.portalDemo.paper;
      wrap.appendChild(el('div', 'ei-box-kicker', t('portal.tableTitle', lang)));

      var tblWrap = el('div', 'ei-table-scroll');
      var table = el('table', 'ei-table');
      var thead = el('thead');
      var hRow = el('tr');
      hRow.appendChild(el('th', '', t('portal.colMethod', lang)));
      hRow.appendChild(el('th', '', t('portal.colPrimary', lang)));
      hRow.appendChild(el('th', '', t('portal.colWorst', lang)));
      hRow.appendChild(el('th', '', t('portal.colOverhead', lang)));
      hRow.appendChild(el('th', '', t('portal.colNTest', lang)));
      thead.appendChild(hRow);
      table.appendChild(thead);

      var tbody = el('tbody');
      for (var r = 0; r < pap.rows.length; r += 1) {
        var row = pap.rows[r];
        var tr = el('tr', row.isWinner ? 'is-winner' : '');
        tr.appendChild(el('td', '', pick(row.method, lang)));
        tr.appendChild(el('td', '', row.primaryMetric));
        tr.appendChild(el('td', '', row.worstSlice));
        tr.appendChild(el('td', '', row.overhead));
        tr.appendChild(el('td', '', row.nTest));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      tblWrap.appendChild(table);
      wrap.appendChild(tblWrap);

      var toolbar = el('div', 'ei-toolbar');
      var fmtSeg = el('div', 'liquid-segmented');
      fmtSeg.id = 'paper-format-tabs';
      ensureSegmentedButtons(
        fmtSeg,
        'data-paper-fmt',
        [
          { val: 'latex', key: 'portal.exportLatex' },
          { val: 'markdown', key: 'portal.exportMarkdown' }
        ],
        state.paperFormat,
        function (item) {
          return t(item.key, lang);
        }
      );
      toolbar.appendChild(fmtSeg);

      var btnRow = el('div', 'ei-badges-wrap');
      var btnCopyLatex = el('button', 'liquid-btn liquid-btn-primary', t('portal.copyLatex', lang));
      btnCopyLatex.type = 'button';
      btnCopyLatex.setAttribute('data-copy-kind', 'latex');
      btnRow.appendChild(btnCopyLatex);

      var btnCopyMd = el('button', 'liquid-btn', t('portal.copyMarkdown', lang));
      btnCopyMd.type = 'button';
      btnCopyMd.setAttribute('data-copy-kind', 'markdown');
      btnRow.appendChild(btnCopyMd);

      toolbar.appendChild(btnRow);
      wrap.appendChild(toolbar);

      var codePre = el(
        'pre',
        'code-well',
        state.paperFormat === 'latex' ? pap.latex : pap.markdown
      );
      codePre.id = 'portal-paper-code-box';
      wrap.appendChild(codePre);
    }

    stage.appendChild(wrap);
    syncAllCapsuleThumbs();
  }

  /* Section 5: 15 + 1 Specialist Role Bento Matrix */
  function getFilteredAgents() {
    if (state.agentGroup === 'all') return DATA.agents;
    var out = [];
    for (var i = 0; i < DATA.agents.length; i += 1) {
      if (DATA.agents[i].group === state.agentGroup) {
        out.push(DATA.agents[i]);
      }
    }
    return out;
  }

  function renderAgents() {
    var lang = state.lang;
    var groupTabs = document.getElementById('agent-group-tabs');
    var groupItems = [];
    for (var g = 0; g < DATA.agentGroups.length; g += 1) {
      groupItems.push({ val: DATA.agentGroups[g].id, item: DATA.agentGroups[g] });
    }
    ensureSegmentedButtons(groupTabs, 'data-agent-group', groupItems, state.agentGroup, function (entry) {
      return pick(entry.item, lang);
    });

    var list = getFilteredAgents();
    var hasSelected = false;
    for (var s = 0; s < list.length; s += 1) {
      if (list[s].id === state.selectedAgentId) {
        hasSelected = true;
        break;
      }
    }
    if (!hasSelected && list.length > 0) {
      state.selectedAgentId = list[0].id;
    }

    var grid = document.getElementById('agents-grid');
    if (grid) {
      clearNode(grid);
      for (var i = 0; i < list.length; i += 1) {
        var ag = list[i];
        var isSel = ag.id === state.selectedAgentId;
        var tile = el(
          'button',
          'liquid-card agent-card ei-agent-tile' + (isSel ? ' is-active is-selected' : '')
        );
        tile.type = 'button';
        tile.setAttribute('data-agent-id', ag.id);
        tile.setAttribute('aria-pressed', isSel ? 'true' : 'false');

        var top = el('div', 'ei-loop-top');
        top.appendChild(el('span', 'ei-mono-pill', ag.handle));
        top.appendChild(el('span', 'ei-loop-tag', t('agents.group.' + ag.group, lang)));
        tile.appendChild(top);
        tile.appendChild(el('div', 'ei-loop-name', pick(ag.title, lang)));
        tile.appendChild(el('div', 'ei-loop-desc', pick(ag.summary, lang)));

        grid.appendChild(tile);
      }
    }

    renderAgentInspector();
  }

  function renderAgentInspector() {
    var panel = document.getElementById('agent-detail-panel');
    if (!panel) return;
    var lang = state.lang;
    var agent = DATA.agents[0];
    for (var i = 0; i < DATA.agents.length; i += 1) {
      if (DATA.agents[i].id === state.selectedAgentId) {
        agent = DATA.agents[i];
        break;
      }
    }

    clearNode(panel);
    var top = el('div', 'ei-toolbar');
    var titleWrap = el('div', 'ei-badges-wrap');
    titleWrap.appendChild(el('span', 'ei-mono-pill', agent.handle));
    titleWrap.appendChild(el('h3', 'ei-pain-title', pick(agent.title, lang)));
    top.appendChild(titleWrap);
    top.appendChild(el('span', 'ei-mono-pill', agent.skillDir));
    panel.appendChild(top);

    var dutyBox = el('div', 'liquid-well ei-loop-node');
    dutyBox.style.marginTop = '12px';
    dutyBox.appendChild(el('div', 'ei-loop-tag', t('agents.dutyLabel', lang)));
    dutyBox.appendChild(el('div', 'ei-phase-summary', pick(agent.duty, lang)));
    panel.appendChild(dutyBox);

    var metaGrid = el('div', 'ei-inspector-grid');

    var allowBox = el('div', 'liquid-well ei-pain-box ei-pain-eureka');
    allowBox.appendChild(el('div', 'ei-box-kicker', '✓ ' + t('agents.allowLabel', lang)));
    allowBox.appendChild(el('div', '', agent.allow));
    metaGrid.appendChild(allowBox);

    var denyBox = el('div', 'liquid-well ei-pain-box ei-pain-legacy');
    denyBox.appendChild(el('div', 'ei-box-kicker', '✕ ' + t('agents.denyLabel', lang)));
    denyBox.appendChild(el('div', '', agent.deny));
    metaGrid.appendChild(denyBox);

    var stopBox = el('div', 'liquid-well ei-loop-node');
    stopBox.appendChild(el('div', 'ei-loop-tag', t('agents.stopCodeLabel', lang)));
    stopBox.appendChild(el('div', 'ei-mono-pill', agent.stopCode));
    metaGrid.appendChild(stopBox);

    panel.appendChild(metaGrid);
  }

  /* Section 6: 6 CS Research Domain Playbooks */
  function renderDomains() {
    var lang = state.lang;
    var tabs = document.getElementById('domain-tabs');
    var items = [];
    for (var i = 0; i < DATA.domains.length; i += 1) {
      items.push({ val: DATA.domains[i].id, dom: DATA.domains[i] });
    }
    ensureSegmentedButtons(tabs, 'data-domain', items, state.domainId, function (entry) {
      return pick(entry.dom.shortLabel, lang);
    });

    var card = document.getElementById('domain-detail-card');
    if (!card) return;
    var dom = DATA.domains[0];
    for (var d = 0; d < DATA.domains.length; d += 1) {
      if (DATA.domains[d].id === state.domainId) {
        dom = DATA.domains[d];
        break;
      }
    }

    clearNode(card);
    card.appendChild(el('span', 'ei-mono-pill', '--domain ' + dom.id));
    var h3 = el('h3', 'ei-pain-title', pick(dom.title, lang));
    h3.style.marginTop = '8px';
    card.appendChild(h3);
    var tagP = el('p', 'ei-phase-summary', pick(dom.tagline, lang));
    tagP.style.marginTop = '6px';
    card.appendChild(tagP);

    var grid = el('div', 'ei-domain-grid');

    var tasksWell = el('div', 'liquid-well ei-loop-node');
    tasksWell.appendChild(el('div', 'ei-loop-tag', t('domains.tasksLabel', lang)));
    var tasksUl = el('ul', 'ei-clean-list');
    var taskArr = pick(dom.typicalTasks, lang);
    for (var ti = 0; ti < taskArr.length; ti += 1) {
      tasksUl.appendChild(el('li', '', taskArr[ti]));
    }
    tasksWell.appendChild(tasksUl);
    grid.appendChild(tasksWell);

    var delivWell = el('div', 'liquid-well ei-loop-node');
    delivWell.appendChild(el('div', 'ei-loop-tag', t('domains.deliverablesLabel', lang)));
    var delivWrap = el('div', 'ei-badges-wrap');
    var delivArr = pick(dom.deliverables, lang);
    for (var di = 0; di < delivArr.length; di += 1) {
      delivWrap.appendChild(el('span', 'ei-hero-badge', delivArr[di]));
    }
    delivWell.appendChild(delivWrap);
    grid.appendChild(delivWell);

    var redWell = el('div', 'liquid-well ei-pain-box ei-pain-legacy');
    redWell.appendChild(el('div', 'ei-box-kicker', '⚠ ' + t('domains.redLinesLabel', lang)));
    var redUl = el('ul', 'ei-clean-list');
    var redArr = pick(dom.redLines, lang);
    for (var ri = 0; ri < redArr.length; ri += 1) {
      redUl.appendChild(el('li', '', redArr[ri]));
    }
    redWell.appendChild(redUl);
    grid.appendChild(redWell);

    card.appendChild(grid);

    var promptBar = el('div', 'ei-toolbar');
    promptBar.appendChild(el('div', 'ei-box-kicker', t('domains.starterLabel', lang)));
    var copyBtn = el('button', 'liquid-btn liquid-btn-primary', t('domains.copyStarterBtn', lang));
    copyBtn.type = 'button';
    copyBtn.setAttribute('data-copy-domain-starter', dom.id);
    promptBar.appendChild(copyBtn);
    card.appendChild(promptBar);

    var pre = el('pre', 'code-well', pick(dom.starterPrompt, lang));
    pre.style.marginTop = '10px';
    card.appendChild(pre);
  }

  /* Section 7: Two-Layer Scientist Wisdom Hub & Self-Healing Blackbox */
  function renderWisdom() {
    var lang = state.lang;
    var l1Card = document.getElementById('wisdom-layer1-card');
    if (l1Card) {
      clearNode(l1Card);
      var l1Stack = el('div', 'ei-pane-stack');
      l1Stack.appendChild(el('span', 'ei-loop-tag', t('wisdom.layer1Badge', lang)));
      l1Stack.appendChild(el('h3', 'ei-pain-title', t('wisdom.layer1Title', lang)));
      l1Stack.appendChild(el('p', 'ei-phase-summary', t('wisdom.layer1Desc', lang)));

      var axisSeg = el('div', 'liquid-segmented');
      axisSeg.id = 'wisdom-axis-tabs';
      var axisItems = [];
      for (var a = 0; a < DATA.wisdomData.axes.length; a += 1) {
        axisItems.push({ val: a, axis: DATA.wisdomData.axes[a] });
      }
      ensureSegmentedButtons(axisSeg, 'data-wisdom-axis', axisItems, state.wisdomAxisIdx, function (entry) {
        return pick(entry.axis.shortLabel, lang);
      });
      l1Stack.appendChild(axisSeg);

      var axis = DATA.wisdomData.axes[state.wisdomAxisIdx] || DATA.wisdomData.axes[0];
      l1Stack.appendChild(el('div', 'ei-loop-name', pick(axis.title, lang)));

      if (state.wisdomTacticIdx >= axis.tactics.length) {
        state.wisdomTacticIdx = 0;
      }

      var pillBar = el('div', 'ei-tactic-pills');
      for (var ti = 0; ti < axis.tactics.length; ti += 1) {
        var tac = axis.tactics[ti];
        var chip = el(
          'button',
          'ei-chip-btn' + (ti === state.wisdomTacticIdx ? ' is-active' : ''),
          tac.id + ' · ' + pick(tac.title, lang)
        );
        chip.type = 'button';
        chip.setAttribute('data-wisdom-tactic', String(ti));
        pillBar.appendChild(chip);
      }
      l1Stack.appendChild(pillBar);

      var activeTactic = axis.tactics[state.wisdomTacticIdx];
      var tacWell = el('div', 'liquid-well ei-pane-stack');
      tacWell.style.padding = '16px';
      tacWell.style.borderRadius = '20px';

      var tacHead = el('div', 'ei-loop-top');
      tacHead.appendChild(el('span', 'ei-mono-pill', activeTactic.id));
      tacHead.appendChild(el('span', 'ei-mono-pill', activeTactic.triggers.join(' · ')));
      tacWell.appendChild(tacHead);
      tacWell.appendChild(el('div', 'ei-phase-heading', pick(activeTactic.title, lang)));

      var fields = [
        ['wisdom.tacticActionLabel', activeTactic.coreAction],
        ['wisdom.tacticQuestionLabel', activeTactic.sharpQuestion],
        ['wisdom.tacticProbeLabel', activeTactic.quickProbe],
        ['wisdom.tacticBoundaryLabel', activeTactic.antiDogma]
      ];
      for (var f = 0; f < fields.length; f += 1) {
        var fBox = el('div', '');
        fBox.appendChild(el('div', 'ei-loop-tag', t(fields[f][0], lang)));
        fBox.appendChild(el('div', 'ei-loop-desc', pick(fields[f][1], lang)));
        tacWell.appendChild(fBox);
      }

      l1Stack.appendChild(tacWell);
      l1Card.appendChild(l1Stack);
    }

    var l2Card = document.getElementById('wisdom-layer2-card');
    if (l2Card) {
      clearNode(l2Card);
      var l2 = DATA.wisdomData.layer2;
      var l2Stack = el('div', 'ei-pane-stack');
      l2Stack.appendChild(el('span', 'ei-loop-tag', t('wisdom.layer2Badge', lang)));
      l2Stack.appendChild(el('h3', 'ei-pain-title', t('wisdom.layer2Title', lang)));
      l2Stack.appendChild(el('p', 'ei-phase-summary', t('wisdom.layer2Desc', lang)));

      l2Stack.appendChild(el('div', 'ei-box-kicker', t('wisdom.pyramidTitle', lang)));
      var pyrStack = el('div', 'ei-loop-stack');
      for (var p = 0; p < l2.pyramid.length; p += 1) {
        var tier = l2.pyramid[p];
        var pRow = el('div', 'liquid-well ei-loop-node');
        var pTop = el('div', 'ei-loop-top');
        pTop.appendChild(el('span', 'ei-loop-tag', tier.tier));
        pTop.appendChild(el('span', 'ei-mono-pill', tier.path));
        pRow.appendChild(pTop);
        pRow.appendChild(el('div', 'ei-loop-desc', pick(tier, lang)));
        pyrStack.appendChild(pRow);
      }
      l2Stack.appendChild(pyrStack);

      l2Stack.appendChild(el('div', 'ei-box-kicker', t('wisdom.deadEndsTitle', lang)));
      var deadGrid = el('div', 'ei-pillars-grid');
      for (var db = 0; db < l2.deadEndBadges.length; db += 1) {
        var badgeItem = l2.deadEndBadges[db];
        var dBox = el('div', 'liquid-well ei-pain-box ei-pain-legacy');
        dBox.appendChild(el('div', 'ei-pillar-title', pick(badgeItem.badge, lang)));
        dBox.appendChild(el('div', 'ei-pillar-desc', pick(badgeItem.desc, lang)));
        deadGrid.appendChild(dBox);
      }
      l2Stack.appendChild(deadGrid);

      l2Stack.appendChild(el('div', 'ei-box-kicker', t('wisdom.freshnessTitle', lang)));
      for (var fu = 0; fu < l2.freshnessAndUpgrade.length; fu += 1) {
        var fItem = l2.freshnessAndUpgrade[fu];
        var fuBox = el('div', 'liquid-well ei-loop-node');
        var fuTop = el('div', 'ei-loop-top');
        fuTop.appendChild(el('span', 'ei-pillar-title', pick(fItem.title, lang)));
        fuTop.appendChild(el('span', 'ei-mono-pill', fItem.badge));
        fuBox.appendChild(fuTop);
        fuBox.appendChild(el('div', 'ei-loop-desc', pick(fItem.desc, lang)));
        l2Stack.appendChild(fuBox);
      }

      var diagWell = el('div', 'liquid-well ei-loop-node');
      diagWell.appendChild(el('div', 'ei-loop-tag', t('wisdom.diagTitle', lang)));
      diagWell.appendChild(el('div', 'ei-loop-desc', pick(l2.diagnostics.summary, lang)));
      var diagGrid = el('div', 'ei-diag-grid');
      for (var dg = 0; dg < l2.diagnostics.dimensions.length; dg += 1) {
        var dim = l2.diagnostics.dimensions[dg];
        diagGrid.appendChild(el('div', 'ei-diag-chip', dim.code + ' · ' + pick(dim, lang)));
      }
      diagWell.appendChild(diagGrid);
      l2Stack.appendChild(diagWell);

      l2Card.appendChild(l2Stack);
    }

    syncAllCapsuleThumbs();
  }

  /* Section 8: 9-Host 1-Click Onboarding Hub */
  function renderInstallSection() {
    var lang = state.lang;
    var hostTabs = document.getElementById('host-tabs');
    if (hostTabs) {
      clearNode(hostTabs);
      for (var i = 0; i < DATA.hosts.length; i += 1) {
        var h = DATA.hosts[i];
        var active = h.id === state.hostId;
        var pill = el(
          'button',
          'host-pill liquid-pill ei-chip-btn' + (active ? ' is-active' : ''),
          h.name
        );
        pill.type = 'button';
        pill.setAttribute('data-host', h.id);
        pill.setAttribute('data-host-id', h.id);
        pill.setAttribute('aria-pressed', active ? 'true' : 'false');
        hostTabs.appendChild(pill);
      }
    }

    var hostCard = document.getElementById('host-detail-card');
    if (hostCard) {
      var host = DATA.hosts[0];
      for (var j = 0; j < DATA.hosts.length; j += 1) {
        if (DATA.hosts[j].id === state.hostId) {
          host = DATA.hosts[j];
          break;
        }
      }
      clearNode(hostCard);

      var head = el('div', 'ei-toolbar');
      var left = el('div', 'ei-badges-wrap');
      left.appendChild(el('h3', 'ei-pain-title', host.name));
      left.appendChild(el('span', 'ei-mono-pill', pick(host.badge, lang)));
      head.appendChild(left);

      var wakeCopyBtn = el('button', 'liquid-btn', t('install.copyWakeBtn', lang));
      wakeCopyBtn.type = 'button';
      wakeCopyBtn.setAttribute('data-copy-wake', host.id);
      head.appendChild(wakeCopyBtn);
      hostCard.appendChild(head);

      var wakePre = el('pre', 'code-well', host.wakeCommand);
      wakePre.style.marginTop = '12px';
      hostCard.appendChild(wakePre);

      var infoGrid = el('div', 'ei-inspector-grid');

      var s1 = el('div', 'liquid-well ei-loop-node');
      s1.appendChild(el('div', 'ei-loop-tag', t('install.stickyLabel', lang)));
      s1.appendChild(el('div', 'ei-loop-desc', pick(host.stickyNote, lang)));
      infoGrid.appendChild(s1);

      var s2 = el('div', 'liquid-well ei-loop-node');
      s2.appendChild(el('div', 'ei-loop-tag', t('install.decisionUxLabel', lang)));
      s2.appendChild(el('div', 'ei-loop-desc', pick(host.decisionUx, lang)));
      infoGrid.appendChild(s2);

      var s3 = el('div', 'liquid-well ei-loop-node');
      s3.appendChild(el('div', 'ei-loop-tag', t('install.zeroTrustLabel', lang)));
      s3.appendChild(el('div', 'ei-loop-desc', pick(host.zeroTrustArch, lang)));
      infoGrid.appendChild(s3);

      hostCard.appendChild(infoGrid);
    }

    var aiBox = document.getElementById('ai-install-prompt-box');
    if (aiBox) {
      aiBox.textContent = pick(DATA.aiInstallPrompt, lang);
    }
    var btnCopyAi = document.getElementById('btn-copy-ai-install');
    if (btnCopyAi) {
      btnCopyAi.textContent = t('install.aiCopyBtn', lang);
    }

    var cliBox = document.getElementById('cli-install-cmd-box');
    if (cliBox) {
      cliBox.textContent = pick(DATA.cliInstallCommands, lang);
    }
    var btnCopyCli = document.getElementById('btn-copy-cli-install');
    if (btnCopyCli) {
      btnCopyCli.textContent = t('install.cliCopyBtn', lang);
    }
  }

  function renderAll() {
    applyStaticI18n();
    applyThemeToDocument();
    renderHero();
    renderPainPoints();
    renderPipeline();
    renderPortal();
    renderAgents();
    renderDomains();
    renderWisdom();
    renderInstallSection();
    window.requestAnimationFrame(syncAllCapsuleThumbs);
  }

  /* --------------------------------------------------------------------------
   * 8. Delegated Event Wiring
   * -------------------------------------------------------------------------- */
  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || typeof target.closest !== 'function') return;

      /* Language Toggle */
      var langBtn = target.closest('[data-set-lang]');
      if (langBtn) {
        var nextLang = langBtn.getAttribute('data-set-lang') === 'en' ? 'en' : 'zh';
        if (nextLang !== state.lang) {
          state.lang = nextLang;
          safeStorageSet(STORAGE_LANG_KEY, nextLang);
          renderAll();
        }
        return;
      }

      /* Theme Toggle */
      var themeBtn = target.closest('#theme-toggle');
      if (themeBtn) {
        state.theme = state.theme === 'daylight' ? 'midnight' : 'daylight';
        safeStorageSet(STORAGE_THEME_KEY, state.theme);
        applyThemeToDocument();
        if (state.portalLayer === 'student') {
          renderPortal();
        }
        return;
      }

      /* Hero & Install Copy CTAs */
      if (target.closest('#btn-copy-hero-prompt') || target.closest('#btn-copy-ai-install')) {
        copyTextUniversal(pick(DATA.aiInstallPrompt, state.lang), 'toast.copied');
        return;
      }
      if (target.closest('#btn-copy-cli-install')) {
        copyTextUniversal(pick(DATA.cliInstallCommands, state.lang), 'toast.copiedCli');
        return;
      }

      /* 4-Phase Tabs & Auto-Play */
      var phaseBtn = target.closest('[data-phase]');
      if (phaseBtn) {
        stopPhaseAutoplay();
        var idx = parseInt(phaseBtn.getAttribute('data-phase'), 10);
        if (!isNaN(idx) && idx >= 0 && idx < DATA.phases.length) {
          state.phaseIdx = idx;
          renderPipeline();
          centerActivePillHorizontally(document.getElementById('phase-tabs'), phaseBtn);
        }
        return;
      }

      if (target.closest('#btn-phase-autoplay')) {
        if (state.autoplayActive) {
          stopPhaseAutoplay();
          renderPipeline();
        } else {
          startPhaseAutoplay();
        }
        return;
      }

      var decBtn = target.closest('[data-pick-decision]');
      if (decBtn) {
        stopPhaseAutoplay();
        var key = decBtn.getAttribute('data-pick-decision');
        var curPhase = DATA.phases[state.phaseIdx];
        if (curPhase) {
          state.phasePickedOption[curPhase.id] = key;
          if (key === 'A' && state.phaseIdx < DATA.phases.length - 1) {
            state.phaseIdx += 1;
          }
          renderPipeline();
        }
        return;
      }

      /* Portal Layer Tabs */
      var layerBtn = target.closest('[data-portal-layer]');
      if (layerBtn) {
        var nextLayer = layerBtn.getAttribute('data-portal-layer');
        if (nextLayer && nextLayer !== state.portalLayer) {
          state.portalLayer = nextLayer;
          renderPortal();
          centerActivePillHorizontally(document.getElementById('portal-layer-tabs'), layerBtn);
        }
        return;
      }

      /* Student SVG Trajectory Node Click */
      var svgNode = target.closest('[data-node-id]');
      if (svgNode) {
        var nid = svgNode.getAttribute('data-node-id');
        if (nid) {
          state.selectedNodeId = nid;
          state.diffRoundB = nid;
          renderPortal();
        }
        return;
      }

      /* Paper Format Switcher & Copy */
      var fmtBtn = target.closest('[data-paper-fmt]');
      if (fmtBtn) {
        var fmt = fmtBtn.getAttribute('data-paper-fmt');
        if (fmt === 'latex' || fmt === 'markdown') {
          state.paperFormat = fmt;
          renderPortal();
        }
        return;
      }

      var copyPaperBtn = target.closest('[data-copy-kind]');
      if (copyPaperBtn) {
        var kind = copyPaperBtn.getAttribute('data-copy-kind');
        if (kind === 'latex') {
          copyTextUniversal(DATA.portalDemo.paper.latex, 'toast.copiedLatex');
        } else {
          copyTextUniversal(DATA.portalDemo.paper.markdown, 'toast.copiedMarkdown');
        }
        return;
      }

      /* Agent Group Filter & Agent Card Selection */
      var agGroupBtn = target.closest('[data-agent-group]');
      if (agGroupBtn) {
        var grp = agGroupBtn.getAttribute('data-agent-group');
        if (grp && grp !== state.agentGroup) {
          state.agentGroup = grp;
          renderAgents();
          centerActivePillHorizontally(document.getElementById('agent-group-tabs'), agGroupBtn);
        }
        return;
      }

      var agTile = target.closest('[data-agent-id]');
      if (agTile) {
        var aid = agTile.getAttribute('data-agent-id');
        if (aid && aid !== state.selectedAgentId) {
          state.selectedAgentId = aid;
          renderAgents();
        }
        return;
      }

      /* Domain Tabs & Starter Prompt Copy */
      var domBtn = target.closest('[data-domain]');
      if (domBtn) {
        var did = domBtn.getAttribute('data-domain');
        if (did && did !== state.domainId) {
          state.domainId = did;
          renderDomains();
          centerActivePillHorizontally(document.getElementById('domain-tabs'), domBtn);
        }
        return;
      }

      var copyDomBtn = target.closest('[data-copy-domain-starter]');
      if (copyDomBtn) {
        var targetDomId = copyDomBtn.getAttribute('data-copy-domain-starter');
        for (var di = 0; di < DATA.domains.length; di += 1) {
          if (DATA.domains[di].id === targetDomId) {
            copyTextUniversal(pick(DATA.domains[di].starterPrompt, state.lang), 'toast.copied');
            break;
          }
        }
        return;
      }

      /* Wisdom Axis & Tactic Selection */
      var axisBtn = target.closest('[data-wisdom-axis]');
      if (axisBtn) {
        var axIdx = parseInt(axisBtn.getAttribute('data-wisdom-axis'), 10);
        if (!isNaN(axIdx) && axIdx >= 0 && axIdx < DATA.wisdomData.axes.length) {
          state.wisdomAxisIdx = axIdx;
          state.wisdomTacticIdx = 0;
          renderWisdom();
          centerActivePillHorizontally(document.getElementById('wisdom-axis-tabs'), axisBtn);
        }
        return;
      }

      var tacBtn = target.closest('[data-wisdom-tactic]');
      if (tacBtn) {
        var tIdx = parseInt(tacBtn.getAttribute('data-wisdom-tactic'), 10);
        if (!isNaN(tIdx) && tIdx >= 0) {
          state.wisdomTacticIdx = tIdx;
          renderWisdom();
        }
        return;
      }

      /* Host Selector & Wake Command Copy */
      var hostBtn = target.closest('[data-host], [data-host-id]');
      if (hostBtn) {
        var hid = hostBtn.getAttribute('data-host') || hostBtn.getAttribute('data-host-id');
        if (hid && hid !== state.hostId) {
          state.hostId = hid;
          renderInstallSection();
        }
        return;
      }

      var wakeBtn = target.closest('[data-copy-wake]');
      if (wakeBtn) {
        var whId = wakeBtn.getAttribute('data-copy-wake');
        for (var hi = 0; hi < DATA.hosts.length; hi += 1) {
          if (DATA.hosts[hi].id === whId) {
            copyTextUniversal(DATA.hosts[hi].wakeCommand, 'toast.copied');
            break;
          }
        }
      }
    });

    /* A/B Diff Selectors Change Listener */
    document.addEventListener('change', function (ev) {
      var target = ev.target;
      if (!target) return;
      if (target.id === 'diff-round-a') {
        state.diffRoundA = target.value;
        renderPortalAbDiffResults(document.getElementById('portal-ab-diff-output'));
      } else if (target.id === 'diff-round-b') {
        state.diffRoundB = target.value;
        state.selectedNodeId = target.value;
        renderPortal();
      }
    });

    /* Keyboard Accessibility for SVG Nodes */
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var target = ev.target;
      if (!target || typeof target.getAttribute !== 'function') return;
      var nid = target.getAttribute('data-node-id');
      if (nid) {
        ev.preventDefault();
        state.selectedNodeId = nid;
        state.diffRoundB = nid;
        renderPortal();
      }
    });

    window.addEventListener(
      'resize',
      function () {
        window.requestAnimationFrame(syncAllCapsuleThumbs);
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
   * 9. Boot Sequence
   * -------------------------------------------------------------------------- */
  function boot() {
    injectScopedSubgridStyles();
    initPointerSpecularGlare();
    bindEvents();
    renderAll();

    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(function () {
        syncAllCapsuleThumbs();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
