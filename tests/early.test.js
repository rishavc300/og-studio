// Run with: node tests/early.test.js
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(require('path').join(__dirname, '../extension/src/early.js'), 'utf8');
const K = 'WebFEAllStudioByChannel__enable_analytics_hub_web', C = 'WebFEAllStudioByChannel__enable_content_hub_web';
const W = 'WebFEAllStudioByChannel__enable_web_content_hub_page_navigation_chips';
const URL_CH = 'https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json';
const GLOBALS = { Date, Number, String, Object, WeakSet, ArrayBuffer, Headers, Response, Promise };

// A directive only counts at the top of a function body, so strict writes get their own function.
function strictSet(obj, key, value) {
  'use strict';
  obj[key] = value;
}

function run(flags, { path = '/channel/X/analytics/hub_overview', pre = false, skip = null, mode = null, form = 'obj', replaceFlags = false, search = '', strictMutate = false } = {}) {
  const replaced = []; const win = {}; const ds = {};
  const ctx = {
    window: win, location: { pathname: path, search }, history: { state: null, replaceState: (a, b, u) => replaced.push(u) },
    document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => skip }, localStorage: { getItem: (k) => (k === 'og.mode' ? mode : null) },
    ...GLOBALS,
  };
  const mk = () => { const data = {}; return { d() { return data; }, data_: data, get(k) { return data[k]; }, set(...a) { if (a.length > 1) data[a[0]] = a[1]; else Object.assign(data, a[0]); } }; };
  if (pre) win.ytcfg = mk();
  vm.runInNewContext(code, ctx);
  if (!pre) win.ytcfg = mk();
  let setThrew = false;
  try {
    if (form === 'obj') win.ytcfg.set({ EXPERIMENT_FLAGS: flags }); else win.ytcfg.set('EXPERIMENT_FLAGS', flags);
  } catch { setThrew = true; }
  if (replaceFlags) win.ytcfg.set({ EXPERIMENT_FLAGS: { ...flags, [C]: true } });
  const f = win.ytcfg.d().EXPERIMENT_FLAGS;
  let mutatedOk = true;
  if (strictMutate) {
    try { strictSet(f, C, true); } catch { mutatedOk = false; }
  }
  return { hub: f[K], content: f[C], web: f[W], ds, replaced, mutatedOk, setThrew, stored: f === flags };
}

// A config like Studio's. `bare` gives the empty object Studio can assign first; fill() adds the rest.
function config(bare = false) {
  const data = {};
  const full = { d() { return data; }, data_: data, get(k) { return data[k]; }, set(...a) { if (a.length > 1) data[a[0]] = a[1]; else Object.assign(data, a[0]); } };
  if (!bare) return full;
  const cfg = {};
  cfg.fill = () => { Object.assign(cfg, full); delete cfg.fill; };
  return cfg;
}
function context(win, ds, extra = {}) {
  return {
    window: win, location: { pathname: '/channel/X/analytics/hub_overview', search: '' }, history: { state: null, replaceState: () => {} },
    document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => null }, localStorage: { getItem: () => null },
    ...GLOBALS, ...extra,
  };
}

// Someone (Studio, or another extension) defined an accessor on the property before OG Studio ran.
function chained(name, configurable = true) {
  const win = {}, ds = {}, log = { gets: 0, sets: [] };
  let held;
  const desc = { configurable, enumerable: true, get() { log.gets++; return held; }, set(v) { log.sets.push(v); held = v; } };
  Object.defineProperty(win, name, desc);
  let threw = false;
  try { vm.runInNewContext(code, context(win, ds)); } catch { threw = true; }
  const now = Object.getOwnPropertyDescriptor(win, name);
  const out = { threw, sameGetter: now.get === desc.get, sameSetter: now.set === desc.set, ds };
  if (name === 'ytcfg') {
    const cfg = config();
    win.ytcfg = cfg;
    const before = log.gets;
    out.theirSetterRan = log.sets[0] === cfg;
    out.readsTheirValue = win.ytcfg === cfg && log.gets > before;
    win.ytcfg.set({ EXPERIMENT_FLAGS: { [C]: true, [K]: true } });
    out.content = cfg.d().EXPERIMENT_FLAGS[C]; out.hub = cfg.d().EXPERIMENT_FLAGS[K];
  } else {
    let got;
    const table = { 'id-0': { resolve: (v) => { got = v; } } };
    win.chunkedPrefetchResolvers = table;
    const before = log.gets;
    out.theirSetterRan = log.sets[0] === table;
    const read = win.chunkedPrefetchResolvers;
    out.readsTheirValue = read === table && log.gets > before;
    read['id-0'].resolve({ features: { contentHubEligible: { status: 'CREATOR_FEATURE_STATUS_ENABLED' }, analyticsHubEligible: { status: 'CREATOR_FEATURE_STATUS_ENABLED' } } });
    out.content = got.features.contentHubEligible.status; out.hub = got.features.analyticsHubEligible.status;
  }
  return out;
}

