// Pure 2D geometry. Units are millimetres, y points down, (0,0) is the frame centre.
// A polyline is an array of [x, y].

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const IDENTITY = [1, 0, 0, 1, 0, 0];
export const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const rotatePts = (pts, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
};

export const bounds = (polys) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const poly of polys) for (const [x, y] of poly) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 } : { x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0 };
};

// ---- Bezier nodes -> polylines ----
// node = { x, y, in?: [dx,dy], out?: [dx,dy] }  (handles are relative to the node)
const flattenCubic = (p0, p1, p2, p3, tol, out) => {
  const est = dist(p0, p1) + dist(p1, p2) + dist(p2, p3);
  const bend = Math.max(
    Math.hypot(p0[0] - 2 * p1[0] + p2[0], p0[1] - 2 * p1[1] + p2[1]),
    Math.hypot(p1[0] - 2 * p2[0] + p3[0], p1[1] - 2 * p2[1] + p3[1])
  );
  const n = Math.min(200, Math.max(1, Math.ceil(Math.sqrt((0.75 * bend) / tol)), Math.ceil(est / 40)));
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
};

export const flattenSubpath = (sub, matrix = IDENTITY, tol = 0.03) => {
  const nodes = sub.nodes || [];
  if (!nodes.length) return [];
  const abs = (n, h) => apply(matrix, h ? [n.x + h[0], n.y + h[1]] : [n.x, n.y]);
  const out = [abs(nodes[0])];
  const last = sub.closed ? nodes.length : nodes.length - 1;
  for (let i = 0; i < last; i++) {
    const a = nodes[i], b = nodes[(i + 1) % nodes.length];
    if (a.out || b.in) flattenCubic(abs(a), abs(a, a.out), abs(b, b.in), abs(b), tol, out);
    else out.push(abs(b));
  }
  return dedupe(out);
};

export const flattenObject = (obj, tol) =>
  (obj.subpaths || [])
    .map((s) => ({ closed: !!s.closed, pts: flattenSubpath(s, obj.matrix || IDENTITY, tol) }))
    .filter((s) => s.pts.length > 1);

export const dedupe = (pts, eps = 1e-6) => {
  const out = [];
  for (const p of pts) if (!out.length || dist(out[out.length - 1], p) > eps) out.push(p);
  return out;
};

export const polylineLength = (pts) => {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
};

// Points every `step` along the line, keeping sharp corners so shapes stay crisp.
export const resample = (pts, step, cornerDeg = 35) => {
  if (pts.length < 2) return pts.slice();
  const cos = Math.cos((cornerDeg * Math.PI) / 180);
  const out = [pts[0]];
  let chunk = [pts[0]];
  const flush = () => {
    const len = polylineLength(chunk);
    if (len < 1e-9) return;
    const n = Math.max(1, Math.round(len / step));
    const each = len / n;
    let want = each, done = 0, made = 1;
    for (let i = 1; i < chunk.length && made < n; i++) {
      const d = dist(chunk[i - 1], chunk[i]);
      while (made < n && want <= done + d + 1e-9) {
        const t = (want - done) / d;
        out.push([chunk[i - 1][0] + (chunk[i][0] - chunk[i - 1][0]) * t, chunk[i - 1][1] + (chunk[i][1] - chunk[i - 1][1]) * t]);
        want += each; made++;
      }
      done += d;
    }
    out.push(chunk[chunk.length - 1]);
  };
  for (let i = 1; i < pts.length; i++) {
    chunk.push(pts[i]);
    if (i < pts.length - 1) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const la = dist(a, b), lb = dist(b, c);
      const dot = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (la * lb || 1);
      if (dot < cos) { flush(); chunk = [pts[i]]; }
    }
  }
  flush();
  return out;
};

// Evenly spaced points with unit normals; used for satin columns, zigzags and sequins.
export const walk = (pts, step, closed = false) => {
  const total = polylineLength(pts);
  const n = Math.max(1, Math.round(total / step));
  const each = total / n;
  const res = [];
  let i = 1, done = 0;
  for (let k = 0; k <= n; k++) {
    const want = Math.min(total, k * each);
    while (i < pts.length - 1 && done + dist(pts[i - 1], pts[i]) < want - 1e-9) { done += dist(pts[i - 1], pts[i]); i++; }
    const d = dist(pts[i - 1], pts[i]) || 1;
    const t = Math.min(1, Math.max(0, (want - done) / d));
    res.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]);
  }
  return res.map((p, k) => {
    const wrap = closed && res.length > 3;
    const a = k > 0 ? res[k - 1] : wrap ? res[res.length - 2] : p;
    const b = k < res.length - 1 ? res[k + 1] : wrap ? res[1] : p;
    const l = dist(a, b) || 1;
    return { p, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] };
  });
};

// Even-odd rule, so inner paths become holes.
export const inside = (polys, x, y) => {
  let hit = false;
  for (const poly of polys) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  }
  return hit;
};

export const area = (poly) => {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return a / 2;
};

