/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Flagship AST → .docx Engine:
 * - 4 curated Document Themes
 * - Full Page Setup (A4/A5/Letter, Portrait/Landscape, Margins, Line Spacing)
 * - Native Header, Footer & Dynamic PAGE/NUMPAGES fields + Optional Cover Page + Metadata Card
 * - Multi-language Syntax Highlighting for Code Blocks with Language Header Bar
 * - Professional Tables (Zebra striping, Colspan gridSpan, cell alignment, repeating header)
 * - Native Word OMML equations, Persian RTL/LTR mixed runs, Sub/Sup/Underline/Highlight
 * - Async Deflate-raw compression via MDW.zipAsync
 */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
  const esc = (s) => String(s).replace(BAD, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const W1 = "(?=[0-9]*[A-Za-z\\u00C0-\\u024F])[A-Za-z0-9\\u00C0-\\u024F]+(?:[.'’_\\-+/#&][A-Za-z0-9\\u00C0-\\u024F]+)*";
  const LATIN_PHRASE = new RegExp('(' + W1 + '(?:[ \\u00A0]+' + W1 + ')*)', 'g');

  /* Lightweight Multi-Language Syntax Highlighter for Word Runs */
  const CODE_KW = new Set((
    'def class return import from as if elif else for while try except finally with yield lambda pass break continue ' +
    'async await True False None and or not in is global nonlocal assert raise del ' +
    'function const let var new this super extends implements interface type enum export default switch case throw catch typeof instanceof void null undefined ' +
    'int float double char bool boolean string auto struct union typedef sizeof static extern volatile unsigned signed long short template namespace using public private protected virtual override final ' +
    'SELECT FROM WHERE INSERT INTO UPDATE DELETE CREATE TABLE DROP ALTER JOIN LEFT RIGHT INNER OUTER GROUP ORDER BY HAVING LIMIT DISTINCT VALUES SET AS ON ' +
    'function end elseif endfunction endwhile endfor otherwise clear clc disp plot'
  ).split(' '));

  function highlightLine(line, enabled) {
    if (!enabled) return `<w:r><w:t xml:space="preserve">${esc(line)}</w:t></w:r>`;
    const tokens = [];
    // Matches comments (//, #, --), strings, numbers, identifiers, or other chars
    const re = /(\/\/.*$|#.*$|--\s.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|([^\s"'\w/\#-]+|\s+|.)/g;
    let m;
    while ((m = re.exec(line))) {
      let color = null, bold = false, italic = false;
      if (m[1]) { color = '6A737D'; italic = true; }        // Comment
      else if (m[2]) { color = '032F62'; }                  // String
      else if (m[3]) { color = '005CC5'; }                  // Number
      else if (m[4]) {
        if (CODE_KW.has(m[4])) { color = 'D73A49'; bold = true; } // Keyword
        else if (/^[A-Z][A-Za-z0-9_]*$/.test(m[4])) { color = '6F42C1'; } // Type/Class
      }
      const txt = m[0];
      const prev = tokens[tokens.length - 1];
      if (prev && prev.color === color && prev.bold === bold && prev.italic === italic) {
        prev.txt += txt;
      } else {
        tokens.push({ txt, color, bold, italic });
      }
    }
    return tokens.map((tk) => {
      let rp = '';
      if (tk.bold) rp += '<w:b/>';
      if (tk.italic) rp += '<w:i/>';
      if (tk.color) rp += `<w:color w:val="${tk.color}"/>`;
      return `<w:r>${rp ? `<w:rPr>${rp}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(tk.txt)}</w:t></w:r>`;
    }).join('');
  }

  function stats(text) {
    let ar = 0, la = 0;
    for (const ch of text) {
      if (ARABIC.test(ch)) ar++;
      else if (/[A-Za-z]/.test(ch)) la++;
    }
    return { ar, la };
  }

  function inlText(inl) {
    return (inl || []).map((n) => (n.t === 'text' ? n.s : n.t === 'br' ? ' ' : '')).join('');
  }

  function cellInl(c) { return Array.isArray(c) ? c : (c && c.inl) ? c.inl : []; }

  function blocksText(blocks) {
    let s = '';
    for (const b of blocks || []) {
      if (b.inl) s += inlText(b.inl) + ' ';
      else if (b.t === 'code') s += '';
      else if (b.items) b.items.forEach((it) => (s += blocksText(it) + ' '));
      else if (b.blocks) s += blocksText(b.blocks);
      else if (b.t === 'table') {
        [b.head, ...(b.rows || [])].filter(Boolean).forEach((r) => r.forEach((c) => (s += inlText(cellInl(c)) + ' ')));
      }
    }
    return s;
  }

  function pageGeometry(opts) {
    const sizes = {
      A4: [11906, 16838],
      A5: [8391, 11906],
      Letter: [12240, 15840],
    };
    let [w, h] = sizes[opts.pageSize] || sizes.A4;
    const landscape = opts.orientation === 'landscape';
    if (landscape) [w, h] = [h, w];
    const marMap = { narrow: 720, normal: 1417, wide: 1800 };
    const m = marMap[opts.margins] || 1417;
    const contentWidth = w - 2 * m;
    return { w, h, m, landscape, contentWidth };
  }

  function buildParts(blocks, opts, meta) {
    opts = Object.assign({}, MDW.DEFAULTS || { faFont: 'B Nazanin', latinFont: 'Times New Roman', faSize: 14, latinSize: 12, codeFont: 'Consolas', direction: 'auto' }, opts || {});
    meta = meta || {};
    const th = (MDW.THEMES && MDW.THEMES[opts.theme]) || {
      primary: '1F3864', accent: '2F5597', headerFill: 'D9E2F3', headerText: '1F3864',
      zebraFill: 'F7F9FC', quoteBg: 'F2F5FA', quoteBorder: '2F5597', codeBg: 'F4F6F9',
      codeHeaderBg: 'E2E8F0', userBg: 'EEF2FF', userBorder: '4F46E5', thinkBg: 'FFFBEB',
      thinkBorder: 'D97706', border: 'BFBFBF',
    };
    const FA = opts.faFont, LAT = opts.latinFont, CODEF = opts.codeFont || 'Consolas';
    const pg = pageGeometry(opts);
    const st = stats(blocksText(blocks));
    const docRtl = opts.direction === 'rtl' || (opts.direction === 'auto' && st.ar > 0 && st.ar >= st.la * 0.35);
    const rels = [];
    const nums = [];
    const warnings = [];
    const media = [];

    const paraRtl = (text, fallback) => {
      if (opts.direction === 'rtl') return true;
      if (opts.direction === 'ltr') return false;
      const s = stats(text);
      if (!s.ar && !s.la) return fallback;
      return s.ar > 0 && s.ar >= s.la * 0.35;
    };

    function renderImg(b) {
      if (!b.img) return b.alt ? para([{ t: 'text', s: '[' + b.alt + ']', italic: true }], { rtl: false, jc: 'center' }) : '';
      const n = media.length + 1;
      const name = `image${n}.${b.img.ext}`;
      const rid = 'rIdImg' + n;
      media.push({ name, bytes: b.img.bytes, rid });
      let cx = Math.round(b.img.w * 9525), cy = Math.round(b.img.h * 9525);
      const maxEmuW = Math.round(pg.contentWidth * 635 * 0.96);
      const maxEmuH = Math.round((pg.h - 2 * pg.m) * 635 * 0.80);
      const sc = Math.min(1, maxEmuW / cx, maxEmuH / cy);
      cx = Math.max(9525, Math.round(cx * sc));
      cy = Math.max(9525, Math.round(cy * sc));
      const alt = esc(b.alt || '');
      const draw = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>` +
        `<wp:docPr id="${n}" name="Picture ${n}" descr="${alt}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
        `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="${name}" descr="${alt}"/><pic:cNvPicPr/></pic:nvPicPr>` +
        `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
        `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
      let out = `<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/><w:spacing w:before="100" w:after="60"/></w:pPr>${draw}</w:p>`;
      if (b.alt) {
        out += para([{ t: 'text', s: b.alt, italic: true }], { jc: 'center', spacing: '<w:spacing w:after="140"/>' });
      }
      return out;
    }

    function rPr(f, rtl) {
      let x = '';
      if (f.code) x += '<w:rStyle w:val="InlineCode"/>';
      else if (f.href) x += '<w:rStyle w:val="Hyperlink"/>';
      if (f.bold) x += '<w:b/><w:bCs/>';
      if (f.italic) x += '<w:i/><w:iCs/>';
      if (f.underline) x += '<w:u w:val="single"/>';
      if (f.strike) x += '<w:strike/>';
      if (f.highlight) x += '<w:highlight w:val="yellow"/>';
      if (f.sub) x += '<w:vertAlign w:val="subscript"/>';
      else if (f.sup) x += '<w:vertAlign w:val="superscript"/>';
      if (f.color) x += `<w:color w:val="${f.color}"/>`;
      if (rtl) x += '<w:rtl/><w:lang w:bidi="fa-IR"/>';
      return x ? `<w:rPr>${x}</w:rPr>` : '';
    }

    const tRun = (text, f, rtl) =>
      text === '' ? '' : `<w:r>${rPr(f, rtl)}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;

    function textRuns(s, f, pRtl) {
      if (f.code) return tRun(s, f, false);
      let out = '';
      let last = 0;
      const push = (seg, latin) => {
        if (!seg) return;
        const rtl = latin ? false : pRtl ? true : ARABIC.test(seg);
        out += tRun(seg, f, rtl);
      };
      LATIN_PHRASE.lastIndex = 0;
      let m;
      while ((m = LATIN_PHRASE.exec(s))) {
        push(s.slice(last, m.index), false);
        push(m[0], true);
        last = m.index + m[0].length;
      }
      push(s.slice(last), false);
      return out;
    }

    function mathXml(tex) {
      try {
        const r = MDW.latexToOmml(tex, { latinFont: LAT, faFont: FA });
        if (r.warnings.length) warnings.push(...r.warnings);
        return r.xml;
      } catch (e) {
        warnings.push('math error');
        return '';
      }
    }

    function inlineXml(inl, pRtl, force) {
      let out = '';
      let prevMath = false;
      for (let n of inl || []) {
        if (n.t === 'text' && prevMath && /^[.،؛:!؟?,;…)\]»]/.test(n.s)) {
          n = Object.assign({}, n, { s: '\u2060' + n.s });
        }
        prevMath = n.t === 'math';
        if (n.t === 'text') {
          const f = Object.assign({}, n, force || {});
          const runs = textRuns(n.s, f, pRtl);
          if (n.href) {
            const id = 'rIdL' + (rels.length + 1);
            rels.push({ id, href: n.href });
            out += `<w:hyperlink r:id="${id}" w:history="1">${runs}</w:hyperlink>`;
          } else out += runs;
        } else if (n.t === 'br') out += '<w:r><w:br/></w:r>';
        else if (n.t === 'math') {
          const x = mathXml(n.tex);
          out += x || tRun('$' + n.tex + '$', { code: true }, false);
        }
      }
      return out;
    }

    function pPr(o) {
      let x = '';
      if (o.style) x += `<w:pStyle w:val="${o.style}"/>`;
      if (o.keepNext) x += '<w:keepNext/>';
      if (o.num) x += `<w:numPr><w:ilvl w:val="${o.num.lvl}"/><w:numId w:val="${o.num.id}"/></w:numPr>`;
      if (o.bdr) x += o.bdr;
      if (o.shd) x += o.shd;
      if (o.rtl) x += '<w:bidi/>';
      else if (docRtl || o.forceLtr) x += '<w:bidi w:val="0"/>';
      if (o.spacing) x += o.spacing;
      if (o.ind) x += o.ind;
      if (o.jc) x += `<w:jc w:val="${o.jc}"/>`;
      return x ? `<w:pPr>${x}</w:pPr>` : '';
    }

    function para(inl, o) {
      o = o || {};
      const text = inlText(inl);
      const rtl = o.rtl != null ? o.rtl : paraRtl(text, o.fallback != null ? o.fallback : docRtl);
      return `<w:p>${pPr(Object.assign({}, o, { rtl }))}${inlineXml(inl, rtl, o.force)}</w:p>`;
    }

    function renderBoxedBlocks(innerBlocks, bgHex, borderHex, titleText) {
      const bSide = docRtl ? 'right' : 'left';
      const inner = renderBlocks(innerBlocks, {});
      let titleP = '';
      if (titleText) {
        titleP = para([{ t: 'text', s: titleText, bold: true, color: borderHex }], {
          rtl: docRtl, spacing: '<w:spacing w:before="40" w:after="60"/>',
        });
      }
      return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${docRtl ? '<w:bidiVisual/>' : ''}` +
        `<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="${th.border}"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="${th.border}"/>` +
        `<w:${bSide} w:val="single" w:sz="18" w:space="0" w:color="${borderHex}"/><w:${docRtl ? 'left' : 'right'} w:val="single" w:sz="4" w:space="0" w:color="${th.border}"/></w:tblBorders>` +
        `<w:tblCellMar><w:top w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:left w:w="160" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
        `<w:tblGrid><w:gridCol w:w="${pg.contentWidth}"/></w:tblGrid>` +
        `<w:tr><w:tc><w:tcPr><w:tcW w:w="${pg.contentWidth}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${bgHex}"/></w:tcPr>` +
        `${titleP}${inner || '<w:p/>'}</w:tc></w:tr></w:tbl>` +
        `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr></w:p>`;
    }

    function renderCodeBlock(b) {
      const lines = String(b.text || '').replace(/\t/g, '    ').split('\n');
      const langLabel = (b.lang || 'CODE').toUpperCase();
      const hdrRow = `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${pg.contentWidth}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${th.codeHeaderBg}"/></w:tcPr>` +
        `<w:p><w:pPr><w:bidi w:val="0"/><w:jc w:val="left"/><w:spacing w:before="20" w:after="20"/></w:pPr>` +
        `<w:r><w:rPr><w:rFonts w:ascii="${esc(CODEF)}" w:hAnsi="${esc(CODEF)}"/><w:b/><w:sz w:val="17"/><w:color w:val="${th.primary}"/></w:rPr><w:t>${esc(langLabel)}</w:t></w:r></w:p></w:tc></w:tr>`;
      const codePs = lines.map((ln) =>
        `<w:p><w:pPr><w:pStyle w:val="Code"/><w:bidi w:val="0"/><w:jc w:val="left"/></w:pPr>${highlightLine(ln, opts.syntaxHighlight !== false)}</w:p>`
      ).join('');
      const bodyRow = `<w:tr><w:tc><w:tcPr><w:tcW w:w="${pg.contentWidth}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${th.codeBg}"/></w:tcPr>${codePs}</w:tc></w:tr>`;
      return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>` +
        `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="${th.border}"/>`).join('')}</w:tblBorders>` +
        `<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
        `<w:tblGrid><w:gridCol w:w="${pg.contentWidth}"/></w:tblGrid>${hdrRow}${bodyRow}</w:tbl>` +
        `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr></w:p>`;
    }

    function renderBlocks(bl, ctx) {
      let out = '';
      for (const b of bl || []) out += renderBlock(b, ctx || {});
      return out;
    }

    function renderBlock(b, ctx) {
      switch (b.t) {
        case 'p':
          return para(b.inl, ctx.quote ? { style: 'Quote' } : {});
        case 'h':
          return para(b.inl, { style: 'Heading' + Math.min(6, Math.max(1, b.level || 1)), keepNext: true });
        case 'math': {
          const x = mathXml(b.tex);
          if (!x) return para([{ t: 'text', s: b.tex, code: true }], { rtl: false, forceLtr: true });
          return `<w:p>${pPr({ rtl: docRtl, jc: 'center', spacing: '<w:spacing w:before="80" w:after="100"/>' })}<m:oMathPara><m:oMathParaPr><m:jc m:val="center"/></m:oMathParaPr>${x}</m:oMathPara></w:p>`;
        }
        case 'code':
          return renderCodeBlock(b);
        case 'img':
          return renderImg(b);
        case 'hr':
          return `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="${th.border}"/></w:pBdr><w:spacing w:after="120"/></w:pPr></w:p>`;
        case 'quote':
          return renderBoxedBlocks(b.blocks, th.quoteBg, th.quoteBorder, '');
        case 'thinking':
          return renderBoxedBlocks(b.blocks, th.thinkBg, th.thinkBorder, docRtl ? 'فرآیند استدلال مدل (Thinking)' : 'Model Reasoning (Thinking)');
        case 'role': {
          const isU = b.role === 'user';
          const bg = isU ? th.userBg : th.headerFill;
          const bdr = isU ? th.userBorder : th.accent;
          const bSide = docRtl ? 'right' : 'left';
          return para([{ t: 'text', s: b.label || (isU ? 'User' : 'AI'), bold: true, color: bdr }], {
            rtl: docRtl, keepNext: true,
            shd: `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>`,
            bdr: `<w:pBdr><w:${bSide} w:val="single" w:sz="18" w:space="6" w:color="${bdr}"/></w:pBdr>`,
            spacing: '<w:spacing w:before="200" w:after="100"/>',
          });
        }
        case 'ul':
        case 'ol':
          return renderList(b, 0);
        case 'table':
          return renderTable(b);
        default:
          return '';
      }
    }

    function renderList(list, lvl) {
      let numId = 1;
      if (list.t === 'ol') {
        nums.push({ start: list.start || 1, lvl: Math.min(lvl, 8) });
        numId = nums.length + 1;
      }
      let out = '';
      for (const item of list.items) {
        let first = true;
        for (const blk of item) {
          if (first && blk.t === 'p') {
            out += para(blk.inl, { style: 'ListParagraph', num: { id: numId, lvl: Math.min(lvl, 8) } });
          } else if (blk.t === 'ul' || blk.t === 'ol') {
            out += renderList(blk, lvl + 1);
          } else if (first && blk.t !== 'p') {
            out += `<w:p>${pPr({ style: 'ListParagraph', num: { id: numId, lvl: Math.min(lvl, 8) }, rtl: docRtl })}</w:p>` + renderBlock(blk, {});
          } else {
            out += renderBlock(blk, {});
          }
          first = false;
        }
        if (!item.length) out += `<w:p>${pPr({ style: 'ListParagraph', num: { id: numId, lvl: Math.min(lvl, 8) }, rtl: docRtl })}</w:p>`;
      }
      return out;
    }

    function renderTable(tb) {
      const all = [tb.head, ...(tb.rows || [])].filter(Boolean);
      const ncols = Math.max(1, ...all.map((r) => r.reduce((a, c) => a + ((c && c.colspan) || 1), 0)));
      const tstat = stats(all.map((r) => r.map((c) => inlText(cellInl(c))).join(' ')).join(' '));
      const tRtl = opts.direction === 'rtl' || (opts.direction === 'auto' && (tstat.ar > 0 ? tstat.ar >= tstat.la * 0.35 : docRtl));
      const total = pg.contentWidth;
      const weights = Array.from({ length: ncols }, () => 4);
      for (const r of all) {
        let ci = 0;
        for (const c of r) {
          const span = (c && c.colspan) || 1;
          const len = Math.min(36, inlText(cellInl(c)).length);
          if (span === 1 && ci < ncols) weights[ci] = Math.max(weights[ci], len);
          ci += span;
        }
      }
      const wsum = weights.reduce((a, b) => a + b, 0);
      const widths = weights.map((w) => Math.max(600, Math.round((total * w) / wsum)));

      let x = '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/>' + (tRtl ? '<w:bidiVisual/>' : '') +
        '<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' +
        ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="${th.border}"/>`).join('') +
        '</w:tblBorders><w:tblLayout w:type="autofit"/><w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar>' +
        '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>';
      x += '<w:tblGrid>' + widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('') + '</w:tblGrid>';

      all.forEach((row, ri) => {
        const isHead = !!tb.head && ri === 0;
        const isZebra = !isHead && opts.zebraTables !== false && (ri % 2 === 0);
        x += '<w:tr><w:trPr><w:cantSplit/>' + (isHead ? '<w:tblHeader/>' : '') + '</w:trPr>';
        let ci = 0;
        for (const c of row) {
          if (ci >= ncols) break;
          const span = Math.min(ncols - ci, (c && c.colspan) || 1);
          let cellW = 0;
          for (let k = 0; k < span; k++) cellW += widths[ci + k] || 600;
          const fill = isHead ? th.headerFill : (isZebra ? th.zebraFill : '');
          x += `<w:tc><w:tcPr><w:tcW w:w="${cellW}" w:type="dxa"/>` +
            (span > 1 ? `<w:gridSpan w:val="${span}"/>` : '') +
            (fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : '') +
            '<w:vAlign w:val="center"/></w:tcPr>';
          const jc = (c && c.align) ? c.align : (isHead ? 'center' : undefined);
          x += para(cellInl(c), {
            style: 'TableText',
            fallback: tRtl,
            force: isHead ? { bold: true, color: th.headerText } : null,
            jc,
          });
          x += '</w:tc>';
          ci += span;
        }
        while (ci < ncols) {
          x += `<w:tc><w:tcPr><w:tcW w:w="${widths[ci]}" w:type="dxa"/></w:tcPr><w:p/></w:tc>`;
          ci++;
        }
        x += '</w:tr>';
      });
      x += '</w:tbl><w:p><w:pPr><w:spacing w:after="80"/></w:pPr></w:p>';
      return x;
    }

    /* Optional Cover Page & Metadata Card */
    let preambleBody = '';
    if (opts.includeCoverPage) {
      preambleBody +=
        `<w:p><w:pPr><w:spacing w:before="2400" w:after="240"/><w:jc w:val="center"/>${docRtl ? '<w:bidi/>' : ''}</w:pPr>` +
        `<w:r><w:rPr><w:b/><w:bCs/><w:color w:val="${th.primary}"/><w:sz w:val="52"/><w:szCs w:val="56"/>${docRtl ? '<w:rtl/>' : ''}</w:rPr><w:t>${esc(meta.title || 'AI Chat Document')}</w:t></w:r></w:p>` +
        `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="${th.accent}"/></w:pBdr><w:spacing w:after="360"/></w:pPr></w:p>` +
        `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="140"/>${docRtl ? '<w:bidi/>' : ''}</w:pPr>` +
        `<w:r><w:rPr><w:color w:val="555555"/><w:sz w:val="26"/><w:szCs w:val="28"/>${docRtl ? '<w:rtl/>' : ''}</w:rPr><w:t>${esc((meta.platform || 'AI') + (meta.date ? '  |  ' + meta.date : ''))}</w:t></w:r></w:p>` +
        `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="3200"/></w:pPr><w:r><w:rPr><w:color w:val="888888"/><w:sz w:val="20"/></w:rPr><w:t>Exported by Mahdi Ramazanian AI Chat Exporter Pro</w:t></w:r></w:p>` +
        `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    } else if (opts.includeMetadataCard && (meta.title || meta.platform || meta.date)) {
      const mLines = [];
      if (meta.title) mLines.push({ t: 'p', inl: [{ t: 'text', s: meta.title, bold: true, color: th.primary }] });
      const infoParts = [];
      if (meta.platform) infoParts.push(meta.platform);
      if (meta.date) infoParts.push(meta.date);
      if (infoParts.length) {
        const lineInl = [{ t: 'text', s: infoParts.join('  •  '), color: '555555' }];
        if (meta.url) {
          lineInl.push({ t: 'text', s: '  •  ', color: '555555' });
          lineInl.push({ t: 'text', s: docRtl ? 'مشاهده گفتگو' : 'Open Chat', href: meta.url });
        }
        mLines.push({ t: 'p', inl: lineInl });
      }
      preambleBody += renderBoxedBlocks(mLines, th.zebraFill, th.accent, '');
    }

    const body = preambleBody + renderBlocks(blocks);
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

    const useHF = opts.includeHeaderFooter !== false;
    const hfRefs = useHF
      ? `<w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/>${opts.includeCoverPage ? '<w:titlePg/>' : ''}`
      : '';

    const documentXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}` +
      `<w:sectPr>${hfRefs}<w:pgSz w:w="${pg.w}" w:h="${pg.h}"${pg.landscape ? ' w:orient="landscape"' : ''}/>` +
      `<w:pgMar w:top="${pg.m}" w:right="${pg.m}" w:bottom="${pg.m}" w:left="${pg.m}" w:header="708" w:footer="708" w:gutter="0"/>${docRtl ? '<w:bidi/>' : ''}</w:sectPr></w:body></w:document>`;

    const lineMult = Math.round((parseFloat(opts.lineSpacing) || 1.25) * 240);
    const fonts = `<w:rFonts w:ascii="${esc(LAT)}" w:hAnsi="${esc(LAT)}" w:eastAsia="${esc(LAT)}" w:cs="${esc(FA)}"/>`;
    const hs = (n, sz, extra) =>
      `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/>` +
      `<w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${n < 3 ? 280 : 200}" w:after="120"/><w:outlineLvl w:val="${n - 1}"/></w:pPr>` +
      `<w:rPr><w:b/><w:bCs/><w:color w:val="${th.primary}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz + 4}"/>${extra || ''}</w:rPr></w:style>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}>` +
      `<w:docDefaults><w:rPrDefault><w:rPr>${fonts}<w:sz w:val="${Math.round(opts.latinSize * 2)}"/><w:szCs w:val="${Math.round(opts.faSize * 2)}"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="fa-IR"/></w:rPr></w:rPrDefault>` +
      `<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="${lineMult}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>${docRtl ? '<w:pPr><w:bidi/></w:pPr>' : ''}</w:style>` +
      `<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
      `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>` +
      `<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
      hs(1, 36) + hs(2, 32) + hs(3, 28) + hs(4, 26) + hs(5, 24) + hs(6, 24, '<w:i/><w:iCs/>') +
      `<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="34"/><w:qFormat/><w:pPr><w:spacing w:after="60"/></w:pPr></w:style>` +
      `<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="29"/><w:qFormat/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:color w:val="334155"/></w:rPr></w:style>` +
      `<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="${esc(CODEF)}" w:hAnsi="${esc(CODEF)}" w:cs="${esc(CODEF)}"/><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr></w:style>` +
      `<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="0" w:line="260" w:lineRule="auto"/></w:pPr></w:style>` +
      `<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:color w:val="${th.accent}"/><w:u w:val="single"/></w:rPr></w:style>` +
      `<w:style w:type="character" w:styleId="InlineCode"><w:name w:val="Inline Code"/><w:rPr><w:rFonts w:ascii="${esc(CODEF)}" w:hAnsi="${esc(CODEF)}" w:cs="${esc(CODEF)}"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:shd w:val="clear" w:color="auto" w:fill="${th.codeBg}"/></w:rPr></w:style>` +
      `<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:uiPriority w:val="39"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/></w:tblBorders></w:tblPr></w:style>` +
      `</w:styles>`;

    const bulletChars = ['•', '◦', '▪'];
    let lvls = '', lvlsD = '';
    for (let l = 0; l < 9; l++) {
      const left = 567 * (l + 1), hang = 397;
      lvls += `<w:lvl w:ilvl="${l}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="${bulletChars[l % 3]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${left}" w:hanging="${hang}"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:hint="default"/></w:rPr></w:lvl>`;
      lvlsD += `<w:lvl w:ilvl="${l}"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%${l + 1}."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${left}" w:hanging="${hang}"/></w:pPr></w:lvl>`;
    }
    let numXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${NS}>` +
      `<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${lvls}</w:abstractNum>` +
      `<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${lvlsD}</w:abstractNum>` +
      `<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>`;
    nums.forEach((n, i) => {
      numXml += `<w:num w:numId="${i + 2}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="${n.lvl}"><w:startOverride w:val="${n.start}"/></w:lvlOverride></w:num>`;
    });
    numXml += '</w:numbering>';

    const settingsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${NS}>` +
      `<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>` +
      `<m:mathPr><m:mathFont m:val="Cambria Math"/><m:brkBin m:val="before"/><m:brkBinSub m:val="--"/><m:smallFrac m:val="0"/><m:dispDef/><m:lMargin m:val="0"/><m:rMargin m:val="0"/><m:defJc m:val="centerGroup"/><m:wrapIndent m:val="1440"/><m:intLim m:val="subSup"/><m:naryLim m:val="undOvr"/></m:mathPr>` +
      `<w:themeFontLang w:val="en-US" w:bidi="fa-IR"/></w:settings>`;

    const hdrLabel = (opts.headerText || meta.title || 'Mahdi Ramazanian AI Chat Export').slice(0, 70);
    const headerXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>` +
      `<w:p><w:pPr><w:jc w:val="${docRtl ? 'left' : 'right'}"/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="${th.border}"/></w:pBdr>${docRtl ? '<w:bidi/>' : ''}</w:pPr>` +
      `<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="18"/><w:szCs w:val="20"/>${docRtl ? '<w:rtl/>' : ''}</w:rPr><w:t>${esc(hdrLabel)}</w:t></w:r></w:p></w:hdr>`;

    const pageField = opts.includePageNumbers !== false
      ? `<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${docRtl ? 'صفحه ' : 'Page '}</w:t></w:r>` +
        `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>` +
        `<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve"> / </w:t></w:r>` +
        `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`
      : `<w:r><w:rPr><w:color w:val="94A3B8"/><w:sz w:val="17"/></w:rPr><w:t>Mahdi Ramazanian AI Chat Exporter Pro</w:t></w:r>`;

    const footerXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>` +
      `<w:p><w:pPr><w:jc w:val="center"/><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="${th.border}"/></w:pBdr></w:pPr>${pageField}</w:p></w:ftr>`;

    const docRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `<Relationship Id="rIdN" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>` +
      `<Relationship Id="rIdT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>` +
      (useHF ? `<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>` : '') +
      rels.map((r) => `<Relationship Id="${r.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(r.href)}" TargetMode="External"/>`).join('') +
      media.map((m) => `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join('') +
      `</Relationships>`;

    const ctXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
      `<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>` +
      `<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>` +
      (useHF ? `<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>` : '') +
      `</Types>`;

    const rootRels =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

    const files = [
      { name: '[Content_Types].xml', data: ctXml },
      { name: '_rels/.rels', data: rootRels },
      { name: 'word/document.xml', data: documentXml },
      { name: 'word/_rels/document.xml.rels', data: docRels },
      { name: 'word/styles.xml', data: stylesXml },
      { name: 'word/numbering.xml', data: numXml },
      { name: 'word/settings.xml', data: settingsXml },
      ...(useHF ? [{ name: 'word/header1.xml', data: headerXml }, { name: 'word/footer1.xml', data: footerXml }] : []),
      ...media.map((m) => ({ name: 'word/media/' + m.name, data: m.bytes })),
    ];

    return { files, warnings: Array.from(new Set(warnings)), compress: opts.compressZip !== false };
  }

  MDW.buildDocx = function (blocks, opts, meta) {
    const p = buildParts(blocks, opts, meta);
    return { bytes: MDW.zip(p.files), warnings: p.warnings };
  };

  MDW.buildDocxAsync = async function (blocks, opts, meta) {
    const p = buildParts(blocks, opts, meta);
    const bytes = MDW.zipAsync ? await MDW.zipAsync(p.files, p.compress) : MDW.zip(p.files);
    return { bytes, warnings: p.warnings };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
