import { env } from "../../config/env.js";
import { ApiError } from "../../utils/ApiError.js";
import { pop } from "../../core/refs.js";
import * as pdf from "../../pdf/documents.js";
import { challans } from "../challan/challan.service.js";
import { designs } from "../design/design.service.js";
import { invoices } from "../finance/invoice.service.js";
import { payments } from "../finance/payment.service.js";
import { salaries } from "../hr/hr.service.js";
import { purchaseOrders } from "../inventory/inventory.service.js";
import { Machine } from "../machine/machine.model.js";
import { ProductionOrder, Quotation } from "../order/order.model.js";

const PARTY = "name address city state pincode phone gstin";
const full = async (ctx, Model, id, ...paths) => { const d = await Model.findOne(ctx.where({ _id: id }, "branchId")).populate(pop(ctx, ...paths)).lean(); if (!d) throw new ApiError(404, "Record not found"); return d; };
const operator = (q) => `${env.FRONTEND_URL}/operator?${q}`;
// Every printed document in one place: who may open it, and how it is made
const DOCUMENTS = {
  invoice: ["invoices", async (ctx, id) => { const d = await invoices.get(ctx, id); return [await pdf.invoicePdf(ctx, d), d.number || "draft"]; }],
  quotation: ["quotations", async (ctx, id) => { const d = await full(ctx, Quotation, id, ["partyId", PARTY]); return [await pdf.quotationPdf(ctx, d), d.number]; }],
  order: ["orders", async (ctx, id) => { const d = await full(ctx, ProductionOrder, id, ["partyId", PARTY]); return [await pdf.orderPdf(ctx, d, {}), d.number]; }],
  "job-card": ["orders", async (ctx, id) => { const d = await full(ctx, ProductionOrder, id, ["partyId", "name"]); return [await pdf.orderPdf(ctx, d, { job: true, url: operator(`order=${d._id}`) }), `job-${d.number}`]; }],
  challan: ["challans", async (ctx, id) => { const d = await challans.get(ctx, id); return [await pdf.challanPdf(ctx, d), d.number]; }],
  payment: ["payments", async (ctx, id) => { const d = await payments.get(ctx, id); return [await pdf.receiptPdf(ctx, d), d.number]; }],
  payslip: ["payroll", async (ctx, id) => { const d = await salaries.get(ctx, id); return [await pdf.payslipPdf(ctx, d), `payslip-${d.employee?.code}-${d.month}`]; }],
  "purchase-order": ["purchases", async (ctx, id) => { const d = await purchaseOrders.get(ctx, id); return [await pdf.purchaseOrderPdf(ctx, d), d.number]; }],
  "color-sheet": ["designs", async (ctx, id) => { const d = await designs.get(ctx, id); return [await pdf.colorSheetPdf(ctx, d), `colours-${d.code}`]; }],
  "machine-label": ["machines", async (ctx, id) => { const d = await full(ctx, Machine, id); return [await pdf.labelsPdf(ctx, [d], (m) => operator(`machine=${m._id}`)), `label-${d.code}`]; }],
};
export const allLabels = async (ctx) => pdf.labelsPdf(ctx, await Machine.find(ctx.where({ archived: false }, "branchId")).sort("code").lean(), (m) => operator(`machine=${m._id}`));
export const render = async (ctx, type, id) => {
  const def = Object.hasOwn(DOCUMENTS, type) && DOCUMENTS[type];
  if (!def) throw new ApiError(404, "Record not found");
  if (!ctx.can(def[0])) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
  const [buffer, name] = await def[1](ctx, id);
  return { buffer, name: `${name}.pdf` };
};
