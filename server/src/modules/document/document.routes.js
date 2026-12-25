import { Router } from "express";
import { can } from "../../core/context.js";
import * as c from "./document.controller.js";

const router = Router();
router.get("/machine-labels", can("machines"), c.labels);
router.get("/:type/:id", c.get); // each document checks the permission of its own module
export default router;