// Horizontal scanline: sorted [x0, x1] spans inside the shape at height y.
// Edges are bucketed once by makeScanner so big shapes stay fast.
export const makeScanner = (polys, rowHeight) => {
  const b = bounds(polys);
  const buckets = new Map();
  for (const poly of polys) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const p = poly[j], q = poly[i];
      if (p[1] === q[1]) continue;
      const lo = Math.floor((Math.min(p[1], q[1]) - b.y0) / rowHeight);
      const hi = Math.floor((Math.max(p[1], q[1]) - b.y0) / rowHeight);
      for (let r = lo; r <= hi; r++) {
        if (!buckets.has(r)) buckets.set(r, []);
        buckets.get(r).push(p, q);
      }
    }
  }
  return {
    b,
    spans(y) {
      const edges = buckets.get(Math.floor((y - b.y0) / rowHeight));
      if (!edges) return [];
      const xs = [];
      for (let i = 0; i < edges.length; i += 2) {
        const p = edges[i], q = edges[i + 1];
        if (p[1] > y !== q[1] > y) xs.push(p[0] + ((y - p[1]) * (q[0] - p[0])) / (q[1] - p[1]));
      }
      xs.sort((m, n) => m - n);
      const out = [];
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.05) out.push([xs[i], xs[i + 1]]);
      return out;
    },
  };
};

// ---- Inward offsets through a distance field (robust with holes and thin necks) ----
const edt1d = (f, n, d, v, z) => {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
};

export const distanceField = (polys, wantedRes = 0.25) => {
  const b = bounds(polys);
  const res = Math.max(wantedRes, Math.sqrt((b.w * b.h) / 900000));
  const w = Math.ceil(b.w / res) + 5, h = Math.ceil(b.h / res) + 5;
  const ox = b.x0 - 2 * res, oy = b.y0 - 2 * res;
  const BIG = 1e12;
  const grid = new Float64Array(w * h);
  const scan = makeScanner(polys, res);
  for (let j = 0; j < h; j++) {
    for (const [x0, x1] of scan.spans(oy + j * res + 1e-7)) {
      const from = Math.ceil((x0 - ox) / res), to = Math.floor((x1 - ox) / res);
      for (let i = Math.max(0, from); i <= Math.min(w - 1, to); i++) grid[j * w + i] = BIG;
    }
  }
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < h; j++) f[j] = grid[j * w + i];
    edt1d(f, h, d, v, z);
    for (let j = 0; j < h; j++) grid[j * w + i] = d[j];
  }
  let max = 0;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) f[i] = grid[j * w + i];
    edt1d(f, w, d, v, z);
    for (let i = 0; i < w; i++) {
      const value = Math.max(0, Math.sqrt(d[i]) - 0.5) * res;
      grid[j * w + i] = value;
      if (value > max) max = value;
    }
  }
  return { grid, w, h, res, ox, oy, max };
};

// Marching squares: closed loops where the distance from the edge equals `level`.
export const contourLoops = (field, level) => {
  const { grid, w, h, res, ox, oy } = field;
  const next = new Map(), points = new Map();
  const point = (key, i0, j0, i1, j1) => {
    if (!points.has(key)) {
      const a = grid[j0 * w + i0], b = grid[j1 * w + i1], t = (level - a) / (b - a || 1e-9);
      points.set(key, [ox + (i0 + (i1 - i0) * t) * res, oy + (j0 + (j1 - j0) * t) * res]);
    }
    return key;
  };
  for (let j = 0; j < h - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const k = j * w + i;
      const code = (grid[k] > level ? 1 : 0) | (grid[k + 1] > level ? 2 : 0) | (grid[k + w + 1] > level ? 4 : 0) | (grid[k + w] > level ? 8 : 0);
      if (!code || code === 15) continue;
      const T = () => point(2 * k, i, j, i + 1, j), B = () => point(2 * (k + w), i, j + 1, i + 1, j + 1);
      const L = () => point(2 * k + 1, i, j, i, j + 1), R = () => point(2 * (k + 1) + 1, i + 1, j, i + 1, j + 1);
      const link = (a, b) => next.set(a, b);
      switch (code) { // the inside is always on the same hand, so loops chain up
        case 1: link(L(), T()); break;
        case 2: link(T(), R()); break;
        case 3: link(L(), R()); break;
        case 4: link(R(), B()); break;
        case 5: link(L(), T()); link(R(), B()); break;
        case 6: link(T(), B()); break;
        case 7: link(L(), B()); break;
        case 8: link(B(), L()); break;
        case 9: link(B(), T()); break;
        case 10: link(T(), R()); link(B(), L()); break;
        case 11: link(B(), R()); break;
        case 12: link(R(), L()); break;
        case 13: link(R(), T()); break;
        case 14: link(T(), L()); break;
      }
    }
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value;
    const loop = [];
    let at = start;
    while (next.has(at)) { loop.push(points.get(at)); const to = next.get(at); next.delete(at); at = to; }
    if (loop.length > 3) { loop.push(loop[0]); loops.push(simplify(loop, res * 0.35)); }
  }
  return loops;
};

// Ramer-Douglas-Peucker without recursion
export const simplify = (pts, eps) => {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = 0, at = -1;
    const [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, l = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const d = l < 1e-9 ? dist(pts[i], pts[a]) : Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / l;
      if (d > far) { far = d; at = i; }
    }
    if (far > eps) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};
