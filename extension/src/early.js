// OG Studio: runs before Studio starts. Turns off the flags that swap the old Channel
// content page for the new one, so Studio's own old Content page loads.
// Analytics uses the rebuilt classic UI on hub_overview (main.js + data.js via yta_web/get_cards),
// since YouTube's old yta_web/get_screen endpoint returns 400 FAILED_PRECONDITION.
(() => {
  const OTHERS = [
    'WebFEAllStudioByChannel__enable_content_hub_web',
    'WebFEAllStudioByChannel__enable_content_hub_web_oac',
    'WebFEAllStudioByChannel__enable_content_hub_drafts_shelf',
  ];
  // Any renamed variant of the content hub switch is caught too.
  const FLAG_LIKE = /__enable_content_hub(_|$)/;
  const SKIP = 'og.rebuilt.until';

  let skip = false;
  try { skip = Number(sessionStorage.getItem(SKIP) || 0) > Date.now(); } catch { /* optional */ }
  if (skip) return;

  function patch(cfg) {
    const flags = cfg?.d?.()?.EXPERIMENT_FLAGS || cfg?.data_?.EXPERIMENT_FLAGS || cfg?.get?.('EXPERIMENT_FLAGS');
    if (!flags) return;
    const off = (k) => Object.defineProperty(flags, k, { configurable: true, enumerable: true, get: () => false, set: () => {} });
    const like = Object.keys(flags).filter((k) => FLAG_LIKE.test(k) && flags[k] === true);
    const content = [...new Set([...OTHERS, ...like])].filter((k) => flags[k] === true);
    content.forEach(off);
    if (content.length) document.documentElement.dataset.ogContent = '1';
  }

  function wrap(cfg) {
    if (!cfg || typeof cfg.set !== 'function' || cfg.ogWrapped) return;
    const set = cfg.set;
    cfg.set = function (...a) { const r = set.apply(this, a); patch(cfg); return r; };
    cfg.ogWrapped = true;
    patch(cfg);
  }

  // Flip contentHub* channel features to DISABLED (inline prefetch, fetch, and XHR).
  // Leave analyticsHub* alone so Studio loads hub_overview where main.js renders the classic UI.
  const FEATURE = /^contentHub\w*$/;
  const ON = /("contentHub\w*"\s*:\s*\{[^{}]*"status"\s*:\s*")CREATOR_FEATURE_STATUS_ENABLED"/g;
  const HUB_ON = 'CREATOR_FEATURE_STATUS_ENABLED';
  function markContent() {
    document.documentElement.dataset.ogContent = '1';
  }
  function strip(o, depth = 0, seen = new WeakSet()) {
    if (!o || typeof o !== 'object' || depth > 8 || seen.has(o) ||
      (typeof Node !== 'undefined' && o instanceof Node) ||
      o === window ||
      o instanceof ArrayBuffer ||
      (typeof Blob !== 'undefined' && o instanceof Blob) ||
      ArrayBuffer.isView(o)) return;
    seen.add(o);
    const fs = o.features;
    if (fs && typeof fs === 'object') {
      for (const k of Object.keys(fs)) {
        const f = fs[k];
        if (FEATURE.test(k) && f && f.status === HUB_ON) { f.status = 'CREATOR_FEATURE_STATUS_DISABLED'; markContent(); }
      }
    }
    for (const k in o) if (o[k] && typeof o[k] === 'object') strip(o[k], depth + 1, seen);
  }
  const guard = (fn) => function (v, ...rest) { try { strip(v); } catch { /* leave data as is */ } return fn.call(this, v, ...rest); };
  function wrapEntry(e) {
    if (!e || typeof e !== 'object' || e.ogWrapped) return e;
    try {
      let fn = typeof e.resolve === 'function' ? guard(e.resolve) : e.resolve;
      Object.defineProperty(e, 'resolve', {
        configurable: true, enumerable: true,
        get: () => fn,
        set: (v) => { fn = typeof v === 'function' ? guard(v) : v; },
      });
      Object.defineProperty(e, 'ogWrapped', { value: true });
    } catch { /* frozen: leave it */ }
    return e;
  }
  function wrapAll(obj) {
    if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) wrapEntry(obj[k]);
    return obj;
  }
  let resolvers = window.chunkedPrefetchResolvers;
  try {
    Object.defineProperty(window, 'chunkedPrefetchResolvers', {
      configurable: true,
      get: () => wrapAll(resolvers),
      set: (v) => { resolvers = wrapAll(v); },
    });
  } catch { /* optional */ }

  const realFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await realFetch.apply(window, arguments);
    try {
      const url = typeof input === 'string' ? input : input?.url || String(input);
      if (!url.includes('/youtubei/v1/creator/') || !res.ok) return res;
      const ct = res.headers?.get?.('content-type') || '';
      if (ct && !/json|text/i.test(ct)) return res;
      const text = await res.clone().text();
      if (!text.includes(HUB_ON)) return res;
      ON.lastIndex = 0;
      if (!ON.test(text)) return res;
      markContent();
      const headers = typeof Headers !== 'undefined' && res.headers ? new Headers(res.headers) : res.headers;
      if (headers && typeof headers.delete === 'function') {
        headers.delete('content-encoding');
        headers.delete('content-length');
      }
      const out = new Response(text.replace(ON, '$1CREATOR_FEATURE_STATUS_DISABLED"'), { status: res.status, statusText: res.statusText, headers });
      Object.defineProperty(out, 'url', { value: res.url });
      return out;
    } catch { return res; }
  };

  try {
    const XP = XMLHttpRequest.prototype;
    const open = XP.open;
    XP.open = function (method, url) {
      try { this.ogHub = String(url).includes('/youtubei/v1/creator/'); } catch { /* optional */ }
      return open.apply(this, arguments);
    };
    const fix = (x, v) => {
      if (!x.ogHub || x.readyState !== 4) return v;
      if (typeof v === 'string') {
        if (!v.includes(HUB_ON)) return v;
        if (x.ogSrc === v) return x.ogOut;
        ON.lastIndex = 0;
        const out = v.replace(ON, '$1CREATOR_FEATURE_STATUS_DISABLED"');
        if (out !== v) markContent();
        x.ogSrc = v; x.ogOut = out;
        return out;
      }
      if (v && typeof v === 'object' && !(v instanceof ArrayBuffer) && !(typeof Blob !== 'undefined' && v instanceof Blob) && !(typeof Node !== 'undefined' && v instanceof Node) && !ArrayBuffer.isView(v)) {
        if (x.ogStripped !== v) { strip(v); x.ogStripped = v; }
      }
      return v;
    };
    for (const name of ['responseText', 'response']) {
      const d = Object.getOwnPropertyDescriptor(XP, name);
      if (!d || !d.get) continue;
      Object.defineProperty(XP, name, {
        configurable: true, enumerable: d.enumerable,
        get() { const v = d.get.call(this); try { return fix(this, v); } catch { return v; } },
      });
    }
  } catch { /* optional */ }

  let current = window.ytcfg;
  wrap(current);
  Object.defineProperty(window, 'ytcfg', {
    configurable: true,
    get: () => current,
    set: (v) => { current = v; wrap(v); },
  });
})();
