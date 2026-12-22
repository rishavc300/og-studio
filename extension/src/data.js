// OG Studio: ALL reading of Studio data lives in this file.
// If YouTube changes something, this is the only file that should need fixing.
(() => {
  const ORIGIN = 'https://studio.youtube.com';
  // Built per load so month and year names stay current. `type` = Studio's period name.
  function buildPeriods(now = new Date()) {
    const mon = (k) => new Date(now.getFullYear(), now.getMonth() - k, 1).toLocaleDateString('en-US', { month: 'long' });
    return {
      week: { type: 'WEEK', url: 'week', label: 'Last 7 days', days: 7 },
      month: { type: 'FOUR_WEEKS', url: '4_weeks', label: 'Last 28 days', days: 28 },
      quarter: { type: 'QUARTER', url: 'quarter', label: 'Last 90 days', days: 90 },
      year: { type: 'YEAR', url: 'year', label: 'Last 365 days', days: 365 },
      lifetime: { type: 'LIFETIME', url: 'lifetime', label: 'Lifetime', days: null, gap: true, noPrev: true },
      y0: { type: 'CURRENT_YEAR', url: 'current_year', label: String(now.getFullYear()), days: null },
      y1: { type: 'MINUS_1_YEAR', url: 'minus_1_year', label: String(now.getFullYear() - 1), days: null, gap: true },
      m0: { type: 'CURRENT_MONTH', url: 'current_month', label: mon(0), days: null },
      m1: { type: 'MINUS_1_MONTH', url: 'minus_1_month', label: mon(1), days: null },
      m2: { type: 'MINUS_2_MONTH', url: 'minus_2_month', label: mon(2), days: null, gap: true },
    };
  }
  // Periods for one video. "Since published" is Studio's default there.
  function buildVideoPeriods(now = new Date()) {
    const p = buildPeriods(now);
    return {
      since_publish: { type: 'SINCE_PUBLISH', url: 'since_publish', label: 'Since published', days: null, noPrev: true, gap: true },
      week: p.week,
      month: p.month,
      quarter: p.quarter,
      year: { ...p.year, gap: true },
      first_week: { type: 'FIRST_WEEK', url: 'first_week', label: 'First 7 days', days: 7, noPrev: true },
      first_month: { type: 'FIRST_FOUR_WEEKS', url: 'first_4_weeks', label: 'First 28 days', days: 28, noPrev: true, gap: true },
      y0: p.y0, y1: p.y1, m0: p.m0, m1: p.m1, m2: p.m2,
    };
  }
  // No prototype, so a stored key like "constructor" can never pass for a period.
  const PERIODS = Object.create(null), VPERIODS = Object.create(null);
  let builtFor = '';
  // A tab left open into a new month would keep the old month names: rebuild in place.
  function fresh() {
    const now = new Date(), stamp = now.getFullYear() + '-' + now.getMonth();
    if (stamp === builtFor) return;
    builtFor = stamp;
    Object.assign(PERIODS, buildPeriods(now));
    Object.assign(VPERIODS, buildVideoPeriods(now));
  }
  fresh();
  // Custom ranges are keyed "custom:20261012,20261021" (end date is exclusive, as Studio sends it).
  // Anything unknown or malformed gets the table's default period.
  const periodOf = (key, table = PERIODS) => {
    fresh();
    const t = table && typeof table === 'object' ? table : PERIODS;
    const fallback = t.since_publish || t.month || Object.values(t)[0];
    const s = String(key ?? '');
    if (!s.startsWith('custom:')) return Object.hasOwn(t, s) ? t[s] : fallback;
    const m = /^custom:(\d{8}),(\d{8})$/.exec(s);
    if (!m) return fallback;
    const a = Number(m[1]), b = Number(m[2]);
    // NaN unless it is a real calendar day (no 20261340, no Feb 30).
    const d = (n) => {
      const y = Math.floor(n / 1e4), mo = Math.floor(n / 100) % 100 - 1, day = n % 100;
      const date = new Date(y, mo, day);
      return date.getFullYear() === y && date.getMonth() === mo && date.getDate() === day ? date.getTime() : NaN;
    };
    const start = d(a), end = d(b);
    if (a < 19000101 || b <= a || Number.isNaN(start) || Number.isNaN(end)) return fallback;
    return { custom: { inclusiveStart: a, exclusiveEnd: b }, url: `${start},${end - 864e5}`, label: 'Custom', days: null, noPrev: true };
  };
  const METRICS = {
    EXTERNAL_VIEWS: { key: 'views', label: 'Views' },
    EXTERNAL_WATCH_TIME: { key: 'watch', label: 'Watch time (hours)' },
    SUBSCRIBERS_NET_CHANGE: { key: 'subs', label: 'Subscribers' },
    TOTAL_ESTIMATED_EARNINGS: { key: 'revenue', label: 'Estimated revenue' },
    VIDEO_THUMBNAIL_IMPRESSIONS: { key: 'count', label: 'Thumbnail impressions' },
    VIDEO_THUMBNAIL_IMPRESSIONS_VTR: { key: 'pct', label: 'Thumbnail click-through rate' },
    AVERAGE_WATCH_TIME: { key: 'time', label: 'Average view duration' },
    ESTIMATED_UNIQUE_VIEWERS_LAST28_DAYS: { key: 'count', label: 'Monthly audience' },
    POST_IMPRESSIONS: { key: 'count', label: 'Impressions' },
    POST_LIKES: { key: 'count', label: 'Likes' },
    POST_SUBSCRIBERS_NET_CHANGE: { key: 'subs', label: 'Subscribers' },
    RATINGS_LIKES: { key: 'count', label: 'Likes' },
    ENGAGED_VIEWS: { key: 'views', label: 'Engaged views' },
    MEMBERS_NET_CHANGE: { key: 'count', label: 'Total members' },
    TRANSACTION_COUNT: { key: 'count', label: 'Purchases' },
    APPROVED_REVENUE: { key: 'revenue', label: 'Earned revenue' },
    TOTAL_SALES: { key: 'revenue', label: 'Total sales' },
    ORDERS_COUNT: { key: 'count', label: 'Orders' },
    AFFILIATE_OFFER_CLICKS: { key: 'count', label: 'Product clicks' },
    ESTIMATED_UNIQUE_VIEWERS: { key: 'count', label: 'Unique viewers' },
    EPM: { key: 'revenue', label: 'RPM' },
    CPM: { key: 'revenue', label: 'Playback-based CPM' },
    SHORTS_FEED_IMPRESSIONS: { key: 'count', label: 'Shown in feed' },
    SHORTS_FEED_IMPRESSIONS_VTR: { key: 'pct', label: 'Viewed vs swiped away' },
    LIKES_PER_LIKES_PLUS_DISLIKES_PERCENT: { key: 'pct', label: 'Likes (vs. dislikes)' },
    RATINGS_DISLIKES: { key: 'count', label: 'Dislikes' },
    SHARINGS: { key: 'count', label: 'Shares' },
    AVERAGE_WATCH_PERCENTAGE: { key: 'pct', label: 'Average percentage viewed' },
  };
  const metricDef = (name) => METRICS[name] || { key: 'count', label: name.toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) };

  const cookie = (n) => (document.cookie.split('; ').find((c) => c.startsWith(n + '=')) || '').slice(n.length + 1);
  const sha1 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

  // Studio only accepts SAPISIDHASH first: the 1P/3P hashes alone answer 401 (checked live).
  // Browsers that block the plain SAPISID cookie still have a 3P or 1P copy with the same value.
  async function headers() {
    const s0 = cookie('SAPISID');
    const s1 = cookie('__Secure-1PAPISID');
    const s3 = cookie('__Secure-3PAPISID');
    const main = s0 || s3 || s1;
    if (!main) throw new Error('not signed in');
    const ts = Math.floor(Date.now() / 1000);
    const hash = async (name, secret) => `${name} ${ts}_${await sha1(`${ts} ${secret} ${ORIGIN}`)}`;
    const parts = [await hash('SAPISIDHASH', main)];
    if (s1) parts.push(await hash('SAPISID1PHASH', s1));
    if (s3) parts.push(await hash('SAPISID3PHASH', s3));
    const h = {
      'Content-Type': 'application/json',
      Authorization: parts.join(' '),
      'X-Origin': ORIGIN,
      'X-Goog-AuthUser': String(window.ytcfg.get('SESSION_INDEX') || 0),
    };
    const page = window.ytcfg.get('DELEGATED_SESSION_ID');
    if (page) h['X-Goog-PageId'] = page;
    return h;
  }

  // Errors carry `status` (the HTTP code, or 0 for a timeout) so callers can tell 401/403/429 from 400/5xx.
  const TIMEOUT_MS = 15000;
  async function post(path, body) {
    const ctx = window.ytcfg?.get?.('INNERTUBE_CONTEXT');
    if (!ctx) throw new Error('no innertube context');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      const r = await fetch('/youtubei/v1/' + path + '?alt=json', {
        method: 'POST', credentials: 'include', headers: await headers(),
        body: JSON.stringify({ ...body, context: ctx }), signal: abort.signal,
      });
      if (!r.ok) {
        const err = new Error(path + ' ' + r.status);
        err.status = r.status;
        throw err;
      }
      return await r.json(); // awaited here so the timeout also covers a stalled body
    } catch (e) {
      if (!abort.signal.aborted) throw e;
      const err = new Error(path + ' timed out');
      err.status = 0;
      err.timeout = true;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  const currency = () => window.ytcfg?.get?.('USER_SETTINGS')?.cmsSettings?.currency
    || window.ytcfg?.get?.('USER_SETTINGS')?.currency
    || window.ytcfg?.get?.('CURRENCY')
    || 'USD';
  const timePeriod = (periodKey, table = PERIODS) => {
    const p = periodOf(periodKey, table);
    return p.custom ? { dateIdRange: p.custom } : { timePeriodType: 'ANALYTICS_TIME_PERIOD_TYPE_' + p.type };
  };
  const screenConfig = (entity, period) => ({
    currency: currency(), entity, timePeriod: period, timeZoneOffsetSecs: -new Date().getTimezoneOffset() * 60,
  });

  const cardOk = (c) => Boolean(c) && !c.isFailed;
  const kmTabs = (c) => (cardOk(c) ? c.keyMetricCardData?.keyMetricTabs?.length || 0 : 0);
  // 400 = one bad card config sank the whole request, 5xx = server fault: asking card by card can save the rest.
  const worthRetry = (e) => e?.status === 400 || (e?.status >= 500 && e?.status <= 599);
  // Signed out, not allowed, or rate limited: more requests cannot help and can make it worse.
  const mustStop = (e) => e?.status === 401 || e?.status === 403 || e?.status === 429 || Boolean(e?.timeout);
  const RETRY_AT_ONCE = 4;

  // One request for every card, then one retry for each card that failed, a few at a time.
  // byIndex lines up with cardConfigs and holds null where a card could not be loaded.
  // `loose` is set instead when Studio sent a different number of cards, so places can't be trusted
  // (`strict` retries card by card in that case). No card-by-card requests ever follow a 401, 403 or 429.
  async function fetchCards(base, cardConfigs, { strict = false } = {}) {
    const n = cardConfigs.length;
    let byIndex = null, err = null;
    try {
      const cards = (await post('yta_web/get_cards', { ...base, cardConfigs })).cards || [];
      if (cards.length === n) byIndex = cards.slice();
      else if (!strict) return { byIndex: null, loose: cards, failed: [], err: null, stopped: false };
    } catch (e) {
      err = e;
      if (!worthRetry(e) || n <= 1) return { byIndex: null, loose: null, failed: [], err, stopped: mustStop(e) };
    }
    if (!byIndex) byIndex = cardConfigs.map(() => null);
    const failedIdx = [], todo = [];
    byIndex.forEach((c, i) => {
      if (cardOk(c)) return;
      failedIdx.push(i);
      if (err || cardConfigs[i]?.failureMode !== 'ANALYTICS_CARD_FAILURE_MODE_HIDE') todo.push(i);
    });
    let next = 0, stopped = false;
    const worker = async () => {
      while (!stopped && next < todo.length) {
        const i = todo[next++];
        try {
          const c = (await post('yta_web/get_cards', { ...base, cardConfigs: [cardConfigs[i]] })).cards?.[0];
          byIndex[i] = cardOk(c) ? c : null;
        } catch (e) {
          byIndex[i] = null;
          if (mustStop(e)) stopped = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(RETRY_AT_ONCE, todo.length) }, worker));
    // Also clears failed cards that were never retried because the retries had to stop or were HIDE-mode.
    for (const i of failedIdx) if (!cardOk(byIndex[i])) byIndex[i] = null;
    return { byIndex, loose: null, failed: failedIdx.filter((i) => !byIndex[i]), err, stopped };
  }
  const withoutEarnings = (cfg) => ({
    ...cfg,
    keyMetricCardConfig: {
      ...cfg.keyMetricCardConfig,
      metricTabConfigs: (cfg.keyMetricCardConfig.metricTabConfigs || []).filter((m) => m.metric !== 'TOTAL_ESTIMATED_EARNINGS'),
    },
  });

  async function getScreen(channelId, periodKey, tab = 'OVERVIEW') {
    const { cardConfigs, tab: tabLayout, slots } = window.OGSpecs.forTab(tab, channelId);
    const base = { screenConfig: screenConfig({ channelId }, timePeriod(periodKey)), fetchingType: 'FETCHING_TYPE_FOREGROUND' };
    const got = await fetchCards(base, cardConfigs);
    const err = got.err;
    // Nothing came back and nothing was retried: only Overview's key metrics get one more try below.
    if (err && !got.byIndex && !(tab === 'OVERVIEW' && worthRetry(err))) throw err;
    const byIndex = got.byIndex;
    // Failed cards are null in byIndex, so a tab can say "Couldn't load" and not "Nothing to show".
    let cards = byIndex ? byIndex.filter(Boolean) : (got.loose || []);
    if (tab === 'OVERVIEW' && !got.stopped) {
      // Roles that can't see revenue get no key metrics at all while earnings are asked for.
      const kmIdx = cardConfigs.findIndex((c) => c.keyMetricCardConfig);
      const kmCard = kmIdx >= 0 ? (byIndex ? byIndex[kmIdx] : firstCard(cards, 'KEY_METRIC_CARD')) : null;
      if (kmIdx >= 0 && !kmTabs(kmCard)) {
        try {
          const retry = (await post('yta_web/get_cards', { ...base, cardConfigs: [withoutEarnings(cardConfigs[kmIdx])] })).cards?.[0] || null;
          if (kmTabs(retry)) {
            if (byIndex) byIndex[kmIdx] = retry;
            cards = byIndex ? byIndex.filter(Boolean) : [retry, ...cards.filter((c) => !c.keyMetricCardData)];
          }
        } catch { /* leave as is */ }
      }
    }
    if (!cards.length && (err || got.failed.length)) throw err || new Error('all cards failed');
    return tabLayout
      ? { cards, byIndex, slots, failed: got.failed, cardConfigs, layout: { desktopLayout: { tabs: [tabLayout] } } }
      : { cards, byIndex, slots, failed: got.failed, cardConfigs };
  }

  const earningsCard = (entity, period) => ({
    screenConfig: screenConfig(entity, { timePeriodType: 'ANALYTICS_TIME_PERIOD_TYPE_' + period }),
    cardConfigs: [{
      autoUpdateInterval: 'ANALYTICS_AUTO_UPDATE_INTERVAL_NEVER',
      failureMode: 'ANALYTICS_CARD_FAILURE_MODE_HIDE',
      keyMetricCardConfig: { metricTabConfigs: [{ metric: 'TOTAL_ESTIMATED_EARNINGS' }] },
    }],
    fetchingType: 'FETCHING_TYPE_FOREGROUND',
  });
  // true = has earned, false = Studio cleanly says nothing earned, null = the card failed so we can't tell.
  async function hasEarned(entity, period) {
    const card = (await post('yta_web/get_cards', earningsCard(entity, period))).cards?.[0];
    if (!cardOk(card)) return null;
    if (!kmTabs(card)) return false;
    return (metricsOf(card).find((m) => m.key === 'revenue')?.total || 0) > 0;
  }
  const RECHECK_MS = 60000;

  // Revenue shows on monetized channels, and on channels that lost monetization after earning.
  // true / false, or null if the check failed. A failed check is never remembered as "never earned":
  // it is kept for a minute (to avoid request storms) and then asked again.
  const monCache = Object.create(null);
  function revenueStatus(channelId) {
    const hit = monCache[channelId];
    if (hit && (!hit.until || Date.now() < hit.until)) return hit.p;
    const entry = { until: 0 };
    entry.p = (async () => {
      let has = null;
      try {
        const d = await post('creator/get_creator_channels', { channelIds: [channelId], mask: { channelId: true, monetizationStatus: true } });
        if (d.channels?.[0]?.monetizationStatus === 'CHANNEL_MONETIZATION_STATUS_ACTIVE') return true;
        has = await hasEarned({ channelId }, 'LIFETIME');
      } catch (e) {
        console.warn('[OG Studio]', e);
      }
      if (has === null) entry.until = Date.now() + RECHECK_MS;
      return has;
    })();
    monCache[channelId] = entry;
    return entry.p;
  }
  const isMonetized = async (channelId) => (await revenueStatus(channelId)) === true;

  // The same question for one video: true if its channel earns or the video itself has earned,
  // false if it cleanly has not, null if the check failed (asked again after a minute).
  const videoMonCache = Object.create(null);
  function videoRevenueStatus(videoId, channelId) {
    const hit = videoMonCache[videoId];
    if (hit && (!hit.until || Date.now() < hit.until)) return hit.p;
    const entry = { until: 0 };
    entry.p = (async () => {
      let has = null;
      try {
        if (channelId && (await revenueStatus(channelId)) === true) return true;
        has = await hasEarned({ videoId }, 'SINCE_PUBLISH');
      } catch (e) {
        console.warn('[OG Studio]', e);
      }
      // A video can start earning later, so "no" is asked again too, only less often.
      if (has !== true) entry.until = Date.now() + (has === null ? RECHECK_MS : 5 * RECHECK_MS);
      return has;
    })();
    videoMonCache[videoId] = entry;
    return entry.p;
  }

  const colValues = (col) => {
    for (const v of Object.values(col || {})) if (v && Array.isArray(v.values)) return v.values;
    return [];
  };
  const CARD_DATA_KEY = {
    KEY_METRIC_CARD: 'keyMetricCardData',
    TABLE_CARD: 'tableCardData',
    LATEST_ACTIVITY_CARD: 'latestActivityCardData',
    ENTITY_SNAPSHOT_CARD: 'entitySnapshotCardData',
    PERSONALIZED_HEADER_CARD: 'personalizedHeaderCardData',
    ANALYSIS_DRIVER_CARD: 'analysisDriverCardData',
    METRICS_ANALYSES_CARD: 'metricsAnalysesCardData',
  };
  const firstCard = (cards, type) => cards.find((c) => c?.loggingConfig?.cardType === 'ANALYTICS_CARD_CONFIG_TYPE_' + type)
    || (CARD_DATA_KEY[type] ? cards.find((c) => c && c[CARD_DATA_KEY[type]]) : undefined);
  const videoMap = (card) => {
    const m = {};
    for (const v of card?.sideEntities?.videos || []) {
      const e = v.entityData;
      if (!e?.videoId) continue;
      const t = e.thumbnailDetails?.thumbnails || [];
      m[e.videoId] = {
        id: e.videoId, title: e.title || '', lengthSeconds: Number(e.lengthSeconds) || 0,
        published: Number(e.timePublishedSeconds) * 1000 || null,
        thumb: (t.find((x) => x.width >= 160) || t[t.length - 1] || {}).url || '',
        thumb43: (t.find((x) => x.width && Math.abs(x.width / x.height - 4 / 3) < 0.02 && x.width >= 300) || {}).url || '',
      };
    }
    return m;
  };

  function metricsOf(card) {
    const tabs = card?.keyMetricCardData?.keyMetricTabs;
    if (!tabs?.length) throw new Error('no key metrics');
    return tabs.map((t) => {
      const p = t.primaryContent;
      const r = p?.typicalPerformanceTotal?.typicalRange;
      return {
        ...metricDef(t.metricTabConfig?.metric || ''),
        total: typeof p?.total === 'number' && !(t.metricTabConfig?.metric === 'POST_SUBSCRIBERS_NET_CHANGE' && !p.total) ? p.total : null,
        previous: typeof p?.previousTotal === 'number' ? p.previousTotal : null,
        typical: r ? { low: r.lowerBound, high: r.upperBound } : null,
        series: (p?.mainSeries?.datums || []).map((d) => ({ x: d.x, y: d.y })),
        monthly: null,
        clock: (p?.anomalies || []).some((a) => /TEMP/.test(a.permanence || '')),
        warn: (p?.anomalies || []).find((a) => /PERMANENT/.test(a.permanence || '') && /INFORMATION/.test(a.impact || '') && a.endDate > (p?.mainSeries?.datums?.[0]?.x || 0)) ? true : false,
        // Days YouTube hasn't finished counting: the old chart stops the line and shades them grey.
        missingFrom: (p?.anomalies || []).find((a) => /TEMP/.test(a.permanence || '') && /DATA_MI/.test(a.impact || ''))?.startDate ?? null,
      };
    });
  }
  const readMetrics = (cards) => metricsOf(firstCard(cards, 'KEY_METRIC_CARD'));

  function readTop(cards) {
    const card = firstCard(cards, 'TABLE_CARD');
    if (!card || card.isHidden) return [];
    const t = card?.tableCardData?.mainTableData;
    if (!t) return [];
    const ids = colValues(t.dimensionColumns?.[0]);
    const col = (type) => colValues(t.metricColumns?.find((c) => c.metric?.type === type));
    const avg = col('AVERAGE_WATCH_TIME'), pct = col('AVERAGE_WATCH_PERCENTAGE'), views = col('EXTERNAL_VIEWS');
    const vids = videoMap(card);
    return ids.map((id, i) => ({ ...(vids[id] || { id, title: '' }), avgMs: avg[i] ?? null, avgPct: pct[i] ?? null, views: views[i] ?? null }));
  }

  // The 48 hour chart is always there; the 60 minute one when Studio sends it.
  // `top` lists videos on a channel and traffic sources (raw names like YT_SEARCH) on a video: see topKind.
  function readRealtime(cards) {
    const card = firstCard(cards, 'LATEST_ACTIVITY_CARD');
    if (!card || card.isHidden || card.isFailed) return null;
    const d = card.latestActivityCardData;
    const datas = (d?.datas || []).filter(Boolean);
    const named = (re) => datas.find((x) => { try { return re.test(JSON.stringify(x.timePeriod ?? '')); } catch { return false; } });
    const d48 = named(/48_HOURS/) || datas[0];
    if (!d48) return null;
    const d60 = named(/60_MINUTES/) || (datas[1] !== d48 ? datas[1] : null) || null;
    const vids = videoMap(card);
    const series = (data) => colValues(data?.mainChartData?.metricColumns?.[0]);
    const sum = (list) => list.reduce((a, b) => a + (Number(b) || 0), 0);
    const top = (data) => {
      const ids = colValues(data?.topEntitiesData?.dimensionColumns?.[0]);
      const counts = colValues(data?.topEntitiesData?.metricColumns?.[0]);
      return ids.map((id, i) => ({ ...(vids[id] || { id, title: '' }), views: counts[i] ?? null }));
    };
    const kindOf = (data) => data?.topEntitiesData?.dimensionColumns?.[0]?.dimension?.type || null;
    const hours = series(d48), top48 = top(d48);
    const hours60 = d60 ? series(d60) : [];
    const top60 = d60 ? top(d60) : [];
    // Studio names the kind. If it ever stops: rows that match no video are traffic sources.
    const rows = top48.length ? top48 : top60;
    const guess = rows.length ? (rows.every((r) => vids[r.id]) ? 'VIDEO' : 'TRAFFIC_SOURCE_TYPE') : null;
    return {
      subs: colValues(d?.lifetimeSubsData?.metricColumns?.[0])[0] ?? null,
      hours, views48: sum(hours), top: top48,
      hours60, views60: d60 ? sum(hours60) : null, top60,
      topKind: kindOf(d48) || kindOf(d60) || guess,
    };
  }

  function readLatest(cards) {
    const card = firstCard(cards, 'ENTITY_SNAPSHOT_CARD');
    if (!card || card.isHidden) return null;
    const d = card?.entitySnapshotCardData;
    const id = d?.video?.externalVideoId;
    if (!id) return null;
    const rank = d.ranking?.entities || [];
    return {
      ...(videoMap(card)[id] || { id, title: '' }),
      rank: rank.find((e) => e.entity?.videoId === id)?.rank ?? null, rankOf: rank.length,
      rows: (d.metricsTable?.metricRows || []).map((r) => ({ type: r.metric?.type, value: r.value?.double ?? r.value?.integer ?? (r.value?.int64 != null ? Number(r.value.int64) : null), trend: r.trend })),
    };
  }

  function readDriver(cards) {
    const card = firstCard(cards, 'ANALYSIS_DRIVER_CARD');
    const c = card?.driverContainer;
    if (!c?.title || card.isHidden) return null;
    const m = card.analysisDriverCardData?.metricTypicalPerformanceCardData;
    const r = m?.stats?.typicalRange;
    return {
      title: c.title, subtitle: c.subtitle || '',
      rows: (c.rows || []).map((x) => ({ text: (x.paragraphs || []).join(' '), link: x.buttonLabel || '', url: x.externalUrl || '' })),
      metric: m && r ? { title: m.title, subtitle: m.subtitle, value: m.value, low: r.lowerBound, high: r.upperBound, typical: m.stats.typicalValue } : null,
    };
  }

  function readUploads(card) {
    const vids = videoMap(card);
    return [...new Set(card?.keyMetricCardData?.recentVideoIds || [])].map((id) => vids[id]?.published).filter(Boolean);
  }

  function readAnalyses(card) {
    const list = card?.metricsAnalysesCardData?.metricAnalyses;
    if (!list?.length) return null;
    return {
      title: card.driverContainer?.title || '',
      items: list.map((a) => ({
        title: a.title, insight: a.insight || '', subs: a.subInsights || [],
        data: (a.metricDriver?.metricDriverCard?.metricData || []).map((d) => ({ type: d.type, title: d.title, value: d.currentValue, low: d.stats?.typicalRange?.lowerBound, high: d.stats?.typicalRange?.upperBound, typical: d.stats?.typicalValue })),
      })),
    };
  }

  async function getOverview(channelId, periodKey) {
    const [raw, monetized] = await Promise.all([getScreen(channelId, periodKey), isMonetized(channelId)]);
    let cards = raw.cards;
    if (!Array.isArray(cards)) throw new Error('no cards');
    // Past-month reports use the second half of the response or include analyses / secondaryMetricData.
    const km0 = firstCard(cards, 'KEY_METRIC_CARD');
    const month = Boolean(
      raw.layout?.desktopLayout?.defaultDesktopState?.selectedAnalysis === 'ANALYSIS_TYPE_MONTH'
      || firstCard(cards, 'METRICS_ANALYSES_CARD')
      || km0?.keyMetricCardData?.secondaryMetricData,
    );
    if (month) { const i = cards.findIndex((c) => c.analysisVariant && c.personalizedHeaderCardData?.hint); if (i > 0) cards = cards.slice(i); }
    const h = firstCard(cards, 'PERSONALIZED_HEADER_CARD')?.personalizedHeaderCardData;
    const part = (fn) => { try { return fn(cards); } catch (e) { console.warn('[OG Studio]', e); return null; } };
    const km = firstCard(cards, 'KEY_METRIC_CARD');
    const metrics = readMetrics(cards).filter((m) => m.total !== null && (monetized || m.key !== 'revenue')); // required: failing here falls back to normal Studio
    if (!metrics.length) throw new Error('no key metrics');
    if (month && km?.keyMetricCardData?.secondaryMetricData) {
      const daily = metricsOf(km.keyMetricCardData.secondaryMetricData.keyMetricTabs ? { keyMetricCardData: km.keyMetricCardData.secondaryMetricData } : km);
      metrics.forEach((m) => { const d = daily.find((x) => x.label === m.label); if (d) { m.monthly = m.series; m.series = d.series; } });
    }
    return {
      monetized, title: h?.title || '', subtitle: h?.subtitle || '', hint: h?.hint || '', metrics, uploads: part(() => readUploads(km)) || [],
      top: part(readTop) || [], realtime: part(readRealtime), latest: part(readLatest), driver: month ? null : part(readDriver),
      analyses: month ? part(() => readAnalyses(firstCard(cards, 'METRICS_ANALYSES_CARD'))) : null,
    };
  }

  async function getRealtime(channelId) {
    const r = await post('yta_web/get_cards', {
      screenConfig: screenConfig({ channelId }, { timePeriodType: 'ANALYTICS_TIME_PERIOD_TYPE_FOUR_WEEKS' }),
      cardConfigs: [realtimeCard(true)],
      fetchingType: 'FETCHING_TYPE_BACKGROUND',
    });
    return readRealtime(r.cards || []);
  }

  const realtimeCard = (includeSubsData) => ({
    autoUpdateInterval: 'ANALYTICS_AUTO_UPDATE_INTERVAL_REALTIME', failureMode: 'ANALYTICS_CARD_FAILURE_MODE_HIDE',
    latestActivityCardConfig: { tableLimit: 3, includeSubsData },
  });
  async function getVideoRealtime(videoId) {
    const r = await post('yta_web/get_cards', {
      screenConfig: screenConfig({ videoId }, { timePeriodType: 'ANALYTICS_TIME_PERIOD_TYPE_FOUR_WEEKS' }),
      cardConfigs: [realtimeCard(false)],
      fetchingType: 'FETCHING_TYPE_BACKGROUND',
    });
    return readRealtime(r.cards || []);
  }

  const VIDEO_TAB_IDS = { Overview: 'OVERVIEW', Reach: 'REACH', Engagement: 'ENGAGEMENT', Audience: 'AUDIENCE', Revenue: 'REVENUE' };
  // Video ids found to be Shorts. Only ever set to true: a tab without Shorts cards proves nothing.
  const shortCache = Object.create(null);

  // The first number a card files under a metric name, wherever it keeps it.
  function metricIn(node, type, depth = 0) {
    if (!node || typeof node !== 'object' || depth > 6) return null;
    if (!Array.isArray(node) && (node.metric === type || node.metric?.type === type)) {
      const v = colValues(node)[0] ?? node.value ?? node.total;
      if (typeof v === 'number') return v;
    }
    for (const child of Object.values(node)) {
      const v = metricIn(child, type, depth + 1);
      if (v !== null) return v;
    }
    return null;
  }
  // No response says "this is a Short": Shorts show by their feed numbers.
  function looksShort(cardsById) {
    const bar = cardsById.shortsEng?.stackedBarCardData?.overviewCardData;
    const stayed = Array.isArray(bar?.values) ? bar.values : colValues(bar);
    if (stayed.some((v) => Number(v) > 0)) return true;
    if (metricIn(cardsById.ret?.audienceRetentionCardData?.sumData, 'SHORTS_FEED_IMPRESSIONS_VTR') > 0) return true;
    // A long video linked from a Short also gets a little "Shorts feed" traffic. So traffic only decides
    // on a tab that has neither card above, and only when the Shorts feed is the biggest source.
    if (cardsById.shortsEng || cardsById.ret) return false;
    return tableRows(tableOf(cardsById.traffic))[0]?.dim === 'SHORTS';
  }

  // One tab of Video Analytics. cardsById maps each slot id in OGSpecs.forVideo to its card, or null when
  // it is missing or failed (failedById marks those, so the page can say "Couldn't load").
  async function getVideoTab(videoId, periodKey, tabName, opts = {}) {
    const tabId = Object.hasOwn(VIDEO_TAB_IDS, tabName) ? VIDEO_TAB_IDS[tabName] : null;
    if (!tabId) throw new Error('unknown video tab ' + tabName);
    if (!videoId) throw new Error('no video');
    const knownShort = Object.hasOwn(shortCache, videoId) ? shortCache[videoId] : null;
    const asShort = Boolean(opts.isShort ?? knownShort ?? false);
    const { cardConfigs, slots } = window.OGSpecs.forVideo(tabId, { isShort: asShort });
    const base = { screenConfig: screenConfig({ videoId }, timePeriod(periodKey, VPERIODS)), fetchingType: 'FETCHING_TYPE_FOREGROUND' };
    const [got, rev] = await Promise.all([
      fetchCards(base, cardConfigs, { strict: true }),
      Promise.resolve().then(() => videoRevenueStatus(videoId, opts.channelId)).catch(() => null), // never fatal
    ]);
    if (!got.byIndex) throw got.err || new Error('no cards');
    const byIndex = got.byIndex;
    const all = [...slots.top, ...slots.left, ...slots.right];
    const kmIdx = all.find((x) => x.id === 'km')?.idx ?? -1;
    // Roles that can't see revenue get no key metrics at all while earnings are asked for.
    if (kmIdx >= 0 && !kmTabs(byIndex[kmIdx]) && !got.stopped) {
      const cfg = cardConfigs[kmIdx], rest = withoutEarnings(cfg);
      const left = rest.keyMetricCardConfig.metricTabConfigs.length;
      if (left && left < cfg.keyMetricCardConfig.metricTabConfigs.length) {
        try {
          const retry = (await post('yta_web/get_cards', { ...base, cardConfigs: [rest] })).cards?.[0];
          if (kmTabs(retry)) byIndex[kmIdx] = retry;
        } catch { /* leave as is */ }
      }
    }
    const cardsById = {}, failedById = {};
    for (const x of all) {
      const c = byIndex[x.idx];
      cardsById[x.id] = cardOk(c) ? c : null;
      if (!cardOk(c)) failedById[x.id] = true;
    }

    const isShort = (opts.isShort != null || knownShort !== null) ? asShort : looksShort(cardsById);
    if (!isShort) delete failedById.shortsEng;
    if (cardsById.shortsEng || cardsById.ret) shortCache[videoId] = isShort;
    else if (isShort) shortCache[videoId] = true;
    // Just found out it is a Short and the caller left the choice to us: load the Shorts version of the tab.
    if (isShort && !asShort && opts.isShort == null && knownShort === null) return getVideoTab(videoId, periodKey, tabName, { ...opts, isShort: true });

    const kmCard = cardsById.km || null;
    let metrics = [];
    try { metrics = metricsOf(kmCard).filter((m) => m.total !== null); } catch { /* checked below */ }
    // Earnings in the answer itself prove the video earns, even when the status check could not tell.
    const earned = (kmCard?.keyMetricCardData?.keyMetricTabs || [])
      .find((t) => t.metricTabConfig?.metric === 'TOTAL_ESTIMATED_EARNINGS')?.primaryContent?.total;
    const monetized = rev === true || earned > 0;
    if (!monetized) metrics = metrics.filter((m) => m.key !== 'revenue');
    // A Revenue tab for a video that doesn't earn has nothing to show: say so and let the page move on.
    if (!metrics.length && !(tabId === 'REVENUE' && !monetized)) {
      const err = new Error('no key metrics');
      if (got.err) { err.cause = got.err; err.status = got.err.status; }
      throw err;
    }
    let realtime = null;
    try { realtime = cardsById.rt ? readRealtime([cardsById.rt]) : null; } catch (e) { console.warn('[OG Studio]', e); }
    return {
      monetized, isShort, tab: tabName, title: cardsById.header?.personalizedHeaderCardData?.title || '',
      metrics, realtime, cardsById, failedById, kmCard, slots,
    };
  }

  const TAB_IDS = { Content: 'CONTENT', Audience: 'AUDIENCE', Revenue: 'REVENUE', Trends: 'CONTENT_INSPIRATION' };

  // The response lists cards in layout order: header, top, left, right, for each layout.
  async function getTab(channelId, periodKey, name) {
    const id = TAB_IDS[name];
    const [raw, rev] = await Promise.all([getScreen(channelId, periodKey, id), revenueStatus(channelId)]);
    if (!Array.isArray(raw.cards)) throw new Error('no cards');
    const monetized = rev === null ? (name === 'Revenue' && raw.cards.some((c) => kmTabs(c) > 0)) : rev === true;
    if (raw.byIndex && raw.slots) {
      const failedSet = new Set(raw.failed || []);
      const slotCard = (i) => {
        if (raw.byIndex[i]) return raw.byIndex[i];
        const cfg = raw.cardConfigs?.[i];
        if (failedSet.has(i) && cfg?.failureMode !== 'ANALYTICS_CARD_FAILURE_MODE_HIDE') {
          return { isFailed: true, config: cfg };
        }
        return null;
      };
      const layouts = raw.slots.map((L) => ({
        key: L.key,
        row: L.row,
        top: L.top.map(slotCard),
        left: L.left.map(slotCard),
        right: L.right.map(slotCard),
      }));
      return { monetized, layouts, failed: raw.failed || [] };
    }
    const tab = raw.layout?.desktopLayout?.tabs?.find((t) => t.tabId === 'ANALYTICS_TAB_ID_' + id);
    if (!tab) throw new Error('no layout');
    // Fallback matcher when server returns a different card count: keep outer scope and ignore volatile nowSeconds.
    const queue = [...raw.cards];
    const cfgName = (c) => Object.keys(c || {}).find((k) => /CardConfig$/.test(k));
    const stripVolatile = (o) => {
      if (!o || typeof o !== 'object') return o;
      if (Array.isArray(o)) return o.map(stripVolatile);
      const out = {};
      for (const k of Object.keys(o).sort()) if (k !== 'nowSeconds') out[k] = stripVolatile(o[k]);
      return out;
    };
    const sameScope = (a, b) => (a?.contentAnalysisType || '') === (b?.contentAnalysisType || '')
      && (a?.monetizationType || '') === (b?.monetizationType || '');
    const take = (cfg) => {
      const name = cfgName(cfg), want = JSON.stringify(stripVolatile(cfg[name]));
      let i = queue.findIndex((c) => sameScope(c?.config, cfg) && cfgName(c?.config) === name && JSON.stringify(stripVolatile(c.config[name])) === want);
      if (i < 0) i = queue.findIndex((c) => sameScope(c?.config, cfg) && cfgName(c?.config) === name);
      return i < 0 ? null : queue.splice(i, 1)[0];
    };
    const slot = (list) => (list || []).map(take);
    const layouts = (tab.analysisLayouts || [{ cardSection: tab.cardSection }]).map((L) => {
      if (L.headerCardConfig) take(L.headerCardConfig);
      const c = L.cardSection || {};
      return {
        key: L.contentAnalysisType || L.monetizationType || 'MAIN', row: !!c.showRowTopSection,
        top: slot(c.topSectionCards), left: slot(c.leftSectionCards), right: slot(c.rightSectionCards),
      };
    });
    return { monetized, layouts };
  }

  // Generic readers for table style cards.
  const tableOf = (card) => card?.tableCardData?.mainTableData || null;
  function tableRows(t) {
    if (!t) return [];
    const dims = colValues(t.dimensionColumns?.[0]);
    const vals = t.metricColumns?.map((c) => colValues(c)) || [];
    return dims.map((d, i) => ({ dim: d, values: vals.map((v) => v[i]) }));
  }
  const entityMaps = (card) => {
    const videos = videoMap(card), channels = {}, playlists = {}, trafficSources = {};
    for (const c of card?.sideEntities?.channels || []) {
      const e = c.entityData; if (e?.channelId) channels[e.channelId] = { id: e.channelId, title: e.title, thumb: e.thumbnailDetails?.thumbnails?.[0]?.url || '', subs: e.metric?.subscriberCount != null ? Number(e.metric.subscriberCount) : null };
    }
    for (const p of card?.sideEntities?.playlists || []) {
      const e = p.entityData; if (e) playlists[e.playlistId || e.id] = e;
    }
    for (const t of card?.sideEntities?.trafficSources || []) {
      const e = t.entityData; if (e && (e.id || e.trafficSourceId)) trafficSources[e.id || e.trafficSourceId] = e;
    }
    return { videos, channels, playlists, trafficSources };
  };

  window.OGData = {
    PERIODS, VPERIODS, periodOf, revenueStatus, videoRevenueStatus, currency,
    getOverview, getRealtime, getTab, getVideoTab, getVideoRealtime,
    metricsOf, tableOf, tableRows, colValues, entityMaps,
  };
})();
