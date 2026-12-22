// OG Studio: decides when to take over the page. Any failure puts normal Studio back.
(() => {
  // Channel ids are "UC" + 22 characters; kept loose so a shorter id never locks a real channel out.
  const PAGE = /^\/channel\/(UC[\w-]+)\/analytics(?:\/(hub_(overview|content|audience|revenue|trends)|tab-(overview|content|audience|earn_revenue|trends)(?:\/period-[^/]+)?))?\/?$/;
  // Video analytics only. Explore, edit, comments, editor, translations and copyright stay Studio's.
  const VPAGE = /^\/video\/([\w-]+)\/analytics(?:\/(hub_(?:overview|reach|engagement|audience|revenue)|tab-(?:overview|reach_viewers|interest_viewers|build_audience|earn_revenue)(?:\/period-[^/]+)?))?\/?$/;
  const ON = 'og-active';
  const DEFAULT = { channel: 'month', video: 'since_publish' };
  const CUSTOM = /^custom:\d{8},\d{8}$/;

  let root = null, token = 0, resizeFn = null;
  let activeHref = '', activeKey = null, activePeriod = null, wantPeriod = null, urlTab = null;
  let failedHref = '', failedKey = null;
  let state = { tab: 'Overview', sub: null };   // channel pages
  let vstate = { tab: 'Overview' };             // video pages
  let tabCache = null;
  let live = null;                              // { kind, id, ctx } of the page whose Realtime card is showing
  let sawDarkAttr = false;                      // survives stop(): once Studio marks the theme on <html>, trust only that

  function route() {
    const path = location.pathname;
    let m = path.match(PAGE);
    if (m) return { kind: 'channel', id: m[1], seg: m[2] || '', key: 'c:' + m[1] };
    m = path.match(VPAGE);
    if (m && window.OGVideo?.render && window.OGData?.getVideoTab) return { kind: 'video', id: m[1], seg: m[2] || '', key: 'v:' + m[1] };
    return null;
  }

  const CTABS = { content: 'Content', audience: 'Audience', revenue: 'Revenue', earn_revenue: 'Revenue', trends: 'Trends' };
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
    if (!old || !cur || document.hidden) return;
    try {
      const video = cur.kind === 'video';
      const rt = video ? await window.OGData.getVideoRealtime(cur.id) : await window.OGData.getRealtime(cur.id);
      if (live !== cur || !old.isConnected) return;
      const fresh = rt && (video ? window.OGUI.realtimeCard(rt, cur.ctx, { hideSubs: true }) : window.OGUI.realtimeCard(rt, cur.ctx));
      if (fresh) old.replaceWith(fresh);
    } catch (e) {
      if (e?.status === 401 || e?.status === 403 || e?.status === 429) live = null;
    }
  }, 60000);

  function stop() {
    ++token;
    document.documentElement.classList.remove(ON);
    root?.remove();
    root = null; resizeFn = null; activeKey = null; activePeriod = null; wantPeriod = null; urlTab = null; live = null; tabCache = null;
  }

  // Normal Studio comes back, and this channel/video is left alone until the user leaves its analytics pages.
  // Studio often rewrites the address after an error (/analytics -> /analytics/tab-overview/period-default);
  // matching on the channel/video instead of the exact address means that rewrite can't start a retry loop.
  function fail(e, key) {
    console.warn('[OG Studio] showing normal Studio:', e);
    failedHref = location.href; failedKey = key;
    stop();
  }

  // Reuses Studio's own visible buttons so these keep working however YouTube routes them.
  // Names are tried in order, so 'Research' wins over 'Trends' when both exist. The sidebar and
  // anything hidden or disabled is skipped: a hidden or sidebar "Trends" link is a different page.
  function clickReal(...names) {
    const nodes = [...document.querySelectorAll('button, [role="button"], tp-yt-paper-tab, yt-tab-shape, a')].filter((el) => {
      if (el.closest('#og-root, ytcp-navigation-drawer')) return false;
      if (el.disabled || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
      return !(el.offsetParent === null && el.getClientRects().length === 0);
    });
    for (const name of names) {
      const want = name.toLowerCase();
      for (const el of nodes) {
        const t = (el.textContent || '').trim().toLowerCase();
        const a = (el.getAttribute('aria-label') || '').trim().toLowerCase();
        if (t === want || a === want) { el.click(); return true; }
      }
    }
    return false;
  }

  const go = (url) => { location.href = url; };

  // Same links the old See more buttons used. Studio still serves these reports on new-layout channels.
  function exploreUrl(r, periodKey, kind, card, isShort) {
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
    if (kind === 'key') return `${base}${tail('EXTERNAL_VIEWS', 'VIDEO')}&metrics_computation_type=DELTA&t_metrics=EXTERNAL_WATCH_TIME&t_metrics=SUBSCRIBERS_NET_CHANGE&t_metrics=TOTAL_ESTIMATED_EARNINGS`;
    const cfg = card?.config || {};
    if (kind === 'card' && video) {
      if (cfg.audienceRetentionCardConfig || cfg.audienceRetentionHighlightsCardConfig) return `${base}&explore_type=AUDIENCE_RETENTION`;
      if (cfg.demographicsCardConfig) return `${base}${tail('EXTERNAL_VIEWS', 'VIEWER_AGE')}`;
      if (cfg.cpmCardConfig) return `${base}${tail('CPM', 'VIDEO')}`;
      if (cfg.funnelCardConfig) return `${base}${tail('VIDEO_THUMBNAIL_IMPRESSIONS', 'VIDEO')}&t_metrics=VIDEO_THUMBNAIL_IMPRESSIONS_VTR&t_metrics=EXTERNAL_VIEWS`;
      if (cfg.stackedBarCardConfig?.metric === 'SHORTS_FEED_IMPRESSIONS_VTR') return `${base}${tail('SHORTS_FEED_IMPRESSIONS_VTR', 'VIDEO')}`;
    }
    const tc = cfg.tableCardConfig || cfg.tableCardByContentTypeCardConfig?.tableCardConfig || cfg.revenuePerformanceByContentTypeCardConfig?.tableCardConfig;
    const m = tc?.metrics?.[0] || cfg.keyMetricCardConfig?.metricTabConfigs?.[0]?.metric || 'EXTERNAL_VIEWS';
    return base + tail(m, tc?.dimension || 'VIDEO');
  }

  // true = earns, false = known not to, null = couldn't tell (then the tab's own request decides).
  async function revenueKnown(r) {
    try {
      if (r.kind === 'video') return await window.OGData.videoRevenueStatus(r.id, window.ytcfg?.get?.('CHANNEL_ID') || undefined);
      return await window.OGData.revenueStatus(r.id);
    } catch (e) { return null; }
  }

  // opts.first: the page just opened (a saved period that fails is dropped and the default tried once).
  // opts.save: the user picked this period; it is remembered only once it has loaded and drawn.
  async function load(r, periodKey, opts = {}) {
    const mine = ++token;
    const { OGData, OGUI, OGTabs, OGVideo } = window;
    const video = r.kind === 'video', id = r.id;
    const saved = video ? vstore : store;
    const stale = () => mine !== token || !root;
    let isShort = false;
    wantPeriod = periodKey;
    const busy = () => { tabCache = null; root?.classList.add('og-busy'); };
    const ctx = {
      periodKey, PERIODS: video ? OGData.VPERIODS : OGData.PERIODS,
      onPeriod: (k) => { busy(); load(r, k, { save: true }); },
      onTab: (t) => { setTab(r.kind, t); busy(); load(r, periodKey); },
      onSub: (k) => {
        if (video) return;
        state.sub = k;
        if (!tabCache || tabCache.tab !== state.tab || tabCache.key !== r.key || tabCache.periodKey !== periodKey || !root) return;
        try { OGTabs.render(root, { ...ctx, data: tabCache.data, tab: state.tab, sub: k }); }
        catch (e) { fail(e, r.key); }
      },
      advanced: () => { if (!clickReal('Advanced mode')) go(exploreUrl(r, periodKey, 'key', null, isShort)); },
      onAsk: () => { clickReal('Ask Studio'); },
      research: (q) => {
        const ch = video ? window.ytcfg?.get?.('CHANNEL_ID') : id;
        const text = String(q ?? '').trim();
        // A typed search goes straight to the Research page with the words in the address, so they aren't lost.
        if (text && ch) return go(`/channel/${ch}/analytics/hub_research?query=${encodeURIComponent(text)}`);
        if (clickReal('Research', 'Trends', 'Inspiration')) return;
        if (ch) go(`/channel/${ch}/analytics/hub_research`);
      },
      explore: (kind, card) => go(exploreUrl(r, periodKey, kind, card, isShort)),
      video: (v) => go(`/video/${v}/analytics/tab-overview/period-default`),
      onResize: (fn) => { resizeFn = fn; },
    };
    const done = () => {
      activePeriod = periodKey;
      if (opts.save) saved.set(periodKey);
      live = { kind: r.kind, id, ctx };
    };
    try {
      // A Revenue link on a channel/video that doesn't earn opens Overview, without sending a request that can only fail.
      if (curTab(r.kind) === 'Revenue') {
        const earns = await revenueKnown(r);
        if (stale()) return;
        if (earns === false) setTab(r.kind, 'Overview');
      }
      if (video) {
        const extra = { channelId: window.ytcfg?.get?.('CHANNEL_ID') || undefined };
        let data = await OGData.getVideoTab(id, periodKey, vstate.tab, extra);
        if (stale()) return;
        if (vstate.tab === 'Revenue' && data.monetized !== true) {
          vstate = { tab: 'Overview' };
          data = await OGData.getVideoTab(id, periodKey, 'Overview', extra);
          if (stale()) return;
        }
        isShort = Boolean(data.isShort);
        root.classList.remove('og-busy');
        OGVideo.render(root, { ...ctx, data, tab: vstate.tab });
      } else if (state.tab === 'Overview') {
        const data = await OGData.getOverview(id, periodKey);
        if (stale()) return;
        root.classList.remove('og-busy');
        OGUI.render(root, { ...ctx, data });
      } else {
        const data = await OGData.getTab(id, periodKey, state.tab);
        if (stale()) return;
        if (state.tab === 'Revenue' && data.monetized === false) {
          state = { tab: 'Overview', sub: null };
          const ov = await OGData.getOverview(id, periodKey);
          if (stale()) return;
          root.classList.remove('og-busy');
          OGUI.render(root, { ...ctx, data: ov });
        } else {
          tabCache = { tab: state.tab, key: r.key, periodKey, data };
          root.classList.remove('og-busy');
          OGTabs.render(root, { ...ctx, data, tab: state.tab, sub: state.sub });
        }
      }
      done();
    } catch (e) {
      if (mine !== token) { console.warn('[OG Studio] dropped an outdated request:', e); return; }
      if (opts.first && periodKey !== DEFAULT[r.kind] && e?.status !== 401 && e?.status !== 403 && e?.status !== 429 && !e?.timeout) {
        console.warn('[OG Studio] saved period did not load, trying the default:', e);
        saved.clear();
        return load(r, DEFAULT[r.kind]);
      }
      fail(e, r.key);
    }
  }

  function isDark() {
    const html = document.documentElement;
    if (html.hasAttribute('dark') || html.hasAttribute('light')) sawDarkAttr = true;
    if (html.hasAttribute('dark')) return true;
    if (sawDarkAttr) return false;
    return /DARK/.test(window.ytcfg?.get?.('INNERTUBE_CONTEXT')?.client?.userInterfaceTheme || '');
  }

  function syncDark() {
    const dark = isDark();
    if (root) root.classList.toggle('og-dark', dark);
  }

  function start(r) {
    const host = document.querySelector('main#main');
    if (!host || !window.ytcfg) return false;
    const video = r.kind === 'video';
    activeKey = r.key;
    tabCache = null;
    urlTab = tabFromPath(r.kind, r.seg);
    setTab(r.kind, urlTab);
    document.documentElement.classList.add(ON);
    root = window.OGUI.el('div', 'og-root');
    root.id = 'og-root';
    syncDark();
    root.append(window.OGUI.el('div', 'og-loading', 'Loading…'));
    host.append(root);
    const table = (video ? window.OGData.VPERIODS : window.OGData.PERIODS) || {};
    const keepIn = video ? vstore : store, saved = keepIn.get();
    // A saved custom range must be real calendar days, or the picker would say "Custom" over default numbers.
    const ok = typeof saved === 'string' && (CUSTOM.test(saved)
      ? Boolean(window.OGData.periodOf(saved, table)?.custom)
      : Object.hasOwn(table, saved) && typeof table[saved]?.label === 'string');
    if (saved !== null && !ok) keepIn.clear();
    load(r, ok ? saved : DEFAULT[r.kind], { first: true });
    return true;
  }

  // The address changed while this channel/video stayed open (Studio's own links, back/forward).
  // Follow it only when the tab named in the address itself changed, so Studio tidying the address
  // (adding /tab-overview/period-default, a query string) never undoes a tab the user picked here.
  function followUrl(r) {
    if (!r.seg) return;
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
  const LIST = /^\/channel\/[^/]+\/(videos|content)(\/|$)/;
  const waited = { content: 0 }, seen = {};
  function watchNative() {
    if (document.hidden) return;
    const ds = document.documentElement.dataset, path = location.pathname;
    if (!LIST.test(path)) { waited.content = 0; return; }
    if (ds.ogContent !== '1' || seen.content) return;
    if (document.querySelector('ytcp-content-section, ytcp-video-section')?.getBoundingClientRect().height > 200) { seen.content = true; return; }
    waited.content += 400;
    if (waited.content < 30000) return;
    try { sessionStorage.setItem('og.rebuilt.until', String(Date.now() + 3600000)); } catch { /* optional */ }
    location.replace(location.href);
  }

  function tick() {
    renameNav();
    watchNative();
    syncDark();
    const r = route();
    if (!r) { failedHref = ''; failedKey = null; activeHref = location.href; if (root) stop(); return; }
    if (failedKey) {
      if (r.key === failedKey) return;
      failedHref = ''; failedKey = null;
    }
    if (root && (!root.isConnected || activeKey !== r.key)) stop();
    if (root && location.href !== activeHref) {
      activeHref = location.href;
      followUrl(r);
      return;
    }
    if (!root && start(r)) activeHref = location.href;
  }

  setInterval(tick, 400);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => resizeFn?.(), 150); });
  tick();
})();
