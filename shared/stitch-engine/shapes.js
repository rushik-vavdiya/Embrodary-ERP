// Shape and pattern builders. All return subpaths: [{ closed, nodes: [{x,y,in?,out?}] }]
import { IDENTITY, multiply } from "./geometry.js";

const K = 0.5522847498;
const node = (x, y, i, o) => ({ x, y, ...(i && { in: i }), ...(o && { out: o }) });
export const line = (x0, y0, x1, y1) => [{ closed: false, nodes: [node(x0, y0), node(x1, y1)] }];
export const rect = (x, y, w, h) => [{ closed: true, nodes: [node(x, y), node(x + w, y), node(x + w, y + h), node(x, y + h)] }];
export const ellipse = (cx, cy, rx, ry = rx) => [{ closed: true, nodes: [
  node(cx + rx, cy, [0, -ry * K], [0, ry * K]), node(cx, cy + ry, [rx * K, 0], [-rx * K, 0]),
  node(cx - rx, cy, [0, ry * K], [0, -ry * K]), node(cx, cy - ry, [-rx * K, 0], [rx * K, 0]),
] }];
export const polyline = (pts, closed = false) => [{ closed, nodes: pts.map(([x, y]) => node(x, y)) }];
export const regular = (cx, cy, r, n) => polyline(ring(n, (a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)]), true);
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((2 * Math.PI * i) / n, i));
// Smooth curve through points (Catmull-Rom -> Bezier)
export const smooth = (pts, closed = false, k = 1 / 6) => [{ closed, nodes: pts.map((p, i) => {
  const a = pts[i - 1] || (closed ? pts[pts.length - 1] : p), b = pts[i + 1] || (closed ? pts[0] : p);
  const t = [(b[0] - a[0]) * k, (b[1] - a[1]) * k];
  return node(p[0], p[1], [-t[0], -t[1]], t);
}) }];
export const transformSubpaths = (subs, m) => {
  const v = ([x, y]) => [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
  return subs.map((s) => ({ closed: s.closed, nodes: s.nodes.map((n) => {
    const [x, y] = v([n.x, n.y]);
    return { x: x + m[4], y: y + m[5], ...(n.in && { in: v(n.in) }), ...(n.out && { out: v(n.out) }) };
  }) }));
};
const spin = (subs, a, x = 0, y = 0, k = 1) => transformSubpaths(subs, [k * Math.cos(a), k * Math.sin(a), -k * Math.sin(a), k * Math.cos(a), x, y]);
const leaf = (len, wide) => [{ closed: true, nodes: [node(0, 0, [-wide, -len * 0.3], [wide, -len * 0.3]), node(0, -len, [wide * 0.7, len * 0.3], [-wide * 0.7, len * 0.3])] }];

// Pattern generators: parts carry a suggested stitch and a colour slot (0..2).
export const PATTERNS = {
  flower: ({ size = 40, count = 6 }) => {
    const r = size / 2, parts = ring(count, (a) => ({ subpaths: spin(leaf(r * 0.72, (r * 1.9) / count), a, r * 0.24 * Math.sin(a), -r * 0.24 * Math.cos(a)), stitch: { type: "tatami", angle: (a * 180) / Math.PI }, slot: 0 }));
    return [...parts, { subpaths: ellipse(0, 0, r * 0.2), stitch: { type: "satin", underlay: "edge" }, slot: 1 }];
  },
  paisley: ({ size = 40 }) => {
    const s = size / 2;
    const shape = (k) => [{ closed: true, nodes: [
      node(0.55 * s * k, -0.95 * s * k, [0.02 * s, 0.35 * s * k], [-0.5 * s * k, -0.15 * s * k]),
      node(-0.62 * s * k, 0.25 * s * k, [0, -0.6 * s * k], [0, 0.45 * s * k]),
      node(0.05 * s * k, 0.95 * s * k, [-0.38 * s * k, 0], [0.42 * s * k, 0]),
      node(0.62 * s * k, 0.35 * s * k, [0, 0.35 * s * k], [0, -0.4 * s * k]),
      node(0.25 * s * k, -0.45 * s * k, [0.2 * s * k, 0.2 * s * k], [-0.1 * s * k, -0.25 * s * k]),
    ] }];
    return [
      { subpaths: [...shape(0.62)], stitch: { type: "tatami", angle: 30 }, slot: 1 },
      { subpaths: shape(1), stitch: { type: "applique", width: 1.8, tackWidth: 1 }, slot: 0, outline: true },
    ].map((p) => (p.outline ? { ...p, stitch: { type: "triple", length: 2 } } : p));
  },
  star: ({ size = 40, count = 5 }) => [{ subpaths: polyline(ring(count * 2, (a, i) => { const r = (size / 2) * (i % 2 ? 0.42 : 1); return [r * Math.sin(a), -r * Math.cos(a)]; }), true), stitch: { type: "tatami" }, slot: 0 }],
  mandala: ({ size = 60, count = 12 }) => {
    const r = size / 2;
    return [
      ...ring(count, (a) => ({ subpaths: spin(leaf(r * 0.42, (r * 1.3) / count), a, r * 0.58 * Math.sin(a), -r * 0.58 * Math.cos(a)), stitch: { type: "satin", angle: (a * 180) / Math.PI }, slot: 0 })),
      { subpaths: ellipse(0, 0, r * 0.54), stitch: { type: "triple", length: 2 }, slot: 1 },
      ...ring(count, (a) => ({ subpaths: ellipse(r * 0.4 * Math.sin(a), -r * 0.4 * Math.cos(a), r * 0.07), stitch: { type: "satin", underlay: "none" }, slot: 2 })),
      { subpaths: ellipse(0, 0, r * 0.24), stitch: { type: "radial" }, slot: 1 },
    ];
  },
  vine: ({ size = 120, count = 6 }) => {
    const step = size / count, h = step * 0.4;
    const stem = smooth(Array.from({ length: count * 2 + 1 }, (_, i) => [-size / 2 + (i * step) / 2, i % 2 ? (i % 4 === 1 ? -h : h) * 0.5 : 0]));
    const leaves = Array.from({ length: count }, (_, i) => ({ subpaths: spin(leaf(step * 0.55, step * 0.2), i % 2 ? 2.5 : 0.6, -size / 2 + (i + 0.5) * step, (i % 2 ? h : -h) * 0.5), stitch: { type: "satin", angle: i % 2 ? 143 : 34 }, slot: 1 }));
    return [{ subpaths: stem, stitch: { type: "satin", width: 1.6, underlay: "centre" }, slot: 0 }, ...leaves];
  },
  scallopBorder: ({ size = 120, count = 8 }) => {
    const step = size / count, r = step / 2;
    return [{ subpaths: [{ closed: false, nodes: Array.from({ length: count + 1 }, (_, i) => node(-size / 2 + i * step, 0, i ? [0, r * 1.2] : null, i < count ? [0, r * 1.2] : null)) }], stitch: { type: "satin", width: 2.5 }, slot: 0 },
      ...Array.from({ length: count }, (_, i) => ({ subpaths: ellipse(-size / 2 + (i + 0.5) * step, r * 0.25, r * 0.22), stitch: { type: "satin", underlay: "none" }, slot: 1 }))];
  },
  lattice: ({ size = 60, count = 6 }) => {
    const step = size / count, h = size / 2, lines = [];
    for (let i = 0; i <= count; i++) { const a = -h + i * step; lines.push(...line(a, i % 2 ? h : -h, a, i % 2 ? -h : h), ...line(i % 2 ? h : -h, a, i % 2 ? -h : h, a)); }
    return [{ subpaths: spin(lines, Math.PI / 4, 0, 0, Math.SQRT1_2), stitch: { type: "running" }, slot: 0 }];
  },
  spiral: ({ size = 40, count = 4 }) => [{ subpaths: smooth(Array.from({ length: count * 12 + 1 }, (_, i) => { const a = (i * Math.PI) / 6, r = (size / 2) * (i / (count * 12)); return [r * Math.cos(a), r * Math.sin(a)]; })), stitch: { type: "running" }, slot: 0 }],
};

// ---- SVG path data and safe SVG reading (geometry only; nothing is ever inserted as markup) ----
const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
const arcToCubics = (x0, y0, rx, ry, phi, large, sweep, x, y) => {
  if (!rx || !ry) return [[x0, y0, x, y, x, y]];
  const s = Math.sin(phi), c = Math.cos(phi), dx = (x0 - x) / 2, dy = (y0 - y) / 2;
  const a = c * dx + s * dy, b = -s * dx + c * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const over = (a * a) / (rx * rx) + (b * b) / (ry * ry);
  if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over); }
  const den = rx * rx * b * b + ry * ry * a * a;
  const f = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / (den || 1)));
  const cx1 = (f * rx * b) / ry, cy1 = (-f * ry * a) / rx;
  const cx = c * cx1 - s * cy1 + (x0 + x) / 2, cy = s * cx1 + c * cy1 + (y0 + y) / 2;
  const t0 = Math.atan2((b - cy1) / ry, (a - cx1) / rx);
  let dt = Math.atan2((-b - cy1) / ry, (-a - cx1) / rx) - t0;
  if (sweep && dt < 0) dt += 2 * Math.PI; else if (!sweep && dt > 0) dt -= 2 * Math.PI;
  const n = Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9) || 1, out = [], k = (4 / 3) * Math.tan(dt / n / 4);
  const at = (t) => [cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c];
  const der = (t) => [-rx * Math.sin(t) * c - ry * Math.cos(t) * s, -rx * Math.sin(t) * s + ry * Math.cos(t) * c];
  for (let i = 0; i < n; i++) {
    const u = t0 + (dt * i) / n, v = t0 + (dt * (i + 1)) / n, p = at(u), q = at(v), d = der(u), e = der(v);
    out.push([p[0] + k * d[0], p[1] + k * d[1], q[0] - k * e[0], q[1] - k * e[1], q[0], q[1]]);
  }
  return out;
};
export const parsePath = (d) => {
  const subs = [];
  let cur = null, x = 0, y = 0, sx = 0, sy = 0, lastC = null, lastQ = null;
  const start = (nx, ny) => { cur = { closed: false, nodes: [node(nx, ny)] }; subs.push(cur); x = sx = nx; y = sy = ny; };
  const lineTo = (nx, ny) => { if (!cur) start(x, y); cur.nodes.push(node(nx, ny)); x = nx; y = ny; };
  const curve = (a, b, c, e, nx, ny) => {
    if (!cur) start(x, y);
    cur.nodes[cur.nodes.length - 1].out = [a - x, b - y];
    cur.nodes.push(node(nx, ny, [c - nx, e - ny]));
    x = nx; y = ny;
  };
  const sizes = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  for (const [, op, args] of String(d).matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    const up = op.toUpperCase(), rel = op !== up;
    let n;
    if (up === "A") { // flags may be written without separators: "0 01.5.5"
      n = [];
      for (const m of args.matchAll(/([+-]?[\d.]+(?:e[+-]?\d+)?)[\s,]*([+-]?[\d.]+(?:e[+-]?\d+)?)[\s,]*([+-]?[\d.]+(?:e[+-]?\d+)?)[\s,]*([01])[\s,]*([01])[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/gi)) n.push(...m.slice(1).map(Number));
    } else n = (args.match(NUM) || []).map(Number);
    if (up === "Z") { if (cur) { cur.closed = true; const f = cur.nodes[0], l = cur.nodes[cur.nodes.length - 1]; if (cur.nodes.length > 1 && Math.hypot(f.x - l.x, f.y - l.y) < 1e-6) { if (l.in) f.in = l.in; cur.nodes.pop(); } x = sx; y = sy; cur = null; } continue; }
    for (let i = 0; i + sizes[up] <= n.length; i += sizes[up]) {
      const a = n.slice(i, i + sizes[up]), ox = rel ? x : 0, oy = rel ? y : 0;
      const c0 = lastC, q0 = lastQ;
      lastC = lastQ = null;
      if (up === "M") i ? lineTo(a[0] + ox, a[1] + oy) : start(a[0] + ox, a[1] + oy);
      else if (up === "L") lineTo(a[0] + ox, a[1] + oy);
      else if (up === "H") lineTo(a[0] + ox, y);
      else if (up === "V") lineTo(x, a[0] + oy);
      else if (up === "C") { lastC = [a[2] + ox, a[3] + oy]; curve(a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy); }
      else if (up === "S") { const r = c0 ? [2 * x - c0[0], 2 * y - c0[1]] : [x, y]; lastC = [a[0] + ox, a[1] + oy]; curve(r[0], r[1], a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy); }
      else if (up === "Q" || up === "T") {
        const q = up === "Q" ? [a[0] + ox, a[1] + oy] : q0 ? [2 * x - q0[0], 2 * y - q0[1]] : [x, y];
        const e = up === "Q" ? [a[2] + ox, a[3] + oy] : [a[0] + ox, a[1] + oy];
        lastQ = q;
        curve(x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y), e[0] + (2 / 3) * (q[0] - e[0]), e[1] + (2 / 3) * (q[1] - e[1]), e[0], e[1]);
      } else if (up === "A") for (const c of arcToCubics(x, y, a[0], a[1], (a[2] * Math.PI) / 180, a[3], a[4], a[5] + ox, a[6] + oy)) curve(...c);
    }
  }
  return subs.filter((s) => s.nodes.length > 1);
};
const parseTransform = (text = "") => {
  let m = IDENTITY;
  for (const [, fn, args] of text.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = (args.match(NUM) || []).map(Number), r = (v) => (v * Math.PI) / 180;
    if (fn === "matrix" && a.length === 6) m = multiply(m, a);
    else if (fn === "translate") m = multiply(m, [1, 0, 0, 1, a[0] || 0, a[1] || 0]);
    else if (fn === "scale") m = multiply(m, [a[0], 0, 0, a[1] ?? a[0], 0, 0]);
    else if (fn === "rotate") { const c = Math.cos(r(a[0])), s = Math.sin(r(a[0])); m = multiply(multiply(multiply(m, [1, 0, 0, 1, a[1] || 0, a[2] || 0]), [c, s, -s, c, 0, 0]), [1, 0, 0, 1, -(a[1] || 0), -(a[2] || 0)]); }
    else if (fn === "skewX") m = multiply(m, [1, 0, Math.tan(r(a[0])), 1, 0, 0]);
    else if (fn === "skewY") m = multiply(m, [1, Math.tan(r(a[0])), 0, 1, 0, 0]);
  }
  return m;
};
const NAMED = { black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", brown: "#a52a2a", gray: "#808080", grey: "#808080", gold: "#ffd700", navy: "#000080" };
const colour = (v) => {
  if (!v || v === "none" || v === "transparent") return null;
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return "#" + [...s.slice(1)].map((c) => c + c).join("");
  const m = s.match(/^rgba?\(([^)]*)\)/);
  if (m) return "#" + (m[1].match(NUM) || []).slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("");
  return NAMED[s] || "#1f2937";
};
export const parseSvg = (text) => {
  if (text.length > 5_000_000) throw new Error("SVG_TOO_LARGE");
  if (/<!ENTITY/i.test(text)) throw new Error("SVG_NOT_ALLOWED");
  const clean = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|foreignObject|defs|clipPath|mask|symbol|metadata)\b[\s\S]*?<\/\1\s*>/gi, "");
  const stack = [{ m: IDENTITY, fill: "#000000", stroke: null }];
  const parts = [];
  for (const [, close, tag, rawAttrs, self] of clean.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g)) {
    const name = tag.toLowerCase();
    if (close) { if (name === "g" || name === "svg") stack.length > 1 && stack.pop(); continue; }
    const at = {};
    for (const [, k, a, b] of rawAttrs.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) at[k] = a ?? b;
    for (const [, k, v] of (at.style || "").matchAll(/([\w-]+)\s*:\s*([^;]+)/g)) at[k] = v;
    const top = stack[stack.length - 1];
    const state = { m: multiply(top.m, parseTransform(at.transform)), fill: at.fill !== undefined ? colour(at.fill) : top.fill, stroke: at.stroke !== undefined ? colour(at.stroke) : top.stroke };
    if ((name === "g" || name === "svg") && !self) { stack.push(state); continue; }
    const n = (k) => parseFloat(at[k]) || 0;
    const pts = () => { const v = (at.points || "").match(NUM)?.map(Number) || []; return Array.from({ length: v.length >> 1 }, (_, i) => [v[2 * i], v[2 * i + 1]]); };
    let subs = null;
    if (name === "path") subs = parsePath(at.d || "");
    else if (name === "rect") subs = rect(n("x"), n("y"), n("width"), n("height"));
    else if (name === "circle") subs = ellipse(n("cx"), n("cy"), n("r"));
    else if (name === "ellipse") subs = ellipse(n("cx"), n("cy"), n("rx"), n("ry"));
    else if (name === "line") subs = line(n("x1"), n("y1"), n("x2"), n("y2"));
    else if (name === "polyline" || name === "polygon") subs = polyline(pts(), name === "polygon");
    if (!subs?.length || !subs[0].nodes.length) continue;
    parts.push({ subpaths: transformSubpaths(subs, state.m), fill: name === "line" || !subs.some((s) => s.closed) ? null : state.fill, stroke: state.stroke });
    if (parts.length > 5000) throw new Error("SVG_TOO_LARGE");
  }
  if (!parts.length) throw new Error("SVG_EMPTY");
  return parts;
};
