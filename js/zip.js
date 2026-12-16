/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* ZIP writer supporting native Deflate-Raw compression (CompressionStream) + Sync Store fallback */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  const CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    CRC_TABLE[n] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  const u16 = (v) => [v & 255, (v >>> 8) & 255];
  const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];

  function dosNow() {
    const d = new Date();
    const yr = Math.max(0, d.getFullYear() - 1980);
    const dosDate = (yr << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    return { dosDate, dosTime };
  }

  function assembleZip(entries) {
    const parts = [];
    const central = [];
    let off = 0;
    const { dosDate, dosTime } = dosNow();

    for (const e of entries) {
      const local = new Uint8Array([
        0x50, 0x4b, 3, 4,
        ...u16(20), ...u16(0x0800), ...u16(e.method),
        ...u16(dosTime), ...u16(dosDate),
        ...u32(e.crc), ...u32(e.comp.length), ...u32(e.uncompSize),
        ...u16(e.name.length), ...u16(0),
      ]);
      parts.push(local, e.name, e.comp);
      central.push({ name: e.name, crc: e.crc, compSize: e.comp.length, uncompSize: e.uncompSize, method: e.method, off });
      off += local.length + e.name.length + e.comp.length;
    }

    const cdStart = off;
    for (const c of central) {
      const h = new Uint8Array([
        0x50, 0x4b, 1, 2,
        ...u16(20), ...u16(20), ...u16(0x0800), ...u16(c.method),
        ...u16(dosTime), ...u16(dosDate),
        ...u32(c.crc), ...u32(c.compSize), ...u32(c.uncompSize),
        ...u16(c.name.length), ...u16(0), ...u16(0),
        ...u16(0), ...u16(0), ...u32(0), ...u32(c.off),
      ]);
      parts.push(h, c.name);
      off += h.length + c.name.length;
    }

    const cdSize = off - cdStart;
    parts.push(new Uint8Array([
      0x50, 0x4b, 5, 6,
      ...u16(0), ...u16(0),
      ...u16(central.length), ...u16(central.length),
      ...u32(cdSize), ...u32(cdStart), ...u16(0),
    ]));

    let total = 0;
    for (const p of parts) total += p.length;
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  async function deflateRaw(bytes) {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(bytes);
    w.close();
    const res = new Response(cs.readable);
    return new Uint8Array(await res.arrayBuffer());
  }

  const ALREADY_COMPRESSED = /\.(png|jpe?g|gif|webp|zip|gz)$/i;

  MDW.zip = function (files) {
    const enc = new TextEncoder();
    const entries = files.map((f) => {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      return { name, comp: data, uncompSize: data.length, crc: crc32(data), method: 0 };
    });
    return assembleZip(entries);
  };

  MDW.zipAsync = async function (files, compress) {
    if (compress === false || typeof CompressionStream === 'undefined') {
      return MDW.zip(files);
    }
    const enc = new TextEncoder();
    const entries = await Promise.all(files.map(async (f) => {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      if (data.length > 128 && !ALREADY_COMPRESSED.test(f.name)) {
        try {
          const comp = await deflateRaw(data);
          if (comp.length < data.length) {
            return { name, comp, uncompSize: data.length, crc, method: 8 };
          }
        } catch (e) { /* fallback to store */ }
      }
      return { name, comp: data, uncompSize: data.length, crc, method: 0 };
    }));
    return assembleZip(entries);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
