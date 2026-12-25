// Every stitch type is geometry only. Each generator returns "runs":
//   { pts: [[x,y],...] }              needle points sewn one after another
//   { pts, sequin: true }             a sequin is dropped at each first point
//   { stop: true }                    machine stop (applique placement / trimming)
// The compiler joins runs with travel stitches or jump + trim.
import { apply, bounds, contourLoops, dedupe, dist, distanceField, inside, makeScanner, polylineLength, resample, rotatePts, walk } from "./geometry.js";

// Controls shown in the studio and defaults used by the engine. [min, max, step, default]
const num = (min, max, step, def, unit = "mm") => ({ type: "number", min, max, step, def, unit });
const pick = (options, def) => ({ type: "select", options, def });
const flag = (def) => ({ type: "boolean", def });
const underlay = pick(["none", "centre", "edge", "zigzag", "fill"], "none");

export const STITCH_PARAMS = {
  running: { length: num(0.5, 7, 0.1, 2.5) },
  triple: { length: num(0.5, 7, 0.1, 2.5) },
  zigzag: { width: num(0.5, 12, 0.1, 3), density: num(0.3, 5, 0.1, 1.2) },
  satin: {
    width: num(0.8, 20, 0.1, 3), density: num(0.2, 2, 0.05, 0.4), angle: num(-180, 180, 1, 0, "°"),
    pull: num(0, 2, 0.05, 0.2), splitLength: num(3, 12, 0.5, 7), shortStitch: flag(true), underlay: { ...underlay, def: "centre" },
  },
  tatami: {
    density: num(0.2, 3, 0.05, 0.4), length: num(1, 7, 0.1, 4), angle: num(-180, 180, 1, 45, "°"),
    pull: num(0, 2, 0.05, 0.2), stagger: num(2, 8, 1, 4, ""), underlay: { ...underlay, def: "fill" },
  },
  motif: {
    pattern: pick(["wave", "diamond", "cross", "leaf", "scallop", "key"], "diamond"), size: num(2, 20, 0.5, 5),
    density: num(1, 20, 0.5, 5), length: num(0.8, 5, 0.1, 2.2), angle: num(-180, 180, 1, 0, "°"),
  },
  contour: { density: num(0.3, 5, 0.05, 0.6), length: num(0.8, 7, 0.1, 2.5) },
  radial: { density: num(0.2, 3, 0.05, 0.5), length: num(1, 7, 0.1, 3.5) },
  applique: { length: num(1, 5, 0.1, 2.5), tackWidth: num(0.5, 4, 0.1, 1.5), width: num(1.5, 8, 0.1, 3.5), density: num(0.2, 1, 0.05, 0.4) },
  sequin: { diameter: num(2, 10, 0.5, 5), spacing: num(1, 20, 0.5, 4) },
  cording: { length: num(1, 6, 0.1, 3), passes: num(1, 4, 1, 1, "") },
  manual: {},
};
export const STITCH_TYPES = Object.keys(STITCH_PARAMS);
export const withDefaults = (stitch = {}) => {
  const type = STITCH_PARAMS[stitch.type] ? stitch.type : "running";
  const out = { type };
  for (const [key, spec] of Object.entries(STITCH_PARAMS[type])) {
    let v = stitch[key] ?? spec.def;
    if (spec.type === "number") v = Math.min(spec.max, Math.max(spec.min, Number.isFinite(+v) ? +v : spec.def));
    else if (spec.type === "select" && !spec.options.includes(v)) v = spec.def;
    out[key] = v;
  }
  return out;
};

const rad = (deg) => (deg * Math.PI) / 180;
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const run = (pts) => ({ pts });

export const running = (pts, length) => resample(pts, length);
export const triple = (pts, length) => {
  const base = resample(pts, length), out = [base[0]];
  for (let i = 1; i < base.length; i++) out.push(base[i], base[i - 1], base[i]);
  return out;
};