// Studio assigns ytcfg before the object has a `set` function, then adds it.
function lateSet() {
  const win = {}, ds = {};
  vm.runInNewContext(code, context(win, ds));
  const cfg = config(true);
  win.ytcfg = cfg;
  cfg.fill();
  win.ytcfg.set({ EXPERIMENT_FLAGS: { [C]: true, [K]: true } });
  const f = cfg.d().EXPERIMENT_FLAGS;
  return { content: f[C], hub: f[K], ds };
}

// One fetch through OG Studio's wrapper. `input` makes the request (string, Request or URL).
async function fetchOnce({ input = URL_CH, body, contentType = 'application/json', fake = false } = {}) {
  const ds = {}; let cloned = 0;
  const real = fake
    ? { ok: true, status: 200, headers: new Headers({ 'content-type': contentType }), clone() { cloned++; return { text: async () => body }; }, text: async () => body }
    : null;
  const win = { fetch: async () => real || new Response(body, { status: 200, headers: { 'content-type': contentType } }) };
  vm.runInNewContext(code, context(win, ds));
  const res = await win.fetch(input);
  return { text: await res.text(), same: res === real, cloned, ds };
}

let failed = 0, total = 0;
const t = (n, r, ok) => { total++; let pass = false; try { pass = Boolean(ok(r)); } catch { /* a check that throws is a failure */ } if (!pass) failed++; console.log(pass ? 'PASS' : 'FAIL', n, JSON.stringify(r)); };

t('new channel: content disabled, analytics left on hub_overview', run({ [K]: true, [C]: true }), (r) => r.hub === true && r.content === false && r.ds.ogContent === '1' && !r.ds.ogNative && !r.replaced.length);
t('old channel (no flags)', run({ other: true }), (r) => r.hub === undefined && r.content === undefined && !r.ds.ogContent && !r.replaced.length);
t('content flag present but false', run({ [C]: false }), (r) => r.content === false && !r.ds.ogContent);
t('ytcfg before script', run({ [C]: true }, { pre: true }), (r) => r.content === false && r.ds.ogContent === '1');
t('key,value set', run({ [C]: true }, { form: 'kv' }), (r) => r.content === false && r.ds.ogContent === '1');
t('flags replaced later', run({ [C]: true }, { replaceFlags: true }), (r) => r.content === false);
t('stood down', run({ [C]: true }, { skip: String(Date.now() + 9e5) }), (r) => r.content === true && !r.ds.ogContent);
t('stand-down expired', run({ [C]: true }, { skip: String(Date.now() - 5) }), (r) => r.content === false && r.ds.ogContent === '1');
t('og.mode=rebuilt does not disable content patching', run({ [C]: true }, { mode: 'rebuilt' }), (r) => r.content === false && r.ds.ogContent === '1');
t('strict-mode reassignment does not throw and stays false', run({ [C]: true }, { strictMutate: true }), (r) => r.mutatedOk && r.content === false);
t('renamed content flag still caught', run({ WebFEAllStudioByChannel__enable_content_hub_web_v3: true }), (r) => r.ds.ogContent === '1' && !r.ds.ogNative);
t('renamed analytics flag left alone', run({ [K + '_v2']: true }), (r) => !r.ds.ogNative && !r.replaced.length);
t('web_content_hub flag caught, analytics_hub untouched', run({ [W]: true, [K]: true }), (r) => r.web === false && r.hub === true && r.ds.ogContent === '1');
t('frozen flags do not throw into ytcfg.set', run(Object.freeze({ [C]: true, [K]: true })), (r) => !r.setThrew && r.stored && r.hub === true && !r.ds.ogContent);
t('existing ytcfg accessor is chained, not replaced', chained('ytcfg'), (r) => !r.threw && r.theirSetterRan && r.readsTheirValue && r.content === false && r.hub === true && r.ds.ogContent === '1');
t('existing chunkedPrefetchResolvers accessor is chained, not replaced', chained('chunkedPrefetchResolvers'), (r) => !r.threw && r.theirSetterRan && r.readsTheirValue && r.content === 'CREATOR_FEATURE_STATUS_DISABLED' && r.hub === 'CREATOR_FEATURE_STATUS_ENABLED');
t('locked ytcfg accessor is left exactly as it was', chained('ytcfg', false), (r) => !r.threw && r.sameGetter && r.sameSetter && r.theirSetterRan && r.readsTheirValue);
t('locked chunkedPrefetchResolvers accessor is left exactly as it was', chained('chunkedPrefetchResolvers', false), (r) => !r.threw && r.sameGetter && r.sameSetter && r.theirSetterRan && r.readsTheirValue);
t('ytcfg assigned before set exists', lateSet(), (r) => r.content === false && r.hub === true && r.ds.ogContent === '1');

