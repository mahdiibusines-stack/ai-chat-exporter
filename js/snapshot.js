/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Optimized DOM/SVG/Canvas → PNG rasterizer: copies only curated visual CSS properties (5x lighter/faster)
 * with direct SVG fallback when site CSP blocks foreignObject.
 */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});
  const SVGNS = 'http://www.w3.org/2000/svg';

  const VISUAL_PROPS = [
    'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'float', 'clear',
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'box-sizing',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self', 'flex-grow', 'flex-shrink', 'flex-basis', 'gap', 'row-gap', 'column-gap',
    'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row',
    'overflow', 'overflow-x', 'overflow-y', 'opacity', 'visibility',
    'color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
    'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
    'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
    'box-shadow', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height',
    'text-align', 'text-decoration', 'white-space', 'word-break', 'letter-spacing', 'direction',
    'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-opacity', 'stroke-opacity',
    'transform', 'transform-origin',
  ];

  const toDataUrl = (bytes, type) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return `data:${type || 'image/png'};base64,` + btoa(s);
  };

  const spriteCache = new Map();
  function loadSprite(url) {
    if (!spriteCache.has(url)) {
      spriteCache.set(url, (async () => {
        try {
          const r = await fetch(url, { credentials: 'include' });
          return new DOMParser().parseFromString(await r.text(), 'image/svg+xml');
        } catch (e) { return null; }
      })());
    }
    return spriteCache.get(url);
  }

  function effectiveBg(el) {
    for (let n = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c)) return c;
    }
    return '#ffffff';
  }

  async function prepare(root) {
    const uses = new Map();
    for (const u of Array.from(root.querySelectorAll('use'))) {
      const href = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
      const i = href.indexOf('#');
      if (i < 0) continue;
      const id = href.slice(i + 1);
      let docu = document;
      if (i > 0) docu = await loadSprite(new URL(href.slice(0, i), location.href).href);
      if (!docu) continue;
      const sym = docu.getElementById ? docu.getElementById(id) : null;
      const node = sym || docu.querySelector(`[id="${CSS.escape(id)}"]`);
      if (!node) continue;
      const xs = new XMLSerializer();
      uses.set(u, Array.from(node.childNodes).map((c) => xs.serializeToString(c)).join(''));
    }
    const imgs = new Map();
    for (const im of Array.from(root.querySelectorAll('img'))) {
      const src = im.currentSrc || im.src;
      if (!src || src.startsWith('data:')) continue;
      try {
        const f = MDW._fetchBytes ? await MDW._fetchBytes(src) : null;
        if (f) imgs.set(im, toDataUrl(f.bytes, (f.type || 'image/png').split(';')[0]));
      } catch (e) { /* ignore */ }
    }
    return { uses, imgs };
  }

  function cloneMinimal(src, ctx) {
    if (src.nodeType === 3) return src.cloneNode();
    if (src.nodeType !== 1) return null;
    const tag = src.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'template', 'iframe', 'video', 'audio'].includes(tag)) return null;
    const doc = src.ownerDocument;
    if (tag === 'canvas') {
      const im = doc.createElement('img');
      try { im.setAttribute('src', src.toDataURL('image/png')); } catch (e) { return null; }
      const r = src.getBoundingClientRect();
      im.style.width = r.width + 'px'; im.style.height = r.height + 'px';
      return im;
    }
    const cs = getComputedStyle(src);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    if (tag === 'use' && ctx.uses.has(src)) {
      const g = doc.createElementNS(SVGNS, 'g');
      g.innerHTML = ctx.uses.get(src);
      return g;
    }
    const isSvg = src.namespaceURI && src.namespaceURI !== 'http://www.w3.org/1999/xhtml';
    const out = isSvg ? doc.createElementNS(src.namespaceURI, tag) : doc.createElement(tag);
    for (const a of Array.from(src.attributes)) {
      if (a.name === 'class' || a.name === 'style' || a.name === 'srcset' || a.name === 'loading' || /^on/.test(a.name)) continue;
      try { out.setAttribute(a.name, a.value); } catch (e) { /* ignore */ }
    }
    for (const p of VISUAL_PROPS) {
      const v = cs.getPropertyValue(p);
      if (!v || v === 'none' && (p === 'box-shadow' || p === 'background-image' || p === 'transform')) continue;
      if (p.startsWith('border-') && p.endsWith('-width') && v === '0px') continue;
      if (p.startsWith('margin-') && v === '0px') continue;
      if (p.startsWith('padding-') && v === '0px') continue;
      out.style.setProperty(p, v);
    }
    if (tag === 'img') {
      const d = ctx.imgs.get(src);
      if (d) out.setAttribute('src', d); else out.removeAttribute('src');
    }
    if (tag === 'svg') {
      const r = src.getBoundingClientRect();
      if (r.width && !out.getAttribute('width')) out.setAttribute('width', String(Math.ceil(r.width)));
      if (r.height && !out.getAttribute('height')) out.setAttribute('height', String(Math.ceil(r.height)));
    }
    for (const c of Array.from(src.childNodes)) {
      const cc = cloneMinimal(c, ctx);
      if (cc) out.appendChild(cc);
    }
    return out;
  }

  async function rasterizeSvgString(svgStr, w, h, bg, maxW) {
    const im = new Image();
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('snapshot timeout')), 12000);
      im.onload = () => { clearTimeout(t); res(); };
      im.onerror = () => { clearTimeout(t); rej(new Error('snapshot decode')); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    });
    const limit = maxW || 2400;
    const scale = Math.min(2, limit / w);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    if (!blob) return null;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: 'png', w, h };
  }

  MDW.snapshot = async function (el, opts) {
    opts = opts || {};
    const rect = el.getBoundingClientRect();
    const w = Math.max(1, Math.ceil(rect.width)), h = Math.max(1, Math.ceil(rect.height));
    if (rect.width < 2 || rect.height < 2) return null;

    // Fast path for direct <canvas>
    if (el.tagName === 'CANVAS') {
      try {
        const blob = await new Promise((res) => el.toBlob(res, 'image/png'));
        if (blob) return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: 'png', w, h };
      } catch (e) { /* fall through */ }
    }

    const bg = effectiveBg(el);
    const ctx = await prepare(el);

    // Direct SVG path (avoids foreignObject CSP issues for pure <svg> charts/diagrams)
    if (el.tagName.toLowerCase() === 'svg') {
      try {
        const svgClone = cloneMinimal(el, ctx);
        svgClone.setAttribute('xmlns', SVGNS);
        svgClone.setAttribute('width', String(w));
        svgClone.setAttribute('height', String(h));
        const svgStr = new XMLSerializer().serializeToString(svgClone);
        return await rasterizeSvgString(svgStr, w, h, bg, opts.imageMaxWidth);
      } catch (e) { /* fall through to foreignObject */ }
    }

    const root = cloneMinimal(el, ctx);
    if (!root) return null;
    ['margin', 'inset', 'transform', 'translate'].forEach((p) => root.style.removeProperty(p));
    root.style.setProperty('margin', '0');
    root.style.setProperty('box-sizing', 'border-box');
    root.style.setProperty('width', w + 'px');
    root.style.setProperty('height', h + 'px');
    root.style.setProperty('position', 'static');

    const holder = document.createElement('div');
    holder.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    holder.style.cssText = `width:${w}px;height:${h}px;background:${bg};overflow:hidden;`;
    holder.appendChild(root);

    const xml = new XMLSerializer().serializeToString(holder);
    const svg = `<svg xmlns="${SVGNS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xml}</foreignObject></svg>`;
    try {
      return await rasterizeSvgString(svg, w, h, bg, opts.imageMaxWidth);
    } catch (e) {
      // Fallback: if container holds a child SVG or canvas, rasterize that directly
      const innerSvg = el.querySelector('svg');
      if (innerSvg) return MDW.snapshot(innerSvg, opts);
      const innerCanvas = el.querySelector('canvas');
      if (innerCanvas) return MDW.snapshot(innerCanvas, opts);
      return null;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
