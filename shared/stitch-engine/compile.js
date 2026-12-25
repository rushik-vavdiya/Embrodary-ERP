// Turns design objects into one stitch list (typed arrays, 0.1 mm integers).
import { bounds, dist, flattenObject } from "./geometry.js";
import { generate, withDefaults } from "./generators.js";

export const CMD = { STITCH: 0, JUMP: 1, TRIM: 2, COLOR: 3, STOP: 4, SEQUIN: 5, END: 6 };
export const DEFAULT_SETTINGS = { maxStitch: 7, minStitch: 0.3, trimDistance: 3, tieIn: true, tieOff: true, denseLimit: 14 };
export const LIMITS = { maxStitches: 1_000_000 };

class Builder {
  constructor(size = 4096) { this.n = 0; this.alloc(size); }
  alloc(size) {
    const grow = (Type, old) => { const a = new Type(size); if (old) a.set(old); return a; };
    this.x = grow(Int32Array, this.x); this.y = grow(Int32Array, this.y);
    this.cmd = grow(Uint8Array, this.cmd); this.obj = grow(Uint16Array, this.obj);
  }
  push(x, y, cmd, obj) {
    if (this.n === this.x.length) this.alloc(this.n * 2);
    this.x[this.n] = x; this.y[this.n] = y; this.cmd[this.n] = cmd; this.obj[this.n++] = obj;
  }
  done() { const n = this.n; return { x: this.x.slice(0, n), y: this.y.slice(0, n), cmd: this.cmd.slice(0, n), obj: this.obj.slice(0, n), count: n }; }
}

export const compile = (doc, onProgress) => {
  if (doc.imported) return finish(unpackStitches(doc.imported), doc, doc.imported.colors || []);
  const cfg = { ...DEFAULT_SETTINGS, ...doc.settings };
  const out = new Builder();
  const colors = [];
  const min = cfg.minStitch * 10, max = cfg.maxStitch * 10;
  let at = [0, 0], sewn = false, thread = null, prevDir = null; // `at` is in mm
  const objects = (doc.objects || []).filter((o) => !o.hidden);

  const put = (p, cmd, o) => { out.push(Math.round(p[0] * 10), Math.round(p[1] * 10), cmd, o); at = p; };
  const stitchTo = (p, o, force) => {
    const d = dist(at, p) * 10;
    if (!force && d < min) return;
    const parts = Math.ceil(d / max - 1e-6);
    const from = at;
    for (let i = 1; i < parts; i++) put([from[0] + ((p[0] - from[0]) * i) / parts, from[1] + ((p[1] - from[1]) * i) / parts], CMD.STITCH, o);
    if (d > 0) prevDir = [(p[0] - from[0]) / (d / 10), (p[1] - from[1]) / (d / 10)];
    put(p, CMD.STITCH, o);
    sewn = true;
    if (out.n > LIMITS.maxStitches) throw new Error("TOO_MANY_STITCHES");
  };
  const tieOff = (o) => {
    if (!sewn || !cfg.tieOff || !prevDir) return;
    const p = at, back = [p[0] - prevDir[0] * 0.7, p[1] - prevDir[1] * 0.7];
    for (const q of [back, p, back]) stitchTo(q, o, true);
  };
  const cut = (o) => { if (sewn) { tieOff(o); put(at, CMD.TRIM, o); sewn = false; } };

  objects.forEach((obj, index) => {
    onProgress?.(index / objects.length);
    const color = obj.color || { hex: "#1f2937" };
    const key = color.threadId || color.hex;
    let started = false;
    let runs = generate(flattenObject(obj), obj.stitch);
    if (obj.reverse) runs = runs.map((r) => (r.pts ? { ...r, pts: r.pts.slice().reverse() } : r)).reverse();
    for (const r of runs) {
      if (r.stop) { cut(index); put(at, CMD.STOP, index); continue; }
      if (!r.pts.length || r.pts.some((p) => !Number.isFinite(p[0] + p[1]))) continue;
      if (!started) {
        started = true;
        if (thread !== key) {
          if (thread !== null) { cut(index); put(at, CMD.COLOR, index); }
          colors.push({ hex: color.hex, name: color.name || "", code: color.code || "", threadId: color.threadId || null });
          thread = key;
        }
      }
      const start = r.pts[0], gap = dist(at, start);
      if (!sewn || gap > cfg.trimDistance) {
        cut(index);
        if (gap > 1e-9) put(start, CMD.JUMP, index);
        else at = start;
        if (r.sequin) put(start, CMD.SEQUIN, index);
        put(start, CMD.STITCH, index);
        sewn = true;
        const second = r.pts.find((p) => dist(p, start) > 0.05);
        if (cfg.tieIn && second) {
          const l = dist(start, second), tie = [start[0] + ((second[0] - start[0]) / l) * 0.7, start[1] + ((second[1] - start[1]) / l) * 0.7];
          for (const q of [tie, start]) stitchTo(q, index, true);
        }
      } else {
        stitchTo(start, index);
        if (r.sequin) put(start, CMD.SEQUIN, index);
      }
      for (let i = 1; i < r.pts.length; i++) stitchTo(r.pts[i], index, i === r.pts.length - 1 && dist(at, r.pts[i]) > 0.1);
    }
  });
  if (out.n) { cut(0); put(at, CMD.END, 0); }
  onProgress?.(1);
  return finish(out.done(), doc, colors);
};

