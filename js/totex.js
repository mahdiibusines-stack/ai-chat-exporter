/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* AST → XePersian / Overleaf ready LaTeX (.tex) document */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const W1 = "(?=[0-9]*[A-Za-z])[A-Za-z0-9]+(?:[.'_\\-+/#][A-Za-z0-9]+)*";
  const LATIN_PHRASE = new RegExp('(' + W1 + '(?:[ ]+' + W1 + ')*)', 'g');

  function texEsc(s) {
    return String(s || '')
      .replace(/\\/g, '\\textbackslash{}')
      .replace(/([#$%&_{}])/g, '\\$1')
      .replace(/~/g, '\\textasciitilde{}')
      .replace(/\^/g, '\\textasciicircum{}');
  }

  function wrapLatinInPersian(s, isRtl) {
    if (!isRtl) return texEsc(s);
    let out = '', last = 0, m;
    LATIN_PHRASE.lastIndex = 0;
    while ((m = LATIN_PHRASE.exec(s))) {
      out += texEsc(s.slice(last, m.index));
      out += '\\lr{' + texEsc(m[0]) + '}';
      last = m.index + m[0].length;
    }
    out += texEsc(s.slice(last));
    return out;
  }

  function inline(inl, isRtl) {
    let out = '';
    for (const n of inl || []) {
      if (n.t === 'br') out += ' \\\\\n';
      else if (n.t === 'math') out += '$' + String(n.tex || '').trim() + '$';
      else if (n.t === 'text') {
        let s;
        if (n.code) {
          s = '\\lr{\\texttt{' + texEsc(n.s) + '}}';
        } else {
          s = wrapLatinInPersian(n.s, isRtl);
          if (n.bold) s = '\\textbf{' + s + '}';
          if (n.italic) s = '\\textit{' + s + '}';
          if (n.underline) s = '\\underline{' + s + '}';
          if (n.strike) s = '\\sout{' + s + '}';
          if (n.sub) s = '\\textsubscript{' + s + '}';
          if (n.sup) s = '\\textsuperscript{' + s + '}';
        }
        if (n.href) s = '\\href{' + n.href.replace(/([#%\\])/g, '\\$1') + '}{' + s + '}';
        out += s;
      }
    }
    return out.trim();
  }

  function cellInl(c) {
    return Array.isArray(c) ? c : (c && c.inl) ? c.inl : [];
  }

  function renderBlocks(bl, isRtl) {
    const out = [];
    for (const b of bl || []) {
      switch (b.t) {
        case 'p': {
          const s = inline(b.inl, isRtl);
          if (s) out.push(s);
          break;
        }
        case 'h': {
          const cmds = ['section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph', 'subparagraph'];
          const cmd = cmds[Math.min(5, Math.max(0, (b.level || 1) - 1))];
          out.push(`\\${cmd}{${inline(b.inl, isRtl)}}`);
          break;
        }
        case 'math':
          out.push('\\[\n' + String(b.tex || '').trim() + '\n\\]');
          break;
        case 'code': {
          const lang = (b.lang || '').replace(/[^A-Za-z0-9+#-]/g, '');
          const clean = String(b.text || '').replace(/\\end\{lstlisting\}/g, '% end lstlisting');
          out.push(`\\begin{latin}\n\\begin{lstlisting}[title={${texEsc(lang || 'Code')}}]\n${clean}\n\\end{lstlisting}\n\\end{latin}`);
          break;
        }
        case 'hr':
          out.push('\\par\\noindent\\rule{\\textwidth}{0.4pt}\\par');
          break;
        case 'img':
          if (b.mdPath) {
            out.push(`\\begin{figure}[H]\n  \\centering\n  \\includegraphics[width=0.82\\textwidth]{${b.mdPath}}\n  ${b.alt ? '\\caption{' + texEsc(b.alt) + '}\n' : ''}\\end{figure}`);
          } else if (b.alt) {
            out.push(`\\textit{[${texEsc(b.alt)}]}`);
          }
          break;
        case 'quote':
          out.push('\\begin{quote}\n' + renderBlocks(b.blocks, isRtl) + '\n\\end{quote}');
          break;
        case 'thinking':
          out.push('\\begin{quote}\\small\\color{gray}\n\\textbf{Thinking:}\\\\\n' + renderBlocks(b.blocks, isRtl) + '\n\\end{quote}');
          break;
        case 'role':
          out.push(`\\paragraph{${texEsc(b.label || (b.role === 'user' ? 'User' : 'AI'))}}`);
          break;
        case 'ul':
        case 'ol': {
          const env = b.t === 'ul' ? 'itemize' : 'enumerate';
          const items = (b.items || []).map((it) => '  \\item ' + renderBlocks(it, isRtl).replace(/\n/g, '\n  ')).join('\n');
          out.push(`\\begin{${env}}\n${items}\n\\end{${env}}`);
          break;
        }
        case 'table': {
          const all = [b.head, ...(b.rows || [])].filter(Boolean);
          const ncols = Math.max(1, ...all.map((r) => r.reduce((a, c) => a + ((c && c.colspan) || 1), 0)));
          const colSpec = Array.from({ length: ncols }, () => 'l').join(' ');
          const fmtRow = (r, isH) => r.map((c) => {
            let txt = inline(cellInl(c), isRtl);
            if (isH) txt = '\\textbf{' + txt + '}';
            if (c && c.colspan > 1) txt = `\\multicolumn{${c.colspan}}{c}{${txt}}`;
            return txt;
          }).join(' & ') + ' \\\\';
          const lines = [
            '\\begin{table}[H]',
            '\\centering',
            `\\begin{tabular}{${colSpec}}`,
            '\\toprule',
          ];
          if (b.head) {
            lines.push(fmtRow(b.head, true));
            lines.push('\\midrule');
          }
          (b.rows || []).forEach((r) => lines.push(fmtRow(r, false)));
          lines.push('\\bottomrule', '\\end{tabular}', '\\end{table}');
          out.push(lines.join('\n'));
          break;
        }
      }
    }
    return out.join('\n\n');
  }

  MDW.toLatex = function (blocks, opts, meta) {
    opts = Object.assign({}, MDW.DEFAULTS, opts || {});
    meta = meta || {};
    const sample = blocks.map((b) => MDW.blockPreviewText ? MDW.blockPreviewText(b) : '').join(' ');
    const isRtl = opts.direction === 'rtl' || (opts.direction === 'auto' && ARABIC.test(sample));
    const pageOpt = opts.pageSize === 'Letter' ? 'letterpaper' : opts.pageSize === 'A5' ? 'a5paper' : 'a4paper';
    const orientOpt = opts.orientation === 'landscape' ? ',landscape' : '';
    const marginVal = opts.margins === 'narrow' ? '1.3cm' : opts.margins === 'wide' ? '3.2cm' : '2.4cm';

    const preamble = [
      '% Generated by Mahdi Ramazanian AI Chat Exporter Pro v2.0.0',
      '% Compile with XeLaTeX (Overleaf: Menu -> Compiler -> XeLaTeX)',
      `\\documentclass[12pt,${pageOpt}${orientOpt}]{article}`,
      `\\usepackage[margin=${marginVal}]{geometry}`,
      '\\usepackage{amsmath,amssymb,amsfonts}',
      '\\usepackage{booktabs,array,float,graphicx}',
      '\\usepackage[normalem]{ulem}',
      '\\usepackage{xcolor}',
      '\\usepackage{listings}',
      '\\usepackage[colorlinks=true,linkcolor=blue,urlcolor=blue]{hyperref}',
      '\\lstset{basicstyle=\\ttfamily\\small,backgroundcolor=\\color{gray!10},frame=single,breaklines=true,columns=fullflexible}',
    ];

    if (isRtl) {
      preamble.push(
        '\\usepackage{xepersian}',
        `\\settextfont{${opts.faFont || 'Vazirmatn'}}`,
        `\\setlatintextfont{${opts.latinFont || 'Times New Roman'}}`
      );
    }

    if (meta.title) {
      preamble.push(`\\title{${wrapLatinInPersian(meta.title, isRtl)}}`);
      preamble.push(`\\author{${texEsc(meta.platform || 'AI Chat')} — Exported by Mahdi Ramazanian}`);
      preamble.push(`\\date{${texEsc(meta.date || '\\today')}}`);
    }

    const body = renderBlocks(blocks, isRtl);
    return preamble.join('\n') + '\n\n\\begin{document}\n' + (meta.title ? '\\maketitle\n\n' : '') + body + '\n\n\\end{document}\n';
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
