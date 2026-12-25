// Machine file encoders and decoders. Internal data: absolute 0.1 mm integers, y down.
// Record layouts follow the published format notes and pyembroidery (MIT), which was also
// used once during the build as an independent reader. None of this has been run on a
// physical machine by this project.
import { CMD } from "./compile.js";
import { JEF_PALETTE, PEC_PALETTE } from "./palettes.js";

class Bytes {
  constructor() { this.buf = new Uint8Array(65536); this.n = 0; }
  u8(...values) {
    if (this.n + values.length > this.buf.length) { const b = new Uint8Array(this.buf.length * 2 + values.length); b.set(this.buf); this.buf = b; }
    for (const v of values) this.buf[this.n++] = v & 0xff;
  }
  u16(v) { this.u8(v, v >> 8); }
  u24(v) { this.u8(v, v >> 8, v >> 16); }
  u32(v) { this.u8(v, v >> 8, v >> 16, v >> 24); }
  text(s) { for (const c of s) this.u8(c.charCodeAt(0)); }
  fill(v, times) { for (let i = 0; i < times; i++) this.u8(v); }
  done() { return this.buf.slice(0, this.n); }
}
const ascii = (s, n) => String(s || "DESIGN").replace(/[^\x20-\x7e]/g, "").trim().slice(0, n) || "DESIGN";

// Splits every move so no record goes past the format limit, then calls emit(dx, dy, cmd).
const eachRecord = (p, limit, emit) => {
  let px = p.ox || 0, py = p.oy || 0;
  const ox = px, oy = py;
  px = ox; py = oy;
  for (let i = 0; i < p.count; i++) {
    const c = p.cmd[i];
    const dx = p.x[i] - px, dy = p.y[i] - py;
    const moves = c === CMD.STITCH || c === CMD.JUMP || c === CMD.SEQUIN;
    if (moves || dx || dy) {
      const parts = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / limit));
      let sx = 0, sy = 0;
      for (let k = 1; k <= parts; k++) {
        const tx = Math.round((dx * k) / parts), ty = Math.round((dy * k) / parts);
        const last = k === parts;
        emit(tx - sx, ty - sy, last && moves ? c : CMD.JUMP);
        sx = tx; sy = ty;
      }
    }
    if (!moves) emit(0, 0, c);
    px = p.x[i]; py = p.y[i];
  }
};
const size = (p) => {
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0, first = true;
  for (let i = 0; i < p.count; i++) if (p.cmd[i] === CMD.STITCH) {
    if (first) { x0 = x1 = p.x[i]; y0 = y1 = p.y[i]; first = false; }
    x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]);
  }
  return { x0, x1, y0, y1 };
};
const centred = (p) => { const b = size(p); return { ...p, ox: Math.round((b.x0 + b.x1) / 2), oy: Math.round((b.y0 + b.y1) / 2) }; };

const collector = () => {
  const x = [], y = [], cmd = [];
  let cx = 0, cy = 0;
  return {
    move(dx, dy, c) { cx += dx; cy += dy; x.push(cx); y.push(cy); cmd.push(c); },
    mark(c) { x.push(cx); y.push(cy); cmd.push(c); },
    get last() { return cmd[cmd.length - 1]; },
    drop(n) { x.length -= n; y.length -= n; cmd.length -= n; },
    done(extra = {}) {
      if (cmd[cmd.length - 1] !== CMD.END) this.mark(CMD.END);
      return { x: Int32Array.from(x), y: Int32Array.from(y), cmd: Uint8Array.from(cmd), obj: new Uint16Array(x.length), count: x.length, ...extra };
    },
  };
};

