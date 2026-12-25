import ResourcePage from "../components/ui/ResourcePage.jsx";
import { Changes } from "../components/ui/Timeline.jsx";

const ENTITIES = ["ProductionOrder", "Quotation", "Invoice", "Payment", "Expense", "Challan", "ProductionRecord", "Machine", "Party", "Design", "InventoryTransaction", "PurchaseOrder", "Employee", "Salary", "Attendance", "User", "RolePermission", "Business", "ApiKey"];
const words = (v) => v?.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const config = {
  title: "Activity log", subtitle: "Who changed what, and when. These records cannot be edited.", url: "/system/audit", module: "audit", dates: true, timeline: false, detailSize: "lg",
  columns: [
    { key: "createdAt", label: "When", render: (r, ctx) => ctx.date(r.createdAt, true) }, { key: "userName", label: "User" }, { key: "action", label: "Action", render: (r, ctx) => ctx.t(words(r.action)) },
    { key: "entity", label: "Record type", render: (r, ctx) => ctx.t(words(r.entity)) }, { key: "label", label: "Record" }, { key: "ip", label: "IP address" },
  ],
  filters: [{ key: "entity", label: "Record type", options: ENTITIES.map((value) => ({ value, label: words(value) })) }],
  detail: (r) => (r.before || r.after ? <Changes before={r.before} after={r.after} /> : null),
};
export default function Activity() {
  return <ResourcePage config={config} />;
}
