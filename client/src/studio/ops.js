// Pure editing operations on a design document. Everything returns new objects (undo depends on it).
import { apply, bounds, flattenObject, inside, multiply } from "../../../shared/stitch-engine/geometry.js";

export const uid = () => Math.random().toString(36).slice(2, 10);
const FILLS = new Set(["satin", "tatami", "contour", "radial", "motif"]);
export const newObject = (subpaths, stitch, color, name) => ({ id: uid(), name, subpaths, matrix: [1, 0, 0, 1, 0, 0], stitch, color });

// Flattened outlines are cached per object, so dragging stays fast
const cache = new WeakMap();
export const outline = (o) => { let v = cache.get(o); if (!v) cache.set(o, (v = flattenObject(o, 0.08))); return v; };
export const boundsOf = (list) => bounds(list.flatMap((o) => outline(o).map((s) => s.pts)));

const segDistance = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
// The topmost object under the pointer
export const hitTest = (objects, p, tolerance) => {
  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i];
    if (o.hidden || o.locked) continue;
    const subs = outline(o);
    for (const s of subs) for (let k = 1; k < s.pts.length + (s.closed ? 1 : 0); k++) if (segDistance(p, s.pts[k - 1], s.pts[k % s.pts.length]) <= tolerance) return o;
    const closed = subs.filter((s) => s.closed).map((s) => s.pts);
    if (closed.length && FILLS.has(o.stitch.type) && inside(closed, p[0], p[1])) return o;
  }
  return null;
};
export const withGroups = (objects, ids) => {
  const groups = new Set(objects.filter((o) => ids.includes(o.id) && o.group).map((o) => o.group));
  return objects.filter((o) => ids.includes(o.id) || groups.has(o.group)).map((o) => o.id);
};

const mapIds = (objects, ids, fn) => objects.map((o) => (ids.includes(o.id) ? fn(o) : o));
export const transform = (objects, ids, m) => mapIds(objects, ids, (o) => (o.locked ? o : { ...o, matrix: multiply(m, o.matrix) }));
export const translation = (dx, dy) => [1, 0, 0, 1, dx, dy];
export const scaling = (sx, sy, ax, ay) => [sx, 0, 0, sy, ax - sx * ax, ay - sy * ay];
export const rotation = (rad, cx, cy) => { const c = Math.cos(rad), s = Math.sin(rad); return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]; };

export const patch = (objects, ids, values) => mapIds(objects, ids, (o) => ({ ...o, ...(typeof values === "function" ? values(o) : values) }));
export const remove = (objects, ids) => objects.filter((o) => !ids.includes(o.id) || o.locked);

