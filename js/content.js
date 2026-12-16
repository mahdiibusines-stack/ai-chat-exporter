/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Resilient Multi-Layer Site Detector (ChatGPT / Gemini / Claude), Floating Pill Bar,
 * Table Excel/CSV buttons, Multi-Select & Full Chat Q&A Export, Interactive Preview Modal,
 * Toast Notifications, Copy Rich/MD, Context Menu Selection Export & Keyboard Shortcuts.
 */
(function (G) {
  'use strict';
  const MDW = G.MDW;
  if (!MDW || !MDW.extract || G.__mahdiLoaded) return;
  G.__mahdiLoaded = true;

  const q = (sel, root) => {
    try { return Array.from((root || document).querySelectorAll(sel)); }
    catch (e) { return []; }
  };

  function outermost(nodes) {
    const uniq = Array.from(new Set(nodes)).filter((el) => el && el.isConnected);
    return uniq.filter((el) => !uniq.some((o) => o !== el && o.contains(el)));
  }

  /* ───────────── Resilient Multi-Layer Site Definitions ───────────── */
  const SITES = [
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      test: /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/,
      customKey: 'customSelectorChatgpt',
      messages: (customSel) => {
        if (customSel) { const c = q(customSel); if (c.length) return outermost(c); }
        let cands = q('[data-message-author-role="assistant"], [data-response-body], [data-markdown-text-style="assistant-message"]');
        if (!cands.length) {
          cands = q('article[data-testid^="conversation-turn-"] [class*="markdown"], main [class*="markdown"]').filter((m) => {
            const role = m.closest('[data-message-author-role]');
            return !role || role.getAttribute('data-message-author-role') === 'assistant';
          });
        }
        return outermost(cands);
      },
      turns: (customSel) => {
        const all = q('[data-message-author-role="user"], [data-message-author-role="assistant"]');
        if (all.length) {
          return outermost(all).map((el) => ({
            role: el.getAttribute('data-message-author-role') === 'user' ? 'user' : 'assistant',
            el,
          }));
        }
        return SITES[0].messages(customSel).map((el) => ({ role: 'assistant', el }));
      },
      contents: (el) => {
        const m = q('[data-markdown-text-style="assistant-message"], .markdown, [class*="markdown"]', el);
        if (m.length) return outermost(m);
        return [el];
      },
      streaming: (el) => {
        if (el.querySelector('.result-streaming, [data-testid="stop-button"]')) return true;
        return false;
      },
      mount: (el, bar) => {
        const turn = el.closest('article[data-testid^="conversation-turn-"]') || el.parentElement;
        if (turn && turn !== document.body && !turn.querySelector(':scope > [data-mahdi-bar]')) {
          turn.appendChild(bar);
        } else {
          el.insertAdjacentElement('afterend', bar);
        }
      },
    },
    {
      id: 'gemini',
      name: 'Gemini',
      test: /(^|\.)gemini\.google\.com$/,
      customKey: 'customSelectorGemini',
      messages: (customSel) => {
        if (customSel) { const c = q(customSel); if (c.length) return outermost(c); }
        let cands = q('model-response message-content, message-content, model-response .model-response-text, [data-message-author-role="model"]');
        if (!cands.length) cands = q('model-response, .response-content .markdown');
        return outermost(cands);
      },
      turns: (customSel) => {
        const nodes = q('user-query, .user-query-container, model-response message-content, message-content');
        const out = outermost(nodes).map((el) => {
          const isUser = el.tagName === 'USER-QUERY' || el.classList.contains('user-query-container');
          return { role: isUser ? 'user' : 'assistant', el };
        });
        return out.length ? out : SITES[1].messages(customSel).map((el) => ({ role: 'assistant', el }));
      },
      contents: (el) => {
        const m = q('.markdown, .model-response-text, .query-text', el);
        return m.length ? [m[0]] : [el];
      },
      streaming: (el) => {
        const mr = el.closest('model-response');
        if (mr && mr.querySelector('.loading-indicator, mat-progress-spinner, [aria-busy="true"]')) return true;
        return false;
      },
      mount: (el, bar) => {
        const mr = el.closest('model-response');
        if (mr && !mr.querySelector(':scope > [data-mahdi-bar]')) mr.appendChild(bar);
        else el.insertAdjacentElement('afterend', bar);
      },
    },
    {
      id: 'claude',
      name: 'Claude',
      test: /(^|\.)claude\.ai$/,
      customKey: 'customSelectorClaude',
      messages: (customSel) => {
        if (customSel) { const c = q(customSel); if (c.length) return outermost(c); }
        let cands = q('div[data-is-streaming], [data-testid="assistant-message"], .font-claude-response, .font-claude-message');
        return outermost(cands);
      },
      turns: (customSel) => {
        const nodes = q('[data-testid="user-message"], .font-user-message, div[data-is-streaming], [data-testid="assistant-message"], .font-claude-response');
        const out = outermost(nodes).map((el) => {
          const isUser = el.getAttribute('data-testid') === 'user-message' || el.classList.contains('font-user-message');
          return { role: isUser ? 'user' : 'assistant', el };
        });
        return out.length ? out : SITES[2].messages(customSel).map((el) => ({ role: 'assistant', el }));
      },
      contents: (el) => {
        const m = q('.font-claude-response, .font-claude-message, [data-testid="chat-message-content"]', el);
        return m.length ? outermost(m) : [el];
      },
      streaming: (el) => el.getAttribute('data-is-streaming') === 'true',
      mount: (el, bar) => el.appendChild(bar),
    },
  ];

  const site = SITES.find((s) => s.test.test(location.hostname));
  if (!site) return;

  let cachedSettings = Object.assign({}, MDW.DEFAULTS);
  const selectedMsgs = new Set();

  async function refreshSettings() {
    cachedSettings = await MDW.getSettings();
    return cachedSettings;
  }

  function isDarkPage() {
    try {
      const bg = getComputedStyle(document.body).backgroundColor || getComputedStyle(document.documentElement).backgroundColor;
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(bg);
      if (m) {
        const lum = 0.299 * (+m[1]) + 0.587 * (+m[2]) + 0.114 * (+m[3]);
        return lum < 128;
      }
    } catch (e) { /* ignore */ }
    return document.documentElement.classList.contains('dark') || window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  /* ───────────── Crisp Inline SVG Icons ───────────── */
  const SVG = {
    word: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13l1.5 5L12 14l2.5 4L16 13"/></svg>',
    md: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9l2.5 3L12 9v6"/><path d="M17 15v-6m-2 4 2 2 2-2"/></svg>',
    pdf: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    more: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="5" cy="12" r="1.5"/></svg>',
    table: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>',
  };

  /* ───────────── Toast Notification System ───────────── */
  let toastHost = null;
  function showToast(title, detail, kind) {
    if (!toastHost || !toastHost.isConnected) {
      toastHost = document.createElement('div');
      toastHost.setAttribute('data-mahdi', 'toast');
      toastHost.style.cssText = 'position:fixed;bottom:22px;right:22px;z-index:2147483646;pointer-events:none;';
      const sr = toastHost.attachShadow({ mode: 'open' });
      sr.innerHTML = `<style>
        .wrap{display:flex;flex-direction:column;gap:8px;align-items:flex-end;font:13px/1.45 system-ui,-apple-system,Tahoma,sans-serif}
        .t{pointer-events:auto;min-width:240px;max-width:370px;padding:11px 15px;border-radius:12px;color:#fff;
          background:rgba(15,23,42,.92);backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.28);
          border-inline-start:4px solid #10b981;direction:${cachedSettings.uiLang === 'en' ? 'ltr' : 'rtl'};
          animation:in .22s ease-out}
        .t.err{border-inline-start-color:#ef4444}
        .t.warn{border-inline-start-color:#f59e0b}
        .tt{font-weight:700;font-size:13px;display:flex;justify-content:space-between;gap:10px}
        .td{font-size:11.5px;opacity:.85;margin-top:3px}
        @keyframes in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
      </style><div class="wrap"></div>`;
      document.documentElement.appendChild(toastHost);
    }
    const wrap = toastHost.shadowRoot.querySelector('.wrap');
    const el = document.createElement('div');
    el.className = 't' + (kind === 'err' ? ' err' : kind === 'warn' ? ' warn' : '');
    const tEl = document.createElement('div');
    tEl.className = 'tt';
    tEl.textContent = title;
    el.appendChild(tEl);
    if (detail) {
      const dEl = document.createElement('div');
      dEl.className = 'td';
      dEl.textContent = detail;
      el.appendChild(dEl);
    }
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 4200);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 5000);
  }

  function formatKB(bytesLen) {
    return bytesLen >= 1048576 ? (bytesLen / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytesLen / 1024)) + ' KB';
  }

  function logExport(format, filename, sizeBytes) {
    try {
      if (G.chrome && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          type: 'mahdi-log-history',
          entry: { site: site.name, format, filename, size: formatKB(sizeBytes) },
        }, () => { void chrome.runtime.lastError; });
      }
    } catch (e) { /* ignore */ }
  }

  function buildStatsLine(st, lang) {
    const parts = [];
    if (st.words) parts.push(`${st.words} ${MDW.t('words', lang)}`);
    if (st.math) parts.push(`${st.math} ${MDW.t('formulas', lang)}`);
    if (st.tables) parts.push(`${st.tables} ${MDW.t('tables', lang)}`);
    if (st.images) parts.push(`${st.images} ${MDW.t('images', lang)}`);
    if (st.codes) parts.push(`${st.codes} ${MDW.t('codes', lang)}`);
    return parts.join(' · ');
  }

  function extractFromMsg(msgEl, settings) {
    const blocks = [];
    site.contents(msgEl).forEach((r) => blocks.push(...MDW.extract(r, settings)));
    return MDW.normalizeAst(blocks, settings);
  }

  function extractMultiple(turnList, settings) {
    const lang = settings.uiLang;
    const all = [];
    turnList.forEach((item, idx) => {
      if (item.role === 'user' && !settings.includeUserPrompts) return;
      const extracted = item.role === 'user'
        ? MDW.normalizeAst(MDW.extract(item.el, settings), settings)
        : extractFromMsg(item.el, settings);
      if (!extracted.length) return;
      if (turnList.length > 1) {
        if (idx > 0) all.push({ t: 'hr' });
        all.push({
          t: 'role',
          role: item.role,
          label: item.role === 'user' ? MDW.t('userLabel', lang) : `${site.name} — ${MDW.t('assistantLabel', lang)}`,
        });
      }
      all.push(...extracted);
    });
    return all;
  }

  /* ───────────── Core Export Pipeline ───────────── */
  async function runExport(blocks, kind, customTitle, onProgress) {
    const s = await refreshSettings();
    const lang = s.uiLang;
    if (!blocks || !blocks.length) throw new Error('empty');

    const title = (customTitle || MDW.titleOf(blocks) || document.title || 'chat').trim();
    const meta = {
      title,
      platform: site.name,
      siteId: site.id,
      date: MDW.formatDate(new Date(), s.dateCalendar, true),
      url: location.href,
    };
    const base = MDW.buildFilename(site.id, title, s);
    const st = MDW.astStats(blocks);

    // Resolve images if needed
    const nImg = MDW.countImages(blocks);
    let failedImg = 0;
    if (nImg && s.includeImages !== false && kind !== 'copy-md') {
      failedImg = await MDW.resolveImages(blocks, s, onProgress);
    }

    const warns = [];
    if (failedImg) warns.push(`${failedImg} ${MDW.t('imgWarn', lang)}`);

    if (kind === 'copy-rich') {
      const htmlFrag = MDW.toHtmlFragment(blocks);
      const plain = MDW.toMarkdown(blocks, Object.assign({}, s, { obsidianMode: false }));
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([htmlFrag], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' }),
          }),
        ]);
      } catch (e) {
        await navigator.clipboard.writeText(plain);
      }
      showToast(`✓ ${MDW.t('copied', lang)} (Word / Rich)`, buildStatsLine(st, lang));
      return warns;
    }

    if (kind === 'copy-md') {
      const md = MDW.toMarkdown(blocks, s, meta);
      await navigator.clipboard.writeText(md);
      showToast(`✓ ${MDW.t('copied', lang)} (Markdown)`, buildStatsLine(st, lang));
      return warns;
    }

    if (kind === 'md') {
      const withImg = [];
      let n = 0;
      (function mark(bl) {
        bl.forEach((b) => {
          if (b.t === 'img' && b.img) {
            n++;
            b.mdPath = `images/img${n}.${b.img.ext}`;
            withImg.push({ name: base + '/' + b.mdPath, data: b.img.bytes });
          } else if (b.items) b.items.forEach(mark);
          else if (b.blocks) mark(b.blocks);
        });
      })(blocks);
      const md = MDW.toMarkdown(blocks, s, meta);
      if (withImg.length) {
        const zipBytes = await MDW.zipAsync([{ name: base + '/' + base + '.md', data: md }, ...withImg], s.compressZip);
        downloadBlob(new Blob([zipBytes], { type: 'application/zip' }), base + '.zip');
        logExport('MD+ZIP', base + '.zip', zipBytes.length);
        showToast(`✓ ${MDW.t('saved', lang)} (${formatKB(zipBytes.length)})`, buildStatsLine(st, lang), warns.length ? 'warn' : 'ok');
      } else {
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        downloadBlob(blob, base + '.md');
        logExport('MD', base + '.md', blob.size);
        showToast(`✓ ${MDW.t('saved', lang)} (${formatKB(blob.size)})`, buildStatsLine(st, lang));
      }
      return warns;
    }

    if (kind === 'tex') {
      const withImg = [];
      let n = 0;
      (function mark(bl) {
        bl.forEach((b) => {
          if (b.t === 'img' && b.img) {
            n++;
            b.mdPath = `images/fig${n}.${b.img.ext}`;
            withImg.push({ name: b.mdPath, data: b.img.bytes });
          } else if (b.items) b.items.forEach(mark);
          else if (b.blocks) mark(b.blocks);
        });
      })(blocks);
      const tex = MDW.toLatex(blocks, s, meta);
      if (withImg.length) {
        const zipBytes = await MDW.zipAsync([{ name: base + '.tex', data: tex }, ...withImg], s.compressZip);
        downloadBlob(new Blob([zipBytes], { type: 'application/zip' }), base + '_latex.zip');
        logExport('LaTeX', base + '_latex.zip', zipBytes.length);
        showToast(`✓ LaTeX ZIP ${MDW.t('saved', lang)}`, buildStatsLine(st, lang));
      } else {
        const blob = new Blob([tex], { type: 'application/x-tex;charset=utf-8' });
        downloadBlob(blob, base + '.tex');
        logExport('LaTeX', base + '.tex', blob.size);
        showToast(`✓ ${base}.tex ${MDW.t('saved', lang)}`, buildStatsLine(st, lang));
      }
      return warns;
    }

    if (kind === 'html' || kind === 'pdf') {
      const html = MDW.toHtml(blocks, s, meta, kind === 'pdf');
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      if (kind === 'pdf') {
        const u = URL.createObjectURL(blob);
        window.open(u, '_blank');
        setTimeout(() => URL.revokeObjectURL(u), 60000);
        logExport('PDF', base + '.pdf', blob.size);
        showToast('✓ Print / PDF Ready', buildStatsLine(st, lang));
      } else {
        downloadBlob(blob, base + '.html');
        logExport('HTML', base + '.html', blob.size);
        showToast(`✓ HTML ${MDW.t('saved', lang)} (${formatKB(blob.size)})`, buildStatsLine(st, lang));
      }
      return warns;
    }

    // Default: Word (.docx)
    const r = await MDW.buildDocxAsync(blocks, s, meta);
    const blob = new Blob([r.bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    downloadBlob(blob, base + '.docx');
    logExport('DOCX', base + '.docx', r.bytes.length);
    if (r.warnings.length) warns.push(`${r.warnings.length} ${MDW.t('mathWarn', lang)}: ${r.warnings.slice(0, 3).join(' ')}`);
    showToast(
      `✓ Word ${MDW.t('saved', lang)} (${formatKB(r.bytes.length)})`,
      warns.length ? warns.join(' | ') : buildStatsLine(st, lang),
      warns.length ? 'warn' : 'ok'
    );
    return warns;
  }

  /* ───────────── Interactive Preview & Block Editor Modal ───────────── */
  function openPreviewModal(blocks, defaultFormat) {
    const existing = document.querySelector('[data-mahdi="modal"]');
    if (existing) existing.remove();

    const lang = cachedSettings.uiLang;
    const isRtl = lang !== 'en';
    const dark = isDarkPage();
    const host = document.createElement('div');
    host.setAttribute('data-mahdi', 'modal');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    const sr = host.attachShadow({ mode: 'open' });

    const st = MDW.astStats(blocks);
    const initTitle = MDW.titleOf(blocks) || document.title || 'chat';

    sr.innerHTML = `<style>
      *{box-sizing:border-box}
      .back{position:fixed;inset:0;background:rgba(2,6,23,.62);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:18px;font:13.5px/1.5 system-ui,-apple-system,Tahoma,sans-serif;direction:${isRtl ? 'rtl' : 'ltr'}}
      .card{width:min(680px,96vw);max-height:86vh;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;
        background:${dark ? '#0f172a' : '#ffffff'};color:${dark ? '#f1f5f9' : '#0f172a'};
        border:1px solid ${dark ? '#334155' : '#e2e8f0'};box-shadow:0 24px 60px rgba(0,0,0,.35)}
      .hdr{padding:14px 18px;background:linear-gradient(135deg,#1e3a8a,#0284c7);color:#fff;display:flex;justify-content:space-between;align-items:center}
      .hdr h3{margin:0;font-size:15px}
      .x{background:rgba(255,255,255,.16);border:none;color:#fff;width:28px;height:28px;border-radius:8px;cursor:pointer;font-size:16px}
      .body{padding:16px 18px;overflow-y:auto;flex:1}
      .row{margin-bottom:12px}
      label{display:block;font-weight:600;font-size:12.5px;margin-bottom:5px;opacity:.88}
      input[type=text]{width:100%;padding:8px 11px;border-radius:9px;border:1px solid ${dark ? '#334155' : '#cbd5e1'};background:${dark ? '#1e293b' : '#f8fafc'};color:inherit;font:inherit}
      .stats{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 12px}
      .chip{font-size:11.5px;padding:3px 9px;border-radius:999px;background:${dark ? '#1e293b' : '#eff6ff'};color:${dark ? '#93c5fd' : '#1d4ed8'};border:1px solid ${dark ? '#334155' : '#bfdbfe'}}
      .ctrl{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
      .linkbtn{background:none;border:none;color:#3b82f6;cursor:pointer;font:12px inherit;padding:2px 6px}
      .list{border:1px solid ${dark ? '#334155' : '#e2e8f0'};border-radius:10px;max-height:290px;overflow-y:auto;padding:6px}
      .item{display:flex;align-items:flex-start;gap:9px;padding:7px 9px;border-radius:8px;border-bottom:1px solid ${dark ? '#1e293b' : '#f1f5f9'}}
      .item:last-child{border-bottom:none}
      .item:hover{background:${dark ? '#1e293b' : '#f8fafc'}}
      .tag{font-size:10.5px;font-weight:700;padding:2px 6px;border-radius:6px;background:${dark ? '#334155' : '#e2e8f0'};text-transform:uppercase;flex-shrink:0}
      .txt{font-size:12.5px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;opacity:.9}
      .ftr{padding:12px 18px;border-top:1px solid ${dark ? '#334155' : '#e2e8f0'};display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;background:${dark ? '#0b1120' : '#f8fafc'}}
      .btn{cursor:pointer;padding:8px 14px;border-radius:9px;border:1px solid ${dark ? '#334155' : '#cbd5e1'};background:${dark ? '#1e293b' : '#fff'};color:inherit;font:600 12.5px inherit}
      .btn.pri{background:#2563eb;border-color:#2563eb;color:#fff}
      .btn.grn{background:#059669;border-color:#059669;color:#fff}
      .btn:hover{filter:brightness(1.06)}
    </style>
    <div class="back">
      <div class="card">
        <div class="hdr">
          <h3>${MDW.t('modalTitle', lang)}</h3>
          <button class="x" id="closeBtn">✕</button>
        </div>
        <div class="body">
          <div class="row">
            <label>${MDW.t('docTitle', lang)}</label>
            <input type="text" id="titleInp">
          </div>
          <div class="stats">
            <span class="chip">${st.words} ${MDW.t('words', lang)}</span>
            <span class="chip">${st.math} ${MDW.t('formulas', lang)}</span>
            <span class="chip">${st.tables} ${MDW.t('tables', lang)}</span>
            <span class="chip">${st.images} ${MDW.t('images', lang)}</span>
            <span class="chip">${st.codes} ${MDW.t('codes', lang)}</span>
          </div>
          <div class="ctrl">
            <label style="margin:0">${MDW.t('blocksLabel', lang)}</label>
            <div>
              <button class="linkbtn" id="selAll">${MDW.t('selectAll', lang)}</button>
              <button class="linkbtn" id="deselAll">${MDW.t('deselectAll', lang)}</button>
            </div>
          </div>
          <div class="list" id="blockList"></div>
        </div>
        <div class="ftr">
          <button class="btn" id="cancelBtn">${MDW.t('cancel', lang)}</button>
          <button class="btn" data-exp="tex">LaTeX (.tex)</button>
          <button class="btn" data-exp="html">HTML</button>
          <button class="btn" data-exp="pdf">PDF</button>
          <button class="btn grn" data-exp="md">Markdown</button>
          <button class="btn pri" data-exp="docx">⬇ Word (.docx)</button>
        </div>
      </div>
    </div>`;

    const titleInp = sr.getElementById('titleInp');
    titleInp.value = initTitle;

    const listEl = sr.getElementById('blockList');
    const checks = [];
    blocks.forEach((b, i) => {
      const row = document.createElement('label');
      row.className = 'item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.dataset.idx = String(i);
      checks.push(cb);
      const tg = document.createElement('span');
      tg.className = 'tag';
      tg.textContent = b.t === 'h' ? `H${b.level}` : b.t;
      const tx = document.createElement('span');
      tx.className = 'txt';
      tx.textContent = MDW.blockPreviewText(b).slice(0, 140) || `[${b.t}]`;
      row.append(cb, tg, tx);
      listEl.appendChild(row);
    });

    const close = () => host.remove();
    sr.getElementById('closeBtn').onclick = close;
    sr.getElementById('cancelBtn').onclick = close;
    sr.querySelector('.back').addEventListener('click', (e) => { if (e.target.classList.contains('back')) close(); });
    sr.getElementById('selAll').onclick = () => checks.forEach((c) => (c.checked = true));
    sr.getElementById('deselAll').onclick = () => checks.forEach((c) => (c.checked = false));

    sr.querySelectorAll('[data-exp]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const picked = blocks.filter((_, idx) => checks[idx].checked);
        const fmt = btn.dataset.exp;
        const customT = titleInp.value.trim();
        close();
        try { await runExport(picked, fmt, customT); }
        catch (err) { showToast(MDW.t('emptyErr', lang), String(err.message || err), 'err'); }
      });
    });

    document.documentElement.appendChild(host);
  }

  /* ───────────── Floating Multi-Select Batch Bar ───────────── */
  let batchHost = null;
  function updateBatchBar() {
    // Prune disconnected nodes
    for (const el of Array.from(selectedMsgs)) {
      if (!el.isConnected) selectedMsgs.delete(el);
    }
    if (!selectedMsgs.size) {
      if (batchHost) { batchHost.remove(); batchHost = null; }
      return;
    }
    const lang = cachedSettings.uiLang;
    if (!batchHost || !batchHost.isConnected) {
      batchHost = document.createElement('div');
      batchHost.setAttribute('data-mahdi', 'batch');
      batchHost.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483645;';
      const sr = batchHost.attachShadow({ mode: 'open' });
      sr.innerHTML = `<style>
        .bar{display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;
          background:rgba(15,23,42,.94);color:#fff;backdrop-filter:blur(10px);
          box-shadow:0 12px 32px rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.15);
          font:12.5px system-ui,-apple-system,Tahoma,sans-serif;direction:${lang === 'en' ? 'ltr' : 'rtl'}}
        .cnt{font-weight:700;color:#38bdf8;padding:0 4px}
        button{cursor:pointer;border:none;border-radius:999px;padding:6px 12px;font:600 12px inherit;color:#fff;background:rgba(255,255,255,.12)}
        button:hover{background:rgba(255,255,255,.22)}
        button.pri{background:#2563eb}
        button.grn{background:#059669}
      </style><div class="bar">
        <span class="cnt" id="cnt"></span>
        <button class="pri" id="bDocx">⬇ Word</button>
        <button class="grn" id="bMd">⬇ MD</button>
        <button id="bPdf">PDF</button>
        <button id="bPrev">👁</button>
        <button id="bClear">✕</button>
      </div>`;
      const collect = () => {
        // Order selected messages in DOM document order
        const ordered = Array.from(selectedMsgs).sort((a, b) =>
          (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1
        );
        return extractMultiple(ordered.map((el) => ({ role: 'assistant', el })), cachedSettings);
      };
      sr.getElementById('bDocx').onclick = () => runExport(collect(), 'docx').catch((e) => showToast('Error', String(e), 'err'));
      sr.getElementById('bMd').onclick = () => runExport(collect(), 'md').catch((e) => showToast('Error', String(e), 'err'));
      sr.getElementById('bPdf').onclick = () => runExport(collect(), 'pdf').catch((e) => showToast('Error', String(e), 'err'));
      sr.getElementById('bPrev').onclick = () => openPreviewModal(collect(), 'docx');
      sr.getElementById('bClear').onclick = () => {
        selectedMsgs.clear();
        document.querySelectorAll('[data-mahdi-bar]').forEach((h) => {
          const cb = h.shadowRoot && h.shadowRoot.querySelector('.sel-cb');
          if (cb) cb.checked = false;
        });
        updateBatchBar();
      };
      document.documentElement.appendChild(batchHost);
    }
    batchHost.shadowRoot.getElementById('cnt').textContent = `${selectedMsgs.size} ${MDW.t('selectedCount', lang)}`;
  }

  /* ───────────── Per-Message Floating Pill Bar ───────────── */
  function makeBar(msgEl) {
    const lang = cachedSettings.uiLang;
    const dark = isDarkPage();
    const host = document.createElement('div');
    host.setAttribute('data-mahdi-bar', '1');
    host.setAttribute('data-mdw', '1');
    const root = host.attachShadow({ mode: 'open' });

    root.innerHTML = `<style>
      :host{display:block !important;width:100%;clear:both;margin:10px 0 6px;position:relative}
      .pill{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px 7px;border-radius:12px;
        background:${dark ? 'rgba(30,41,59,.88)' : 'rgba(248,250,252,.94)'};
        border:1px solid ${dark ? 'rgba(148,163,184,.25)' : 'rgba(15,23,42,.12)'};
        box-shadow:0 2px 10px rgba(0,0,0,${dark ? '.28' : '.06'});
        font:500 12px/1.2 system-ui,-apple-system,Tahoma,sans-serif;direction:ltr;color:${dark ? '#e2e8f0' : '#1e293b'}}
      .brand{font-weight:800;font-size:10px;letter-spacing:.5px;padding:2px 6px;border-radius:6px;
        background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;margin-right:2px;user-select:none}
      .sel-cb{width:14px;height:14px;accent-color:#2563eb;cursor:pointer;margin:0 3px 0 2px}
      button{cursor:pointer;color:inherit;background:transparent;border:1px solid transparent;border-radius:8px;
        padding:5px 8px;font:inherit;display:inline-flex;align-items:center;gap:4px;transition:all .15s}
      button:hover{background:${dark ? 'rgba(255,255,255,.1)' : 'rgba(15,23,42,.06)'};border-color:${dark ? 'rgba(255,255,255,.14)' : 'rgba(15,23,42,.1)'}}
      button.pri{background:rgba(37,99,235,${dark ? '.26' : '.1'});color:${dark ? '#93c5fd' : '#1d4ed8'};font-weight:600}
      button.pri:hover{background:#2563eb;color:#fff}
      button[disabled]{opacity:.55;cursor:wait}
      .more-wrap{position:relative;display:inline-flex}
      .menu{display:none;position:absolute;bottom:calc(100% + 6px);right:0;min-width:145px;padding:5px;border-radius:10px;
        background:${dark ? '#0f172a' : '#ffffff'};border:1px solid ${dark ? '#334155' : '#e2e8f0'};
        box-shadow:0 10px 28px rgba(0,0,0,.28);z-index:99;flex-direction:column;gap:2px}
      .menu.open{display:flex}
      .menu button{width:100%;justify-content:flex-start;padding:6px 9px}
      .spin{display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:sp .6s linear infinite}
      @keyframes sp{to{transform:rotate(360deg)}}
      .stat{font-size:11px;opacity:.75;padding:0 4px}
    </style>
    <div class="pill">
      <input type="checkbox" class="sel-cb" title="${MDW.t('selectMsg', lang)}">
      <span class="brand">M. Ramazanian</span>
      <button class="pri" data-k="docx" title="Word (.docx)">${SVG.word}<span>${MDW.t('word', lang)}</span></button>
      <button data-k="md" title="Markdown (.md / .zip)">${SVG.md}<span>${MDW.t('md', lang)}</span></button>
      <button data-k="pdf" title="Print / PDF">${SVG.pdf}<span>${MDW.t('pdf', lang)}</span></button>
      <button data-k="copy-rich" title="${MDW.t('copyRich', lang)}">${SVG.copy}</button>
      <button data-k="preview" title="${MDW.t('preview', lang)}">${SVG.eye}</button>
      <div class="more-wrap">
        <button class="more-btn" title="${MDW.t('more', lang)}">${SVG.more}</button>
        <div class="menu">
          <button data-k="html">🌐 HTML Standalone</button>
          <button data-k="tex">∑ LaTeX (XePersian)</button>
          <button data-k="copy-md">📋 ${MDW.t('copyMd', lang)}</button>
        </div>
      </div>
      <span class="stat"></span>
    </div>`;

    const statEl = root.querySelector('.stat');
    const cb = root.querySelector('.sel-cb');
    cb.checked = selectedMsgs.has(msgEl);
    cb.addEventListener('change', () => {
      if (cb.checked) selectedMsgs.add(msgEl);
      else selectedMsgs.delete(msgEl);
      updateBatchBar();
    });

    const moreBtn = root.querySelector('.more-btn');
    const menu = root.querySelector('.menu');
    moreBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      menu.classList.toggle('open');
    });
    document.addEventListener('click', () => menu.classList.remove('open'));

    root.querySelectorAll('button[data-k]').forEach((btn) => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        menu.classList.remove('open');
        const kind = btn.dataset.k;
        const s = await refreshSettings();
        const blocks = extractFromMsg(msgEl, s);
        if (!blocks.length) {
          showToast(MDW.t('emptyErr', s.uiLang), '', 'err');
          return;
        }
        if (kind === 'preview' || (s.showPreviewBeforeExport && (kind === 'docx' || kind === 'md'))) {
          openPreviewModal(blocks, kind === 'preview' ? 'docx' : kind);
          return;
        }
        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="spin"></span>';
        statEl.textContent = '';
        try {
          await runExport(blocks, kind, '', (done, tot) => {
            statEl.textContent = `${done}/${tot}`;
          });
          btn.innerHTML = '✓';
        } catch (err) {
          console.error('[Mahdi Ramazanian Exporter]', err);
          btn.innerHTML = '✗';
          const msg = String(err && err.message || err);
          showToast('خطا / Error', /context invalidated/i.test(msg) ? MDW.t('contextErr', s.uiLang) : msg, 'err');
        }
        setTimeout(() => { btn.innerHTML = origHtml; btn.disabled = false; statEl.textContent = ''; }, 1500);
      });
    });

    return host;
  }

  /* ───────────── Per-Table Excel (.xlsx) & CSV Micro-Buttons ───────────── */
  function attachTableButtons(msgEl) {
    if (cachedSettings.tableButtons === false) return;
    const lang = cachedSettings.uiLang;
    const dark = isDarkPage();
    q('table', msgEl).forEach((tbl) => {
      if (tbl.__mahdiTblBar && tbl.__mahdiTblBar.isConnected) return;
      if (tbl.querySelectorAll('tr').length < 2) return;
      const host = document.createElement('div');
      host.className = 'mahdi-tbl-bar';
      host.setAttribute('data-mahdi', 'table');
      host.setAttribute('data-mdw', '1');
      const sr = host.attachShadow({ mode: 'open' });
      sr.innerHTML = `<style>
        .tb{display:flex;justify-content:flex-end;gap:4px;margin:4px 0;direction:ltr;font:600 11px system-ui,sans-serif}
        button{cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;
          background:${dark ? '#1e293b' : '#f1f5f9'};color:${dark ? '#38bdf8' : '#0369a1'};
          border:1px solid ${dark ? '#334155' : '#cbd5e1'}}
        button:hover{background:#0284c7;color:#fff;border-color:#0284c7}
      </style><div class="tb">
        <button data-t="xlsx">${SVG.table} ${MDW.t('excelBtn', lang)} (.xlsx)</button>
        <button data-t="csv">${MDW.t('csvBtn', lang)}</button>
      </div>`;
      sr.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', async (ev) => {
          ev.preventDefault(); ev.stopPropagation();
          const s = await refreshSettings();
          const astTbl = MDW.extractTable(tbl, s);
          if (!astTbl) return;
          const base = MDW.buildFilename(site.id, 'table', s);
          if (b.dataset.t === 'csv') {
            const csv = MDW.tableToCsv(astTbl);
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            downloadBlob(blob, base + '.csv');
            logExport('CSV', base + '.csv', blob.size);
            showToast(`✓ ${MDW.t('tableExported', s.uiLang)} (CSV)`, base + '.csv');
          } else {
            const bytes = await MDW.tableToXlsxAsync(astTbl, s);
            const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            downloadBlob(blob, base + '.xlsx');
            logExport('XLSX', base + '.xlsx', bytes.length);
            showToast(`✓ ${MDW.t('tableExported', s.uiLang)} (Excel)`, `${base}.xlsx (${formatKB(bytes.length)})`);
          }
        });
      });
      tbl.__mahdiTblBar = host;
      tbl.insertAdjacentElement('beforebegin', host);
    });
  }

  /* ───────────── Resilient Non-Starving Scanner ───────────── */
  function scan() {
    const customSel = (cachedSettings[site.customKey] || '').trim();
    const msgs = site.messages(customSel);
    for (const el of msgs) {
      if (site.streaming(el)) continue;
      if (!(el.textContent || '').trim()) continue;
      if (!el.__mahdiBar || !el.__mahdiBar.isConnected) {
        const bar = makeBar(el);
        el.__mahdiBar = bar;
        site.mount(el, bar);
      }
      attachTableButtons(el);
    }
    return msgs.length;
  }

  // Leading/trailing throttle (never starves under continuous SPA DOM animations)
  let pending = false;
  let lastRun = 0;
  function scheduleScan() {
    const now = Date.now();
    if (now - lastRun >= 600) {
      lastRun = now;
      scan();
    } else if (!pending) {
      pending = true;
      setTimeout(() => {
        pending = false;
        lastRun = Date.now();
        scan();
      }, 600);
    }
  }

  /* ───────────── Full Chat, Last Reply & Selection Commands ───────────── */
  async function exportLast(format) {
    const s = await refreshSettings();
    const msgs = site.messages((s[site.customKey] || '').trim());
    if (!msgs.length) { showToast(MDW.t('emptyErr', s.uiLang), '', 'err'); return; }
    const blocks = extractFromMsg(msgs[msgs.length - 1], s);
    await runExport(blocks, format);
  }

  async function exportFullChat(format) {
    const s = await refreshSettings();
    const turns = site.turns((s[site.customKey] || '').trim());
    if (!turns.length) { showToast(MDW.t('emptyErr', s.uiLang), '', 'err'); return; }
    const blocks = extractMultiple(turns, s);
    if (!blocks.length) { showToast(MDW.t('emptyErr', s.uiLang), '', 'err'); return; }
    const chatTitle = (document.title || '').replace(/\s*[-–|]\s*(ChatGPT|Gemini|Claude).*$/i, '').trim() || MDW.titleOf(blocks);
    await runExport(blocks, format, chatTitle);
  }

  async function exportSelection(format) {
    const s = await refreshSettings();
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) {
      showToast(MDW.t('emptyErr', s.uiLang), '', 'err');
      return;
    }
    const frag = sel.getRangeAt(0).cloneContents();
    const div = document.createElement('div');
    div.appendChild(frag);
    const blocks = MDW.normalizeAst(MDW.extract(div, s), s);
    if (!blocks.length) {
      const txt = sel.toString().trim();
      if (txt) blocks.push({ t: 'p', inl: [{ t: 'text', s: txt }] });
    }
    if (!blocks.length) { showToast(MDW.t('emptyErr', s.uiLang), '', 'err'); return; }
    await runExport(blocks, format, MDW.titleOf(blocks));
  }

  /* Message listener for Popup, Background Commands & Context Menu */
  if (G.chrome && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, send) => {
      if (!msg || typeof msg !== 'object') return false;
      if (msg.type === 'mahdi-ping') {
        const count = scan();
        send({ ok: true, site: site.name, siteId: site.id, messages: count, selected: selectedMsgs.size, version: MDW.VERSION });
        return false;
      }
      if (msg.type === 'mahdi-rescan') {
        refreshSettings().then(() => { const count = scan(); send({ ok: true, messages: count }); });
        return true;
      }
      if (msg.type === 'mahdi-export-selection') {
        exportSelection(msg.format || 'docx').catch((e) => showToast('Error', String(e), 'err'));
        send({ ok: true });
        return false;
      }
      if (msg.type === 'mahdi-command') {
        const cmd = msg.command;
        const p = cmd === 'export-last-word' ? exportLast('docx')
          : cmd === 'export-last-md' ? exportLast('md')
          : cmd === 'export-last-pdf' ? exportLast('pdf')
          : cmd === 'export-last-tex' ? exportLast('tex')
          : cmd === 'export-full-chat' ? exportFullChat(msg.format || 'docx')
          : cmd === 'copy-last-rich' ? exportLast('copy-rich')
          : Promise.resolve();
        p.then(() => send({ ok: true })).catch((e) => { showToast('Error', String(e), 'err'); send({ ok: false, err: String(e) }); });
        return true;
      }
      return false;
    });
  }

  // Live settings sync (if changed from Popup/Options)
  if (G.chrome && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(() => { refreshSettings().then(scan); });
  }

  // Boot
  refreshSettings().then(() => {
    const obs = new MutationObserver(scheduleScan);
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-is-streaming'] });
    setInterval(scan, 2500);
    scan();
  });

  MDW._scan = scan;
  MDW._exportFullChat = exportFullChat;
})(typeof globalThis !== 'undefined' ? globalThis : window);
