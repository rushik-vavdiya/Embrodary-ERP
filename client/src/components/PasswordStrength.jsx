import { passwordScore } from "../utils/validate.js";
import { t } from "../lib/i18n.js";

const levels = [
  { label: "Too short", color: "bg-red-600" },
  { label: "Weak", color: "bg-red-600" },
  { label: "Fair", color: "bg-amber-500" },
  { label: "Good", color: "bg-emerald-600" },
  { label: "Strong", color: "bg-emerald-700" },
];

export default function PasswordStrength({ password }) {
  if (!password) return null;
  const score = passwordScore(password);
  return (
    <div className="mt-2 flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-1 flex-1 rounded-full transition-colors ${step <= score ? levels[score].color : "bg-stone-200"}`}
          />
        ))}
      </div>
      <span className="min-w-14 text-right text-xs text-stone-500">{t(levels[score].label)}</span>
    </div>
  );
}
