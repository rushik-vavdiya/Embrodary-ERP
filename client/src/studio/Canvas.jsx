import { useCallback, useEffect, useRef, useState } from "react";
import { Layer, Shape, Stage } from "react-konva";
import { ellipse, polyline, rect, regular, smooth } from "../../../shared/stitch-engine/shapes.js";
import { simplify } from "../../../shared/stitch-engine/geometry.js";
import { drawStitches, tracePath } from "./draw.js";
import { boundsOf, hitTest, moveNode, removeNode, rotation, scaling, toWorld, toggleSmooth, transform, translation, withGroups } from "./ops.js";

const RULER = 22, FILLS = ["satin", "tatami", "contour", "radial", "motif"];
const HANDLES = [["nw", 0, 0], ["n", 0.5, 0], ["ne", 1, 0], ["e", 1, 0.5], ["se", 1, 1], ["s", 0.5, 1], ["sw", 0, 1], ["w", 0, 0.5]];
const DRAG_TOOLS = ["rect", "ellipse", "polygon", "line"];

export default function Canvas({ doc, mode, compiled, simIndex, tool, sides, selected, onSelect, onCommit, onDraw, options, apiRef, readOnly, onPointer }) {
  const box = useRef(null), [size, setSize] = useState({ w: 800, h: 600 }), [view, setView] = useState({ k: 3, x: 400, y: 300 }), [preview, setPreview] = useState(null), [draft, setDraft] = useState(null), [guides, setGuides] = useState([]), [node, setNode] = useState(null);
  const drag = useRef(null), pointers = useRef(new Map()), space = useRef(false), top = useRef(null), left = useRef(null), moved = useRef(false);
  const objects = preview || doc.objects || [], frame = doc.frame, chosen = objects.filter((o) => selected.includes(o.id) && !o.hidden), b = chosen.length ? boundsOf(chosen) : null;
  const world = (e) => { const r = box.current.getBoundingClientRect(); return [(e.clientX - r.left - view.x) / view.k, (e.clientY - r.top - view.y) / view.k]; };
  const screen = ([x, y]) => [x * view.k + view.x, y * view.k + view.y];

  const fit = useCallback(() => { const k = Math.min((size.w - 80) / frame.width, (size.h - 80) / frame.height); setView({ k: Math.max(0.1, k), x: size.w / 2 + RULER / 2, y: size.h / 2 + RULER / 2 }); }, [size, frame.width, frame.height]);
  const zoom = useCallback((factor, cx = size.w / 2, cy = size.h / 2) => (moved.current = true) && setView((v) => { const k = Math.min(80, Math.max(0.1, v.k * factor)); return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k }; }), [size]);
  apiRef.current = { fit: () => { moved.current = false; fit(); }, zoom, finish: () => finishPath(), cancel: () => { setDraft(null); setNode(null); }, deleteNode: () => { if (!node) return false; const o = objects.find((x) => x.id === node.id); if (!o) return false; onCommit(objects.map((x) => (x === o ? removeNode(o, node.s, node.n) : x))); setNode(null); return true; } };

  useEffect(() => { const watch = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height })); watch.observe(box.current); return () => watch.disconnect(); }, []);
  useEffect(() => { if (!moved.current && size.w > 100) fit(); }, [size, fit]);
  useEffect(() => {
    const el = box.current, wheel = (e) => { e.preventDefault(); const r = el.getBoundingClientRect(); if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); else { moved.current = true; setView((v) => ({ ...v, x: v.x - e.deltaY })); } };
    const key = (e) => { if (e.code === "Space" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { space.current = e.type === "keydown"; e.preventDefault(); } };
    el.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("keydown", key); window.addEventListener("keyup", key);
    return () => { el.removeEventListener("wheel", wheel); window.removeEventListener("keydown", key); window.removeEventListener("keyup", key); };
  }, [zoom]);
  useEffect(() => { setDraft(null); setNode(null); }, [tool]);
  useEffect(() => { setPreview(null); }, [doc]);

  // Snap to the grid, the frame centre and edges, and other objects
  const snap = (p, skip = []) => {
    const near = 8 / view.k, lines = [];
    let [x, y] = p;
    if (options.snapObjects) {
      const xs = [0, -frame.width / 2, frame.width / 2], ys = [0, -frame.height / 2, frame.height / 2];
      for (const o of objects) if (!skip.includes(o.id) && !o.hidden) { const q = boundsOf([o]); xs.push(q.x0, (q.x0 + q.x1) / 2, q.x1); ys.push(q.y0, (q.y0 + q.y1) / 2, q.y1); }
      const bx = xs.find((v) => Math.abs(v - x) < near), by = ys.find((v) => Math.abs(v - y) < near);
      if (bx !== undefined) { x = bx; lines.push(["x", bx]); }
      if (by !== undefined) { y = by; lines.push(["y", by]); }
    }
    if (options.snapGrid) { if (!lines.some((l) => l[0] === "x")) x = Math.round(x / options.grid) * options.grid; if (!lines.some((l) => l[0] === "y")) y = Math.round(y / options.grid) * options.grid; }
    setGuides(lines);
    return [x, y];
  };
  const finishPath = (close = false) => {
    if (draft?.type === "path" && draft.nodes.length > 1) onDraw([{ closed: Boolean(close || draft.closed), nodes: draft.nodes }]);
    setDraft(null);
  };
  const handleAt = (e) => {
    if (!b) return null;
    const r = box.current.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, slack = e.pointerType === "touch" ? 18 : 9;
    const [mx, my] = screen([(b.x0 + b.x1) / 2, b.y0]);
    if (Math.hypot(px - mx, py - (my - 28)) < slack) return "rotate";
    return HANDLES.find(([, fx, fy]) => { const [x, y] = screen([b.x0 + b.w * fx, b.y0 + b.h * fy]); return Math.hypot(px - x, py - y) < slack; })?.[0];
  };

  const down = (e) => {
    moved.current = true;
    box.current.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.current.size === 2) { const [a, c] = [...pointers.current.values()]; drag.current = { type: "pinch", d: Math.hypot(a[0] - c[0], a[1] - c[1]) }; setDraft(null); return; }
    const p = world(e), tol = (e.pointerType === "touch" ? 16 : 6) / view.k;
    if (e.button === 1 || e.button === 2 || space.current || tool === "pan") { drag.current = { type: "pan", x: e.clientX - view.x, y: e.clientY - view.y }; return; }
    if (mode !== "design" || readOnly) { drag.current = { type: "pan", x: e.clientX - view.x, y: e.clientY - view.y }; return; }
    if (tool === "select") {
      const handle = handleAt(e);
      if (handle) { drag.current = { type: handle === "rotate" ? "rotate" : "scale", handle, start: p, b, ids: selected }; return; }
      const hit = hitTest(objects, p, tol);
      if (!hit) { if (!e.shiftKey) onSelect([]); drag.current = { type: "marquee", start: p }; return; }
      const unit = withGroups(objects, [hit.id]);
      const ids = e.shiftKey ? (selected.includes(hit.id) ? selected.filter((i) => !unit.includes(i)) : [...selected, ...unit]) : selected.includes(hit.id) ? selected : unit;
      onSelect(ids);
      drag.current = { type: "move", start: p, ids, b: boundsOf(objects.filter((o) => ids.includes(o.id))) };
    } else if (tool === "nodes") {
      const o = objects.find((x) => x.id === selected[0]);
      if (o) for (let s = 0; s < o.subpaths.length; s++) for (let n = 0; n < o.subpaths[s].nodes.length; n++) {
        const q = o.subpaths[s].nodes[n], at = toWorld(o, [q.x, q.y]);
        if (node?.id === o.id && node.s === s && node.n === n) for (const h of ["in", "out"]) if (q[h]) { const hp = toWorld(o, [q.x + q[h][0], q.y + q[h][1]]); if (Math.hypot(hp[0] - p[0], hp[1] - p[1]) < tol * 1.5) { drag.current = { type: "node", id: o.id, s, n, handle: h }; return; } }
        if (Math.hypot(at[0] - p[0], at[1] - p[1]) < tol * 1.5) { setNode({ id: o.id, s, n }); drag.current = { type: "node", id: o.id, s, n }; return; }
      }
      const hit = hitTest(objects, p, tol);
      onSelect(hit ? [hit.id] : []);
      setNode(null);
    } else if (tool === "freehand") {
      drag.current = { type: "free", pts: [p] };
      setDraft({ type: "free", pts: [p] });
    } else if (tool === "bezier" || tool === "polyline" || tool === "manual") {
      const q = tool === "manual" ? p : snap(p), nodes = draft?.nodes || [], first = nodes[0];
      if (first && nodes.length > 2 && tool !== "manual" && Math.hypot(first.x - q[0], first.y - q[1]) < tol * 1.5) return finishPath(true);
      const last = nodes[nodes.length - 1];
      if (last && Math.hypot(last.x - q[0], last.y - q[1]) < tol * 0.5) return finishPath();
      setDraft({ type: "path", nodes: [...nodes, { x: q[0], y: q[1] }] });
      if (tool === "bezier") drag.current = { type: "pull", index: nodes.length };
    } else if (DRAG_TOOLS.includes(tool)) {
      const q = snap(p);
      drag.current = { type: "shape", start: q };
    }
  };

  const move = (e) => {
    const p = world(e);
    onPointer?.(p);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const d = drag.current;
    if (!d) return;
    if (d.type === "pinch") {
      const [a, c] = [...pointers.current.values()];
      if (!c) return;
      const dist = Math.hypot(a[0] - c[0], a[1] - c[1]), r = box.current.getBoundingClientRect();
      zoom(dist / d.d, (a[0] + c[0]) / 2 - r.left, (a[1] + c[1]) / 2 - r.top);
      d.d = dist;
    } else if (d.type === "pan") setView((v) => ({ ...v, x: e.clientX - d.x, y: e.clientY - d.y }));
    else if (d.type === "move") {
      let dx = p[0] - d.start[0], dy = p[1] - d.start[1];
      if (!d.moved && Math.hypot(dx, dy) * view.k < 4) return;
      d.moved = true;
      const centre = [(d.b.x0 + d.b.x1) / 2 + dx, (d.b.y0 + d.b.y1) / 2 + dy], to = snap(centre, d.ids);
      dx += to[0] - centre[0]; dy += to[1] - centre[1];
      d.result = transform(doc.objects, d.ids, translation(dx, dy));
      setPreview(d.result);
    } else if (d.type === "scale") {
      const [, fx, fy] = HANDLES.find((h) => h[0] === d.handle), ax = d.b.x0 + d.b.w * (1 - fx), ay = d.b.y0 + d.b.h * (1 - fy);
      let sx = fx === 0.5 ? 1 : (p[0] - ax) / (d.start[0] - ax || 1), sy = fy === 0.5 ? 1 : (p[1] - ay) / (d.start[1] - ay || 1);
      if (fx !== 0.5 && fy !== 0.5 && !e.shiftKey) sx = sy = Math.max(Math.abs(sx), Math.abs(sy)) * Math.sign(sx || 1);
      if (Math.abs(sx) < 0.02 || Math.abs(sy) < 0.02) return;
      d.result = transform(doc.objects, d.ids, scaling(sx, sy, ax, ay));
      setPreview(d.result);
    } else if (d.type === "rotate") {
      const cx = (d.b.x0 + d.b.x1) / 2, cy = (d.b.y0 + d.b.y1) / 2;
      let a = Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(d.start[1] - cy, d.start[0] - cx);
      if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
      d.result = transform(doc.objects, d.ids, rotation(a, cx, cy));
      setPreview(d.result);
    } else if (d.type === "node") {
      const q = d.handle ? p : snap(p, [d.id]);
      d.result = doc.objects.map((o) => (o.id === d.id ? moveNode(o, d.s, d.n, q, d.handle) : o));
      setPreview(d.result);
    } else if (d.type === "marquee") setDraft({ type: "marquee", a: d.start, b: p });
    else if (d.type === "free") { d.pts.push(p); setDraft({ type: "free", pts: d.pts.slice() }); }
    else if (d.type === "pull") setDraft((s) => s && { ...s, nodes: s.nodes.map((n, i) => { if (i !== d.index) return n; const h = [p[0] - n.x, p[1] - n.y]; return Math.hypot(...h) * view.k < 4 ? n : { ...n, out: h, in: [-h[0], -h[1]] }; }) });
    else if (d.type === "shape") {
      const q = snap(p), [x0, y0] = d.start;
      let w = q[0] - x0, h = q[1] - y0;
      if (e.shiftKey && tool !== "line") w = h = Math.max(Math.abs(w), Math.abs(h)) * Math.sign(w || 1);
      const subs = tool === "line" ? [{ closed: false, nodes: [{ x: x0, y: y0 }, { x: q[0], y: q[1] }] }]
        : tool === "rect" ? rect(Math.min(x0, x0 + w), Math.min(y0, y0 + h), Math.abs(w), Math.abs(h))
          : tool === "ellipse" ? ellipse(x0 + w / 2, y0 + h / 2, Math.abs(w / 2), Math.abs(h / 2))
            : regular(x0, y0, Math.hypot(w, h), sides);
      d.result = Math.hypot(w, h) * view.k > 6 ? subs : null;
      setDraft(d.result ? { type: "shape", subs } : null);
    }
  };

  const up = (e) => {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    drag.current = null;
    setGuides([]);
    if (!d) return;
    if (["move", "scale", "rotate", "node"].includes(d.type) && d.result) onCommit(d.result);
    else if (d.type === "marquee" && draft?.type === "marquee") {
      const [x0, x1] = [draft.a[0], draft.b[0]].sort((a, c) => a - c), [y0, y1] = [draft.a[1], draft.b[1]].sort((a, c) => a - c);
      const inside = objects.filter((o) => !o.hidden && !o.locked).filter((o) => { const q = boundsOf([o]); return q.x0 >= x0 && q.x1 <= x1 && q.y0 >= y0 && q.y1 <= y1; });
      onSelect(withGroups(objects, inside.map((o) => o.id)));
      setDraft(null);
    } else if (d.type === "free") {
      const pts = simplify(d.pts, 1.5 / view.k);
      if (pts.length > 1) {
        const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 10 / view.k;
        onDraw(smooth(closed ? pts.slice(0, -1) : pts, closed));
      }
      setDraft(null);
    } else if (d.type === "shape") { if (d.result) onDraw(d.result); setDraft(null); }
  };

  // ---- Painting ----
  const paintBase = (ctx) => {
    const c = ctx._context;
    c.save(); c.translate(view.x, view.y); c.scale(view.k, view.k);
    const w = frame.width, h = frame.height, step = options.grid * view.k >= 6 ? options.grid : options.grid * Math.ceil(6 / (options.grid * view.k));
    c.fillStyle = "#fdfcf9";
    const outlineFrame = () => { c.beginPath(); if (frame.shape === "round" || frame.shape === "oval") c.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); else c.rect(-w / 2, -h / 2, w, h); };
    outlineFrame();
    c.fill();
    if (options.showGrid) {
      c.save(); c.clip(); c.beginPath(); c.lineWidth = 1 / view.k; c.strokeStyle = "#e7e5e4";
      for (let x = Math.ceil(-w / 2 / step) * step; x <= w / 2; x += step) { c.moveTo(x, -h / 2); c.lineTo(x, h / 2); }
      for (let y = Math.ceil(-h / 2 / step) * step; y <= h / 2; y += step) { c.moveTo(-w / 2, y); c.lineTo(w / 2, y); }
      c.stroke(); c.restore();
    }
    outlineFrame(); // the grid replaced the current path
    c.lineWidth = 1.5 / view.k; c.strokeStyle = "#78716c"; c.stroke();
    c.lineWidth = 1 / view.k; c.strokeStyle = "#a8a29e"; c.beginPath(); c.moveTo(-6 / view.k, 0); c.lineTo(6 / view.k, 0); c.moveTo(0, -6 / view.k); c.lineTo(0, 6 / view.k); c.stroke();
    c.restore();
  };
  const paintObjects = (ctx) => {
    const c = ctx._context;
    c.save(); c.translate(view.x, view.y); c.scale(view.k, view.k);
    if (mode === "design") for (const o of objects) {
      if (o.hidden) continue;
      c.beginPath(); tracePath(c, o);
      const fill = FILLS.includes(o.stitch.type) && o.subpaths.some((s) => s.closed);
      c.strokeStyle = o.color?.hex || "#1f2937";
      if (fill) { c.fillStyle = c.strokeStyle; c.globalAlpha = 0.55; c.fill("evenodd"); c.globalAlpha = 1; c.lineWidth = 1 / view.k; }
      else c.lineWidth = Math.max(1.5 / view.k, ["satin", "zigzag"].includes(o.stitch.type) ? o.stitch.width || 3 : 0.35);
      c.lineCap = "round"; c.lineJoin = "round"; c.stroke();
    }
    else if (compiled) drawStitches(c, compiled, simIndex ?? compiled.count, { jumps: options.showJumps });
    if (mode !== "design" && compiled && simIndex !== null && simIndex > 0) {
      const i = Math.min(simIndex, compiled.count) - 1, x = compiled.x[i] / 10, y = compiled.y[i] / 10, r = 7 / view.k;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.moveTo(x - r * 1.8, y); c.lineTo(x + r * 1.8, y); c.moveTo(x, y - r * 1.8); c.lineTo(x, y + r * 1.8);
      c.strokeStyle = "#111827"; c.lineWidth = 1.5 / view.k; c.stroke();
    }
    c.restore();
  };
  const paintOverlay = (ctx) => {
    const c = ctx._context;
    c.save(); c.translate(view.x, view.y); c.scale(view.k, view.k);
    const px = 1 / view.k, dot = (x, y, r = 4, fill = "#fff") => { c.beginPath(); c.rect(x - r * px, y - r * px, r * 2 * px, r * 2 * px); c.fillStyle = fill; c.fill(); c.strokeStyle = "#0f766e"; c.lineWidth = 1.5 * px; c.stroke(); };
    if (mode === "design" && b && tool === "select") {
      c.setLineDash([4 * px, 3 * px]); c.strokeStyle = "#0f766e"; c.lineWidth = px; c.strokeRect(b.x0, b.y0, b.w, b.h); c.setLineDash([]);
      c.beginPath(); c.moveTo((b.x0 + b.x1) / 2, b.y0); c.lineTo((b.x0 + b.x1) / 2, b.y0 - 28 * px); c.stroke();
      for (const [, fx, fy] of HANDLES) dot(b.x0 + b.w * fx, b.y0 + b.h * fy);
      c.beginPath(); c.arc((b.x0 + b.x1) / 2, b.y0 - 28 * px, 5 * px, 0, Math.PI * 2); c.fillStyle = "#fff"; c.fill(); c.stroke();
    }
    if (mode === "design" && tool === "nodes" && chosen[0]) {
      const o = chosen[0];
      c.beginPath(); tracePath(c, o); c.strokeStyle = "#0f766e"; c.lineWidth = px; c.stroke();
      o.subpaths.forEach((sub, s) => sub.nodes.forEach((q, n) => {
        const at = toWorld(o, [q.x, q.y]), on = node?.id === o.id && node.s === s && node.n === n;
        if (on) for (const h of ["in", "out"]) if (q[h]) { const hp = toWorld(o, [q.x + q[h][0], q.y + q[h][1]]); c.beginPath(); c.moveTo(...at); c.lineTo(...hp); c.stroke(); dot(...hp, 3); }
        dot(...at, 3.5, on ? "#0f766e" : "#fff");
      }));
    }
    if (draft) {
      c.strokeStyle = "#0f766e"; c.lineWidth = 1.5 * px; c.beginPath();
      if (draft.type === "marquee") { c.setLineDash([4 * px, 3 * px]); c.rect(draft.a[0], draft.a[1], draft.b[0] - draft.a[0], draft.b[1] - draft.a[1]); }
      else if (draft.type === "free") draft.pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
      else if (draft.type === "shape") tracePath(c, { subpaths: draft.subs, matrix: [1, 0, 0, 1, 0, 0] });
      else tracePath(c, { subpaths: [{ closed: false, nodes: draft.nodes }], matrix: [1, 0, 0, 1, 0, 0] });
      c.stroke(); c.setLineDash([]);
      if (draft.type === "path") draft.nodes.forEach((n) => dot(n.x, n.y, 3));
    }
    c.strokeStyle = "#db2777"; c.lineWidth = px;
    for (const [axis, v] of guides) { c.beginPath(); if (axis === "x") { c.moveTo(v, -1e4); c.lineTo(v, 1e4); } else { c.moveTo(-1e4, v); c.lineTo(1e4, v); } c.stroke(); }
    c.restore();
  };
  // Rulers in millimetres
  useEffect(() => {
    for (const [ref, horizontal] of [[top, true], [left, false]]) {
      const el = ref.current, ratio = window.devicePixelRatio || 1, length = horizontal ? size.w : size.h;
      el.width = (horizontal ? length : RULER) * ratio; el.height = (horizontal ? RULER : length) * ratio;
      const c = el.getContext("2d");
      c.scale(ratio, ratio); c.fillStyle = "#f5f5f4"; c.fillRect(0, 0, el.width, el.height);
      c.fillStyle = "#57534e"; c.strokeStyle = "#a8a29e"; c.font = "9px sans-serif";
      const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => s * view.k >= 40) || 1000, offset = horizontal ? view.x : view.y;
      c.beginPath();
      for (let v = Math.floor(-offset / view.k / step) * step; v * view.k + offset < length; v += step / 5) {
        const at = Math.round(v * view.k + offset) + 0.5, major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
        const len = major ? 10 : 5;
        if (horizontal) { c.moveTo(at, RULER); c.lineTo(at, RULER - len); if (major) c.fillText(Math.round(v), at + 2, 10); }
        else { c.moveTo(RULER, at); c.lineTo(RULER - len, at); if (major) { c.save(); c.translate(9, at - 2); c.rotate(-Math.PI / 2); c.fillText(Math.round(v), 0, 0); c.restore(); } }
      }
      c.stroke();
    }
  }, [view, size]);

  const cursor = tool === "pan" || mode !== "design" ? "grab" : tool === "select" || tool === "nodes" ? "default" : "crosshair";
  return (
    <div ref={box} className="relative size-full touch-none overflow-hidden bg-stone-200 select-none" style={{ cursor }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => { if (draft?.type === "path") finishPath(); else if (tool === "nodes" && node) onCommit(objects.map((o) => (o.id === node.id ? toggleSmooth(o, node.s, node.n) : o))); }} onContextMenu={(e) => e.preventDefault()} data-testid="studio-canvas">
      <Stage width={size.w} height={size.h} listening={false}>
        <Layer><Shape sceneFunc={paintBase} /></Layer>
        <Layer><Shape sceneFunc={paintObjects} /></Layer>
        <Layer><Shape sceneFunc={paintOverlay} /></Layer>
      </Stage>
      <canvas ref={top} className="pointer-events-none absolute top-0 left-0" style={{ width: size.w, height: RULER }} />
      <canvas ref={left} className="pointer-events-none absolute top-0 left-0" style={{ width: RULER, height: size.h }} />
      <div className="pointer-events-none absolute top-0 left-0 size-[22px] border-r border-b border-stone-300 bg-stone-100" />
    </div>
  );
}
