import { Router } from "express";
import validate from "../../middleware/validate";
import { updateUserSchema } from "./user-schema";
import requireUser from "../../middleware/require-user";
import { getUserHandler, updateUserHandler } from "./user-controller";
import deserializeUser from "../../middleware/deserializeUser";
import requireRole from "../../middleware/require-role";

const router = Router();

router.get("/:userId", requireRole("admin"), getUserHandler);
router.patch(
  "/me",
  requireUser,
  validate(updateUserSchema),
  updateUserHandler,
);

export default router;
