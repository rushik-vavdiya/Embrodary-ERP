import express, { Router } from "express";
import { publicLimiter } from "../../middlewares/rateLimit.middleware.js";
import { uploadStitchFile } from "../../middlewares/upload.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { ApiError } from "../../utils/ApiError.js";
import { can } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import * as c from "./design.controller.js";
import * as s from "./design.validation.js";

const hasFile = (req, res, next) => next(req.file ? undefined : new ApiError(400, "Please choose a file"));
const d = c.designs, router = Router();
// Designs can be large, so they get their own size limit. Login is checked before this point.
router.use(express.json({ limit: "16mb" }));
router.post("/import", can("designs", "create"), uploadStitchFile, hasFile, d.importFile);
router.get("/files/:id", can("designs", "export"), d.readFile);
router.get("/:id/doc", can("designs"), d.open);
router.put("/:id/doc", can("designs", "edit"), validate(s.saveDoc), d.saveDoc);
router.get("/:id/versions", can("designs"), d.versions);
router.post("/:id/versions", can("designs", "edit"), validate(s.version), d.saveVersion);
router.post("/:id/versions/:no/restore", can("designs", "edit"), d.restoreVersion);
router.post("/:id/decide", can("designs", "edit"), validate(s.decide), d.decide);
router.post("/:id/export", can("designs", "export"), validate(s.exportFile), d.exportFile);
router.get("/:id/files", can("designs"), d.files);
router.post("/:id/share", can("designs", "edit"), validate(s.share), d.share);
router.delete("/:id/share", can("designs", "edit"), d.unshare);
router.use("/", crudRoutes("designs", d, { create: s.create, update: s.meta.partial() }));
export default router;

export const publicDesignRoutes = Router();
publicDesignRoutes.use(publicLimiter);
publicDesignRoutes.get("/:token", c.publicView);
publicDesignRoutes.post("/:token", validate(s.respond), c.respond);
