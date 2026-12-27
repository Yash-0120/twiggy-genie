import { Router } from "express";

import {
  searchUserRestaurants,
  getRestaurantDetails,
  getRestaurantMenuDetails,
} from "../controllers/restaurant.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Protect all restaurant routes.
router.use(authenticate);

// Search restaurants.
router.get("/search", searchUserRestaurants);

// Retrieve restaurant menu.
router.get("/:id/menu", getRestaurantMenuDetails);

// Retrieve restaurant details.
router.get("/:id", getRestaurantDetails);

export default router;
