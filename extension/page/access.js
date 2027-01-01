// Popup and welcome page: shows whether OG Studio can run on Studio and fixes it in one click.
const STUDIO = { origins: ['https://studio.youtube.com/*'] };
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const isTab = query.has('welcome') || query.has('feedback');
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

// Feedback box. Nothing is sent until the person presses Send.
const FEEDBACK_URL = 'https://go.rishavyta.com/og-feedback';
const DRAFT = 'og.feedback.draft'; // a popup closes when you click away, so keep what was typed
const draft = (v) => { try { if (v) localStorage.setItem(DRAFT, v); else localStorage.removeItem(DRAFT); } catch { /* optional */ } };

function openFeedback() {
  $('fb-form').hidden = false;
  $('fb-open').setAttribute('aria-expanded', 'true');
  $('fb-text').focus();
}
function feedbackMsg(text, bad) {
  $('fb-msg').textContent = text;
  $('fb-msg').classList.toggle('err', Boolean(bad));
}
try { $('fb-text').value = localStorage.getItem(DRAFT) || ''; } catch { /* optional */ }
$('fb-text').addEventListener('input', () => { draft($('fb-text').value); feedbackMsg(''); });
$('fb-open').addEventListener('click', () => {
  if ($('fb-form').hidden) openFeedback();
  else { $('fb-form').hidden = true; $('fb-open').setAttribute('aria-expanded', 'false'); }
});
$('fb-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const text = $('fb-text').value.trim();
  if (text.length < 5) { feedbackMsg('Add a few more words first.', true); return; }
  $('fb-send').disabled = true;
  feedbackMsg('Sending…');
  try {
    const r = await fetch(FEEDBACK_URL, {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        kind: new FormData($('fb-form')).get('kind'), text,
        ver: chrome.runtime.getManifest().version, chrome: /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1] || '',
      }),
    });
    if (r.status === 429) throw new Error('Too many messages right now. Try again in a few minutes.');
    if (!r.ok) throw new Error("Couldn't send. Your text is saved here, so try again later.");
    draft('');
    $('fb-text').value = '';
    feedbackMsg('Sent, thank you!');
  } catch (e) {
    feedbackMsg(/^(Too|Couldn)/.test(e?.message || '') ? e.message : "Couldn't send. Check your connection and try again.", true);
  } finally {
    $('fb-send').disabled = false;
  }
});

show();
if (query.has('feedback')) openFeedback();
else chrome.runtime.sendMessage({ type: 'og-feedback-wanted' }).then((r) => { if (r?.wanted) openFeedback(); }, () => {});
