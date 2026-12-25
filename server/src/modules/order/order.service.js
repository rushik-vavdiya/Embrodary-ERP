import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { calcLine } from "../../../../shared/billing.js";
import { computeCost } from "../../../../shared/costing.js";
import { Design } from "../design/design.model.js";
import { LibraryItem } from "../library/library.model.js";
import { notify } from "../notification/notification.service.js";
import { ProductionAssignment } from "../production/production.model.js";
import { ProductionOrder, Quotation, STAGES } from "./order.model.js";
import { setStage } from "./order.stage.js";

// People without a money permission see jobs, not prices
export const hideMoney = (ctx, d) => {
  if (ctx.seesMoney) return d;
  const { amount, tax, total, snapshot, ...rest } = d;
  return { ...rest, items: d.items?.map(({ billing, amount: a, taxRate, ...i }) => i) };
};
const price = (items) => {
  let amount = 0, tax = 0;
  const lines = items.map((i) => { const total = calcLine({ ...i.billing, qty: i.qty, stitchesPerPiece: i.stitchesPerPiece, metres: i.metres }).total; amount += total; tax += Math.round((total * (i.taxRate || 0)) / 100); return { ...i, amount: total }; });
  return { items: lines, amount, tax, total: amount + tax };
};
const withDesigns = async (ctx, items) => {
  const designs = await Design.find(ctx.where({ _id: { $in: items.map((i) => i.designId).filter(Boolean) } })).select("code name stats version status").lean();
  return { designs, items: items.map((i) => { const d = designs.find((x) => String(x._id) === String(i.designId)); return { ...i, stitchesPerPiece: i.stitchesPerPiece || d?.stats?.stitches || 0, description: i.description || d?.name || i.productType || "" }; }) };
};