// contentHub* channel features are disabled while analyticsHub* stays enabled so hub_overview loads.
async function feat({ alias = true, lateResolve = true, skip = null, path = '/channel/X/videos/upload', body = null, prefillAlias = false, contentType = 'application/json', extraHeaders = {} } = {}) {
  const ds = {};
  const payload = body || '{"channels":[{"features":{"contentHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
  const hdrs = { 'content-type': contentType, ...extraHeaders };
  const win = { fetch: async () => new Response(payload, { status: 200, headers: hdrs }) };
  const ctx = {
    window: win, location: { pathname: path, search: '' }, history: { state: null, replaceState: () => {} },
    document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => skip }, localStorage: { getItem: () => null },
    ...GLOBALS,
  };
  vm.runInNewContext(code, ctx);
  let got;
  if (prefillAlias) {
    const pre = { 'id-0': { resolve: (v) => { got = v; } } };
    win.chunkedPrefetchResolvers = pre;
    pre['id-0'].resolve({ features: { contentHubEligible: { status: 'CREATOR_FEATURE_STATUS_ENABLED' }, analyticsHubEligible: { status: 'CREATOR_FEATURE_STATUS_ENABLED' } } });
  } else {
    const o = alias ? (win.chunkedPrefetchResolvers = Object.create(null)) : (win.chunkedPrefetchResolvers = {});
    const e = {};
    (alias ? o : win.chunkedPrefetchResolvers)['id-0'] = e;
    if (lateResolve) new Promise((res) => { e.resolve = (v) => { got = v; res(v); }; });
    else e.resolve = (v) => { got = v; };
    win.chunkedPrefetchResolvers['id-0'].resolve({ features: { contentHubEligible: { status: 'CREATOR_FEATURE_STATUS_ENABLED' }, analyticsHubEligible: { status: 'CREATOR_FEATURE_STATUS_ENABLED' } } });
  }
  const fRes = await win.fetch('https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json');
  const otherRes = await win.fetch('https://studio.youtube.com/youtubei/v1/other');
  const fText = await fRes.text();
  const otherText = await otherRes.text();
  return {
    inlineContent: got.features.contentHubEligible.status,
    inlineAnalytics: got.features.analyticsHubEligible.status,
    fText,
    otherText,
    contentEncoding: fRes.headers.get('content-encoding'),
    contentLength: fRes.headers.get('content-length'),
    ds,
  };
}

