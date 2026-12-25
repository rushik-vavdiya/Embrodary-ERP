import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import * as s from "./order.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
const hide = (fn) => async (c, r) => s.hideMoney(c, (await fn(c, r)).toObject());
export const quotations = { ...crudController(s.quotations, { title: "Quotations", columns: [col("number", "Number"), col("day", "Date", "date"), col("partyId.name", "Customer"), col("prospect.name", "Enquiry from"), col("total", "Total", "money", true), col("status", "Status", "status")] }), create: live((c, r) => s.createQuotation(c, r.body), "Saved", 201), update: live((c, r) => s.updateQuotation(c, r.params.id, r.body), "Saved"), status: live((c, r) => s.setQuotationStatus(c, r.params.id, r.body), "Status updated"), convert: live((c, r) => s.convertQuotation(c, r.params.id, r.body), "Order created", 201) };
export const orders = { ...crudController(s.orders, { title: "Orders", columns: [col("number", "Number"), col("day", "Date", "date"), col("dueDay", "Due date", "date"), col("partyId.name", "Customer"), col("type", "Type", "status"), col("priority", "Priority", "status"), col("stage", "Stage", "status"), col("delayReason", "Reason for delay"), col("total", "Total", "money", true)] }), create: live(hide((c, r) => s.createOrder(c, r.body)), "Order created", 201), update: live(hide((c, r) => s.updateOrder(c, r.params.id, r.body)), "Saved"), stage: live(hide((c, r) => s.changeStage(c, r.params.id, r.body)), "Stage updated") };
