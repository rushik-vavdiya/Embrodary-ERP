import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import { FormDrawer } from "../../components/ui/Form.jsx";
import Timeline from "../../components/ui/Timeline.jsx";
import { Action, Badge, Facts, Load, PageHeader, Panel, Stat, Table } from "../../components/ui/index.jsx";
import usePeriod from "../../components/ui/Period.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { employees } from "../../resources/people.jsx";
import { download } from "../../lib/download.js";
import { postFile, send, useApi } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";

function Documents({ employee, canEdit }) {
  const { t } = useErp(), [busy, setBusy] = useState(false), list = employee.documents || [];
  const save = (documents) => send("patch", `/hr/employees/${employee._id}`, { documents: documents.map(({ fileId, name }) => ({ fileId, name })) });
  const add = async (input) => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const { data } = await postFile("/files", file, { module: "employees" }, { refresh: false });
      toast.success((await save([...list, { fileId: data._id, name: data.name }])).message);
    } catch (error) { toast.error(getErrorMessage(error)); } finally { setBusy(false); }
  };
  return (
    <Panel title={t("Documents")} note={t("JPG, PNG, WEBP or PDF, up to 5 MB")}>
      {list.length ? <ul className="divide-y divide-stone-100">{list.map((d) => <li key={d.fileId} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="truncate">{d.name}</span><span className="flex shrink-0 gap-2">
        <Action icon={Download} run={() => download(`/files/${d.fileId}`)}>{t("Download")}</Action>
        {canEdit && <Action icon={Trash2} run={() => save(list.filter((x) => x.fileId !== d.fileId))} ask={{ title: "Remove this document?", action: "Remove" }}>{t("Remove")}</Action>}
      </span></li>)}</ul> : <p className="text-sm text-stone-500">{t("No documents yet")}</p>}
      {canEdit && <label className="mt-3 block text-sm font-medium">{t("Add document")}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={(e) => add(e.target)} className="mt-1.5 block w-full text-sm" /></label>}
    </Panel>);
}
export default function EmployeeDetail() {
  const { id } = useParams(), { t, num, money, date, code, can } = useErp(), q = useApi(`/hr/employees/${id}`), [edit, setEdit] = useState(false), [from, to, period] = usePeriod("month");
  const work = useApi("/hr/employees/productivity", { from, to }), pay = useApi(can("payroll") ? "/hr/salaries" : null, { employeeId: id, limit: 12 }), adv = useApi(can("payroll") ? "/hr/advances" : null, { employeeId: id, limit: 12 });
  return <Load q={q}>{(e) => {
    const mine = work.data?.find?.((r) => r._id === id);
    return (
      <>
        <PageHeader back={{ to: "/employees", label: "Employees" }} title={e.name} subtitle={[e.code, e.designation].filter(Boolean).join(" · ")}>
          {period}{can("employees", "edit") && <Button size="sm" variant="secondary" onClick={() => setEdit(true)}><Pencil className="size-4" />{t("Edit")}</Button>}
        </PageHeader>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label={t("Good pieces")} value={num(mine?.pieces || 0)} hint={`${num(mine?.rejects || 0)} ${t("rejected")}`} /><Stat label={t("Machine stitches")} value={num(mine?.stitches || 0)} /><Stat label={t("Pieces per hour")} value={num(mine?.perHour || 0, 1)} /><Stat label={t("Entries")} value={num(mine?.entries || 0)} /></div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title={t("Details")}><Facts items={[[t("Phone"), e.phone], [t("Joining date"), date(e.joiningDay)], [t("Leaving date"), date(e.leavingDay)], [t("Shift"), e.shiftId?.name && t(e.shiftId.name)], [t("Usual machine"), e.machineId?.name], [t("Skills"), e.skills?.join(", ")], can("payroll") && [t("Wage type"), code(e.wageType)], can("payroll") && [t("Wage rate"), money(e.wageRate || 0)], can("payroll") && [t("Bank details"), e.bankDetails], [t("Address"), e.address], [t("Emergency contact"), e.emergencyContact], [t("Notes"), e.notes]]} /></Panel>
            {can("payroll") && <Panel title={t("Salaries")} flush actions={<Link className="link text-sm" to={`/payroll?employeeId=${id}`}>{t("Open")}</Link>}><Table rows={pay.data?.items} empty="No salaries yet" columns={[{ key: "month", label: "Month" }, { key: "net", label: "Net pay", right: true, render: (s) => money(s.net) }, { key: "paid", label: "Paid", right: true, render: (s) => money(s.paid) }, { key: "status", label: "Status", render: (s) => <Badge value={s.status} /> }]} /></Panel>}
            {can("payroll") && <Panel title={t("Staff advances")} flush><Table rows={adv.data?.items} empty="No advances" columns={[{ key: "day", label: "Date", render: (a) => date(a.day) }, { key: "amount", label: "Amount", right: true, render: (a) => money(a.amount) }, { key: "recovered", label: "Recovered", right: true, render: (a) => money(a.recovered) }, { key: "status", label: "Status", render: (a) => <Badge value={a.status} /> }]} /></Panel>}
            <Documents employee={e} canEdit={can("employees", "edit")} />
            {can("audit") && <Panel><Timeline id={id} /></Panel>}
          </div>
        </div>
        {edit && <FormDrawer title="Edit" size="lg" isNew={false} fields={employees.form} initial={employees.toForm?.(e) ?? e} url={`/hr/employees/${id}`} method="patch" onClose={() => setEdit(false)} />}
      </>);
  }}</Load>;
}
