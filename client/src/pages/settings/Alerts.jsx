import toast from "react-hot-toast";
import { Load, Panel } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { send, useApi } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";

export default function Alerts() {
  const { t, code } = useErp(), q = useApi("/notifications/preferences");
  const toggle = async (type, on, muted) => {
    try { await send("put", "/notifications/preferences", { muted: on ? muted.filter((x) => x !== type) : [...muted, type] }); toast.success(t("Saved")); } catch (e) { toast.error(getErrorMessage(e)); }
  };
  return (
    <Load q={q}>{(d) => (
      <Panel className="max-w-xl" note={t("These choices are only for your own account.")}>
        <ul className="divide-y divide-stone-100">{d.types.map((type) => (
          <li key={type}><label className="flex min-h-12 items-center justify-between gap-3 text-sm">{code(type)}<input type="checkbox" className="size-5 accent-teal-700" checked={!d.muted.includes(type)} onChange={(e) => toggle(type, e.target.checked, d.muted)} /></label></li>
        ))}</ul>
      </Panel>)}</Load>
  );
}
