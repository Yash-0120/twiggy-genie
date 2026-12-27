import { Router } from "express";

import {
  addUserAddress,
  getUserAddresses,
  updateUserAddress,
  deleteUserAddress,
  setUserDefaultAddress,
} from "../controllers/address.controller.js";

import {
  authenticate,
  requireUserScope,
} from "../middleware/auth.middleware.js";

const router = Router();

// Protect all address routes.
// Only authenticated user sessions are allowed.
router.use(authenticate, requireUserScope);

// Create a new address.
router.post("/", addUserAddress);

// Retrieve saved addresses.
router.get("/", getUserAddresses);

// Set default address.
router.patch("/:id/default", setUserDefaultAddress);

// Update an existing address.
router.patch("/:id", updateUserAddress);

// Delete an address.
router.delete("/:id", deleteUserAddress);

export default router;
