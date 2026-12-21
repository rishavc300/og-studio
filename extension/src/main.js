// OG Studio: decides when to take over the page. Any failure puts normal Studio back.
(() => {
  const PAGE = /^\/channel\/([^/]+)\/analytics(?:\/(hub_(overview|content|audience|revenue|trends)|tab-(overview|content|audience|earn_revenue|trends)(?:\/period-[^/]+)?))?\/?$/;
  const ON = 'og-active';
  let root = null, token = 0, activeHref = '', activeChannel = null, failedHref = '', resizeFn = null;

  const tabFromPath = (seg) => {
    if (!seg) return 'Overview';
    if (/content/.test(seg)) return 'Content';
    if (/audience/.test(seg)) return 'Audience';
    if (/revenue/.test(seg)) return 'Revenue';
    if (/trends/.test(seg)) return 'Trends';
    return 'Overview';
  };

  const store = {
    get() { try { return localStorage.getItem('og.period'); } catch { return null; } },
    set(v) { try { localStorage.setItem('og.period', v); } catch { /* optional */ } },
  };

  // The old Realtime card keeps updating while the page is open.
  let liveChannel = null, liveCtx = null;
  setInterval(async () => {
    const old = root?.querySelector('.og-rt');
    if (!old || !liveChannel || document.hidden) return;
    try {
      const rt = await window.OGData.getRealtime(liveChannel);
      const fresh = rt && window.OGUI.realtimeCard(rt, liveCtx);
      if (fresh && old.isConnected) old.replaceWith(fresh);
    } catch (e) { /* keep the last numbers */ }
  }, 60000);

  function stop() {
    ++token;
    document.documentElement.classList.remove(ON);
    root?.remove();
    root = null; resizeFn = null; activeChannel = null; liveChannel = null; liveCtx = null; tabCache = null;
  }

  // Reuses Studio's own buttons/tabs so these keep working however YouTube routes them.
  function clickReal(...names) {
    const wants = names.map((x) => x.toLowerCase());
    const nodes = document.querySelectorAll('button, [role="button"], tp-yt-paper-tab, yt-tab-shape, a');
    for (const el of nodes) {
      if (el.closest('#og-root')) continue;
      const t = (el.textContent || '').trim().toLowerCase();
      const a = (el.getAttribute('aria-label') || '').trim().toLowerCase();
      if (wants.includes(t) || wants.includes(a)) { el.click(); return true; }
    }
    return false;
  }
  let state = { tab: 'Overview', sub: null };
  let tabCache = null;
  const go = (url) => { location.href = url; };

  // Same links the old See more buttons used. Studio still serves these reports on new-layout channels.
  function exploreUrl(ch, periodKey, kind, card) {
    const p = window.OGData.periodOf(periodKey).url;
    const base = `/channel/${ch}/analytics/tab-overview/period-${p}/explore?entity_type=CHANNEL&entity_id=${ch}&time_period=${p}`;
    const tail = (m, dim) => `&explore_type=TABLE_AND_CHART&metric=${m}&granularity=DAY&t_metrics=${m}${dim ? `&dimension=${dim}` : ''}&o_column=${m}&o_direction=ANALYTICS_ORDER_DIRECTION_DESC`;
    if (kind === 'live') return `${base}&explore_type=SUBSCRIBERS`;
    if (kind === 'latest') return `${base}&explore_type=LATEST_ACTIVITY`;
    if (kind === 'top') return `${base}${tail('EXTERNAL_VIEWS', 'VIDEO')}&t_metrics=AVERAGE_WATCH_TIME&t_metrics=AVERAGE_WATCH_PERCENTAGE`;
    if (kind === 'key') return `${base}${tail('EXTERNAL_VIEWS', 'VIDEO')}&metrics_computation_type=DELTA&t_metrics=EXTERNAL_WATCH_TIME&t_metrics=SUBSCRIBERS_NET_CHANGE&t_metrics=TOTAL_ESTIMATED_EARNINGS`;
    const cfg = card?.config || {};
    const tc = cfg.tableCardConfig || cfg.tableCardByContentTypeCardConfig?.tableCardConfig;
    const m = tc?.metrics?.[0] || cfg.keyMetricCardConfig?.metricTabConfigs?.[0]?.metric || 'EXTERNAL_VIEWS';
    return base + tail(m, tc?.dimension || 'VIDEO');
  }
  async function load(channelId, periodKey) {
    const mine = ++token;
    const { OGData, OGUI, OGTabs } = window;
    const ctx = {
      periodKey, PERIODS: OGData.PERIODS,
      onPeriod: (k) => { store.set(k); tabCache = null; root?.classList.add('og-busy'); load(channelId, k); },
      onTab: (t) => { state = { tab: t, sub: null }; tabCache = null; root?.classList.add('og-busy'); load(channelId, periodKey); },
      onSub: (k) => {
        state.sub = k;
        if (!tabCache || tabCache.tab !== state.tab || tabCache.channelId !== channelId || tabCache.periodKey !== periodKey || !root) return;
        try { window.OGTabs.render(root, { ...ctx, data: tabCache.data, tab: state.tab, sub: k }); }
        catch (e) { console.warn('[OG Studio] showing normal Studio:', e); failedHref = location.href; stop(); }
      },
      goTab: (t) => { state = { tab: t, sub: null }; tabCache = null; load(channelId, periodKey); },
      advanced: () => { if (!clickReal('Advanced mode')) go(exploreUrl(channelId, periodKey, 'key')); },
      onAsk: () => { clickReal('Ask Studio'); },
      research: (q) => { if (clickReal('Research', 'Trends', 'Inspiration')) return; go(`/channel/${channelId}/analytics/hub_research` + (q ? `?query=${encodeURIComponent(q)}` : '')); },
      explore: (kind, card) => go(exploreUrl(channelId, periodKey, kind, card)),
      video: (id) => go(`/video/${id}/analytics/tab-overview/period-default`),
      onResize: (fn) => { resizeFn = fn; },
    };
    try {
      if (state.tab === 'Overview') {
        const data = await OGData.getOverview(channelId, periodKey);
        if (mine !== token || !root) return;
        root.classList.remove('og-busy');
        OGUI.render(root, { ...ctx, data });
        liveChannel = channelId; liveCtx = ctx;
      } else {
        let data = await OGData.getTab(channelId, periodKey, state.tab);
        if (mine !== token || !root) return;
        if (state.tab === 'Revenue' && data.monetized === false) {
          state = { tab: 'Overview', sub: null };
          const ov = await OGData.getOverview(channelId, periodKey);
          if (mine !== token || !root) return;
          root.classList.remove('og-busy');
          OGUI.render(root, { ...ctx, data: ov });
          liveChannel = channelId; liveCtx = ctx;
          return;
        }
        tabCache = { tab: state.tab, channelId, periodKey, data };
        root.classList.remove('og-busy');
        OGTabs.render(root, { ...ctx, data, tab: state.tab, sub: state.sub });
      }
    } catch (e) {
      console.warn('[OG Studio] showing normal Studio:', e);
      if (mine === token) { failedHref = location.href; stop(); }
    }
  }

  function isDark() {
    if (document.documentElement.hasAttribute('dark')) return true;
    return /DARK/.test(window.ytcfg?.get?.('INNERTUBE_CONTEXT')?.client?.userInterfaceTheme || '') && !document.documentElement.hasAttribute('light');
  }

  function syncDark() {
    if (!root) return;
    root.classList.toggle('og-dark', isDark());
  }

  function start(channelId, routeSeg) {
    const host = document.querySelector('main#main');
    if (!host || !window.ytcfg) return false;
    activeChannel = channelId;
    tabCache = null;
    state = { tab: tabFromPath(routeSeg), sub: null };
    document.documentElement.classList.add(ON);
    root = window.OGUI.el('div', 'og-root');
    root.id = 'og-root';
    syncDark();
    root.append(window.OGUI.el('div', 'og-loading', 'Loading…'));
    host.append(root);
    const saved = store.get();
    load(channelId, window.OGData.PERIODS[saved] || String(saved).startsWith('custom:') ? saved : 'month');
    return true;
  }

  function renameNav() {
    for (const a of document.querySelectorAll('a[href*="/analytics"]')) {
      if (a.closest('#og-root')) continue;
      if (!a.closest('ytcp-navigation-drawer, tp-yt-paper-icon-item, nav, #navigation-menu')) continue;
      const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.trim() === 'Insights') n.nodeValue = n.nodeValue.replace('Insights', 'Analytics');
    }
    if (root && document.title.startsWith('Channel insights')) document.title = document.title.replace('Channel insights', 'Channel analytics');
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

  // Only runs when native old Analytics mode is active (unused in v1.1.7+ hub_overview mode).
  let revChannel = null, revKnown = null;
  function checkRevenue() {
    if (document.documentElement.dataset.ogNative !== '1') return;
    const html = document.documentElement, path = location.pathname;
    if (!path.includes('/analytics')) return;
    const ch = window.ytcfg?.get?.('CHANNEL_ID');
    if (!ch) return;
    const key = `og.rev.${ch}`;
    if (revChannel !== ch) {
      revChannel = ch; revKnown = null;
      try { html.classList.toggle('og-no-revenue', localStorage.getItem(key) === '0'); } catch { /* optional */ }
      window.OGData.revenueStatus(ch).then((has) => {
        if (revChannel !== ch) return;
        revKnown = has;
        html.classList.toggle('og-no-revenue', has === false);
        if (has === null) return;
        try { localStorage.setItem(key, has ? '1' : '0'); } catch { /* optional */ }
      });
    }
    if (revKnown === false && path.includes('/analytics/tab-earn_revenue')) {
      location.replace(path.replace(/tab-earn_revenue/, 'hub_overview'));
    }
  }

  function tick() {
    renameNav();
    watchNative();
    checkRevenue();
    syncDark();
    const m = location.pathname.match(PAGE);
    if (!m) { failedHref = ''; activeHref = location.href; if (root) stop(); return; }
    if (location.href === failedHref) return;
    if (root && (!root.isConnected || activeChannel !== m[1])) stop();
    if (location.href !== activeHref) {
      failedHref = '';
      if (root && activeChannel === m[1]) { activeHref = location.href; return; }
    }
    if (!root && start(m[1], m[2])) activeHref = location.href;
  }

  setInterval(tick, 400);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => resizeFn?.(), 150); });
  tick();
})();
