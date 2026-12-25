import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import * as c from "./notification.controller.js";
import * as s from "./notification.validation.js";

const router = Router(); // everyone sees only their own
router.get("/", c.list);
router.post("/read", validate(s.read), c.read);
router.get("/preferences", c.preferences);
router.put("/preferences", validate(s.preferences), c.savePreferences);
export default router;
