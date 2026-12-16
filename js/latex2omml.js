/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Upgraded LaTeX → OMML (native editable Word equations). Zero dependencies.
 * Upgrades: XML-escaped font attributes, \ce{} chemistry, \bra/\ket/\braket quantum,
 * real \textcolor coloring, real \cancel strike-through, EE symbols (\ohm, \micro, \phasor),
 * \verb support, and safer matrix/aligned handling.
 */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
  const cfg = { latinFont: 'Times New Roman', faFont: 'B Nazanin' };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const NAMED_COLORS = {
    red: 'C00000', blue: '0070C0', green: '008000', orange: 'E46C0A', purple: '7030A0',
    violet: '7030A0', gray: '595959', grey: '595959', black: '000000', white: 'FFFFFF',
    teal: '008080', cyan: '00B0F0', magenta: 'CC0099', brown: '833C0C', navy: '1F3864',
    darkgreen: '006400', darkblue: '00008B', darkred: '8B0000', gold: 'B8860B', pink: 'D63384',
  };
  function parseColor(raw) {
    raw = String(raw || '').trim().toLowerCase();
    if (NAMED_COLORS[raw]) return NAMED_COLORS[raw];
    const m = /^#?([0-9a-f]{6})$/i.exec(raw);
    if (m) return m[1].toUpperCase();
    const m3 = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(raw);
    if (m3) return (m3[1] + m3[1] + m3[2] + m3[2] + m3[3] + m3[3]).toUpperCase();
    return null;
  }

  /* ───────────── tables ───────────── */
  const GREEK = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
    theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', varkappa: 'ϰ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
    pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
    phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
    Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', digamma: 'ϝ',
    ohm: 'Ω', Ohm: 'Ω', micro: 'μ', angstrom: 'Å',
  };

  const SYM = {};
  const addSym = (kind, str) => {
    str.trim().split(/\s+/).forEach((p) => {
      const i = p.indexOf('=');
      SYM[p.slice(0, i)] = [p.slice(i + 1), kind];
    });
  };
  addSym('bin', `times=× cdot=⋅ pm=± mp=∓ div=÷ ast=∗ star=⋆ circ=∘ bullet=∙ cup=∪ cap=∩ wedge=∧ land=∧ vee=∨
    lor=∨ oplus=⊕ ominus=⊖ otimes=⊗ odot=⊙ oslash=⊘ setminus=∖ smallsetminus=∖ uplus=⊎ sqcup=⊔ sqcap=⊓ dagger=†
    ddagger=‡ diamond=⋄ triangleleft=◁ triangleright=▷ bigtriangleup=△ bigtriangledown=▽ cdotp=· centerdot=·
    intercal=⊺ barwedge=⊼ veebar=⊻ ltimes=⋉ rtimes=⋊ wr=≀`);
  addSym('rel', `leq=≤ le=≤ geq=≥ ge=≥ leqslant=⩽ geqslant=⩾ neq=≠ ne=≠ approx=≈ equiv=≡ sim=∼ simeq=≃ cong=≅
    propto=∝ in=∈ notin=∉ ni=∋ owns=∋ subset=⊂ subseteq=⊆ supset=⊃ supseteq=⊇ subsetneq=⊊ supsetneq=⊋ nsubseteq=⊈
    sqsubset=⊏ sqsubseteq=⊑ sqsupset=⊐ sqsupseteq=⊒ to=→ rightarrow=→ leftarrow=← gets=← Rightarrow=⇒ Leftarrow=⇐
    Leftrightarrow=⇔ leftrightarrow=↔ mapsto=↦ longmapsto=⟼ longrightarrow=⟶ longleftarrow=⟵ Longrightarrow=⟹
    Longleftarrow=⟸ longleftrightarrow=⟷ Longleftrightarrow=⟺ implies=⟹ impliedby=⟸ iff=⟺ uparrow=↑ downarrow=↓
    updownarrow=↕ Uparrow=⇑ Downarrow=⇓ nearrow=↗ searrow=↘ swarrow=↙ nwarrow=↖ hookrightarrow=↪ hookleftarrow=↩
    rightharpoonup=⇀ leftharpoonup=↼ rightleftharpoons=⇌ leadsto=⇝ ll=≪ gg=≫ prec=≺ succ=≻ preceq=⪯ succeq=⪰
    mid=∣ nmid=∤ parallel=∥ nparallel=∦ perp=⊥ vdash=⊢ dashv=⊣ models=⊨ asymp=≍ doteq=≐ lesssim=≲ gtrsim=≳
    bowtie=⋈ coloneqq=≔ triangleq=≜ lhd=⊲ rhd=⊳ vartriangleleft=⊲ vartriangleright=⊳ nleq=≰ ngeq=≱ nless=≮
    ngtr=≯ nsim=≁ ncong=≇ napprox=≉ neq=≠ eqcirc=≖ circeq=≗`);
  addSym('ord', `infty=∞ partial=∂ nabla=∇ forall=∀ exists=∃ nexists=∄ emptyset=∅ varnothing=∅ neg=¬ lnot=¬
    angle=∠ measuredangle=∡ sphericalangle=∢ ldots=… dots=… dotsc=… dotsb=⋯ dotsm=⋯ cdots=⋯ vdots=⋮ ddots=⋱
    hbar=ℏ hslash=ℏ ell=ℓ Re=ℜ Im=ℑ aleph=ℵ beth=ℶ prime=′ backprime=‵ surd=√ top=⊤ bot=⊥ triangle=△
    square=□ Box=□ blacksquare=■ Diamond=◇ therefore=∴ because=∵ degree=° textdegree=° checkmark=✓ mho=℧ wp=℘
    imath=ı jmath=ȷ flat=♭ natural=♮ sharp=♯ clubsuit=♣ diamondsuit=♢ heartsuit=♡ spadesuit=♠ copyright=©
    dag=† ddag=‡ S=§ P=¶ pounds=£ euro=€ yen=¥ backslash=\\ colon=: lbrace={ rbrace=} vert=| Vert=‖ lvert=| rvert=|
    lVert=‖ rVert=‖ langle=⟨ rangle=⟩ lceil=⌈ rceil=⌉ lfloor=⌊ rfloor=⌋ textbackslash=\\ ldotp=. hdots=…
    celsius=℃ fahrenheit=℉ permil=‰`);
  const OPENS = new Set(['{', 'lbrace', 'langle', 'lceil', 'lfloor', 'lvert', 'lVert', '(', '[']);
  const CLOSES = new Set(['}', 'rbrace', 'rangle', 'rceil', 'rfloor', 'rvert', 'rVert', ')', ']']);

  const NARY = {
    sum: ['∑', 'undOvr'], prod: ['∏', 'undOvr'], coprod: ['∐', 'undOvr'], int: ['∫', 'subSup'],
    iint: ['∬', 'subSup'], iiint: ['∭', 'subSup'], oint: ['∮', 'subSup'], oiint: ['∯', 'subSup'],
    bigcup: ['⋃', 'undOvr'], bigcap: ['⋂', 'undOvr'], bigoplus: ['⨁', 'undOvr'], bigotimes: ['⨂', 'undOvr'],
    bigodot: ['⨀', 'undOvr'], biguplus: ['⨄', 'undOvr'], bigvee: ['⋁', 'undOvr'], bigwedge: ['⋀', 'undOvr'],
    bigsqcup: ['⨆', 'undOvr'],
  };

  const FUNCS = new Set(('sin cos tan cot sec csc arcsin arccos arctan arccot sinh cosh tanh coth sech csch ' +
    'log ln lg exp det dim ker deg gcd hom arg Pr max min sup inf lim limsup liminf mod tr rank diag Re Im sinc').split(' '));
  const LIMFUNCS = new Set('lim limsup liminf max min sup inf det gcd Pr argmax argmin'.split(' '));
  const FUNCNAME = { limsup: 'lim sup', liminf: 'lim inf' };

  const STYLE = {
    mathrm: { sty: 'p' }, mathbf: { sty: 'b' }, boldsymbol: { sty: 'bi' }, bm: { sty: 'bi' },
    mathit: { sty: 'i' }, mathnormal: { sty: 'i' }, mathbb: { scr: 'double-struck', sty: 'p' },
    Bbb: { scr: 'double-struck', sty: 'p' }, mathcal: { scr: 'script', sty: 'p' },
    mathscr: { scr: 'script', sty: 'p' }, mathfrak: { scr: 'fraktur', sty: 'p' },
    mathsf: { scr: 'sans-serif', sty: 'p' }, mathtt: { scr: 'monospace', sty: 'p' },
    pmb: { sty: 'b' },
  };
  const ACC = {
    vec: '\u20D7', hat: '\u0302', widehat: '\u0302', bar: '\u0305', tilde: '\u0303', widetilde: '\u0303',
    dot: '\u0307', ddot: '\u0308', dddot: '\u20DB', check: '\u030C', acute: '\u0301', grave: '\u0300',
    breve: '\u0306', mathring: '\u030A',
  };
  const GROUPCHR = {
    overrightarrow: ['→', 'top'], overleftarrow: ['←', 'top'], overleftrightarrow: ['↔', 'top'],
    underrightarrow: ['→', 'bot'], underleftarrow: ['←', 'bot'], overbrace: ['⏞', 'top'], underbrace: ['⏟', 'bot'],
  };
  const IGNORE0 = new Set(('displaystyle textstyle scriptstyle scriptscriptstyle limits nolimits nonumber notag ' +
    'allowbreak mathstrut strut hline toprule midrule bottomrule cr hfill hfil vfill relax protect ' +
    'left. right. centering bigstrut noalign').split(' '));
  const IGNORE1 = new Set('label phantom hphantom vphantom hspace hspace* vspace vspace* kern mkern mskip raisebox hskip ref eqref cite'.split(' '));
  const TEXTCMDS = new Set('text textrm textit textbf textsf texttt textnormal mbox hbox'.split(' '));
  const SPACE = { ',': '\u2009', ':': '\u205F', '>': '\u205F', ';': '\u2004', ' ': ' ', quad: '\u2003', qquad: '\u2003\u2003', enspace: '\u2002', thinspace: '\u2009' };
  const MATRIX = {
    matrix: ['', ''], pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'],
    Vmatrix: ['‖', '‖'], smallmatrix: ['', ''], array: ['', ''], subarray: ['', ''], tabular: ['', ''],
    psmallmatrix: ['(', ')'], bsmallmatrix: ['[', ']'],
  };
  const ALIGNED = new Set('aligned align alignat alignedat flalign split eqnarray'.split(' '));
  const GATHER = new Set('gather gathered multline'.split(' '));
  const SINGLE = new Set('equation displaymath math'.split(' '));

  /* ───────────── XML builders ───────────── */
  function stKey(st) {
    return [st.nor ? 1 : 0, st.rtl ? 1 : 0, st.b ? 1 : 0, st.i ? 1 : 0, st.scr || '', st.sty || '', st.color || ''].join('|');
  }
  function runXml(text, st) {
    text = String(text).replace(BAD, '');
    if (!text) return '';
    let mrpr = '';
    let wrpr;
    const col = st.color ? `<w:color w:val="${st.color}"/>` : '';
    if (st.nor) {
      mrpr = '<m:rPr><m:nor/></m:rPr>';
      wrpr = `<w:rPr><w:rFonts w:ascii="${esc(cfg.latinFont)}" w:hAnsi="${esc(cfg.latinFont)}" w:cs="${esc(cfg.faFont)}"/>` +
        `${st.b ? '<w:b/><w:bCs/>' : ''}${st.i ? '<w:i/><w:iCs/>' : ''}${col}` +
        `${st.rtl ? '<w:rtl/><w:lang w:bidi="fa-IR"/>' : ''}</w:rPr>`;
    } else {
      if (st.scr || st.sty) {
        mrpr = '<m:rPr>' + (st.scr ? `<m:scr m:val="${st.scr}"/>` : '') + (st.sty ? `<m:sty m:val="${st.sty}"/>` : '') + '</m:rPr>';
      }
      wrpr = `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/>${col}</w:rPr>`;
    }
    return `<m:r>${mrpr}${wrpr}<m:t xml:space="preserve">${esc(text)}</m:t></m:r>`;
  }
  const EMPTY = () => runXml('\u200B', {});

  function renderAtoms(list) {
    let out = '';
    let cur = null;
    const flush = () => {
      if (cur) { out += runXml(cur.text, cur.st); cur = null; }
    };
    for (const a of list) {
      if (a.run) {
        const k = stKey(a.run.st);
        if (cur && cur.k === k) cur.text += a.run.text;
        else { flush(); cur = { k, text: a.run.text, st: a.run.st }; }
      } else { flush(); out += a.x; }
    }
    flush();
    return out;
  }
  const atomXml = (a) => (a.run ? runXml(a.run.text, a.run.st) : a.x);

  const dXml = (beg, end, inner) =>
    `<m:d><m:dPr><m:begChr m:val="${esc(beg)}"/><m:sepChr m:val=""/><m:endChr m:val="${esc(end)}"/><m:grow/></m:dPr><m:e>${inner}</m:e></m:d>`;

  function matrixXml(rows, ncols, jcs) {
    let mcs = '';
    for (let c = 0; c < ncols; c++) {
      mcs += `<m:mc><m:mcPr><m:count m:val="1"/><m:mcJc m:val="${jcs[c] || jcs[jcs.length - 1] || 'center'}"/></m:mcPr></m:mc>`;
    }
    let body = '';
    for (const r of rows) {
      body += '<m:mr>';
      for (let c = 0; c < ncols; c++) body += `<m:e>${r[c] || ''}</m:e>`;
      body += '</m:mr>';
    }
    return `<m:m><m:mPr><m:baseJc m:val="center"/><m:plcHide m:val="on"/><m:mcs>${mcs}</m:mcs></m:mPr>${body}</m:m>`;
  }
  const eqArrXml = (rows) => `<m:eqArr>${rows.map((r) => `<m:e>${r}</m:e>`).join('')}</m:eqArr>`;

  function naryXml(a) {
    const [chr, loc] = [a.chr, a.loc];
    return `<m:nary><m:naryPr><m:chr m:val="${chr}"/><m:limLoc m:val="${loc}"/>` +
      `<m:subHide m:val="${a.sub == null ? 1 : 0}"/><m:supHide m:val="${a.sup == null ? 1 : 0}"/></m:naryPr>` +
      `<m:sub>${a.sub == null ? '' : a.sub}</m:sub><m:sup>${a.sup == null ? '' : a.sup}</m:sup><m:e>${a.e || ''}</m:e></m:nary>`;
  }

  /* Chemistry \ce{...} preprocessor → clean LaTeX */
  function expandChem(raw) {
    let s = raw.trim();
    s = s.replace(/<=>/g, ' \\rightleftharpoons ')
         .replace(/->/g, ' \\rightarrow ')
         .replace(/<-/g, ' \\leftarrow ')
         .replace(/\^([0-9]*[+-])/g, '^{$1}')
         .replace(/([A-Za-z)\]])([0-9]+)/g, '$1_{$2}');
    return '\\mathrm{' + s + '}';
  }

  /* ───────────── tokenizer ───────────── */
  function tokenize(src) {
    const toks = [];
    const re = /\\([A-Za-z]+)|\\([\s\S])|(\s+)|([\s\S])/gu;
    let m;
    while ((m = re.exec(src))) {
      const s = m.index, e = re.lastIndex;
      if (m[1]) toks.push({ k: 'cmd', v: m[1], s, e });
      else if (m[2] !== undefined) toks.push({ k: 'cmd', v: /\s/.test(m[2]) ? ' ' : m[2], s, e });
      else if (m[3]) toks.push({ k: 'sp', v: ' ', s, e });
      else toks.push({ k: 'ch', v: m[4], s, e });
    }
    return toks;
  }

  /* ───────────── parser ───────────── */
  class Parser {
    constructor(src) {
      this.src = src;
      this.t = tokenize(src);
      this.i = 0;
      this.style = {};
      this.warnings = [];
    }
    peek() { return this.t[this.i]; }
    skipSp() { while (this.t[this.i] && this.t[this.i].k === 'sp') this.i++; }
    isCh(t, v) { return t && t.k === 'ch' && t.v === v; }
    isCmd(t, v) { return t && t.k === 'cmd' && t.v === v; }
    isEnd(t) {
      return !t || this.isCh(t, '}') || this.isCh(t, '&') || this.isCmd(t, '\\') || this.isCmd(t, 'right') || this.isCmd(t, 'end');
    }
    R(text, kind, over) {
      return { run: { text, st: Object.assign({}, this.style, over || {}) }, kind: kind || 'ord' };
    }
    X(x, kind) { return { x, kind: kind || 'ord' }; }

    seq(stop) {
      const out = [];
      for (;;) {
        const t = this.peek();
        if (!t || this.isEnd(t) || (stop && stop(t))) break;
        if (t.k === 'sp') { this.i++; continue; }
        const a = this.atom();
        if (!a) continue;
        if (Array.isArray(a)) out.push(...a); else out.push(a);
      }
      return out;
    }

    expectClose() {
      const t = this.peek();
      if (this.isCh(t, '}')) this.i++;
    }

    arg() {
      this.skipSp();
      const t = this.peek();
      if (!t) return EMPTY();
      if (this.isCh(t, '{')) {
        this.i++;
        const s = this.seq();
        this.expectClose();
        return renderAtoms(s) || EMPTY();
      }
      if (this.isEnd(t)) return EMPTY();
      const a = this.base();
      if (!a) return EMPTY();
      return Array.isArray(a) ? renderAtoms(a) : atomXml(a);
    }

    rawGroup() {
      this.skipSp();
      const t = this.peek();
      if (!t) return '';
      if (!this.isCh(t, '{')) { this.i++; return t.k === 'cmd' ? '' : t.v; }
      let depth = 0;
      let j = t.s;
      const src = this.src;
      let end = src.length;
      for (; j < src.length; j++) {
        const c = src[j];
        if (c === '\\') { j++; continue; }
        if (c === '{') depth++;
        else if (c === '}') { depth--; if (depth === 0) { end = j; break; } }
      }
      const raw = src.slice(t.s + 1, end);
      while (this.t[this.i] && this.t[this.i].s <= end) this.i++;
      return raw;
    }

    atom() {
      let base = this.base();
      if (!base) return null;
      if (Array.isArray(base)) return base;
      if (base.nary) {
        for (;;) {
          this.skipSp();
          const t = this.peek();
          if (this.isCmd(t, 'limits')) { base.loc = 'undOvr'; this.i++; }
          else if (this.isCmd(t, 'nolimits')) { base.loc = 'subSup'; this.i++; }
          else break;
        }
      }
      let sub = null, sup = null, primes = '';
      for (;;) {
        this.skipSp();
        const t = this.peek();
        if (!t || t.k !== 'ch') break;
        if (t.v === '^') { this.i++; sup = (sup == null ? '' : sup) + this.arg(); }
        else if (t.v === '_') { this.i++; sub = this.arg(); }
        else if (t.v === "'") { this.i++; primes += '′'; }
        else break;
      }
      if (primes) sup = runXml(primes, {}) + (sup || '');
      const hasScripts = sub != null || sup != null;
      if (base.nary) {
        base.sub = sub; base.sup = sup;
        base.e = this.operand();
        return this.X(naryXml(base), 'op');
      }
      if (!hasScripts) {
        if (base.x === '') return null;
        if (base.func) return [base, this.funcSpace()].filter(Boolean);
        return base;
      }
      let bx = atomXml(base);
      if (bx === '') bx = EMPTY();
      let x;
      if (base.lim) {
        x = bx;
        if (sub != null) x = `<m:limLow><m:e>${x}</m:e><m:lim>${sub}</m:lim></m:limLow>`;
        if (sup != null) x = `<m:limUpp><m:e>${x}</m:e><m:lim>${sup}</m:lim></m:limUpp>`;
        return this.X(x, 'ord');
      }
      if (sub != null && sup != null) x = `<m:sSubSup><m:e>${bx}</m:e><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup></m:sSubSup>`;
      else if (sup != null) x = `<m:sSup><m:e>${bx}</m:e><m:sup>${sup}</m:sup></m:sSup>`;
      else x = `<m:sSub><m:e>${bx}</m:e><m:sub>${sub}</m:sub></m:sSub>`;
      const res = this.X(x, base.kind === 'open' || base.kind === 'close' ? 'ord' : base.kind);
      if (base.func) return [res, this.funcSpace()].filter(Boolean);
      return res;
    }

    funcSpace() {
      this.skipSp();
      const t = this.peek();
      if (!t || this.isEnd(t)) return null;
      if (this.isCh(t, '(') || this.isCh(t, '[') || this.isCh(t, '{') || this.isCh(t, '_') || this.isCh(t, '^') || this.isCmd(t, 'left')) return null;
      return this.R('\u2009', 'space', { sty: undefined });
    }

    stopKind(t) {
      if (t.k === 'ch') {
        if ('+-=<>,;'.includes(t.v)) return 'stop';
        if (t.v === '(' || t.v === '[') return 'open';
        if (t.v === ')' || t.v === ']') return 'close';
        return null;
      }
      if (t.k === 'cmd') {
        if (t.v === 'quad' || t.v === 'qquad') return 'stop';
        const s = SYM[t.v];
        if (s && (s[1] === 'bin' || s[1] === 'rel')) return 'stop';
        if (t.v === '{' || t.v === 'lbrace' || t.v === 'langle') return 'open';
        if (t.v === '}' || t.v === 'rbrace' || t.v === 'rangle') return 'close';
      }
      return null;
    }

    operand() {
      const out = [];
      let depth = 0;
      for (;;) {
        this.skipSp();
        const t = this.peek();
        if (!t || this.isEnd(t)) break;
        const sk = this.stopKind(t);
        if (sk === 'close') { if (depth === 0) break; depth--; }
        else if (sk === 'open') depth++;
        else if (sk === 'stop' && depth === 0) break;
        const a = this.atom();
        if (!a) continue;
        if (Array.isArray(a)) out.push(...a); else out.push(a);
      }
      return renderAtoms(out);
    }

    base() {
      const t = this.t[this.i];
      if (!t) return null;
      if (t.k === 'sp') { this.i++; return null; }
      if (t.k === 'ch') {
        if (t.v === '^' || t.v === '_') return this.X(EMPTY());
        this.i++;
        return this.chAtom(t.v);
      }
      this.i++;
      return this.cmd(t.v);
    }

    chAtom(c) {
      if (c === '{') {
        const s = this.seq();
        this.expectClose();
        return this.X(renderAtoms(s), 'ord');
      }
      if (c === '}' || c === '&') return null;
      if (ARABIC.test(c)) return this.R(c, 'ord', { nor: true, rtl: true });
      if (c === '-') return this.R('−', 'bin');
      if (c === '+') return this.R('+', 'bin');
      if (c === '*') return this.R('∗', 'bin');
      if (c === '=' || c === '<' || c === '>') return this.R(c, 'rel');
      if (c === ',' || c === ';') return this.R(c, 'punct');
      if (c === '(' || c === '[') return this.R(c, 'open');
      if (c === ')' || c === ']') return this.R(c, 'close');
      if (c === '~') return this.R('\u00A0', 'space');
      if (c === "'") return this.R('′', 'ord');
      if (c === '$') return null;
      return this.R(c, 'ord');
    }

    delim() {
      this.skipSp();
      const t = this.peek();
      if (!t) return '';
      this.i++;
      if (t.k === 'ch') {
        if (t.v === '.') return '';
        if (t.v === '<') return '⟨';
        if (t.v === '>') return '⟩';
        return t.v;
      }
      if (t.k === 'cmd') {
        if (t.v === '{') return '{';
        if (t.v === '}') return '}';
        if (t.v === '|') return '‖';
        if (t.v === '.') return '';
        const s = SYM[t.v];
        if (s) return s[0];
        if (t.v === 'slash') return '/';
      }
      return '';
    }

    skipOptLen() {
      this.skipSp();
      const t = this.peek();
      if (this.isCh(t, '[')) {
        const m = /^\[\s*-?[\d.]+\s*[a-z]{2}\s*\]/.exec(this.src.slice(t.s));
        if (m) { const end = t.s + m[0].length; while (this.t[this.i] && this.t[this.i].s < end) this.i++; }
      }
    }

    textAtoms(raw, over) {
      raw = raw.replace(/\\([%&$#_{}])/g, '$1').replace(/\\\\/g, ' ').replace(/\\[,;: ]/g, ' ')
        .replace(/\\(quad|qquad)\b/g, '\u2003').replace(/~/g, '\u00A0').replace(/\\[a-zA-Z]+\s*/g, '');
      const out = [];
      const parts = raw.split(/([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200D][\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200D\s\d.,;:!?()«»؟،؛-]*)/);
      for (const p of parts) {
        if (!p) continue;
        out.push(this.R(p, 'ord', Object.assign({ nor: true, rtl: ARABIC.test(p) }, over || {})));
      }
      return out;
    }

    cmd(n) {
      if (GREEK[n]) return this.R(GREEK[n], 'ord');
      if (NARY[n]) return { nary: true, chr: NARY[n][0], loc: NARY[n][1], kind: 'op' };
      if (n in SPACE) return this.R(SPACE[n], n === 'quad' || n === 'qquad' ? 'quad' : 'space', { sty: undefined });
      if (n === '!' || n === '/' || n === '-') return null;
      if (n === '\\') return null;
      if (IGNORE0.has(n)) return null;
      if (IGNORE1.has(n)) { this.rawGroup(); return null; }

      /* Real color support */
      if (n === 'color') {
        const col = parseColor(this.rawGroup());
        if (col) this.style = Object.assign({}, this.style, { color: col });
        return null;
      }
      if (n === 'textcolor' || n === 'colorbox') {
        const col = parseColor(this.rawGroup());
        const old = this.style;
        if (col && n === 'textcolor') this.style = Object.assign({}, old, { color: col });
        const x = this.arg();
        this.style = old;
        return this.X(x);
      }

      /* Real cancel / strike-through via OMML borderBox strike */
      if (n === 'cancel' || n === 'bcancel' || n === 'xcancel' || n === 'sout') {
        const e = this.arg();
        const strikes = n === 'sout' ? '<m:strikeH m:val="1"/>'
          : n === 'bcancel' ? '<m:strikeTLBR m:val="1"/>'
          : n === 'xcancel' ? '<m:strikeBLTR m:val="1"/><m:strikeTLBR m:val="1"/>'
          : '<m:strikeBLTR m:val="1"/>';
        return this.X(`<m:borderBox><m:borderBoxPr><m:hideTop m:val="1"/><m:hideBot m:val="1"/><m:hideLeft m:val="1"/><m:hideRight m:val="1"/>${strikes}</m:borderBoxPr><m:e>${e}</m:e></m:borderBox>`);
      }

      /* Quantum mechanics Dirac notation: \bra{x}, \ket{x}, \braket{a|b} */
      if (n === 'bra') return this.X(dXml('⟨', '|', this.arg()));
      if (n === 'ket') return this.X(dXml('|', '⟩', this.arg()));
      if (n === 'braket' || n === 'Braket') {
        const raw = this.rawGroup();
        const parts = raw.split('|');
        const rendered = parts.map((pt) => new Parser(pt).top()).join(runXml('∣', {}));
        return this.X(dXml('⟨', '⟩', rendered));
      }

      /* Electrical engineering phasor \phasor{angle} */
      if (n === 'phasor') {
        return this.X(runXml('∠', {}) + this.arg());
      }

      /* Chemistry \ce{H2O -> H+ + OH-} */
      if (n === 'ce') {
        const raw = this.rawGroup();
        const subP = new Parser(expandChem(raw));
        return this.X(subP.top());
      }

      /* Verbatim text */
      if (n === 'verb') {
        const raw = this.rawGroup();
        return this.R(raw, 'ord', { scr: 'monospace', sty: 'p' });
      }

      if (n === 'mathop' || n === 'mathrel' || n === 'mathbin' || n === 'mathord' || n === 'mathpunct' || n === 'mathclose' || n === 'mathopen') {
        return this.X(this.arg());
      }
      if (n === 'tag') {
        this.skipSp();
        if (this.isCh(this.peek(), '*')) this.i++;
        const raw = this.rawGroup();
        return [this.R('\u2003', 'quad', { sty: undefined }), ...this.textAtoms('(' + raw + ')')];
      }
      if (n === 'not') {
        this.skipSp();
        const t = this.peek();
        const NOT = { '=': '≠', in: '∉', ni: '∌', subset: '⊄', supset: '⊅', subseteq: '⊈', supseteq: '⊉', equiv: '≢', sim: '≁', approx: '≉', leq: '≰', le: '≰', geq: '≱', ge: '≱', mid: '∤', parallel: '∦', exists: '∄', to: '↛', cong: '≇' };
        const key = t ? t.v : '';
        if (t && NOT[key] && (t.k === 'cmd' || key === '=')) { this.i++; return this.R(NOT[key], 'rel'); }
        return null;
      }
      if (STYLE[n]) {
        const old = this.style;
        this.style = Object.assign({}, old, STYLE[n]);
        const x = this.arg();
        this.style = old;
        return this.X(x);
      }
      if (TEXTCMDS.has(n)) {
        const raw = this.rawGroup();
        const over = {};
        if (n === 'textbf') over.b = true;
        if (n === 'textit') over.i = true;
        return this.X(renderAtoms(this.textAtoms(raw, over)));
      }
      if (n === 'operatorname' || n === 'DeclareMathOperator') {
        let star = false;
        if (this.isCh(this.peek(), '*')) { this.i++; star = true; }
        const raw = this.rawGroup().replace(/\\[a-zA-Z]+/g, '').trim();
        const a = this.R(raw, 'ord', { sty: 'p', scr: undefined, nor: false });
        a.func = true;
        a.lim = star || /^(arg)?(max|min)$|^(argmax|argmin|ess ?sup|ess ?inf)$/.test(raw);
        return a;
      }
      if (FUNCS.has(n)) {
        if (n === 'mod') return [this.R('\u2009', 'space'), this.R('mod', 'ord', { sty: 'p' }), this.R('\u2009', 'space')];
        const a = this.R(FUNCNAME[n] || n, 'ord', { sty: 'p', scr: undefined });
        a.func = true;
        a.lim = LIMFUNCS.has(n);
        return a;
      }
      if (n === 'bmod') return [this.R('\u2009', 'space'), this.R('mod', 'ord', { sty: 'p' }), this.R('\u2009', 'space')];
      if (n === 'pmod' || n === 'pod') {
        const x = this.arg();
        return this.X(`${runXml('\u2003(', {})}${n === 'pmod' ? runXml('mod', { sty: 'p' }) + runXml('\u2009', {}) : ''}${x}${runXml(')', {})}`);
      }
      if (SYM[n]) {
        const [c, k] = SYM[n];
        return this.R(c, OPENS.has(n) ? 'open' : CLOSES.has(n) ? 'close' : k);
      }
      switch (n) {
        case '{': return this.R('{', 'open');
        case '}': return this.R('}', 'close');
        case '|': return this.R('‖', 'ord');
        case '%': case '$': case '&': case '#': case '_': return this.R(n, 'ord');
        case 'frac': case 'dfrac': case 'tfrac': case 'cfrac': {
          const a = this.arg(); const b = this.arg();
          return this.X(`<m:f><m:num>${a}</m:num><m:den>${b}</m:den></m:f>`);
        }
        case 'binom': case 'dbinom': case 'tbinom': {
          const a = this.arg(); const b = this.arg();
          return this.X(dXml('(', ')', `<m:f><m:fPr><m:type m:val="noBar"/></m:fPr><m:num>${a}</m:num><m:den>${b}</m:den></m:f>`));
        }
        case 'sqrt': {
          this.skipSp();
          let deg = null;
          if (this.isCh(this.peek(), '[')) {
            this.i++;
            const s = this.seq((t) => this.isCh(t, ']'));
            this.i++;
            deg = renderAtoms(s);
          }
          const e = this.arg();
          return this.X(deg
            ? `<m:rad><m:radPr><m:degHide m:val="0"/></m:radPr><m:deg>${deg}</m:deg><m:e>${e}</m:e></m:rad>`
            : `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${e}</m:e></m:rad>`);
        }
        case 'left': {
          const open = this.delim();
          const s = this.seq();
          let close = '';
          if (this.isCmd(this.peek(), 'right')) { this.i++; close = this.delim(); }
          return this.X(dXml(open, close, renderAtoms(s)));
        }
        case 'middle': { const d = this.delim(); return d ? this.R(d, 'ord') : null; }
        case 'big': case 'Big': case 'bigg': case 'Bigg': case 'bigl': case 'Bigl': case 'biggl': case 'Biggl':
        case 'bigr': case 'Bigr': case 'biggr': case 'Biggr': case 'bigm': case 'Bigm': {
          const d = this.delim();
          if (!d) return null;
          return this.R(d, '([{⟨⌈⌊'.includes(d) ? 'open' : ')]}⟩⌉⌋'.includes(d) ? 'close' : 'ord');
        }
        case 'overline': case 'underline': {
          const e = this.arg();
          return this.X(`<m:bar><m:barPr><m:pos m:val="${n === 'overline' ? 'top' : 'bot'}"/></m:barPr><m:e>${e}</m:e></m:bar>`);
        }
        case 'stackrel': case 'overset': {
          const a = this.arg(); const b = this.arg();
          return this.X(`<m:limUpp><m:e>${b}</m:e><m:lim>${a}</m:lim></m:limUpp>`);
        }
        case 'underset': {
          const a = this.arg(); const b = this.arg();
          return this.X(`<m:limLow><m:e>${b}</m:e><m:lim>${a}</m:lim></m:limLow>`);
        }
        case 'xrightarrow': case 'xleftarrow': case 'xRightarrow': case 'xLeftarrow': case 'xleftrightarrow': {
          this.skipSp();
          let below = null;
          if (this.isCh(this.peek(), '[')) {
            this.i++;
            below = renderAtoms(this.seq((t) => this.isCh(t, ']')));
            this.i++;
          }
          const above = this.arg();
          const chr = { xrightarrow: '→', xleftarrow: '←', xRightarrow: '⇒', xLeftarrow: '⇐', xleftrightarrow: '↔' }[n];
          let x = `<m:limUpp><m:e>${runXml(chr, {})}</m:e><m:lim>${above}</m:lim></m:limUpp>`;
          if (below != null) x = `<m:limLow><m:e>${x}</m:e><m:lim>${below}</m:lim></m:limLow>`;
          return this.X(x);
        }
        case 'boxed': return this.X(`<m:borderBox><m:e>${this.arg()}</m:e></m:borderBox>`);
        case 'substack': case 'shortstack': {
          const rows = this.rowsFromGroup();
          return this.X(eqArrXml(rows.map((r) => r.join(''))));
        }
        case 'begin': return this.env(this.rawGroup().trim());
        case 'end': this.rawGroup(); return null;
        case 'cdots': return this.R('⋯', 'ord');
        default:
          if (ACC[n]) {
            return this.X(`<m:acc><m:accPr><m:chr m:val="${ACC[n]}"/></m:accPr><m:e>${this.arg()}</m:e></m:acc>`);
          }
          if (GROUPCHR[n]) {
            const [chr, pos] = GROUPCHR[n];
            const e = this.arg();
            const a = this.X(`<m:groupChr><m:groupChrPr><m:chr m:val="${chr}"/><m:pos m:val="${pos}"/><m:vertJc m:val="${pos === 'top' ? 'bot' : 'top'}"/></m:groupChrPr><m:e>${e}</m:e></m:groupChr>`);
            a.lim = true;
            return a;
          }
          this.warnings.push('\\' + n);
          return this.R(n, 'ord', { sty: 'p' });
      }
    }

    rowsFromGroup() {
      this.skipSp();
      if (!this.isCh(this.peek(), '{')) return [[this.arg()]];
      this.i++;
      return this.rows(true);
    }

    rows(inGroup) {
      const rows = [[]];
      let guard = 0;
      for (;;) {
        if (++guard > 100000) break;
        const cell = this.seq();
        rows[rows.length - 1].push(renderAtoms(cell));
        const t = this.peek();
        if (!t) break;
        if (this.isCh(t, '&')) { this.i++; continue; }
        if (this.isCmd(t, '\\')) { this.i++; this.skipOptLen(); rows.push([]); continue; }
        if (this.isCmd(t, 'end')) { this.i++; this.rawGroup(); break; }
        if (this.isCh(t, '}')) { this.i++; if (inGroup) break; continue; }
        this.i++;
      }
      const last = rows[rows.length - 1];
      if (rows.length > 1 && last.every((c) => !c)) rows.pop();
      return rows;
    }

    env(name) {
      const base = name.replace(/\*$/, '');
      if (base === 'array' || base === 'subarray' || base === 'tabular') {
        this.skipSp();
        if (this.isCh(this.peek(), '[')) { while (this.peek() && !this.isCh(this.peek(), ']')) this.i++; this.i++; }
        this.rawGroup();
      }
      if (base === 'alignat' || base === 'alignedat') this.rawGroup();
      const rows = this.rows(false);
      const ncols = Math.max(1, ...rows.map((r) => r.length));
      if (MATRIX[base]) {
        const [b, e] = MATRIX[base];
        const m = matrixXml(rows, ncols, ['center']);
        return this.X(b || e ? dXml(b, e, m) : m);
      }
      if (base === 'cases' || base === 'dcases' || base === 'rcases' || base === 'drcases') {
        const m = matrixXml(rows, ncols, ['left']);
        return this.X(base[0] === 'r' || base === 'drcases' ? dXml('', '}', m) : dXml('{', '', m));
      }
      if (ALIGNED.has(base)) {
        const jcs = [];
        for (let c = 0; c < ncols; c++) jcs.push(c % 2 === 0 ? 'right' : 'left');
        return this.X(matrixXml(rows, ncols, jcs));
      }
      if (GATHER.has(base)) return this.X(eqArrXml(rows.map((r) => r.join(''))));
      if (SINGLE.has(base)) {
        return rows.length > 1 ? this.X(eqArrXml(rows.map((r) => r.join('')))) : this.X(rows[0].join(''));
      }
      this.warnings.push('\\begin{' + name + '}');
      return rows.length > 1 || ncols > 1 ? this.X(matrixXml(rows, ncols, ['center'])) : this.X(rows[0].join(''));
    }

    top() {
      const rows = [[]];
      let guard = 0;
      while (this.i < this.t.length && ++guard < 100000) {
        const cell = this.seq();
        rows[rows.length - 1].push(renderAtoms(cell));
        const t = this.peek();
        if (!t) break;
        if (this.isCmd(t, '\\')) { this.i++; this.skipOptLen(); rows.push([]); continue; }
        this.i++;
      }
      const flat = rows.map((r) => r.join(''));
      while (flat.length > 1 && !flat[flat.length - 1]) flat.pop();
      return flat.length > 1 ? eqArrXml(flat) : flat[0] || '';
    }
  }

  MDW.latexToOmml = function (tex, opts) {
    if (opts) {
      if (opts.latinFont) cfg.latinFont = opts.latinFont;
      if (opts.faFont) cfg.faFont = opts.faFont;
    }
    let src = String(tex == null ? '' : tex).replace(/(^|[^\\])%.*$/gm, '$1').trim();
    src = src.replace(/^\$\$?|\$\$?$/g, '').trim();
    const p = new Parser(src);
    const inner = p.top();
    return { xml: inner ? `<m:oMath>${inner}</m:oMath>` : '', warnings: p.warnings };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
