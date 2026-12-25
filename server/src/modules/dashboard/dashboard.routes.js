import { Router } from "express";
import { can } from "../../core/context.js";
import { get } from "./dashboard.controller.js";

const router = Router();
router.get("/", can("dashboard"), get);
export default router;
