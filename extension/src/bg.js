// OG Studio: makes sure Chrome lets the extension run on YouTube Studio.
// Chrome can set an extension's site access to "When you click the extension". Then
// none of OG Studio's code runs on Studio and the new layout stays, with no sign why.
// This marks the toolbar icon and opens a page with a one-click fix.
const STUDIO = { origins: ['https://studio.youtube.com/*'] };

async function check(openIfMissing) {
  let ok = false;
  try { ok = await chrome.permissions.contains(STUDIO); } catch { /* treat as missing */ }
  await chrome.action.setBadgeText({ text: ok ? '' : '!' });
  if (!ok) {
    await chrome.action.setBadgeBackgroundColor({ color: '#cc0000' });
    await chrome.action.setTitle({ title: 'OG Studio is off on YouTube Studio. Click to turn it on.' });
    if (openIfMissing) chrome.tabs.create({ url: chrome.runtime.getURL('page/access.html?welcome=1') });
  } else {
    await chrome.action.setTitle({ title: 'OG Studio is on for YouTube Studio' });
  }
  return ok;
}

const ANALYTICS_TAB = /^https:\/\/studio\.youtube\.com\/.*\/analytics/;

// onlyAnalytics: leave every other Studio page open, so a reload never kills an upload or a video edit.
async function reloadStudioTabs(onlyAnalytics = false) {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    tabs
      .filter((t) => !onlyAnalytics || ANALYTICS_TAB.test(t.url || ''))
      .forEach((t) => chrome.tabs.reload(t.id).catch(() => {}));
  } catch { /* nothing to reload */ }
}

chrome.runtime.onInstalled.addListener(async (d) => {
  const ok = await check(d.reason === 'install' || d.reason === 'update');
  // An update only needs the pages OG Studio draws. Everything else picks it up on its next load.
  if (ok && d.reason === 'update') await reloadStudioTabs(true);
});
chrome.runtime.onStartup.addListener(() => check(false));
// Reload open Studio tabs here, not in the popup: Chrome's permission prompt can close
// the popup before its code after the request runs. All of them: OG Studio ran on none until now.
chrome.permissions.onAdded.addListener(async () => {
  if (!(await check(false))) return;
  await reloadStudioTabs();
});
chrome.permissions.onRemoved.addListener(() => check(false));
// Every worker start: the badge is lost when the extension is turned off and on again.
check(false);