function xhrRun({ responseType = '', url = URL_CH, skip = null, body = null, objOverride = null, readyState = 4, raw = false } = {}) {
  const ds = {};
  const payload = body || '{"channels":[{"features":{"contentHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
  class X { open(m, u) { this.u = u; } send() { this.readyState = readyState; this._t = payload; } }
  Object.defineProperty(X.prototype, 'responseText', { configurable: true, get() { return this._t; } });
  Object.defineProperty(X.prototype, 'response', { configurable: true, get() { return objOverride !== null ? objOverride : (this.responseType === 'json' ? JSON.parse(this._t) : this._t); } });
  class FakeNode {}
  const ctx = {
    window: {}, XMLHttpRequest: X, Blob, Node: FakeNode, location: { pathname: '/channel/X/videos/upload', search: '' },
    history: { state: null, replaceState: () => {} }, document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => skip }, localStorage: { getItem: () => null },
    ...GLOBALS,
  };
  vm.runInNewContext(code, ctx);
  const x = new X(); x.responseType = responseType; x.open('POST', url); x.send();
  if (objOverride !== null) return { got: x.response, ds };
  if (raw) return { text: x.responseText, response: x.response, ds };
  const r = responseType === 'json' ? x.response : JSON.parse(x.response);
  const t = JSON.parse(x.responseText);
  return {
    content: r.channels[0].features.contentHubEligible.status,
    analytics: r.channels[0].features.analyticsHubEligible.status,
    textContent: t.channels[0].features.contentHubEligible.status,
    ds,
  };
}

async function renamed() {
  const ds = {};
  const body = '{"features":{"contentHubEligibleV2":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"channelShoppingHub":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}';
  const win = { fetch: async () => new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }) };
  const ctx = {
    window: win, location: { pathname: '/channel/X/videos', search: '' }, history: { state: null, replaceState: () => {} },
    document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => null }, localStorage: { getItem: () => null },
    ...GLOBALS,
  };
  vm.runInNewContext(code, ctx);
  const f = await (await win.fetch('https://studio.youtube.com/youtubei/v1/creator/get_channel_dashboard')).json();
  win.chunkedPrefetchResolvers = { 'id-1': { resolve: (v) => v } };
  const inl = win.chunkedPrefetchResolvers['id-1'].resolve(JSON.parse(body));
  return { fetched: f.features.contentHubEligibleV2.status, shop: f.features.channelShoppingHub.status, inline: inl.features.contentHubEligibleV2.status, inlineShop: inl.features.channelShoppingHub.status, ds };
}

