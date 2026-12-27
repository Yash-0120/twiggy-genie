import type { Request, Response, NextFunction } from "express";

import { AppError } from "../utils/app-error.js";

import { confirmationIdSchema } from "../validators/order.validator.js";

import { getExistingOrderPreview } from "../services/order.service.js";

export async function getUserOrderPreview(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    if (req.user.scope !== "user") {
      throw new AppError("Order preview details require a user session", 403);
    }

    const confirmationId = confirmationIdSchema.parse(
      req.params.confirmationId,
    );

    const preview = await getExistingOrderPreview(
      req.user.userId,
      confirmationId,
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,

      message: "Order preview retrieved successfully",

      data: preview,
    });
  } catch (error) {
    next(error);
  }
}
