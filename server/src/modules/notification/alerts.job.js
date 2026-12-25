import { systemContext } from "../../core/context.js";
import { addDays } from "../../../../shared/format.js";
import { Business } from "../business/business.model.js";
import { Invoice } from "../finance/finance.model.js";
import { Employee, Salary } from "../hr/hr.model.js";
import { InventoryItem } from "../inventory/inventory.model.js";
import { checkLow } from "../inventory/stock.service.js";
import { Machine, MachineMaintenance } from "../machine/machine.model.js";
import { isDue } from "../machine/machine.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { JobLock } from "./notification.model.js";
import { notify } from "./notification.service.js";

// Things that become true with time, so no request triggers them
export const checkBusiness = async (ctx) => {
  const today = ctx.today(), idle = ctx.settings.production.idleAlertMinutes;
  const machines = await Machine.find(ctx.where({ archived: false })).lean();
  if (idle) for (const m of machines) {
    const minutes = Math.round((Date.now() - m.statusSince) / 60000);
    if (m.status === "idle" && minutes >= idle && minutes < 1440) await notify(ctx, { type: "long_idle", key: "{{name}} is idle for {{minutes}} minutes", params: { name: m.code, minutes }, link: `/machines/${m._id}`, severity: "warning", dedupe: `idle:${m._id}:${+m.statusSince}` });
  }
  for (const x of await MachineMaintenance.find(ctx.where({ status: "scheduled", archived: false })).lean()) {
    const m = machines.find((y) => String(y._id) === String(x.machineId));
    if (m && isDue(x, m, addDays(today, 1))) await notify(ctx, { type: "maintenance_due", key: "Maintenance due on {{name}}: {{title}}", params: { name: m.code, title: x.title }, link: "/maintenance", severity: "warning", dedupe: `maint:${x._id}` });
  }
  for (const o of await ProductionOrder.find(ctx.where({ stage: { $nin: ["dispatched", "invoiced", "closed", "cancelled"] }, dueDay: { $ne: null, $lt: today } })).select("number dueDay").lean())
    await notify(ctx, { type: "order_delay", key: "Order {{number}} is late", params: { number: o.number }, link: `/orders/${o._id}`, severity: "error", dedupe: `late:${o._id}:${o.dueDay}` });
  for (const i of await Invoice.find(ctx.where({ status: "posted", balance: { $gt: 0 }, dueDay: { $lte: today }, kind: { $ne: "credit_note" } })).select("number kind party dueDay").lean())
    await notify(ctx, { type: "payment_due", key: i.kind === "sale" ? "Payment is due from {{name}} for {{number}}" : "Payment is due to {{name}} for {{number}}", params: { name: i.party?.name, number: i.number }, link: `/invoices/${i._id}`, severity: "warning", dedupe: `due:${i._id}` });
  if (+today.slice(8) >= ctx.settings.payroll.payDay) {
    const month = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
    const [people, paid] = [await Employee.countDocuments(ctx.where({ archived: false, joiningDay: { $lte: `${month}-31` } })), await Salary.countDocuments(ctx.where({ month, status: "paid" }))];
    if (people > paid) await notify(ctx, { type: "salary_due", key: "Salaries for {{month}} are not fully paid", params: { month }, link: "/payroll", severity: "warning", dedupe: `salary:${month}` });
  }
  const watched = await InventoryItem.find(ctx.where({ archived: false, minStock: { $gt: 0 } })).select("_id").lean();
  if (watched.length) await checkLow(ctx, watched.map((i) => i._id));
};
export const runAlerts = async () => {
  const now = new Date();
  try {
    const got = await JobLock.findOneAndUpdate({ _id: "alerts", until: { $lt: now } }, { until: new Date(+now + 4 * 60000) }, { returnDocument: "after" });
    if (!got) await JobLock.create({ _id: "alerts", until: new Date(+now + 4 * 60000) }); // throws when another server holds it
  } catch { return; }
  for (const b of await Business.find({ isActive: true }).select("_id").lean()) try { await checkBusiness(await systemContext(b._id)); } catch (e) { console.error("alerts:", String(b._id), e.message); }
};
export const startJobs = () => { const run = () => runAlerts().catch((e) => console.error("alerts:", e.message)); setTimeout(run, 10_000).unref(); setInterval(run, 5 * 60000).unref(); };
