import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can } from "../../core/context.js";
import * as c from "./order.controller.js";
import * as s from "./order.validation.js";

const router = Router();
router.get("/", can("orders"), c.orders.list);
router.get("/export", can("orders", "export"), c.orders.export);
router.post("/", can("orders", "create"), validate(s.order), c.orders.create);
router.get("/:id", can("orders"), c.orders.get);
router.patch("/:id", can("orders", "edit"), validate(s.order.partial()), c.orders.update);
router.post("/:id/stage", can("orders", "edit"), validate(s.stage), c.orders.stage);
export default router;

export const quotationRoutes = Router();
quotationRoutes.get("/", can("quotations"), c.quotations.list);
quotationRoutes.get("/export", can("quotations", "export"), c.quotations.export);
quotationRoutes.post("/", can("quotations", "create"), validate(s.quotation), c.quotations.create);
quotationRoutes.get("/:id", can("quotations"), c.quotations.get);
quotationRoutes.patch("/:id", can("quotations", "edit"), validate(s.quotation.partial()), c.quotations.update);
quotationRoutes.post("/:id/status", can("quotations", "edit"), validate(s.quotationStatus), c.quotations.status);
quotationRoutes.post("/:id/convert", can("orders", "create"), validate(s.convert), c.quotations.convert);
quotationRoutes.delete("/:id", can("quotations", "delete"), c.quotations.archive);
