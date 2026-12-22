// OG Studio: decides when to take over the page. Any failure puts normal Studio back.
(() => {
  // Channel ids are usually "UC" + 22 chars; accept any non-empty segment so unusual ids never lock a channel out.
  const PAGE = /^\/channel\/([^/?#]+)\/analytics(?:\/(hub_(?:overview|content|audience|revenue|trends|inspiration)|tab-(?:overview|content|audience|earn_revenue|trends|inspiration|reach_viewers|interest_viewers|build_audience))(?:\/period-[^/]+)?)?\/?$/;
  // Video analytics only. Explore, edit, comments, editor, translations and copyright stay Studio's.
  const VPAGE = /^\/video\/([\w-]+)\/analytics(?:\/(hub_(?:overview|reach|engagement|audience|revenue)|tab-(?:overview|reach|reach_viewers|engagement|interest_viewers|audience|build_audience|revenue|earn_revenue))(?:\/period-[^/]+)?)?\/?$/;
  const ON = 'og-active';
  const DEFAULT = { channel: 'month', video: 'since_publish' };
  const CUSTOM = /^custom:\d{8},\d{8}$/;

  let root = null, token = 0, resizeFn = null, resizeObs = null, themeObs = null, activeAbort = null;
  let activeHref = '', activeKey = null, activePeriod = null, wantPeriod = null, urlTab = null, lastSeg = '';
  let failedKey = null;
  let state = { tab: 'Overview', sub: null };   // channel pages
  let vstate = { tab: 'Overview' };             // video pages
  let tabCache = null;
  let live = null;                              // { kind, id, ctx } of the page whose Realtime card is showing
  let livePausedUntil = 0;
  let sawDarkAttr = false;                      // survives stop(): once Studio marks the theme on <html>, trust only that

  function route() {
    const path = location.pathname;
    let m = path.match(PAGE);
    if (m && window.OGUI?.render && window.OGData?.getOverview) return { kind: 'channel', id: m[1], seg: m[2] || '', key: 'c:' + m[1] };
    m = path.match(VPAGE);
    if (m && window.OGVideo?.render && window.OGData?.getVideoTab) return { kind: 'video', id: m[1], seg: m[2] || '', key: 'v:' + m[1] };
    return null;
  }

  const CTABS = {
    content: 'Content', reach_viewers: 'Content', interest_viewers: 'Content',
    audience: 'Audience', build_audience: 'Audience',
    revenue: 'Revenue', earn_revenue: 'Revenue',
    trends: 'Trends', inspiration: 'Trends',
  };
  const VTABS = {
    reach: 'Reach', reach_viewers: 'Reach', engagement: 'Engagement', interest_viewers: 'Engagement',
    audience: 'Audience', build_audience: 'Audience', revenue: 'Revenue', earn_revenue: 'Revenue',
  };
  const tabFromPath = (kind, seg) => {
    const name = String(seg || '').split('/')[0].replace(/^(hub_|tab-)/, '');
    const table = kind === 'video' ? VTABS : CTABS;
    return Object.hasOwn(table, name) ? table[name] : 'Overview';
  };

  const keep = (key) => ({
    get() { try { return localStorage.getItem(key); } catch { return null; } },
    set(v) { try { localStorage.setItem(key, v); } catch { /* optional */ } },
    clear() { try { localStorage.removeItem(key); } catch { /* optional */ } },
  });
  const store = keep('og.period'), vstore = keep('og.vperiod');

  const curTab = (kind) => (kind === 'video' ? vstate.tab : state.tab);
  const setTab = (kind, tab) => { if (kind === 'video') vstate = { tab }; else state = { tab, sub: null }; };

  // The old Realtime card keeps updating while the page is open.
  setInterval(async () => {
    const old = root?.querySelector('.og-rt'), cur = live;
    if (!old || !cur || document.hidden || Date.now() < livePausedUntil) return;
    if (old.matches?.(':hover')) return;
    try {
      const video = cur.kind === 'video';
      const rt = video ? await window.OGData.getVideoRealtime(cur.id) : await window.OGData.getRealtime(cur.id);
      if (live !== cur || !old.isConnected || old.matches?.(':hover')) return;
      const fresh = rt && (video ? window.OGUI.realtimeCard(rt, cur.ctx, { hideSubs: true }) : window.OGUI.realtimeCard(rt, cur.ctx));
      if (fresh) old.replaceWith(fresh);
    } catch (e) {
      if (e?.status === 401 || e?.status === 403) live = null;
      else if (e?.status === 429) livePausedUntil = Date.now() + 5 * 60000;
    }
  }, 60000);

  function stop() {
    ++token;
    try { activeAbort?.abort(); } catch { /* ignore */ }
    activeAbort = null;
    try { resizeObs?.disconnect(); } catch { /* ignore */ }
    resizeObs = null;
    try { window.OGUI?.closePickers?.(); } catch { /* ignore */ }
    document.documentElement.classList.remove(ON);
    root?.remove();
    root = null; resizeFn = null; activeKey = null; activePeriod = null; wantPeriod = null; urlTab = null; lastSeg = ''; live = null; tabCache = null;
  }

  // Normal Studio comes back, and this channel/video is left alone until the user leaves its analytics pages.
  function fail(e, key) {
    console.warn('[OG Studio] showing normal Studio:', e);
    failedKey = key;
    stop();
  }

  // Reuses Studio's own visible buttons so these keep working however YouTube routes them.
  // Searches light DOM first, then open shadow roots under Studio's chrome.
  function collectButtons(rootNode, out, depth = 0) {
    if (!rootNode || depth > 2) return;
    const list = rootNode.querySelectorAll?.('button, [role="button"], tp-yt-paper-tab, yt-tab-shape, a') || [];
    for (const el of list) {
      if (el.closest?.('#og-root, ytcp-navigation-drawer')) continue;
      if (el.disabled || el.hasAttribute?.('disabled') || el.getAttribute?.('aria-disabled') === 'true') continue;
      if (el.offsetParent === null && el.getClientRects().length === 0) continue;
      out.push(el);
    }
    if (depth >= 2) return;
    for (const el of rootNode.querySelectorAll?.('*') || []) {
      if (el.shadowRoot && !el.closest?.('#og-root, ytcp-navigation-drawer')) collectButtons(el.shadowRoot, out, depth + 1);
    }
  }
  function clickReal(...names) {
    const nodes = [];
    collectButtons(document, nodes, 0);
    for (const name of names) {
      const want = name.toLowerCase();
      for (const el of nodes) {
        const t = (el.textContent || '').trim().toLowerCase();
        const a = (el.getAttribute('aria-label') || '').trim().toLowerCase();
        if (t === want || a === want || t.startsWith(want + '\n')) { el.click(); return true; }
      }
    }
    return false;
  }

  const go = (url) => { location.href = url; };

  // Same links the old See more buttons used. Studio still serves these reports on new-layout channels.
  function exploreUrl(r, periodKey, kind, card, isShort, monetized) {
    const video = r.kind === 'video', id = r.id;
    let p = (video ? window.OGData.periodOf(periodKey, window.OGData.VPERIODS) : window.OGData.periodOf(periodKey)).url;
    if (video && isShort && p === 'since_publish') p = 'lifetime';
    const base = video
      ? `/video/${id}/analytics/tab-overview/period-${p}/explore?entity_type=VIDEO&entity_id=${id}&time_period=${p}`
      : `/channel/${id}/analytics/tab-overview/period-${p}/explore?entity_type=CHANNEL&entity_id=${id}&time_period=${p}`;
    const tail = (m, dim) => `&explore_type=TABLE_AND_CHART&metric=${m}&granularity=DAY&t_metrics=${m}${dim ? `&dimension=${dim}` : ''}&o_column=${m}&o_direction=ANALYTICS_ORDER_DIRECTION_DESC`;
    if (kind === 'live') return `${base}&explore_type=SUBSCRIBERS`;
    if (kind === 'latest') return `${base}&explore_type=LATEST_ACTIVITY`;
    if (kind === 'top') return `${base}${tail('EXTERNAL_VIEWS', 'VIDEO')}&t_metrics=AVERAGE_WATCH_TIME&t_metrics=AVERAGE_WATCH_PERCENTAGE`;
    if (kind === 'key') {
      const extra = [isShort ? '&t_metrics=ENGAGED_VIEWS' : '', '&t_metrics=EXTERNAL_WATCH_TIME&t_metrics=SUBSCRIBERS_NET_CHANGE', monetized === false ? '' : '&t_metrics=TOTAL_ESTIMATED_EARNINGS'].join('');
      return `${base}${tail('EXTERNAL_VIEWS', 'VIDEO')}&metrics_computation_type=DELTA${extra}`;
    }
    const cfg = card?.config || {};
    if (kind === 'card') {
      if (cfg.audienceRetentionCardConfig || cfg.audienceRetentionHighlightsCardConfig) return `${base}&explore_type=AUDIENCE_RETENTION`;
      if (cfg.demographicsCardConfig || cfg.demographicsByContentTypeCardConfig) return `${base}${tail('EXTERNAL_VIEWS', 'VIEWER_AGE')}`;
      if (cfg.cpmCardConfig) return `${base}${tail('CPM', 'VIDEO')}`;
      if (cfg.funnelCardConfig) return `${base}${tail('VIDEO_THUMBNAIL_IMPRESSIONS', 'VIDEO')}&t_metrics=VIDEO_THUMBNAIL_IMPRESSIONS_VTR&t_metrics=EXTERNAL_VIEWS`;
      if (cfg.stackedBarCardConfig?.metric === 'SHORTS_FEED_IMPRESSIONS_VTR') return `${base}${tail('SHORTS_FEED_IMPRESSIONS_VTR', 'VIDEO')}`;
    }
    const tc = cfg.tableCardConfig || cfg.tableCardByContentTypeCardConfig?.tableCardConfig || cfg.revenuePerformanceByContentTypeCardConfig?.tableCardConfig;
    const m = tc?.metrics?.[0] || cfg.keyMetricCardConfig?.metricTabConfigs?.[0]?.metric || 'EXTERNAL_VIEWS';
    return base + tail(m, tc?.dimension || 'VIDEO');
  }

  // true = earns, false = known not to, null = couldn't tell (then the tab's own request decides).
  async function revenueKnown(r, signal) {
    try {
      if (r.kind === 'video') return await window.OGData.videoRevenueStatus(r.id, window.ytcfg?.get?.('CHANNEL_ID') || undefined, signal);
      return await window.OGData.revenueStatus(r.id, signal);
    } catch (e) { if (e?.aborted) throw e; return null; }
  }

  function renderInlineError(r, ctx, periodKey, monetized) {
    const { el, shell, button } = window.OGUI;
    const tabs = r.kind === 'video'
      ? ['Overview', 'Reach', 'Engagement', 'Audience', ...(monetized === false ? [] : ['Revenue'])]
      : ['Overview', 'Content', 'Audience', ...(monetized === false ? [] : ['Revenue']), 'Trends'];
    const msg = el('div', 'og-c og-vfail',
      el('div', 'og-c-h', "Couldn't load this view"),
      el('div', 'og-vfail-msg', 'YouTube did not return this report. Try again or pick another tab or date range.'),
      el('div', 'og-c-foot', button('Retry', () => { root?.classList.add('og-busy'); load(r, wantPeriod || periodKey); })));
    root.classList.remove('og-busy');
    shell(root, { ...ctx, title: r.kind === 'video' ? 'Video analytics' : 'Channel analytics', tabs, active: curTab(r.kind), range: '', monetized: monetized !== false },
      el('div', 'og-tabbody', el('div', 'og-gap24'), msg));
  }

  // opts.first: the page just opened (a rejected saved period is dropped and the default tried once).
  // opts.save: the user picked this period; it is remembered only once it has loaded and drawn.
  async function load(r, periodKey, opts = {}) {
    const mine = ++token;
    try { activeAbort?.abort(); } catch { /* ignore */ }
    const ac = new AbortController();
    activeAbort = ac;
    const signal = ac.signal;
    const { OGData, OGUI, OGTabs, OGVideo } = window;
    const video = r.kind === 'video', id = r.id;
    const saved = video ? vstore : store;
    const stale = () => mine !== token || !root || signal.aborted;
    let isShort = false, monetized = null;
    wantPeriod = periodKey;
    const busy = () => { tabCache = null; root?.classList.add('og-busy'); };
    const curPeriod = () => wantPeriod || periodKey;
    const ctx = {
      periodKey, PERIODS: video ? OGData.VPERIODS : OGData.PERIODS,
      onPeriod: (k) => { busy(); load(r, k, { save: true }); },
      onTab: (t) => { setTab(r.kind, t); busy(); load(r, curPeriod()); },
      onSub: (k) => {
        if (video) return;
        state.sub = k;
        if (!tabCache || tabCache.tab !== state.tab || tabCache.key !== r.key || tabCache.periodKey !== curPeriod() || !root) return;
        try { OGTabs.render(root, { ...ctx, data: tabCache.data, tab: state.tab, sub: k }); }
        catch (e) { fail(e, r.key); }
      },
      advanced: () => { if (!clickReal('Advanced mode')) go(exploreUrl(r, curPeriod(), 'key', null, isShort, monetized)); },
      onAsk: () => { clickReal('Ask Studio'); },
      research: (q) => {
        const ch = video ? window.ytcfg?.get?.('CHANNEL_ID') : id;
        const text = String(q ?? '').trim();
        if (text && ch) return go(`/channel/${ch}/analytics/hub_research?query=${encodeURIComponent(text)}`);
        if (clickReal('Research', 'Trends', 'Inspiration')) return;
        if (ch) go(`/channel/${ch}/analytics/hub_research`);
      },
      explore: (kind, card) => go(exploreUrl(r, curPeriod(), kind, card, isShort, monetized)),
      video: (v) => go(`/video/${v}/analytics/tab-overview/period-default`),
      onResize: (fn) => { resizeFn = fn; },
    };
    const done = () => {
      activePeriod = periodKey;
      if (opts.save) saved.set(periodKey);
      live = { kind: r.kind, id, ctx };
    };
    try {
      if (curTab(r.kind) === 'Revenue') {
        const earns = await revenueKnown(r, signal);
        if (stale()) return;
        if (earns === false) setTab(r.kind, 'Overview');
      }
      if (video) {
        const extra = { channelId: window.ytcfg?.get?.('CHANNEL_ID') || undefined, signal };
        let data = await OGData.getVideoTab(id, periodKey, vstate.tab, extra);
        if (stale()) return;
        if (vstate.tab === 'Revenue' && data.monetized !== true) {
          vstate = { tab: 'Overview' };
          data = await OGData.getVideoTab(id, periodKey, 'Overview', extra);
          if (stale()) return;
        }
        isShort = Boolean(data.isShort);
        monetized = data.monetized !== false;
        root.classList.remove('og-busy');
        OGVideo.render(root, { ...ctx, data, tab: vstate.tab });
      } else if (state.tab === 'Overview') {
        const data = await OGData.getOverview(id, periodKey, { signal });
        if (stale()) return;
        monetized = data.monetized !== false;
        root.classList.remove('og-busy');
        OGUI.render(root, { ...ctx, data });
      } else {
        const data = await OGData.getTab(id, periodKey, state.tab, { signal });
        if (stale()) return;
        if (state.tab === 'Revenue' && data.monetized === false) {
          state = { tab: 'Overview', sub: null };
          const ov = await OGData.getOverview(id, periodKey, { signal });
          if (stale()) return;
          monetized = ov.monetized !== false;
          root.classList.remove('og-busy');
          OGUI.render(root, { ...ctx, data: ov });
        } else {
          monetized = data.monetized !== false;
          tabCache = { tab: state.tab, key: r.key, periodKey, data };
          root.classList.remove('og-busy');
          OGTabs.render(root, { ...ctx, data, tab: state.tab, sub: state.sub });
        }
      }
      done();
    } catch (e) {
      if (mine !== token || e?.aborted || signal.aborted) return;
      // Only forget a saved period when Studio specifically rejected it or returned no metrics for it.
      const badPeriod = e?.status === 400 || /no key metrics/i.test(String(e?.message || ''));
      if (opts.first && periodKey !== DEFAULT[r.kind] && badPeriod) {
        console.warn('[OG Studio] saved period did not load, trying the default:', e);
        saved.clear();
        return load(r, DEFAULT[r.kind]);
      }
      const fatal = e?.status === 401 || e?.status === 403 || e?.status === 429;
      if (!opts.first && !fatal && root) {
        console.warn('[OG Studio] tab/period failed, keeping page open:', e);
        renderInlineError(r, ctx, periodKey, monetized);
        return;
      }
      fail(e, r.key);
    }
  }

  function isDark() {
    const html = document.documentElement;
    const hosts = [html, document.body, document.querySelector?.('ytcp-app')].filter(Boolean);
    for (const h of hosts) {
      if (h.hasAttribute('dark') || h.hasAttribute('light')) {
        if (h === html) sawDarkAttr = true;
        const attr = h.getAttribute('dark');
        if (attr !== null && attr !== 'false') return true;
      }
    }
    if (sawDarkAttr) return false;
    return /DARK/.test(window.ytcfg?.get?.('INNERTUBE_CONTEXT')?.client?.userInterfaceTheme || '');
  }

  function darkHostBg() {
    for (const el of [document.body, document.documentElement]) {
      if (!el) continue;
      const bg = getComputedStyle(el).backgroundColor;
      const m = /^rgba?\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\s*\)$/.exec(bg || '');
      if (!m) continue;
      const a = m[4] == null ? 1 : Number(m[4]);
      const avg = (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3;
      if (a > 0.5 && avg < 60) return bg;
    }
    return null;
  }

  function syncDark() {
    const dark = isDark();
    if (!root) return;
    root.classList.toggle('og-dark', dark);
    if (dark) {
      const bg = darkHostBg();
      if (bg) root.style.setProperty('--bg', bg);
      else root.style.removeProperty('--bg');
    } else {
      root.style.removeProperty('--bg');
    }
  }

  function ensureThemeObs() {
    if (themeObs || typeof MutationObserver === 'undefined' || !document.documentElement) return;
    themeObs = new MutationObserver(() => { try { syncDark(); } catch { /* ignore */ } });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['dark', 'light'] });
    if (document.body) themeObs.observe(document.body, { attributes: true, attributeFilter: ['dark', 'light'] });
  }

  function start(r) {
    const host = document.querySelector('main#main');
    if (!host || typeof window.ytcfg?.get !== 'function' || !window.ytcfg.get('INNERTUBE_CONTEXT')) return false;
    try {
      const video = r.kind === 'video';
      activeKey = r.key;
      tabCache = null;
      lastSeg = r.seg;
      urlTab = tabFromPath(r.kind, r.seg);
      setTab(r.kind, urlTab);
      document.documentElement.classList.add(ON);
      root = window.OGUI.el('div', 'og-root');
      root.id = 'og-root';
      syncDark();
      root.append(window.OGUI.el('div', 'og-loading', 'Loading…'));
      host.append(root);
      if (typeof ResizeObserver !== 'undefined') {
        let rt;
        resizeObs = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { try { resizeFn?.(); } catch { /* ignore */ } }, 100); });
        resizeObs.observe(root);
      }
      const table = (video ? window.OGData.VPERIODS : window.OGData.PERIODS) || {};
      const keepIn = video ? vstore : store, saved = keepIn.get();
      const ok = typeof saved === 'string' && (CUSTOM.test(saved)
        ? Boolean(window.OGData.periodOf(saved, table)?.custom)
        : Object.hasOwn(table, saved) && typeof table[saved]?.label === 'string');
      if (saved !== null && !ok) keepIn.clear();
      load(r, ok ? saved : DEFAULT[r.kind], { first: true });
      return true;
    } catch (e) {
      fail(e, r.key);
      return false;
    }
  }

  // Follow address changes inside the same channel/video (incl. returning to bare /analytics),
  // without undoing an in-app tab switch when Studio merely tidies the URL.
  function followUrl(r) {
    if (!r.seg && lastSeg === '') return;
    if (!r.seg && lastSeg !== '' && urlTab === 'Overview') { lastSeg = ''; return; }
    lastSeg = r.seg;
    const next = tabFromPath(r.kind, r.seg);
    if (next === urlTab) return;
    urlTab = next;
    if (next === curTab(r.kind)) return;
    setTab(r.kind, next);
    tabCache = null;
    root.classList.add('og-busy');
    load(r, wantPeriod || activePeriod || DEFAULT[r.kind]);
  }

  const NAV = 'ytcp-navigation-drawer, tp-yt-paper-icon-item, nav, #navigation-menu';
  function renameNav() {
    if (document.hidden) return;
    for (const a of document.querySelectorAll('a[href*="/analytics"]')) {
      if (a.closest('#og-root')) continue;
      if (!a.closest(NAV)) continue;
      const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.trim() === 'Insights') n.nodeValue = n.nodeValue.replace('Insights', 'Analytics');
      for (const el of [a, ...a.querySelectorAll('[aria-label], [title]')]) {
        for (const attr of ['aria-label', 'title']) {
          if ((el.getAttribute(attr) || '').trim() === 'Insights') el.setAttribute(attr, 'Analytics');
        }
      }
    }
    if (root && /^(Channel|Video) insights/.test(document.title)) document.title = document.title.replace(/^(Channel|Video) insights/, '$1 analytics');
  }

  // If Studio's own old Content page never shows up, stand down for an hour so YouTube's current Content page loads.
  // Never match /videos/upload, edit/editor, or pages with the upload dialog open.
  const LIST = /^\/channel\/([^/]+)\/videos(\/(?:short|live|playlists|podcasts|promotions|collaborations))?\/?$/;
  const waited = { content: 0 }, seen = { ch: '' };
  function watchNative() {
    if (document.hidden) return;
    const ds = document.documentElement.dataset, m = location.pathname.match(LIST);
    if (!m) { waited.content = 0; return; }
    if (/[?&]d=ud(?:&|$)/i.test(location.search) || document.querySelector('ytcp-uploads-dialog')) { waited.content = 0; return; }
    if (seen.ch !== m[1]) { seen.ch = m[1]; seen.content = false; waited.content = 0; }
    if (ds.ogContent !== '1' || seen.content) return;
    if (document.querySelector('ytcp-content-section, ytcp-video-section')?.getBoundingClientRect().height > 200) { seen.content = true; return; }
    waited.content += 400;
    if (waited.content < 30000) return;
    try { sessionStorage.setItem('og.rebuilt.until', String(Date.now() + 3600000)); } catch { /* optional */ }
    location.replace(location.href);
  }

  function isDisabled() {
    const flag = document.documentElement?.dataset?.ogOff;
    if (flag === '1') return true;
    if (flag === '0') return false;
    try { return localStorage.getItem('og.off') === '1'; } catch { return false; }
  }

  function tick() {
    if (isDisabled()) {
      failedKey = null;
      activeHref = location.href;
      if (root) stop();
      return;
    }
    try { ensureThemeObs(); } catch { /* ignore */ }
    try { renameNav(); } catch { /* ignore */ }
    try { watchNative(); } catch { /* ignore */ }
    try { syncDark(); } catch { /* ignore */ }
    let r = null;
    try { r = route(); } catch { r = null; }
    if (!r) { failedKey = null; activeHref = location.href; if (root) stop(); return; }
    if (failedKey) {
      if (r.key === failedKey) return;
      failedKey = null;
    }
    if (root && (!root.isConnected || root.closest?.('.all-pages') || activeKey !== r.key)) stop();
    if (root && location.href !== activeHref) {
      activeHref = location.href;
      followUrl(r);
      return;
    }
    if (!root && start(r)) activeHref = location.href;
  }

  addEventListener('og-toggle', () => {
    if (isDisabled()) {
      failedKey = null;
      activeHref = location.href;
      if (root) stop();
    } else {
      failedKey = null;
      activeHref = '';
      tick();
    }
  });
  setInterval(tick, 400);
  addEventListener('popstate', () => setTimeout(tick, 0));
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { try { resizeFn?.(); } catch { /* ignore */ } }, 150); });
  tick();
})();
