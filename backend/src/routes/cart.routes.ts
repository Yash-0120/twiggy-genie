import { Router } from "express";

import {
  getUserCart,
  addUserCartItem,
  updateUserCartItem,
  removeUserCartItem,
  clearUserCart,
} from "../controllers/cart.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// All cart endpoints require authentication.
router.use(authenticate);

// Retrieve the user's cart.
router.get("/", getUserCart);

// Add a dish to the cart.
router.post("/items", addUserCartItem);

// Update an existing dish quantity.
router.patch("/items/:dishId", updateUserCartItem);

// Remove a dish from the cart.
router.delete("/items/:dishId", removeUserCartItem);

// Clear the entire cart.
router.delete("/", clearUserCart);

export default router;

