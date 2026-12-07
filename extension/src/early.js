// OG Studio: runs before Studio starts. Turns off the flags that swap the old Channel
// analytics and Channel content pages for the new ones, so Studio's own old pages load.
// If this ever stops working, main.js rebuilds the old page instead.
(() => {
  const FLAG = 'WebFEAllStudioByChannel__enable_analytics_hub_web';
  const OTHERS = [
    'WebFEAllStudioByChannel__enable_content_hub_web',
    'WebFEAllStudioByChannel__enable_content_hub_web_oac',
    'WebFEAllStudioByChannel__enable_content_hub_drafts_shelf',
  ];
  // Any renamed variant of the same switches (YouTube has renamed them before) is caught too.
  const FLAG_LIKE = /__enable_(analytics|content)_hub(_|$)/;
  const SKIP = 'og.rebuilt.until';
  const HUB = /^(\/channel\/[^/]+\/analytics\/)hub_[^/]*\/?(explore)?\/?$/;

  let skip = false;
  try { skip = Number(sessionStorage.getItem(SKIP) || 0) > Date.now() || localStorage.getItem('og.mode') === 'rebuilt'; } catch { /* optional */ }
  if (skip) return;

  function patch(cfg) {
    const flags = cfg?.d?.()?.EXPERIMENT_FLAGS;
    if (!flags) return;
    const off = (k) => Object.defineProperty(flags, k, { value: false, writable: false, configurable: true, enumerable: true });
    const like = Object.keys(flags).filter((k) => FLAG_LIKE.test(k) && flags[k] === true);
    const content = [...new Set([...OTHERS, ...like])].filter((k) => k !== FLAG && !/analytics_hub/.test(k) && flags[k] === true);
    content.forEach(off);
    if (content.length) document.documentElement.dataset.ogContent = '1';
    const analytics = like.filter((k) => /analytics_hub/.test(k));
    if (flags[FLAG] === true) analytics.push(FLAG);
    if (!analytics.length) return;
    analytics.forEach(off);
    document.documentElement.dataset.ogNative = '1';
    const m = location.pathname.match(HUB);
    if (m) history.replaceState(history.state, '', `${m[1]}tab-overview/period-default${m[2] ? '/explore' : ''}${location.search}`);
  }

  function wrap(cfg) {
    if (!cfg || typeof cfg.set !== 'function' || cfg.ogWrapped) return;
    const set = cfg.set;
    cfg.set = function (...a) { const r = set.apply(this, a); patch(cfg); return r; };
    cfg.ogWrapped = true;
    patch(cfg);
  }

  // Dec 2026: Studio no longer reads the flag above. It sends channels to the new page when the
  // channel's "analyticsHubEligible" feature is ENABLED. The feature arrives in two places: inline
  // in the first page load (chunkedPrefetchResolvers) and from creator/get_creator_channels.
  // Mark it DISABLED in both so Studio routes to its own old Analytics page.
  // Matched by shape (analyticsHub*, contentHub*), not one exact name, so a rename still gets caught.
  const FEATURE = /^(analytics|content)Hub\w*$/;
  const ON = /("(?:analytics|content)Hub\w*"\s*:\s*\{\s*"status"\s*:\s*")CREATOR_FEATURE_STATUS_ENABLED"/g;
  const HUB_ON = 'CREATOR_FEATURE_STATUS_ENABLED';
  function native() {
    const d = document.documentElement.dataset;
    if (d.ogNative === '1') return;
    d.ogNative = '1';
    const m = location.pathname.match(HUB);
    if (m) history.replaceState(history.state, '', `${m[1]}tab-overview/period-default${m[2] ? '/explore' : ''}${location.search}`);
  }
  function strip(o, depth = 0) {
    if (!o || typeof o !== 'object' || depth > 8) return;
    const fs = o.features;
    if (fs && typeof fs === 'object') {
      for (const k of Object.keys(fs)) {
        const f = fs[k];
        if (FEATURE.test(k) && f && f.status === HUB_ON) { f.status = 'CREATOR_FEATURE_STATUS_DISABLED'; native(); }
      }
    }
    for (const k in o) if (o[k] && typeof o[k] === 'object') strip(o[k], depth + 1);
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
  // Studio fills this object from the page's own scripts, sometimes through a local alias, so
  // wrap its entries every time the page reads it (the inline data calls
  // window.chunkedPrefetchResolvers['id-N'].resolve(...)).
  function wrapAll(obj) {
    if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) wrapEntry(obj[k]);
    return obj;
  }
  let resolvers = window.chunkedPrefetchResolvers;
  try {
    Object.defineProperty(window, 'chunkedPrefetchResolvers', {
      configurable: true,
      get: () => wrapAll(resolvers),
      set: (v) => { resolvers = v; },
    });
  } catch { /* optional */ }

  const realFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await realFetch.apply(window, arguments);
    try {
      const url = typeof input === 'string' ? input : input?.url || String(input);
      if (!url.includes('/youtubei/v1/creator/') || !res.ok) return res;
      const text = await res.clone().text();
      if (!text.includes(HUB_ON)) return res;
      ON.lastIndex = 0;
      if (!ON.test(text)) return res;
      native();
      const out = new Response(text.replace(ON, '$1CREATOR_FEATURE_STATUS_DISABLED"'), { status: res.status, statusText: res.statusText, headers: res.headers });
      Object.defineProperty(out, 'url', { value: res.url });
      return out;
    } catch { return res; }
  };

  // Studio also loads get_creator_channels over XMLHttpRequest (e.g. after the Content page), so
  // the same rewrite has to happen there or the switch flips back on mid-session.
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
        if (out !== v) native();
        x.ogSrc = v; x.ogOut = out;
        return out;
      }
      if (v && typeof v === 'object' && !(v instanceof ArrayBuffer) && !(v instanceof Blob)) strip(v);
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
