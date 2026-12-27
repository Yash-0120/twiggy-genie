import { Router } from "express";

import {
  searchUserDishes,
  getDishDetails,
} from "../controllers/dish.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Protect all dish routes with authentication.
router.use(authenticate);

// Search dishes using multiple filters.
router.get("/search", searchUserDishes);

// Retrieve individual dish information.
router.get("/:id", getDishDetails);

export default router;
