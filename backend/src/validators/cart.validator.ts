import { z } from "zod";
import { dishIdSchema } from "./dish.validator.js";

// Validate dish quantity.
export const cartQuantitySchema = z
  .number()
  .int()
  .min(1, "Quantity must be at least 1")
  .max(20, "Quantity cannot exceed 20");

// Validate adding a dish to the cart.
export const addToCartSchema = z.strictObject({
  dishId: dishIdSchema,

  quantity: cartQuantitySchema.default(1),
});

// Validate updating dish quantity.
export const updateCartItemSchema = z.strictObject({
  quantity: cartQuantitySchema,
});

// Validate cart item dish ID.
export const cartDishIdSchema = dishIdSchema;

// Export validated input types.
export type AddToCartInput = z.infer<typeof addToCartSchema>;

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
