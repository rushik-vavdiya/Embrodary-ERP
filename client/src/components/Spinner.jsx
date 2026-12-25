import { t } from "../lib/i18n.js";

export default function Spinner({ className = "size-5" }) {
  return (
    <span
      role="status"
      aria-label={t("Loading")}
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-stone-400">
      <Spinner />
    </div>
  );
}
