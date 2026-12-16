/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* MV3 Service Worker: cross-origin image fetch (timeout + retry), Context Menus,
 * Keyboard Command routing, and Export History manager.
 */
'use strict';

function toB64(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

async function fetchWithRetry(url, retries) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch(url, { credentials: 'include', signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const buf = await r.arrayBuffer();
      return { ok: true, type: (r.headers.get('content-type') || '').split(';')[0], b64: toB64(buf) };
    } catch (e) {
      clearTimeout(timer);
      lastErr = e;
      if (attempt < retries) await new Promise((res) => setTimeout(res, 600));
    }
  }
  return { ok: false, err: String(lastErr || 'fetch failed') };
}

function setupContextMenus() {
  try {
    chrome.contextMenus.removeAll(() => {
      if (chrome.runtime.lastError) return;
      chrome.contextMenus.create({
        id: 'mahdi-root',
        title: 'Mahdi Ramazanian AI Chat Exporter',
        contexts: ['selection'],
        documentUrlPatterns: [
          'https://chatgpt.com/*',
          'https://chat.openai.com/*',
          'https://gemini.google.com/*',
          'https://claude.ai/*',
        ],
      });
      chrome.contextMenus.create({
        id: 'mahdi-sel-docx',
        parentId: 'mahdi-root',
        title: 'خروجی متن انتخاب‌شده به Word (.docx)',
        contexts: ['selection'],
      });
      chrome.contextMenus.create({
        id: 'mahdi-sel-md',
        parentId: 'mahdi-root',
        title: 'خروجی متن انتخاب‌شده به Markdown (.md)',
        contexts: ['selection'],
      });
    });
  } catch (e) { /* ignore */ }
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab || !tab.id) return;
  if (info.menuItemId === 'mahdi-sel-docx') {
    chrome.tabs.sendMessage(tab.id, { type: 'mahdi-export-selection', format: 'docx' }, () => { void chrome.runtime.lastError; });
  } else if (info.menuItemId === 'mahdi-sel-md') {
    chrome.tabs.sendMessage(tab.id, { type: 'mahdi-export-selection', format: 'md' }, () => { void chrome.runtime.lastError; });
  }
});

chrome.commands.onCommand.addListener((command) => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (chrome.runtime.lastError || !tabs || !tabs[0] || !tabs[0].id) return;
    chrome.tabs.sendMessage(tabs[0].id, { type: 'mahdi-command', command }, () => { void chrome.runtime.lastError; });
  });
});

function logHistory(entry) {
  try {
    chrome.storage.local.get({ mahdiHistory: [] }, (res) => {
      if (chrome.runtime.lastError) return;
      const list = Array.isArray(res.mahdiHistory) ? res.mahdiHistory : [];
      list.unshift(Object.assign({ ts: Date.now() }, entry));
      chrome.storage.local.set({ mahdiHistory: list.slice(0, 25) });
    });
  } catch (e) { /* ignore */ }
}

chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (!msg || typeof msg !== 'object') return false;

  if ((msg.type === 'mahdi-fetch' || msg.type === 'mdw-fetch') && /^https?:/i.test(msg.url || '')) {
    fetchWithRetry(msg.url, 1).then(send);
    return true;
  }

  if (msg.type === 'mahdi-log-history' && msg.entry) {
    logHistory(msg.entry);
    send({ ok: true });
    return false;
  }

  if (msg.type === 'mahdi-open-options') {
    chrome.runtime.openOptionsPage();
    send({ ok: true });
    return false;
  }

  return false;
});
