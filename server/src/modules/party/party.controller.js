import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import * as service from "./party.service.js";

export const parties = crudController(service.parties, { title: "Parties", columns: [["code", "Code"], ["name", "Name"], ["kinds", "Type"], ["contact", "Contact person"], ["phone", "Phone"], ["email", "Email"], ["gstin", "GSTIN"], ["address", "Address"], ["city", "City"], ["state", "State"], ["stateCode", "State code"], ["paymentTerms", "Payment terms (days)", "number"], ["creditLimit", "Credit limit", "money"]].map(([key, label, type]) => ({ key, label, type })) });
export const rateCards = crudController(service.rateCards, { title: "Rate cards", columns: [{ key: "name", label: "Name" }, { key: "partyId.name", label: "Party" }, { key: "productType", label: "Product type" }, { key: "workType", label: "Work type" }, { key: "method", label: "Billing method", type: "status" }, { key: "rate", label: "Rate", type: "money" }] });
export const overview = handle((ctx, req) => service.overview(ctx, req.params.id));