// ================= Tajima header shared by DST and DSB =================
const tajimaHeader = (out, p, name, records) => {
  const b = size(p), last = Math.max(0, p.count - 1);
  const pad = (v, n) => String(Math.abs(Math.round(v))).padStart(n, " ");
  let colors = 0;
  for (let i = 0; i < p.count; i++) if (p.cmd[i] === CMD.COLOR || p.cmd[i] === CMD.STOP) colors++;
  const ax = p.count ? p.x[last] : 0, ay = p.count ? -p.y[last] : 0;
  out.text(`LA:${ascii(name, 16).padEnd(16)}\rST:${pad(records, 7)}\rCO:${pad(colors, 3)}\r`);
  out.text(`+X:${pad(Math.max(0, b.x1), 5)}\r-X:${pad(Math.min(0, b.x0), 5)}\r+Y:${pad(Math.max(0, -b.y0), 5)}\r-Y:${pad(Math.min(0, -b.y1), 5)}\r`);
  out.text(`AX:${ax < 0 ? "-" : "+"}${pad(ax, 5)}\rAY:${ay < 0 ? "-" : "+"}${pad(ay, 5)}\rMX:+    0\rMY:+    0\rPD:******\r`);
  out.u8(0x1a);
  out.fill(0x20, 512 - out.n);
};
const readTajimaHeader = (bytes) => {
  const text = String.fromCharCode(...bytes.subarray(0, 125));
  const field = (k) => text.match(new RegExp(`${k.replace("+", "\\+")}:([^\\r\\x1a]*)`))?.[1]?.trim();
  if (!text.startsWith("LA:")) throw new Error("BAD_HEADER");
  return { name: field("LA"), stitches: +field("ST") || 0, colorChanges: +field("CO") || 0 };
};

// ================= DST (Tajima): 3 bytes per record, max 12.1 mm =================
// Each axis is written as a sum of +-81, 27, 9, 3, 1 (balanced ternary).
const DST_BITS = { // value: [byte, bit for +x, -x, +y, -y]
  81: [2, 2, 3, 5, 4], 27: [1, 2, 3, 5, 4], 9: [0, 2, 3, 5, 4], 3: [1, 0, 1, 7, 6], 1: [0, 0, 1, 7, 6],
};
const DST_STEPS = [81, 27, 9, 3, 1];
export const dstRecord = (dx, dy, flags = 0x03) => {
  if (Math.abs(dx) > 121 || Math.abs(dy) > 121) throw new RangeError("DST_MOVE_TOO_LONG");
  const b = [0, 0, flags];
  let x = dx, y = -dy; // file y points up
  for (const v of DST_STEPS) {
    const [byte, px, nx, py, ny] = DST_BITS[v], half = (v - 1) / 2;
    if (x > half) { b[byte] |= 1 << px; x -= v; } else if (x < -half) { b[byte] |= 1 << nx; x += v; }
    if (y > half) { b[byte] |= 1 << py; y -= v; } else if (y < -half) { b[byte] |= 1 << ny; y += v; }
  }
  return b;
};
const encodeDst = (p, name) => {
  const body = new Bytes();
  let records = 0, sequinMode = false;
  const rec = (b) => { body.u8(...b); records++; };
  eachRecord(p, 121, (dx, dy, c) => {
    if (sequinMode && (c === CMD.TRIM || c === CMD.COLOR || c === CMD.STOP || c === CMD.END || c === CMD.JUMP)) { rec([0, 0, 0x43]); sequinMode = false; }
    if (c === CMD.STITCH) rec(dstRecord(dx, dy));
    else if (c === CMD.JUMP) rec(dstRecord(dx, dy, 0x83));
    else if (c === CMD.SEQUIN) { if (!sequinMode) { rec([0, 0, 0x43]); sequinMode = true; } rec(dstRecord(dx, dy, 0x83)); }
    else if (c === CMD.COLOR || c === CMD.STOP) rec([0, 0, 0xc3]);
    else if (c === CMD.TRIM) { rec(dstRecord(2, 2, 0x83)); rec(dstRecord(-4, -4, 0x83)); rec(dstRecord(2, 2, 0x83)); } // three jumps with no net move
    else if (c === CMD.END) rec([0, 0, 0xf3]);
  });
  const out = new Bytes();
  tajimaHeader(out, p, name, records);
  const head = out.done(), data = body.done(), all = new Uint8Array(head.length + data.length);
  all.set(head); all.set(data, head.length);
  return all;
};
const decodeDst = (bytes) => {
  const header = readTajimaHeader(bytes), out = collector();
  let sequinMode = false, jumps = [];
  const flush = () => { jumps.forEach(([dx, dy]) => out.move(dx, dy, CMD.JUMP)); jumps = []; };
  for (let i = 512; i + 2 < bytes.length; i += 3) {
    const b = [bytes[i], bytes[i + 1], bytes[i + 2]];
    if ((b[2] & 0xf3) === 0xf3) break;
    let dx = 0, dy = 0;
    for (const v of DST_STEPS) {
      const [byte, px, nx, py, ny] = DST_BITS[v];
      if (b[byte] & (1 << px)) dx += v; if (b[byte] & (1 << nx)) dx -= v;
      if (b[byte] & (1 << py)) dy -= v; if (b[byte] & (1 << ny)) dy += v;
    }
    const kind = b[2] & 0xc3;
    if (kind === 0x43) { flush(); sequinMode = !sequinMode; }
    else if (kind === 0xc3) { flush(); out.mark(CMD.COLOR); }
    else if (kind === 0x83 && sequinMode) out.move(dx, dy, CMD.SEQUIN);
    else if (kind === 0x83) {
      jumps.push([dx, dy]);
      const t = jumps.slice(-3);
      // small there-and-back jumps with no net move mean "cut the thread"
      if (t.length === 3 && t.every(([a, c]) => Math.abs(a) <= 4 && Math.abs(c) <= 4 && a) && t.reduce((s, m) => s + m[0], 0) === 0 && t.reduce((s, m) => s + m[1], 0) === 0) {
        jumps.length -= 3; flush(); out.mark(CMD.TRIM);
      }
    } else { flush(); out.move(dx, dy, CMD.STITCH); }
  }
  flush();
  return out.done({ header });
};

