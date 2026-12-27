import type { Request, Response, NextFunction } from "express";

import {
  dishSearchSchema,
  dishIdSchema,
} from "../validators/dish.validator.js";

import { searchDishes, getDishById } from "../services/dish.service.js";

import { AppError } from "../utils/app-error.js";

// Search dishes using validated query parameters.
export async function searchUserDishes(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Verify authenticated user.
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    // Validate query parameters.
    const input = dishSearchSchema.parse(req.query);

    // Retrieve matching dishes.
    const result = await searchDishes(req.user.userId, input);

    // Return successful response.
    res.status(200).json({
      success: true,
      message: "Dishes retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve individual dish information.
export async function getDishDetails(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Verify authenticated user.
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    // Validate dish ID.
    const dishId = dishIdSchema.parse(req.params.id);

    // Retrieve dish information.
    const dish = await getDishById(dishId);

    // Return successful response.
    res.status(200).json({
      success: true,
      message: "Dish details retrieved successfully",
      data: dish,
    });
  } catch (error) {
    next(error);
  }
}
