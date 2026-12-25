import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can, canAny } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import { reason } from "../../core/validation.js";
import * as c from "./inventory.controller.js";
import * as s from "./inventory.validation.js";

const router = Router();
router.get("/warehouses", canAny(["inventory", "view"], ["production", "create"]), c.warehouses.list);
router.use("/warehouses", crudRoutes("inventory", c.warehouses, { create: s.warehouse, update: s.warehouse.partial() }));
router.get("/movements", can("inventory"), c.movements.list);
router.get("/movements/export", can("inventory", "export"), c.movements.export);
router.post("/movements", can("inventory", "create"), validate(s.movement), c.movements.create);
router.get("/items", canAny(["inventory", "view"], ["production", "create"]), c.items.list);
router.get("/items/:id/levels", can("inventory"), c.levels);
router.use("/items", crudRoutes("inventory", c.items, { create: s.item, update: s.item.partial() }));
export default router;

export const purchaseRoutes = Router();
purchaseRoutes.get("/", can("purchases"), c.purchaseOrders.list);
purchaseRoutes.get("/export", can("purchases", "export"), c.purchaseOrders.export);
purchaseRoutes.post("/", can("purchases", "create"), validate(s.purchaseOrder), c.purchaseOrders.create);
purchaseRoutes.get("/:id", can("purchases"), c.purchaseOrders.get);
purchaseRoutes.post("/:id/receive", can("purchases", "edit"), validate(s.receive), c.purchaseOrders.receive);
purchaseRoutes.post("/:id/cancel", can("purchases", "edit"), validate(reason), c.purchaseOrders.cancel);
