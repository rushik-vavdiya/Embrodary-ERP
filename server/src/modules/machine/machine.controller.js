import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import { objectId, parse, rangeQuery } from "../../core/validation.js";
import * as s from "./machine.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const machines = { ...crudController(s.machines, { title: "Machines", columns: [col("code", "Code"), col("name", "Name"), col("manufacturer", "Manufacturer"), col("model", "Model"), col("typeId.name", "Machine type"), col("heads", "Heads", "number"), col("needles", "Needles", "number"), col("maxRpm", "Maximum RPM", "number"), col("safeRpm", "Safe RPM", "number"), col("location", "Location"), col("status", "Status", "status"), col("totalStitches", "Total stitches", "number")] }),
  status: live((c, r) => s.setStatus(c, r.params.id, r.body), "Status updated"), detail: handle((c, r) => s.detail(c, r.params.id)), floor: handle((c, r) => s.floor(c, objectId.safeParse(r.query.branchId).data)), qr: handle((c, r) => s.qr(c, r.params.id)),
  addFault: live((c, r) => s.addFault(c, r.params.id, r.body), "Head marked as faulty"), fixFault: live((c, r) => s.fixFault(c, r.params.id, Number(r.params.head)), "Head marked as fixed"),
  performance: handle((c, r) => { const q = parse(rangeQuery, r.query); return s.performance(c, { ...q, from: q.from || c.today(), to: q.to || c.today() }); }) };
export const maintenance = { ...crudController(s.maintenance, { title: "Maintenance", columns: [col("machineId.code", "Machine"), col("title", "Work"), col("type", "Type", "status"), col("status", "Status", "status"), col("dueDay", "Due date", "date"), col("doneDay", "Finished", "date"), col("cost", "Cost", "money", true), col("partsCost", "Parts cost", "money", true)] }), complete: live((c, r) => s.completeMaintenance(c, r.params.id, r.body), "Maintenance finished") };
