import { Router } from "express";

import {
  getUserProfile,
  updateUserProfile,
} from "../controllers/profile.controller.js";

import {
  authenticate,
  requireUserScope,
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticate);

// Both sessions can retrieve preferences.
router.get("/", getUserProfile);

// Only user sessions can modify preferences.
router.patch("/", requireUserScope, updateUserProfile);

export default router;
