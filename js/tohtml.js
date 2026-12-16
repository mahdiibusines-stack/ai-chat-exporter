/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* AST → Standalone HTML (with Dark/Light toggle) & Print-Ready PDF view */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const bytesToDataUrl = (bytes, ext) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    const mime = ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : 'image/png';
    return `data:${mime};base64,` + btoa(s);
  };

  function renderInline(inl) {
    let out = '';
    for (const n of inl || []) {
      if (n.t === 'br') out += '<br>';
      else if (n.t === 'math') out += `<span class="math-inline" dir="ltr">${esc(n.tex)}</span>`;
      else if (n.t === 'text') {
        let s = esc(n.s);
        if (n.code) s = `<code dir="ltr">${s}</code>`;
        else {
          if (n.bold) s = `<strong>${s}</strong>`;
          if (n.italic) s = `<em>${s}</em>`;
          if (n.underline) s = `<u>${s}</u>`;
          if (n.strike) s = `<del>${s}</del>`;
          if (n.highlight) s = `<mark>${s}</mark>`;
          if (n.sub) s = `<sub>${s}</sub>`;
          if (n.sup) s = `<sup>${s}</sup>`;
        }
        if (n.href) s = `<a href="${esc(n.href)}" target="_blank" rel="noopener">${s}</a>`;
        out += s;
      }
    }
    return out;
  }

  function cellInl(c) { return Array.isArray(c) ? c : (c && c.inl) ? c.inl : []; }

  function renderBlocks(bl) {
    let out = '';
    for (const b of bl || []) {
      switch (b.t) {
        case 'p': {
          const txt = MDW.inlineToPlain ? MDW.inlineToPlain(b.inl) : '';
          const dir = ARABIC.test(txt) ? 'rtl' : 'ltr';
          out += `<p dir="${dir}">${renderInline(b.inl)}</p>\n`;
          break;
        }
        case 'h': {
          const lvl = Math.min(6, Math.max(1, b.level || 2));
          out += `<h${lvl}>${renderInline(b.inl)}</h${lvl}>\n`;
          break;
        }
        case 'math':
          out += `<div class="math-block" dir="ltr">${esc(b.tex)}</div>\n`;
          break;
        case 'code':
          out += `<div class="code-wrap" dir="ltr"><div class="code-hdr">${esc(b.lang || 'code')}</div><pre><code>${esc(b.text)}</code></pre></div>\n`;
          break;
        case 'hr':
          out += '<hr>\n';
          break;
        case 'img': {
          const src = b.img ? bytesToDataUrl(b.img.bytes, b.img.ext) : (b.src || '');
          if (src) out += `<figure><img src="${esc(src)}" alt="${esc(b.alt || '')}">${b.alt ? `<figcaption>${esc(b.alt)}</figcaption>` : ''}</figure>\n`;
          break;
        }
        case 'quote':
          out += `<blockquote>${renderBlocks(b.blocks)}</blockquote>\n`;
          break;
        case 'thinking':
          out += `<details class="thinking-box" open><summary>Thinking / استدلال مدل</summary>${renderBlocks(b.blocks)}</details>\n`;
          break;
        case 'role':
          out += `<div class="role-badge role-${b.role === 'user' ? 'user' : 'ai'}">${esc(b.label || (b.role === 'user' ? 'User' : 'AI'))}</div>\n`;
          break;
        case 'ul':
        case 'ol': {
          const tag = b.t;
          const start = (tag === 'ol' && b.start && b.start !== 1) ? ` start="${b.start}"` : '';
          out += `<${tag}${start}>` + (b.items || []).map((it) => `<li>${renderBlocks(it)}</li>`).join('') + `</${tag}>\n`;
          break;
        }
        case 'table': {
          out += '<div class="tbl-wrap"><table>';
          if (b.head) {
            out += '<thead><tr>' + b.head.map((c) => {
              const sp = c && c.colspan > 1 ? ` colspan="${c.colspan}"` : '';
              const al = c && c.align ? ` style="text-align:${c.align}"` : '';
              return `<th${sp}${al}>${renderInline(cellInl(c))}</th>`;
            }).join('') + '</tr></thead>';
          }
          out += '<tbody>' + (b.rows || []).map((r) => '<tr>' + r.map((c) => {
            const sp = c && c.colspan > 1 ? ` colspan="${c.colspan}"` : '';
            const al = c && c.align ? ` style="text-align:${c.align}"` : '';
            return `<td${sp}${al}>${renderInline(cellInl(c))}</td>`;
          }).join('') + '</tr>').join('') + '</tbody></table></div>\n';
          break;
        }
      }
    }
    return out;
  }

  MDW.toHtmlFragment = function (blocks) {
    return renderBlocks(blocks);
  };

  MDW.toHtml = function (blocks, opts, meta, autoPrint) {
    opts = Object.assign({}, MDW.DEFAULTS, opts || {});
    meta = meta || {};
    const th = (MDW.THEMES && MDW.THEMES[opts.theme]) || { primary: '1F3864', accent: '2F5597', headerFill: 'D9E2F3', headerText: '1F3864', zebraFill: 'F7F9FC', quoteBg: 'F2F5FA', quoteBorder: '2F5597', codeBg: 'F4F6F9', codeHeaderBg: 'E2E8F0', userBg: 'EEF2FF', userBorder: '4F46E5', thinkBg: 'FFFBEB', thinkBorder: 'D97706', border: 'BFBFBF' };
    const sample = blocks.map((b) => MDW.blockPreviewText ? MDW.blockPreviewText(b) : '').join(' ');
    const isRtl = opts.direction === 'rtl' || (opts.direction === 'auto' && ARABIC.test(sample));
    const dir = isRtl ? 'rtl' : 'ltr';
    const fontStack = `"${opts.faFont}", "Vazirmatn", "Tahoma", "${opts.latinFont}", system-ui, sans-serif`;
    const bodyHtml = renderBlocks(blocks);
    const pageW = opts.pageSize === 'A5' ? '148mm' : opts.orientation === 'landscape' ? '297mm' : '210mm';

    const metaCard = opts.includeMetadataCard ? `
      <header class="meta-card">
        <div class="meta-title">${esc(meta.title || 'AI Chat Export')}</div>
        <div class="meta-row">
          <span>${esc(meta.platform || 'AI')}</span>
          <span>•</span>
          <span>${esc(meta.date || '')}</span>
          ${meta.url ? `<span>•</span><a href="${esc(meta.url)}" target="_blank">${isRtl ? 'لینک گفتگو' : 'Source Link'}</a>` : ''}
        </div>
      </header>` : '';

    return `<!doctype html>
<html lang="${isRtl ? 'fa' : 'en'}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(meta.title || 'Mahdi Ramazanian AI Chat Export')}</title>
<style>
  :root{--primary:#${th.primary};--accent:#${th.accent};--bg:#ffffff;--fg:#1e293b;--muted:#64748b;--card:#f8fafc;--border:#${th.border};--th-bg:#${th.headerFill};--th-fg:#${th.headerText};--zebra:#${th.zebraFill};--code-bg:#${th.codeBg};--code-hdr:#${th.codeHeaderBg};--quote-bg:#${th.quoteBg};--quote-bdr:#${th.quoteBorder};}
  body.dark{--bg:#0f172a;--fg:#e2e8f0;--muted:#94a3b8;--card:#1e293b;--border:#334155;--th-bg:#1e3a5f;--th-fg:#e2e8f0;--zebra:#162033;--code-bg:#0b1120;--code-hdr:#1e293b;--quote-bg:#172554;--quote-bdr:#38bdf8;}
  *{box-sizing:border-box}
  body{margin:0;padding:28px 18px;background:var(--bg);color:var(--fg);font-family:${fontStack};font-size:${opts.faSize || 14}pt;line-height:${opts.lineSpacing || 1.45};transition:background .2s,color .2s}
  .page{max-width:860px;margin:0 auto}
  .toolbar{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;padding:10px 14px;border-radius:12px;background:var(--card);border:1px solid var(--border);font-size:13px}
  .toolbar button{cursor:pointer;padding:6px 12px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--fg);font:inherit;margin-inline-start:6px}
  .toolbar button.pri{background:var(--accent);color:#fff;border-color:var(--accent)}
  .meta-card{padding:16px 20px;border-radius:12px;background:var(--card);border-inline-start:4px solid var(--accent);margin-bottom:22px}
  .meta-title{font-size:1.35em;font-weight:700;color:var(--primary);margin-bottom:6px}
  body.dark .meta-title{color:#93c5fd}
  .meta-row{font-size:12px;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap}
  h1,h2,h3,h4{color:var(--primary);margin:1.2em 0 .5em;page-break-after:avoid}
  body.dark h1,body.dark h2,body.dark h3{color:#93c5fd}
  p{margin:.55em 0}
  a{color:var(--accent)}
  .code-wrap{margin:14px 0;border-radius:10px;overflow:hidden;border:1px solid var(--border);break-inside:avoid}
  .code-hdr{background:var(--code-hdr);padding:5px 12px;font:600 12px Consolas,monospace;text-transform:uppercase;color:var(--fg)}
  pre{margin:0;padding:12px 14px;background:var(--code-bg);overflow-x:auto;font:12.5px/1.5 "${opts.codeFont || 'Consolas'}",monospace}
  code{background:var(--code-bg);padding:2px 5px;border-radius:4px;font-family:"${opts.codeFont || 'Consolas'}",monospace;font-size:.88em}
  pre code{background:none;padding:0}
  .math-inline{font-family:"Cambria Math","Times New Roman",serif;background:var(--card);padding:1px 5px;border-radius:4px;border:1px solid var(--border);font-size:.92em}
  .math-block{font-family:"Cambria Math","Times New Roman",serif;text-align:center;padding:12px;margin:14px 0;background:var(--card);border-radius:8px;border:1px solid var(--border);overflow-x:auto;break-inside:avoid}
  blockquote{margin:14px 0;padding:10px 16px;background:var(--quote-bg);border-inline-start:4px solid var(--quote-bdr);border-radius:6px}
  .thinking-box{margin:12px 0;padding:10px 14px;background:#${th.thinkBg};border:1px solid #${th.thinkBorder};border-radius:8px;font-size:.9em}
  body.dark .thinking-box{background:#29200e;color:#fde68a}
  .role-badge{display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;margin:18px 0 6px}
  .role-user{background:#${th.userBg};color:#${th.userBorder};border:1px solid #${th.userBorder}}
  .role-ai{background:var(--th-bg);color:var(--th-fg);border:1px solid var(--accent)}
  .tbl-wrap{overflow-x:auto;margin:14px 0;break-inside:avoid}
  table{width:100%;border-collapse:collapse;font-size:.92em}
  th,td{border:1px solid var(--border);padding:8px 10px}
  th{background:var(--th-bg);color:var(--th-fg);font-weight:700}
  tbody tr:nth-child(even){background:var(--zebra)}
  figure{text-align:center;margin:16px 0;break-inside:avoid}
  figure img{max-width:100%;height:auto;border-radius:8px;border:1px solid var(--border)}
  figcaption{font-size:12px;color:var(--muted);margin-top:6px}
  footer{margin-top:34px;padding-top:12px;border-top:1px solid var(--border);font-size:11px;color:var(--muted);text-align:center}
  @page{size:${opts.pageSize || 'A4'} ${opts.orientation || 'portrait'};margin:${opts.margins === 'narrow' ? '12mm' : opts.margins === 'wide' ? '28mm' : '20mm'}}
  @media print{
    body{padding:0;background:#fff !important;color:#000 !important}
    .toolbar{display:none !important}
    .page{max-width:${pageW}}
    a{text-decoration:none;color:inherit}
  }
</style>
</head>
<body>
<div class="page">
  <div class="toolbar">
    <span><b>Mahdi Ramazanian</b> AI Chat Exporter Pro</span>
    <div>
      <button onclick="document.body.classList.toggle('dark')">🌓 ${isRtl ? 'تم روشن/تاریک' : 'Dark/Light'}</button>
      <button class="pri" onclick="window.print()">🖨 ${isRtl ? 'چاپ / ذخیره PDF' : 'Print / Save PDF'}</button>
    </div>
  </div>
  ${metaCard}
  <main>${bodyHtml}</main>
  <footer>Exported with Mahdi Ramazanian AI Chat Exporter Pro v2.0.0</footer>
</div>
${autoPrint ? '<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),350));</script>' : ''}
</body>
</html>`;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
