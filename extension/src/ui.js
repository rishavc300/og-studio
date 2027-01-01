// OG Studio: draws the classic pages from data.js. Sizes come from measuring the real old page at 1920 wide.
// No innerHTML anywhere (Studio uses Trusted Types).
(() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, ...kids) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    for (const k of kids) if (k != null) e.append(k);
    return e;
  };
  const svg = (tag, attrs) => {
    const e = document.createElementNS(SVG, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  const ICON = {
    down: 'M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm0 5a1 1 0 011 1v7.586l2.293-2.293a1 1 0 111.414 1.414L12 18.414l-4.707-4.707a1 1 0 111.414-1.414L11 14.586V7a1 1 0 011-1Z',
    caret: 'M18.707 8.793a1 1 0 00-1.414 0L12 14.086 6.707 8.793a1 1 0 10-1.414 1.414L12 16.914l6.707-6.707a1 1 0 000-1.414Z',
    more: 'M12 4a2 2 0 100 4 2 2 0 000-4Zm0 6a2 2 0 100 4 2 2 0 000-4Zm0 6a2 2 0 100 4 2 2 0 000-4Z',
    spark: 'M12 1.5 14.6 9.4 22.5 12l-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6L12 1.5Z',
    warn: 'M12 2 1 21h22L12 2Zm0 4.2L19.5 19h-15L12 6.2ZM11 10v5h2v-5h-2Zm0 6v2h2v-2h-2Z',
    heart: 'M12 21s-8.5-5.2-10-10.3C1 7.2 3.2 4 6.6 4c2.1 0 3.9 1 5.4 3 1.5-2 3.3-3 5.4-3C20.8 4 23 7.2 22 10.7 20.5 15.8 12 21 12 21Zm0-2.4c3.2-2.1 7.2-5.3 8.1-8.4.7-2.3-.6-4.2-2.7-4.2-1.7 0-3 1-4.3 3L12 10l-1.1-1c-1.3-2-2.6-3-4.3-3-2.1 0-3.4 1.9-2.7 4.2.9 3.1 4.9 6.3 8.1 8.4Z',
    search: 'M11 3a8 8 0 105 14.2l4.4 4.4 1.4-1.4-4.4-4.4A8 8 0 0011 3Zm0 2a6 6 0 110 12 6 6 0 010-12Z',
    cap: 'M12 3 1 9l11 6 9-4.9V17h2V9L12 3Zm-6.8 10.2V17c0 1.7 3 3.5 6.8 3.5s6.8-1.8 6.8-3.5v-3.8L12 17l-6.8-3.8Z',
    clock: 'M12 2a10 10 0 100 20 10 10 0 000-20Zm0 2a8 8 0 110 16 8 8 0 010-16Zm-1 3v6l5 3 1-1.7-4-2.4V7h-2Z',
    check: 'M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1Zm5.207 8.207-6 6a1 1 0 01-1.414 0l-3-3a1 1 0 111.414-1.414L10.5 13.086l5.293-5.293a1 1 0 111.414 1.414Z',
  };
  const icon = (name, size, cls, flip) => {
    const s = svg('svg', { width: size, height: size, viewBox: '0 0 24 24', class: 'og-ic' + (cls ? ' ' + cls : '') });
    if (flip) s.style.transform = 'rotate(180deg)';
    s.append(svg('path', { d: ICON[name] }));
    return s;
  };

  const compact = (n) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  const int = (n) => new Intl.NumberFormat('en-US').format(Math.round(n));
  const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: window.OGData.currency() }).format(n);
  const hours = (ms) => ms / 3.6e6;
  const clock = (ms) => {
    const n = Number(ms);
    if (!Number.isFinite(n) || n < 0) return '0:00';
    const s = Math.floor(n / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
  };
  const day = (ms, year = true) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });

  const show = {
    views: (v) => compact(v), watch: (v) => compact(hours(v)), count: (v) => compact(v),
    subs: (v) => (v > 0 ? '+' : '') + compact(v), revenue: (v) => money(v / 1000),
    pct: (v) => v.toFixed(1) + '%', time: (v) => clock(v),
  };
  const showFull = { ...show, views: (v) => int(v), count: (v) => int(v), subs: (v) => int(v) };
  const showDiff = { ...showFull, views: (v) => compact(v), subs: (v) => compact(v), count: (v) => compact(v) };

  // Same wording rules as the old page: distance from the usual range, else % vs the previous period.
  function delta(m, period, prevRange) {
    if (m.typical) {
      const low = m.typical.low ?? 0, high = m.typical.high ?? 0;
      if (m.total < low) return { dir: 'down', text: `${showDiff[m.key](low - m.total)} less than usual` };
      if (m.total > high) return { dir: 'up', text: `${showDiff[m.key](m.total - high)} more than usual` };
      return { dir: null, text: 'About the same as usual' };
    }
    if (period.noPrev || m.key === 'pct' || m.key === 'time' || !m.previous || m.previous <= 0 || m.total < 0) return null;
    if (m.key === 'revenue' && (period.days || m.clock)) return null;
    const what = period.days ? `previous ${period.days} days` : prevRange;
    if (!what) return null;
    const p = Math.round(Math.abs(m.total / m.previous - 1) * 100);
    if (!p) return { dir: null, text: `About the same as ${what}` };
    const up = m.total > m.previous;
    return { dir: up ? 'up' : 'down', text: `${p}% ${up ? 'more' : 'less'} than ${what}` };
  }

  const button = (label, onClick, cls) => {
    const b = el('button', 'og-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    if (onClick) b.onclick = onClick;
    return b;
  };

  const measure = (() => { let c; return (t) => { c = c || document.createElement('canvas').getContext('2d'); c.font = '12px Roboto, Noto, sans-serif'; return c.measureText(t).width; }; })();
  const longDay = (ms) => new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const monthName = (ms, y) => new Date(ms).toLocaleDateString('en-US', { month: 'short', ...(y ? { year: 'numeric' } : {}) });
  const fitEnd = (t, w) => { if (w <= 0) return ''; if (measure(t) <= w) return t; let s = t; while (s.length > 1 && measure(s + '...') > w) s = s.slice(0, -1); return s + '...'; };

  // Fritsch-Carlson monotone cubic Hermite spline: smooth curves with zero overshoot.
  function smoothPath(pts, cmd = 'M') {
    const n = pts.length;
    if (!n) return '';
    if (n === 1) return `${cmd}${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    if (n === 2) return `${cmd}${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}L${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
    const dx = new Array(n - 1), d = new Array(n - 1), m = new Array(n);
    for (let i = 0; i < n - 1; i++) {
      const h = pts[i + 1].x - pts[i].x;
      dx[i] = h;
      d[i] = Math.abs(h) < 1e-6 ? 0 : (pts[i + 1].y - pts[i].y) / h;
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] === 0 || d[i] === 0 || (d[i - 1] > 0) !== (d[i] > 0)) {
        m[i] = 0;
      } else {
        const w1 = 2 * Math.abs(dx[i]) + Math.abs(dx[i - 1]);
        const w2 = Math.abs(dx[i]) + 2 * Math.abs(dx[i - 1]);
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
    let out = `${cmd}${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1], h = dx[i];
      if (Math.abs(h) < 1e-6) {
        out += `L${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
        continue;
      }
      const cx1 = p0.x + h / 3, cy1 = p0.y + (m[i] * h) / 3;
      const cx2 = p1.x - h / 3, cy2 = p1.y - (m[i + 1] * h) / 3;
      out += `C${cx1.toFixed(1)},${cy1.toFixed(1)} ${cx2.toFixed(1)},${cy2.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
    }
    return out;
  }

  const compact2 = (n) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n);

  // Measured from the old chart: 16px above the plot, 4 grid rows, y labels 20px past the plot,
  // up to 7 date labels with the outer two cut to fit, upload markers in a 30px band under the plot.
  function chart(host, m, opts = {}) {
    const monthly = !!(opts.monthly && m?.monthly);
    const pts = (opts.monthly && m?.monthly) || m?.series;
    if (!m || !pts || !pts.length) { host.replaceChildren(); return; }
    const W = host.clientWidth;
    if (W < 60) return; // keep existing chart when hidden/collapsed
    const clean = pts
      .filter((p) => p && Number.isFinite(Number(p.x)))
      .map((p) => ({ x: Number(p.x), y: Number.isFinite(Number(p.y)) ? Number(p.y) : 0 }))
      .sort((a, b) => a.x - b.x);
    if (!clean.length) { host.replaceChildren(); return; }
    const typ = !monthly && Array.isArray(m.typicalSeries) && m.typicalSeries.length >= 2
      ? m.typicalSeries.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.lo) && Number.isFinite(p.hi)).sort((a, b) => a.x - b.x)
      : null;
    const hasTyp = Boolean(typ && typ.length >= 2 && typ.some((p) => p.hi > 0 || p.lo > 0));
    const typData = hasTyp ? typ : null;
    let last = clean.length - 1;
    const missAt = m.missingFrom != null && Number.isFinite(Number(m.missingFrom)) ? Number(m.missingFrom) : null;
    if (missAt != null) { const k = clean.findIndex((p) => p.x >= missAt); if (k >= 0) last = k - 1; }
    const lastDate = new Date(clean[clean.length - 1].x);
    const endBound = monthly
      ? new Date(lastDate.getFullYear(), lastDate.getMonth() + 1, 1).getTime()
      : new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate() + 1).getTime();
    const uploads = (opts.uploads || []).filter((t) => t >= clean[0].x && t < endBound);
    const band = uploads.length ? 30 : 0;
    const L = 20, T = 16, PH = band ? 108 : 114, H = T + PH + band + 24;
    const visPts = last >= 0 ? clean.slice(0, last + 1) : [];
    const ys = visPts.length ? visPts.map((p) => p.y) : [0];
    const scale = m.key === 'watch' ? hours : m.key === 'revenue' ? (v) => v / 1000 : m.key === 'time' ? (v) => v / 1000 : (v) => v;
    const unitScale = scale(1) || 1;
    const unit = 1 / unitScale;
    const lo = Math.min(...ys, ...(typData ? typData.map((p) => p.lo) : []), 0);
    const hi = Math.max(...ys, ...(typData ? typData.map((p) => p.hi) : []), 0);
    let step;
    if (hi <= lo) {
      step = m.key === 'time' ? 1000 : m.key === 'revenue' ? 1000 : unit;
    } else if (m.key === 'time') {
      const wantSec = (hi - lo) / 3000;
      const secStep = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].find((k) => k >= wantSec) || Math.ceil(wantSec / 3600) * 3600;
      step = secStep * 1000;
    } else {
      const rawWant = scale((hi - lo) / 3);
      const intMetric = m.key === 'views' || m.key === 'subs' || m.key === 'count';
      const want = rawWant > 0 && Number.isFinite(rawWant) ? rawWant : 1;
      const pow = 10 ** Math.floor(Math.log10(want));
      const mults = intMetric && pow < 10 ? [1, 2, 3, 4, 5, 10] : [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];
      const mult = mults.find((k) => k * pow >= want) || 10;
      const rawStep = (mult * pow) / unitScale;
      step = intMetric ? Math.max(1, rawStep) : rawStep;
    }
    const min = Math.floor(lo / step) * step;
    const maxRaw = min + step * 3 >= hi ? min + step * 3 : Math.ceil(hi / step) * step;
    const max = maxRaw > min ? maxRaw : min + step;
    const cleanZero = (v) => (Math.abs(v) < step * 1e-6 ? 0 : v);
    const fineWatch = m.key === 'watch' && scale(step) < 0.1;
    const axis = (v) => { const c = cleanZero(v); return m.key === 'revenue' ? money(scale(c)) : m.key === 'pct' ? scale(c).toFixed(0) + '%' : m.key === 'time' ? clock(c) : fineWatch ? compact2(scale(c)) : compact(scale(c)); };
    const rowCount = Math.max(1, Math.round((max - min) / step));
    const labels = Array.from({ length: rowCount + 1 }, (_, k) => cleanZero(min + k * step));
    const lw = Math.max(...labels.map((v) => measure(axis(v))), 0);
    const PW = W - (typData ? 26 : 21) - lw - 20 - L;
    if (PW <= 10) return;
    host.replaceChildren();
    const n = clean.length - 1;
    const minX = typData ? Math.min(clean[0].x, typData[0].x) : clean[0].x;
    const maxX = typData ? Math.max(clean[n].x, typData[typData.length - 1].x) : clean[n].x;
    const useTime = !monthly && maxX > minX && (Boolean(typData) || Boolean(m.cumulative) || /MINUTE|HOUR/i.test(m.timeUnit || ''));
    const Xval = (xv) => (maxX <= minX ? L + PW / 2 : L + ((xv - minX) / (maxX - minX)) * PW);
    const X = (i) => (useTime ? Xval(clean[i].x) : (n === 0 ? L + PW / 2 : L + (i / n) * PW));
    const Y = (v) => T + PH - ((v - min) / (max - min)) * PH;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'og-svg' });
    const hasZero = labels.some((v) => v === 0);
    labels.forEach((v, k) => {
      const y = Y(v);
      const isBase = hasZero ? v === 0 : k === 0;
      s.append(svg('line', { x1: L, x2: L + PW, y1: y, y2: y, class: isBase ? 'og-base' : 'og-grid' }));
      const t = svg('text', { x: L + PW + 20, y: y + 4, class: 'og-axis' });
      t.textContent = axis(v);
      s.append(t);
    });
    if (last < n) {
      const bx = last < 0 ? L : X(last);
      const bw = last < 0 ? PW : Math.max(0, X(n) - bx);
      if (bw > 0) s.append(svg('rect', { x: bx, y: T, width: bw, height: PH, class: 'og-band' }));
    }
    if (typData) {
      const upPts = typData.map((p) => ({ x: Xval(p.x), y: Y(p.hi) }));
      const loPts = [...typData].reverse().map((p) => ({ x: Xval(p.x), y: Y(p.lo) }));
      const dBand = smoothPath(upPts, 'M') + smoothPath(loPts, 'L') + 'Z';
      s.append(svg('path', { d: dBand, class: 'og-typ-band' }));
    }
    if (last >= 0) {
      if (last === 0) {
        s.append(svg('circle', { cx: X(0), cy: Y(clean[0].y), r: 4, class: 'og-dot' }));
      } else {
        const mainPts = clean.slice(0, last + 1).map((p, i) => ({ x: X(i), y: Y(p.y) }));
        const line = (m.cumulative || typData)
          ? smoothPath(mainPts, 'M')
          : mainPts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join('');
        if (!typData) {
          const baseY = Y(Math.max(min, Math.min(max, 0)));
          s.append(svg('path', { d: `${line}L${mainPts[last].x},${baseY}L${mainPts[0].x},${baseY}Z`, class: 'og-area' }));
        }
        s.append(svg('path', { d: line, class: 'og-line' }));
      }
    }
    const axisY = T + PH + band;
    if (band) s.append(svg('line', { x1: L, x2: L + PW, y1: axisY, y2: axisY, class: 'og-base' }));

    const spanMs = maxX - minX;
    const diffSrc = clean.length >= 2 ? clean : (typData || []);
    const diffs = [];
    for (let i = 1; i < diffSrc.length; i++) { const df = diffSrc[i].x - diffSrc[i - 1].x; if (df > 0) diffs.push(df); }
    diffs.sort((a, b) => a - b);
    const dtMs = diffs.length ? diffs[Math.floor(diffs.length / 2)] : 0;
    const isMinutes = !monthly && (/MINUTE/i.test(m.timeUnit || '') || (Boolean(m.cumulative) && spanMs > 0 && spanMs <= 120 * 60e3 && dtMs > 0 && dtMs <= 5 * 60e3));
    const isHours = !monthly && !isMinutes && (/HOUR/i.test(m.timeUnit || '') || (spanMs > 0 && spanMs <= 72 * 3600e3 && dtMs > 0 && dtMs < 12 * 3600e3));
    const isElapsedHrs = isHours && (Boolean(m.cumulative) || /NTH_/i.test(m.timeUnit || ''));

    const addTick = (xPos, text, anchor) => {
      const t = svg('text', { x: xPos, y: T + PH + band + 21, class: 'og-axis', 'text-anchor': anchor });
      t.textContent = text;
      s.append(t, svg('line', { x1: xPos, x2: xPos, y1: axisY, y2: axisY + 6, class: 'og-base' }));
    };

    if (isMinutes) {
      const totalMin = Math.max(1, Math.round(spanMs / 60000));
      const mStep = [1, 2, 5, 10, 15, 20, 30, 60].find((k) => totalMin / k <= 5) || Math.ceil(totalMin / 5);
      const vals = [];
      for (let v = 0; v < totalMin; v += mStep) vals.push(v);
      if (vals.length && totalMin - vals[vals.length - 1] < mStep * 0.4) vals[vals.length - 1] = totalMin;
      else vals.push(totalMin);
      vals.forEach((v, i) => {
        const lastTick = i === vals.length - 1;
        const label = lastTick ? `${v} ${v === 1 ? 'minute' : 'minutes'}` : String(v);
        addTick(Xval(minX + v * 60000), label, i === 0 ? 'start' : lastTick ? 'end' : 'middle');
      });
    } else if (isElapsedHrs) {
      const totalHr = Math.max(1, Math.round(spanMs / 3600e3));
      const hStep = [1, 2, 3, 4, 6, 8, 12, 24].find((k) => totalHr / k <= 6) || Math.ceil(totalHr / 6);
      const vals = [];
      for (let v = 0; v < totalHr; v += hStep) vals.push(v);
      if (vals.length && totalHr - vals[vals.length - 1] < hStep * 0.4) vals[vals.length - 1] = totalHr;
      else vals.push(totalHr);
      vals.forEach((v, i) => {
        const lastTick = i === vals.length - 1;
        const label = lastTick ? `${v} ${v === 1 ? 'hour' : 'hours'}` : String(v);
        addTick(Xval(minX + v * 3600e3), label, i === 0 ? 'start' : lastTick ? 'end' : 'middle');
      });
    } else if (isHours) {
      const maxTicks = Math.max(2, Math.min(6, Math.floor(PW / 96) + 1));
      const tickXs = Array.from({ length: maxTicks }, (_, i) => minX + (i / (maxTicks - 1)) * spanMs);
      let prevRight = -Infinity;
      tickXs.forEach((tx, i) => {
        const d = new Date(tx);
        const label = `${day(tx, false)}, ${d.toLocaleTimeString('en-US', { hour: 'numeric' })}`;
        const px = Xval(tx);
        const anchor = i === 0 ? 'start' : i === tickXs.length - 1 ? 'end' : 'middle';
        const tw = measure(label);
        const left = anchor === 'start' ? px : anchor === 'end' ? px - tw : px - tw / 2;
        if (i > 0 && i < tickXs.length - 1 && left < prevRight + 8) return;
        addTick(px, label, anchor);
        prevRight = left + tw;
      });
    } else if (useTime && typData) {
      const ticks = Math.max(2, Math.min(7, Math.floor(PW / 96) + 1));
      const tickPts = Array.from({ length: ticks }, (_, i) => {
        const tx = minX + (ticks === 1 ? 0 : (i / (ticks - 1)) * (maxX - minX));
        return { x: Xval(tx), label: day(tx) };
      });
      const seen = new Set();
      tickPts.forEach((tp, i) => {
        const edge = ticks === 1 ? false : i === 0 || i === ticks - 1;
        if (!edge && seen.has(tp.label)) return;
        seen.add(tp.label);
        let text = tp.label;
        if (edge && ticks > 1) {
          const nb = i === 0 ? tickPts[1] : tickPts[ticks - 2];
          const gap = Math.abs(tp.x - nb.x);
          const avail = Math.max(0, gap - measure(nb.label) / 2 - 8);
          text = fitEnd(tp.label, avail);
        }
        addTick(tp.x, text, edge ? (i === 0 ? 'start' : 'end') : 'middle');
      });
    } else {
      const maxTicks = Math.max(2, Math.min(7, Math.floor(PW / 92) + 1));
      const ticks = Math.min(maxTicks, clean.length);
      const idx = ticks === 1 ? [0] : Array.from({ length: ticks }, (_, i) => Math.floor((i * n) / (ticks - 1) + 0.5));
      const labelsList = idx.map((k, i) => (monthly ? monthName(clean[k].x, i === 0 || new Date(clean[k].x).getMonth() === 0) : day(clean[k].x)));
      const seen = new Set();
      idx.forEach((k, i) => {
        const edge = monthly || ticks === 1 ? false : i === 0 || i === ticks - 1;
        const full = labelsList[i];
        if (!monthly && !edge && seen.has(full)) return;
        seen.add(full);
        let text = full;
        if (edge) {
          const nbIdx = i === 0 ? 1 : ticks - 2;
          const gap = Math.abs(X(k) - X(idx[nbIdx]));
          const avail = Math.max(0, gap - measure(labelsList[nbIdx]) / 2 - 8);
          text = fitEnd(full, avail);
        }
        addTick(X(k), text, edge ? (i === 0 ? 'start' : 'end') : 'middle');
      });
    }

    // Upload markers: snap each upload to its day/month point, clamp inside the plot before grouping,
    // and merge any markers within 21px so 16px boxes never collide or stack at the right edge.
    if (band) {
      const groups = [];
      let idx0 = 0;
      for (const t of [...uploads].sort((a, b) => a - b)) {
        while (idx0 < n && clean[idx0 + 1].x <= t) idx0++;
        const cx = Math.min(Math.max(X(idx0), L + 8), L + PW - 8);
        const g = groups[groups.length - 1];
        if (g && cx - g.x < 21) g.n++;
        else groups.push({ x: cx, n: 1 });
      }
      for (const g of groups) {
        const bx = g.x - 8, by = T + PH + 7;
        s.append(svg('rect', { x: bx, y: by, width: 16, height: 16, rx: 2, class: 'og-mk' }));
        if (g.n === 1) s.append(svg('path', { d: `M${bx + 5.5} ${by + 3.5}v9l6-4.5z`, class: 'og-mk-p' }));
        else { const t = svg('text', { x: bx + 8, y: by + 12, class: 'og-mk-t', 'text-anchor': 'middle' }); t.textContent = g.n > 9 ? '9+' : String(g.n); s.append(t); }
      }
    }
    const guide = svg('line', { y1: T - 4, y2: T + PH, class: 'og-guide', visibility: 'hidden' });
    const dot = svg('circle', { r: 5, class: 'og-dot', visibility: 'hidden' });
    s.append(guide, dot);
    const tip = el('div', 'og-tip');
    tip.hidden = true;
    const tipTime = (x) => {
      if (monthly) return monthName(x, true);
      if (isMinutes) {
        const mins = Math.max(0, Math.round((x - minX) / 60000));
        return `${mins} ${mins === 1 ? 'minute' : 'minutes'} · ${new Date(x).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
      }
      if (isHours) {
        const hrs = Math.max(0, Math.round((x - minX) / 3600e3));
        const ds = Math.floor(hrs / 24), rh = hrs % 24;
        const elap = ds ? `${ds} ${ds === 1 ? 'day' : 'days'}${rh ? ` ${rh} ${rh === 1 ? 'hour' : 'hours'}` : ''}` : `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
        return `${elap} · ${day(x, false)}, ${new Date(x).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
      }
      return longDay(x);
    };
    const typAt = (x) => {
      if (!typData) return null;
      const pad = dtMs || 0;
      if (x < typData[0].x - pad || x > typData[typData.length - 1].x + pad) return null;
      if (x <= typData[0].x) return typData[0];
      if (x >= typData[typData.length - 1].x) return typData[typData.length - 1];
      let i = 1;
      while (i < typData.length && typData[i].x < x) i++;
      const a = typData[i - 1], b = typData[i];
      if (b.x <= a.x) return b;
      const f = (x - a.x) / (b.x - a.x);
      return { lo: a.lo + f * (b.lo - a.lo), hi: a.hi + f * (b.hi - a.hi) };
    };
    s.addEventListener('mousemove', (e) => {
      if (PW <= 0 || (!typData && last < 0)) return;
      const b = s.getBoundingClientRect();
      const k = b.width > 0 ? W / b.width : 1;
      const mx = (e.clientX - b.left) * k;
      let gx, py, snapX, mainVal = null, showDot = false;
      if (!useTime) {
        if (last < 0) return;
        const i = n === 0 ? 0 : Math.max(0, Math.min(last, Math.round(((mx - L) / PW) * n)));
        gx = X(i); py = Y(clean[i].y); snapX = clean[i].x; mainVal = clean[i].y; showDot = true;
      } else {
        const tx = minX + Math.max(0, Math.min(1, (mx - L) / PW)) * (maxX - minX);
        const inMain = last >= 0 && tx <= clean[last].x + (dtMs || 0) * 0.5;
        if (inMain) {
          let bestI = 0, bestD = Infinity;
          for (let j = 0; j <= last; j++) { const dist = Math.abs(clean[j].x - tx); if (dist < bestD) { bestD = dist; bestI = j; } }
          gx = X(bestI); py = Y(clean[bestI].y); snapX = clean[bestI].x; mainVal = clean[bestI].y; showDot = true;
        } else if (typData) {
          let bestP = typData[0], bestD = Infinity;
          for (const tp of typData) { const dist = Math.abs(tp.x - tx); if (dist < bestD) { bestD = dist; bestP = tp; } }
          gx = Xval(bestP.x); py = Y((bestP.lo + bestP.hi) / 2); snapX = bestP.x; showDot = false;
        } else {
          return;
        }
      }
      if (showDot) { dot.setAttribute('cx', gx); dot.setAttribute('cy', py); dot.setAttribute('visibility', 'visible'); }
      else dot.setAttribute('visibility', 'hidden');
      guide.setAttribute('x1', gx); guide.setAttribute('x2', gx); guide.setAttribute('visibility', 'visible');
      const kids = [el('div', 'og-tip-date', tipTime(snapX))];
      if (typData) {
        if (mainVal != null) kids.push(el('div', 'og-tip-row', el('i', 'og-leg-dot og-leg-main'), el('span', null, 'This video'), el('b', 'og-tip-main', showFull[m.key](mainVal))));
        const tb = typAt(snapX);
        if (tb) kids.push(el('div', 'og-tip-row og-tip-typ', el('i', 'og-leg-dot og-leg-typ'), el('span', null, 'Typical'), el('b', null, `${show[m.key](tb.lo)} – ${show[m.key](tb.hi)}`)));
      } else if (mainVal != null) {
        kids.push(el('div', 'og-tip-val', showFull[m.key](mainVal)));
      }
      tip.replaceChildren(...kids);
      tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(gx / k - tip.offsetWidth / 2, (b.width || W) - tip.offsetWidth)) + 'px';
      const above = py / k - tip.offsetHeight - 16;
      const below = py / k + 14;
      tip.style.top = Math.max(0, above >= 0 ? above : Math.min(H - tip.offsetHeight, below)) + 'px';
    });
    s.addEventListener('mouseleave', () => { tip.hidden = true; dot.setAttribute('visibility', 'hidden'); guide.setAttribute('visibility', 'hidden'); });
    host.style.height = H + 'px';
    host.style.marginBottom = band ? '12px' : '';
    host.append(s, tip);
    return band;
  }

  function keyCard(data, period, ctx, opts = {}) {
    const leg = el('div', 'og-chart-leg');
    leg.hidden = true;
    const graph = el('div', 'og-chart');
    const foot = el('div', 'og-card-foot');
    const list = data.metrics;
    const hasMonthly = list.some((m) => m.monthly);
    let monthly = hasMonthly;
    const deltas = list.map((m) => (m.total === null || m.processing ? null : delta(m, period, opts.prevRange)));
    const blocks = list.map((m, i) => {
      const d = deltas[i];
      const trendIcon = !d ? null
        : d.dir === 'up' ? icon('down', 18, 'og-trend og-good', true)
        : d.dir === 'down' ? icon('down', 18, 'og-trend')
        : m.typical ? icon('check', 18, 'og-trend og-good') : null;
      const b = el('button', 'og-metric',
        el('div', 'og-metric-label', el('span', 'og-metric-name', m.label), m.clock ? icon('clock', 16, 'og-clock') : null, m.warn && opts.prevRange !== undefined ? icon('warn', 16, 'og-clock') : null),
        el('div', 'og-metric-row', el('div', 'og-metric-total', m.total === null || m.processing ? '—' : show[m.key](m.total)), trendIcon),
        d ? el('div', 'og-metric-delta', d.text) : null);
      b.type = 'button';
      b.onclick = () => pick(i);
      return b;
    });
    // Old block height: 108 with no comparison line, 110 with one, 114 when Views has one.
    const bh = deltas.some((d, i) => d && list[i].key === 'views') ? 114 : deltas.some(Boolean) ? 110 : 108;
    let cur = 0;
    let granEl = null;
    const draw = () => {
      const m = list[cur];
      if (granEl) granEl.hidden = !m?.monthly;
      const showTypLeg = !(monthly && m?.monthly) && Array.isArray(m?.typicalSeries) && m.typicalSeries.length >= 2 && m.typicalSeries.some((p) => p.hi > 0 || p.lo > 0);
      leg.hidden = !showTypLeg;
      if (showTypLeg) {
        leg.replaceChildren(
          el('span', 'og-leg-item', el('i', 'og-leg-dot og-leg-main'), 'This video'),
          el('span', 'og-leg-item', el('i', 'og-leg-dot og-leg-typ'), 'Typical performance'),
        );
      }
      chart(graph, m, { uploads: data.uploads, monthly });
    };
    const pick = (i) => { cur = i; blocks.forEach((b, k) => b.classList.toggle('og-on', k === i)); draw(); };
    ctx.onResize?.(draw);
    foot.append(button('See more', opts.more || ctx.advanced));
    if (hasMonthly) {
      granEl = el('div', 'og-gran');
      const mk = (name, v) => { const b = el('button', v === monthly ? 'og-on' : '', name); b.type = 'button'; b.onclick = () => { monthly = v; [...granEl.children].forEach((c) => c.classList.toggle('og-on', c === b)); draw(); }; return b; };
      granEl.append(mk('Monthly', true), mk('Daily', false));
      foot.append(granEl);
    }
    const n = el('div', 'og-card og-keycard', el('div', 'og-metrics', ...blocks), leg, graph, foot);
    n.style.setProperty('--bh', bh + 'px');
    if (opts.color) n.style.setProperty('--ac', opts.color);
    if (opts.fill) n.style.setProperty('--acf', opts.fill);
    return { node: n, start: () => pick(0) };
  }

  function driverCard(d) {
    if (!d) return null;
    let bar = null;
    if (d.metric && [d.metric.value, d.metric.low, d.metric.high].every((v) => Number.isFinite(v)) && d.metric.low <= d.metric.high) {
      const { value, low, high, typical } = d.metric;
      const denom = Number.isFinite(typical) && typical > 0 ? typical : (high > 0 ? high : 1);
      const off = (v) => 197 * Math.min(1, Math.max(0, v) / denom);
      const x = value < low ? 202 - off(low - value) : value > high ? 464 + off(value - high) : 202 + 262 * ((value - low) / (high - low || 1));
      const point = el('div', 'og-range-point');
      point.style.left = `calc(${((x / 664) * 100).toFixed(2)}% - 7px)`;
      const badge = value < low ? icon('down', 24, 'og-trend') : value > high ? icon('down', 24, 'og-trend og-good', true) : icon('check', 24, 'og-good');
      const label = el('div', 'og-range-label', badge,
        el('div', null, el('div', 'og-range-title', d.metric.title), el('div', 'og-range-sub', d.metric.subtitle)));
      label.style.left = `${(Math.max(0, Math.min(x - 27, 362)) / 664 * 100).toFixed(2)}%`;
      bar = el('div', 'og-range', label,
        el('div', 'og-range-bar', el('div', 'og-range-lo'), el('div', 'og-range-mid'), el('div', 'og-range-hi')), point,
        el('div', 'og-range-bounds', el('span', null, compact(low)), el('span', null, compact(high))));
    }
    return el('div', 'og-driver', el('h2', 'og-h18', d.title), el('div', 'og-driver-sub', d.subtitle), bar,
      ...(d.rows || []).map((r) => {
        let link = null;
        if (r.link) { link = el('a', 'og-driver-link', r.link); link.target = '_blank'; link.rel = 'noopener'; if (/^https:\/\//.test(r.url)) link.href = r.url; }
        return el('div', 'og-driver-row', icon('cap', 24, 'og-cap'), el('div', null, el('p', null, r.text), link));
      }));
  }

  const thumb = (v, cls) => { const i = el('img', cls); if (v?.thumb && /^https?:\/\//i.test(v.thumb)) i.src = v.thumb; i.alt = ''; return i; };

  function topTable(rows, ctx) {
    if (!rows.length) return null;
    const head = el('div', 'og-row og-row-head', el('div', 'og-c-title', 'Content'),
      el('div', 'og-c-num', el('span', 'og-wrap2', 'Average view duration')), el('div', 'og-c-views og-strong', 'Views'));
    const body = rows.map((r, i) => {
      const row = el('div', 'og-row' + (r.id && ctx.video ? ' og-clickable' : ''),
        el('div', 'og-c-title', el('div', 'og-rank', String(i + 1)), thumb(r, 'og-thumb'),
          el('div', 'og-t', el('div', 'og-t-name', r.title), r.published ? el('div', 'og-t-date', day(r.published)) : null)),
        el('div', 'og-c-num', r.avgMs == null ? '' : clock(r.avgMs), r.avgPct == null ? null : el('span', 'og-pct', `(${r.avgPct.toFixed(1)}%)`)),
        el('div', 'og-c-views', r.views == null ? '' : int(r.views)));
      if (r.id && ctx.video) row.onclick = () => ctx.video(r.id);
      return row;
    });
    return el('div', 'og-top', el('div', 'og-startline'), el('h2', 'og-h18 og-top-title', 'Your top content in this period'),
      el('div', 'og-top-table', head, ...body), el('div', 'og-top-foot', button('See more', () => ctx.explore('top'))));
  }

  // Any card renderer that throws becomes a small "couldn't load" card (or nothing), never a blank page.
  function safeCard(fn, title) {
    try { return fn(); } catch (e) {
      console.warn('[OG Studio]', e);
      return title ? el('div', 'og-card og-vfail', el('h2', 'og-h18', title), el('div', 'og-vfail-msg', "Couldn't load this report.")) : null;
    }
  }

  // The 48 hour / 60 minutes choice survives the card being rebuilt every minute, reset on entity switch.
  let rtMode = '48', rtEntity = '';
  function miniSpark(vals) {
    const n = vals.length;
    const W = 44, H = 16, baseY = 15.5;
    const max = Math.max(...vals, 1);
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'og-rt-spark', 'aria-hidden': 'true' });
    s.append(svg('line', { x1: 0, x2: W, y1: baseY, y2: baseY, class: 'og-rt-spark-base' }));
    if (vals.some((v) => v > 0)) {
      const pts = vals.map((v, i) => ({ x: (i / (n - 1)) * W, y: baseY - 1 - (Math.max(0, v) / max) * (baseY - 2.5) }));
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
      s.append(svg('path', { d: `${line}L${W},${baseY - 0.5}L0,${baseY - 0.5}Z`, class: 'og-rt-spark-area' }));
      s.append(svg('path', { d: line, class: 'og-rt-spark-line' }));
    }
    return s;
  }
  function realtimeCard(rt, ctx, opts = {}) {
    if (!rt) return null;
    const entMatch = location.pathname.match(/^\/(channel|video)\/([^/?#]+)/);
    const entKey = entMatch ? `${entMatch[1]}:${entMatch[2]}` : location.pathname;
    if (entKey !== rtEntity) { rtEntity = entKey; rtMode = '48'; }
    const has48 = !!rt.hours?.length;
    const has60 = !!rt.hours60?.length;
    const traffic = rt.topKind === 'TRAFFIC_SOURCE_TYPE';
    const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const sec = el('div', 'og-sec'), chartBox = el('div', 'og-rt-chart'), topBox = el('div', 'og-rt-top');
    const paint = () => {
      const m60 = has60 && (rtMode === '60' || !has48);
      const vals = ((m60 ? rt.hours60 : rt.hours) || []).map(num);
      const tsList = (m60 ? rt.timestamps60 : rt.timestamps48) || [];
      const rawTotal = m60 ? rt.views60 : rt.views48;
      const total = rawTotal != null && Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : (vals.length ? vals.reduce((a, b) => a + b, 0) : null);
      const top = (m60 ? rt.top60 : rt.top) || [];
      const max = Math.max(...vals, 1);
      const BW = 280, BH = 36, baseY = 35.5;
      const svgBars = svg('svg', { viewBox: `0 0 ${BW} ${BH}`, width: '100%', height: BH, class: 'og-bars-svg', preserveAspectRatio: 'none' });
      svgBars.append(svg('line', { x1: 0, x2: BW, y1: baseY, y2: baseY, class: 'og-rt-base' }));
      const pitch = vals.length ? BW / vals.length : BW;
      const gap = vals.length > 50 ? 0.9 : 1.3;
      const bw = Math.max(1.2, pitch - gap);
      const rects = vals.map((v, i) => {
        const h = v > 0 ? Math.max(1.5, (v / max) * (baseY - 2)) : 0;
        const r = svg('rect', { x: (i * pitch + gap / 2).toFixed(2), y: (baseY - h).toFixed(2), width: bw.toFixed(2), height: h.toFixed(2), rx: '0.8', class: 'og-rt-bar' });
        svgBars.append(r);
        return r;
      });
      // Hover a bar: that hour's (or minute's) views, like the old card. Prefer server timestamp when present.
      const tip = el('div', 'og-tip og-rt-tip');
      tip.hidden = true;
      const fmtT = (x) => x.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      const fmtD = (x) => x.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const slotText = (i) => {
        const rawTs = Number(tsList[i]);
        const d = Number.isFinite(rawTs) && rawTs > 0 ? new Date(rawTs) : new Date();
        if (!(Number.isFinite(rawTs) && rawTs > 0)) {
          if (m60) { d.setSeconds(0, 0); d.setMinutes(d.getMinutes() - (vals.length - 1 - i)); }
          else { d.setMinutes(0, 0, 0); d.setHours(d.getHours() - (vals.length - 1 - i)); }
        }
        if (m60) return `${fmtD(d)}, ${fmtT(d)}`;
        return `${fmtD(d)}, ${fmtT(d)} – ${fmtT(new Date(d.getTime() + 3600000))}`;
      };
      svgBars.addEventListener('mousemove', (ev) => {
        const r = svgBars.getBoundingClientRect();
        if (!vals.length || !r.width) return;
        const i = Math.min(vals.length - 1, Math.max(0, Math.floor(((ev.clientX - r.left) / r.width) * vals.length)));
        svgBars.classList.add('og-hovering');
        rects.forEach((b, j) => b.classList.toggle('og-on', j === i));
        tip.replaceChildren(el('div', 'og-tip-date', slotText(i)), el('div', 'og-tip-val', `${int(vals[i])} views`));
        tip.hidden = false;
        const w = tip.offsetWidth;
        tip.style.left = Math.max(0, Math.min(ev.clientX - r.left - w / 2, r.width - w)) + 'px';
      });
      svgBars.addEventListener('mouseleave', () => { tip.hidden = true; svgBars.classList.remove('og-hovering'); rects.forEach((b) => b.classList.remove('og-on')); });
      const labelLeft = m60 ? `-${vals.length || 60}m` : `-${vals.length || 48}h`;
      sec.replaceChildren(el('div', 'og-big', total == null ? '—' : int(total)), el('div', 'og-sub', m60 ? 'Views · Last 60 minutes' : 'Views · Last 48 hours'));
      chartBox.replaceChildren(tip, svgBars, el('div', 'og-barlabels', el('span', null, labelLeft), el('span', null, 'Now')));
      topBox.hidden = !top.length;
      topBox.replaceChildren(el('div', 'og-rt-head', el('span', null, traffic ? 'Top traffic sources' : 'Top content'), el('span', null, 'Views')),
        ...top.map((v) => {
          const vNum = v.views == null ? null : num(v.views);
          const val = el('span', 'og-rt-val', vNum == null ? '—' : int(vNum));
          // Traffic sources: a plain name, no thumbnail, optional sparkline, nothing to open.
          if (traffic) {
            const label = window.OGTabs?.kit?.label?.('TRAFFIC_SOURCE_TYPE', v.id) || v.title || v.id || '';
            const spark = Array.isArray(v.spark) && v.spark.length >= 2 ? miniSpark(v.spark) : null;
            const row = el('div', 'og-rt-row og-rt-src', el('span', 'og-rt-name', label), val, spark);
            if (vNum != null && total > 0) row.title = `${int(vNum)} views (${((vNum / total) * 100).toFixed(1)}%)`;
            return row;
          }
          const row = el('div', 'og-rt-row' + (v.id && ctx.video ? ' og-clickable' : ''), thumb(v, 'og-rt-thumb'), el('span', 'og-rt-name', v.title), val);
          if (v.id && ctx.video) row.onclick = () => ctx.video(v.id);
          return row;
        }));
    };
    let tog = null;
    if (has48 && has60) {
      const mk = (name, mode) => {
        const b = el('button', null, name);
        b.type = 'button';
        b.onclick = () => { rtMode = mode; sync(); paint(); };
        return b;
      };
      const b48 = mk('48 hours', '48'), b60 = mk('60 minutes', '60');
      const sync = () => { b48.classList.toggle('og-on', rtMode !== '60'); b60.classList.toggle('og-on', rtMode === '60'); };
      tog = el('div', 'og-rt-tog', b48, b60);
      sync();
    }
    paint();
    return el('div', 'og-card og-rt',
      el('h2', 'og-h18', 'Realtime'),
      el('div', 'og-live', el('span', 'og-pulse'), el('span', 'og-sub', 'Updating live')),
      opts.hideSubs || traffic || rt.subs == null ? null : el('div', 'og-sec',
        el('div', 'og-big', int(rt.subs)), el('div', 'og-sub', 'Subscribers'), button('See live count', () => ctx.explore('live'), 'og-rt-btn')),
      tog, sec, chartBox, rt.top?.length || (has60 && rt.top60?.length) ? topBox : null,
      el('div', 'og-rt-foot', button('See more', () => ctx.explore('latest'))));
  }

  const ROWS = {
    EXTERNAL_VIEWS: ['Views', (v) => compact(v)],
    VIDEO_THUMBNAIL_IMPRESSIONS_VTR: ['Thumbnail click-through rate', (v) => (v * 100).toFixed(1) + '%'],
    AVERAGE_WATCH_TIME: ['Average view duration', (v) => clock(v)],
  };
  const age = (ms) => {
    const mins = Math.max(1, Math.floor((Date.now() - ms) / 60000));
    if (mins < 60) return `First ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
    const h = Math.floor(mins / 60), d = Math.floor(h / 24), rh = h % 24;
    const ds = d ? `${d} ${d === 1 ? 'day' : 'days'} ` : '';
    return `First ${ds}${rh} ${rh === 1 ? 'hour' : 'hours'}`;
  };
  function latestCard(v, ctx) {
    if (!v) return null;
    const trend = (t) => (t === 'TREND_TYPE_DOWN' ? icon('down', 18, 'og-trend') : t === 'TREND_TYPE_UP' ? icon('down', 18, 'og-trend og-good', true) : t === 'TREND_TYPE_TYPICAL' ? icon('check', 18, 'og-good') : el('span', 'og-noicon'));
    return el('div', 'og-card og-latest',
      el('div', 'og-latest-head', 'Latest content'),
      el('div', 'og-latest-thumb', thumb({ thumb: v.thumb43 || v.thumb }, 'og-latest-img'), el('div', 'og-latest-name', v.title)),
      v.published ? el('div', 'og-latest-age', age(v.published)) : null,
      ...v.rows.filter((r) => ROWS[r.type] && r.value != null).map((r) => el('div', 'og-kv', el('span', null, ROWS[r.type][0]),
        el('span', 'og-kv-v', ROWS[r.type][1](r.value), trend(r.trend)))),
      el('div', 'og-latest-foot', button('See video analytics', () => ctx.video(v.id))));
  }

  // Old custom range dialog: two dates on top, scrolling months, Cancel and Apply.
  function dateDialog(start, end, onApply, onClose) {
    const iso = (d) => d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();
    let a = start, z = end, next = 'a';
    const box = el('div', 'og-dlg');
    const ia = el('div', 'og-dlg-in'), iz = el('div', 'og-dlg-in'), count = el('div', 'og-dlg-n');
    const cells = [];
    const paint = () => {
      ia.textContent = day(a); iz.textContent = day(z);
      const days = Math.round((Date.UTC(z.getFullYear(), z.getMonth(), z.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5) + 1;
      count.textContent = `${days} day${days > 1 ? 's' : ''} selected`;
      for (const [c, t] of cells) {
        c.classList.toggle('og-in', t >= +a && t <= +z);
        c.classList.toggle('og-end', t === +a || t === +z);
      }
    };
    const scroll = el('div', 'og-dlg-sc');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let k = 119; k >= 0; k--) {
      const f = new Date(today.getFullYear(), today.getMonth() - k, 1);
      const grid = el('div', 'og-dlg-m');
      const head = el('div', 'og-dlg-mh', f.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase());
      head.style.gridColumn = `1 / ${Math.max(f.getDay(), 3) + 1}`;
      grid.append(head);
      const count0 = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
      for (let d = 1; d <= count0; d++) {
        const date = new Date(f.getFullYear(), f.getMonth(), d);
        const c = el('button', 'og-dlg-d', String(d));
        c.type = 'button'; c.style.gridColumn = String(date.getDay() + 1);
        if (date > today) c.disabled = true;
        c.onclick = () => {
          if (next === 'a') { a = date; z = date; next = 'z'; } else { if (date < a) { z = a; a = date; } else z = date; next = 'a'; }
          paint();
        };
        cells.push([c, +date]);
        grid.append(c);
      }
      scroll.append(grid);
    }
    const apply = el('button', 'og-dlg-b', 'Apply'), cancel = el('button', 'og-dlg-b', 'Cancel');
    apply.type = cancel.type = 'button';
    apply.onclick = () => { const e = new Date(z); e.setDate(e.getDate() + 1); onApply(`custom:${iso(a)},${iso(e)}`); onClose(); };
    cancel.onclick = onClose;
    box.onclick = (e) => e.stopPropagation();
    box.append(el('div', 'og-dlg-top', ia, el('span', null, '–'), iz), count,
      el('div', 'og-dlg-w', ...['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => el('span', null, x))), scroll, el('div', 'og-dlg-foot', cancel, apply));
    paint();
    box.show = () => { const t = cells.find(([, v]) => v === +a); if (t) scroll.scrollTop = t[0].parentElement.offsetTop; };
    return box;
  }

  let closeOpenPicker = null;
  document.addEventListener('click', () => { if (closeOpenPicker) closeOpenPicker(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && closeOpenPicker) closeOpenPicker(); });

  function periodPicker(PERIODS, cur, range, onPick, seriesEnds) {
    const list = el('div', 'og-menu');
    list.hidden = true;
    list.onclick = (e) => e.stopPropagation();
    const wrap = el('div', 'og-period-wrap');
    const close = () => {
      list.hidden = true;
      wrap.querySelectorAll('.og-dlg').forEach((n) => n.remove());
      if (closeOpenPicker === close) closeOpenPicker = null;
    };
    for (const k in PERIODS) {
      const b = el('button', k === cur ? 'og-on' : '', PERIODS[k].label);
      b.type = 'button';
      b.onclick = () => { close(); onPick(k); };
      list.append(b);
      if (PERIODS[k].gap) list.append(el('hr'));
    }
    const custom = el('button', String(cur).startsWith('custom:') ? 'og-on' : '', 'Custom');
    custom.type = 'button';
    custom.onclick = (e) => {
      e.stopPropagation();
      list.hidden = true;
      wrap.querySelectorAll('.og-dlg').forEach((n) => n.remove());
      const mid = (ms) => { const x = new Date(ms); x.setHours(0, 0, 0, 0); return x; };
      const d = dateDialog(mid(seriesEnds?.[0] ?? Date.now() - 27 * 864e5), mid(seriesEnds?.[1] ?? Date.now()), onPick, close);
      wrap.append(d);
      closeOpenPicker = close;
      d.show();
    };
    list.append(custom);
    const name = String(cur).startsWith('custom:') ? 'Custom' : ((PERIODS[cur] || PERIODS.month || Object.values(PERIODS)[0])?.label || '');
    const btn = el('button', 'og-period', el('span', 'og-period-range', range), el('span', 'og-period-now', name), icon('caret', 24, 'og-caret'));
    btn.type = 'button';
    btn.onclick = (e) => {
      e.stopPropagation();
      const opening = list.hidden;
      if (closeOpenPicker && closeOpenPicker !== close) closeOpenPicker();
      wrap.querySelectorAll('.og-dlg').forEach((n) => n.remove());
      list.hidden = !opening;
      closeOpenPicker = opening ? close : null;
    };
    wrap.append(btn, list);
    return wrap;
  }

  // "Oct 8 – Nov 4, 2026", "Oct 12 – 20, 2026" when sharing a month, or "Dec 22, 2026" for one day.
  function rangeText(a, b) {
    const A = new Date(a), B = new Date(b);
    if (A.getDate() === B.getDate() && A.getMonth() === B.getMonth() && A.getFullYear() === B.getFullYear()) return day(a);
    const same = A.getMonth() === B.getMonth() && A.getFullYear() === B.getFullYear();
    return same ? `${day(a, false)} – ${B.getDate()}, ${B.getFullYear()}` : `${day(a, A.getFullYear() !== B.getFullYear())} – ${day(b)}`;
  }

  function analysesCard(a) {
    if (!a) return null;
    const fmtMetric = (type, v) => {
      if (v == null || !Number.isFinite(Number(v))) return '—';
      const n = Number(v);
      if (type === 'TOTAL_ESTIMATED_EARNINGS') return money(n / 1000);
      if (type === 'EXTERNAL_WATCH_TIME') return compact(hours(n));
      if (type === 'AVERAGE_WATCH_TIME') return clock(n);
      if (type === 'SUBSCRIBERS_NET_CHANGE') return (n > 0 ? '+' : '') + compact(n);
      if (/_VTR$|PERCENT/.test(type || '')) return n.toFixed(1) + '%';
      return compact(n);
    };
    const bar = (d) => el('div', 'og-an-m', el('div', 'og-an-t', d.title, ' ', el('b', null, fmtMetric(d.type, d.value))),
      d.low != null && d.high != null ? el('div', 'og-sub2', `Usual range ${fmtMetric(d.type, d.low)}–${fmtMetric(d.type, d.high)}`) : null);
    return el('div', 'og-an', el('h2', 'og-h18 og-an-h', a.title), ...(a.items || []).map((x) => {
      const more = el('div', 'og-an-more', ...(x.data || []).map(bar));
      more.hidden = true;
      const chev = el('button', 'og-an-chev', icon('caret', 24));
      chev.type = 'button';
      chev.onclick = () => { more.hidden = !more.hidden; chev.classList.toggle('og-on', !more.hidden); };
      return el('div', 'og-an-c', icon('down', 18, 'og-an-ic'), chev, el('div', 'og-an-title', x.title),
        el('div', 'og-an-body', icon('spark', 18, 'og-an-sp'), el('div', 'og-an-i', x.insight)),
        ...(x.subs || []).map((t) => el('div', 'og-an-i og-an-sub', t)), more);
    }));
  }

  const CHIPS = ['How did viewers find my content?', 'How many new viewers did I reach?', 'Summarize my latest video performance'];

  function shell(root, s, body) {
    const { periodKey, PERIODS, onPeriod, onTab, range, active, monetized, onAsk, advanced, ends } = s;
    const names = s.tabs || ['Overview', 'Content', 'Audience', ...(monetized ? ['Revenue'] : []), 'Trends'];
    const chips = s.chips || CHIPS;
    const tabs = names.map((t) => {
      const b = el('button', t === active ? 'og-tab og-on' : 'og-tab', t);
      b.type = 'button';
      if (t !== active) b.onclick = () => onTab(t);
      return b;
    });
    root.replaceChildren(...[
      el('div', 'og-head', el('h1', 'og-h1', s.title || 'Channel analytics'), button('Feedback', () => window.dispatchEvent(new Event('og-feedback')), 'og-fb'), active === 'Trends' ? null : button('Advanced mode', advanced, 'og-adv')),
      !chips.length ? null : el('div', 'og-chips', ...chips.map((c) => { const b = button(c, onAsk); b.prepend(icon('spark', 24)); return b; }), (() => { const m = el('button', 'og-more', icon('more', 24)); m.type = 'button'; m.onclick = onAsk; return m; })()),
      el('div', 'og-sticky', el('div', 'og-tabs', ...tabs), active === 'Trends' ? null : periodPicker(PERIODS, periodKey, range, onPeriod, ends)),
      body].filter(Boolean));
  }

  function renderOverview(root, s) {
    const { data, periodKey } = s;
    if (!data.metrics?.length) throw new Error('no key metrics');
    const period = window.OGData.periodOf(periodKey);
    const pts = data.metrics[0]?.series || [];
    const range = pts.length ? rangeText(pts[0].x, pts[pts.length - 1].x) : '';
    // Years and months compare against the same number of calendar days just before them.
    let prevRange = '';
    if (pts.length > 1 && !period.days) {
      const s0 = new Date(pts[0].x);
      const b = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() - 1).getTime();
      const a0 = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() - pts.length).getTime();
      prevRange = rangeText(a0, b);
    }
    const key = keyCard(data, period, s, { prevRange, more: () => s.explore('key') });
    shell(root, { ...s, range, active: 'Overview', monetized: data.monetized, ends: pts.length ? [pts[0].x, pts[pts.length - 1].x] : null },
      el('div', 'og-cols',
        el('div', 'og-main',
          data.hint ? el('div', 'og-hint', data.hint) : null,
          data.title ? el('h2', 'og-title', data.title) : null,
          data.subtitle ? el('div', 'og-subtitle', data.subtitle) : null,
          key.node,
          safeCard(() => driverCard(data.driver), data.driver?.title),
          safeCard(() => analysesCard(data.analyses), data.analyses?.title),
          safeCard(() => topTable(data.top, s), 'Your top content in this period')),
        el('div', 'og-rail',
          safeCard(() => realtimeCard(data.realtime, s), 'Realtime'),
          safeCard(() => latestCard(data.latest, s), 'Latest content'))));
    key.start();
  }

  const closePickers = () => { if (closeOpenPicker) closeOpenPicker(); };
  window.OGUI = { render: renderOverview, realtimeCard, rangeText, smoothPath, el, svg, icon, button, thumb, keyCard, shell, compact, int, money, clock, day, hours, chart, periodPicker, closePickers, delta, safeCard, show, showFull };
})();
