// A small drawing of a design from the outline the server stored with it
export default function DesignThumb({ thumb, className = "size-12", label = "" }) {
  const b = thumb?.box;
  if (!thumb?.paths?.length || !b) return <div className={`${className} rounded-md border border-dashed border-stone-300`} />;
  const w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0), pad = Math.max(w, h) * 0.05;
  return (
    <svg viewBox={`${b.x0 - pad} ${b.y0 - pad} ${w + pad * 2} ${h + pad * 2}`} className={`${className} rounded-md border border-stone-200 bg-[#fbfaf7]`} role="img" aria-label={label}>
      {thumb.paths.map((p, i) => <path key={i} d={p.d} stroke={p.hex} strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none" strokeLinecap="round" />)}
    </svg>
  );
}