const finish = (stitches, doc, colors) => {
  const stats = analyse(stitches, doc);
  while (colors.length < stats.colorChanges + 1 && stats.stitches) colors.push({ hex: DEFAULT_COLORS[colors.length % DEFAULT_COLORS.length], name: "", code: "" });
  return { ...stitches, colors, stats, warnings: findWarnings(stitches, doc, stats) };
};
export const DEFAULT_COLORS = ["#b91c1c", "#1d4ed8", "#15803d", "#b45309", "#7e22ce", "#0f766e", "#be185d", "#334155"];

// ---- Counts, size, thread use ----
export const analyse = ({ x, y, cmd, count }, doc = {}) => {
  const s = { stitches: 0, jumps: 0, trims: 0, colorChanges: 0, stops: 0, sequins: 0, longest: 0, byColor: [] };
  const allowance = doc.settings?.threadAllowance ?? 1.2; // mm of extra top thread per stitch (fabric thickness)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, px = 0, py = 0;
  let c = { stitches: 0, lengthMm: 0 };
  s.byColor.push(c);
  for (let i = 0; i < count; i++) {
    if (cmd[i] === CMD.STITCH) {
      const d = Math.hypot(x[i] - px, y[i] - py) / 10;
      s.stitches++; c.stitches++; c.lengthMm += d + allowance;
      if (d > s.longest) s.longest = d;
      if (x[i] < x0) x0 = x[i]; if (x[i] > x1) x1 = x[i]; if (y[i] < y0) y0 = y[i]; if (y[i] > y1) y1 = y[i];
    } else if (cmd[i] === CMD.JUMP) s.jumps++;
    else if (cmd[i] === CMD.TRIM) s.trims++;
    else if (cmd[i] === CMD.COLOR) { s.colorChanges++; s.byColor.push((c = { stitches: 0, lengthMm: 0 })); }
    else if (cmd[i] === CMD.STOP) s.stops++;
    else if (cmd[i] === CMD.SEQUIN) s.sequins++;
    px = x[i]; py = y[i];
  }
  const ok = Number.isFinite(x0);
  s.bounds = ok ? { x0: x0 / 10, y0: y0 / 10, x1: x1 / 10, y1: y1 / 10 } : { x0: 0, y0: 0, x1: 0, y1: 0 };
  s.width = +(s.bounds.x1 - s.bounds.x0).toFixed(1);
  s.height = +(s.bounds.y1 - s.bounds.y0).toFixed(1);
  s.byColor = s.byColor.map((k) => ({ stitches: k.stitches, topThreadM: +(k.lengthMm / 1000).toFixed(2) }));
  s.topThreadM = +s.byColor.reduce((a, k) => a + k.topThreadM, 0).toFixed(2);
  s.bobbinM = +(s.topThreadM * (doc.settings?.bobbinRatio ?? 0.35)).toFixed(2);
  s.colors = s.stitches ? s.colorChanges + 1 : 0;
  s.longest = +s.longest.toFixed(1);
  return s;
};

