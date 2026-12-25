import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download } from "lucide-react";
import Button from "../components/Button.jsx";
import Picker from "../components/ui/Picker.jsx";
import ResourcePage from "../components/ui/ResourcePage.jsx";
import { Badge, Load, PageHeader, Panel, Table, Tabs, Action } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { download } from "../lib/download.js";
import { fabricEntries } from "../resources/production.jsx";
import { useApi } from "../store/index.js";

export default function Fabric() {
  const { t, num, can } = useErp(), navigate = useNavigate(), [tab, setTab] = useState("register"), [party, setParty] = useState(null), q = useApi("/fabric", { partyId: party?._id });
  const rows = Array.isArray(q.data) ? q.data : q.data?.items || [], sum = (k) => num(rows.reduce((s, r) => s + (r[k] || 0), 0));
  return (
    <>
      <PageHeader title={t("Customer fabric")} subtitle={t("Every metre a customer sent you: received, used, damaged and returned")}>
        {can("fabric", "export") && <Action icon={Download} run={() => download("/fabric/export", { format: "xlsx", partyId: party?._id }).then(() => null)}>Excel</Action>}
        {can("challans", "create") && <Button size="sm" variant="secondary" onClick={() => navigate("/challans/new?kind=fabric_out")}>{t("Return fabric")}</Button>}
        {can("fabric", "create") && <Button size="sm" onClick={() => navigate("/challans/new?kind=fabric_in")}>{t("Receive fabric")}</Button>}
      </PageHeader>
      <Tabs value={tab} onChange={setTab} items={[{ key: "register", label: t("Balance by order") }, { key: "entries", label: t("All entries") }]} />
      {tab === "entries" ? <ResourcePage embedded config={fabricEntries} /> : (
        <Panel flush><div className="w-64 p-3"><Picker source="party" value={party} onChange={setParty} placeholder={t("Customer")} label={t("Customer")} /></div>
          <Load q={q}>{() => <Table empty="No customer fabric has been received yet" keyOf={(r, i) => `${r.partyId}${r.orderId || i}`} rows={rows} foot={{ received: sum("received"), used: sum("used"), damaged: sum("damaged"), returned: sum("returned"), balance: sum("balance") }} columns={[{ key: "party", label: "Customer", render: (r) => <Link className="link" to={`/parties/${r.partyId}`}>{r.party}</Link> }, { key: "order", label: "Order", render: (r) => (r.orderId ? <Link className="link" to={`/orders/${r.orderId}`}>{r.order}</Link> : t("Not given to an order")) }, { key: "stage", label: "Stage", render: (r) => <Badge value={r.stage} /> }, ...["received", "used", "damaged", "returned"].map((k) => ({ key: k, label: { received: "Received", used: "Used", damaged: "Damaged", returned: "Returned" }[k], right: true, render: (r) => num(r[k]) })), { key: "balance", label: "Balance (m)", right: true, render: (r) => <b>{num(r.balance)}</b> }]} />}</Load></Panel>)}
    </>
  );
}
