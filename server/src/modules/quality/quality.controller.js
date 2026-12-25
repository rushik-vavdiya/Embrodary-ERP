import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import * as s from "./quality.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const inspections = { ...crudController(s.inspections, { title: "Quality checks", columns: [col("number", "Number"), col("day", "Date", "date"), col("orderId.number", "Order"), col("checked", "Checked", "number", true), col("passed", "Passed", "number", true), col("rework", "Rework", "number", true), col("rejected", "Rejected", "number", true), col("reworkCost", "Rework cost", "money", true), col("inspector", "Checked by"), col("status", "Status", "status")] }), create: live((c, r) => s.createInspection(c, r.body), "Quality check saved", 201), cancel: live((c, r) => s.cancelInspection(c, r.params.id, r.body.reason), "Cancelled"), queue: handle((c) => s.queue(c)) };
