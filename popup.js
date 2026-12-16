/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
'use strict';

let activeTabId = null;

function setActionEnabled(ok) {
  ['btnFullDocx', 'btnFullMd', 'btnLastDocx', 'btnLastPdf', 'btnLastCopy'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !ok;
  });
}

function applyLang(lang) {
  const en = lang === 'en';
  document.documentElement.dir = en ? 'ltr' : 'rtl';
  document.documentElement.lang = en ? 'en' : 'fa';
  const map = {
    subTitle: en ? 'Professional AI Chat Exporter' : 'خروجی حرفه‌ای چت‌های هوش مصنوعی',
    btnRescan: en ? 'Rescan' : 'اسکن مجدد',
    lblFull: en ? 'Full Conversation Export' : 'خروجی کل گفتگو (Full Chat)',
    btnFullDocx: en ? '⬇ Full Chat (Word)' : '⬇ کل چت (Word)',
    btnFullMd: en ? '⬇ Full Chat (MD)' : '⬇ کل چت (MD)',
    lblLast: en ? 'Quick Export Last Reply' : 'خروجی سریع آخرین پاسخ',
    btnLastCopy: en ? 'Copy Rich' : 'کپی Word',
    lblQuick: en ? 'Quick Settings' : 'تنظیمات سریع',
    lblTheme: en ? 'Document Theme' : 'قالب سند',
    lblDir: en ? 'Text Direction' : 'جهت متن',
    lblNorm: en ? 'Persian Typography Normalizer' : 'اصلاح خودکار تایپوگرافی فارسی',
    lblImg: en ? 'Include Images & Charts' : 'جاسازی تصاویر و نمودارها',
    lblHist: en ? 'Recent Exports' : 'آخرین خروجی‌ها',
    btnClearHist: en ? 'Clear' : 'پاک کردن',
    btnOpenOpts: en ? '⚙ Full Settings & Live Preview' : '⚙ تنظیمات کامل و پیش‌نمایش',
  };
  Object.keys(map).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = map[id];
  });
}

function pingTab(lang) {
  const en = lang === 'en';
  const dot = document.getElementById('stDot');
  const name = document.getElementById('stName');
  const sub = document.getElementById('stSub');
  setActionEnabled(false);

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (chrome.runtime.lastError || !tabs || !tabs[0]) {
      dot.className = 'dot err';
      name.textContent = en ? 'No active tab' : 'تب فعالی یافت نشد';
      return;
    }
    const tab = tabs[0];
    activeTabId = tab.id;
    const url = tab.url || '';
    const supported = /^https:\/\/(chatgpt\.com|chat\.openai\.com|gemini\.google\.com|claude\.ai)\//i.test(url);
    if (!supported) {
      dot.className = 'dot err';
      name.textContent = en ? 'Open ChatGPT, Gemini or Claude' : 'سایت هوش مصنوعی باز نیست';
      sub.textContent = en ? 'Supported: chatgpt.com · gemini.google.com · claude.ai' : 'پشتیبانی: ChatGPT · Gemini · Claude';
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: 'mahdi-ping' }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) {
        dot.className = 'dot err';
        name.textContent = en ? 'Please refresh this tab (F5)' : 'لطفاً صفحه را یک‌بار Refresh کنید';
        sub.textContent = en ? 'Content script not attached yet' : 'پس از نصب، رفرش صفحه لازم است';
        return;
      }
      dot.className = 'dot ok';
      name.textContent = en ? `Connected to ${res.site}` : `متصل به ${res.site}`;
      sub.textContent = en
        ? `${res.messages} AI message(s) detected`
        : `${res.messages} پاسخ هوش مصنوعی شناسایی شد`;
      setActionEnabled(res.messages > 0);
    });
  });
}

function sendCmd(command, format) {
  if (!activeTabId) return;
  chrome.tabs.sendMessage(activeTabId, { type: 'mahdi-command', command, format }, () => {
    void chrome.runtime.lastError;
    setTimeout(() => window.close(), 250);
  });
}

function loadHistory(lang) {
  const en = lang === 'en';
  const box = document.getElementById('histList');
  chrome.storage.local.get({ mahdiHistory: [] }, (res) => {
    const list = Array.isArray(res.mahdiHistory) ? res.mahdiHistory : [];
    box.innerHTML = '';
    if (!list.length) {
      const em = document.createElement('div');
      em.className = 'empty';
      em.textContent = en ? 'No exports yet' : 'هنوز خروجی گرفته نشده است';
      box.appendChild(em);
      return;
    }
    list.slice(0, 8).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'hi';
      const fn = document.createElement('span');
      fn.className = 'fn';
      fn.title = item.filename || '';
      fn.textContent = item.filename || item.site || 'export';
      const right = document.createElement('div');
      right.style.cssText = 'display:flex;align-items:center;gap:5px';
      const sz = document.createElement('span');
      sz.className = 'sz';
      sz.textContent = item.size || '';
      const bdg = document.createElement('span');
      bdg.className = 'bdg';
      bdg.textContent = item.format || 'DOCX';
      right.append(sz, bdg);
      row.append(fn, right);
      box.appendChild(row);
    });
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const s = await window.MDW.getSettings();
  applyLang(s.uiLang);
  pingTab(s.uiLang);
  loadHistory(s.uiLang);

  const qTheme = document.getElementById('qTheme');
  const qDir = document.getElementById('qDir');
  const qNorm = document.getElementById('qNorm');
  const qImg = document.getElementById('qImg');
  qTheme.value = s.theme;
  qDir.value = s.direction;
  qNorm.checked = !!s.normalizePersian;
  qImg.checked = s.includeImages !== false;

  const saveQuick = (patch) => chrome.storage.sync.set(patch);
  qTheme.addEventListener('change', () => saveQuick({ theme: qTheme.value }));
  qDir.addEventListener('change', () => saveQuick({ direction: qDir.value }));
  qNorm.addEventListener('change', () => saveQuick({ normalizePersian: qNorm.checked }));
  qImg.addEventListener('change', () => saveQuick({ includeImages: qImg.checked }));

  document.getElementById('btnFullDocx').addEventListener('click', () => sendCmd('export-full-chat', 'docx'));
  document.getElementById('btnFullMd').addEventListener('click', () => sendCmd('export-full-chat', 'md'));
  document.getElementById('btnLastDocx').addEventListener('click', () => sendCmd('export-last-word'));
  document.getElementById('btnLastPdf').addEventListener('click', () => sendCmd('export-last-pdf'));
  document.getElementById('btnLastCopy').addEventListener('click', () => sendCmd('copy-last-rich'));

  document.getElementById('btnRescan').addEventListener('click', () => {
    if (!activeTabId) { pingTab(s.uiLang); return; }
    chrome.tabs.sendMessage(activeTabId, { type: 'mahdi-rescan' }, () => {
      void chrome.runtime.lastError;
      pingTab(s.uiLang);
    });
  });

  document.getElementById('btnClearHist').addEventListener('click', () => {
    chrome.storage.local.set({ mahdiHistory: [] }, () => loadHistory(s.uiLang));
  });

  document.getElementById('btnOpenOpts').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
});
