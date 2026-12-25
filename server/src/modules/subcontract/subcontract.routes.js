import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can } from "../../core/context.js";
import { reason } from "../../core/validation.js";
import * as c from "./subcontract.controller.js";
import * as s from "./subcontract.validation.js";

const router = Router();
router.get("/", can("subcontract"), c.jobs.list);
router.get("/export", can("subcontract", "export"), c.jobs.export);
router.post("/", can("subcontract", "create"), validate(s.subcontract), c.jobs.create);
router.get("/:id", can("subcontract"), c.jobs.get);
router.post("/:id/receive", can("subcontract", "edit"), validate(s.receipt), c.jobs.receive);
router.post("/:id/cancel", can("subcontract", "approve"), validate(reason), c.jobs.cancel);
router.post("/:id/receipts/:receiptId/cancel", can("subcontract", "approve"), validate(reason), c.jobs.cancelReceipt);
export default router;
