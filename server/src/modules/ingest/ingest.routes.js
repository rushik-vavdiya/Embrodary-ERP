import { Router } from "express";
import { ingestLimiter } from "../../middlewares/rateLimit.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { can } from "../../core/context.js";
import * as c from "./ingest.controller.js";
import { authenticate } from "./ingest.service.js";
import { apiKey, events } from "./ingest.validation.js";

// For machines: signed in with an API key, not a person. See docs/INGESTION_API.md
export const ingestRoutes = Router();
ingestRoutes.post("/events", ingestLimiter, authenticate, validate(events), c.ingest);

const router = Router(); // for the owner: manage the keys
router.get("/", can("settings", "edit"), c.list);
router.post("/", can("settings", "edit"), validate(apiKey), c.create);
router.get("/readings", can("settings", "edit"), c.readings);
router.delete("/:id", can("settings", "edit"), c.revoke);
export default router;
