import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can } from "../../core/context.js";
import { reason } from "../../core/validation.js";
import * as c from "./quality.controller.js";
import { inspection } from "./quality.validation.js";

const router = Router();
router.get("/", can("quality"), c.inspections.list);
router.get("/queue", can("quality"), c.inspections.queue);
router.get("/export", can("quality", "export"), c.inspections.export);
router.post("/", can("quality", "create"), validate(inspection), c.inspections.create);
router.get("/:id", can("quality"), c.inspections.get);
router.post("/:id/cancel", can("quality", "approve"), validate(reason), c.inspections.cancel);
export default router;
