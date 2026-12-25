import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { ApiError } from "../../utils/ApiError.js";
import { can } from "../../core/context.js";
import { reason } from "../../core/validation.js";
import * as c from "./challan.controller.js";
import { challan } from "./challan.validation.js";

// Delivery needs the challan permission, fabric in and out the fabric permission
const byKind = (req, res, next) => next(req.ctx.can(req.body.kind === "delivery" ? "challans" : "fabric", "create") ? undefined : new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }));
const router = Router();
router.get("/", can("challans"), c.challans.list);
router.get("/ready", can("challans"), c.challans.ready);
router.get("/export", can("challans", "export"), c.challans.export);
router.post("/", validate(challan), byKind, c.challans.create);
router.get("/:id", can("challans"), c.challans.get);
router.post("/:id/cancel", can("challans", "approve"), validate(reason), c.challans.cancel);
export default router;

export const fabricRoutes = Router();
fabricRoutes.get("/", can("fabric"), c.register);
fabricRoutes.get("/export", can("fabric", "export"), c.exportRegister);
fabricRoutes.get("/entries", can("fabric"), c.entries);
