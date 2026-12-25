import { Router } from "express";
import { can } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import * as c from "./party.controller.js";
import * as schema from "./party.validation.js";

const router = Router();
router.use("/rate-cards", crudRoutes("quotations", c.rateCards, { create: schema.rateCard, update: schema.rateCard.partial() }));
router.get("/:id/overview", can("parties", "view"), c.overview);
router.use("/", crudRoutes("parties", c.parties, { create: schema.createParty, update: schema.updateParty }));
export default router;