// Adds needle points inside a wide satin stitch; the stagger hides the split line.
const pushSplit = (out, to, max, k) => {
  const from = out[out.length - 1];
  const l = from ? dist(from, to) : 0;
  if (l > max) {
    const n = Math.ceil(l / max), shift = ((k % 3) - 1) * (0.25 / n);
    for (let i = 1; i < n; i++) out.push(lerp(from, to, Math.min(0.95, Math.max(0.05, i / n + shift))));
  }
  out.push(to);
};

export const satinColumn = (pts, closed, { width, density, pull = 0, splitLength = 7, shortStitch = true }) => {
  const steps = walk(pts, density / 2, closed);
  const half = width / 2 + pull, out = [], prev = { 1: null, [-1]: null };
  let shortened = false;
  steps.forEach(({ p, n }, k) => {
    const side = k % 2 ? 1 : -1;
    let reach = half;
    let q = [p[0] + n[0] * side * reach, p[1] + n[1] * side * reach];
    // On the inside of a tight curve needle points bunch up: pull every other one in
    if (shortStitch && prev[side] && dist(prev[side], q) < density * 0.55 && !shortened) {
      reach *= 0.65;
      q = [p[0] + n[0] * side * reach, p[1] + n[1] * side * reach];
      shortened = true;
    } else {
      shortened = false;
      prev[side] = q;
    }
    pushSplit(out, q, splitLength, k);
  });
  return out;
};

// Rows of a shape grouped into blocks that can be sewn without crossing a hole.
const fillBlocks = (polys, step, grow) => {
  const scan = makeScanner(polys, step);
  const blocks = [];
  let open = [];
  let r = 0;
  for (let y = scan.b.y0 + step / 2; y < scan.b.y1; y += step, r++) {
    const spans = scan.spans(y).map(([a, b]) => [a - grow, b + grow]).filter(([a, b]) => b - a > 0.2);
    const touching = spans.map((s) => open.filter((o) => o.last[0] < s[1] && o.last[1] > s[0]));
    const uses = new Map();
    touching.flat().forEach((o) => uses.set(o, (uses.get(o) || 0) + 1));
    open = spans.map((s, i) => {
      const [only] = touching[i];
      let block = touching[i].length === 1 && uses.get(only) === 1 ? only : null;
      if (!block) blocks.push((block = { rows: [] }));
      block.rows.push({ y, x0: s[0], x1: s[1], r });
      block.last = s;
      return block;
    });
  }
  return blocks;
};

// Greedy nearest-corner order. sew(block, fromBottom, fromRight) -> points.
const sewBlocks = (blocks, sew, polys) => {
  const left = new Set(blocks);
  const runs = [];
  let at = null;
  while (left.size) {
    let best = null;
    for (const b of left) {
      const first = b.rows[0], last = b.rows[b.rows.length - 1];
      for (const [row, bottom] of [[first, false], [last, true]]) for (const right of [false, true]) {
        const d = at ? Math.hypot(at[0] - (right ? row.x1 : row.x0), at[1] - row.y) : row.y + (right ? 1e-3 : 0);
        if (!best || d < best.d) best = { d, b, bottom, right };
      }
      if (!at) break;
    }
    left.delete(best.b);
    const pts = sew(best.b, best.bottom, best.right);
    if (pts.length < 2) continue;
    const prev = runs[runs.length - 1];
    if (prev && best.d < 25 && lineInside(polys, at, pts[0])) {
      const travel = running([at, pts[0]], 3);
      for (let i = 1; i < travel.length; i++) prev.pts.push(travel[i]);
      for (const p of pts) prev.pts.push(p);
    } else runs.push(run(pts));
    at = pts[pts.length - 1];
  }
  return runs;
};
const lineInside = (polys, a, b) => {
  const n = Math.ceil(dist(a, b) / 0.7);
  for (let i = 1; i < n; i++) { const p = lerp(a, b, i / n); if (!inside(polys, p[0], p[1])) return false; }
  return true;
};
const rotated = (polys, angle, fn) => {
  const turned = polys.map((p) => rotatePts(p, -rad(angle)));
  return fn(turned).map((r) => (r.pts ? { ...r, pts: rotatePts(r.pts, rad(angle)) } : r));
};

