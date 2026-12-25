import { ROLE_INFO, roleLabel } from "../config/roles.js";
import { t } from "../lib/i18n.js";

export default function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex h-5 items-center rounded-full border px-2 text-[11px] font-medium ${
        ROLE_INFO[role]?.badge || "border-stone-300 text-stone-600"
      }`}
    >
      {t(roleLabel(role))}
    </span>
  );
}
