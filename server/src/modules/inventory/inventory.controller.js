import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import * as s from "./inventory.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const items = crudController(s.items, { title: "Inventory", columns: [col("code", "Code"), col("name", "Name"), col("category", "Category", "status"), col("shade", "Shade code"), col("unit", "Unit"), col("qty", "In stock", "number"), col("minStock", "Minimum stock", "number"), col("avg", "Average cost", "money"), col("value", "Value", "money", true)] });
export const warehouses = crudController(s.warehouses, { title: "Warehouses", columns: [col("name", "Name"), col("address", "Address")] });
export const movements = { ...crudController(s.movements, { title: "Stock movements", columns: [col("day", "Date", "date"), col("type", "Type", "status"), col("itemId.name", "Item"), col("warehouseId.name", "Warehouse"), col("qty", "Quantity", "number"), col("value", "Value", "money"), col("orderId.number", "Order"), col("reason", "Reason")] }), create: live((c, r) => s.moveStock(c, r.body), "Stock updated", 201) };
export const levels = handle((c, r) => s.levels(c, r.params.id));
export const purchaseOrders = { ...crudController(s.purchaseOrders, { title: "Purchase orders", columns: [col("number", "Number"), col("day", "Date", "date"), col("supplierId.name", "Supplier"), col("expectedDay", "Expected", "date"), col("total", "Total", "money", true), col("status", "Status", "status")] }), create: live((c, r) => s.createPo(c, r.body), "Purchase order created", 201), receive: live((c, r) => s.receive(c, r.params.id, r.body), "Goods received"), cancel: live((c, r) => s.cancelPo(c, r.params.id, r.body.reason), "Cancelled") };
