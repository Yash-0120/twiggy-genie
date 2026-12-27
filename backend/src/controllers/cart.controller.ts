import type { Request, Response, NextFunction } from "express";

import {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "../services/cart.service.js";

import {
  addToCartSchema,
  updateCartItemSchema,
  cartDishIdSchema,
} from "../validators/cart.validator.js";

import { AppError } from "../utils/app-error.js";

// Retrieve the authenticated user's ID.
function getAuthenticatedUserId(req: Request): number {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  return req.user.userId;
}

// GET /api/cart
export async function getUserCart(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const cart = await getCart(userId);

    res.status(200).json({
      success: true,
      message: "Cart retrieved successfully",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/cart/items
export async function addUserCartItem(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const input = addToCartSchema.parse(req.body);

    const cart = await addToCart(userId, input);

    res.status(200).json({
      success: true,
      message: "Dish added to cart successfully",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/cart/items/:dishId
export async function updateUserCartItem(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const dishId = cartDishIdSchema.parse(req.params.dishId);

    const input = updateCartItemSchema.parse(req.body);

    const cart = await updateCartItem(userId, dishId, input);

    res.status(200).json({
      success: true,
      message: "Cart item updated successfully",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/cart/items/:dishId
export async function removeUserCartItem(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const dishId = cartDishIdSchema.parse(req.params.dishId);

    const cart = await removeCartItem(userId, dishId);

    res.status(200).json({
      success: true,
      message: "Dish removed from cart successfully",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/cart
export async function clearUserCart(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = getAuthenticatedUserId(req);

    const cart = await clearCart(userId);

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      data: cart,
    });
  } catch (error) {
    next(error);
  }
}
