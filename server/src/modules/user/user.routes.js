import { Router } from "express";
import * as user from "./user.controller.js";
import { updateProfileSchema, deleteAccountSchema } from "./user.validation.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { protect } from "../../middlewares/auth.middleware.js";
import { uploadAvatar } from "../../middlewares/upload.middleware.js";

const router = Router();

router.use(protect); // every route below needs a logged-in user

router.patch("/me", validate(updateProfileSchema), user.updateProfile);
router.put("/me/avatar", uploadAvatar, user.updateAvatar);
router.delete("/me/avatar", user.removeAvatar);
router.delete("/me", validate(deleteAccountSchema), user.deleteAccount);

export default router;
