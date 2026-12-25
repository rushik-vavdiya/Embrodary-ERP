import QRCode from "qrcode";
import { env } from "../../config/env.js";
import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import * as s from "./production.service.js";
import * as plan from "./planning.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const records = { ...crudController(s.records, { title: "Production", columns: [col("number", "Number"), col("day", "Date", "date"), col("shiftId.name", "Shift"), col("orderId.number", "Order"), col("machineId.code", "Machine"), col("operatorId.name", "Operator"), col("pieces", "Pieces", "number", true), col("rejects", "Rejects", "number", true), col("stitches", "Stitches", "number", true), col("runMinutes", "Run minutes", "number", true), col("downtimeMinutes", "Downtime minutes", "number", true), col("status", "Status", "status")] }), create: live((c, r) => s.createRecord(c, r.body), "Production saved", 201), update: live((c, r) => s.updateRecord(c, r.params.id, r.body), "Entry corrected"), cancel: live((c, r) => s.cancelRecord(c, r.params.id, r.body.reason), "Entry cancelled") };
export const planning = {
  list: handle((c, r) => plan.assignments.list(c, r.query)), get: handle((c, r) => plan.assignments.get(c, r.params.id)), create: live((c, r) => plan.createAssignment(c, r.body), "Job planned", 201), update: live((c, r) => plan.updateAssignment(c, r.params.id, r.body), "Plan updated"), status: live((c, r) => plan.setAssignmentStatus(c, r.params.id, r.body), "Status updated"),
  estimate: handle((c, r) => plan.estimate(c, r.params.id)), bottlenecks: handle((c) => plan.bottlenecks(c)),
  qr: handle(async (c, r) => { const a = await plan.assignments.get(c, r.params.id); const url = `${env.FRONTEND_URL}/operator?machine=${a.machineId?._id}&job=${a._id}`; return { url, title: a.title, svg: await QRCode.toString(url, { type: "svg", margin: 1 }) }; }),
};
