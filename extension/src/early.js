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
  // Any renamed variant of the content hub switch is caught too ("web_content_hub" included).
  // "analytics_hub" never matches: that one has to stay on.
  const FLAG_LIKE = /__enable_(?:web_)?content_hub(_|$)/;
  const SKIP = 'og.rebuilt.until';

  let skip = false;
  try { skip = Number(sessionStorage.getItem(SKIP) || 0) > Date.now(); } catch { /* optional */ }
  try { if (localStorage.getItem('og.off') === '1') skip = true; } catch { /* optional */ }
  if (document.documentElement?.dataset?.ogOff === '1') skip = true;
  if (skip) return;

  // Runs inside Studio's own ytcfg.set, so nothing here may ever throw into it.
  function patch(cfg) {
    try {
      const flags = cfg?.d?.()?.EXPERIMENT_FLAGS || cfg?.data_?.EXPERIMENT_FLAGS || cfg?.get?.('EXPERIMENT_FLAGS');
      if (!flags || typeof flags !== 'object') return;
      const like = Object.keys(flags).filter((k) => FLAG_LIKE.test(k));
      let done = 0;
      for (const k of new Set([...OTHERS, ...like])) {
        if (flags[k] !== true) continue;
        try {
          Object.defineProperty(flags, k, { configurable: true, enumerable: true, get: () => false, set: () => {} });
          done++;
        } catch { /* frozen flags: the feature fixes below still apply */ }
      }
      if (done) markContent();
    } catch { /* leave Studio's config as it is */ }
  }

  // Configs whose `set` could not be replaced (frozen): tried once, not on every read.
  const stuck = new WeakSet();
  function wrap(cfg) {
    if (!cfg || (typeof cfg !== 'object' && typeof cfg !== 'function') || stuck.has(cfg)) return;
    let set;
    try { set = cfg.set; } catch { return; }
    // No `set` yet: ytcfg was assigned empty and gets filled in later. The read hook below tries again.
    if (typeof set !== 'function' || set.ogWrapper) return;
    const wrapped = function (...a) { const r = set.apply(this, a); patch(cfg); return r; };
    wrapped.ogWrapper = true;
    try { cfg.set = wrapped; cfg.ogWrapped = true; } catch { /* frozen */ }
    let took = false;
    try { took = cfg.set === wrapped; } catch { /* treat as frozen */ }
    if (!took) stuck.add(cfg);
    patch(cfg);
  }

  // Watch a window property without taking it from whoever defined it first (Studio, or another
  // extension such as NexLev): their getter and setter keep running, ours only looks at the value.
  // Returns false, and changes nothing, when the property is locked.
  function hook(name, see) {
    let d;
    try { d = Object.getOwnPropertyDescriptor(window, name); } catch { return false; }
    if (d && !d.configurable) return false;
    const chained = Boolean(d && (d.get || d.set));
    let value;
    if (!chained) { try { value = d ? d.value : window[name]; } catch { /* starts empty */ } }
    const look = (v) => { try { see(v); } catch { /* never break the page's own read or write */ } };
    try {
      Object.defineProperty(window, name, {
        configurable: true, enumerable: d ? d.enumerable === true : false,
        get() { const v = chained ? (d.get ? d.get.call(window) : undefined) : value; look(v); return v; },
        set(v) { look(v); if (!chained) value = v; else if (d.set) d.set.call(window, v); },
      });
      return true;
    } catch { return false; }
  }

  // Flip contentHub* channel features to DISABLED (inline prefetch, fetch, and XHR).
  // Leave analyticsHub* alone so Studio loads hub_overview where main.js renders the classic UI.
  const FEATURE = /^contentHub\w*$/;
  const ON = /("contentHub\w*"\s*:\s*\{[^{}]*"status"\s*:\s*")CREATOR_FEATURE_STATUS_ENABLED"/g;
  const HUB_ON = 'CREATOR_FEATURE_STATUS_ENABLED';
  // A contentHub feature whose first inner thing is another object, e.g. {"meta":{...},"status":...}.
  const NESTED = /"contentHub\w*"\s*:\s*\{[^{}]*\{/;
  const NESTED_ON = /"contentHub\w*"[\s\S]{0,400}CREATOR_FEATURE_STATUS_ENABLED/;
  const XSSI = /^\)\]\}'\s*\n/;
  const JSON_CT = /^(?:application|text)\/json\b|\+json\b/i;
  function markContent() {
    if (document.documentElement) document.documentElement.dataset.ogContent = '1';
  }
  function strip(o, depth = 0, seen = new WeakSet()) {
    if (!o || typeof o !== 'object' || depth > 12 || seen.has(o) ||
      (typeof Node !== 'undefined' && o instanceof Node) ||
      o === window ||
      o instanceof ArrayBuffer ||
      (typeof Blob !== 'undefined' && o instanceof Blob) ||
      ArrayBuffer.isView(o)) return false;
    seen.add(o);
    let hit = false;
    let fs;
    try { fs = o.features; } catch { fs = null; }
    if (fs && typeof fs === 'object') {
      for (const k of Object.keys(fs)) {
        if (!FEATURE.test(k)) continue;
        try {
          const f = fs[k];
          if (f && f.status === HUB_ON) {
            f.status = 'CREATOR_FEATURE_STATUS_DISABLED';
            if (f.status === 'CREATOR_FEATURE_STATUS_DISABLED') { markContent(); hit = true; }
          }
        } catch { /* frozen or getter-only: skip without false positive */ }
      }
    }
    let keys;
    try { keys = Object.keys(o); } catch { keys = []; }
    for (const k of keys) {
      let val;
      try { val = o[k]; } catch { continue; }
      if (val && typeof val === 'object' && strip(val, depth + 1, seen)) hit = true;
    }
    return hit; // true when something was switched off
  }
  // Text of a response: the same fix. Returns the text itself when nothing was on.
  function fixText(text) {
    if (!text.includes(HUB_ON)) return text;
    ON.lastIndex = 0;
    let out = text.replace(ON, '$1CREATOR_FEATURE_STATUS_DISABLED"');
    // The pattern can't see a status that sits after a nested object. Read those as JSON instead.
    if (out.includes(HUB_ON) && NESTED.test(out) && NESTED_ON.test(out)) {
      try {
        const prefix = (XSSI.exec(out) || [''])[0];
        const obj = JSON.parse(prefix ? out.slice(prefix.length) : out);
        if (strip(obj)) out = prefix + JSON.stringify(obj);
      } catch { /* not JSON after all: keep what the pattern did */ }
    }
    if (out !== text) markContent();
    return out;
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
  // Locked by someone else: wrap what is there now and leave the property alone.
  if (!hook('chunkedPrefetchResolvers', wrapAll)) { try { wrapAll(window.chunkedPrefetchResolvers); } catch { /* optional */ } }

  const realFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await realFetch.apply(window, arguments);
    const sig = init?.signal || (input && typeof input === 'object' ? input.signal : null);
    try {
      const url = typeof input === 'string' ? input : input?.url || String(input);
      if (!url.includes('/youtubei/v1/creator/') || !res.ok) return res;
      // Plain JSON only: reading a stream (ndjson, event-stream) would hold the page's response until it ends.
      const ct = res.headers?.get?.('content-type') || '';
      if (!JSON_CT.test(ct.trim())) return res;
      const text = await res.clone().text();
      const fixed = fixText(text);
      if (fixed === text) return res;
      const headers = typeof Headers !== 'undefined' && res.headers ? new Headers(res.headers) : res.headers;
      if (headers && typeof headers.delete === 'function') {
        headers.delete('content-encoding');
        headers.delete('content-length');
      }
      const out = new Response(fixed, { status: res.status, statusText: res.statusText, headers });
      Object.defineProperty(out, 'url', { value: res.url });
      return out;
    } catch (e) {
      if (sig?.aborted || e?.name === 'AbortError') throw e;
      return res;
    }
  };

  try {
    const XP = XMLHttpRequest.prototype;
    const xhrState = new WeakMap();
    const open = XP.open;
    XP.open = function (method, url) {
      const st = { hub: false, src: undefined, out: undefined, stripped: undefined };
      xhrState.set(this, st);
      try { st.hub = String(url).includes('/youtubei/v1/creator/'); } catch { /* leave false */ }
      return open.apply(this, arguments);
    };
    const fix = (x, v) => {
      const st = xhrState.get(x);
      if (!st?.hub || x.readyState !== 4) return v;
      if (x.status && (x.status < 200 || x.status >= 300)) return v;
      if (typeof v === 'string') {
        if (!v.includes(HUB_ON)) return v;
        let ct = '';
        try { ct = x.getResponseHeader?.('content-type') || ''; } catch { ct = ''; }
        if (ct && !JSON_CT.test(ct.trim())) return v;
        if (st.src === v) return st.out;
        const out = fixText(v);
        st.src = v; st.out = out;
        return out;
      }
      if (v && typeof v === 'object' && !(v instanceof ArrayBuffer) && !(typeof Blob !== 'undefined' && v instanceof Blob) && !(typeof Node !== 'undefined' && v instanceof Node) && !ArrayBuffer.isView(v)) {
        if (st.stripped !== v) { strip(v); st.stripped = v; }
      }
      return v;
    };
    for (const name of ['responseText', 'response']) {
      try {
        const d = Object.getOwnPropertyDescriptor(XP, name);
        if (!d || !d.get) continue;
        Object.defineProperty(XP, name, {
          configurable: true, enumerable: d.enumerable,
          get() { const v = d.get.call(this); try { return fix(this, v); } catch { return v; } },
        });
      } catch { /* keep hooking the other property */ }
    }
  } catch { /* optional */ }

  // Looked at on every write and every read: Studio can assign an empty ytcfg and add `set` afterwards.
  try { wrap(window.ytcfg); } catch { /* optional */ }
  hook('ytcfg', wrap);
})();
