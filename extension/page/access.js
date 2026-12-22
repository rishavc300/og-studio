// Popup and welcome page: shows whether OG Studio can run on Studio and fixes it in one click.
const STUDIO = { origins: ['https://studio.youtube.com/*'] };
const $ = (id) => document.getElementById(id);
const isTab = new URLSearchParams(location.search).has('welcome');
if (isTab) document.body.classList.add('tab');

function paintToggle(enabled) {
  $('toggle').checked = enabled;
  $('state-title').textContent = enabled ? 'OG Studio is on' : 'OG Studio is paused';
  $('state-sub').textContent = enabled
    ? 'Classic Analytics & Content active on Studio.'
    : 'Showing normal YouTube Studio. Toggle back on anytime.';
}

async function show() {
  let ok = false;
  try { ok = await chrome.permissions.contains(STUDIO); } catch { /* missing */ }
  let enabled = true;
  try {
    const res = await chrome.runtime.sendMessage({ type: 'og-get' });
    enabled = res?.enabled !== false;
  } catch { enabled = true; }
  $('off').hidden = ok;
  $('on').hidden = !ok;
  paintToggle(enabled);
  return ok;
}

$('toggle').addEventListener('change', async () => {
  const want = $('toggle').checked;
  $('err').hidden = true;
  paintToggle(want);
  try {
    await chrome.runtime.sendMessage({ type: 'og-set', enabled: want });
  } catch (e) {
    paintToggle(!want);
    $('err').textContent = String(e?.message || e);
    $('err').hidden = false;
  }
});

$('allow').addEventListener('click', async () => {
  const btn = $('allow');
  btn.disabled = true;
  $('err').hidden = true;
  let granted = false;
  try {
    granted = await chrome.permissions.request(STUDIO);
  } catch (e) {
    $('err').textContent = String(e?.message || e);
    $('err').hidden = false;
  } finally {
    btn.disabled = false;
  }
  if (!granted) {
    if ($('err').hidden) { $('err').textContent = 'Not turned on. Click the button again and choose Allow.'; $('err').hidden = false; }
    return;
  }
  await show(); // bg.js reloads safe open Studio tabs when the permission lands
});

$('open').addEventListener('click', async () => {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    if (tabs.length && tabs[0].id != null) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      if (tabs[0].windowId != null) {
        try { await chrome.windows.update(tabs[0].windowId, { focused: true }); } catch { /* focus optional */ }
      }
    } else {
      await chrome.tabs.create({ url: 'https://studio.youtube.com/' });
    }
  } catch {
    try { await chrome.tabs.create({ url: 'https://studio.youtube.com/' }); } catch { /* ignore */ }
  }
  if (!isTab) window.close();
});

chrome.permissions?.onAdded?.addListener(() => show());
chrome.permissions?.onRemoved?.addListener(() => show());
chrome.runtime?.onMessage?.addListener((msg) => {
  if (msg?.type === 'og-state') paintToggle(msg.enabled !== false);
});
show();
