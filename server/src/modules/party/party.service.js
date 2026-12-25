import { crudService } from "../../core/crud.js";
import * as ledger from "../finance/ledger.service.js";
import { Party, RateCard } from "./party.model.js";

export const parties = crudService(Party, {
  sort: "name", search: ["name", "code", "phone", "city", "gstin"], filters: ["kinds", "city"], codePrefix: "P",
  hooks: {
    beforeCreate: (ctx, d) => { if (!d.stateCode && d.gstin) d.stateCode = d.gstin.slice(0, 2); },
    afterCreate: async (ctx, doc) => {
      if (!doc.openingBalance) return;
      const amount = Math.abs(doc.openingBalance), owesUs = doc.openingBalance > 0;
      await ledger.post(ctx, { day: ctx.today(), refType: "Opening", refId: doc._id, narration: `Opening balance — ${doc.name}`, lines: [
        { code: owesUs ? "receivable" : "payable", partyId: doc._id, [owesUs ? "debit" : "credit"]: amount }, { code: "equity", [owesUs ? "credit" : "debit"]: amount }] });
    },
  },
});
export const rateCards = crudService(RateCard, { sort: "name", search: ["name", "productType", "workType"], filters: ["partyId", "active", "direction"], populate: ["partyId"] });

// History, dues and rates on one page
export const overview = async (ctx, id) => {
  const party = await parties.get(ctx, id);
  const [{ ProductionOrder }, { Invoice }] = await Promise.all([import("../order/order.model.js"), import("../finance/finance.model.js")]);
  const orders = ctx.can("orders") ? await ProductionOrder.find(ctx.where({ partyId: id }, "branchId")).select("number day dueDay stage total").sort("-createdAt").limit(10).lean() : [];
  if (!ctx.seesMoney) orders.forEach((o) => delete o.total);
  const money = ctx.can("invoices");
  return {
    party, orders, rateCards: ctx.can("quotations") ? await RateCard.find(ctx.where({ partyId: id, archived: false })).lean() : [],
    balance: money ? await ledger.partyBalance(ctx, id) : null,
    openInvoices: money ? await Invoice.find(ctx.where({ partyId: id, status: "posted", balance: { $gt: 0 } })).select("number kind day dueDay total balance").sort("dueDay").limit(20).lean() : [],
  };
};
