import { z } from "zod";

const MAX_RESULTS_PER_EVENT = 12;

const citySchema = z.enum([
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
]);

const allergenSchema = z.enum([
  "gluten",
  "tree_nut",
  "peanut",
  "soy",
  "dairy",
  "egg",
  "shellfish",
]);

const ratingSchema = z.number().min(0).max(5);

const availabilitySchema = z.object({
  isAvailable: z.boolean(),
});

const restaurantSchema = z.object({
  id: z.string().regex(/^R\d{3}$/),

  name: z.string().min(1).max(200),

  city: citySchema,

  cuisine: z.string().min(1).max(100),

  rating: ratingSchema,

  price_band: z.number().int().min(1).max(4),

  availability: availabilitySchema,

  distanceKm: z.number().nonnegative().nullable(),

  estimatedMinutes: z.number().nonnegative().nullable(),

  hasCompatibleDishes: z.boolean(),
});

const dishSchema = z.object({
  id: z.string().regex(/^D\d{4}$/),

  restaurant_id: z.string().regex(/^R\d{3}$/),

  name: z.string().min(1).max(200),

  restaurant_name: z.string().min(1).max(200),

  city: citySchema,

  cuisine: z.string().min(1).max(100),

  veg_type: z.enum(["veg", "egg", "nonveg"]),

  jain_friendly: z.boolean(),

  spice_level: z.number().int().min(0).max(5),

  allergens: z.array(allergenSchema).max(7),

  price: z.number().int().nonnegative(),

  rating: ratingSchema,

  prep_minutes: z.number().int().nonnegative(),

  availability: availabilitySchema,

  distanceKm: z.number().nonnegative().nullable(),

  estimatedMinutes: z.number().nonnegative().nullable(),

  withinBudget: z.boolean(),
});

export type GenieRestaurantResult = z.infer<typeof restaurantSchema>;

export type GenieDishResult = z.infer<typeof dishSchema>;

export interface GenieFoodResultsEvent {
  source: "search_restaurants" | "get_menu";

  restaurants: GenieRestaurantResult[];

  dishes: GenieDishResult[];
}

const contentSchema = z.object({
  type: z.literal("text"),

  text: z.string().max(500000),
});

const resultSchema = z.object({
  restaurants: z.array(z.unknown()).optional(),

  dishes: z.array(z.unknown()).optional(),
});

export function extractFoodResults(
  toolName: string,

  content: unknown,
): GenieFoodResultsEvent | null {
  if (toolName !== "search_restaurants" && toolName !== "get_menu") {
    return null;
  }

  if (!Array.isArray(content)) {
    return null;
  }

  const restaurants = new Map<string, GenieRestaurantResult>();

  const dishes = new Map<string, GenieDishResult>();

  for (const item of content) {
    const textContent = contentSchema.safeParse(item);

    if (!textContent.success) {
      continue;
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(textContent.data.text);
    } catch {
      continue;
    }

    const result = resultSchema.safeParse(parsed);

    if (!result.success) {
      continue;
    }

    for (const entry of result.data.restaurants ?? []) {
      const restaurant = restaurantSchema.safeParse(entry);

      if (
        !restaurant.success ||
        !restaurant.data.availability.isAvailable ||
        !restaurant.data.hasCompatibleDishes
      ) {
        continue;
      }

      if (
        restaurants.size < MAX_RESULTS_PER_EVENT &&
        !restaurants.has(restaurant.data.id)
      ) {
        restaurants.set(restaurant.data.id, restaurant.data);
      }
    }

    for (const entry of result.data.dishes ?? []) {
      const dish = dishSchema.safeParse(entry);

      if (!dish.success || !dish.data.availability.isAvailable) {
        continue;
      }

      if (dishes.size < MAX_RESULTS_PER_EVENT && !dishes.has(dish.data.id)) {
        dishes.set(dish.data.id, dish.data);
      }
    }
  }

  if (restaurants.size === 0 && dishes.size === 0) {
    return null;
  }

  return {
    source: toolName,

    restaurants: [...restaurants.values()],

    dishes: [...dishes.values()],
  };
}
