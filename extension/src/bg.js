// OG Studio: makes sure Chrome lets the extension run on YouTube Studio.
// Chrome can set an extension's site access to "When you click the extension". Then
// none of OG Studio's code runs on Studio and the new layout stays, with no sign why.
// This marks the toolbar icon and opens a page with a one-click fix.
const STUDIO = { origins: ['https://studio.youtube.com/*'] };

const STATE_CACHE = 'og-studio-state-v1';
const STATE_URL = 'https://og-studio.local/enabled';
let memEnabled = null;

async function readEnabled() {
  if (memEnabled !== null) return memEnabled;
  try {
    const cache = await caches.open(STATE_CACHE);
    const res = await cache.match(STATE_URL);
    if (res) {
      memEnabled = (await res.text()) !== '0';
      return memEnabled;
    }
  } catch { /* fallback to memory */ }
  memEnabled = true;
  return true;
}

async function writeEnabled(val) {
  memEnabled = val !== false;
  try {
    const cache = await caches.open(STATE_CACHE);
    await cache.put(STATE_URL, new Response(memEnabled ? '1' : '0'));
  } catch { /* keep memEnabled */ }
  return memEnabled;
}

async function broadcastState(enabled) {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    await Promise.allSettled(
      tabs.filter((t) => t.id != null).map((t) => chrome.tabs.sendMessage(t.id, { type: 'og-state', enabled }).catch(() => {})),
    );
  } catch { /* ignore */ }
  try { chrome.runtime.sendMessage({ type: 'og-state', enabled }).catch(() => {}); } catch { /* no popup open */ }
}

let checkChain = Promise.resolve();
function check(openIfMissing) {
  const run = checkChain.then(async () => {
    let ok;
    try { ok = await chrome.permissions.contains(STUDIO); } catch { return null; }
    const enabled = await readEnabled();
    if (!ok) {
      await chrome.action.setBadgeText({ text: '!' });
      await chrome.action.setBadgeBackgroundColor({ color: '#cc0000' });
      await chrome.action.setTitle({ title: 'OG Studio is off on YouTube Studio. Click to turn it on.' });
      if (openIfMissing) chrome.tabs.create({ url: chrome.runtime.getURL('page/access.html?welcome=1') }).catch(() => {});
    } else if (!enabled) {
      await chrome.action.setBadgeText({ text: 'OFF' });
      await chrome.action.setBadgeBackgroundColor({ color: '#606060' });
      await chrome.action.setTitle({ title: 'OG Studio is paused. Click to turn it back on.' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
      await chrome.action.setTitle({ title: 'OG Studio is on for YouTube Studio' });
    }
    return { ok, enabled };
  });
  checkChain = run.catch(() => null);
  return run;
}

const ANALYTICS_TAB = /^https:\/\/studio\.youtube\.com\/(?:channel\/[^/?#]+|video\/[^/?#]+)\/analytics(?:\/(?!explore(?:\/|$|\?))[^?#]*)?(?:[?#]|$)/;
const SAFE_TO_RELOAD = /^https:\/\/studio\.youtube\.com\/(?:$|channel\/[^/?#]+(?:\/(?:analytics(?:\/(?!explore(?:\/|$|\?))[^?#]*)?|videos(?:\/(?:short|live|playlists|podcasts|promotions|collaborations))?\/?|content(?:\/[^?#]*)?)?)?|video\/[^/?#]+\/analytics(?:\/(?!explore(?:\/|$|\?))[^?#]*)?)(?:[?#]|$)/;
const SAFE_CONTENT_TAB = /^https:\/\/studio\.youtube\.com\/channel\/[^/?#]+\/(?:videos(?:\/(?:short|live|playlists|podcasts|promotions|collaborations))?|content(?:\/[^?#]*)?)\/?(?:[?#]|$)/;
const UNSAFE_RELOAD = /(?:\/upload|\/edit|\/editor|\/translations|\/copyright|\/explore)(?:\/|$|\?|#)|[?&]d=ud(?:&|$|#)/i;

// safeOnly: leave uploads, editors, explore, and unknown pages open so a reload never kills user work.
// contentOnly: reload only safe Content tabs (Analytics tabs react live to the toggle via og-toggle).
async function reloadStudioTabs(safeOnly = true, contentOnly = false) {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    const targets = tabs.filter((t) => {
      if (t.id == null) return false;
      const u = t.url || '';
      if (UNSAFE_RELOAD.test(u)) return false;
      if (contentOnly) return SAFE_CONTENT_TAB.test(u);
      return !safeOnly || SAFE_TO_RELOAD.test(u) || ANALYTICS_TAB.test(u);
    });
    await Promise.allSettled(targets.map((t) => chrome.tabs.reload(t.id)));
  } catch { /* nothing to reload */ }
}

chrome.runtime.onInstalled.addListener(async (d) => {
  const res = await check(d.reason === 'install' || d.reason === 'update');
  // Reload safe Studio tabs on both fresh install and update so open tabs don't keep running stale MAIN-world code.
  if (res?.ok === true && res?.enabled === true && (d.reason === 'install' || d.reason === 'update')) await reloadStudioTabs(true);
});
chrome.runtime.onStartup.addListener(() => check(false));
// Reload safe Studio tabs here, not in the popup: Chrome's permission prompt can close
// the popup before its code after the request runs.
chrome.permissions.onAdded.addListener(async (p) => {
  if (p?.origins && !p.origins.some((o) => o.includes('studio.youtube.com'))) return;
  const res = await check(false);
  if (res?.ok !== true || res?.enabled !== true) return;
  await reloadStudioTabs(true);
});
chrome.permissions.onRemoved.addListener(() => check(false));
// The Feedback button on the Studio page: open the popup at its feedback box, or the same page in a tab on older Chrome.
let feedbackWanted = 0;
async function openFeedback(windowId) {
  feedbackWanted = Date.now();
  try { await chrome.action.openPopup(windowId != null ? { windowId } : undefined); } catch {
    feedbackWanted = 0;
    chrome.tabs.create({ url: chrome.runtime.getURL('page/access.html?feedback=1') }).catch(() => {});
  }
}

chrome.runtime.onMessage?.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'og-feedback') { openFeedback(sender?.tab?.windowId); return false; }
  if (msg?.type === 'og-feedback-wanted') {
    sendResponse({ wanted: Date.now() - feedbackWanted < 5000 });
    feedbackWanted = 0;
    return false;
  }
  if (msg?.type === 'og-get') {
    (async () => { sendResponse({ enabled: await readEnabled() }); })();
    return true;
  }
  if (msg?.type === 'og-set') {
    (async () => {
      const enabled = await writeEnabled(msg.enabled !== false);
      const res = await check(false);
      await broadcastState(enabled);
      if (res?.ok === true) await reloadStudioTabs(true, true);
      sendResponse({ ok: true, enabled });
    })();
    return true;
  }
  return false;
});
// Every worker start: the badge is lost when the extension is turned off and on again.
check(false);