export const tatami = (polys, { density, length, angle = 0, pull = 0, stagger = 4 }) =>
  rotated(polys, angle, (shape) =>
    sewBlocks(fillBlocks(shape, density, pull), (block, bottom, right) => {
      const rows = bottom ? block.rows.slice().reverse() : block.rows;
      const out = [];
      let goLeft = right;
      for (const row of rows) {
        const shift = ((row.r * 1) % stagger) / stagger * length;
        const from = goLeft ? row.x1 : row.x0, to = goLeft ? row.x0 : row.x1;
        out.push([from, row.y]);
        // Needle points sit on a fixed grid, moved a little per row (brick pattern)
        const gap = Math.min(1, length * 0.3);
        const k0 = Math.ceil((row.x0 + gap - shift) / length), k1 = Math.floor((row.x1 - gap - shift) / length);
        if (goLeft) for (let k = k1; k >= k0; k--) out.push([k * length + shift, row.y]);
        else for (let k = k0; k <= k1; k++) out.push([k * length + shift, row.y]);
        out.push([to, row.y]);
        goLeft = !goLeft;
      }
      return out;
    }, shape)
  );

// Satin across a closed shape: one stitch from edge to edge, split when too wide.
export const satinShape = (polys, { density, angle = 0, pull = 0, splitLength = 7 }) =>
  rotated(polys, angle, (shape) =>
    sewBlocks(fillBlocks(shape, density / 2, pull), (block, bottom, right) => {
      const rows = bottom ? block.rows.slice().reverse() : block.rows;
      const out = [];
      rows.forEach((row, i) => pushSplit(out, [(i % 2 === 0) !== right ? row.x0 : row.x1, row.y], splitLength, i));
      return out;
    }, shape)
  );

export const contourFill = (polys, { density, length }) => {
  const field = distanceField(polys, Math.min(0.3, density / 2.5));
  const runs = [];
  let at = null;
  for (let level = density / 2; level < field.max; level += density) {
    for (const loop of contourLoops(field, level)) {
      if (polylineLength(loop) < 1.5) continue;
      let ring = loop;
      if (at) { // start next to where the last ring ended
        let best = 0;
        loop.forEach((p, i) => { if (dist(p, at) < dist(loop[best], at)) best = i; });
        ring = [...loop.slice(best, -1), ...loop.slice(0, best + 1)];
      }
      const pts = running(ring, length);
      if (at && dist(at, pts[0]) < density * 2.5) runs[runs.length - 1].pts.push(...pts);
      else runs.push(run(pts));
      at = pts[pts.length - 1];
    }
  }
  return runs;
};

export const radialFill = (polys, { density, length }) => {
  const b = bounds(polys), c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  let R = 0;
  for (const poly of polys) for (const p of poly) R = Math.max(R, dist(p, c));
  // Power-of-two ray count: every other ray stops earlier so the centre is not over-sewn
  const n = 2 ** Math.ceil(Math.log2(Math.max(8, (2 * Math.PI * R) / density)));
  const real = (2 * Math.PI * R) / n;
  const runs = [];
  let at = null, outward = true;
  for (let i = 0; i < n; i++) {
    let period = 1;
    while (period < n && i % (period * 2) === 0) period *= 2;
    const inner = Math.max(0.4, (real * n) / (2 * Math.PI) / Math.max(1, i === 0 ? n : period) * (density / real));
    const a = (2 * Math.PI * i) / n, dir = [Math.cos(a), Math.sin(a)];
    // Turn the ray into the x axis and reuse the crossing test
    const hits = [];
    for (const poly of polys) for (let k = 0, j = poly.length - 1; k < poly.length; j = k++) {
      const p = [poly[j][0] - c[0], poly[j][1] - c[1]], q = [poly[k][0] - c[0], poly[k][1] - c[1]];
      const sp = dir[0] * p[1] - dir[1] * p[0], sq = dir[0] * q[1] - dir[1] * q[0];
      if (sp > 0 === sq > 0) continue;
      const t = sp / (sp - sq), m = lerp(p, q, t), d = m[0] * dir[0] + m[1] * dir[1];
      if (d > 0) hits.push(d);
    }
    hits.sort((x, y) => x - y);
    if (hits.length % 2) hits.unshift(0);
    const spans = [];
    for (let k = 0; k + 1 < hits.length; k += 2) if (hits[k + 1] - Math.max(inner, hits[k]) > 0.5) spans.push([Math.max(inner, hits[k]), hits[k + 1]]);
    if (!outward) spans.reverse();
    for (const [s, e] of spans) {
      const line = [[c[0] + dir[0] * s, c[1] + dir[1] * s], [c[0] + dir[0] * e, c[1] + dir[1] * e]];
      const pts = running(outward ? line : line.reverse(), length);
      if (at && lineInside(polys, at, pts[0]) && dist(at, pts[0]) < 12) {
        const travel = running([at, pts[0]], length);
        runs[runs.length - 1].pts.push(...travel.slice(1), ...pts);
      } else runs.push(run(pts));
      at = pts[pts.length - 1];
    }
    if (spans.length) outward = !outward;
  }
  return runs;
};

