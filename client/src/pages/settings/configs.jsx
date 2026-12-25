import { Badge } from "../../components/ui/index.jsx";
import { roleLabel, STAFF_ROLES } from "../../config/roles.js";

export const branches = {
  title: "Branches", url: "/business/branches", module: "settings", archive: true, add: "Add branch", timeline: false,
  columns: [{ key: "name", label: "Name", sort: true }, { key: "code", label: "Code" }, { key: "phone", label: "Phone" }, { key: "address", label: "Address" }],
  form: [{ key: "name", label: "Name", required: true }, { key: "code", label: "Code" }, { key: "phone", label: "Phone", type: "phone" }, { key: "address", label: "Address", type: "textarea", rows: 2, span: 6 }],
};
const LANGS = [{ value: "en", label: "English" }, { value: "gu", label: "ગુજરાતી" }, { value: "hi", label: "हिन्दी" }];
export const staff = {
  title: "Users", url: "/staff", module: "users", export: false, add: "Add user", size: "lg",
  columns: [
    { key: "name", label: "Name" }, { key: "phone", label: "Phone" }, { key: "email", label: "Email" }, { key: "role", label: "Role", render: (r, ctx) => ctx.t(roleLabel(r.role)) },
    { key: "branchIds", label: "Branches", render: (r, ctx) => r.branchIds?.map((b) => b.name).join(", ") || ctx.t("All branches") }, { key: "lastLoginAt", label: "Last login", render: (r, ctx) => (r.lastLoginAt ? ctx.date(r.lastLoginAt, true) : "–") },
    { key: "isActive", label: "Status", render: (r) => <Badge value={r.isActive ? "active" : "blocked"} /> },
  ],
  editable: (row, ctx) => row.role !== "owner" && row._id !== ctx.user.id,
  form: (ctx, { isNew }) => [
    { key: "name", label: "Name", required: true }, { key: "phone", label: "Phone", type: "phone", required: true }, { key: "email", label: "Email", type: "email", hint: "Optional" },
    { key: "password", label: "First password", type: "password", required: true, show: () => isNew, hint: "They must change it when they first log in" },
    { key: "role", label: "Role", type: "select", options: STAFF_ROLES.map((value) => ({ value, label: roleLabel(value) })), required: true },
    { key: "employeeId", label: "Employee record", type: "pick", source: "employee", hint: "Links an operator to their own work" },
    { key: "language", label: "Language", type: "select", options: LANGS, required: true, show: () => isNew },
    { key: "branchIds", label: "Branches", type: "multi", options: ctx.branches.map((b) => ({ value: b._id, label: b.name })), span: 6, hint: "Choose none to give access to all branches" },
    { key: "isActive", label: "Access", text: "Can log in", type: "bool", show: () => !isNew },
  ],
  defaults: { role: "operator", language: "en", branchIds: [] },
  toForm: (r) => ({ ...r, branchIds: (r.branchIds || []).map((b) => b._id || b) }),
  actions: (row, ctx, { setForm }) => (ctx.can("users", "edit") && row.role !== "owner" && row._id !== ctx.user.id ? [{ label: "Set a new password", onClick: () => setForm({ row, title: "Set a new password", url: `/staff/${row._id}/reset-password`, method: "post", initial: {}, fields: [{ key: "password", label: "New password", type: "password", required: true, span: 6 }] }) }] : []),
};
