import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { allowRoles } from "../../middlewares/auth.middleware.js";
import { can } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import { ROLES } from "../../config/roles.js";
import * as c from "./business.controller.js";
import * as schema from "./business.validation.js";

const router = Router();
router.get("/profile", c.profile); // every member needs name, settings and permissions
router.patch("/profile", can("settings", "edit"), validate(schema.businessSchema), c.updateBusiness);
router.patch("/settings", can("settings", "edit"), validate(schema.settingsSchema), c.updateSettings);
router.get("/permissions", can("users", "view"), c.permissions);
router.put("/permissions", allowRoles(ROLES.OWNER), validate(schema.permissionsSchema), c.savePermissions);
router.delete("/permissions/:role", allowRoles(ROLES.OWNER), c.resetPermissions);
router.use("/branches", crudRoutes("settings", c.branches, { create: schema.branchSchema, update: schema.branchSchema.partial() }));
export default router;
