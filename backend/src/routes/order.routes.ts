import { Router } from "express";

import {
  previewUserOrder,
  confirmUserOrder,
  confirmUserExtraOrder,
  placeUserOrder,
  getUserOrderHistory,
  getUserOrderDetails,
} from "../controllers/order.controller.js";

import { getUserOrderPreview } from "../controllers/order-preview.controller.js";

import {
  trackUserOrder,
  cancelUserOrder,
  streamUserOrderEvents,
} from "../controllers/order-tracking.controller.js";

import {
  authenticate,
  requireUserScope,
} from "../middleware/auth.middleware.js";

const router = Router();

// Authenticate all order requests.

router.use(authenticate);

// Prevent caching of private order information.

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  next();
});

// Generate a new order preview.

router.post("/preview", previewUserOrder);

// Retrieve an existing validated preview.

router.get("/preview/:confirmationId", requireUserScope, getUserOrderPreview);

// Record standard user approval.

router.post("/confirm", requireUserScope, confirmUserOrder);

// Record additional high-value approval.

router.post("/confirm-extra", requireUserScope, confirmUserExtraOrder);

// Place an approved order.

router.post("/place", placeUserOrder);

// Retrieve order history.

router.get("/", getUserOrderHistory);

// Track a specific order.

router.get("/:id/track", trackUserOrder);

// Cancel an eligible order.

router.post("/:id/cancel", cancelUserOrder);

// Stream real-time order updates.

router.get("/:id/events", streamUserOrderEvents);

// Retrieve a specific user-owned order.

router.get("/:id", getUserOrderDetails);

export default router;