const copy = (list, m) => {
  const groups = new Map();
  return list.map((o) => {
    if (o.group && !groups.has(o.group)) groups.set(o.group, uid());
    return { ...o, id: uid(), matrix: multiply(m, o.matrix), group: o.group ? groups.get(o.group) : null, locked: false };
  });
};
export const duplicate = (objects, ids, dx = 5, dy = 5) => { const added = copy(objects.filter((o) => ids.includes(o.id)), translation(dx, dy)); return { objects: [...objects, ...added], ids: added.map((o) => o.id) }; };
export const mirror = (objects, ids, axis) => {
  const b = boundsOf(objects.filter((o) => ids.includes(o.id))), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  return transform(objects, ids, axis === "x" ? scaling(-1, 1, cx, cy) : scaling(1, -1, cx, cy));
};
// Each group (or single object) moves as one unit
export const align = (objects, ids, how, frame) => {
  const units = new Map();
  for (const o of objects) if (ids.includes(o.id)) units.set(o.group || o.id, [...(units.get(o.group || o.id) || []), o]);
  const all = units.size > 1 ? boundsOf([...units.values()].flat()) : { x0: -frame.width / 2, y0: -frame.height / 2, x1: frame.width / 2, y1: frame.height / 2 };
  let next = objects;
  for (const list of units.values()) {
    const b = boundsOf(list);
    const dx = { left: all.x0 - b.x0, center: (all.x0 + all.x1 - b.x0 - b.x1) / 2, right: all.x1 - b.x1 }[how] || 0;
    const dy = { top: all.y0 - b.y0, middle: (all.y0 + all.y1 - b.y0 - b.y1) / 2, bottom: all.y1 - b.y1 }[how] || 0;
    next = transform(next, list.map((o) => o.id), translation(dx, dy));
  }
  return next;
};
export const gridArray = (objects, ids, { rows, cols, gapX, gapY }) => {
  const list = objects.filter((o) => ids.includes(o.id)), b = boundsOf(list), added = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (r || c) added.push(...copy(list, translation(c * (b.w + gapX), r * (b.h + gapY))));
  return { objects: [...objects, ...added], ids: [...ids, ...added.map((o) => o.id)] };
};
export const radialArray = (objects, ids, { count, radius }) => {
  const list = objects.filter((o) => ids.includes(o.id)), b = boundsOf(list), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const moved = transform(objects, ids, translation(0, -radius)), base = moved.filter((o) => ids.includes(o.id)), added = [];
  for (let i = 1; i < count; i++) added.push(...copy(base, rotation((i * 2 * Math.PI) / count, cx, cy)));
  return { objects: [...moved, ...added], ids: [...ids, ...added.map((o) => o.id)] };
};
// A border: the same motif repeated along the four sides of a rectangle
export const borderAlong = (parts, width, height) => {
  const b = boundsOf(parts), out = [], side = (length, angle, ox, oy) => {
    const n = Math.max(1, Math.round(length / b.w)), k = length / n / b.w;
    for (let i = 0; i < n; i++) {
      const place = multiply(translation(ox, oy), multiply(rotation(angle, 0, 0), multiply(translation((i + 0.5) * b.w * k, 0), multiply([k, 0, 0, 1, 0, 0], translation(-(b.x0 + b.x1) / 2, -(b.y0 + b.y1) / 2)))));
      out.push(...copy(parts, place));
    }
  };
  side(width, 0, -width / 2, -height / 2); side(height, Math.PI / 2, width / 2, -height / 2); side(width, Math.PI, width / 2, height / 2); side(height, -Math.PI / 2, -width / 2, height / 2);
  const group = uid();
  return out.map((o) => ({ ...o, group }));
};
// Stitch order is list order: up = sewn later
export const reorder = (objects, id, dir) => {
  const i = objects.findIndex((o) => o.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= objects.length) return objects;
  const next = objects.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

// Node editing happens in the object's own coordinates
const invert = ([a, b, c, d, e, f]) => { const det = a * d - b * c || 1e-9; return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]; };
export const toLocal = (o, p) => apply(invert(o.matrix), p);
export const toWorld = (o, p) => apply(o.matrix, p);
export const moveNode = (o, s, n, world, handle) => {
  const local = toLocal(o, world);
  return { ...o, subpaths: o.subpaths.map((sub, i) => (i !== s ? sub : { ...sub, nodes: sub.nodes.map((node, k) => {
    if (k !== n) return node;
    if (!handle) return { ...node, x: local[0], y: local[1] };
    const value = [local[0] - node.x, local[1] - node.y];
    return { ...node, [handle]: value, ...(node.in && node.out && { [handle === "in" ? "out" : "in"]: [-value[0], -value[1]] }) };
  }) })) };
};
export const removeNode = (o, s, n) => ({ ...o, subpaths: o.subpaths.map((sub, i) => (i !== s || sub.nodes.length <= 2 ? sub : { ...sub, nodes: sub.nodes.filter((_, k) => k !== n) })) });
export const toggleSmooth = (o, s, n) => ({ ...o, subpaths: o.subpaths.map((sub, i) => (i !== s ? sub : { ...sub, nodes: sub.nodes.map((node, k) => {
  if (k !== n) return node;
  if (node.in || node.out) return { x: node.x, y: node.y };
  const prev = sub.nodes[(k - 1 + sub.nodes.length) % sub.nodes.length], next = sub.nodes[(k + 1) % sub.nodes.length], h = [(next.x - prev.x) / 6, (next.y - prev.y) / 6];
  return { ...node, in: [-h[0], -h[1]], out: h };
}) })) });
