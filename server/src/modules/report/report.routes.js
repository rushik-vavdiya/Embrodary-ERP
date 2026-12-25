import { Router } from "express";
import { can } from "../../core/context.js";
import * as c from "./report.controller.js";

const router = Router(); // each report also checks the permission of its own module
router.get("/", can("reports"), c.list);
router.get("/:key", can("reports"), c.run);
router.get("/:key/export", can("reports", "export"), c.exportReport);
export default router;
