import { CMD } from "../../../shared/stitch-engine/compile.js";

// Draws stitches up to `upto` in mm coordinates. `width` is the thread width in mm.
export const drawStitches = (ctx, r, upto = r.count, { width = 0.3, jumps = true, shade = true } = {}) => {
  const { x, y, cmd, colors } = r, n = Math.min(upto, r.count);
  let color = 0, px = 0, py = 0, open = false;
  const flush = () => {
    if (!open) return;
    ctx.strokeStyle = colors[color]?.hex || "#1f2937"; ctx.lineWidth = width; ctx.stroke();
    if (shade) { ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = width * 0.35; ctx.stroke(); }
    open = false;
  };
  const jumpLines = [];
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
  for (let i = 0; i < n; i++) {
    const nx = x[i] / 10, ny = y[i] / 10;
    if (cmd[i] === CMD.STITCH) {
      if (!open) { ctx.beginPath(); ctx.moveTo(px, py); open = true; }
      ctx.lineTo(nx, ny);
      if (i % 4000 === 3999) flush();
    } else {
      flush();
      if (cmd[i] === CMD.COLOR) color++;
      else if (cmd[i] === CMD.JUMP) jumpLines.push([px, py, nx, ny]);
      else if (cmd[i] === CMD.SEQUIN) { ctx.beginPath(); ctx.arc(nx, ny, 2.2, 0, Math.PI * 2); ctx.fillStyle = colors[color]?.hex || "#999"; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 0.3; ctx.stroke(); }
    }
    px = nx; py = ny;
  }
  flush();
  if (jumps && jumpLines.length) {
    ctx.beginPath();
    for (const [a, b, c, d] of jumpLines) { ctx.moveTo(a, b); ctx.lineTo(c, d); }
    ctx.strokeStyle = "rgba(87,83,78,0.55)"; ctx.lineWidth = width * 0.4; ctx.setLineDash([width * 2, width * 2]); ctx.stroke(); ctx.setLineDash([]);
  }
};
export const tracePath = (ctx, o) => {
  const [a, b, c, d, e, f] = o.matrix, P = (x, y) => [a * x + c * y + e, b * x + d * y + f];
  for (const sub of o.subpaths) {
    const nodes = sub.nodes;
    if (!nodes.length) continue;
    ctx.moveTo(...P(nodes[0].x, nodes[0].y));
    const last = sub.closed ? nodes.length : nodes.length - 1;
    for (let i = 0; i < last; i++) {
      const p = nodes[i], q = nodes[(i + 1) % nodes.length];
      if (p.out || q.in) ctx.bezierCurveTo(...P(p.x + (p.out?.[0] || 0), p.y + (p.out?.[1] || 0)), ...P(q.x + (q.in?.[0] || 0), q.y + (q.in?.[1] || 0)), ...P(q.x, q.y));
      else ctx.lineTo(...P(q.x, q.y));
    }
    if (sub.closed) ctx.closePath();
  }
};