// Unit motifs from (0,0) to (1,0); y is scaled by the same size.
const MOTIFS = {
  wave: [[0, 0], [0.12, -0.2], [0.25, -0.28], [0.38, -0.2], [0.5, 0], [0.62, 0.2], [0.75, 0.28], [0.88, 0.2], [1, 0]],
  diamond: [[0, 0], [0.5, -0.4], [1, 0], [0.5, 0.4], [0, 0], [0.5, -0.4], [1, 0]],
  cross: [[0, 0], [0.25, 0], [0.75, -0.35], [0.25, 0.35], [0.5, 0], [0.75, 0.35], [0.25, -0.35], [0.5, 0], [1, 0]],
  leaf: [[0, 0], [0.2, -0.22], [0.5, -0.3], [0.8, -0.2], [1, 0], [0.8, 0.2], [0.5, 0.3], [0.2, 0.22], [0, 0], [0.5, 0], [1, 0]],
  scallop: [[0, 0], [0.1, -0.25], [0.3, -0.42], [0.5, -0.48], [0.7, -0.42], [0.9, -0.25], [1, 0]],
  key: [[0, 0], [0, -0.4], [0.7, -0.4], [0.7, 0.1], [0.35, 0.1], [0.35, -0.15], [0.35, 0.1], [0.7, 0.1], [0.7, 0], [1, 0]],
};
export const motifFill = (polys, { pattern, size, density, length, angle = 0 }) =>
  rotated(polys, angle, (shape) => {
    const scan = makeScanner(shape, density);
    const runs = [];
    let r = 0;
    for (let y = scan.b.y0 + density / 2; y < scan.b.y1; y += density, r++) {
      const start = scan.b.x0 + (r % 2 ? size / 2 : 0) - size;
      const ok = (x) => MOTIFS[pattern].every(([u, v]) => inside(shape, x + u * size, y + v * size));
      let line = [];
      const flush = () => {
        if (line.length > 1) {
          const pts = resample(dedupe(line), length, 15);
          runs.push(run(r % 2 ? pts.reverse() : pts));
        }
        line = [];
      };
      const before = runs.length;
      for (let x = start; x < scan.b.x1; x += size) {
        if (ok(x)) for (const [u, v] of MOTIFS[pattern]) line.push([x + u * size, y + v * size]);
        else flush();
      }
      flush();
      if (r % 2) runs.push(...runs.splice(before).reverse());
    }
    return runs;
  });

const insetRuns = (polys, inset, length) =>
  contourLoops(distanceField(polys, 0.25), inset).filter((l) => polylineLength(l) > 3).map((l) => run(running(l, length)));

