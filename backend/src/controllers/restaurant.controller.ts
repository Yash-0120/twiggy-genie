import type { Request, Response, NextFunction } from "express";

import {
  restaurantSearchSchema,
  restaurantIdSchema,
  restaurantMenuSchema,
} from "../validators/restaurant.validator.js";

import {
  searchRestaurants,
  getRestaurantById,
  getRestaurantMenu,
} from "../services/restaurant.service.js";

import { AppError } from "../utils/app-error.js";

// Search restaurants
export async function searchUserRestaurants(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Verify authenticated user.
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    // Validate search query parameters.
    const input = restaurantSearchSchema.parse(req.query);

    // Search restaurants.
    const result = await searchRestaurants(req.user.userId, input);

    // Return successful response.
    res.status(200).json({
      success: true,
      message: "Restaurants retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve details of a specific restaurant
export async function getRestaurantDetails(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Verify authenticated user.
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    // Validate restaurant ID.
    const restaurantId = restaurantIdSchema.parse(req.params.id);

    // Retrieve restaurant from database.
    const restaurant = await getRestaurantById(restaurantId);

    // Return successful response.
    res.status(200).json({
      success: true,
      message: "Restaurant details retrieved successfully",
      data: restaurant,
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve menu of a specific restaurant
export async function getRestaurantMenuDetails(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Verify authenticated user.
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    // Validate restaurant ID.
    const restaurantId = restaurantIdSchema.parse(req.params.id);

    // Validate pagination parameters.
    const input = restaurantMenuSchema.parse(req.query);

    // Retrieve restaurant menu.
    const result = await getRestaurantMenu(restaurantId, input);

    // Return successful response.
    res.status(200).json({
      success: true,
      message: "Restaurant menu retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
