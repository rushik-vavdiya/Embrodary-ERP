import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { Badge, PageHeader, Stat } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { refreshData, useApi } from "../../store/index.js";
import * as authApi from "../../api/auth.api.js";

const config = {
  title: "Businesses", url: "/admin/businesses", export: false, timeline: false,
  columns: [
    { key: "name", label: "Name", render: (r, ctx) => <>{r.name} {r.isDemo && <Badge tone="amber">{ctx.t("Demo")}</Badge>}</> }, { key: "city", label: "City" }, { key: "owner", label: "Owner", render: (r) => (r.owner ? `${r.owner.name} · ${r.owner.phone || r.owner.email}` : "–") }, { key: "users", label: "Users" },
    { key: "createdAt", label: "Joined", render: (r, ctx) => ctx.date(r.createdAt) }, { key: "isActive", label: "Status", render: (r) => <Badge value={r.isActive ? "active" : "blocked"} /> },
  ],
  actions: (row, ctx, { run }) => [{ label: row.isActive ? "Block" : "Unblock", danger: row.isActive, onClick: () => run(async () => { const r = await authApi.setBusinessStatus(row._id, !row.isActive); refreshData(); return r; }) }],
};
export default function Businesses() {
  const { t, num } = useErp(), stats = useApi("/admin/stats");
  return (
    <>
      <PageHeader title={t("Platform")} subtitle={t("Manage accounts. Business records are private to each business.")} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[["businesses", "Businesses"], ["activeBusinesses", "Active businesses"], ["users", "Users"], ["blocked", "Blocked"]].map(([k, label]) => <Stat key={k} label={t(label)} value={num(stats.data?.[k] ?? 0)} />)}</div>
      <ResourcePage embedded config={config} />
    </>
  );
}
