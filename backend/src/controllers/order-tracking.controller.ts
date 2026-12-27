import type { Request, Response, NextFunction } from "express";

import jwt from "jsonwebtoken";

import { AppError } from "../utils/app-error.js";

import {
  trackingOrderIdSchema,
  cancelOrderSchema,
  orderEventsQuerySchema,
} from "../validators/order-tracking.validator.js";

import { trackOrder, cancelOrder } from "../services/order-tracking.service.js";

import { streamOrderEvents } from "../services/order-events.service.js";

// Retrieve authenticated user ID.

function getAuthenticatedUserId(req: Request): number {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  return req.user.userId;
}

// GET /api/orders/:id/track

export async function trackUserOrder(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);

    const orderId = trackingOrderIdSchema.parse(req.params.id);

    const tracking = await trackOrder(userId, orderId);

    res.status(200).json({
      success: true,
      message: "Order tracking retrieved successfully",
      data: tracking,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/orders/:id/cancel

export async function cancelUserOrder(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);

    const orderId = trackingOrderIdSchema.parse(req.params.id);

    const input = cancelOrderSchema.parse(req.body ?? {});

    const result = await cancelOrder(userId, orderId, input);

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/orders/:id/events

export async function streamUserOrderEvents(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);

    const orderId = trackingOrderIdSchema.parse(req.params.id);

    orderEventsQuerySchema.parse(req.query);

    // Authentication middleware has already
    // verified the token signature and claims.

    const authorization = req.headers.authorization;

    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

    if (!token) {
      throw new AppError("Authentication required", 401);
    }

    const payload = jwt.decode(token);

    if (
      !payload ||
      typeof payload === "string" ||
      typeof payload.exp !== "number"
    ) {
      throw new AppError("Invalid authentication token", 401);
    }

    const expiresAt = payload.exp * 1000;

    if (expiresAt <= Date.now()) {
      throw new AppError("Authentication token expired", 401);
    }

    await streamOrderEvents(req, res, userId, orderId, expiresAt);
  } catch (error) {
    if (res.headersSent) {
      if (!res.writableEnded) {
        res.end();
      }

      return;
    }

    next(error);
  }
}
