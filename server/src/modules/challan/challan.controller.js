import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import { objectId, parse, rangeQuery } from "../../core/validation.js";
import { sendTable } from "../../core/table.js";
import * as s from "./challan.service.js";
import * as fabric from "./fabric.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const challans = { ...crudController(s.challans, { title: "Challans", columns: [col("number", "Number"), col("day", "Date", "date"), col("kind", "Type", "status"), col("party.name", "Party"), col("partyRef", "Their challan no."), col("orderId.number", "Order"), col("vehicle", "Vehicle"), col("status", "Status", "status")] }), create: live((c, r) => s.createChallan(c, r.body), "Challan saved", 201), cancel: live((c, r) => s.cancelChallan(c, r.params.id, r.body.reason), "Cancelled"), ready: handle((c) => s.readyToDeliver(c)) };
const query = (r) => ({ ...parse(rangeQuery, r.query), partyId: objectId.safeParse(r.query.partyId).data });
export const register = handle((c, r) => fabric.register(c, query(r)));
export const entries = handle((c, r) => fabric.entries.list(c, r.query));
export const exportRegister = handle(async (c, r, res) => sendTable(c, res, { title: "Fabric register", columns: [col("party", "Customer"), col("order", "Order"), col("received", "Received", "number", true), col("used", "Used", "number", true), col("damaged", "Damaged", "number", true), col("returned", "Returned", "number", true), col("balance", "Balance", "number", true)], rows: await fabric.register(c, query(r)) }, r.query.format));
