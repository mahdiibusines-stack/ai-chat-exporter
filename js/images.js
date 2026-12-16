/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Downloads images referenced in AST, handles MV3 service worker messaging safely,
 * resizes to configured max width, and compresses to PNG/JPEG.
 */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const b64ToBytes = (b64) => {
    const s = atob(b64);
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  };

  const kind = (b) => {
    if (!b || b.length < 4) return null;
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
    if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
    return null;
  };

  async function fetchBytes(url) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 12000);
      const r = await fetch(url, { credentials: 'include', signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) return { bytes: new Uint8Array(await r.arrayBuffer()), type: r.headers.get('content-type') || '' };
    } catch (e) { /* fall through to background fetch */ }

    if (G.chrome && chrome.runtime && chrome.runtime.sendMessage) {
      const res = await new Promise((resolve) => {
        try {
          chrome.runtime.sendMessage({ type: 'mahdi-fetch', url }, (x) => {
            if (chrome.runtime.lastError) { resolve(null); return; }
            resolve(x || null);
          });
        } catch (e) { resolve(null); }
      });
      if (res && res.ok && res.b64) return { bytes: b64ToBytes(res.b64), type: res.type || '' };
    }
    return null;
  }

  MDW._fetchBytes = fetchBytes;

  function loadImage(blob) {
    return new Promise((resolve, reject) => {
      const u = URL.createObjectURL(blob);
      const im = new Image();
      const t = setTimeout(() => { URL.revokeObjectURL(u); reject(new Error('decode timeout')); }, 12000);
      im.onload = () => { clearTimeout(t); resolve({ im, u }); };
      im.onerror = () => { clearTimeout(t); URL.revokeObjectURL(u); reject(new Error('decode')); };
      im.src = u;
    });
  }

  async function normalise(bytes, type, opts) {
    opts = opts || {};
    const maxW = Math.max(400, parseInt(opts.imageMaxWidth, 10) || 1800);
    const fmt = opts.imageFormat || 'auto'; // 'auto' | 'png' | 'jpeg'
    const quality = Math.min(1, Math.max(0.4, parseFloat(opts.imageQuality) || 0.88));
    const k = kind(bytes);
    const blob = new Blob([bytes], { type: type || (k ? 'image/' + k : 'application/octet-stream') });
    const { im, u } = await loadImage(blob);
    let w = im.naturalWidth || 600, h = im.naturalHeight || 400;
    try {
      // Keep native PNG/JPEG/GIF untouched if within size limits and matching preferred format
      if (k && w <= maxW && (fmt === 'auto' || fmt === k || (fmt === 'jpeg' && k === 'jpeg'))) {
        return { bytes, ext: k === 'jpeg' ? 'jpeg' : k, w, h };
      }
      const scale = Math.min(1, maxW / w);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      const ctx = c.getContext('2d');
      const useJpeg = fmt === 'jpeg' || (fmt === 'auto' && k === 'jpeg');
      if (useJpeg) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(im, 0, 0, c.width, c.height);
      const mime = useJpeg ? 'image/jpeg' : 'image/png';
      const out = await new Promise((res) => c.toBlob(res, mime, useJpeg ? quality : undefined));
      if (!out) return null;
      return { bytes: new Uint8Array(await out.arrayBuffer()), ext: useJpeg ? 'jpeg' : 'png', w: c.width, h: c.height };
    } finally {
      URL.revokeObjectURL(u);
    }
  }

  function walk(blocks, fn) {
    for (const b of blocks || []) {
      if (b.t === 'img') fn(b);
      else if (b.items) b.items.forEach((it) => walk(it, fn));
      else if (b.blocks) walk(b.blocks, fn);
    }
  }

  MDW.countImages = (blocks) => { let n = 0; walk(blocks, () => n++); return n; };

  MDW.resolveImages = async function (blocks, opts, onProgress) {
    const list = [];
    walk(blocks, (b) => list.push(b));
    if (!list.length) return 0;
    const cache = new Map();
    let done = 0;
    await Promise.all(list.map(async (b) => {
      try {
        if (b.el) {
          b.img = await MDW.snapshot(b.el, opts);
        } else if (b.src) {
          if (!cache.has(b.src)) {
            cache.set(b.src, (async () => {
              const f = await fetchBytes(b.src);
              return f ? normalise(f.bytes, (f.type || '').split(';')[0], opts) : null;
            })());
          }
          b.img = await cache.get(b.src);
        }
      } catch (e) { b.img = null; }
      done++;
      if (onProgress) onProgress(done, list.length);
    }));
    return list.filter((b) => !b.img).length;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
