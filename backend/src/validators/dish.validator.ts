import { z } from "zod";
import { citySchema } from "./auth.validator.js";

// Validate integer query parameters.
const integerQuerySchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Must be a valid integer")
  .transform((value) => Number(value));

// Validate numeric query parameters.
const numericQuerySchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+)?$/, "Must be a valid number")
  .transform((value) => Number(value));

// Validate dish search parameters.
export const dishSearchSchema = z
  .strictObject({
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

    // Dish ranking mode.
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

    // Dish name search.
    query: z.string().trim().min(1).max(100).optional(),

    // Cuisine filter.
    cuisine: z.string().trim().min(1).max(100).optional(),

    // Restaurant filter.
    restaurantId: z
      .string()
      .regex(/^R\d{3}$/, "Invalid restaurant ID format")
      .optional(),

    // Minimum dish price.
    minPrice: integerQuerySchema
      .pipe(z.number().int().min(0).max(100000))
      .optional(),

    // Maximum dish price.
    maxPrice: integerQuerySchema
      .pipe(z.number().int().min(0).max(100000))
      .optional(),

    // Minimum spice level.
    minSpiceLevel: integerQuerySchema
      .pipe(z.number().int().min(0).max(5))
      .optional(),

    // Maximum spice level.
    maxSpiceLevel: integerQuerySchema
      .pipe(z.number().int().min(0).max(5))
      .optional(),

    // Minimum dish rating.
    minRating: numericQuerySchema.pipe(z.number().min(0).max(5)).optional(),

    // Restaurant availability filter.
    openOnly: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),

    // Pagination page.
    page: integerQuerySchema
      .pipe(z.number().int().min(1).max(10000))
      .default(1),

    // Pagination limit.
    limit: integerQuerySchema.pipe(z.number().int().min(1).max(50)).default(20),
  })

  // Validate price range.
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: "Minimum price cannot exceed maximum price",
      path: ["minPrice"],
    },
  )

  // Validate spice-level range.
  .refine(
    (data) =>
      data.minSpiceLevel === undefined ||
      data.maxSpiceLevel === undefined ||
      data.minSpiceLevel <= data.maxSpiceLevel,
    {
      message: "Minimum spice level cannot exceed maximum spice level",
      path: ["minSpiceLevel"],
    },
  );

// Validate individual dish ID.
export const dishIdSchema = z
  .string()
  .regex(/^D\d{4}$/, "Invalid dish ID format. Expected format: D0001");

// Export validated input type.
export type DishSearchInput = z.infer<typeof dishSearchSchema>;