const shapeUnderlay = (polys, kind, angle, inset = 0.6) => {
  if (kind === "none") return [];
  if (kind === "edge" || kind === "centre") return insetRuns(polys, inset, 2.5);
  if (kind === "zigzag") return satinShape(polys, { density: 2.5, angle, pull: -inset, splitLength: 6 });
  return tatami(polys, { density: 2.5, length: 3.5, angle: angle + 90, pull: -inset, stagger: 4 });
};
const columnUnderlay = (pts, closed, kind, width) => {
  if (kind === "none") return [];
  if (kind === "centre") return [run([...running(pts, 2.2), ...running(pts, 2.2).reverse()])];
  if (kind === "edge") {
    const side = (s) => walk(pts, 2, closed).map(({ p, n }) => [p[0] + (n[0] * s * width) / 3, p[1] + (n[1] * s * width) / 3]);
    return [run([...side(1), ...side(-1).reverse()])];
  }
  const z = satinColumn(pts, closed, { width: width * 0.65, density: kind === "fill" ? 1.4 : 2.2, splitLength: 6, shortStitch: false });
  return [run([...running(pts, 2.5), ...z.reverse()])];
};

const sequins = (pts, closed, { diameter, spacing }) => {
  const steps = walk(pts, Math.max(spacing, 1), closed);
  const r = diameter / 2;
  return steps.map(({ p, n }) => ({ sequin: true, pts: [p, [p[0] + n[0] * (r + 0.3), p[1] + n[1] * (r + 0.3)], p, [p[0] - n[0] * (r + 0.3), p[1] - n[1] * (r + 0.3)], p] }));
};

const closeRing = (s) => (s.closed && dist(s.pts[0], s.pts[s.pts.length - 1]) > 1e-6 ? [...s.pts, s.pts[0]] : s.pts);

// One design object (flattened) -> runs
export const generate = (subs, rawStitch) => {
  const s = withDefaults(rawStitch);
  const lines = subs.map((sub) => ({ closed: sub.closed, pts: closeRing(sub) }));
  const shapes = subs.filter((x) => x.closed && x.pts.length > 2).map((x) => x.pts);
  const each = (fn) => lines.flatMap((l) => fn(l.pts, l.closed));
  switch (s.type) {
    case "running": return each((p) => [run(running(p, s.length))]);
    case "triple": return each((p) => [run(triple(p, s.length))]);
    case "manual": return each((p) => [run(p)]);
    case "cording": return each((p) => {
      const base = running(p, s.length), out = [];
      for (let i = 0; i < s.passes; i++) out.push(...(i % 2 ? base.slice().reverse() : base));
      return [run(out)];
    });
    case "zigzag": return each((p, c) => [run(satinColumn(p, c, { width: s.width, density: s.density, shortStitch: false }))]);
    case "satin": {
      const open = lines.filter((l) => !l.closed);
      return [
        ...open.flatMap((l) => [...columnUnderlay(l.pts, false, s.underlay, s.width), run(satinColumn(l.pts, false, s))]),
        ...(shapes.length ? [...shapeUnderlay(shapes, s.underlay, s.angle), ...satinShape(shapes, s)] : []),
      ];
    }
    case "tatami": return shapes.length ? [...shapeUnderlay(shapes, s.underlay, s.angle), ...tatami(shapes, s)] : each((p) => [run(running(p, 2.5))]);
    case "contour": return shapes.length ? contourFill(shapes, s) : each((p) => [run(running(p, s.length))]);
    case "radial": return shapes.length ? radialFill(shapes, s) : each((p) => [run(running(p, s.length))]);
    case "motif": return shapes.length ? motifFill(shapes, s) : each((p) => [run(running(p, s.length))]);
    case "sequin": return each((p, c) => sequins(p, c, s));
    case "applique": return [
      ...each((p) => [run(running(p, s.length))]), { stop: true },
      ...each((p, c) => [run(satinColumn(p, c, { width: s.tackWidth, density: 2, shortStitch: false }))]), { stop: true },
      ...each((p, c) => [run(satinColumn(p, c, { width: s.width, density: s.density }))]),
    ];
  }
  return [];
};
export { apply };