// ================= DSB (Barudan): control, y, x; max 12.7 mm =================
const encodeDsb = (p, name) => {
  const body = new Bytes();
  let records = 0, needle = 1;
  const rec = (...b) => { body.u8(...b); records++; };
  const move = (dx, dy, code) => rec(0x80 | code | (dy > 0 ? 0x40 : 0) | (dx < 0 ? 0x20 : 0), Math.abs(dy), Math.abs(dx));
  eachRecord(p, 127, (dx, dy, c) => {
    if (c === CMD.STITCH) move(dx, dy, 0);
    else if (c === CMD.JUMP || c === CMD.SEQUIN) move(dx, dy, 1);
    else if (c === CMD.TRIM) rec(0xe7, 0, 0);
    else if (c === CMD.STOP) rec(0xe8, 0, 0);
    else if (c === CMD.COLOR) { needle = (needle % 15) + 1; rec(0xe8 + needle, 0, 0); }
    else if (c === CMD.END) rec(0xf8, 0, 0);
  });
  const out = new Bytes();
  tajimaHeader(out, p, name, records);
  const data = body.done();
  for (const b of data) out.u8(b);
  return out.done();
};
const decodeDsb = (bytes) => {
  const header = readTajimaHeader(bytes), out = collector();
  for (let i = 512; i + 2 < bytes.length; i += 3) {
    const c = bytes[i];
    if (c === 0xf8) break;
    if (c === 0xe7) out.mark(CMD.TRIM);
    else if (c === 0xe8) out.mark(CMD.STOP);
    else if (c > 0xe8 && c < 0xf8) out.mark(CMD.COLOR);
    else {
      const dy = c & 0x40 ? bytes[i + 1] : -bytes[i + 1], dx = c & 0x20 ? -bytes[i + 2] : bytes[i + 2];
      out.move(dx, dy, (c & 0x1f) === 1 ? CMD.JUMP : CMD.STITCH);
    }
  }
  return out.done({ header });
};