// ---- Enquiries and quotations ----
export const quotations = crudService(Quotation, { search: ["number", "prospect.name", "notes"], filters: ["status", "partyId", "branchId"], populate: ["partyId", ["items.designId", "name code"]], dateField: "day", sort: "-day -createdAt", branch: true });
const quote = async (ctx, d) => {
  if (!d.partyId && !d.prospect?.name) throw new ApiError(400, "Choose a customer or enter a name");
  await assertRefs(ctx, Quotation, d);
  return { ...d, ...price((await withDesigns(ctx, d.items)).items) };
};
export const createQuotation = (ctx, d) => inTransaction(async () => {
  ctx.checkBranch(d.branchId);
  const doc = await new Quotation({ ...(await quote(ctx, d)), terms: d.terms ?? ctx.settings.finance.quotationTerms, number: await nextNumber(ctx, "quotation", d.day), businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await audit(ctx, "create", "Quotation", null, doc);
  return doc;
});
export const updateQuotation = (ctx, id, d) => inTransaction(async () => {
  const doc = await quotations.find(ctx, id);
  if (!["enquiry", "draft", "sent"].includes(doc.status)) throw new ApiError(409, "This quotation can no longer be edited");
  const before = doc.toObject();
  doc.set(await quote(ctx, { partyId: doc.partyId, prospect: before.prospect, items: before.items, ...d }));
  await doc.save();
  await audit(ctx, "update", "Quotation", before, doc);
  return doc;
});
export const setQuotationStatus = (ctx, id, { status, reason }) => inTransaction(async () => {
  const doc = await quotations.find(ctx, id);
  if (doc.status === "converted") throw new ApiError(409, "This quotation is already an order");
  if (status === "accepted" && !ctx.can("quotations", "approve")) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
  if (status !== "rejected" && !doc.items.length) throw new ApiError(400, "Add at least one line");
  const before = doc.toObject();
  doc.set({ status, rejectReason: status === "rejected" ? reason : "" });
  await doc.save();
  await audit(ctx, "status", "Quotation", before, doc);
  return doc;
});
export const convertQuotation = (ctx, id, { partyId, dueDay }) => inTransaction(async () => {
  const q = await quotations.find(ctx, id);
  if (q.status !== "accepted") throw new ApiError(409, "Only accepted quotations can become orders");
  const party = partyId || q.partyId;
  if (!party) throw new ApiError(400, "Save the customer in Parties first, then choose it here");
  const order = await createOrder(ctx, { partyId: String(party), day: ctx.today(), dueDay, type: q.type, branchId: q.branchId, notes: q.notes, items: q.toObject().items.map(({ _id, amount, ...i }) => i), quotationId: q._id });
  q.set({ status: "converted", orderId: order._id });
  await q.save();
  return order;
});

// ---- Orders ----
export const orders = crudService(ProductionOrder, { search: ["number", "customerRef", "items.description", "notes"], filters: ["stage", "partyId", "type", "priority", "branchId", "items.designId"], populate: ["partyId", "branchId", ["items.designId", "name code status stats version"]], dateField: "day", sort: "-day -createdAt", branch: true, listSelect: "-snapshot -stageHistory", view: hideMoney,
  hooks: { filter: (ctx, where, q) => {
    const open = { $nin: ["dispatched", "invoiced", "closed", "cancelled"] };
    if (q.group === "pending") where.stage = open;
    if (q.group === "done") where.stage = { $in: ["dispatched", "invoiced", "closed"] };
    if (q.group === "delayed") { where.stage = open; where.dueDay = { $lt: ctx.today(), $ne: null }; }
  } } });

// Freeze every preset, rate and formula that priced this order
const takeSnapshot = async (ctx, items, designs) => {
  const names = [...new Set(items.flatMap((i) => [i.fabricType, i.productType, i.workType]).filter(Boolean))];
  const library = await LibraryItem.find(ctx.where({ $or: [{ name: { $in: names }, type: { $in: ["fabric", "product_type", "work_type"] } }, { type: { $in: ["stitch_preset", "tax_rate"] } }] })).select("type code name attrs").lean();
  const costInput = { ...ctx.settings.costDefaults }, costComponents = ctx.settings.costComponents;
  const estimates = items.map((i) => { const r = computeCost({ ...costInput, components: costComponents, qty: i.qty, stitchesPerPiece: i.stitchesPerPiece || 0, heads: i.billing.heads || costInput.heads, metres: i.metres || 0, billing: i.billing }); return { total: r.total, perPiece: r.perPiece, revenue: r.revenue, netProfit: r.netProfit, margin: r.margin, hours: r.hours, groups: r.groups, lines: r.lines }; });
  return { library, costComponents, costInput, estimates, designs: designs.map((d) => ({ _id: d._id, code: d.code, name: d.name, version: d.version, stats: d.stats })), takenAt: new Date() };
};
export const createOrder = (ctx, d) => inTransaction(async () => {
  ctx.checkBranch(d.branchId);
  await assertRefs(ctx, ProductionOrder, d);
  if (d.dueDay && d.dueDay < d.day) throw new ApiError(400, "The due date is before the order date");
  const { items, designs } = await withDesigns(ctx, d.items.map(({ _id, ...i }) => i));
  const doc = await new ProductionOrder({ ...d, ...price(items), number: await nextNumber(ctx, "order", d.day), snapshot: await takeSnapshot(ctx, items, designs), stageHistory: [{ stage: "order", at: new Date(), by: ctx.user.name }], businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await audit(ctx, "create", "ProductionOrder", null, doc);
  return doc;
});
export const updateOrder = (ctx, id, d) => inTransaction(async () => {
  const doc = await orders.find(ctx, id);
  if (["invoiced", "closed", "cancelled"].includes(doc.stage)) throw new ApiError(409, "This order is closed");
  await assertRefs(ctx, ProductionOrder, d);
  const before = doc.toObject();
  const started = doc.items.some((i) => i.producedQty || i.deliveredQty || i.invoicedQty);
  if (d.items) {
    if (!ctx.seesMoney) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
    if (started) {
      // Lines in work keep their counters: only the quantity may still change, and never below what is done
      if (d.items.length !== doc.items.length || d.items.some((i) => !doc.items.id(i._id))) throw new ApiError(409, "Work has started, so lines cannot be added or removed");
      for (const i of d.items) { const old = doc.items.id(i._id); if (i.qty < Math.max(old.producedQty, old.deliveredQty)) throw new ApiError(409, "The quantity is less than what was already produced"); old.qty = i.qty; }
      const p = price(doc.toObject().items);
      doc.set({ amount: p.amount, tax: p.tax, total: p.total });
      p.items.forEach((i) => { doc.items.id(i._id).amount = i.amount; });
    } else {
      const { items, designs } = await withDesigns(ctx, d.items);
      doc.set({ ...price(items), snapshot: await takeSnapshot(ctx, items, designs) });
    }
  }
  const { items: _items, ...rest } = d;
  if (started) delete rest.partyId;
  doc.set(rest);
  await doc.save();
  await audit(ctx, "update", "ProductionOrder", before, doc);
  return doc;
});
export const changeStage = async (ctx, id, { stage, note }) => {
  const doc = await inTransaction(async () => {
    const doc = await orders.find(ctx, id);
    const before = doc.toObject(), by = ctx.user.name;
    if (doc.stage === "cancelled" || doc.stage === "closed") throw new ApiError(409, "This order is closed");
    if (stage === "resume") { if (doc.stage !== "on_hold") throw new ApiError(409, "This order is not on hold"); setStage(doc, doc.heldFrom || "order", by, note); doc.heldFrom = undefined; }
    else if (stage === "on_hold") { if (doc.stage === "on_hold") return doc; doc.heldFrom = doc.stage; setStage(doc, stage, by, note); }
    else if (stage === "cancelled") {
      if (!ctx.can("orders", "approve")) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
      if (!note) throw new ApiError(400, "Give a reason");
      if (doc.items.some((i) => i.producedQty || i.deliveredQty || i.invoicedQty)) throw new ApiError(409, "Work has started. Close the order instead.");
      setStage(doc, stage, by, note);
      await ProductionAssignment.updateMany(ctx.where({ orderId: doc._id, status: { $in: ["planned", "paused"] } }), { status: "cancelled" });
    } else if (stage === "closed") {
      if (!ctx.can("orders", "approve")) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
      if (doc.stage !== "invoiced" && !note) throw new ApiError(400, "Give a reason");
      setStage(doc, stage, by, note);
    } else {
      const auto = STAGES.indexOf("production");
      if (STAGES.indexOf(stage) >= auto || STAGES.indexOf(doc.stage) >= auto) throw new ApiError(409, "From production on, the stage follows the entries you make");
      if (stage === "sample_approval" || stage === "material_prep" || stage === "assigned") await assertDesigns(ctx, doc);
      setStage(doc, stage, by, note);
    }
    await doc.save();
    await audit(ctx, "stage", "ProductionOrder", { _id: doc._id, stage: before.stage }, { _id: doc._id, number: doc.number, stage: doc.stage, note });
    return doc;
  });
  return doc;
};
export const assertDesigns = async (ctx, order, itemId) => {
  const ids = order.items.filter((i) => !itemId || String(i._id) === String(itemId)).map((i) => i.designId).filter(Boolean);
  const open = await Design.findOne(ctx.where({ _id: { $in: ids }, status: { $ne: "approved" } })).lean();
  if (open) throw new ApiError(409, "The design {{name}} is not approved yet", { code: "DESIGN_NOT_APPROVED", params: { name: open.name } });
};
export const announceDone = (ctx, order) => notify(ctx, { type: "order_complete", key: "Order {{number}} is fully dispatched", params: { number: order.number }, link: `/orders/${order._id}`, severity: "success", dedupe: `done:${order._id}` });
