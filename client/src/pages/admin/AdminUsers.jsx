import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { Badge, confirm } from "../../components/ui/index.jsx";
import { roleLabel, ROLE_LIST } from "../../config/roles.js";
import { refreshData } from "../../store/index.js";
import * as authApi from "../../api/auth.api.js";

const config = {
  title: "Users", subtitle: "Every account on the platform", url: "/admin/users", export: false, timeline: false,
  filters: [{ key: "role", label: "Role", options: ROLE_LIST.map((value) => ({ value, label: roleLabel(value) })) }],
  columns: [
    { key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "role", label: "Role", render: (r, ctx) => ctx.t(roleLabel(r.role)) }, { key: "business", label: "Business", render: (r) => r.businessId?.name || "–" },
    { key: "lastLoginAt", label: "Last login", render: (r, ctx) => (r.lastLoginAt ? ctx.date(r.lastLoginAt, true) : "–") }, { key: "isActive", label: "Status", render: (r) => <Badge value={r.isActive ? "active" : "blocked"} /> },
  ],
  actions: (row, ctx, { run }) => (row._id === ctx.user.id ? [] : [{ label: row.isActive ? "Block" : "Unblock", danger: row.isActive, onClick: async () => {
    if (row.isActive && !(await confirm({ title: "Block this account?", text: "They are signed out and cannot log in.", action: "Block", danger: true }))) return;
    await run(async () => { const r = await authApi.setUserStatus(row._id, !row.isActive); refreshData(); return r; });
  } }]),
};
export default function AdminUsers() {
  return <ResourcePage config={config} />;
}