// ================= EXP (Melco): signed byte pairs, 0x80 = control =================
const s8 = (b) => (b > 127 ? b - 256 : b);
const encodeExp = (p) => {
  const out = new Bytes();
  eachRecord(p, 127, (dx, dy, c) => {
    if (c === CMD.STITCH) out.u8(dx, -dy);
    else if (c === CMD.JUMP || c === CMD.SEQUIN) out.u8(0x80, 0x04, dx, -dy);
    else if (c === CMD.TRIM) out.u8(0x80, 0x80, 0x07, 0x00);
    else if (c === CMD.COLOR || c === CMD.STOP) out.u8(0x80, 0x01, 0x00, 0x00);
  });
  return out.done();
};
const decodeExp = (b) => {
  if (b.length % 2) throw new Error("BAD_STITCH_DATA"); // every EXP record has an even length
  const out = collector();
  for (let i = 0; i + 1 < b.length; ) {
    if (b[i] !== 0x80) { out.move(s8(b[i]), -s8(b[i + 1]), CMD.STITCH); i += 2; continue; }
    const code = b[i + 1], dx = s8(b[i + 2] ?? 0), dy = -s8(b[i + 3] ?? 0);
    if (code === 0x80) out.mark(CMD.TRIM);
    else if (code === 0x02) out.move(dx, dy, CMD.STITCH);
    else if (code === 0x04) out.move(dx, dy, CMD.JUMP);
    else if (code === 0x01) { out.mark(CMD.COLOR); if (dx || dy) out.move(dx, dy, CMD.JUMP); }
    else throw new Error("BAD_STITCH_DATA");
    i += 4;
  }
  return out.done({ header: {} });
};

// ================= Palettes =================
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const nearest = (hex, palette, avoid) => {
  const [r, g, b] = rgb(hex);
  let best = 1, d = Infinity;
  for (let i = 1; i < palette.length; i++) {
    if (i === avoid) continue;
    const [r2, g2, b2] = rgb(palette[i]), rm = (r + r2) / 2;
    const e = (2 + rm / 256) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (2 + (255 - rm) / 256) * (b - b2) ** 2;
    if (e < d) { d = e; best = i; }
  }
  return best;
};
// Colour list including machine stops (a stop repeats the thread in use)
const blocksOf = (p, palette) => {
  const list = [];
  let c = 0, prev = 0;
  const add = (hex) => { prev = nearest(hex || "#000000", palette, prev); list.push(prev); };
  add(p.colors?.[0]?.hex);
  for (let i = 0; i < p.count; i++) if (p.cmd[i] === CMD.COLOR) add(p.colors?.[++c]?.hex); else if (p.cmd[i] === CMD.STOP) add(p.colors?.[c]?.hex);
  return list;
};

// ================= JEF (Janome) =================
const encodeJef = (raw, name, date = "20250101000000") => {
  const p = centred(raw), out = new Bytes(), body = new Bytes();
  const threads = blocksOf(p, JEF_PALETTE);
  let points = 1;
  eachRecord(p, 127, (dx, dy, c) => {
    if (c === CMD.STITCH) { body.u8(dx, -dy); points++; }
    else if (c === CMD.JUMP || c === CMD.SEQUIN) { body.u8(0x80, 0x02, dx, -dy); points += 2; }
    else if (c === CMD.COLOR || c === CMD.STOP) { body.u8(0x80, 0x01, 0, 0); points += 2; }
    else if (c === CMD.TRIM) { for (let i = 0; i < 3; i++) body.u8(0x80, 0x02, 0, 0); points += 6; }
  });
  body.u8(0x80, 0x10);
  const b = size(p), w = b.x1 - b.x0, h = b.y1 - b.y0, hw = Math.round(w / 2), hh = Math.round(h / 2);
  out.u32(0x74 + threads.length * 8); out.u32(0x14); out.text(date); out.u8(0, 0);
  out.u32(threads.length); out.u32(points);
  out.u32(w < 500 && h < 500 ? 1 : w < 1260 && h < 1100 ? 3 : w < 1400 && h < 2000 ? 2 : w < 2000 && h < 2000 ? 4 : 0);
  [hw, hh, hw, hh].forEach((v) => out.u32(v));
  for (const [ex, ey] of [[550, 550], [250, 250], [700, 1000], [700, 1000]]) {
    const x = ex - hw, y = ey - hh;
    (Math.min(x, y) >= 0 ? [x, y, x, y] : [-1, -1, -1, -1]).forEach((v) => out.u32(v));
  }
  threads.forEach((t) => out.u32(t));
  threads.forEach(() => out.u32(0x0d));
  for (const v of body.done()) out.u8(v);
  return out.done();
};
const decodeJef = (b) => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = collector();
  const n = v.getUint32(24, true), colors = [];
  for (let i = 0; i < n; i++) colors.push({ hex: JEF_PALETTE[v.getUint32(0x74 + i * 4, true)] || "#000000" });
  let zero = 0;
  for (let i = v.getUint32(0, true); i + 1 < b.length; ) {
    if (b[i] !== 0x80) { out.move(s8(b[i]), -s8(b[i + 1]), CMD.STITCH); i += 2; zero = 0; continue; }
    const code = b[i + 1];
    if (code === 0x10) break;
    const dx = s8(b[i + 2]), dy = -s8(b[i + 3]);
    if (code === 0x01) { out.mark(CMD.COLOR); zero = 0; }
    else if (code === 0x02) {
      if (!dx && !dy) { if (++zero === 3) { out.mark(CMD.TRIM); zero = 0; } } else { out.move(dx, dy, CMD.JUMP); zero = 0; }
    } else throw new Error("BAD_STITCH_DATA");
    i += 4;
  }
  return out.done({ header: {}, colors });
};

