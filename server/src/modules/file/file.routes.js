import { Router } from "express";
import { realType, uploadDocument } from "../../middlewares/upload.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import * as c from "./file.controller.js";
import { uploadSchema } from "./file.validation.js";

const router = Router();
router.post("/", uploadDocument, realType, validate(uploadSchema), c.upload);
router.get("/:id", c.download);
export default router;
