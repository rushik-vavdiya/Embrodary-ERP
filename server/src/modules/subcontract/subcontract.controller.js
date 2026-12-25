import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import * as s from "./subcontract.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const jobs = { ...crudController(s.jobs, { title: "Subcontract work", columns: [col("number", "Number"), col("day", "Date", "date"), col("partyId.name", "Subcontractor"), col("orderId.number", "Order"), col("process", "Process"), col("qty", "Sent", "number", true), col("receivedQty", "Received", "number", true), col("rejectedQty", "Rejected", "number", true), col("pending", "Pending", "number", true), col("rate", "Rate", "money"), col("billed", "Billed", "money", true), col("status", "Status", "status")] }),
  create: live((c, r) => s.issue(c, r.body), "Work sent out", 201), receive: live((c, r) => s.receive(c, r.params.id, r.body), "Goods received"), cancelReceipt: live((c, r) => s.cancelReceipt(c, r.params.id, r.params.receiptId, r.body.reason), "Cancelled"), cancel: live((c, r) => s.cancel(c, r.params.id, r.body.reason), "Cancelled") };
