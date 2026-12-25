import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can, canAny } from "../../core/context.js";
import * as c from "./production.controller.js";
import * as s from "./production.validation.js";

const router = Router();
router.get("/", can("production"), c.records.list);
router.get("/export", can("production", "export"), c.records.export);
router.post("/", can("production", "create"), validate(s.record), c.records.create);
router.get("/:id", can("production"), c.records.get);
router.put("/:id", can("production", "edit"), validate(s.record), c.records.update);
router.post("/:id/cancel", can("production", "approve"), validate(s.reason), c.records.cancel);
export default router;

export const planningRoutes = Router();
planningRoutes.get("/", can("planning"), c.planning.list);
planningRoutes.get("/bottlenecks", can("planning"), c.planning.bottlenecks);
planningRoutes.get("/estimate/:id", canAny(["planning", "view"], ["orders", "view"]), c.planning.estimate);
planningRoutes.post("/", can("planning", "create"), validate(s.assignment), c.planning.create);
planningRoutes.get("/:id", can("planning"), c.planning.get);
planningRoutes.get("/:id/qr", can("planning"), c.planning.qr);
planningRoutes.patch("/:id", can("planning", "edit"), validate(s.moveAssignment), c.planning.update);
planningRoutes.post("/:id/status", canAny(["planning", "edit"], ["production", "create"]), validate(s.assignmentStatus), c.planning.status);
