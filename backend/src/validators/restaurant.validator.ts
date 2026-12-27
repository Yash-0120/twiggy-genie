import { z } from "zod";
import { citySchema } from "./auth.validator.js";

// Validate numeric query parameters before conversion.
const numericQuerySchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+)?$/, "Must be a valid number")
  .transform((value) => Number(value));

// Validate integer query parameters before conversion.
const integerQuerySchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Must be a valid integer")
  .transform((value) => Number(value));

// Validate restaurant search parameters.
export const restaurantSearchSchema = z.strictObject({
  city: citySchema.optional(),

  // Selected delivery address.
  addressId: integerQuerySchema
    .pipe(z.number().int().min(1).max(2147483647))
    .optional(),

  // Maximum geographical distance in kilometers.
  maxDistanceKm: numericQuerySchema
    .pipe(z.number().min(0.1).max(100))
    .optional(),

  // Maximum estimated delivery time in minutes.
  maxEtaMinutes: integerQuerySchema
    .pipe(z.number().int().min(1).max(180))
    .optional(),

  // Restaurant ranking mode.
  sortBy: z
    .enum([
      "recommended",
      "rating",
      "price_low",
      "price_high",
      "nearest",
      "fastest",
    ])
    .default("rating"),

  query: z.string().trim().min(1).max(100).optional(),

  cuisine: z.string().trim().min(1).max(100).optional(),

  minRating: numericQuerySchema.pipe(z.number().min(0).max(5)).optional(),

  priceBand: integerQuerySchema.pipe(z.number().int().min(1).max(4)).optional(),

  openOnly: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),

  page: integerQuerySchema.pipe(z.number().int().min(1).max(10000)).default(1),

  limit: integerQuerySchema.pipe(z.number().int().min(1).max(50)).default(10),
});

// Export validated restaurant search input type.
export type RestaurantSearchInput = z.infer<typeof restaurantSearchSchema>;

// Validate restaurant ID.
export const restaurantIdSchema = z
  .string()
  .regex(/^R\d{3}$/, "Invalid restaurant ID format. Expected format: R001");

// Validate restaurant menu query parameters.
export const restaurantMenuSchema = z.strictObject({
  page: integerQuerySchema.pipe(z.number().int().min(1).max(10000)).default(1),

  limit: integerQuerySchema.pipe(z.number().int().min(1).max(50)).default(25),
});

// Export validated restaurant menu input type.
export type RestaurantMenuInput = z.infer<typeof restaurantMenuSchema>;
