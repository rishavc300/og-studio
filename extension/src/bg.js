// OG Studio: makes sure Chrome lets the extension run on YouTube Studio.
// Chrome can set an extension's site access to "When you click the extension". Then
// none of OG Studio's code runs on Studio and the new layout stays, with no sign why.
// This marks the toolbar icon and opens a page with a one-click fix.
const STUDIO = { origins: ['https://studio.youtube.com/*'] };

let checkChain = Promise.resolve();
function check(openIfMissing) {
  const run = checkChain.then(async () => {
    let ok;
    try { ok = await chrome.permissions.contains(STUDIO); } catch { return null; }
    await chrome.action.setBadgeText({ text: ok ? '' : '!' });
    if (!ok) {
      await chrome.action.setBadgeBackgroundColor({ color: '#cc0000' });
      await chrome.action.setTitle({ title: 'OG Studio is off on YouTube Studio. Click to turn it on.' });
      if (openIfMissing) chrome.tabs.create({ url: chrome.runtime.getURL('page/access.html?welcome=1') }).catch(() => {});
    } else {
      await chrome.action.setTitle({ title: 'OG Studio is on for YouTube Studio' });
    }
    return ok;
  });
  checkChain = run.catch(() => null);
  return run;
}

const ANALYTICS_TAB = /^https:\/\/studio\.youtube\.com\/(?:channel\/[^/?#]+|video\/[^/?#]+)\/analytics(?:\/(?!explore(?:\/|$|\?))[^?#]*)?(?:[?#]|$)/;
const SAFE_TO_RELOAD = /^https:\/\/studio\.youtube\.com\/(?:$|channel\/[^/?#]+(?:\/(?:analytics(?:\/(?!explore(?:\/|$|\?))[^?#]*)?|videos(?:\/(?:short|live|playlists|podcasts|promotions|collaborations))?\/?|content(?:\/[^?#]*)?)?)?|video\/[^/?#]+\/analytics(?:\/(?!explore(?:\/|$|\?))[^?#]*)?)(?:[?#]|$)/;
const UNSAFE_RELOAD = /(?:\/upload|\/edit|\/editor|\/translations|\/copyright|\/explore)(?:\/|$|\?|#)|[?&]d=ud(?:&|$|#)/i;

// safeOnly: leave uploads, editors, explore, and unknown pages open so a reload never kills user work.
async function reloadStudioTabs(safeOnly = true) {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    const targets = tabs.filter((t) => {
      if (t.id == null) return false;
      const u = t.url || '';
      if (UNSAFE_RELOAD.test(u)) return false;
      return !safeOnly || SAFE_TO_RELOAD.test(u) || ANALYTICS_TAB.test(u);
    });
    await Promise.allSettled(targets.map((t) => chrome.tabs.reload(t.id)));
  } catch { /* nothing to reload */ }
}

chrome.runtime.onInstalled.addListener(async (d) => {
  const ok = await check(d.reason === 'install' || d.reason === 'update');
  // Reload safe Studio tabs on both fresh install and update so open tabs don't keep running stale MAIN-world code.
  if (ok === true && (d.reason === 'install' || d.reason === 'update')) await reloadStudioTabs(true);
});
chrome.runtime.onStartup.addListener(() => check(false));
// Reload safe Studio tabs here, not in the popup: Chrome's permission prompt can close
// the popup before its code after the request runs.
chrome.permissions.onAdded.addListener(async (p) => {
  if (p?.origins && !p.origins.some((o) => o.includes('studio.youtube.com'))) return;
  if ((await check(false)) !== true) return;
  await reloadStudioTabs(true);
});
chrome.permissions.onRemoved.addListener(() => check(false));
// Every worker start: the badge is lost when the extension is turned off and on again.
check(false);