// ================= PES v1 with PEC block (Brother) =================
const icon = () => {
  const g = new Uint8Array(6 * 38);
  const dot = (x, y) => { if (x >= 0 && y >= 0 && x < 48 && y < 38) g[y * 6 + (x >> 3)] |= 1 << (x & 7); };
  for (let i = 4; i < 44; i++) { dot(i, 1); dot(i, 36); }
  for (let i = 4; i < 34; i++) { dot(1, i); dot(46, i); }
  return { g, dot };
};
const encodePes = (raw, name) => {
  const p = centred(raw), out = new Bytes(), threads = blocksOf(p, PEC_PALETTE);
  if (threads.length > 254) throw new Error("TOO_MANY_COLORS");
  out.text("#PES0001"); out.u32(0x16); out.fill(0, 10);
  out.text(`LA:${ascii(name, 8).padEnd(16)}\r`);
  out.fill(0x20, 12); out.u8(0xff, 0x00, 6, 38);
  out.fill(0x20, 12); out.u8(threads.length - 1, ...threads); out.fill(0x20, 463 - threads.length);
  const b = size(p), start = out.n;
  out.u8(0, 0); out.u24(0); out.u8(0x31, 0xff, 0xf0);
  out.u16(b.x1 - b.x0); out.u16(b.y1 - b.y0); out.u16(0x1e0); out.u16(0x1b0);
  const value = (v, flag) => {
    if (!flag && v > -64 && v < 63) out.u8(v & 0x7f);
    else { const w = 0x8000 | (v & 0x0fff) | (flag << 8); out.u8(w >> 8, w); }
  };
  let two = true, first = true, jumping = true;
  eachRecord(p, 2047, (dx, dy, c) => {
    if (c === CMD.STITCH) { value(dx, 0); value(dy, 0); jumping = false; }
    else if (c === CMD.JUMP || c === CMD.SEQUIN) { const f = first ? 0x10 : 0x20; value(dx, f); value(dy, f); jumping = true; }
    else if (c === CMD.COLOR || c === CMD.STOP) { if (jumping) { value(0, 0); value(0, 0); jumping = false; } out.u8(0xfe, 0xb0, two ? 2 : 1); two = !two; }
    first = false;
  });
  out.u8(0xff);
  const len = out.n - start;
  out.buf[start + 2] = len; out.buf[start + 3] = len >> 8; out.buf[start + 4] = len >> 16;
  // Thumbnails: whole design, then one per colour block
  const icons = [icon(), ...threads.map(icon)];
  const k = Math.min(38 / Math.max(1, b.x1 - b.x0), 28 / Math.max(1, b.y1 - b.y0));
  let block = 1;
  for (let i = 0; i < p.count; i++) {
    if (p.cmd[i] === CMD.COLOR || p.cmd[i] === CMD.STOP) block++;
    if (p.cmd[i] !== CMD.STITCH) continue;
    const x = Math.round(24 + (p.x[i] - p.ox) * k), y = Math.round(19 + (p.y[i] - p.oy) * k);
    icons[0].dot(x, y); icons[block]?.dot(x, y);
  }
  for (const { g } of icons) for (const v of g) out.u8(v);
  return out.done();
};
const decodePes = (b) => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = collector();
  if (String.fromCharCode(...b.subarray(0, 4)) !== "#PES") throw new Error("BAD_HEADER");
  const pec = v.getUint32(8, true), n = b[pec + 48] + 1;
  const colors = Array.from({ length: n }, (_, i) => ({ hex: PEC_PALETTE[b[pec + 49 + i] % PEC_PALETTE.length] || "#000000" }));
  const s12 = (w) => ((w & 0xfff) > 0x7ff ? (w & 0xfff) - 0x1000 : w & 0xfff);
  let i = pec + 512 + 20;
  while (i + 1 < b.length) {
    if (b[i] === 0xff) break;
    if (b[i] === 0xfe && b[i + 1] === 0xb0) { out.mark(CMD.COLOR); i += 3; continue; }
    let flags = 0;
    const axis = () => {
      if (b[i] & 0x80) { flags |= b[i]; const w = (b[i] << 8) | b[i + 1]; i += 2; return s12(w); }
      const s = b[i++]; return s > 63 ? s - 128 : s;
    };
    const dx = axis(), dy = axis();
    if (flags & 0x20) out.mark(CMD.TRIM);
    out.move(dx, dy, flags & 0x30 ? CMD.JUMP : CMD.STITCH);
  }
  return out.done({ header: {}, colors });
};

