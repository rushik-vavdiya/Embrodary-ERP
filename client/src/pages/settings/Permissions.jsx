import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import { Load, Panel, confirm } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { roleLabel, ROLES } from "../../config/roles.js";
import { send, useApi } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";
import { askDiscard } from "../../components/ui/LeaveGuard.jsx";
import { same, useUnsaved } from "../../lib/unsaved.js";

export default function Permissions() {
  const { t, code, user } = useErp(), q = useApi("/business/permissions"), [role, setRole] = useState(""), [perms, setPerms] = useState({}), [busy, setBusy] = useState(false), owner = user.role === ROLES.OWNER;
  const current = q.data?.roles.find((r) => r.role === (role || q.data.roles[0]?.role));
  useEffect(() => { if (current) setPerms(current.permissions); }, [current?.role, q.data]);
  const sorted = (p = {}) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [...v].sort()]));
  const changed = !!current && Object.keys(perms).length > 0 && !same(sorted(perms), sorted(current.permissions)), flag = useUnsaved(changed);
  const pick = async (next) => { if (next !== current?.role && (await askDiscard())) { flag.current = false; setRole(next); } };
  const toggle = (module, action) => setPerms((p) => { const set = new Set(p[module] || []); if (set.has(action)) { set.delete(action); if (action === "view") set.clear(); } else { set.add(action); set.add("view"); } return { ...p, [module]: [...set] }; });
  const run = async (fn) => { setBusy(true); try { const r = await fn(); if (r.message) toast.success(r.message); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); } };
  const save = () => run(() => send("put", "/business/permissions", { role: current.role, permissions: perms }));
  const reset = async () => { if (await confirm({ title: "Go back to the standard permissions?", text: "Your changes for this role are removed.", action: "Reset" })) run(() => send("delete", `/business/permissions/${current.role}`)); };
  return (
    <Load q={q}>{(d) => (
      <>
        <div className="mb-4 flex flex-wrap gap-1.5">{d.roles.map((r) => <button key={r.role} aria-pressed={r.role === current?.role} onClick={() => pick(r.role)} className={`min-h-10 rounded-md border px-3 text-sm ${r.role === current?.role ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 bg-white"}`}>{t(roleLabel(r.role))}</button>)}</div>
        <Panel flush note={t("The server checks these too. The owner can always do everything.")} actions={owner && <><Button size="sm" variant="secondary" disabled={busy} onClick={reset}>{t("Reset")}</Button>{changed && <Button size="sm" loading={busy} onClick={save}>{t("Save")}</Button>}</>} title={current && t(roleLabel(current.role))}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead><tr className="border-b border-stone-200 bg-stone-50/60"><th className="th text-left">{t("Area")}</th>{d.actions.map((a) => <th key={a} className="th text-center">{code(a)}</th>)}</tr></thead>
              <tbody>{d.modules.map((m) => <tr key={m} className="border-b border-stone-100 last:border-0"><th scope="row" className="td text-left font-normal">{code(m)}</th>{d.actions.map((a) => <td key={a} className="td text-center"><input type="checkbox" aria-label={`${code(m)}: ${code(a)}`} disabled={!owner} className="size-4.5 accent-teal-700" checked={!!perms[m]?.includes(a)} onChange={() => toggle(m, a)} /></td>)}</tr>)}</tbody>
            </table>
          </div>
        </Panel>
      </>)}</Load>
  );
}
