/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Upgraded DOM → AST extractor with MathJax/KaTeX/Gemini math, Thinking blocks,
 * table colspan/alignment, sub/sup/mark/u formatting, smart UI clutter cleaning & AST stats.
 */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'BUTTON', 'SVG', 'NOSCRIPT', 'MAT-ICON', 'TEMPLATE', 'INPUT', 'TEXTAREA', 'SELECT', 'AUDIO', 'VIDEO']);
  const SKIP_SEL = [
    '[data-mdw]', '[data-mahdi]', '.sr-only', '.code-block-decoration',
    'message-actions', 'sources-carousel-inline', 'source-inline-chip',
    '[data-testid*="citation"]', '[data-testid="copy-turn-action-button"]',
    '.ts-button-container', '.response-footer', '.table-footer', '.copy-button',
    '[role="toolbar"]', '.mahdi-tbl-bar', 'mat-ripple', '.visually-hidden',
  ].join(',');

  const THINKING_SEL = [
    'model-thoughts', '.thoughts-container', '.thought-process',
    '[data-testid="thinking-block"]', '[data-testid="reasoning-block"]',
    '.thinking-content', '.reasoning-content',
  ].join(',');

  const INLINE_FMT = {
    STRONG: { bold: true }, B: { bold: true },
    EM: { italic: true }, I: { italic: true },
    DEL: { strike: true }, S: { strike: true }, STRIKE: { strike: true },
    U: { underline: true }, INS: { underline: true },
    MARK: { highlight: true },
    SUB: { sub: true }, SUP: { sup: true },
  };

  function mathOf(el) {
    const cl = el.classList;
    if (el.hasAttribute && el.hasAttribute('data-math')) {
      return { tex: el.getAttribute('data-math'), display: cl.contains('math-block') || el.tagName === 'DIV' };
    }
    if (cl.contains('katex-display')) {
      const a = el.querySelector('annotation[encoding="application/x-tex"]');
      return { tex: a ? a.textContent : (el.querySelector('.katex-mathml') || el).textContent, display: true };
    }
    if (cl.contains('katex')) {
      const a = el.querySelector('annotation[encoding="application/x-tex"]');
      return { tex: a ? a.textContent : (el.querySelector('.katex-mathml') || el).textContent, display: false };
    }
    if (el.tagName === 'MJX-CONTAINER') {
      const a = el.querySelector('annotation[encoding="application/x-tex"]') || el.querySelector('mjx-assistive-mml annotation');
      const tex = a ? a.textContent : (el.getAttribute('aria-label') || el.textContent || '');
      if (tex.trim()) return { tex, display: el.getAttribute('display') === 'true' || cl.contains('MathJax_Display') };
    }
    if (el.tagName === 'MATH') {
      const a = el.querySelector('annotation[encoding="application/x-tex"]');
      if (a) return { tex: a.textContent, display: el.getAttribute('display') === 'block' };
    }
    return null;
  }

  const PUNCT = '.،؛:!؟?,;…';
  const PUNCT_RE = new RegExp('^[' + PUNCT.replace(/[\\\]\[-]/g, '\\$&') + ']+$');

  function isWidget(el) {
    const comp = el.getAttribute && el.getAttribute('data-d-component');
    if (comp && /^(box|card|chart|graph|diagram|progress|widget)$/.test(comp)) {
      if (el.hasAttribute('data-d-image-frame') || el.querySelector('[data-d-image-frame]')) return false;
      const boxes = el.querySelectorAll('[data-d-component="box"]').length;
      return boxes >= 3 || !!el.querySelector('canvas,progress,meter,[role="progressbar"]');
    }
    return false;
  }

  function isVisualTag(el) {
    const t = el.tagName;
    if (t !== 'CANVAS' && t !== 'svg' && t !== 'SVG') return false;
    if (el.closest('.katex, [data-math], mjx-container, button, [data-mahdi]')) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 140 && r.height >= 90;
  }

  function isThinkingBlock(el) {
    try {
      if (el.matches && el.matches(THINKING_SEL)) return true;
      if (el.tagName === 'DETAILS') {
        const sum = el.querySelector('summary');
        const txt = (sum ? sum.textContent : '').trim().toLowerCase();
        if (/^(thought|thinking|reasoning|chain of thought|فرآیند فکر|اندیشه|استدلال)/i.test(txt)) return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  function fixPunct(inl) {
    for (let i = 0; i < inl.length; i++) {
      const c = inl[i];
      if (c.t === 'text' && !c.code) {
        c.s = c.s.replace(new RegExp('[ \\u00A0\\t]+([' + PUNCT.replace(/[\\\]\[-]/g, '\\$&') + '])', 'g'), '$1');
      }
      if (i > 0 && c.t === 'text' && !c.code && c.s && PUNCT.indexOf(c.s[0]) >= 0) {
        const p = inl[i - 1];
        if (p.t === 'br') { inl.splice(i - 1, 1); i--; }
        else if (p.t === 'text' && !p.code) p.s = p.s.replace(/\s+$/, '');
      }
    }
  }

  function sameFmt(a, b) {
    return !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.strike === !!b.strike &&
      !!a.underline === !!b.underline && !!a.highlight === !!b.highlight &&
      !!a.sub === !!b.sub && !!a.sup === !!b.sup &&
      !!a.code === !!b.code && (a.href || '') === (b.href || '');
  }

  function pushText(inl, s, fmt) {
    if (!fmt.code) s = s.replace(/[ \t\r\n\f]+/g, ' ');
    if (!s) return;
    const last = inl[inl.length - 1];
    if (last && last.t === 'text' && sameFmt(last, fmt)) last.s += s;
    else {
      inl.push({
        t: 'text', s,
        bold: !!fmt.bold, italic: !!fmt.italic, strike: !!fmt.strike,
        underline: !!fmt.underline, highlight: !!fmt.highlight,
        sub: !!fmt.sub, sup: !!fmt.sup, code: !!fmt.code, href: fmt.href,
      });
    }
  }

  function trimInline(inl) {
    for (let i = 1; i < inl.length; i++) {
      const p = inl[i - 1], c = inl[i];
      if (p.t === 'text' && c.t === 'text' && /\s$/.test(p.s) && /^\s/.test(c.s) && !p.code && !c.code) {
        c.s = c.s.replace(/^\s+/, '');
      }
    }
    while (inl.length && inl[0].t === 'text' && !inl[0].code) {
      inl[0].s = inl[0].s.replace(/^\s+/, '');
      if (inl[0].s) break;
      inl.shift();
    }
    while (inl.length) {
      const l = inl[inl.length - 1];
      if (l.t === 'br') { inl.pop(); continue; }
      if (l.t === 'text' && !l.code) {
        l.s = l.s.replace(/\s+$/, '');
        if (!l.s) { inl.pop(); continue; }
      }
      break;
    }
  }

  function flatten(blocks) {
    const out = [];
    blocks.forEach((b, i) => {
      if (i && out.length) out.push({ t: 'br' });
      if (b.inl) out.push(...b.inl);
      else if (b.t === 'math') out.push({ t: 'math', tex: b.tex });
      else if (b.t === 'code') out.push({ t: 'text', s: b.text, code: true });
      else if (b.t === 'img') { if (b.alt) out.push({ t: 'text', s: '[' + b.alt + ']' }); }
      else if (b.items) {
        b.items.forEach((it, j) => {
          if (j) out.push({ t: 'br' });
          out.push({ t: 'text', s: (b.t === 'ul' ? '• ' : (j + 1) + '. ') });
          out.push(...flatten(it));
        });
      } else if (b.blocks) out.push(...flatten(b.blocks));
    });
    return out;
  }

  function cellAlign(td) {
    const attr = (td.getAttribute('align') || '').toLowerCase();
    if (attr === 'left' || attr === 'right' || attr === 'center') return attr;
    try {
      const st = td.style && td.style.textAlign;
      if (st === 'left' || st === 'right' || st === 'center') return st;
    } catch (e) { /* ignore */ }
    return null;
  }

  function cleanCodeText(el) {
    // Clone to remove any embedded copy buttons or language headers accidentally inside <pre>
    const clone = el.cloneNode(true);
    clone.querySelectorAll('button, [role="button"], .copy-button, [data-mahdi]').forEach((n) => n.remove());
    return (clone.textContent || '').replace(/^\n/, '').replace(/\n$/, '');
  }

  function detectCodeLang(preEl, codeEl) {
    const cls = ((codeEl && codeEl.className) || '') + ' ' + (preEl.className || '');
    const m = /(?:language-|lang-)([\w+#.-]+)/i.exec(cls);
    if (m) return m[1].toLowerCase();
    const cb = preEl.closest('code-block, .code-block, [class*="code-block"]');
    if (cb) {
      const hdr = cb.querySelector('.code-block-decoration span, [class*="header"] span, [class*="lang"]');
      if (hdr) {
        const txt = hdr.textContent.trim().toLowerCase();
        if (txt && txt.length <= 20 && !/copy|کپی/.test(txt)) return txt;
      }
    }
    // ChatGPT modern code header sibling
    const prev = preEl.previousElementSibling;
    if (prev && prev.textContent && prev.textContent.trim().length < 30) {
      const firstWord = prev.textContent.trim().split(/\s+/)[0].toLowerCase();
      if (/^[a-z0-9+#.-]{1,16}$/.test(firstWord) && firstWord !== 'copy') return firstWord;
    }
    return '';
  }

  function convert(parent, opts) {
    opts = opts || {};
    const thinkingMode = opts.thinkingMode || 'hide';
    const blocks = [];
    let inl = [];

    const flush = () => {
      trimInline(inl);
      fixPunct(inl);
      if (inl.length) {
        const only = inl.length === 1 && inl[0].t === 'text' && PUNCT_RE.test(inl[0].s.trim());
        const prev = blocks[blocks.length - 1];
        if (only && prev && prev.t === 'p') pushText(prev.inl, inl[0].s.trim(), {});
        else blocks.push({ t: 'p', inl });
      }
      inl = [];
    };

    function walk(n, fmt) {
      if (n.nodeType === 3) { pushText(inl, n.nodeValue, fmt); return; }
      if (n.nodeType !== 1) return;
      const el = n;

      // Thinking / reasoning blocks
      if (isThinkingBlock(el)) {
        if (thinkingMode === 'hide') return;
        flush();
        const inner = convert(el, Object.assign({}, opts, { thinkingMode: 'plain' }));
        if (inner.length) {
          if (thinkingMode === 'box') blocks.push({ t: 'thinking', blocks: inner });
          else blocks.push(...inner);
        }
        return;
      }

      const m = mathOf(el);
      if (m) {
        if (m.display) { flush(); blocks.push({ t: 'math', tex: m.tex }); }
        else inl.push({ t: 'math', tex: m.tex });
        return;
      }
      if (isVisualTag(el)) { flush(); blocks.push({ t: 'img', el, alt: '', widget: true }); return; }
      if (SKIP_TAGS.has(el.tagName) || el.getAttribute('aria-hidden') === 'true' || el.hidden) return;
      try { if (el.matches && el.matches(SKIP_SEL)) return; } catch (e) { /* ignore */ }
      if (isWidget(el)) { flush(); blocks.push({ t: 'img', el, alt: '', widget: true }); return; }

      const tag = el.tagName;
      if (/^H[1-6]$/.test(tag)) {
        flush();
        const sub = convert(el, opts);
        const inl2 = flatten(sub);
        trimInline(inl2);
        if (inl2.length) blocks.push({ t: 'h', level: +tag[1], inl: inl2 });
        return;
      }

      switch (tag) {
        case 'BR': inl.push({ t: 'br' }); return;
        case 'HR': flush(); blocks.push({ t: 'hr' }); return;
        case 'IMG': {
          const src = el.currentSrc || el.src || el.getAttribute('data-src') || '';
          if (!src || /^data:image\/svg/i.test(src)) return;
          if (el.complete && el.naturalWidth && (el.naturalWidth < 64 || el.naturalHeight < 64)) return;
          flush();
          blocks.push({ t: 'img', src, alt: el.getAttribute('alt') || '' });
          return;
        }
        case 'PRE': {
          flush();
          const code = el.querySelector('code') || el;
          const lang = detectCodeLang(el, code);
          const text = cleanCodeText(code);
          if (text) blocks.push({ t: 'code', lang, text });
          return;
        }
        case 'UL': case 'OL': {
          const lis = Array.from(el.children).filter((c) => c.tagName === 'LI');
          if (lis.length) {
            flush();
            blocks.push({
              t: tag === 'UL' ? 'ul' : 'ol',
              start: parseInt(el.getAttribute('start') || '1', 10) || 1,
              items: lis.map((li) => convert(li, opts)),
            });
            return;
          }
          break;
        }
        case 'TABLE': {
          flush();
          const t = extractTable(el, opts);
          if (t) blocks.push(t);
          return;
        }
        case 'BLOCKQUOTE': {
          flush();
          const inner = convert(el, opts);
          if (inner.length) blocks.push({ t: 'quote', blocks: inner });
          return;
        }
        case 'A': {
          const f = Object.assign({}, fmt, { href: el.getAttribute('href') || undefined });
          if (f.href && !/^(https?:|mailto:)/i.test(f.href)) f.href = undefined;
          el.childNodes.forEach((c) => walk(c, f));
          return;
        }
        case 'CODE': case 'KBD': case 'SAMP': {
          const f = Object.assign({}, fmt, { code: true });
          el.childNodes.forEach((c) => walk(c, f));
          return;
        }
      }

      if (INLINE_FMT[tag]) {
        const f = Object.assign({}, fmt, INLINE_FMT[tag]);
        el.childNodes.forEach((c) => walk(c, f));
        return;
      }

      const display = (el.ownerDocument.defaultView && tag.indexOf('-') < 0) ? '' : 'block';
      const isBlock = /^(P|DIV|SECTION|ARTICLE|MAIN|FIGURE|FIGCAPTION|DETAILS|SUMMARY|LI|DL|DT|DD|HEADER|FOOTER|ASIDE|NAV)$/.test(tag) || display === 'block';
      if (isBlock) flush();
      el.childNodes.forEach((c) => walk(c, fmt));
      if (isBlock) flush();
    }

    parent.childNodes.forEach((c) => walk(c, {}));
    flush();
    return blocks;
  }

  function extractTable(el, opts) {
    const rows = Array.from(el.querySelectorAll('tr')).filter((tr) => tr.closest('table') === el);
    if (!rows.length) return null;
    const grid = rows.map((tr) => {
      const cells = [];
      Array.from(tr.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH').forEach((c) => {
        const inl = flatten(convert(c, opts));
        trimInline(inl);
        const span = Math.max(1, parseInt(c.getAttribute('colspan') || '1', 10) || 1);
        cells.push({ inl, colspan: span, align: cellAlign(c) });
      });
      return cells;
    });
    const hasHead = !!el.querySelector('thead') || !!rows[0].querySelector('th');
    return { t: 'table', head: hasHead ? grid[0] : null, rows: hasHead ? grid.slice(1) : grid };
  }

  MDW.extract = function (rootEl, opts) {
    return convert(rootEl, opts || {});
  };

  MDW.extractTable = function (tableEl, opts) {
    return extractTable(tableEl, opts || {});
  };

  MDW.inlineToPlain = function (inl) {
    return (inl || []).map((n) => (n.t === 'text' ? n.s : n.t === 'math' ? n.tex : n.t === 'br' ? ' ' : '')).join('');
  };

  MDW.titleOf = function (blocks) {
    for (const b of blocks || []) {
      if (b.t === 'h' && b.inl) {
        const t = MDW.inlineToPlain(b.inl).trim();
        if (t) return t.slice(0, 60);
      }
    }
    for (const b of blocks || []) {
      if (b.inl) {
        const t = MDW.inlineToPlain(b.inl).trim();
        if (t) return t.slice(0, 60);
      }
    }
    return 'chat';
  };

  MDW.blockPreviewText = function (b) {
    if (!b) return '';
    if (b.inl) return MDW.inlineToPlain(b.inl).trim();
    if (b.t === 'math') return '∑ ' + (b.tex || '').trim();
    if (b.t === 'code') return `[Code${b.lang ? ': ' + b.lang : ''}] ` + (b.text || '').split('\n')[0];
    if (b.t === 'table') return `[Table: ${(b.rows ? b.rows.length : 0) + (b.head ? 1 : 0)} rows]`;
    if (b.t === 'img') return `[Image${b.alt ? ': ' + b.alt : ''}]`;
    if (b.t === 'ul' || b.t === 'ol') return `[List: ${b.items ? b.items.length : 0} items] ` + (b.items && b.items[0] ? MDW.blockPreviewText(b.items[0][0]) : '');
    if (b.t === 'quote') return '> ' + (b.blocks && b.blocks[0] ? MDW.blockPreviewText(b.blocks[0]) : '');
    if (b.t === 'thinking') return '[Thinking] ' + (b.blocks && b.blocks[0] ? MDW.blockPreviewText(b.blocks[0]) : '');
    if (b.t === 'role') return `[${b.role === 'user' ? 'User' : 'AI'}]`;
    if (b.t === 'hr') return '──────────';
    return '';
  };

  MDW.astStats = function (blocks) {
    const st = { words: 0, math: 0, tables: 0, images: 0, codes: 0 };
    const scanInl = (inl) => {
      for (const n of inl || []) {
        if (n.t === 'math') st.math++;
        else if (n.t === 'text' && n.s) {
          const w = n.s.trim().split(/\s+/).filter(Boolean).length;
          st.words += w;
        }
      }
    };
    const walk = (bl) => {
      for (const b of bl || []) {
        if (b.t === 'math') st.math++;
        else if (b.t === 'table') {
          st.tables++;
          [b.head, ...(b.rows || [])].filter(Boolean).forEach((r) => r.forEach((c) => scanInl(c.inl || c)));
        } else if (b.t === 'img') st.images++;
        else if (b.t === 'code') st.codes++;
        else if (b.inl) scanInl(b.inl);
        else if (b.items) b.items.forEach(walk);
        else if (b.blocks) walk(b.blocks);
      }
    };
    walk(blocks);
    return st;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
