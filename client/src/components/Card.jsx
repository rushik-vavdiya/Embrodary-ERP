// Plain white panel with an optional title. Used by generated pages.
export default function Card({ title, description, children, className = "" }) {
  return (
    <section className={`rounded-lg border border-stone-200 bg-white p-6 ${className}`}>
      {title && <h2 className="text-[15px] font-semibold text-stone-900">{title}</h2>}
      {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
      {children && <div className={title || description ? "mt-5" : ""}>{children}</div>}
    </section>
  );
}