(async () => {
  const D = 'CREATOR_FEATURE_STATUS_DISABLED', E = 'CREATOR_FEATURE_STATUS_ENABLED';
  const f1 = await feat();
  const f1j = JSON.parse(f1.fText), f1o = JSON.parse(f1.otherText);
  t('feature: alias + late resolve', f1, (r) => r.inlineContent === D && f1j.channels[0].features.contentHubEligible.status === D && r.inlineAnalytics === E && f1j.channels[0].features.analyticsHubEligible.status === E && f1o.channels[0].features.contentHubEligible.status === E && r.ds.ogContent === '1');
  const f2 = await feat({ alias: false, lateResolve: false });
  t('feature: plain object, resolve set first', f2, (r) => r.inlineContent === D && r.inlineAnalytics === E);
  const f3 = await feat({ skip: String(Date.now() + 9e5) });
  t('feature: stood down leaves data alone', f3, (r) => r.inlineContent === E && JSON.parse(r.fText).channels[0].features.contentHubEligible.status === E);
  const f4 = await feat({ prefillAlias: true });
  t('feature: prefilled resolver wrapped on setter', f4, (r) => r.inlineContent === D && r.inlineAnalytics === E);
  const f5 = await feat({ body: '{"features":{"contentHubEligible":{"reason":"rollout","status":"CREATOR_FEATURE_STATUS_ENABLED"}}}', extraHeaders: { 'content-encoding': 'br', 'content-length': '99' } });
  t('fetch: reordered key caught & encoding/length stripped', f5, (r) => JSON.parse(r.fText).features.contentHubEligible.status === D && r.contentEncoding === null && r.contentLength === null);
  const f6 = await feat({ contentType: 'image/png' });
  t('fetch: image content-type skipped', f6, (r) => JSON.parse(r.fText).channels[0].features.contentHubEligible.status === E);
  const ON_BODY = '{"features":{"contentHubEligible":{"status":"' + E + '"},"analyticsHubEligible":{"status":"' + E + '"}}}';
  const NESTED_BODY = '{"features":{"contentHubEligible":{"meta":{"a":1},"status":"' + E + '"},"analyticsHubEligible":{"meta":{"a":1},"status":"' + E + '"}}}';
  const feats = (text) => JSON.parse(text).features;
  t('fetch: text/event-stream skipped without reading the body', await fetchOnce({ body: ON_BODY, contentType: 'text/event-stream', fake: true }), (r) => r.same && r.cloned === 0 && feats(r.text).contentHubEligible.status === E && !r.ds.ogContent);
  t('fetch: text/plain skipped', await fetchOnce({ body: ON_BODY, contentType: 'text/plain' }), (r) => feats(r.text).contentHubEligible.status === E && !r.ds.ogContent);
  t('fetch: nested object before "status" caught by parse fallback', await fetchOnce({ body: NESTED_BODY }), (r) => feats(r.text).contentHubEligible.status === D && feats(r.text).analyticsHubEligible.status === E && feats(r.text).contentHubEligible.meta.a === 1 && r.ds.ogContent === '1');
  t('fetch: nested object with content already off is returned unchanged', await fetchOnce({ body: NESTED_BODY.replace(E, D), fake: true }), (r) => r.same && !r.ds.ogContent);
  t('fetch: Request input', await fetchOnce({ input: new Request(URL_CH, { method: 'POST' }), body: ON_BODY }), (r) => feats(r.text).contentHubEligible.status === D && feats(r.text).analyticsHubEligible.status === E);
  t('fetch: URL input', await fetchOnce({ input: new URL(URL_CH), body: ON_BODY }), (r) => feats(r.text).contentHubEligible.status === D && feats(r.text).analyticsHubEligible.status === E);
  t('fetch: Request for another path untouched', await fetchOnce({ input: new Request('https://studio.youtube.com/youtubei/v1/other'), body: ON_BODY, fake: true }), (r) => r.same && r.cloned === 0);
  t('xhr: text response', xhrRun(), (r) => r.content === D && r.textContent === D && r.analytics === E && r.ds.ogContent === '1');
  t('xhr: json response', xhrRun({ responseType: 'json' }), (r) => r.content === D && r.analytics === E);
  t('xhr: reordered key caught', xhrRun({ body: '{"channels":[{"features":{"contentHubEligible":{"reason":"x","status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}' }), (r) => r.content === D && r.analytics === E);
  const cyc = { features: { contentHubEligible: { status: E } } }; cyc.self = cyc;
  const cycRes = xhrRun({ responseType: 'json', objOverride: cyc });
  t('xhr: cyclic object safe', { status: cycRes.got.features.contentHubEligible.status, ds: cycRes.ds }, (r) => r.status === D);
  t('xhr: nested object before "status" caught', xhrRun({ raw: true, body: NESTED_BODY }), (r) => feats(r.text).contentHubEligible.status === D && feats(r.text).analyticsHubEligible.status === E && r.ds.ogContent === '1');
  const buf = new ArrayBuffer(8), blob = new Blob([ON_BODY]), view = new Uint8Array(4);
  t('xhr: arraybuffer response untouched', { same: xhrRun({ responseType: 'arraybuffer', objOverride: buf }).got === buf }, (r) => r.same);
  t('xhr: blob response untouched', { same: xhrRun({ responseType: 'blob', objOverride: blob }).got === blob }, (r) => r.same);
  t('xhr: typed array response untouched', { same: xhrRun({ objOverride: view }).got === view }, (r) => r.same);
  t('xhr: readyState 3 (still loading) untouched', xhrRun({ raw: true, readyState: 3, body: ON_BODY }), (r) => r.text === ON_BODY && r.response === ON_BODY && !r.ds.ogContent);
  t('xhr: other url untouched', xhrRun({ url: 'https://studio.youtube.com/youtubei/v1/other' }), (r) => r.content === E && r.textContent === E);
  t('xhr: stood down leaves data alone', xhrRun({ skip: String(Date.now() + 9e5) }), (r) => r.content === E);
  t('renamed content feature caught, shopping hub left on', await renamed(), (r) => r.fetched === D && r.inline === D && r.shop === E && r.inlineShop === E && r.ds.ogContent === '1');

  // v1.2.2 regression tests: XSSI prefix, frozen feature, XHR reuse, ndjson stream, AbortError, null documentElement, bg.js reload regexes.
  {
    const xssiBody = `)]}'\n` + NESTED_BODY;
    const fx = await feat({ body: xssiBody });
    t('fetch: XSSI prefix + nested contentHub caught', { fText: fx.fText, ds: fx.ds }, (r) => {
      if (!r.fText.startsWith(")]}'\n")) return false;
      const fs = JSON.parse(r.fText.slice(5)).features;
      return fs.contentHubEligible.status === D && fs.analyticsHubEligible.status === E && r.ds.ogContent === '1';
    });
  }
  {
    const frozenFeat = Object.freeze({ status: E });
    const payload = { features: { contentHubEligible: frozenFeat } };
    const ds = {};
    const resolvers = {};
    const sandbox = {
      window: {}, document: { documentElement: { dataset: ds } }, sessionStorage: { getItem: () => null },
      chunkedPrefetchResolvers: resolvers, WeakSet, Object, JSON, RegExp, String, Error, Headers, Response, URL,
      fetch: async () => new Response(ON_BODY, { status: 200, headers: { 'content-type': 'application/json' } }),
      XMLHttpRequest: function () {},
    };
    sandbox.window = sandbox;
    vm.runInNewContext(code, sandbox);
    let seen = null;
    resolvers['k'] = { resolve: (v) => { seen = v; } };
    resolvers['k'].resolve(payload);
    t('strip: frozen contentHub does not falsely mark ogContent', { status: seen.features.contentHubEligible.status, ds }, (r) => r.status === E && !r.ds.ogContent);
  }
  {
    let opened = null;
    function X() { this.readyState = 4; this.status = 200; this._body = ON_BODY; this._ct = 'application/json'; }
    X.prototype.open = function (m, u) { opened = u; };
    X.prototype.getResponseHeader = function (k) { return String(k).toLowerCase() === 'content-type' ? this._ct : null; };
    Object.defineProperty(X.prototype, 'responseText', { configurable: true, enumerable: true, get() { return this._body; } });
    Object.defineProperty(X.prototype, 'response', { configurable: true, enumerable: true, get() { return this._body; } });
    const ds = {};
    const sandbox = {
      window: {}, document: { documentElement: { dataset: ds } }, sessionStorage: { getItem: () => null },
      XMLHttpRequest: X, WeakMap, WeakSet, Object, JSON, RegExp, String, Error,
      fetch: async () => ({ ok: false }),
    };
    sandbox.window = sandbox;
    vm.runInNewContext(code, sandbox);
    const x = new X();
    x.open('POST', 'https://studio.youtube.com/youtubei/v1/creator/get_creator_channels');
    const first = JSON.parse(x.responseText).features.contentHubEligible.status;
    x.open('POST', 'https://studio.youtube.com/youtubei/v1/other');
    const second = JSON.parse(x.responseText).features.contentHubEligible.status;
    t('xhr: reused XHR clears stale creator flag', { first, second, ds }, (r) => r.first === D && r.second === E && r.ds.ogContent === '1');
  }
  {
    let cloned = 0;
    const rawRes = {
      ok: true, status: 200, statusText: 'OK', url: 'https://studio.youtube.com/youtubei/v1/creator/stream',
      headers: new Headers({ 'content-type': 'application/x-ndjson' }),
      clone() { cloned++; return { text: async () => ON_BODY }; },
      text: async () => ON_BODY,
    };
    const ds = {};
    const sandbox = {
      window: {}, document: { documentElement: { dataset: ds } }, sessionStorage: { getItem: () => null },
      WeakMap, WeakSet, Object, JSON, RegExp, String, Error, Headers, Response,
      fetch: async () => rawRes, XMLHttpRequest: function () {},
    };
    sandbox.window = sandbox;
    vm.runInNewContext(code, sandbox);
    const got = await sandbox.fetch(rawRes.url);
    t('fetch: application/x-ndjson skipped without cloning', { same: got === rawRes, cloned, ds }, (r) => r.same && r.cloned === 0 && !r.ds.ogContent);
  }
  {
    const ac = new AbortController();
    const rawRes = {
      ok: true, status: 200, statusText: 'OK', url: 'https://studio.youtube.com/youtubei/v1/creator/get_creator_channels',
      headers: new Headers({ 'content-type': 'application/json' }),
      clone() { return { text: async () => { ac.abort(); const e = new Error('aborted'); e.name = 'AbortError'; throw e; } }; },
    };
    const sandbox = {
      window: {}, document: { documentElement: { dataset: {} } }, sessionStorage: { getItem: () => null },
      WeakMap, WeakSet, Object, JSON, RegExp, String, Error, Headers, Response,
      fetch: async () => rawRes, XMLHttpRequest: function () {},
    };
    sandbox.window = sandbox;
    vm.runInNewContext(code, sandbox);
    let threwAbort = false;
    try { await sandbox.fetch(rawRes.url, { signal: ac.signal }); } catch (e) { threwAbort = e?.name === 'AbortError'; }
    t('fetch: AbortError is rethrown, not swallowed', { threwAbort }, (r) => r.threwAbort);
  }
  {
    const sandbox = {
      window: {}, document: { documentElement: null }, sessionStorage: { getItem: () => null },
      WeakMap, WeakSet, Object, JSON, RegExp, String, Error, Headers, Response,
      fetch: async () => new Response(ON_BODY, { status: 200, headers: { 'content-type': 'application/json' } }),
      XMLHttpRequest: function () {},
    };
    sandbox.window = sandbox;
    vm.runInNewContext(code, sandbox);
    const got = await sandbox.fetch('https://studio.youtube.com/youtubei/v1/creator/get_creator_channels');
    const parsed = JSON.parse(await got.text());
    t('fetch: null documentElement does not prevent patching', parsed.features.contentHubEligible.status, (s) => s === D);
  }
  {
    const bgSrc = fs.readFileSync(require('path').join(__dirname, '..', 'extension', 'src', 'bg.js'), 'utf8');
    const reloaded = [];
    const tabsList = [
      { id: 1, url: 'https://studio.youtube.com/channel/UC1/videos/upload?next=/analytics' },
      { id: 2, url: 'https://studio.youtube.com/video/abc/edit#analytics' },
      { id: 3, url: 'https://studio.youtube.com/channel/UC1/analytics/tab-overview/period-4_weeks/explore' },
      { id: 4, url: 'https://studio.youtube.com/channel/UC1/analytics/hub_overview' },
      { id: 5, url: 'https://studio.youtube.com/channel/UC1/videos' },
      { id: 6, url: 'https://studio.youtube.com/video/abc/analytics/hub_reach' },
      { id: 7, url: 'https://studio.youtube.com/channel/UC1/videos?d=ud' },
      { id: 8, url: 'https://studio.youtube.com/' },
    ];
    let onInstalledCb = null, onMessageCb = null, badgeText = '', badgeColor = '';
    const cacheMap = new Map();
    const sent = [];
    const cachesMock = {
      open: async () => ({
        match: async (u) => (cacheMap.has(u) ? { text: async () => cacheMap.get(u) } : undefined),
        put: async (u, r) => { cacheMap.set(u, await r.text()); },
      }),
    };
    const chrome = {
      permissions: { contains: async () => true, onAdded: { addListener() {} }, onRemoved: { addListener() {} } },
      action: {
        setBadgeText: async ({ text }) => { badgeText = text; },
        setBadgeBackgroundColor: async ({ color }) => { badgeColor = color; },
        setTitle: async () => {},
      },
      runtime: {
        onInstalled: { addListener: (fn) => { onInstalledCb = fn; } },
        onStartup: { addListener() {} },
        onMessage: { addListener: (fn) => { onMessageCb = fn; } },
        sendMessage: async () => {},
        getURL: (p) => p,
      },
      tabs: {
        query: async () => tabsList,
        reload: async (id) => { reloaded.push(id); },
        sendMessage: async (id, msg) => { sent.push({ id, msg }); },
        create: async () => {},
      },
    };
    const sendMsg = (msg) => new Promise((resolve) => onMessageCb(msg, {}, resolve));
    vm.runInNewContext(bgSrc, { chrome, Promise, caches: cachesMock, Response });
    await onInstalledCb({ reason: 'install' });
    t('bg.js: install reloads only safe Studio tabs, never uploads/edits/explore', reloaded.sort(), (r) => JSON.stringify(r) === JSON.stringify([4, 5, 6, 8]));
    reloaded.length = 0;
    sent.length = 0;
    await sendMsg({ type: 'og-set', enabled: false });
    const gotOff = await sendMsg({ type: 'og-get' });
    t('bg.js: toggle OFF persists, sets OFF badge, broadcasts, reloads Content only', { reloaded: reloaded.sort(), badgeText, badgeColor, gotOff, sentCount: sent.length, allOff: sent.every((x) => x.msg?.type === 'og-state' && x.msg.enabled === false) }, (r) => JSON.stringify(r.reloaded) === JSON.stringify([5]) && r.badgeText === 'OFF' && r.badgeColor === '#606060' && r.gotOff.enabled === false && r.sentCount === tabsList.length && r.allOff);
    reloaded.length = 0;
    sent.length = 0;
    await sendMsg({ type: 'og-set', enabled: true });
    const gotOn = await sendMsg({ type: 'og-get' });
    t('bg.js: toggle ON persists, clears badge, broadcasts, reloads Content only', { reloaded: reloaded.sort(), badgeText, gotOn, sentCount: sent.length, allOn: sent.every((x) => x.msg?.type === 'og-state' && x.msg.enabled === true) }, (r) => JSON.stringify(r.reloaded) === JSON.stringify([5]) && r.badgeText === '' && r.gotOn.enabled === true && r.sentCount === tabsList.length && r.allOn);
  }
  {
    // early.js must skip patching when og.off is set via localStorage or dataset.ogOff.
    for (const [label, opts] of [
      ['localStorage og.off=1', { ls: '1', dsOff: undefined }],
      ['dataset.ogOff=1', { ls: null, dsOff: '1' }],
    ]) {
      const ds = opts.dsOff ? { ogOff: opts.dsOff } : {};
      const flags = { WebFEAllStudioByChannel__enable_content_hub_web: true };
      const resolvers = {};
      const origFetch = async () => new Response(ON_BODY, { status: 200, headers: { 'content-type': 'application/json' } });
      function X() {}
      X.prototype.open = function () {};
      const origOpen = X.prototype.open;
      const sandbox = {
        window: {}, document: { documentElement: { dataset: ds } },
        sessionStorage: { getItem: () => null },
        localStorage: { getItem: (k) => (k === 'og.off' ? opts.ls : null) },
        ytcfg: { data_: { EXPERIMENT_FLAGS: flags }, d() { return this.data_; }, get(k) { return this.data_[k]; }, set() {} },
        chunkedPrefetchResolvers: resolvers,
        WeakMap, WeakSet, Object, JSON, RegExp, String, Error, Headers, Response,
        fetch: origFetch, XMLHttpRequest: X,
      };
      sandbox.window = sandbox;
      vm.runInNewContext(code, sandbox);
      const patched = sandbox.fetch !== origFetch || X.prototype.open !== origOpen || flags.WebFEAllStudioByChannel__enable_content_hub_web !== true;
      t(`early.js: skipped when ${label}`, { patched, ds }, (r) => !r.patched && !r.ds.ogContent);
    }
  }

  console.log(failed ? `${failed} of ${total} FAILED` : `all ${total} passed`);
  process.exit(failed ? 1 : 0);
})();