export const runTime = (stats, { rpm = 750, colorChangeSec = 12, trimSec = 6, stopSec = 60 } = {}) => {
  const sewing = stats.stitches / Math.max(1, rpm);
  const stops = (stats.colorChanges * colorChangeSec + stats.trims * trimSec + stats.stops * stopSec) / 60;
  return { sewingMinutes: +sewing.toFixed(2), stopMinutes: +stops.toFixed(2), totalMinutes: +(sewing + stops).toFixed(2) };
};

const findWarnings = ({ x, y, cmd, obj, count }, doc, stats) => {
  const cfg = { ...DEFAULT_SETTINGS, ...doc.settings };
  const warnings = [];
  const cells = new Map();
  let short = 0, outside = 0, px = 0, py = 0;
  const hw = (doc.frame?.width || Infinity) * 5, hh = (doc.frame?.height || Infinity) * 5;
  for (let i = 0; i < count; i++) {
    if (cmd[i] === CMD.STITCH) {
      if (Math.hypot(x[i] - px, y[i] - py) < cfg.minStitch * 10 - 0.75 && i && cmd[i - 1] === CMD.STITCH) short++;
      if (Math.abs(x[i]) > hw || Math.abs(y[i]) > hh) outside++;
      const key = (Math.floor(x[i] / 10) + 20000) * 40001 + Math.floor(y[i] / 10) + 20000;
      cells.set(key, (cells.get(key) || 0) + 1);
    }
    px = x[i]; py = y[i];
  }
  let dense = 0, worst = null, top = 0;
  for (const [key, n] of cells) if (n > cfg.denseLimit) {
    dense++;
    if (n > top) { top = n; worst = [Math.floor(key / 40001) - 20000 + 0.5, (key % 40001) - 20000 + 0.5]; }
  }
  if (outside) warnings.push({ code: "OUT_OF_FRAME", count: outside, level: "error" });
  if (dense) warnings.push({ code: "TOO_DENSE", count: dense, at: worst, level: "warning" });
  if (short) warnings.push({ code: "TOO_SHORT", count: short, level: "warning" });
  if (stats.longest > cfg.maxStitch + 0.3) warnings.push({ code: "TOO_LONG", count: 1, value: stats.longest, level: "warning" });
  const pct = doc.imported?.scale ? Math.abs(doc.imported.scale - 1) : 0;
  if (pct > 0.1) warnings.push({ code: "RESIZED_IMPORT", value: +(doc.imported.scale * 100).toFixed(0), level: pct > 0.2 ? "error" : "warning" });
  return warnings;
};

// ---- Compact storage of imported stitches: base64 of int16 deltas + commands ----
const toB64 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export const packStitches = ({ x, y, cmd, count }, colors = [], scale = 1) => {
  const xy = new Int32Array(count * 2);
  for (let i = 0; i < count; i++) { xy[2 * i] = x[i]; xy[2 * i + 1] = y[i]; }
  return { xy: toB64(new Uint8Array(xy.buffer)), cmd: toB64(cmd.slice(0, count)), count, colors, scale };
};
export const unpackStitches = ({ xy, cmd, count, scale = 1 }) => {
  const raw = fromB64(xy), codes = fromB64(cmd);
  if (raw.length !== count * 8 || codes.length !== count) throw new Error("BAD_STITCH_DATA");
  const all = new Int32Array(raw.buffer);
  const x = new Int32Array(count), y = new Int32Array(count);
  for (let i = 0; i < count; i++) { x[i] = Math.round(all[2 * i] * scale); y[i] = Math.round(all[2 * i + 1] * scale); }
  return { x, y, cmd: codes, obj: new Uint16Array(count), count };
};
export { bounds, withDefaults };
