// Classic video analytics (long-form and Shorts): Overview, Reach, Engagement, Audience, Revenue.
// Built from the same cards as the channel page. No HTML strings anywhere (Studio uses Trusted Types).
(() => {
  const D = () => window.OGData;
  const U = () => window.OGUI;
  const K = () => window.OGTabs.kit;
  const FAIL = "Couldn't load this report.";
  const NONE = 'Nothing to show for these dates';
  const COLORS = {
    Reach: ['rgb(91,84,213)', 'rgba(91,84,213,.1)'], Engagement: ['rgb(91,84,213)', 'rgba(91,84,213,.1)'],
    Audience: ['rgb(145,47,192)', 'rgba(145,47,192,.1)'], Revenue: ['rgb(0,180,162)', 'rgba(0,180,162,.1)'],
  };
  const METRIC_NAME = { EXTERNAL_VIEWS: 'Views', EXTERNAL_WATCH_TIME: 'Watch time', TOTAL_ESTIMATED_EARNINGS: 'Estimated', AD_GROSS_REVENUE: 'YouTube ad revenue' };
  const MOMENT = {
    INTRO: 'Intro', SPIKE: 'Spike', SPIKES: 'Spike', STEP_UP: 'Spike',
    DIP: 'Dip', DIPS: 'Dip', STEP_DOWN: 'Dip',
    TOP_MOMENT: 'Top moment', TOP_MOMENTS: 'Top moment', KEY_MOMENT: 'Top moment', ABOVE_TYPICAL: 'Top moment',
    CONTINUOUS_SEGMENT: 'Continuous segment', CONTINUOUS_SEGMENTS: 'Continuous segment', FLAT_SEGMENT: 'Continuous segment',
  };
  const titleCache = Object.create(null);

  const num = (v) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : n; };
  const vals = (col) => { try { return D().colValues(col) || []; } catch { return []; } };
  const pct1 = (v) => (Number.isFinite(Number(v)) ? Number(v).toFixed(1) + '%' : '—');
  const plural = (n, word) => `${U().int(n)} ${word}${n === 1 ? '' : 's'}`;
  const tableOf = (c) => { let t = null; try { t = D().tableOf(c); } catch { t = null; } return t || c?.tableCarouselCardData?.tableCards?.[0]?.mainTableData || null; };
  const entities = (c) => { try { return D().entityMaps(c) || {}; } catch { return {}; } };

  // "YT_SEARCH.lucki documentary" -> "lucki documentary"; videos and playlists get their real titles when Studio sent them.
  function detail(raw, ent) {
    const str = String(raw ?? '');
    const m = str.match(/^(YT_SEARCH|EXT_URL|YT_RELATED|PLAYLIST|[A-Z]+_[A-Z_]+)\.([\s\S]*)$/);
    const kind = m ? m[1] : '', id = m ? m[2] : str;
    const v = ent.videos?.[id];
    if (v?.title && (kind === 'YT_RELATED' || !kind)) return { label: v.title, thumb: v.thumb };
    const p = ent.playlists?.[id];
    const pt = p?.title || p?.playlistTitle || p?.name;
    if (typeof pt === 'string' && pt) return { label: pt };
    const ts = ent.trafficSources?.[str];
    if (typeof ts?.title === 'string' && ts.title) return { label: ts.title };
    return { label: id.trim() || 'Other' };
  }

  // A bar table. Shares always read as %, whatever unit Studio sent them in.
  function tcard(c, title, sub, s, o = {}) {
    const { card, empty, seeMore, rowsFrom, barRows } = K();
    const t = tableOf(c);
    const col = t?.metricColumns?.[0];
    const dim = t?.dimensionColumns?.[0]?.dimension?.type;
    // Same pick as colValues: the first field that holds the numbers says what unit Studio sent.
    const sentPct = Object.keys(col || {}).find((k) => Array.isArray(col[k]?.values)) === 'percentages';
    let rows = rowsFrom(c, t, { pctOfTotal: !!o.share && !sentPct && !col?.metric?.asPercentagesOfTotal });
    if (sentPct && !col?.metric?.asPercentagesOfTotal) rows = rows.map((r) => ({ ...r, text: pct1(r.value) }));
    if (o.dropZero) rows = rows.filter((r) => r.value);
    if (o.detail || dim === 'TRAFFIC_SOURCE_DETAIL' || dim === 'PLAYLIST') {
      const ent = entities(c);
      // No videoId on purpose: these are other people's videos, there is no analytics page of ours to open.
      rows = rows.map((r) => { const { videoId, ...rest } = r; return { ...rest, ...detail(r.rawDim ?? r.label, ent) }; });
    }
    rows = rows.slice(0, o.max || 10);
    const metric = METRIC_NAME[col?.metric?.type];
    const subText = typeof sub === 'function' ? sub(metric) : sub;
    return card(title, subText, rows.length ? barRows(rows, o.barMax) : empty(o.empty || NONE), seeMore(s, c), o.cls);
  }

  function cpmCard(c, title, sub, s) {
    const { card, seeMore } = K();
    const col = c.cpmCardData?.cpmData?.metricColumns?.[0];
    const v = col?.undefinedValueIndices?.includes(0) ? null : num(vals(col)[0]);
    return card(title, sub, [U().el('div', 'og-cpm', v == null ? '—' : U().money(v / 1000)), U().el('span', 'og-sub2', 'Playback-based cost for every 1K views (CPM)')], seeMore(s, c), 'og-cpm-c');
  }

  // Likes vs dislikes: the ratio, a two-part bar, and the exact counts.
  function likesCard(c, title, sub, s) {
    const { el, int } = U();
    const { card, empty, seeMore } = K();
    const tabs = c.keyMetricCardData?.keyMetricTabs || [];
    const total = (name) => num(tabs.find((t) => t?.metricTabConfig?.metric === name)?.primaryContent?.total);
    const likes = total('RATINGS_LIKES'), dislikes = total('RATINGS_DISLIKES'), shares = total('SHARINGS');
    let pct = total('LIKES_PER_LIKES_PLUS_DISLIKES_PERCENT');
    const votes = (likes || 0) + (dislikes || 0);
    if (pct == null && likes != null && dislikes != null && votes > 0) pct = (likes / votes) * 100;
    if ((likes != null || dislikes != null) && votes === 0) return card(title, sub, empty(NONE), seeMore(s, c));
    if (pct == null || (likes == null && dislikes == null && !pct)) return card(title, sub, empty(NONE), seeMore(s, c));
    const up = Math.min(100, Math.max(0, pct));
    const a = el('i', 'og-vlikes-up'), b = el('i', 'og-vlikes-down');
    a.style.flex = String(Math.max(up, 0));
    b.style.flex = String(Math.max(100 - up, 0));
    const counts = [likes == null ? null : plural(likes, 'like'), dislikes == null ? null : plural(dislikes, 'dislike'), shares == null ? null : plural(shares, 'share')].filter(Boolean);
    return card(title, sub, el('div', 'og-vlikes',
      el('div', 'og-vlikes-big', pct1(pct)),
      el('div', 'og-vlikes-cap', 'of ratings are likes'),
      el('div', 'og-vlikes-bar', up > 0 ? a : null, up < 100 ? b : null),
      el('div', 'og-vlikes-legend',
        el('span', null, el('i', 'og-vlikes-up'), 'Likes'), el('span', null, el('i', 'og-vlikes-down'), 'Dislikes')),
      counts.length ? el('div', 'og-vlikes-counts', counts.join(' · ')) : null), seeMore(s, c));
  }

  // Everything the retention curve needs, read from the curve card and (when present) the key-moments card.
  function retentionData(ret, reth) {
    const cd = ret?.audienceRetentionCardData;
    const vd = reth?.audienceRetentionHighlightsCardData?.videosData?.[0];
    const mcols = cd?.chartData?.metricColumns || [], dcols = cd?.chartData?.dimensionColumns || [];
    const mcol = mcols.find((x) => x?.metric?.type === 'AUDIENCE_WATCH_RELATIVE') || mcols[0];
    const undef = new Set(mcol?.undefinedValueIndices || []);
    let pts = vals(mcol).map((v, i) => (undef.has(i) ? null : num(v)));
    let offs = vals(dcols.find((x) => x?.dimension?.type === 'AUDIENCE_INDEX') || dcols[0]).map(num);
    let fromCurve = pts.filter((v) => v != null).length >= 2;
    if (!fromCurve) {
      pts = (vd?.retentionValues || []).map(num);
      offs = [];
    }
    if (pts.filter((v) => v != null).length < 2) return null;
    pts = pts.map((v) => (v == null ? 0 : v));
    // Some responses use 0–1 ratios instead of 0–100 percentages (never rescale explicit percentages).
    const isPctCol = fromCurve && Array.isArray(mcol?.percentages?.values);
    const isFrac = !isPctCol && Math.max(...pts) <= 1.5 && Math.max(...pts) > 0;
    if (isFrac) pts = pts.map((v) => v * 100);
    const sum = (name) => {
      const col = (cd?.sumData?.metricColumns || []).find((x) => x?.metric?.type === name);
      if (!col || col.undefinedValueIndices?.includes(0)) return null;
      return num(vals(col)[0]);
    };
    const avgMs = sum('AVERAGE_WATCH_TIME') ?? num(vd?.metricTotals?.avgViewDurationMillis);
    const sumAvgPct = sum('AVERAGE_WATCH_PERCENTAGE');
    const vdAvgPct = num(vd?.metricTotals?.avgPercentageWatched);
    // vd.metricTotals.avgPercentageWatched is always 0–1 even when retentionValues is 0–100.
    let avgPct = sumAvgPct ?? vdAvgPct;
    if (sumAvgPct == null && vdAvgPct != null && vdAvgPct > 0 && vdAvgPct <= 1.5) avgPct *= 100;
    // Video length: Studio's own number when it sent one, else average watch time ÷ average % watched.
    let secs = null;
    for (const c of [ret, reth]) {
      if (secs || !c) continue;
      const vs = entities(c).videos || {};
      const hit = (vd?.videoId && vs[vd.videoId]) || Object.values(vs)[0];
      secs = num(hit?.lengthSeconds) || null;
    }
    if (!secs && avgMs && avgPct) secs = avgMs / 1000 / (avgPct / 100);
    const n = pts.length;
    const rawMaxOff = offs.length === n && offs.every((v) => v != null) ? Math.max(...offs) : null;
    const maxOff = rawMaxOff != null && rawMaxOff > 0 ? rawMaxOff : null;
    const at = (i) => (maxOff == null ? i / (n - 1) : Math.max(0, Math.min(1, offs[i] / (maxOff <= 1.0001 ? 1 : 100))));
    const tp = vd?.typicalPerformance;
    let lower = Array.isArray(tp?.lowerBoundaryValues) ? tp.lowerBoundaryValues.map(num) : null;
    let upper = Array.isArray(tp?.upperBoundaryValues) ? tp.upperBoundaryValues.map(num) : null;
    if (isFrac && lower && upper) {
      const typRawMax = Math.max(...upper.filter((v) => v != null), 0);
      if (typRawMax > 0 && typRawMax <= 1.5) {
        lower = lower.map((v) => (v == null ? null : v * 100));
        upper = upper.map((v) => (v == null ? null : v * 100));
      }
    }
    const typical = lower && upper && lower.length >= 2 && upper.length >= 2 ? { lower, upper } : null;
    const moments = (vd?.highlights || []).map((h) => {
      const kind = String(h?.type || '').replace(/^HIGHLIGHT_TYPE_/, '');
      const r = h?.range || {};
      const last = num(r.lastIndex), first = num(r.firstIndex) ?? (kind === 'INTRO' ? 0 : null);
      return { kind, name: MOMENT[kind] || null, first, last, startSec: num(r.startSec) ?? (kind === 'INTRO' ? 0 : null), endSec: num(r.endSec), score: num(h?.score) };
    });
    return { pts, at, secs, avgMs, avgPct, moments, typical };
  }

  // Audience retention: line + area over the whole video, hover for the exact moment.
  // The Y axis is NOT capped at 100%: Shorts loop and replay, so the curve can start above 100.
  function retentionCard(ret, reth, title, sub, s, opts = {}) {
    const { el, svg, clock } = U();
    const { card, empty, seeMore } = K();
    const src = ret || reth;
    const d = retentionData(ret, reth);
    if (!d) return card(title, sub, empty('Not enough data to show this report.'), seeMore(s, src));
    const { pts, at, secs, avgMs, avgPct, moments, typical } = d;
    const n = pts.length;
    const typMax = typical ? Math.max(...typical.upper.filter((v) => v != null), 0) : 0;
    const rawMax = Math.max(100, ...pts, typMax);
    const step = rawMax <= 100 ? 50 : rawMax <= 160 ? 40 : Math.ceil(rawMax / 4 / 20) * 20;
    const maxY = Math.ceil(rawMax / step) * step;
    const timeAt = (f) => (secs ? clock(Math.round(f * secs) * 1000) : Math.round(f * 100) + '% of the video');
    const host = el('div', 'og-vret-chart');
    const tip = el('div', 'og-tip og-vret-tip');
    tip.hidden = true;
    const H = 216, L = 4, R = 46, T = 12, B = 26;
    let W = 0, cursor = null, dot = null;
    const xf = (f) => L + f * (W - L - R);
    const X = (i) => xf(at(i));
    const Y = (v) => T + (1 - v / maxY) * (H - T - B);
    const draw = () => {
      W = Math.max(260, Math.round(host.clientWidth) || 556);
      const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'og-svg og-vret-svg' });
      for (let k = 0; k * step <= maxY + 0.01; k++) {
        const v = k * step;
        g.append(svg('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? 'og-vret-base' : 'og-vret-grid' }));
        const t = svg('text', { x: W - R + 8, y: Y(v) + 4, class: 'og-vret-ax' });
        t.textContent = v + '%';
        g.append(t);
      }
      if (maxY > 100 && 100 % step) g.append(svg('line', { x1: L, x2: W - R, y1: Y(100), y2: Y(100), class: 'og-vret-grid og-vret-100' }));
      if (typical) {
        const tn = Math.min(typical.upper.length, typical.lower.length);
        const typX = (i) => (tn === n ? X(i) : xf(i / (tn - 1)));
        const upPts = Array.from({ length: tn }, (_, i) => ({ x: typX(i), y: Y(typical.upper[i] ?? 0) }));
        const loPts = Array.from({ length: tn }, (_, i) => ({ x: typX(tn - 1 - i), y: Y(typical.lower[tn - 1 - i] ?? 0) }));
        const sp = U().smoothPath;
        const dTyp = sp
          ? `${sp(upPts, 'M')}${sp(loPts, 'L')}Z`
          : `${upPts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}${loPts.map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}Z`;
        g.append(svg('path', { d: dTyp, class: 'og-vret-typ' }));
      }
      // Shade the intro, the stretch the "still watching" number is about.
      const intro = moments.find((m) => m.kind === 'INTRO' && m.last != null && m.last > 0 && m.last < n);
      if (intro) g.append(svg('rect', { x: xf(0), y: T, width: Math.max(0, X(intro.last) - xf(0)), height: H - T - B, class: 'og-vret-intro' }));
      const mainPts = pts.map((v, i) => ({ x: X(i), y: Y(v) }));
      const line = U().smoothPath ? U().smoothPath(mainPts, 'M') : mainPts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
      g.append(svg('path', { d: `${line}L${X(n - 1).toFixed(1)},${Y(0)}L${X(0).toFixed(1)},${Y(0)}Z`, class: 'og-vret-area' }));
      g.append(svg('path', { d: line, class: 'og-vret-line' }));
      [[0, 'start'], [0.5, 'middle'], [1, 'end']].forEach(([f, anchor]) => {
        const t = svg('text', { x: xf(f), y: H - 6, 'text-anchor': anchor, class: 'og-vret-ax' });
        t.textContent = secs ? clock(Math.round(f * secs) * 1000) : Math.round(f * 100) + '%';
        g.append(t);
      });
      cursor = svg('line', { y1: T, y2: H - B, class: 'og-vret-cursor' });
      dot = svg('circle', { r: 4.5, class: 'og-vret-dot' });
      cursor.style.display = dot.style.display = 'none';
      g.append(cursor, dot);
      host.replaceChildren(tip, g);
      tip.hidden = true;
    };
    host.addEventListener('mousemove', (ev) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !cursor || W - L - R <= 0) return;
      const k = W / r.width;
      const targetF = Math.max(0, Math.min(1, ((ev.clientX - r.left) * k - L) / (W - L - R)));
      let i = 0, best = Infinity;
      for (let j = 0; j < n; j++) { const dist = Math.abs(at(j) - targetF); if (dist < best) { best = dist; i = j; } }
      const x = X(i), y = Y(pts[i]);
      cursor.setAttribute('x1', x); cursor.setAttribute('x2', x);
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      cursor.style.display = dot.style.display = '';
      tip.replaceChildren(el('div', 'og-tip-date', timeAt(at(i))), el('div', 'og-tip-val', pct1(pts[i])));
      tip.hidden = false;
      const w = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(x / k - w / 2, r.width - w)) + 'px';
      const above = y / k - tip.offsetHeight - 10;
      tip.style.top = Math.max(0, above >= 0 ? above : Math.min(H - tip.offsetHeight, y / k + 12)) + 'px';
    });
    host.addEventListener('mouseleave', () => { tip.hidden = true; if (cursor) cursor.style.display = dot.style.display = 'none'; });
    opts.onDraw?.(draw);

    const stat = (value, name) => el('div', 'og-vret-stat', el('div', 'og-vret-num', value), el('div', 'og-vret-cap', name));
    const stats = [avgMs == null ? null : stat(clock(avgMs), 'Average view duration'), avgPct == null ? null : stat(pct1(avgPct), 'Average percentage viewed')].filter(Boolean);
    const intro = moments.find((m) => m.kind === 'INTRO' && m.score != null);
    const introSec = intro ? (intro.endSec ?? (intro.last != null && secs ? Math.round(at(Math.max(0, Math.min(n - 1, intro.last))) * secs) : null)) : null;
    const badge = intro ? el('div', 'og-vret-badge', el('span', 'og-vret-pip'),
      el('span', null, introSec != null ? `Still watching at ${clock(introSec * 1000)}: ` : 'Still watching after intro: '), el('b', null, pct1(intro.score))) : null;
    // Key moments (Engagement tab): each highlight Studio found, with where it is in the video.
    let list = null;
    if (opts.moments) {
      const span = (m) => {
        const a = m.startSec ?? (m.first != null && secs ? at(Math.max(0, Math.min(n - 1, m.first))) * secs : null);
        const b = m.endSec ?? (m.last != null && secs ? at(Math.max(0, Math.min(n - 1, m.last))) * secs : null);
        if (a == null && b == null) return '';
        if (a == null || b == null || Math.round(a) === Math.round(b)) return clock(Math.round(a ?? b) * 1000);
        return `${clock(Math.round(a) * 1000)} – ${clock(Math.round(b) * 1000)}`;
      };
      const rows = moments.filter((m) => m.name && m.kind !== 'INTRO').slice(0, 4)
        .map((m) => el('div', 'og-vret-moment', el('span', 'og-vret-mname', m.name), el('span', 'og-vret-mtime', span(m))));
      if (rows.length) list = el('div', 'og-vret-moments', el('div', 'og-vret-mhead', 'Key moments'), ...rows);
    }
    return card(title, sub, el('div', 'og-vret', stats.length ? el('div', 'og-vret-stats', ...stats) : null, badge, host, list), seeMore(s, src));
  }

  function render(root, s) {
    const { el, keyCard, shell, safeCard, rangeText, int, show } = U();
    const { card, empty, joinSub } = K();
    const data = s.data || {};
    const isShort = !!data.isShort;
    const names = ['Overview', 'Reach', 'Engagement', 'Audience', ...(data.monetized ? ['Revenue'] : [])];
    const tab = names.includes(s.tab) ? s.tab : names.includes(data.tab) ? data.tab : 'Overview';
    const cards = data.cardsById || {}, failed = data.failedById || {};
    const noun = isShort ? 'Short' : 'video';

    // The period: the video list of periods when it is there, the channel one as a fallback.
    const PT = s.PERIODS || D().VPERIODS || D().PERIODS || {};
    const custom = String(s.periodKey).startsWith('custom:');
    let period = null;
    try { period = (!custom && PT[s.periodKey]) || D().periodOf(s.periodKey, PT); } catch { period = null; }
    period = period || { label: '' };
    const life = s.periodKey === 'since_publish' || period.noPrev;
    // "Since published" has no previous period to compare with.
    if (life) period = { ...period, noPrev: true, days: undefined };
    const LIFE = isShort ? 'Since uploaded' : 'Since published';

    let metrics = Array.isArray(data.metrics) ? data.metrics : null;
    if (!metrics && data.kmCard) { try { metrics = D().metricsOf(data.kmCard); } catch { metrics = null; } }
    metrics = (metrics || []).filter((m) => m && show[m.key] && (m.total === null || Number.isFinite(m.total))).slice(0, 5);
    const pts = metrics[0]?.series || [];
    const range = pts.length ? (s.periodKey === 'since_publish' ? `${U().day(pts[0].x)} – Now` : rangeText(pts[0].x, pts[pts.length - 1].x)) : '';
    const ends = pts.length ? [pts[0].x, pts[pts.length - 1].x] : null;
    const P = s.periodKey === 'since_publish' ? LIFE : period.label === 'Custom' ? range : period.label || '';

    // One resize hook for the key chart and the retention curve together.
    const redraws = [], starts = [];
    const ctx = { ...s, onResize: (fn) => { if (fn) redraws.push(fn); } };
    s.onResize?.(() => redraws.forEach((fn) => { try { fn(); } catch (e) { console.warn('[OG Studio]', e); } }));
    const onDraw = (fn) => { redraws.push(fn); starts.push(fn); };

    // One card slot: failed -> "Couldn't load" (or nothing for a secondary card); missing -> nothing; broken -> small fallback.
    const slot = (id, title, sub, build, o = {}) => {
      const c = cards[id];
      if (failed[id] || c?.isFailed) return o.secondary ? null : card(title, sub, empty(FAIL), null, 'og-vfail');
      if (!c || c.isHidden) return null;
      return safeCard(() => build(c), title);
    };
    // getVideoTab requests every card with the selected period (P equals LIFE on the default since_publish view).
    const subOf = (fallback) => (metric) => joinSub(metric || fallback, P);
    const withVtr = (c) => (c.config?.stackedBarCardConfig?.metric ? c : { ...c, config: { ...c.config, stackedBarCardConfig: { ...c.config?.stackedBarCardConfig, metric: 'SHORTS_FEED_IMPRESSIONS_VTR' } } });

    const B = {
      traffic: () => slot('traffic', `How viewers found this ${noun}`, joinSub('Views', P), (c) => K().trafficCard(c, joinSub('Views', P), s, `How viewers found this ${noun}`)),
      trafficTypes: () => slot('traffic', 'Traffic source types', joinSub('Views', P), (c) => tcard(c, 'Traffic source types', subOf('Views'), s, { share: true })),
      ext: () => slot('ext', 'External sites', joinSub('Views', P), (c) => tcard(c, 'External sites', subOf('Views'), s, { detail: true, share: true, max: 5 }), { secondary: true }),
      playlists: () => slot('playlists', `Playlists featuring this ${noun}`, joinSub('Views', P), (c) => tcard(c, `Playlists featuring this ${noun}`, subOf('Views'), s, { detail: true, share: true, max: 5 }), { secondary: true }),
      suggested: () => slot('suggested', `Content suggesting this ${noun}`, joinSub('Views', P), (c) => tcard(c, `Content suggesting this ${noun}`, subOf('Views'), s, { detail: true, share: true, max: 5 }), { secondary: true }),
      search: () => slot('search', 'YouTube search terms', joinSub('Views', P), (c) => tcard(c, 'YouTube search terms', subOf('Views'), s, { detail: true, share: true, max: 5 }), { secondary: true }),
      funnel: () => slot('funnel', 'Impressions and how they led to watch time', P, (c) => K().funnel(c, 'Impressions and how they led to watch time', s, range || P)),
      shortsEng: () => (isShort ? slot('shortsEng', 'How viewers engaged', P, (c) => K().stacked(withVtr(c), 'How viewers engaged', P, s), { secondary: true }) : null),
      ret: (moments) => {
        const title = 'Audience retention';
        const ret = failed.ret || cards.ret?.isFailed || cards.ret?.isHidden ? null : cards.ret;
        const reth = failed.reth || cards.reth?.isFailed || cards.reth?.isHidden ? null : cards.reth;
        if ((failed.ret || cards.ret?.isFailed) && !reth) return card(title, P, empty(FAIL), null, 'og-vfail');
        if (!ret && !reth) return null;
        return safeCard(() => retentionCard(ret, reth, title, P, s, { moments, onDraw }), title);
      },
      likes: () => slot('likes', 'Likes (vs. dislikes)', P, (c) => likesCard(c, 'Likes (vs. dislikes)', P, s)),
      loyalty: () => slot('loyalty', 'Watch behavior', joinSub('Views', P), (c) => tcard(c, 'Watch behavior', subOf('Views'), s, { share: true })),
      subs: () => slot('subs', 'Watch time from subscribers', joinSub('Watch time', P), (c) => tcard(c, 'Watch time from subscribers', subOf('Watch time'), s, { share: true })),
      demo: () => slot('demo', 'Age and gender', joinSub('Views', P), (c) => K().demographics(c, 'Age and gender', joinSub('Views', P), s)),
      country: () => slot('country', 'Top geographies', joinSub('Views', P), (c) => tcard(c, 'Top geographies', subOf('Views'), s, { share: true, max: 5 })),
      device: () => slot('device', 'Device type', P, (c) => tcard(c, 'Device type', subOf(''), s, { share: true }), { secondary: true }),
      lang: () => slot('lang', 'Top subtitle/CC languages', joinSub('Views', P), (c) => tcard(c, 'Top subtitle/CC languages', subOf('Views'), s, { share: true, max: 5 }), { secondary: true }),
      formats: () => slot('formats', 'Formats your viewers watch on YouTube', P, (c) => K().formats(c, P), { secondary: true }),
      sources: () => slot('sources', 'How you make money', joinSub('Estimated', P), (c) => tcard(c, 'How you make money', joinSub('Estimated', P), s, { barMax: 146, dropZero: true, share: true })),
      cpm: () => slot('cpm', 'How much advertisers pay', P, (c) => cpmCard(c, 'How much advertisers pay', P, s), { secondary: isShort }),
      adtypes: () => slot('adtypes', 'Earnings by ad type', joinSub('YouTube ad revenue', P), (c) => tcard(c, 'Earnings by ad type', joinSub('YouTube ad revenue', P), s, { barMax: 146, dropZero: true, share: true }), { secondary: isShort }),
      perf: () => slot('perf', `${isShort ? 'Short' : 'Video'} performance`, P, (c) => K().revenuePerf(c, `${isShort ? 'Short' : 'Video'} performance`, P, s), { secondary: true }),
    };
    const LAYOUT = {
      Reach: [['trafficTypes', 'ext', 'playlists'], [isShort ? 'shortsEng' : 'funnel', 'suggested', 'search']],
      Engagement: [['retFull'], ['shortsEng', 'likes']],
      Audience: [['loyalty', 'subs', 'demo'], ['country', 'device', 'lang', 'formats']],
      Revenue: [['sources', 'cpm'], ['adtypes', 'perf']],
    };
    const build = (id) => safeCard(() => (id === 'retFull' ? B.ret(true) : B[id]()), null);

    let key = null;
    const more = tab !== 'Overview' && (data.kmCard || cards.km) ? () => s.explore('card', data.kmCard || cards.km) : () => s.explore('key');
    const [color, fill] = COLORS[tab] || [];
    if (metrics.length) {
      try { key = keyCard({ metrics, uploads: [] }, period, ctx, { prevRange: '', more, ...(color ? { color, fill } : {}) }); } catch (e) { console.warn('[OG Studio]', e); key = null; }
      if (key && metrics.length > 4) key.node.classList.add('og-v5');
    }
    const keyNode = key ? key.node : failed.km ? card('Key numbers', P, empty(FAIL), null, 'og-vfail og-vkeyfail') : null;

    // Compact header: which video this is, and the dates on screen.
    let name = typeof data.title === 'string' ? data.title.trim() : '';
    let headline = '';
    const head = cards.header?.personalizedHeaderCardData?.title;
    if (typeof head === 'string') headline = head.trim();
    const subtitle = (typeof data.subtitle === 'string' ? data.subtitle.trim() : '')
      || (typeof cards.header?.personalizedHeaderCardData?.subtitle === 'string' ? cards.header.personalizedHeaderCardData.subtitle.trim() : '');
    // data.title is Studio's headline sentence when it comes from the header card, not the video's name.
    if (name && (name === headline || /^(This|Your|People|Nice|Great|Keep|Way) /i.test(name))) { headline = headline || name; name = ''; }
    const vidId = (window.location.pathname.match(/\/video\/([\w-]{6,})/) || [])[1] || cards.reth?.audienceRetentionHighlightsCardData?.videosData?.[0]?.videoId;
    if (!name && vidId) {
      // The video's own name, when any card on this tab happens to carry it.
      for (const c of Object.values(cards)) {
        const t = c && entities(c).videos?.[vidId]?.title;
        if (typeof t === 'string' && t.trim()) { name = t.trim(); break; }
      }
      if (!name && titleCache[vidId]) name = titleCache[vidId];
      if (!name) name = document.querySelector('ytcp-entity-page #entity-name, #entity-name')?.textContent?.trim() || '';
    }
    if (vidId && name) titleCache[vidId] = name;
    const vtitle = name ? el('div', 'og-vtitle', el('div', 'og-vtitle-name', name), el('div', 'og-vtitle-sub', joinSub(isShort ? 'Short' : 'Video', s.periodKey === 'since_publish' ? LIFE : range || P))) : null;
    if (vtitle) vtitle.firstChild.title = name;

    let body;
    if (tab === 'Overview') {
      if (!headline) {
        const views = metrics.find((m) => m.key === 'views' && m.total != null);
        if (views) headline = `This ${noun} has gotten ${plural(views.total, 'view')} ${s.periodKey === 'since_publish' ? (isShort ? 'since it was uploaded' : 'since it was published') : /^(Last|First) /.test(P) ? `in the ${P.charAt(0).toLowerCase()}${P.slice(1)}` : P ? `in ${P}` : 'in this period'}`;
      }
      const stack = [isShort ? build('shortsEng') : null, safeCard(() => B.ret(false), 'Audience retention'), build('traffic')].filter(Boolean);
      const rt = failed.rt ? card('Realtime', null, empty(FAIL), null, 'og-rt og-vfail') : safeCard(() => U().realtimeCard(data.realtime, s, { hideSubs: true }), 'Realtime');
      body = el('div', 'og-cols og-vcols',
        el('div', 'og-main',
          headline ? el('h2', 'og-title', headline) : null,
          subtitle ? el('div', 'og-subtitle', subtitle) : null,
          keyNode,
          stack.length ? el('div', 'og-vstack', ...stack) : null,
          !keyNode && !stack.length ? el('div', 'og-vstack', card(`${isShort ? 'Short' : 'Video'} analytics`, null, empty(Object.values(failed).some(Boolean) ? FAIL : NONE))) : null),
        el('div', 'og-rail', rt));
    } else {
      body = el('div', 'og-tabbody');
      if (color) body.style.setProperty('--tc', color);
      if (keyNode) body.append(keyNode);
      const [l, r] = (LAYOUT[tab] || [[], []]).map((ids) => ids.map(build).filter(Boolean));
      if (l.length || r.length) body.append(el('div', 'og-2col', el('div', 'og-colstack', ...l), el('div', 'og-colstack', ...r)));
      if (!body.children.length) body.append(card(tab, null, empty(Object.values(failed).some(Boolean) ? FAIL : NONE)));
    }
    const page = el('div', 'og-vpage', vtitle || (tab === 'Overview' ? null : el('div', 'og-gap24')), body);
    shell(root, { ...s, title: isShort ? 'Short analytics' : 'Video analytics', tabs: names, chips: [], active: tab, range, ends, monetized: data.monetized, PERIODS: PT }, page);
    try { key?.start(); } catch (e) { console.warn('[OG Studio]', e); }
    starts.forEach((fn) => { try { fn(); } catch (e) { console.warn('[OG Studio]', e); } });
  }

  window.OGVideo = { render };
})();
