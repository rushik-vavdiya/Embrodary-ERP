import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can } from "../../core/context.js";
import * as c from "./staff.controller.js";
import * as schema from "./staff.validation.js";

const router = Router();
router.get("/", can("users", "view"), c.list);
router.post("/", can("users", "create"), validate(schema.createStaff), c.create);
router.patch("/:id", can("users", "edit"), validate(schema.updateStaff), c.update);
router.post("/:id/reset-password", can("users", "edit"), validate(schema.resetPassword), c.resetPassword);
export default router;
