// OG Studio: classic-style Realtime performance dialog for Advanced mode, with its own charts.
// YouTube hard-coded the "enhanced" Advanced mode (sidebar, Total row, new colours), so no flag brings the old
// dialog back. This draws the old-style dialog on top of Studio's own report, using ONLY the data Studio's
// native report component already fetched (yta-explore-latest-activity .fetchedData). No network calls of its own.
// "New view" flips back to YouTube's view; any failure or missing data leaves the native view alone.
(() => {
  const KEY = 'og.rt.native';           // '1' = the user chose YouTube's new view
  const ID = 'og-rt-dialog';
  let host = null, ui = null, pausedHref = '', toggleBtn = null, lastSig = '';

  const isNative = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  const setNative = (v) => { try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch { /* optional */ } };
  const onRealtime = () => /\/analytics\/.*explore/.test(location.pathname) && new URLSearchParams(location.search).get('explore_type') === 'LATEST_ACTIVITY';

  function comp() {
    const el = document.querySelector('yta-explore-latest-activity');
    if (!el) return null;
    const i = el.inst || el;
    return { el, i, fd: i.fetchedData };
  }

  const css = `
#${ID}{position:fixed;inset:0;z-index:2290;overflow:auto;font-family:Roboto,Arial,sans-serif;--bg:#1f1f1f;--t1:#fff;--t2:#aaa;--bd:rgba(255,255,255,.12);--grid:rgba(255,255,255,.07);--grid2:rgba(255,255,255,.22);--bar1:#7dfbfb;--bar2:#27c3cc;--bar:#5ef7f7;--bar-hi:#c9ffff;--avg:#ffcf5c;--link:#3ea6ff;--hov:rgba(255,255,255,.08);--tip:#323232;background:var(--bg);color:var(--t1)}
#${ID}.light{--bg:#fff;--t1:#0d0d0d;--t2:#606060;--bd:rgba(0,0,0,.12);--grid:rgba(0,0,0,.06);--grid2:rgba(0,0,0,.2);--bar1:#18d0d9;--bar2:#00a3ad;--bar:#00b8c4;--bar-hi:#006d75;--avg:#c27a00;--link:#065fd4;--hov:rgba(0,0,0,.05);--tip:#212121}
#${ID} .h{display:flex;align-items:center;justify-content:space-between;height:64px;padding:0 16px 0 24px;border-bottom:1px solid var(--bd);position:sticky;top:0;background:var(--bg);z-index:5}
#${ID} .rep{cursor:pointer;user-select:none}
#${ID} .rep small{display:block;font-size:12px;color:var(--t2);line-height:16px}
#${ID} .rep b{font-size:16px;font-weight:500;line-height:22px}
#${ID} .rep b::after{content:"";display:inline-block;margin-left:10px;border:5px solid transparent;border-top-color:var(--t1);transform:translateY(3px)}
#${ID} .ib{background:none;border:0;color:var(--t1);width:40px;height:40px;border-radius:50%;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
#${ID} .ib:hover{background:var(--hov)}
#${ID} .ib svg{width:24px;height:24px;fill:currentColor}
#${ID} .sub{display:flex;justify-content:space-between;align-items:center;padding:8px 16px 0 24px}
#${ID} .live{font-size:13px;color:var(--t1);display:flex;align-items:center;gap:6px}
#${ID} .live i{width:8px;height:8px;border-radius:50%;background:var(--bar);display:inline-block;animation:ogrtp 2s infinite}
@keyframes ogrtp{50%{opacity:.35}}
#${ID} .nv{font-size:12px;color:var(--link);cursor:pointer;margin-right:8px;text-decoration:none}
#${ID} .charts{display:flex;flex-wrap:wrap;gap:24px 40px;padding:12px 24px 8px}
#${ID} .ch{flex:1 1 420px;min-width:0}
#${ID} .ct{display:flex;justify-content:space-between;align-items:baseline}
#${ID} .ct span{font-size:14px;color:var(--t1)}
#${ID} .ct strong{font-size:28px;font-weight:400;font-variant-numeric:tabular-nums}
#${ID} .ls{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:11.5px;color:var(--t2);margin:2px 0 4px;min-height:16px}
#${ID} .ls i{display:inline-block;vertical-align:middle;margin-right:5px}
#${ID} .ls .kp{width:8px;height:8px;border-radius:2px;background:var(--bar-hi)}
#${ID} .ls .ka{width:14px;border-top:2px dashed var(--avg);margin-bottom:2px}
#${ID} .cw{position:relative}
#${ID} svg.bc{display:block;width:100%;height:230px;overflow:visible;touch-action:none;user-select:none}
#${ID} svg.bc.nt *{transition:none!important}
#${ID} svg.bc rect.b{transition:y .5s cubic-bezier(.2,.7,.2,1),height .5s cubic-bezier(.2,.7,.2,1),fill .12s}
#${ID} svg.bc rect.b.z{opacity:.3}
#${ID} svg.bc rect.b.pk{fill:var(--bar-hi)}
#${ID} svg.bc rect.b.hl{fill:var(--bar-hi);filter:drop-shadow(0 0 4px var(--bar))}
#${ID} svg.bc rect.band{fill:var(--t1);opacity:0}
#${ID} svg.bc rect.band.on{opacity:.07}
#${ID} svg.bc line.g{stroke:var(--grid);stroke-width:1}
#${ID} svg.bc line.g.z0{stroke:var(--grid2)}
#${ID} svg.bc line.tk{stroke:var(--grid2);stroke-width:1}
#${ID} svg.bc line.avg{stroke:var(--avg);stroke-width:1.2;stroke-dasharray:5 4;opacity:.8;transition:y1 .5s,y2 .5s}
#${ID} svg.bc line.now{stroke:var(--t2);stroke-width:1;stroke-dasharray:2 4;opacity:.6}
#${ID} svg.bc text{fill:var(--t2);font-size:11px;font-family:Roboto,Arial,sans-serif}
#${ID} svg.bc text.nowt{fill:var(--t1);font-weight:500}
#${ID} svg.bc g.pkg{transition:transform .5s cubic-bezier(.2,.7,.2,1)}
#${ID} svg.bc text.pkt{fill:var(--bar-hi);font-weight:500;text-anchor:middle}
#${ID} svg.bc rect.ov{fill:transparent;cursor:crosshair}
#${ID} .tip{position:fixed;z-index:2400;pointer-events:none;background:var(--tip);color:#fff;border-radius:6px;padding:7px 10px;font-size:12px;line-height:16px;box-shadow:0 4px 18px rgba(0,0,0,.55);white-space:nowrap;opacity:0;transition:opacity .08s}
#${ID} .tip.on{opacity:1}
#${ID} .tip small{color:#bdbdbd;font-size:11.5px;display:block}
#${ID} .tip b{font-size:15px;font-weight:500;display:block;margin-top:1px}
#${ID} .tip em{font-style:normal;color:#c9ffff;font-size:11px;margin-left:6px}
#${ID} .main{display:flex;flex-wrap:wrap;gap:24px;padding:16px 24px 40px;align-items:flex-start}
#${ID} .tw{flex:0 1 880px;min-width:0;max-width:100%;overflow-x:auto}
#${ID} table{border-collapse:collapse;width:100%;margin:0;font-size:13px}
#${ID} .pn{flex:1 1 400px;min-width:min(400px,100%);max-width:680px;display:flex;flex-direction:column;gap:16px}
#${ID} .cd{border:1px solid var(--bd);border-radius:12px;padding:16px 18px;background:rgba(255,255,255,.025)}
#${ID}.light .cd{background:rgba(0,0,0,.02)}
#${ID} .cd h3{margin:0 0 2px;font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px}
#${ID} .cd .note{font-size:11.5px;color:var(--t2);margin:0 0 12px;line-height:15px}
#${ID} .chip{font-size:10px;font-weight:500;letter-spacing:.04em;text-transform:uppercase;border:1px solid var(--bd);color:var(--t2);border-radius:10px;padding:1px 7px}
#${ID} .empty{font-size:13px;color:var(--t2);padding:6px 0 2px}
#${ID} .tr{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--bd);cursor:default}
#${ID} .tr:first-of-type{border-top:0}
#${ID} .tr img{width:56px;height:32px;object-fit:cover;border-radius:2px;flex:none;background:#333}
#${ID} .tr.ns img{display:none}
#${ID} .tb{flex:1;min-width:0}
#${ID} .tt{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#${ID} .tt a{color:var(--link);text-decoration:none}
#${ID} .tt a:hover{text-decoration:underline}
#${ID} .ts{font-size:11.5px;color:var(--t2);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#${ID} .tx{display:flex;align-items:center;gap:10px;flex:none}
#${ID} .tx svg.sp{width:84px;height:26px}
#${ID} .bd{font-size:11px;font-weight:500;border-radius:10px;padding:2px 8px;white-space:nowrap;min-width:64px;text-align:center}
#${ID} .bd.spk{background:var(--bar);color:#00282b}
#${ID} .bd.rise{border:1px solid var(--bar);color:var(--bar)}
#${ID}.light .bd.spk{color:#fff}
#${ID} .pace{display:flex;align-items:baseline;gap:10px;margin-bottom:12px}
#${ID} .pace .pc{font-size:30px;font-weight:400;font-variant-numeric:tabular-nums}
#${ID} .pace .pc.up{color:var(--bar)}
#${ID} .pace .pc.dn{color:var(--avg)}
#${ID} .pace span.l{font-size:12.5px;color:var(--t2)}
#${ID} .pb{display:grid;grid-template-columns:62px 1fr auto;align-items:center;gap:4px 10px;font-size:12px;color:var(--t2);margin-bottom:12px}
#${ID} .pb .trk{height:8px;border-radius:4px;background:var(--grid2);overflow:hidden}
#${ID} .pb .fl{height:100%;border-radius:4px;transition:width .5s cubic-bezier(.2,.7,.2,1)}
#${ID} .pb .fl.now{background:linear-gradient(90deg,var(--bar2),var(--bar1))}
#${ID} .pb .fl.avg{background:var(--avg);opacity:.85}
#${ID} .pb b{font-weight:500;color:var(--t1);font-variant-numeric:tabular-nums}
#${ID} .proj{font-size:13px;line-height:19px}
#${ID} .proj b{font-weight:500;font-variant-numeric:tabular-nums}
#${ID} .proj .small{display:block;font-size:11.5px;color:var(--t2);font-style:italic;margin-top:4px}
#${ID} .stkr{display:grid;grid-template-columns:44px 1fr;gap:6px 10px;align-items:center;font-size:11.5px;color:var(--t2);margin-bottom:12px}
#${ID} .stk{display:flex;height:16px;border-radius:5px;overflow:hidden;background:var(--grid2);gap:1px}
#${ID} .sg{height:100%;min-width:0;transition:width .5s cubic-bezier(.2,.7,.2,1),opacity .12s;cursor:default}
#${ID} .sg:hover{opacity:.8}
#${ID} .lg{display:grid;grid-template-columns:10px 1fr 54px 54px;gap:6px 10px;align-items:center;font-size:12.5px}
#${ID} .lg .hd{color:var(--t2);font-size:11px}
#${ID} .lg .hd.r,#${ID} .lg .r{text-align:right;font-variant-numeric:tabular-nums}
#${ID} .lg .dt{width:10px;height:10px;border-radius:3px}
#${ID} .lg .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#${ID} th{font-weight:400;color:var(--t2);text-align:right;padding:12px 16px;border-bottom:1px solid var(--bd);white-space:nowrap;cursor:default}
#${ID} th.s{cursor:pointer}
#${ID} th.s:hover{color:var(--t1)}
#${ID} th.on{color:var(--t1);font-weight:500}
#${ID} th:first-child,#${ID} td:first-child{text-align:left}
#${ID} td{padding:8px 16px;border-bottom:1px solid var(--bd);text-align:right;white-space:nowrap;vertical-align:middle}
#${ID} tr:hover td{background:var(--hov)}
#${ID} .vc{display:flex;align-items:center;gap:12px;max-width:340px}
#${ID} .vc img{width:64px;height:36px;object-fit:cover;border-radius:2px;flex:none;background:#333}
#${ID} .vc a{color:var(--link);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#${ID} .vc a:hover{text-decoration:underline}
#${ID} .num{display:inline-flex;align-items:center;gap:12px;justify-content:flex-end;font-variant-numeric:tabular-nums}
#${ID} .num .n{min-width:44px;text-align:right}
#${ID} svg.sp{width:120px;height:30px;display:block;overflow:visible;cursor:crosshair}
#${ID} svg.sp .ar{fill:var(--bar);opacity:.2}
#${ID} svg.sp .ln{fill:none;stroke:var(--bar);stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}
#${ID} svg.sp .base{stroke:var(--grid2);stroke-width:1}
#${ID} svg.sp .halo{fill:var(--bar);opacity:.3}
#${ID} svg.sp .dot{fill:var(--bar-hi)}
#${ID} svg.sp .gd{stroke:var(--t2);stroke-width:1;opacity:0}
#${ID} svg.sp .hd{fill:var(--bar-hi);opacity:0}
#${ID} svg.sp.flat .ln{opacity:.4}
@media (max-width:900px){#${ID} .main{padding-left:12px;padding-right:12px}#${ID} table.hd th:nth-child(2),#${ID} table.hd td:nth-child(2){display:none}#${ID} td,#${ID} th{padding-left:10px;padding-right:10px}#${ID} .vc{max-width:240px}}
#og-rt-classic-btn{position:fixed;right:136px;top:14px;z-index:2300;font:500 13px Roboto,Arial,sans-serif;color:#3ea6ff;background:transparent;border:1px solid rgba(62,166,255,.5);border-radius:18px;padding:6px 12px;cursor:pointer}
`;

  // Studio enforces Trusted Types, so everything is built with DOM calls (no innerHTML).
  const SVGNS = 'http://www.w3.org/2000/svg';
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'cls') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null) e.append(c);
    return e;
  }
  function sv(tag, attrs, ...kids) {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, String(v));
    for (const c of kids.flat()) if (c != null) e.append(c);
    return e;
  }
  const PATHS = {
    fb: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12zM11 12h2v2h-2zm0-6h2v4h-2z',
    x: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    bm: 'M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2zm0 15-5-2.18L7 18V5h10v13z',
  };
  const icon = (k) => sv('svg', { viewBox: '0 0 24 24' }, sv('path', { d: PATHS[k] }));
  const ib = (a, title, k) => h('button', { cls: 'ib', 'data-a': a, title }, icon(k));

  function ensureStyle() {
    const old = document.getElementById('og-rt-style');
    if (old && old.dataset.v === css.length + '') return;
    old?.remove();
    const s = document.createElement('style'); s.id = 'og-rt-style'; s.dataset.v = css.length + ''; s.textContent = css; document.head.append(s);
  }

  // ---------- time formatting (local time) ----------
  const fmtDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  function t12(d, withMin) {
    let hh = d.getHours(); const ap = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12;
    return { t: withMin ? `${hh}:${String(d.getMinutes()).padStart(2, '0')}` : String(hh), ap };
  }
  function fmtRange(x, ms, withMin) {
    const a = new Date(x), b = new Date(x + ms), A = t12(a, withMin), B = t12(b, withMin);
    return `${fmtDay.format(a)}, ${A.ap === B.ap ? A.t : `${A.t} ${A.ap}`}–${B.t} ${B.ap}`;
  }
  const num = (n) => Math.round(n).toLocaleString();

  function niceMax(m) {
    if (m <= 0) return 3;
    const steps = 3, raw = m / steps, p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= raw) || raw;
    return Math.max(steps, Math.ceil(n) * steps);
  }

  // ---------- shared tooltip ----------
  function showTip(lines, cx, cy) {
    const tip = ui.tip;
    tip.replaceChildren(...lines);
    tip.classList.add('on');
    const r = tip.getBoundingClientRect();
    let x = cx - r.width / 2, y = cy - r.height - 12;
    if (y < 8) y = cy + 18;
    x = Math.max(8, Math.min(innerWidth - r.width - 8, x));
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  const hideTip = () => ui?.tip.classList.remove('on');

  // ---------- big bar chart ----------
  function makeChart(kind) {
    const isH = kind === 'h', unit = isH ? 3600000 : 60000, gid = `ogg-${kind}`;
    const svg = sv('svg', { class: 'bc nt' });
    const grad = sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, sv('stop', { offset: '0%', 'stop-color': 'var(--bar1)' }), sv('stop', { offset: '100%', 'stop-color': 'var(--bar2)' }));
    const gGrid = sv('g'), gX = sv('g'), gBars = sv('g');
    const band = sv('rect', { class: 'band' });
    const avgLine = sv('line', { class: 'avg' });
    const nowLine = sv('line', { class: 'now' });
    const nowTxt = sv('text', { class: 'nowt' }, 'Now');
    const pkText = sv('text', { class: 'pkt', y: 0 });
    const pkG = sv('g', { class: 'pkg' }, pkText);
    const ov = sv('rect', { class: 'ov' });
    svg.append(sv('defs', {}, grad), gGrid, band, gBars, avgLine, nowLine, gX, nowTxt, pkG, ov);
    const wrap = h('div', { cls: 'cw' }, svg);
    const legend = h('div', { cls: 'ls' });
    const o = { kind, wrap, legend, svg, data: [], rects: [], W: 0, hi: null, geo: null };
    const H = 230, L = 8, R = 46, T = 28, B = 28, ph = H - T - B;
    svg.setAttribute('height', H);

    o.update = (series) => {
      o.data = series?.chart?.barSeries?.data || [];
      if (o.rects.length !== o.data.length) {
        gBars.replaceChildren(); o.rects = [];
        for (let i = 0; i < o.data.length; i++) { const r = sv('rect', { class: 'b', fill: `url(#${gid})`, rx: 2 }); gBars.append(r); o.rects.push(r); }
      }
      o.layout();
      if (o.hi != null) o.tipAt(o.hi);
    };

    o.layout = () => {
      const data = o.data, n = data.length, W = o.W;
      if (!W || !n) return;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const pw = W - L - R, vals = data.map((d) => +d.y || 0), mx = Math.max(0, ...vals), max = niceMax(mx);
      const slot = pw / n, bw = Math.max(1.5, slot * 0.72), sum = vals.reduce((a, b) => a + b, 0), avg = sum / n;
      let pkIdx = -1; if (mx > 0) vals.forEach((v, i) => { if (v >= mx) pkIdx = i; });
      o.geo = { L, T, ph, pw, slot, n, max, pkIdx, W };
      // gridlines + y labels
      gGrid.replaceChildren();
      for (let k = 0; k <= 3; k++) {
        const v = (max / 3) * k, y = T + ph - (v / max) * ph;
        gGrid.append(sv('line', { class: k === 0 ? 'g z0' : 'g', x1: L, x2: L + pw, y1: y, y2: y }), sv('text', { x: L + pw + 8, y: y + 4 }, num(v)));
      }
      // bars
      data.forEach((d, i) => {
        const v = vals[i], bh = v > 0 ? Math.max((v / max) * ph, 2) : 2, r = o.rects[i];
        r.setAttribute('x', L + i * slot + (slot - bw) / 2); r.setAttribute('width', bw);
        r.setAttribute('rx', Math.min(2.5, bw / 2));
        r.style.y = (T + ph - bh) + 'px'; r.style.height = bh + 'px';
        r.classList.toggle('z', v === 0); r.classList.toggle('pk', i === pkIdx);
      });
      // average line
      if (mx > 0) {
        const ya = T + ph - (avg / max) * ph;
        avgLine.setAttribute('x1', L); avgLine.setAttribute('x2', L + pw); avgLine.style.display = '';
        avgLine.style.y1 = ya + 'px'; avgLine.setAttribute('y1', ya); avgLine.setAttribute('y2', ya);
      } else avgLine.style.display = 'none';
      // peak label
      if (pkIdx >= 0) {
        const bx = L + pkIdx * slot + slot / 2, by = T + ph - (vals[pkIdx] / max) * ph;
        const cx = Math.max(L + 24, Math.min(L + pw - 24, bx));
        pkText.textContent = num(vals[pkIdx]);
        pkG.style.transform = `translate(${cx}px,${Math.max(12, by - 6)}px)`; pkG.style.display = '';
      } else pkG.style.display = 'none';
      // x ticks
      gX.replaceChildren();
      const minPx = isH ? 54 : 58;
      let step = isH ? 6 : 10; while (step * slot < minPx) step *= 2;
      data.forEach((d, i) => {
        const dt = new Date(d.x); const hr = dt.getHours(), mi = dt.getMinutes();
        const ok = isH ? (hr % step === 0 && mi === 0) : (mi % step === 0);
        const x = L + i * slot;
        if (!ok || x > L + pw - 38) return;
        let label;
        if (isH) label = hr === 0 ? fmtDay.format(dt) : (() => { const t = t12(dt, false); return `${t.t} ${t.ap}`; })();
        else { const t = t12(dt, true); label = `${t.t} ${t.ap}`; }
        gX.append(sv('line', { class: 'tk', x1: x, x2: x, y1: T + ph, y2: T + ph + 4 }), sv('text', { x, y: T + ph + 17, 'text-anchor': 'middle' }, label));
      });
      nowLine.setAttribute('x1', L + pw); nowLine.setAttribute('x2', L + pw); nowLine.setAttribute('y1', T - 4); nowLine.setAttribute('y2', T + ph + 4);
      nowTxt.setAttribute('x', L + pw); nowTxt.setAttribute('y', T + ph + 17); nowTxt.setAttribute('text-anchor', 'middle');
      ov.setAttribute('x', L); ov.setAttribute('y', 0); ov.setAttribute('width', pw); ov.setAttribute('height', T + ph + B);
      band.setAttribute('y', T); band.setAttribute('height', ph); band.setAttribute('width', slot);
      // legend
      const pkd = pkIdx >= 0 ? data[pkIdx] : null;
      legend.replaceChildren(
        h('span', {}, h('i', { cls: 'kp' }), pkd ? `Peak ${num(vals[pkIdx])} · ${fmtRange(pkd.x, unit, !isH)}` : 'No views in this window'),
        h('span', {}, h('i', { cls: 'ka' }), `Average ${avg >= 10 ? num(avg) : avg.toFixed(1)} per ${isH ? 'hour' : 'minute'}`));
      if (o.hi != null) o.markHover(o.hi);
    };

    o.markHover = (i) => {
      const g = o.geo; if (!g) return;
      o.rects.forEach((r, k) => r.classList.toggle('hl', k === i));
      band.setAttribute('x', g.L + i * g.slot); band.classList.add('on');
    };
    o.clearHover = () => { o.hi = null; o.rects.forEach((r) => r.classList.remove('hl')); band.classList.remove('on'); hideTip(); };
    o.tipAt = (i) => {
      const d = o.data[i], g = o.geo; if (!d || !g) return;
      const rect = svg.getBoundingClientRect(), sx = rect.width / g.W;
      const v = +d.y || 0, by = g.T + g.ph - (v / g.max) * g.ph;
      o.markHover(i);
      showTip([
        h('small', { text: fmtRange(d.x, unit, !isH) }),
        h('b', {}, `${num(v)} view${v === 1 ? '' : 's'}`, i === g.pkIdx ? h('em', { text: 'peak' }) : null),
      ], rect.left + (g.L + (i + 0.5) * g.slot) * sx, rect.top + by * (rect.height / H));
    };
    ov.addEventListener('pointermove', (e) => {
      const g = o.geo; if (!g) return;
      const rect = svg.getBoundingClientRect(), x = (e.clientX - rect.left) * (g.W / rect.width) - g.L;
      const i = Math.max(0, Math.min(g.n - 1, Math.floor(x / g.slot)));
      if (i !== o.hi) { o.hi = i; } o.tipAt(i);
    });
    ov.addEventListener('pointerleave', o.clearHover);

    const ro = new ResizeObserver((es) => {
      const w = Math.floor(es[0].contentRect.width);
      if (w && w !== o.W) { o.W = w; svg.classList.add('nt'); o.layout(); requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('nt'))); }
    });
    ro.observe(wrap);
    o.dispose = () => ro.disconnect();
    o.firstPaint = () => { requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('nt'))); };
    return o;
  }

  // ---------- table sparklines ----------
  const SW = 120, SH = 30, SX = 3, SY = 4;
  function makeSpark(kind) {
    const unit = kind === 'h' ? 3600000 : 60000;
    const ar = sv('path', { class: 'ar' }), ln = sv('path', { class: 'ln' }), base = sv('line', { class: 'base', x1: SX, x2: SW - SX, y1: SH - 2, y2: SH - 2 });
    const halo = sv('circle', { class: 'halo', r: 5 }), dot = sv('circle', { class: 'dot', r: 2.4 });
    const gd = sv('line', { class: 'gd', y1: 0, y2: SH }), hd = sv('circle', { class: 'hd', r: 3 });
    const svg = sv('svg', { class: 'sp', viewBox: `0 0 ${SW} ${SH}` }, base, ar, ln, gd, halo, dot, hd);
    const s = { svg, vals: [], xs: [] };
    s.update = (pcts, total, xs) => {
      if (!Array.isArray(pcts) || pcts.length < 2) pcts = new Array(Math.max(xs.length, 2)).fill(0);   // Studio leaves all-zero rows empty
      const sumP = pcts.reduce((a, b) => a + b, 0);
      const k = sumP > 0 ? total / sumP : 0;           // Studio gives each row's points as % of its own scale; this restores view counts
      const vals = pcts.map((p) => p * k);
      s.vals = vals; s.xs = xs;
      const n = vals.length; if (n < 2) { ln.setAttribute('d', ''); ar.setAttribute('d', ''); return; }
      const mx = Math.max(...vals), den = Math.max(mx, 4);
      const px = (i) => SX + (i * (SW - 2 * SX)) / (n - 1), py = (v) => SH - 3 - (v / den) * (SH - 3 - SY);
      let d = ''; vals.forEach((v, i) => { d += `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(v).toFixed(1)}`; });
      ln.setAttribute('d', d);
      ar.setAttribute('d', `${d}L${px(n - 1).toFixed(1)} ${SH - 3}L${px(0).toFixed(1)} ${SH - 3}Z`);
      const lx = px(n - 1), ly = py(vals[n - 1]);
      halo.setAttribute('cx', lx); halo.setAttribute('cy', ly); dot.setAttribute('cx', lx); dot.setAttribute('cy', ly);
      svg.classList.toggle('flat', mx <= 0);
      s.px = px; s.py = py;
    };
    svg.addEventListener('pointermove', (e) => {
      const n = s.vals.length; if (n < 2 || !s.px) return;
      const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * SW;
      const i = Math.max(0, Math.min(n - 1, Math.round(((x - SX) / (SW - 2 * SX)) * (n - 1))));
      const gx = s.px(i), gy = s.py(s.vals[i]);
      gd.setAttribute('x1', gx); gd.setAttribute('x2', gx); gd.style.opacity = '.6';
      hd.setAttribute('cx', gx); hd.setAttribute('cy', gy); hd.style.opacity = '1';
      const v = s.vals[i], t = s.xs[i];
      showTip([
        h('small', { text: t ? fmtRange(t, unit, kind === 'm') : '' }),
        h('b', {}, `${num(v)} view${Math.round(v) === 1 ? '' : 's'}`),
      ], r.left + (gx / SW) * r.width, r.top + (gy / SH) * r.height);
    });
    svg.addEventListener('pointerleave', () => { gd.style.opacity = '0'; hd.style.opacity = '0'; hideTip(); });
    return s;
  }

  // ---------- build / update the dialog ----------
  function clickNative(sel) {
    const n = document.querySelector(sel);
    if (!n) return false;
    const b = n.querySelector('button, ytcp-icon-button, tp-yt-paper-icon-button') || n;
    b.click();
    return true;
  }

  function build() {
    const charts = { h: makeChart('h'), m: makeChart('m') };
    const refs = {};
    const tip = h('div', { cls: 'tip' });
    const frag = [
      h('div', { cls: 'h' },
        h('div', { cls: 'rep', 'data-a': 'report' }, h('small', { text: 'Report' }), h('b', { text: 'Realtime performance' })),
        h('div', {}, ib('fb', 'Send feedback', 'fb'), ib('close', 'Close', 'x'))),
      h('div', { cls: 'sub' },
        refs.live = h('div', { cls: 'live' }, h('i'), h('span', { text: 'Updating live' })),
        h('div', {}, h('a', { cls: 'nv', 'data-a': 'newview', title: "Switch to YouTube's current Advanced mode view", text: 'New view' }), ib('bm', 'Save report', 'bm'))),
      h('div', { cls: 'charts' },
        h('div', { cls: 'ch' }, h('div', { cls: 'ct' }, refs.t1 = h('span'), refs.n1 = h('strong')), charts.h.legend, charts.h.wrap),
        h('div', { cls: 'ch' }, h('div', { cls: 'ct' }, refs.t2 = h('span'), refs.n2 = h('strong')), charts.m.legend, charts.m.wrap)),
      h('div', { cls: 'main' }, h('div', { cls: 'tw' }, refs.tableHost = h('div')), refs.panel = h('div', { cls: 'pn' })),
      tip,
    ];
    host.replaceChildren(...frag);
    charts.h.firstPaint(); charts.m.firstPaint();
    ui = { charts, refs, tip, rows: new Map(), hasDate: null, table: null };
    ui.pn = buildPanel(refs.panel);
  }

  function buildTable(hasDate, t) {
    const refs = ui.refs;
    const th = (a, text, extra) => h('th', { cls: extra || '', 'data-a': a, text });
    const th48 = th('s48', t.last48Hours || 'Last 48 hours', 's'), th60 = th('s60', t.last60Minutes || 'Last 60 minutes', 's');
    const thFirst = h('th');
    const tbody = h('tbody');
    const table = h('table', { cls: hasDate ? 'hd' : '' }, h('thead', {}, h('tr', {}, thFirst, hasDate ? h('th', { text: t.publishDate || 'Publish date' }) : null, th48, th60)), tbody);
    refs.tableHost.replaceChildren(table);
    ui.table = { tbody, th48, th60, thFirst }; ui.hasDate = hasDate; ui.rows.clear();
  }

  function rowKey(r) { return r.videoId || (r.metadata && r.metadata.title) || ''; }

  function makeRow(hasDate) {
    const img = h('img', { loading: 'lazy', alt: '' });
    const titleHost = h('div', { cls: 'vc' }, img);
    const dateTd = hasDate ? h('td') : null;
    const n48 = h('span', { cls: 'n' }), n60 = h('span', { cls: 'n' });
    const s48 = makeSpark('h'), s60 = makeSpark('m');
    const tr = h('tr', {}, h('td', {}, titleHost), dateTd, h('td', {}, h('span', { cls: 'num' }, n48, s48.svg)), h('td', {}, h('span', { cls: 'num' }, n60, s60.svg)));
    return { tr, img, titleHost, dateTd, n48, n60, s48, s60, nameEl: null, nameHref: undefined };
  }

  const setText = (el, v) => { if (el.textContent !== v) el.textContent = v; };

  function update(c) {
    const d = c.fd.data, t = c.i.messages || {}, order = c.i.order || '';
    const refs = ui.refs, ch = ui.charts;
    setText(refs.live.lastChild, t.updatingLive || 'Updating live');
    setText(refs.t1, t.hourlyChart || 'Views · Last 48 hours'); setText(refs.n1, d.hourlyChart?.formattedTotal ?? '');
    setText(refs.t2, t.minutelyChart || 'Views · Last 60 minutes'); setText(refs.n2, d.minutelyChart?.formattedTotal ?? '');
    ch.h.update(d.hourlyChart); ch.m.update(d.minutelyChart);

    const rows = (d.table || []).filter((r) => r && r.videoId !== 'TOTAL_ROW_ID' && (r.videoId || r.metadata));
    const hasDate = rows.some((r) => r.metadata?.publishDate);
    if (!ui.table || ui.hasDate !== hasDate) buildTable(hasDate, t);
    const T = ui.table;
    setText(T.thFirst, t.video || 'Content');
    setText(T.th48, t.last48Hours || 'Last 48 hours'); setText(T.th60, t.last60Minutes || 'Last 60 minutes');
    T.th48.classList.toggle('on', /48/.test(order)); T.th60.classList.toggle('on', /60/.test(order));
    const hx = (d.hourlyChart?.chart?.barSeries?.data || []).map((p) => p.x), mx = (d.minutelyChart?.chart?.barSeries?.data || []).map((p) => p.x);

    const seen = new Set();
    rows.forEach((r, idx) => {
      let key = rowKey(r); if (seen.has(key)) key += '#' + idx; seen.add(key);
      let R = ui.rows.get(key);
      if (!R) { R = makeRow(hasDate); ui.rows.set(key, R); }
      const m = r.metadata || {};
      if (m.thumbnailUrl) { if (R.img.getAttribute('src') !== m.thumbnailUrl) R.img.setAttribute('src', m.thumbnailUrl); R.img.style.display = ''; } else R.img.style.display = 'none';
      const href = m.analyticsLink?.routeLink?.url || (m.thumbnailUrl && r.videoId ? `/video/${r.videoId}/analytics/tab-overview/period-default` : null);
      if (R.nameHref !== href || !R.nameEl) {
        R.nameEl?.remove();
        R.nameEl = href ? h('a', { href }) : h('span');
        R.titleHost.append(R.nameEl); R.nameHref = href;
      }
      R.nameEl.title = m.title || ''; setText(R.nameEl, m.title || '');
      if (R.dateTd) setText(R.dateTd, m.publishDate || '');
      const tot48 = r.hourly?.formattedTotal ?? '', tot60 = r.minutely?.formattedTotal ?? '';
      setText(R.n48, tot48); setText(R.n60, tot60);
      R.s48.update(r.hourly?.percentages || [], parseFloat(String(tot48).replace(/,/g, '')) || 0, hx);
      R.s60.update(r.minutely?.percentages || [], parseFloat(String(tot60).replace(/,/g, '')) || 0, mx);
      R.seenKey = key;
    });
    for (const [k, R] of [...ui.rows]) if (!seen.has(k)) { R.tr.remove(); ui.rows.delete(k); }
    updatePanel(d, rows, t, rows.some((r) => r.metadata?.thumbnailUrl), mx);
    // keep DOM order = Studio's order without recreating rows
    let i = 0;
    for (const key of seen) {
      const R = ui.rows.get(key);
      if (T.tbody.children[i] !== R.tr) T.tbody.insertBefore(R.tr, T.tbody.children[i] || null);
      i++;
    }
  }


  // ---------- live insights panel (everything derived from the report's own data) ----------
  const COLORS = ['#5ef7f7', '#3ea6ff', '#b794ff', '#ffcf5c', '#ff8a65', '#8d8d8d'];
  const pnum = (v) => parseFloat(String(v ?? '').replace(/,/g, '')) || 0;
  const fmtN = (v) => (v >= 10 ? num(v) : (Math.round(v * 10) / 10).toString());

  function keyed(hostEl, items, make, upd) {
    const map = hostEl._m || (hostEl._m = new Map());
    const keys = new Set(items.map((it) => it.key));
    for (const [k, o] of [...map]) if (!keys.has(k)) { o.el.remove(); map.delete(k); }
    items.forEach((it, i) => {
      let o = map.get(it.key);
      if (!o) { o = make(it); map.set(it.key, o); }
      upd(o, it);
      if (hostEl.children[i] !== o.el) hostEl.insertBefore(o.el, hostEl.children[i] || null);
    });
  }

  function buildPanel(root) {
    const pn = {};
    // trending
    pn.trendT = h('span'); pn.trendNote = h('div', { cls: 'note' });
    pn.trendList = h('div'); pn.trendEmpty = h('div', { cls: 'empty', text: 'Nothing is spiking right now — everything is running near its usual pace.' });
    // pace
    pn.pcBig = h('span', { cls: 'pc' }); pn.pcLbl = h('span', { cls: 'l', text: 'vs 48-hour average' });
    pn.flNow = h('div', { cls: 'fl now' }); pn.flAvg = h('div', { cls: 'fl avg' }); pn.vNow = h('b'); pn.vAvg = h('b');
    pn.proj = h('div', { cls: 'proj' });
    // share
    pn.shT = h('span'); pn.shNote = h('div', { cls: 'note' });
    pn.stk = [0, 1].map(() => h('div', { cls: 'stk' }, COLORS.map((c, i) => h('div', { cls: 'sg', 'data-i': i, style: `background:${c};width:0` }))));
    pn.lg = h('div', { cls: 'lg' });
    pn.lgHead = [h('span'), h('span', { cls: 'hd', text: '' }), h('span', { cls: 'hd r', text: '48 h' }), h('span', { cls: 'hd r', text: '60 min' })];
    pn.lgHead.forEach((e) => pn.lg.append(e));
    pn.lgRows = [];
    for (let i = 0; i < 6; i++) {
      const dt = h('span', { cls: 'dt', style: `background:${COLORS[i]}` }), nm = h('span', { cls: 'nm' }), a = h('span', { cls: 'r' }), b = h('span', { cls: 'r' });
      pn.lg.append(dt, nm, a, b); pn.lgRows.push({ dt, nm, a, b });
    }
    pn.share = null;
    const tipFor = (bar) => (e) => {
      const i = +e.target?.dataset?.i; const sh = pn.share && pn.share[bar];
      if (!sh || Number.isNaN(i) || !sh[i]) { hideTip(); return; }
      showTip([h('small', { text: bar ? 'Last 60 minutes' : 'Last 48 hours' }), h('b', { text: sh[i].name }), h('small', { text: `${num(sh[i].v)} views · ${sh[i].p.toFixed(1)}%` })], e.clientX, e.clientY - 4);
    };
    pn.stk.forEach((el, bar) => { el.addEventListener('mousemove', tipFor(bar)); el.addEventListener('mouseleave', hideTip); });

    root.append(
      h('div', { cls: 'cd' }, h('h3', {}, pn.trendT, h('span', { cls: 'chip', text: 'live' })), pn.trendNote, pn.trendList, pn.trendEmpty),
      h('div', { cls: 'cd' }, h('h3', {}, 'Pace', h('span', { cls: 'chip', text: 'estimate' })),
        h('div', { cls: 'note', text: 'Views per hour right now (last 60 minutes) against the last 48 hours.' }),
        h('div', { cls: 'pace' }, pn.pcBig, pn.pcLbl),
        h('div', { cls: 'pb' }, h('span', { text: 'Now' }), h('div', { cls: 'trk' }, pn.flNow), pn.vNow, h('span', { text: '48 h avg' }), h('div', { cls: 'trk' }, pn.flAvg), pn.vAvg),
        pn.proj),
      h('div', { cls: 'cd' }, h('h3', {}, pn.shT), pn.shNote,
        h('div', { cls: 'stkr' }, h('span', { text: '48 h' }), pn.stk[0], h('span', { text: '60 min' }), pn.stk[1]),
        pn.lg));
    return pn;
  }

  function updatePanel(d, rows, t, hasThumb, mx) {
    const pn = ui.pn; if (!pn) return;
    const root = ui.refs.panel;
    const unit = hasThumb ? 'video' : 'source';
    const totalRow = (d.table || []).find((r) => r && r.videoId === 'TOTAL_ROW_ID');
    const items = rows.map((r, i) => ({ r, key: rowKey(r) + (i ? '' : ''), title: r.metadata?.title || '', href: r.metadata?.analyticsLink?.routeLink?.url || (r.metadata?.thumbnailUrl && r.videoId ? `/video/${r.videoId}/analytics/tab-overview/period-default` : null), thumb: r.metadata?.thumbnailUrl || '', h48: pnum(r.hourly?.formattedTotal), m60: pnum(r.minutely?.formattedTotal) }));
    const tot48 = totalRow ? pnum(totalRow.hourly?.formattedTotal) : items.reduce((a, b) => a + b.h48, 0);
    const tot60 = totalRow ? pnum(totalRow.minutely?.formattedTotal) : items.reduce((a, b) => a + b.m60, 0);

    // 1) trending now
    pn.trendT.textContent = hasThumb ? 'Trending now' : 'Sources gaining momentum';
    pn.trendNote.textContent = `${hasThumb ? 'Videos' : 'Sources'} running above their usual hourly pace (last 60 min vs 48-hour average).`;
    const scored = items.map((it) => { const avg = it.h48 / 48; return { ...it, avg, ratio: it.m60 / Math.max(avg, 0.5), gain: it.m60 - avg }; })
      .filter((it) => it.m60 >= 3 && it.ratio >= 1.3 && it.gain >= 2)
      .sort((a, b) => b.gain * Math.min(b.ratio, 6) - a.gain * Math.min(a.ratio, 6)).slice(0, 5);
    const byKey = new Map(rows.map((r, i) => [items[i].key, r]));
    keyed(pn.trendList, scored,
      () => {
        const img = h('img', { loading: 'lazy', alt: '' }), title = h('div', { cls: 'tt' }), sub = h('div', { cls: 'ts' }), badge = h('span', { cls: 'bd' }), sp = makeSpark('m');
        const el = h('div', { cls: 'tr' }, img, h('div', { cls: 'tb' }, title, sub), h('div', { cls: 'tx' }, badge, sp.svg));
        const o = { el, img, title, sub, badge, sp, href: undefined, nameEl: null };
        el.addEventListener('click', (e) => { if (o.nameEl && o.nameEl.tagName === 'A' && !e.target.closest('a')) o.nameEl.click(); });
        return o;
      },
      (o, it) => {
        if (it.thumb) { if (o.img.getAttribute('src') !== it.thumb) o.img.setAttribute('src', it.thumb); o.el.classList.remove('ns'); } else o.el.classList.add('ns');
        if (o.href !== it.href || !o.nameEl) { o.nameEl?.remove(); o.nameEl = it.href ? h('a', { href: it.href }) : h('span'); o.title.append(o.nameEl); o.href = it.href; }
        o.nameEl.title = it.title; setText(o.nameEl, it.title);
        setText(o.sub, `${fmtN(it.m60)} views in the last hour · usually ${fmtN(it.avg)}/hr`);
        const spiking = it.ratio >= 2 && it.m60 >= 5;
        setText(o.badge, it.ratio >= 3 ? `${(Math.round(it.ratio * 10) / 10)}× usual` : `+${Math.round((it.ratio - 1) * 100)}%`);
        o.badge.className = 'bd ' + (spiking ? 'spk' : 'rise');
        o.badge.title = spiking ? 'Spiking' : 'Rising';
        const r = byKey.get(it.key);
        o.sp.update(r?.minutely?.percentages || [], it.m60, mx);
      });
    pn.trendEmpty.style.display = scored.length ? 'none' : '';
    pn.trendList.style.display = scored.length ? '' : 'none';

    // 2) pace
    const rate = tot60, avg = tot48 / 48;
    const hourly = d.hourlyChart?.chart?.barSeries?.data || [];
    const last24 = hourly.slice(-24).reduce((a, b) => a + (+b.y || 0), 0);
    if (avg > 0) {
      const pct = (rate / avg - 1) * 100, up = pct >= 0;
      setText(pn.pcBig, `${up ? '▲' : '▼'} ${Math.abs(Math.round(pct))}%`);
      pn.pcBig.className = 'pc ' + (up ? 'up' : 'dn');
      setText(pn.pcLbl, up ? 'above the 48-hour average' : 'below the 48-hour average');
      const top = Math.max(rate, avg, 1);
      pn.flNow.style.width = (rate / top) * 100 + '%'; pn.flAvg.style.width = (avg / top) * 100 + '%';
      setText(pn.vNow, `${fmtN(rate)}/hr`); setText(pn.vAvg, `${fmtN(avg)}/hr`);
      pn.proj.replaceChildren(
        h('div', {}, 'At this pace: ', h('b', { text: `≈ ${num(rate * 24)}` }), ' views in the next 24 h'),
        h('div', {}, 'At the 48-hour average: ', h('b', { text: `≈ ${num(avg * 24)}` }), ` · last 24 h: ${num(last24)}`),
        h('span', { cls: 'small', text: 'Estimate only: assumes the next 24 hours run at that pace, so time of day is ignored.' }));
    } else {
      setText(pn.pcBig, '—'); pn.pcBig.className = 'pc'; setText(pn.pcLbl, 'not enough views yet');
      pn.flNow.style.width = '0'; pn.flAvg.style.width = '0'; setText(pn.vNow, ''); setText(pn.vAvg, '');
      pn.proj.replaceChildren();
    }

    // 3) share of views (top 5 by 48 h + Other)
    pn.shT.textContent = hasThumb ? 'Where views come from' : 'Traffic sources';
    pn.shNote.textContent = hasThumb ? 'Share of views by video. Hover a segment for the numbers.' : 'Share of views by traffic source. Hover a segment for the numbers.';
    const top5 = [...items].sort((a, b) => b.h48 - a.h48).slice(0, 5);
    const sh = [[], []];
    const mk = (get, tot) => {
      const out = top5.map((it) => ({ name: it.title || '—', v: get(it) }));
      const used = out.reduce((a, b) => a + b.v, 0), other = Math.max(0, tot - used);
      if (items.length > 5 || other > 0.5) out.push({ name: 'Other', v: other });
      out.forEach((o) => { o.p = tot > 0 ? (o.v / tot) * 100 : 0; });
      return out;
    };
    sh[0] = mk((it) => it.h48, tot48);
    const names = sh[0].map((o) => o.name);
    sh[1] = names.map((n, i) => (n === 'Other' && i === names.length - 1) ? null : { name: n, v: top5[i].m60 });
    const used60 = sh[1].filter(Boolean).reduce((a, b) => a + b.v, 0);
    sh[1] = sh[1].map((o) => o || { name: 'Other', v: Math.max(0, tot60 - used60) });
    sh[1].forEach((o) => { o.p = tot60 > 0 ? (o.v / tot60) * 100 : 0; });
    pn.share = sh;
    pn.stk.forEach((el, bar) => [...el.children].forEach((seg, i) => { seg.style.width = (sh[bar][i] ? sh[bar][i].p : 0) + '%'; }));
    pn.lgRows.forEach((row, i) => {
      const a = sh[0][i], b = sh[1][i], on = !!a;
      row.dt.style.visibility = row.nm.style.visibility = row.a.style.visibility = row.b.style.visibility = on ? '' : 'hidden';
      if (!on) { setText(row.nm, ''); setText(row.a, ''); setText(row.b, ''); return; }
      setText(row.nm, a.name); row.nm.title = a.name;
      setText(row.a, `${a.p >= 10 ? Math.round(a.p) : a.p.toFixed(1)}%`); setText(row.b, b ? `${b.p >= 10 ? Math.round(b.p) : b.p.toFixed(1)}%` : '');
    });
  }

  function onClick(e) {
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const c = comp();
    switch (a.dataset.a) {
      case 'close': clickNative('yta-explore-page #close-button'); break;
      case 'fb': pausedHref = location.href; stop(); setTimeout(() => clickNative('yta-explore-page ytcp-send-feedback-button'), 50); break;
      case 'bm': pausedHref = location.href; stop(); setTimeout(() => clickNative('yta-explore-bookmark-toggler'), 50); break;
      case 'report': pausedHref = location.href; stop(); setTimeout(() => clickNative('#top-nav-trigger'), 50); break;
      case 'newview': setNative(true); stop(); break;
      case 's48': try { c?.i.sortByLast48HoursViews?.(); } catch { /* native */ } lastSig = ''; break;
      case 's60': try { c?.i.sortByLast60MinutesViews?.(); } catch { /* native */ } lastSig = ''; break;
      default:
    }
  }

  function stop() {
    if (ui) { ui.charts.h.dispose(); ui.charts.m.dispose(); }
    host?.remove(); host = null; ui = null; lastSig = '';
  }

  function classicButton(show) {
    if (show && !toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.id = 'og-rt-classic-btn'; toggleBtn.textContent = 'Classic view';
      toggleBtn.title = 'OG Studio: show the classic Realtime performance dialog';
      toggleBtn.addEventListener('click', () => { setNative(false); pausedHref = ''; toggleBtn.remove(); toggleBtn = null; tick(); });
      document.body.append(toggleBtn);
    } else if (!show && toggleBtn) { toggleBtn.remove(); toggleBtn = null; }
  }

  function tick() {
    try {
      if (!onRealtime()) { stop(); classicButton(false); pausedHref = ''; return; }
      if (pausedHref && pausedHref === location.href) { stop(); classicButton(true); return; }
      pausedHref = '';
      const c = comp();
      const ok = c && c.fd && c.fd.status === 'SUCCESS' && c.fd.data && Array.isArray(c.fd.data.table);
      if (isNative()) { stop(); classicButton(!!ok); return; }
      classicButton(false);
      if (!ok) { stop(); return; }   // no data yet / failed: native view stays
      const d = c.fd.data;
      const sig = [c.i.order, d.hourlyChart?.formattedTotal, d.minutelyChart?.formattedTotal, d.table.length,
        (d.hourlyChart?.chart?.barSeries?.data || []).map((x) => x.y).join(','), (d.minutelyChart?.chart?.barSeries?.data || []).map((x) => x.y).join(','),
        d.table.map((r) => r.videoId + ':' + r.minutely?.formattedTotal + ':' + r.hourly?.formattedTotal + ':' + (r.minutely?.percentages || []).join('/')).join('|'),
        document.documentElement.hasAttribute('dark')].join('#');
      if (!host) {
        ensureStyle();
        host = document.createElement('div'); host.id = ID;
        host.addEventListener('click', onClick);
        document.body.append(host);
        build();
        lastSig = '';
      }
      host.classList.toggle('light', !document.documentElement.hasAttribute('dark'));
      if (sig !== lastSig) { update(c); lastSig = sig; }
    } catch (e) {
      console.warn('[OG Studio] realtime dialog off, showing YouTube view:', e);
      stop();
    }
  }

  setInterval(tick, 1000);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && host) clickNative('yta-explore-page #close-button'); }, true);
  tick();
})();
