// OG Studio: ISOLATED-world bridge that syncs the On/Off toggle from the service worker (Cache API)
// into localStorage/dataset so MAIN-world scripts (early.js & main.js) react immediately.
(() => {
  const KEY = 'og.off';
  const SYNC = 'og.toggle.sync';
  const CONTENT = /^\/channel\/[^/?#]+\/(?:videos(?:\/(?:short|live|playlists|podcasts|promotions|collaborations))?|content(?:\/[^?#]*)?)\/?$/;
  const UNSAFE = /(?:\/upload|\/edit|\/editor|\/translations|\/copyright|\/explore)(?:\/|$|\?|#)|[?&]d=ud(?:&|$|#)/i;

  function safeContentPage() {
    if (UNSAFE.test(location.href)) return false;
    return CONTENT.test(location.pathname);
  }

  function apply(enabled, fromChange) {
    const off = enabled === false;
    let prevOff = false;
    try {
      prevOff = localStorage.getItem(KEY) === '1';
      if (off) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
    } catch { /* storage blocked */ }
    const root = document.documentElement;
    const earlyRan = Boolean(root && root.dataset.ogContent === '1');
    if (root) root.dataset.ogOff = off ? '1' : '0';
    window.dispatchEvent(new Event('og-toggle'));

    // On first load of a safe Content page, reload once if early.js ran/skipped with a stale flag.
    if (!fromChange && safeContentPage() && ((off && earlyRan) || (!off && prevOff && !earlyRan))) {
      let recent = false;
      try {
        recent = Date.now() - Number(sessionStorage.getItem(SYNC) || 0) < 5000;
        if (!recent) sessionStorage.setItem(SYNC, String(Date.now()));
      } catch { /* optional */ }
      if (!recent) location.reload();
    }
  }

  try {
    chrome.runtime.sendMessage({ type: 'og-get' }, (res) => {
      if (chrome.runtime?.lastError || !res) return;
      apply(res.enabled !== false, false);
    });
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.type === 'og-state') apply(msg.enabled !== false, true);
    });
  } catch { /* extension context invalidated */ }

  // The page's Feedback button. Nothing from the page is passed on, only "open the box", and only after a real click.
  window.addEventListener('og-feedback', () => {
    if (!navigator.userActivation?.isActive) return;
    try { chrome.runtime.sendMessage({ type: 'og-feedback' }); } catch { /* extension was updated: reload needed */ }
  });
})();
