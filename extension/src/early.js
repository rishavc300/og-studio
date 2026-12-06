// OG Studio: runs before Studio starts. Turns off the flags that swap the old Channel
// analytics and Channel content pages for the new ones, so Studio's own old pages load.
// If this ever stops working, main.js rebuilds the old page instead.
//
// Other extensions (for example some YouTube ad blockers) also redefine window.ytcfg and
// can throw away the wrapper used to catch flag updates. This script does not depend on
// owning that property: it still wraps ytcfg.set when it can, and otherwise keeps the
// flags forced off with a MutationObserver, timers, and a getter that ignores later writes.
// Video analytics hub URLs are redirected the same way as channel analytics.
(() => {
  const FLAG = 'WebFEAllStudioByChannel__enable_analytics_hub_web';
  const OTHERS = [
    'WebFEAllStudioByChannel__enable_content_hub_web',
    'WebFEAllStudioByChannel__enable_content_hub_web_oac',
    'WebFEAllStudioByChannel__enable_content_hub_drafts_shelf',
  ];
  const SKIP = 'og.rebuilt.until';
  const HUB = /^(\/channel\/[^/]+\/analytics\/)hub_[^/]*\/?(explore)?\/?$/;
  const VHUB = /^(\/video\/[^/]+\/analytics\/)hub_[^/]*\/?(explore)?\/?$/;

  let skip = false;
  try { skip = Number(sessionStorage.getItem(SKIP) || 0) > Date.now() || localStorage.getItem('og.mode') === 'rebuilt'; } catch { /* optional */ }
  if (skip) return;

  const force = (flags, k) => {
    try { Object.defineProperty(flags, k, { get: () => false, set: () => {}, configurable: true, enumerable: true }); } catch { /* ignore */ }
  };
  function patchFlags(flags) {
    if (!flags || typeof flags !== 'object') return;
    const content = OTHERS.filter((k) => flags[k] === true);
    content.forEach((k) => force(flags, k));
    if (content.length) document.documentElement.dataset.ogContent = '1';
    if (flags[FLAG] !== true) return;
    force(flags, FLAG);
    document.documentElement.dataset.ogNative = '1';
    const m = location.pathname.match(HUB);
    if (m) history.replaceState(history.state, '', `${m[1]}tab-overview/period-default${m[2] ? '/explore' : ''}${location.search}`);
    const v = location.pathname.match(VHUB);
    if (v) history.replaceState(history.state, '', `${v[1]}tab-overview/period-default${v[2] ? '/explore' : ''}${location.search}`);
  }
  function patch() {
    try {
      const cfg = window.ytcfg;
      const flags = cfg?.d?.()?.EXPERIMENT_FLAGS;
      if (flags) patchFlags(flags);
    } catch { /* optional */ }
  }

  // 1) the original approach: wrap ytcfg.set (works when nothing else replaces the property)
  function wrap(cfg) {
    if (!cfg || typeof cfg.set !== 'function' || cfg.ogWrapped) return;
    const set = cfg.set;
    cfg.set = function (...a) { const r = set.apply(this, a); patch(); return r; };
    cfg.ogWrapped = true;
    patch();
  }
  function tryWrap() { try { wrap(window.ytcfg); } catch { /* optional */ } }
  try {
    let current = window.ytcfg;
    wrap(current);
    Object.defineProperty(window, 'ytcfg', {
      configurable: true,
      get: () => current,
      set: (v) => { current = v; wrap(v); },
    });
  } catch { /* another script owns it: the fallbacks below cover this */ }

  // 2) fallbacks that do not care who owns window.ytcfg
  const tick = () => { tryWrap(); patch(); };
  try { new MutationObserver(tick).observe(document, { childList: true, subtree: true }); } catch { /* optional */ }
  try { document.addEventListener('readystatechange', tick, true); } catch { /* optional */ }
  try { document.addEventListener('DOMContentLoaded', tick, true); } catch { /* optional */ }
  try {
    let n = 0;
    const iv = setInterval(() => { tick(); if (++n > 4000) clearInterval(iv); }, 1);
    const raf = () => { tick(); if (n <= 4000) requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  } catch { /* optional */ }
  tick();
})();
