/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* AST → Markdown (LaTeX preserved as $...$ / $$...$$, optional Obsidian YAML Frontmatter & Callouts) */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  function escText(s, inTable) {
    s = s.replace(/\\/g, '\\\\').replace(/\*/g, '\\*').replace(/`/g, '\\`').replace(/\$/g, '\\$');
    s = s.replace(/(^|[^A-Za-z0-9])_|_(?![A-Za-z0-9])/g, (m) => m.replace('_', '\\_'));
    if (inTable) s = s.replace(/\|/g, '\\|');
    return s;
  }

  function wrap(s, mark) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    return m[2] ? m[1] + mark + m[2] + mark + m[3] : s;
  }

  function texFor(tex, inTable) {
    tex = String(tex || '').trim();
    if (inTable) tex = tex.replace(/\\\|/g, '\\Vert ').replace(/\|/g, '\\vert ');
    return tex;
  }

  function inline(inl, inTable) {
    let out = '';
    for (const n of inl || []) {
      if (n.t === 'br') out += inTable ? '<br>' : '  \n';
      else if (n.t === 'math') out += '$' + texFor(n.tex, inTable) + '$';
      else if (n.t === 'text') {
        let s;
        if (n.code) {
          const fence = n.s.includes('`') ? '``' : '`';
          s = fence + n.s.replace(/\|/g, inTable ? '\\|' : '|') + fence;
        } else {
          s = escText(n.s, inTable);
          if (n.bold && n.italic) s = wrap(s, '***');
          else if (n.bold) s = wrap(s, '**');
          else if (n.italic) s = wrap(s, '*');
          if (n.strike) s = wrap(s, '~~');
          if (n.highlight) s = wrap(s, '==');
          if (n.sub) s = '<sub>' + s + '</sub>';
          if (n.sup) s = '<sup>' + s + '</sup>';
        }
        if (n.href) s = '[' + s + '](' + n.href + ')';
        out += s;
      }
    }
    return out.trim();
  }

  function cellInl(c) {
    return Array.isArray(c) ? c : (c && c.inl) ? c.inl : [];
  }

  function table(t) {
    const expandRow = (row) => {
      const out = [];
      for (const c of row || []) {
        out.push(cellInl(c));
        const span = (c && c.colspan) ? c.colspan : 1;
        for (let k = 1; k < span; k++) out.push([]);
      }
      return out;
    };
    const headRow = t.head ? expandRow(t.head) : null;
    const bodyRows = (t.rows || []).map(expandRow);
    const all = [headRow, ...bodyRows].filter(Boolean);
    const n = Math.max(1, ...all.map((r) => r.length));
    const line = (r) => '| ' + Array.from({ length: n }, (_, i) => inline(r[i] || [], true).replace(/\n/g, ' ')).join(' | ') + ' |';
    const head = headRow || Array.from({ length: n }, () => []);
    const sep = '| ' + Array.from({ length: n }, (_, i) => {
      const al = t.head && t.head[i] && t.head[i].align;
      if (al === 'center') return ':---:';
      if (al === 'right') return '---:';
      if (al === 'left') return ':---';
      return '---';
    }).join(' | ') + ' |';
    return [line(head), sep, ...bodyRows.map(line)].join('\n');
  }

  function list(l, opts) {
    const lines = [];
    let n = l.start || 1;
    for (const item of l.items) {
      const marker = l.t === 'ul' ? '- ' : n++ + '. ';
      const pad = ' '.repeat(marker.length);
      const inner = blocks(item, opts).split('\n');
      inner.forEach((ln, i) => lines.push(i === 0 ? marker + ln : ln ? pad + ln : ''));
      if (!inner.length || (inner.length === 1 && !inner[0])) lines.push(marker.trimEnd());
    }
    return lines.join('\n');
  }

  function blocks(bl, opts) {
    opts = opts || {};
    const obs = !!opts.obsidianMode;
    const out = [];
    for (const b of bl || []) {
      let s = '';
      switch (b.t) {
        case 'p': s = inline(b.inl); break;
        case 'h':
          s = '#'.repeat(Math.min(6, b.level)) + ' ' +
            inline(b.inl.map((n) => (n.t === 'text' ? Object.assign({}, n, { bold: false }) : n)));
          break;
        case 'math': s = '$$\n' + String(b.tex || '').trim() + '\n$$'; break;
        case 'code': {
          const fence = b.text.includes('```') ? '````' : '```';
          s = fence + (b.lang || '') + '\n' + b.text.replace(/\n$/, '') + '\n' + fence;
          break;
        }
        case 'hr': s = '---'; break;
        case 'img':
          if (!b.mdPath && !b.src) { s = ''; break; }
          s = '![' + (b.alt || '').replace(/[\[\]]/g, '') + '](' + (b.mdPath || b.src) + ')';
          break;
        case 'quote': {
          const inner = blocks(b.blocks, opts).split('\n').map((l) => (l ? '> ' + l : '>')).join('\n');
          s = obs ? '> [!note]\n' + inner : inner;
          break;
        }
        case 'thinking': {
          const inner = blocks(b.blocks, opts).split('\n').map((l) => (l ? '> ' + l : '>')).join('\n');
          s = obs ? '> [!abstract]- Thinking / استدلال مدل\n' + inner : '**Thinking:**\n' + inner;
          break;
        }
        case 'role': {
          const label = b.label || (b.role === 'user' ? 'User' : 'Assistant');
          s = obs
            ? `> [!${b.role === 'user' ? 'question' : 'tip'}] ${label}`
            : `### ${label}`;
          break;
        }
        case 'ul': case 'ol': s = list(b, opts); break;
        case 'table': s = table(b); break;
      }
      if (s) out.push(s);
    }
    return out.join('\n\n');
  }

  MDW.toMarkdown = function (bl, opts, meta) {
    opts = opts || {};
    let prefix = '';
    if (opts.obsidianMode && meta) {
      const yEsc = (v) => '"' + String(v || '').replace(/"/g, '\\"') + '"';
      prefix = [
        '---',
        `title: ${yEsc(meta.title || 'AI Chat')}`,
        `platform: ${yEsc(meta.platform || 'AI')}`,
        `date: ${yEsc(meta.date || '')}`,
        `source: ${yEsc(meta.url || '')}`,
        `exported_by: "Mahdi Ramazanian AI Chat Exporter Pro"`,
        'tags:',
        '  - ai-chat',
        `  - ${(meta.siteId || 'ai').toLowerCase()}`,
        '---',
        '',
      ].join('\n');
    }
    return prefix + blocks(bl, opts) + '\n';
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
