// Popup and welcome page: shows whether OG Studio can run on Studio and fixes it in one click.
const STUDIO = { origins: ['https://studio.youtube.com/*'] };
const $ = (id) => document.getElementById(id);
const isTab = new URLSearchParams(location.search).has('welcome');
if (isTab) document.body.classList.add('tab');

async function show() {
  let ok = false;
  try { ok = await chrome.permissions.contains(STUDIO); } catch { /* missing */ }
  $('off').hidden = ok;
  $('on').hidden = !ok;
  return ok;
}

async function reloadStudioTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    await Promise.all(tabs.map((t) => chrome.tabs.reload(t.id)));
    return tabs.length;
  } catch { return 0; }
}

$('allow').addEventListener('click', async () => {
  $('err').hidden = true;
  let granted = false;
  try { granted = await chrome.permissions.request(STUDIO); } catch (e) { $('err').textContent = String(e?.message || e); $('err').hidden = false; }
  if (!granted) {
    if ($('err').hidden) { $('err').textContent = 'Not turned on. Click the button again and choose Allow.'; $('err').hidden = false; }
    return;
  }
  await show(); // bg.js reloads the open Studio tabs when the permission lands
});

$('open').addEventListener('click', async () => {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://studio.youtube.com/*' });
    if (tabs.length) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      if (tabs[0].windowId != null) await chrome.windows.update(tabs[0].windowId, { focused: true });
    } else {
      await chrome.tabs.create({ url: 'https://studio.youtube.com/' });
    }
  } catch {
    await chrome.tabs.create({ url: 'https://studio.youtube.com/' });
  }
  if (!isTab) window.close();
});

show();
