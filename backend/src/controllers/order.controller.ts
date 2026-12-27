import type { Request, Response, NextFunction } from "express";

import { AppError } from "../utils/app-error.js";

import {
  previewOrder,
  confirmOrder,
  confirmExtraOrder,
  placeOrder,
} from "../services/order.service.js";

import {
  getOrderHistory,
  getOrderById,
} from "../services/order-history.service.js";

import {
  previewOrderSchema,
  confirmOrderSchema,
  confirmExtraOrderSchema,
  placeOrderSchema,
  orderHistorySchema,
  orderIdSchema,
} from "../validators/order.validator.js";

// ==========================================
// AUTHENTICATED USER
// ==========================================

function getAuthenticatedUserId(req: Request): number {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  return req.user.userId;
}

// ==========================================
// PREVIEW ORDER
// ==========================================

export async function previewUserOrder(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const input = previewOrderSchema.parse(req.body ?? {});

    const preview = await previewOrder(userId, input);

    res.status(200).json({
      success: true,
      message: "Order preview generated successfully",
      data: preview,
    });
  } catch (error) {
    next(error);
  }
}

// ==========================================
// CONFIRM ORDER
// ==========================================

export async function confirmUserOrder(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    if (req.user?.scope !== "user") {
      throw new AppError("Order approval requires a user session", 403);
    }

    const input = confirmOrderSchema.parse(req.body);

    const confirmation = await confirmOrder(userId, input);

    res.status(200).json({
      success: true,
      message: "Order confirmation recorded",
      data: confirmation,
    });
  } catch (error) {
    next(error);
  }
}

// ==========================================
// ADDITIONAL HIGH-VALUE APPROVAL
// ==========================================

export async function confirmUserExtraOrder(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    if (req.user?.scope !== "user") {
      throw new AppError("Additional approval requires a user session", 403);
    }

    const input = confirmExtraOrderSchema.parse(req.body);

    const confirmation = await confirmExtraOrder(userId, input);

    res.status(200).json({
      success: true,
      message: "Additional approval recorded",
      data: confirmation,
    });
  } catch (error) {
    next(error);
  }
}

// ==========================================
// PLACE APPROVED ORDER
// ==========================================

export async function placeUserOrder(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const input = placeOrderSchema.parse(req.body);

    const order = await placeOrder(userId, input);

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

// ==========================================
// GET ORDER HISTORY
// ==========================================

export async function getUserOrderHistory(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const input = orderHistorySchema.parse(req.query);

    const history = await getOrderHistory(userId, input);

    res.status(200).json({
      success: true,
      message: "Order history retrieved successfully",
      data: history,
    });
  } catch (error) {
    next(error);
  }
}

// ==========================================
// GET ORDER DETAILS
// ==========================================

export async function getUserOrderDetails(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const orderId = orderIdSchema.parse(req.params.id);

    const order = await getOrderById(userId, orderId);

    res.status(200).json({
      success: true,
      message: "Order details retrieved successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
}
