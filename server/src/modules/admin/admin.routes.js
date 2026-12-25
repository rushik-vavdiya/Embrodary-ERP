import { Router } from "express";
import * as admin from "./admin.controller.js";
import { activeSchema } from "./admin.validation.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { protect, allowRoles } from "../../middlewares/auth.middleware.js";
import { ROLES } from "../../config/roles.js";

const router = Router();
router.use(protect, allowRoles(ROLES.SUPER_ADMIN));
router.get("/stats", admin.getStats);
router.get("/businesses", admin.listBusinesses);
router.patch("/businesses/:id/status", validate(activeSchema), admin.setBusinessActive);
router.get("/users", admin.listUsers);
router.patch("/users/:id/status", validate(activeSchema), admin.updateStatus);
export default router;
