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
    const endInc = new Date(Math.floor(b / 1e4), Math.floor(b / 100) % 100 - 1, (b % 100) - 1).getTime();
    return { custom: { inclusiveStart: a, exclusiveEnd: b }, url: `${start},${endInc}`, label: 'Custom', days: null, noPrev: true };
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
  const metricDef = (name) => (Object.hasOwn(METRICS, name) ? METRICS[name] : null) || { key: 'count', label: String(name || '').toLowerCase().replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) };
  const toNum = (v) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

  const cookie = (n) => (document.cookie.split(/;\s*/).find((c) => c.startsWith(n + '=')) || '').slice(n.length + 1);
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
    const authUser = window.ytcfg?.get?.('SESSION_INDEX');
    const h = {
      'Content-Type': 'application/json',
      Authorization: parts.join(' '),
      'X-Origin': ORIGIN,
      'X-Goog-AuthUser': String(authUser != null && authUser !== '' ? authUser : 0),
    };
    const page = window.ytcfg?.get?.('DELEGATED_SESSION_ID');
    if (page) h['X-Goog-PageId'] = String(page);
    const cName = window.ytcfg?.get?.('INNERTUBE_CLIENT_NAME');
    if (cName != null && cName !== '') h['X-Youtube-Client-Name'] = String(cName);
    const cVer = window.ytcfg?.get?.('INNERTUBE_CLIENT_VERSION');
    if (cVer) h['X-Youtube-Client-Version'] = String(cVer);
    return h;
  }

  // Errors carry `status` (the HTTP code, or 0 for a timeout/parse error) so callers can tell 401/403/429 from 400/5xx.
  const TIMEOUT_MS = 15000;
  async function post(path, body, signal) {
    const ctx = window.ytcfg?.get?.('INNERTUBE_CONTEXT');
    if (!ctx) throw new Error('no innertube context');
    const abort = new AbortController();
    let timedOut = false;
    const onExtAbort = () => abort.abort(signal.reason);
    if (signal?.aborted) {
      const err = new Error('aborted');
      err.name = 'AbortError';
      err.aborted = true;
      throw err;
    }
    signal?.addEventListener?.('abort', onExtAbort, { once: true });
    const timer = setTimeout(() => { timedOut = true; abort.abort(); }, TIMEOUT_MS);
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
      const text = await r.text();
      try {
        return JSON.parse(text.replace(/^\)\]\}'\s*\n/, ''));
      } catch {
        const err = new Error(path + ' invalid json');
        err.status = 0;
        throw err;
      }
    } catch (e) {
      if (signal?.aborted) {
        const err = new Error('aborted');
        err.name = 'AbortError';
        err.aborted = true;
        throw err;
      }
      if (!timedOut) throw e;
      const err = new Error(path + ' timed out');
      err.status = 0;
      err.timeout = true;
      throw err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener?.('abort', onExtAbort);
    }
  }

  // The creator's own choice (Settings > General > Currency) is the channel's settings.studio.currency.
  // USER_SETTINGS.cmsSettings is for content owner accounts: on normal channels it stays USD whatever they picked,
  // so it is only the backup for when the channel's setting can't be read.
  // YouTube converts the amounts itself, so requests and labels must always use the same code.
  const validCurrency = (raw) => {
    const code = String(raw || '').toUpperCase();
    return /^[A-Z]{3}$/.test(code) ? code : null;
  };
  const CURRENCY_TTL_MS = 60000; // a change in Settings shows up on the next tab or period click
  let shown = null; // { channelId, code, until }
  const currency = () => shown?.code
    || validCurrency(window.ytcfg?.get?.('USER_SETTINGS')?.cmsSettings?.currency)
    || 'USD';
  // Await this before building any request whose money ends up on screen.
  async function loadCurrency(channelId, signal) {
    const same = Boolean(shown) && shown.channelId === channelId;
    if (!channelId || (same && Date.now() < shown.until)) return;
    let code = null;
    try {
      const d = await post('creator/get_creator_channels', { channelIds: [channelId], mask: { channelId: true, settings: { studio: { currency: true } } } }, signal);
      code = validCurrency(d.channels?.[0]?.settings?.studio?.currency);
    } catch (e) {
      if (e?.aborted) throw e;
      console.warn('[OG Studio] currency setting', e);
    }
    if (signal?.aborted) { const err = new Error('aborted'); err.name = 'AbortError'; err.aborted = true; throw err; }
    if (!code && same) code = shown.code;
    shown = { channelId, code, until: Date.now() + CURRENCY_TTL_MS };
  }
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
  // Signed out, not allowed, rate limited, timed out, or aborted: more requests cannot help.
  const mustStop = (e) => e?.status === 401 || e?.status === 403 || e?.status === 429 || Boolean(e?.timeout) || Boolean(e?.aborted);
  const RETRY_AT_ONCE = 4;

  // One request for every card, then one retry for each card that failed, a few at a time.
  // byIndex lines up with cardConfigs and holds null where a card could not be loaded.
  // `explicitFailed` marks indices that explicitly returned isFailed or failed under a batch error
  // (distinguishing real errors from cards cleanly hidden/absent on 0-view or ineligible entities).
  async function fetchCards(base, cardConfigs, { strict = false, signal } = {}) {
    const n = cardConfigs.length;
    let byIndex = null, err = null;
    try {
      const res = await post('yta_web/get_cards', { ...base, cardConfigs }, signal);
      const cards = Array.isArray(res?.cards) ? res.cards : null;
      if (!cards || (n > 0 && cards.length === 0)) {
        err = new Error('no cards');
        return { byIndex: null, loose: null, failed: [], explicitFailed: [], err, stopped: false };
      }
      if (cards.length === n) byIndex = cards.slice();
      else if (!strict) return { byIndex: null, loose: cards, failed: [], explicitFailed: [], err: null, stopped: false };
    } catch (e) {
      err = e;
      if (!worthRetry(e) || n <= 1) return { byIndex: null, loose: null, failed: [], explicitFailed: [], err, stopped: mustStop(e) };
    }
    if (!byIndex) byIndex = cardConfigs.map(() => null);
    const failedIdx = [], explicitSet = new Set(), todo = [];
    byIndex.forEach((c, i) => {
      if (cardOk(c)) return;
      failedIdx.push(i);
      if (c?.isFailed || err) explicitSet.add(i);
      const hide = cardConfigs[i]?.failureMode === 'ANALYTICS_CARD_FAILURE_MODE_HIDE';
      if (!hide || !err) todo.push(i);
    });
    let next = 0, stopped = false, stopErr = null, successes = 0, consecutiveFails = 0;
    const worker = async () => {
      while (!stopped && next < todo.length) {
        const i = todo[next++];
        try {
          const c = (await post('yta_web/get_cards', { ...base, cardConfigs: [cardConfigs[i]] }, signal)).cards?.[0];
          if (cardOk(c)) { byIndex[i] = c; successes++; consecutiveFails = 0; }
          else {
            byIndex[i] = null;
            if (c?.isFailed) explicitSet.add(i);
            consecutiveFails++;
          }
        } catch (e) {
          byIndex[i] = null;
          explicitSet.add(i);
          consecutiveFails++;
          if (mustStop(e)) { stopped = true; stopErr = e; }
          else if (err && successes === 0 && consecutiveFails >= 3) stopped = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(RETRY_AT_ONCE, todo.length) }, worker));
    for (const i of failedIdx) if (!cardOk(byIndex[i])) byIndex[i] = null;
    const failed = failedIdx.filter((i) => !byIndex[i]);
    return { byIndex, loose: null, failed, explicitFailed: failed.filter((i) => explicitSet.has(i)), err: stopErr || err, stopped };
  }
  const withoutEarnings = (cfg) => ({
    ...cfg,
    keyMetricCardConfig: {
      ...cfg.keyMetricCardConfig,
      metricTabConfigs: (cfg.keyMetricCardConfig.metricTabConfigs || []).filter((m) => m.metric !== 'TOTAL_ESTIMATED_EARNINGS'),
    },
  });

  async function getScreen(channelId, periodKey, tab = 'OVERVIEW', signal) {
    const { cardConfigs, tab: tabLayout, slots } = window.OGSpecs.forTab(tab, channelId);
    await loadCurrency(channelId, signal);
    const base = { screenConfig: screenConfig({ channelId }, timePeriod(periodKey)), fetchingType: 'FETCHING_TYPE_FOREGROUND' };
    const got = await fetchCards(base, cardConfigs, { signal });
    const err = got.err;
    if (err && (!got.byIndex || mustStop(err)) && !(tab === 'OVERVIEW' && worthRetry(err))) throw err;
    const byIndex = got.byIndex;
    let cards = byIndex ? byIndex.filter(Boolean) : (got.loose || []);
    if (tab === 'OVERVIEW' && !got.stopped) {
      const kmIdx = cardConfigs.findIndex((c) => c.keyMetricCardConfig);
      const kmCard = kmIdx >= 0 ? (byIndex ? byIndex[kmIdx] : firstCard(cards, 'KEY_METRIC_CARD')) : null;
      if (kmIdx >= 0 && !kmTabs(kmCard)) {
        try {
          const retry = (await post('yta_web/get_cards', { ...base, cardConfigs: [withoutEarnings(cardConfigs[kmIdx])] }, signal)).cards?.[0] || null;
          if (kmTabs(retry)) {
            if (byIndex) byIndex[kmIdx] = retry;
            cards = byIndex ? byIndex.filter(Boolean) : [retry, ...cards.filter((c) => !c.keyMetricCardData)];
          }
        } catch (e) { if (mustStop(e)) throw e; }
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
  async function hasEarned(entity, period, signal) {
    const card = (await post('yta_web/get_cards', earningsCard(entity, period), signal)).cards?.[0];
    if (!cardOk(card)) return null;
    if (!kmTabs(card)) return false;
    const rev = metricsOf(card).find((m) => m.key === 'revenue')?.total;
    return rev != null && rev !== 0;
  }
  const RECHECK_MS = 60000;

  // Revenue shows on monetized channels, and on channels that lost monetization after earning.
  // true / false, or null if the check failed. Failed checks re-check after 1m; false re-checks after 5m.
  const monCache = Object.create(null);
  function revenueStatus(channelId, signal) {
    const hit = monCache[channelId];
    if (hit && (!hit.until || Date.now() < hit.until)) return hit.p;
    const entry = { until: 0 };
    entry.p = (async () => {
      let has = null;
      try {
        const d = await post('creator/get_creator_channels', { channelIds: [channelId], mask: { channelId: true, monetizationStatus: true } }, signal);
        if (d.channels?.[0]?.monetizationStatus === 'CHANNEL_MONETIZATION_STATUS_ACTIVE') return true;
        has = await hasEarned({ channelId }, 'LIFETIME', signal);
      } catch (e) {
        if (e?.aborted) { delete monCache[channelId]; throw e; }
        console.warn('[OG Studio]', e);
      }
      if (has !== true) entry.until = Date.now() + (has === null ? RECHECK_MS : 5 * RECHECK_MS);
      return has;
    })();
    monCache[channelId] = entry;
    return entry.p;
  }
  const isMonetized = async (channelId, signal) => (await revenueStatus(channelId, signal)) === true;

  // The same question for one video, keyed by channel+video so stale channel ids cannot poison cache.
  const videoMonCache = Object.create(null);
  function videoRevenueStatus(videoId, channelId, signal) {
    const ck = `${channelId || ''}:${videoId}`;
    const hit = videoMonCache[ck];
    if (hit && (!hit.until || Date.now() < hit.until)) return hit.p;
    const entry = { until: 0 };
    entry.p = (async () => {
      let has = null;
      try {
        if (channelId && (await revenueStatus(channelId, signal)) === true) return true;
        has = await hasEarned({ videoId }, 'SINCE_PUBLISH', signal);
      } catch (e) {
        if (e?.aborted) { delete videoMonCache[ck]; throw e; }
        console.warn('[OG Studio]', e);
      }
      if (has !== true) entry.until = Date.now() + (has === null ? RECHECK_MS : 5 * RECHECK_MS);
      return has;
    })();
    videoMonCache[ck] = entry;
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
  const firstCard = (cards, type) => {
    const match = (c) => c && (c.loggingConfig?.cardType === 'ANALYTICS_CARD_CONFIG_TYPE_' + type
      || (CARD_DATA_KEY[type] ? Boolean(c[CARD_DATA_KEY[type]]) : false));
    return cards.find((c) => match(c) && !c.isHidden && !c.isFailed) || cards.find(match);
  };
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
    return tabs.filter(Boolean).map((t) => {
      const p = t.primaryContent;
      const metric = t.metricTabConfig?.metric || '';
      const r = p?.typicalPerformanceTotal?.typicalRange;
      const totalRaw = toNum(p?.total);
      const anomalies = (p?.anomalies || []).filter(Boolean);
      const missingDates = anomalies.filter((a) => /TEMP/.test(a.permanence || '') && /DATA_MI/.test(a.impact || '')).map((a) => toNum(a.startDate)).filter((x) => x != null);
      const series = (p?.mainSeries?.datums || [])
        .filter((d) => d && toNum(d.x) != null)
        .map((d) => ({ x: toNum(d.x), y: toNum(d.y) ?? 0 }))
        .sort((a, b) => a.x - b.x);
      const firstX = series[0]?.x ?? 0;
      const missingFrom = missingDates.length ? Math.min(...missingDates) : null;
      const rawTyp = (p?.typicalPerformanceSeries?.datums || [])
        .filter((d) => d && toNum(d.x) != null)
        .map((d) => {
          const lo = toNum(d.lowerY) ?? 0, hi = toNum(d.upperY) ?? 0;
          return lo <= hi ? { x: toNum(d.x), lo, hi } : { x: toNum(d.x), lo: hi, hi: lo };
        })
        .sort((a, b) => a.x - b.x);
      const typicalSeries = rawTyp.length >= 2 && rawTyp.some((d) => d.hi > 0 || d.lo > 0) ? rawTyp : null;
      const tLow = toNum(r?.lowerBound), tHigh = toNum(r?.upperBound);
      const typical = r && (tLow != null || tHigh != null) && (tLow ?? 0) <= (tHigh ?? 0)
        ? { low: tLow ?? 0, high: tHigh ?? 0 } : null;
      const processing = metric === 'TOTAL_ESTIMATED_EARNINGS' && (totalRaw === null || (totalRaw === 0 && missingFrom != null && (!series.length || missingFrom <= firstX)));
      return {
        ...metricDef(metric),
        metric,
        total: totalRaw !== null && !(metric === 'POST_SUBSCRIBERS_NET_CHANGE' && !totalRaw) ? totalRaw : null,
        previous: toNum(p?.previousTotal),
        typical,
        typicalSeries,
        timeUnit: p?.mainSeries?.timeUnit || '',
        cumulative: Boolean(p?.mainSeries?.isCumulative),
        processing,
        series,
        monthly: null,
        clock: anomalies.some((a) => /TEMP/.test(a.permanence || '')),
        warn: anomalies.some((a) => /PERMANENT/.test(a.permanence || '') && /INFORMATION/.test(a.impact || '') && (a.endDate == null || (toNum(a.endDate) || 0) > firstX)),
        // Days YouTube hasn't finished counting: the old chart stops the line and shades them grey.
        missingFrom,
      };
    });
  }
  const readMetrics = (cards) => metricsOf(firstCard(cards, 'KEY_METRIC_CARD'));

  function readTop(cards) {
    const card = firstCard(cards, 'TABLE_CARD');
    if (!card || card.isHidden || card.isFailed) return [];
    const t = card?.tableCardData?.mainTableData;
    if (!t) return [];
    const ids = colValues(t.dimensionColumns?.[0]);
    const col = (type) => colValues(t.metricColumns?.find((c) => c.metric?.type === type));
    const avg = col('AVERAGE_WATCH_TIME'), pct = col('AVERAGE_WATCH_PERCENTAGE'), views = col('EXTERNAL_VIEWS');
    const vids = videoMap(card);
    return ids.map((id, i) => ({ ...(vids[id] || { id, title: '' }), avgMs: toNum(avg[i]), avgPct: toNum(pct[i]), views: toNum(views[i]) }));
  }

  // The 48 hour chart is always there; the 60 minute one when Studio sends it.
  // `top` lists videos on a channel and traffic sources (raw names like YT_SEARCH) on a video: see topKind.
  function readRealtime(cards) {
    const card = firstCard(cards, 'LATEST_ACTIVITY_CARD');
    if (!card || card.isHidden || card.isFailed) return null;
    const d = card.latestActivityCardData;
    const datas = (d?.datas || []).filter(Boolean);
    const named = (re) => datas.find((x) => { try { return re.test(JSON.stringify(x.timePeriod ?? '')); } catch { return false; } });
    const d48 = named(/48_HOURS/) || datas.find((x) => { try { return !/60_MINUTES/.test(JSON.stringify(x.timePeriod ?? '')); } catch { return true; } });
    const d60 = named(/60_MINUTES/) || (d48 && named(/48_HOURS/) && datas[1] && datas[1] !== d48 ? datas[1] : null);
    if (!d48 && !d60) return null;
    const vids = videoMap(card);
    const srcTitles = entityMaps(card).trafficSources || {};
    const series = (data) => {
      const col = data?.mainChartData?.metricColumns?.[0];
      const undef = new Set(col?.undefinedValueIndices || []);
      return colValues(col).map((v, i) => (undef.has(i) ? 0 : (toNum(v) ?? 0)));
    };
    const timestamps = (data) => colValues(data?.mainChartData?.dimensionColumns?.[0]).map(toNum);
    const sparkOf = (data) => {
      const sc = data?.sparkChartData;
      const dCols = sc?.dimensionColumns || [];
      const mCol = sc?.metricColumns?.[0];
      if (!mCol || !dCols.length) return {};
      const tsCol = dCols.find((c) => /HOUR|MINUTE|DAY/i.test(c?.dimension?.type || '')) || dCols[0];
      const idCol = dCols.find((c) => c !== tsCol) || dCols[1];
      if (!idCol) return {};
      const tsVals = colValues(tsCol).map(toNum);
      const idVals = colValues(idCol);
      const mVals = colValues(mCol);
      const undef = new Set(mCol.undefinedValueIndices || []);
      const grouped = Object.create(null);
      for (let i = 0; i < idVals.length; i++) {
        const id = idVals[i];
        if (id == null || id === '') continue;
        const k = String(id);
        if (!grouped[k]) grouped[k] = [];
        grouped[k].push({ t: tsVals[i] ?? i, v: undef.has(i) ? 0 : (toNum(mVals[i]) ?? 0) });
      }
      const out = Object.create(null);
      for (const k of Object.keys(grouped)) {
        out[k] = grouped[k].sort((a, b) => a.t - b.t).map((p) => p.v);
      }
      return out;
    };
    const sum = (list) => list.reduce((a, b) => a + b, 0);
    const top = (data) => {
      const ids = colValues(data?.topEntitiesData?.dimensionColumns?.[0]);
      const counts = colValues(data?.topEntitiesData?.metricColumns?.[0]);
      const undef = new Set(data?.topEntitiesData?.metricColumns?.[0]?.undefinedValueIndices || []);
      const sparks = sparkOf(data);
      return ids.map((id, i) => ({
        ...(vids[id] || { id, title: srcTitles[id]?.title || '' }),
        views: undef.has(i) ? 0 : toNum(counts[i]),
        spark: sparks[String(id)] || null,
      }));
    };
    const kindOf = (data) => data?.topEntitiesData?.dimensionColumns?.[0]?.dimension?.type || null;
    const hours = d48 ? series(d48) : [], top48 = d48 ? top(d48) : [];
    const hours60 = d60 ? series(d60) : [], top60 = d60 ? top(d60) : [];
    const timestamps48 = d48 ? timestamps(d48) : [], timestamps60 = d60 ? timestamps(d60) : [];
    // Studio names the kind. If it ever stops: any row matching a video means top videos (handles deleted/private videos).
    const rows = top48.length ? top48 : top60;
    const guess = rows.length ? (rows.some((r) => vids[r.id]) ? 'VIDEO' : 'TRAFFIC_SOURCE_TYPE') : null;
    return {
      subs: toNum(colValues(d?.lifetimeSubsData?.metricColumns?.[0])[0]),
      hours, timestamps48, views48: d48 ? sum(hours) : null, top: top48,
      hours60, timestamps60, views60: d60 ? sum(hours60) : null, top60,
      topKind: kindOf(d48) || kindOf(d60) || guess,
    };
  }

  function readLatest(cards) {
    const card = firstCard(cards, 'ENTITY_SNAPSHOT_CARD');
    if (!card || card.isHidden || card.isFailed) return null;
    const d = card?.entitySnapshotCardData;
    const id = d?.video?.externalVideoId;
    if (!id) return null;
    const rank = (d.ranking?.entities || []).filter(Boolean);
    return {
      ...(videoMap(card)[id] || { id, title: '' }),
      rank: rank.find((e) => e.entity?.videoId === id)?.rank ?? null, rankOf: rank.length,
      rows: (d.metricsTable?.metricRows || []).filter(Boolean).map((r) => ({ type: r.metric?.type, value: toNum(r.value?.double ?? r.value?.integer ?? r.value?.int64), trend: r.trend })),
    };
  }

  function readDriver(cards) {
    const card = firstCard(cards, 'ANALYSIS_DRIVER_CARD');
    const c = card?.driverContainer;
    if (!c?.title || card.isHidden || card.isFailed) return null;
    const m = card.analysisDriverCardData?.metricTypicalPerformanceCardData;
    const r = m?.stats?.typicalRange;
    return {
      title: c.title, subtitle: c.subtitle || '',
      rows: (c.rows || []).filter(Boolean).map((x) => ({ text: (x.paragraphs || []).join(' '), link: x.buttonLabel || '', url: x.externalUrl || '' })),
      metric: m && r ? { title: m.title, subtitle: m.subtitle, value: toNum(m.value), low: toNum(r.lowerBound), high: toNum(r.upperBound), typical: toNum(m.stats.typicalValue) } : null,
    };
  }

  function readUploads(card) {
    const vids = videoMap(card);
    return [...new Set(card?.keyMetricCardData?.recentVideoIds || [])].map((id) => vids[id]?.published).filter(Boolean);
  }

  function readAnalyses(card) {
    if (!card || card.isHidden || card.isFailed) return null;
    const list = (card.metricsAnalysesCardData?.metricAnalyses || []).filter(Boolean);
    if (!list.length) return null;
    return {
      title: card.driverContainer?.title || '',
      items: list.map((a) => ({
        title: a.title, insight: a.insight || '', subs: a.subInsights || [],
        data: (a.metricDriver?.metricDriverCard?.metricData || []).filter(Boolean).map((d) => ({ type: d.type, title: d.title, value: toNum(d.currentValue), low: toNum(d.stats?.typicalRange?.lowerBound), high: toNum(d.stats?.typicalRange?.upperBound), typical: toNum(d.stats?.typicalValue) })),
      })),
    };
  }

  async function getOverview(channelId, periodKey, opts = {}) {
    const signal = opts.signal;
    const [raw, rev] = await Promise.all([getScreen(channelId, periodKey, 'OVERVIEW', signal), revenueStatus(channelId, signal).catch((e) => { if (e?.aborted) throw e; return null; })]);
    let cards = raw.cards;
    if (!Array.isArray(cards)) throw new Error('no cards');
    const km0 = firstCard(cards, 'KEY_METRIC_CARD');
    // Only treat as monthly report when Studio explicitly marks ANALYSIS_TYPE_MONTH or attaches secondaryMetricData.
    const month = Boolean(
      raw.layout?.desktopLayout?.defaultDesktopState?.selectedAnalysis === 'ANALYSIS_TYPE_MONTH'
      || km0?.keyMetricCardData?.secondaryMetricData,
    );
    if (month) { const i = cards.findIndex((c) => c.analysisVariant && c.personalizedHeaderCardData?.hint); if (i > 0) cards = cards.slice(i); }
    const h = firstCard(cards, 'PERSONALIZED_HEADER_CARD')?.personalizedHeaderCardData;
    const part = (fn) => { try { return fn(cards); } catch (e) { console.warn('[OG Studio]', e); return null; } };
    const km = firstCard(cards, 'KEY_METRIC_CARD');
    const allMetrics = readMetrics(cards).filter((m) => m.total !== null);
    const hasRev = allMetrics.some((m) => m.key === 'revenue' && m.total !== 0);
    const monetized = rev === null ? hasRev : rev === true;
    const metrics = allMetrics.filter((m) => monetized || m.key !== 'revenue');
    if (!metrics.length) throw new Error('no key metrics');
    if (month && km?.keyMetricCardData?.secondaryMetricData?.keyMetricTabs?.length) {
      part(() => {
        const daily = metricsOf({ keyMetricCardData: km.keyMetricCardData.secondaryMetricData });
        metrics.forEach((m) => {
          const d = daily.find((x) => (m.metric && x.metric === m.metric) || x.label === m.label);
          if (d) {
            m.monthly = m.series;
            m.series = d.series;
            m.missingFrom = d.missingFrom;
            m.timeUnit = d.timeUnit;
            m.cumulative = d.cumulative;
            m.typicalSeries = d.typicalSeries;
          }
        });
      });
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

  const realtimeCard = (includeSubsData, tableLimit = 3) => ({
    autoUpdateInterval: 'ANALYTICS_AUTO_UPDATE_INTERVAL_REALTIME', failureMode: 'ANALYTICS_CARD_FAILURE_MODE_HIDE',
    latestActivityCardConfig: { tableLimit, includeSubsData },
  });
  async function getVideoRealtime(videoId) {
    const r = await post('yta_web/get_cards', {
      screenConfig: screenConfig({ videoId }, { timePeriodType: 'ANALYTICS_TIME_PERIOD_TYPE_FOUR_WEEKS' }),
      cardConfigs: [realtimeCard(false, 5)],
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
      const v = toNum(colValues(node)[0] ?? node.value ?? node.total);
      if (v !== null) return v;
    }
    for (const child of Object.values(node)) {
      const v = metricIn(child, type, depth + 1);
      if (v !== null) return v;
    }
    return null;
  }
  function vtrValues(card) {
    const o = card?.stackedBarCardData?.overviewCardData;
    if (Array.isArray(o?.values)) return o.values;
    const col = o?.cardData?.metricColumns?.[0];
    if (!col) return colValues(o);
    const undef = new Set(col.undefinedValueIndices || []);
    return colValues(col).filter((_, i) => !undef.has(i));
  }
  // Prefer explicit sideEntities contentType for this video; fall back to Shorts feed numbers.
  function looksShort(cardsById, videoId) {
    for (const c of Object.values(cardsById || {})) {
      for (const v of c?.sideEntities?.videos || []) {
        const e = v?.entityData;
        if (!e || (videoId && e.videoId && e.videoId !== videoId)) continue;
        if (e.contentType === 'CREATOR_CONTENT_TYPE_SHORTS') return true;
        if (e.contentType === 'CREATOR_CONTENT_TYPE_VIDEO_ON_DEMAND') return false;
      }
    }
    const stayed = vtrValues(cardsById.shortsEng);
    if (stayed.some((v) => Number(v) > 0)) return true;
    if (metricIn(cardsById.ret?.audienceRetentionCardData?.sumData, 'SHORTS_FEED_IMPRESSIONS_VTR') > 0) return true;
    if (cardsById.shortsEng || cardsById.ret) return false;
    const top = tableRows(tableOf(cardsById.traffic))[0];
    return top?.dim === 'SHORTS' && Number(top?.values?.[0]) > 50;
  }

  // One tab of Video Analytics. cardsById maps each slot id in OGSpecs.forVideo to its card, or null when
  // it is missing or failed (failedById marks explicitly failed cards, never cleanly hidden/absent ones).
  async function getVideoTab(videoId, periodKey, tabName, opts = {}) {
    const tabId = Object.hasOwn(VIDEO_TAB_IDS, tabName) ? VIDEO_TAB_IDS[tabName] : null;
    if (!tabId) throw new Error('unknown video tab ' + tabName);
    if (!videoId) throw new Error('no video');
    const signal = opts.signal;
    const knownShort = Object.hasOwn(shortCache, videoId) ? shortCache[videoId] : null;
    const asShort = Boolean(opts.isShort ?? knownShort ?? false);
    const { cardConfigs, slots } = window.OGSpecs.forVideo(tabId, { isShort: asShort });
    await loadCurrency(opts.channelId, signal);
    const base = { screenConfig: screenConfig({ videoId }, timePeriod(periodKey, VPERIODS)), fetchingType: 'FETCHING_TYPE_FOREGROUND' };
    const [got, rev] = await Promise.all([
      fetchCards(base, cardConfigs, { strict: true, signal }),
      Promise.resolve().then(() => videoRevenueStatus(videoId, opts.channelId, signal)).catch((e) => { if (e?.aborted) throw e; return null; }),
    ]);
    if (!got.byIndex) throw got.err || new Error('no cards');
    const byIndex = got.byIndex;
    const all = [...slots.top, ...slots.left, ...slots.right];
    const kmIdx = all.find((x) => x.id === 'km')?.idx ?? -1;
    // Roles that can't see revenue get no key metrics at all while earnings are asked for.
    if (tabId !== 'REVENUE' && kmIdx >= 0 && !kmTabs(byIndex[kmIdx]) && !got.stopped) {
      const cfg = cardConfigs[kmIdx], rest = withoutEarnings(cfg);
      const left = rest.keyMetricCardConfig.metricTabConfigs.length;
      if (left && left < cfg.keyMetricCardConfig.metricTabConfigs.length) {
        try {
          const retry = (await post('yta_web/get_cards', { ...base, cardConfigs: [rest] }, signal)).cards?.[0];
          if (kmTabs(retry)) byIndex[kmIdx] = retry;
        } catch (e) { if (mustStop(e)) throw e; }
      }
    }
    const explicitSet = new Set(got.explicitFailed || []);
    const cardsById = {}, failedById = {};
    for (const x of all) {
      const c = byIndex[x.idx];
      cardsById[x.id] = cardOk(c) ? c : null;
      if (!cardOk(c) && explicitSet.has(x.idx)) failedById[x.id] = true;
    }

    const isShort = (opts.isShort != null || knownShort !== null) ? asShort : looksShort(cardsById, videoId);
    if (!isShort) delete failedById.shortsEng;
    // Only cache positive Short detections so 0-view or short-period Shorts are never locked as long-form.
    if (isShort) shortCache[videoId] = true;
    // Just found out it is a Short and the caller left the choice to us: load the Shorts version of the tab.
    if (isShort && !asShort && opts.isShort == null && knownShort === null) return getVideoTab(videoId, periodKey, tabName, { ...opts, isShort: true });

    const kmCard = cardsById.km || null;
    const kmTabsArr = kmCard?.keyMetricCardData?.keyMetricTabs || [];
    const revTab = kmTabsArr.find((t) => t.metricTabConfig?.metric === 'TOTAL_ESTIMATED_EARNINGS');
    const earned = toNum(revTab?.primaryContent?.total);
    const monetized = rev === true || (earned != null && earned !== 0) || (rev === null && Boolean(revTab));
    let metrics = [];
    try { metrics = metricsOf(kmCard).filter((m) => m.total !== null || (m.key === 'revenue' && monetized)); } catch { /* checked below */ }
    if (!monetized) metrics = metrics.filter((m) => m.key !== 'revenue');
    // Demonetized / 0-revenue videos on Revenue tab or healthy 0-view cards should stay inside OG Studio.
    if (!metrics.length && tabId !== 'REVENUE' && !cardOk(kmCard)) {
      const err = new Error('no key metrics');
      if (got.err) { err.cause = got.err; err.status = got.err.status; }
      throw err;
    }
    let realtime = null;
    try { realtime = cardsById.rt ? readRealtime([cardsById.rt]) : null; } catch (e) { console.warn('[OG Studio]', e); }
    const header = cardsById.header?.personalizedHeaderCardData;
    return {
      monetized, isShort, tab: tabName, title: header?.title || '', subtitle: header?.subtitle || '',
      metrics, realtime, cardsById, failedById, kmCard, slots,
    };
  }

  const TAB_IDS = Object.assign(Object.create(null), { Content: 'CONTENT', Audience: 'AUDIENCE', Revenue: 'REVENUE', Trends: 'CONTENT_INSPIRATION' });

  // The response lists cards in layout order: header, top, left, right, for each layout.
  async function getTab(channelId, periodKey, name, opts = {}) {
    const id = Object.hasOwn(TAB_IDS, name) ? TAB_IDS[name] : null;
    if (!id) throw new Error('unknown tab ' + name);
    const signal = opts.signal;
    const [raw, rev] = await Promise.all([
      getScreen(channelId, periodKey, id, signal),
      revenueStatus(channelId, signal).catch((e) => { if (e?.aborted) throw e; return null; }),
    ]);
    if (!Array.isArray(raw.cards)) throw new Error('no cards');
    const monetized = rev === null ? (name === 'Revenue' ? raw.cards.some((c) => kmTabs(c) > 0) : true) : rev === true;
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
    // Fallback matcher when server returns a different card count: keep scope, dimension, and first metric.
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
    const sigOf = (cfg, name) => {
      const body = cfg?.[name];
      const tc = body?.tableCardConfig || body;
      return `${tc?.dimension || ''}|${tc?.metrics?.[0] || ''}`;
    };
    const take = (cfg) => {
      const name = cfgName(cfg), want = JSON.stringify(stripVolatile(cfg[name])), sig = sigOf(cfg, name);
      let i = queue.findIndex((c) => sameScope(c?.config, cfg) && cfgName(c?.config) === name && JSON.stringify(stripVolatile(c.config[name])) === want);
      if (i < 0 && sig !== '|') i = queue.findIndex((c) => sameScope(c?.config, cfg) && cfgName(c?.config) === name && sigOf(c?.config, name) === sig);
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
    return { monetized, layouts, failed: raw.failed || [] };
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
      const e = c?.entityData;
      if (e?.channelId) channels[e.channelId] = { id: e.channelId, title: e.title, thumb: e.thumbnailDetails?.thumbnails?.[0]?.url || '', subs: toNum(e.metric?.subscriberCount) };
    }
    for (const p of card?.sideEntities?.playlists || []) {
      const e = p?.entityData;
      const pid = e?.playlistId || e?.id;
      if (pid) playlists[pid] = e;
    }
    for (const t of [...(card?.sideEntities?.trafficSources || []), ...(card?.sideEntities?.trafficSourceTypes || [])]) {
      const e = t?.entityData;
      const eid = e && (e.id || e.trafficSourceId || e.typeId || e.type);
      if (e && eid) trafficSources[eid] = { ...e, title: e.title || e.displayName || e.name || '' };
      // Live YouTube shape: { id: { typeId, detail }, metadata: { title, helpText } }
      const title = t?.metadata?.title || t?.displayName || t?.title;
      if (title && t?.id && typeof t.id === 'object') {
        if (t.id.detail) trafficSources[t.id.detail] = { title, helpText: t.metadata?.helpText || '' };
        if (t.id.typeId) trafficSources[t.id.typeId] = trafficSources[t.id.typeId] || { title };
      } else if (title && typeof t?.id === 'string') {
        trafficSources[t.id] = trafficSources[t.id] || { title };
      }
    }
    return { videos, channels, playlists, trafficSources };
  };

  window.OGData = {
    PERIODS, VPERIODS, periodOf, revenueStatus, videoRevenueStatus, currency,
    getOverview, getRealtime, getTab, getVideoTab, getVideoRealtime,
    metricsOf, tableOf, tableRows, colValues, entityMaps,
  };
})();
