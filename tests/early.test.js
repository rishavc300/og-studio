// Run with: node tests/early.test.js
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(require('path').join(__dirname, '../extension/src/early.js'), 'utf8');
const K = 'WebFEAllStudioByChannel__enable_analytics_hub_web', C = 'WebFEAllStudioByChannel__enable_content_hub_web';

function run(flags, { path = '/channel/X/analytics/hub_overview', pre = false, skip = null, mode = null, form = 'obj', replaceFlags = false, search = '', strictMutate = false } = {}) {
  const replaced = []; const win = {}; const ds = {};
  const ctx = {
    window: win, location: { pathname: path, search }, history: { state: null, replaceState: (a, b, u) => replaced.push(u) },
    document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => skip }, localStorage: { getItem: (k) => (k === 'og.mode' ? mode : null) },
    Date, Number, String, Object, WeakSet, ArrayBuffer, Headers, Response, Promise,
  };
  const mk = () => { const data = {}; return { d() { return data; }, data_: data, get(k) { return data[k]; }, set(...a) { if (a.length > 1) data[a[0]] = a[1]; else Object.assign(data, a[0]); } }; };
  if (pre) win.ytcfg = mk();
  vm.runInNewContext(code, ctx);
  if (!pre) win.ytcfg = mk();
  if (form === 'obj') win.ytcfg.set({ EXPERIMENT_FLAGS: flags }); else win.ytcfg.set('EXPERIMENT_FLAGS', flags);
  if (replaceFlags) win.ytcfg.set({ EXPERIMENT_FLAGS: { ...flags, [C]: true } });
  const f = win.ytcfg.d().EXPERIMENT_FLAGS;
  let mutatedOk = true;
  if (strictMutate) {
    try {
      'use strict';
      f[C] = true;
    } catch { mutatedOk = false; }
  }
  return { hub: f[K], content: f[C], ds, replaced, mutatedOk };
}

let failed = 0;
const t = (n, r, ok) => { const pass = ok(r); if (!pass) failed++; console.log(pass ? 'PASS' : 'FAIL', n, JSON.stringify(r)); };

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
    Date, Number, String, Object, WeakSet, ArrayBuffer, Headers, Response, Promise,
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

function xhrRun({ responseType = '', url = 'https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json', skip = null, body = null, objOverride = null } = {}) {
  const ds = {};
  const payload = body || '{"channels":[{"features":{"contentHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
  class X { open(m, u) { this.u = u; } send() { this.readyState = 4; this._t = payload; } }
  Object.defineProperty(X.prototype, 'responseText', { configurable: true, get() { return this._t; } });
  Object.defineProperty(X.prototype, 'response', { configurable: true, get() { return objOverride !== null ? objOverride : (this.responseType === 'json' ? JSON.parse(this._t) : this._t); } });
  class FakeNode {}
  const ctx = {
    window: {}, XMLHttpRequest: X, Blob, Node: FakeNode, location: { pathname: '/channel/X/videos/upload', search: '' },
    history: { state: null, replaceState: () => {} }, document: { documentElement: { dataset: ds } },
    sessionStorage: { getItem: () => skip }, localStorage: { getItem: () => null },
    Date, Number, String, Object, WeakSet, ArrayBuffer, Headers, Response, Promise,
  };
  vm.runInNewContext(code, ctx);
  const x = new X(); x.responseType = responseType; x.open('POST', url); x.send();
  if (objOverride !== null) return { got: x.response, ds };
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
    Date, Number, String, Object, WeakSet, ArrayBuffer, Headers, Response, Promise,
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
  t('fetch: non-json/text content-type skipped', f6, (r) => JSON.parse(r.fText).channels[0].features.contentHubEligible.status === E);
  t('xhr: text response', xhrRun(), (r) => r.content === D && r.textContent === D && r.analytics === E && r.ds.ogContent === '1');
  t('xhr: json response', xhrRun({ responseType: 'json' }), (r) => r.content === D && r.analytics === E);
  t('xhr: reordered key caught', xhrRun({ body: '{"channels":[{"features":{"contentHubEligible":{"reason":"x","status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}' }), (r) => r.content === D && r.analytics === E);
  const cyc = { features: { contentHubEligible: { status: E } } }; cyc.self = cyc;
  const cycRes = xhrRun({ responseType: 'json', objOverride: cyc });
  t('xhr: cyclic object safe', { status: cycRes.got.features.contentHubEligible.status, ds: cycRes.ds }, (r) => r.status === D);
  t('xhr: other url untouched', xhrRun({ url: 'https://studio.youtube.com/youtubei/v1/other' }), (r) => r.content === E && r.textContent === E);
  t('xhr: stood down leaves data alone', xhrRun({ skip: String(Date.now() + 9e5) }), (r) => r.content === E);
  t('renamed content feature caught, shopping hub left on', await renamed(), (r) => r.fetched === D && r.inline === D && r.shop === E && r.inlineShop === E && r.ds.ogContent === '1');
  process.exit(failed ? 1 : 0);
})();
