import { Router } from "express";
import { ROLES } from "../../config/roles.js";
import { allowRoles } from "../../middlewares/auth.middleware.js";
import { uploadBackup, uploadSheet } from "../../middlewares/upload.middleware.js";
import { ApiError } from "../../utils/ApiError.js";
import { can } from "../../core/context.js";
import * as c from "./system.controller.js";

const hasFile = (req, res, next) => next(req.file ? undefined : new ApiError(400, "Please choose a file"));
const owner = allowRoles(ROLES.OWNER);
const router = Router();
router.get("/search", c.search); // results are limited to what the caller may open
router.get("/audit", can("audit"), c.audit.list);
router.get("/audit/export", can("audit", "export"), c.audit.export);
router.get("/timeline/:id", can("audit"), c.timeline);
router.get("/backup", owner, c.backup);
router.post("/backup/preview", owner, uploadBackup, hasFile, c.previewBackup);
router.post("/backup/restore", owner, uploadBackup, hasFile, c.restore);
router.get("/import/types", c.importTypes);
router.get("/import/:type/template", c.importTemplate);
router.post("/import/:type/preview", uploadSheet, hasFile, c.importPreview);
router.post("/import/:type", uploadSheet, hasFile, c.importCommit);
export default router;
