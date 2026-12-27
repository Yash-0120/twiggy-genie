import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { calculateDeliveryETA } from "../utils/delivery-eta.js";

import { RESTAURANT_AVAILABILITY_MODE } from "../config/availability.js";

import {
  checkRestaurantAvailability,
  type RestaurantAvailability,
} from "../utils/availability.js";

import {
  calculateAffordability,
  calculateRecommendationScore,
  compareNullableNumbers,
} from "../utils/ranking.js";

import {
  getDeliveryLocation,
  getRestaurantDistance,
} from "./location.service.js";

import type { DishSearchInput } from "../validators/dish.validator.js";

interface DishSearchResult {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
  restaurant_name: string;
  city: string;
  cuisine: string;
  restaurant_rating: number;
  is_open: boolean;
  open_hours: string;
  lat: number;
  lng: number;
}

export async function searchDishes(userId: number, input: DishSearchInput) {
  // 1. Retrieve user preferences and default budget.
  const profileResult = await pool.query<{
    city: string;
    diet: string;
    allergens: string[];
    defaultBudget: number;
  }>(
    `SELECT "city", "diet", "allergens", "defaultBudget"
     FROM "UserProfile"
     WHERE "userId" = $1`,
    [userId],
  );

  const profile = profileResult.rows[0];

  if (!profile) {
    throw new AppError("User profile not found", 404);
  }

  // 2. Retrieve selected or default delivery address.
  const location = await getDeliveryLocation(userId, input.addressId);

  // Distance and ETA filters require a delivery address.
  const requiresLocation =
    input.maxDistanceKm !== undefined || input.maxEtaMinutes !== undefined;

  if (requiresLocation && !location) {
    throw new AppError(
      "A delivery address is required for distance or ETA filtering",
      400,
    );
  }

  // Prevent conflicting city and delivery location filters.
  if (
    location &&
    input.city &&
    input.city !== location.city &&
    (input.addressId !== undefined || requiresLocation)
  ) {
    throw new AppError("Search city must match the delivery address city", 400);
  }

  // 3. Determine the search city.
  const city = input.city ?? location?.city ?? profile.city;

  const activeLocation = location?.city === city ? location : null;

  // 4. Prepare dynamic search conditions.
  const conditions: string[] = [];

  const values: (string | number | boolean | string[])[] = [];

  // Filter by city.
  values.push(city);
  conditions.push(`r."city" = $${values.length}`);

  // Enforce dietary restrictions.
  switch (profile.diet) {
    case "veg":
      conditions.push(`d."veg_type" = 'veg'`);
      break;

    case "jain":
      conditions.push(`d."veg_type" = 'veg'`);
      conditions.push(`d."jain_friendly" = true`);
      break;

    case "eggetarian":
      conditions.push(`d."veg_type" IN ('veg', 'egg')`);
      break;

    case "nonveg":
      conditions.push(`d."veg_type" IN ('veg', 'egg', 'nonveg')`);
      break;

    default:
      throw new AppError("Invalid user dietary profile", 400);
  }

  // Exclude dishes containing restricted allergens.
  if (profile.allergens.length > 0) {
    values.push(profile.allergens);

    conditions.push(`NOT (d."allergens" && $${values.length}::text[])`);
  }

  // Filter by dish name.
  if (input.query) {
    values.push(input.query);

    conditions.push(
      `POSITION(LOWER($${values.length}) IN LOWER(d."name")) > 0`,
    );
  }

  // Filter by cuisine.
  if (input.cuisine) {
    values.push(input.cuisine);

    conditions.push(
      `POSITION(LOWER($${values.length}) IN LOWER(r."cuisine")) > 0`,
    );
  }

  // Filter by restaurant ID.
  if (input.restaurantId) {
    values.push(input.restaurantId);

    conditions.push(`d."restaurant_id" = $${values.length}`);
  }

  // Filter by minimum dish price.
  if (input.minPrice !== undefined) {
    values.push(input.minPrice);

    conditions.push(`d."price" >= $${values.length}`);
  }

  // Filter by maximum dish price.
  if (input.maxPrice !== undefined) {
    values.push(input.maxPrice);

    conditions.push(`d."price" <= $${values.length}`);
  }
  // Filter by minimum spice level.
  if (input.minSpiceLevel !== undefined) {
    values.push(input.minSpiceLevel);

    conditions.push(`d."spice_level" >= $${values.length}`);
  }

  // Filter by maximum spice level.
  if (input.maxSpiceLevel !== undefined) {
    values.push(input.maxSpiceLevel);

    conditions.push(`d."spice_level" <= $${values.length}`);
  }

  // Filter by minimum dish rating.
  if (input.minRating !== undefined) {
    values.push(input.minRating);

    conditions.push(`d."rating" >= $${values.length}`);
  }

  // Exclude dataset-defined closed restaurants early.
  // Effective availability will also be checked later.
  if (input.openOnly) {
    conditions.push(`r."is_open" = true`);
  }

  const whereClause = conditions.join(" AND ");

  // 5. Retrieve all matching compatible dishes.
  const dishResult = await pool.query<DishSearchResult>(
    `SELECT
       d."id",
       d."restaurant_id",
       d."name",
       d."veg_type",
       d."jain_friendly",
       d."spice_level",
       d."allergens",
       d."price",
       d."prep_minutes",
       d."rating",
       r."name" AS restaurant_name,
       r."city",
       r."cuisine",
       r."rating" AS restaurant_rating,
       r."is_open",
       r."open_hours",
       r."lat",
       r."lng"
     FROM "Dish" d
     INNER JOIN "Restaurant" r
       ON d."restaurant_id" = r."id"
     WHERE ${whereClause}
     ORDER BY
       d."rating" DESC,
       d."price" ASC,
       d."id" ASC`,
    values,
  );

  // 6. Cache distances and availability by restaurant ID.
  const distanceCache = new Map<string, number>();

  const availabilityCache = new Map<string, RestaurantAvailability>();

  // Use one timestamp for the entire search request.
  const now = new Date();

  // Use explicit maximum price when provided.
  // Otherwise use the user's default budget.
  const rankingBudget = input.maxPrice ?? profile.defaultBudget;

  // 7. Calculate availability, distance, ETA and ranking.
  const dishesWithRanking = dishResult.rows.map((dish) => {
    // Retrieve cached restaurant availability.
    let availability = availabilityCache.get(dish.restaurant_id);

    // Calculate availability if not already cached.
    if (availability === undefined) {
      availability = checkRestaurantAvailability(
        {
          is_open: dish.is_open,
          open_hours: dish.open_hours,
        },
        RESTAURANT_AVAILABILITY_MODE,
        now,
      );

      availabilityCache.set(dish.restaurant_id, availability);
    }

    // Calculate geographical distance.
    let distanceKm: number | null = null;

    if (activeLocation) {
      const cachedDistance = distanceCache.get(dish.restaurant_id);

      if (cachedDistance !== undefined) {
        distanceKm = cachedDistance;
      } else {
        distanceKm = getRestaurantDistance(activeLocation, dish.lat, dish.lng);

        distanceCache.set(dish.restaurant_id, distanceKm);
      }
    }

    // Calculate individual dish delivery ETA.
    // Unavailable restaurants must not receive an ETA.
    const deliveryETA =
      availability.isAvailable && distanceKm !== null
        ? calculateDeliveryETA(distanceKm, dish.prep_minutes)
        : null;

    const estimatedMinutes = deliveryETA?.estimatedMinutes ?? null;

    // Calculate affordability relative to the ranking budget.
    const affordabilityScore = calculateAffordability(
      dish.price,
      rankingBudget,
    );

    // Check whether the dish fits the ranking budget.
    const withinBudget = dish.price <= rankingBudget;

    // Only available restaurants receive recommendation scores.
    const recommendationScore = availability.isAvailable
      ? calculateRecommendationScore({
          rating: dish.rating,
          affordabilityScore,
          distanceKm,
          estimatedMinutes,
        })
      : null;

    return {
      ...dish,
      availability,
      distanceKm,
      estimatedMinutes,
      deliveryETA,
      withinBudget,
      recommendationScore,
    };
  });

  // 8. Apply availability, distance and ETA filters.
  const maxDistanceKm = input.maxDistanceKm;
  const maxEtaMinutes = input.maxEtaMinutes;

  const filteredDishes = dishesWithRanking.filter((dish) => {
    // Enforce effective restaurant availability.
    if (input.openOnly && !dish.availability.isAvailable) {
      return false;
    }

    // Maximum distance filter.
    if (
      maxDistanceKm !== undefined &&
      (dish.distanceKm === null || dish.distanceKm > maxDistanceKm)
    ) {
      return false;
    }

    // Maximum delivery ETA filter.
    if (
      maxEtaMinutes !== undefined &&
      (dish.estimatedMinutes === null || dish.estimatedMinutes > maxEtaMinutes)
    ) {
      return false;
    }

    // Recommended dishes must belong to available restaurants.
    if (input.sortBy === "recommended" && !dish.availability.isAvailable) {
      return false;
    }

    return true;
  });

  // 9. Apply the selected ranking mode.
  const sortedDishes = filteredDishes.sort((a, b) => {
    let comparison = 0;

    switch (input.sortBy) {
      case "recommended":
        comparison =
          (b.recommendationScore ?? -1) - (a.recommendationScore ?? -1);
        break;

      case "rating":
        comparison = b.rating - a.rating;
        break;

      case "price_low":
        comparison = a.price - b.price;
        break;

      case "price_high":
        comparison = b.price - a.price;
        break;

      case "nearest":
        comparison = compareNullableNumbers(a.distanceKm, b.distanceKm);
        break;

      case "fastest":
        comparison = compareNullableNumbers(
          a.estimatedMinutes,
          b.estimatedMinutes,
        );
        break;
    }

    // Return primary ranking comparison.
    if (comparison !== 0) {
      return comparison;
    }

    // Tie-breaker 1: Higher dish rating.
    const ratingDifference = b.rating - a.rating;

    if (ratingDifference !== 0) {
      return ratingDifference;
    }

    // Tie-breaker 2: Lower dish price.
    const priceDifference = a.price - b.price;

    if (priceDifference !== 0) {
      return priceDifference;
    }

    // Tie-breaker 3: Dish ID.
    return a.id.localeCompare(b.id);
  });

  // 10. Calculate pagination after filtering and ranking.
  const total = sortedDishes.length;

  const offset = (input.page - 1) * input.limit;

  const paginatedDishes = sortedDishes
    .slice(offset, offset + input.limit)
    .map((dish) => ({
      ...dish,

      distanceKm:
        dish.distanceKm !== null ? Number(dish.distanceKm.toFixed(2)) : null,
    }));

  // 11. Return dishes, pagination and applied filters.
  return {
    dishes: paginatedDishes,

    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
      hasNextPage: input.page * input.limit < total,
      hasPreviousPage: input.page > 1,
    },

    filters: {
      city,
      addressId: activeLocation?.id ?? null,
      maxDistanceKm: input.maxDistanceKm ?? null,
      maxEtaMinutes: input.maxEtaMinutes ?? null,
      sortBy: input.sortBy,
      diet: profile.diet,
      allergens: profile.allergens,
      defaultBudget: profile.defaultBudget,
      rankingBudget,
      query: input.query ?? null,
      cuisine: input.cuisine ?? null,
      restaurantId: input.restaurantId ?? null,
      minPrice: input.minPrice ?? null,
      maxPrice: input.maxPrice ?? null,
      minSpiceLevel: input.minSpiceLevel ?? null,
      maxSpiceLevel: input.maxSpiceLevel ?? null,
      minRating: input.minRating ?? null,
      openOnly: input.openOnly,
      availabilityMode: RESTAURANT_AVAILABILITY_MODE,
    },
  };
}

// Retrieve individual dish information.
export async function getDishById(dishId: string) {
  const result = await pool.query<DishSearchResult>(
    `SELECT
       d."id",
       d."restaurant_id",
       d."name",
       d."veg_type",
       d."jain_friendly",
       d."spice_level",
       d."allergens",
       d."price",
       d."prep_minutes",
       d."rating",
       r."name" AS restaurant_name,
       r."city",
       r."cuisine",
       r."rating" AS restaurant_rating,
       r."is_open",
       r."open_hours",
       r."lat",
       r."lng"
     FROM "Dish" d
     INNER JOIN "Restaurant" r
       ON d."restaurant_id" = r."id"
     WHERE d."id" = $1`,
    [dishId],
  );

  const dish = result.rows[0];

  if (!dish) {
    throw new AppError("Dish not found", 404);
  }

  // Include effective restaurant availability.
  const availability = checkRestaurantAvailability(
    {
      is_open: dish.is_open,
      open_hours: dish.open_hours,
    },
    RESTAURANT_AVAILABILITY_MODE,
  );

  return {
    ...dish,
    availability,
  };
}