export const FORMATS = {
  dst: { label: "Tajima DST", maxMove: 121, encode: encodeDst, decode: decodeDst, sequins: true, importable: true },
  exp: { label: "Melco EXP", maxMove: 127, encode: encodeExp, decode: decodeExp, importable: true },
  dsb: { label: "Barudan DSB", maxMove: 127, encode: encodeDsb, decode: decodeDsb },
  jef: { label: "Janome JEF", maxMove: 127, encode: encodeJef, decode: decodeJef },
  pes: { label: "Brother PES", maxMove: 2047, encode: encodePes, decode: decodePes },
};

// Needle points and colour blocks only: what must survive a round trip.
export const signature = (p) => {
  const pts = [];
  let block = 0, ox = null, oy = null;
  for (let i = 0; i < p.count; i++) {
    if (p.cmd[i] === CMD.COLOR || p.cmd[i] === CMD.STOP) block++;
    if (p.cmd[i] === CMD.STITCH) { if (ox === null) { ox = p.x[i]; oy = p.y[i]; } pts.push(p.x[i] - ox, p.y[i] - oy, block); }
  }
  return pts;
};
// Encodes, decodes again and compares. A file is only handed out when this passes.
export const encodeVerified = (format, stitches, name) => {
  if (!stitches.cmd?.includes(CMD.STITCH)) throw new Error("EMPTY_DESIGN");
  const f = FORMATS[format];
  if (!f) throw new Error("UNKNOWN_FORMAT");
  const bytes = f.encode(stitches, name);
  const a = signature(stitches), b = signature(f.decode(bytes));
  if (a.length !== b.length || a.some((v, i) => v !== b[i])) throw new Error("ROUND_TRIP_FAILED");
  return bytes;
};

export const toSvg = (p) => {
  const b = size(p), pad = 20;
  const esc = (h) => (/^#[0-9a-f]{6}$/i.test(h) ? h : "#000000");
  const lines = [];
  let c = 0, path = [];
  const flush = () => { if (path.length > 1) lines.push(`<polyline points="${path.join(" ")}" stroke="${esc(p.colors?.[c]?.hex)}"/>`); path = []; };
  for (let i = 0; i < p.count; i++) {
    if (p.cmd[i] === CMD.STITCH) path.push(`${p.x[i] / 10},${p.y[i] / 10}`);
    else { flush(); if (p.cmd[i] === CMD.COLOR) c++; }
  }
  flush();
  const w = (b.x1 - b.x0 + 2 * pad) / 10, h = (b.y1 - b.y0 + 2 * pad) / 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${(b.x0 - pad) / 10} ${(b.y0 - pad) / 10} ${w} ${h}"><g fill="none" stroke-width="0.35" stroke-linecap="round" stroke-linejoin="round">${lines.join("")}</g></svg>`;
};
