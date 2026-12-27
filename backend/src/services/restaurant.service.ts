import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { calculateDeliveryETA } from "../utils/delivery-eta.js";

import { RESTAURANT_AVAILABILITY_MODE } from "../config/availability.js";
import { checkRestaurantAvailability } from "../utils/availability.js";

import {
  calculateRecommendationScore,
  calculateRestaurantAffordability,
  compareNullableNumbers,
} from "../utils/ranking.js";

import {
  getDeliveryLocation,
  getRestaurantDistance,
} from "./location.service.js";

import type {
  RestaurantSearchInput,
  RestaurantMenuInput,
} from "../validators/restaurant.validator.js";

interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface Dish {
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
}

interface RestaurantPreparation {
  restaurant_id: string;
  min_prep_minutes: number;
}

export async function searchRestaurants(
  userId: number,
  input: RestaurantSearchInput,
) {
  // 1. Retrieve the user's city and dietary restrictions.
  const profileResult = await pool.query<{
    city: string;
    diet: string;
    allergens: string[];
  }>(
    `SELECT "city", "diet", "allergens"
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

  const conditions: string[] = [];

  const values: (string | number | boolean)[] = [];

  // City filter.
  values.push(city);
  conditions.push(`"city" = $${values.length}`);

  // Restaurant name search.
  if (input.query) {
    values.push(input.query);

    conditions.push(`POSITION(LOWER($${values.length}) IN LOWER("name")) > 0`);
  }

  // Cuisine filter.
  if (input.cuisine) {
    values.push(input.cuisine);

    conditions.push(
      `POSITION(LOWER($${values.length}) IN LOWER("cuisine")) > 0`,
    );
  }

  // Minimum rating filter.
  if (input.minRating !== undefined) {
    values.push(input.minRating);

    conditions.push(`"rating" >= $${values.length}`);
  }

  // Price band filter.
  if (input.priceBand !== undefined) {
    values.push(input.priceBand);

    conditions.push(`"price_band" = $${values.length}`);
  }

  // Exclude dataset-defined closed restaurants early.
  // Effective availability will also be checked later.
  if (input.openOnly) {
    conditions.push(`"is_open" = true`);
  }

  const whereClause = conditions.join(" AND ");

  // 4. Retrieve matching restaurants.
  const restaurantResult = await pool.query<Restaurant>(
    `SELECT
       "id",
       "name",
       "city",
       "cuisine",
       "description",
       "lat",
       "lng",
       "rating",
       "open_hours",
       "is_open",
       "price_band"
     FROM "Restaurant"
     WHERE ${whereClause}
     ORDER BY "rating" DESC, "id" ASC`,
    values,
  );

  // 5. Prepare compatible dish conditions.
  const restaurantIds = restaurantResult.rows.map(
    (restaurant) => restaurant.id,
  );

  const dishConditions: string[] = [`"restaurant_id" = ANY($1::text[])`];

  const dishValues: string[][] = [restaurantIds];

  // Enforce the user's dietary restrictions.
  switch (profile.diet) {
    case "veg":
      dishConditions.push(`"veg_type" = 'veg'`);
      break;

    case "jain":
      dishConditions.push(`"veg_type" = 'veg'`);
      dishConditions.push(`"jain_friendly" = true`);
      break;

    case "eggetarian":
      dishConditions.push(`"veg_type" IN ('veg', 'egg')`);
      break;

    case "nonveg":
      dishConditions.push(`"veg_type" IN ('veg', 'egg', 'nonveg')`);
      break;

    default:
      throw new AppError("Invalid user dietary profile", 400);
  }

  // Exclude dishes containing restricted allergens.
  if (profile.allergens.length > 0) {
    dishValues.push(profile.allergens);

    dishConditions.push(`NOT ("allergens" && $${dishValues.length}::text[])`);
  }

  // 6. Retrieve fastest compatible preparation time
  // for each matching restaurant.
  const preparationMap = new Map<string, number>();

  if (restaurantIds.length > 0) {
    const preparationResult = await pool.query<RestaurantPreparation>(
      `SELECT
           "restaurant_id",
           MIN("prep_minutes") AS min_prep_minutes
         FROM "Dish"
         WHERE ${dishConditions.join(" AND ")}
         GROUP BY "restaurant_id"`,
      dishValues,
    );

    for (const row of preparationResult.rows) {
      preparationMap.set(row.restaurant_id, row.min_prep_minutes);
    }
  }

  // Use a single timestamp for consistent availability
  // calculations across the entire search request.
  const now = new Date();

  // 7. Calculate availability, distance, ETA and ranking.
  const restaurantsWithRanking = restaurantResult.rows.map((restaurant) => {
    // Determine effective restaurant availability.
    const availability = checkRestaurantAvailability(
      restaurant,
      RESTAURANT_AVAILABILITY_MODE,
      now,
    );

    const distanceKm = activeLocation
      ? getRestaurantDistance(activeLocation, restaurant.lat, restaurant.lng)
      : null;

    const minPreparationMinutes = preparationMap.get(restaurant.id) ?? null;

    const hasCompatibleDishes = minPreparationMinutes !== null;

    // Unavailable restaurants and restaurants without
    // compatible dishes must not receive a delivery ETA.
    const deliveryETA =
      availability.isAvailable &&
      distanceKm !== null &&
      minPreparationMinutes !== null
        ? calculateDeliveryETA(distanceKm, minPreparationMinutes)
        : null;

    const estimatedMinutes = deliveryETA?.estimatedMinutes ?? null;

    // Calculate restaurant affordability.
    const affordabilityScore = calculateRestaurantAffordability(
      restaurant.price_band,
    );

    // Recommend only available restaurants
    // with compatible dishes.
    const recommendationScore =
      availability.isAvailable && hasCompatibleDishes
        ? calculateRecommendationScore({
            rating: restaurant.rating,
            affordabilityScore,
            distanceKm,
            estimatedMinutes,
          })
        : null;

    return {
      ...restaurant,
      availability,
      distanceKm,
      hasCompatibleDishes,
      minPreparationMinutes,
      estimatedMinutes,
      deliveryETA,
      recommendationScore,
    };
  });

  // 8. Apply availability, distance and ETA filters.
  const maxDistanceKm = input.maxDistanceKm;
  const maxEtaMinutes = input.maxEtaMinutes;

  const filteredRestaurants = restaurantsWithRanking.filter((restaurant) => {
    // Enforce effective restaurant availability.
    if (input.openOnly && !restaurant.availability.isAvailable) {
      return false;
    }

    // Maximum distance filter.
    if (
      maxDistanceKm !== undefined &&
      (restaurant.distanceKm === null || restaurant.distanceKm > maxDistanceKm)
    ) {
      return false;
    }

    // Maximum delivery ETA filter.
    if (
      maxEtaMinutes !== undefined &&
      (restaurant.estimatedMinutes === null ||
        restaurant.estimatedMinutes > maxEtaMinutes)
    ) {
      return false;
    }

    // Recommended results must be available
    // and compatible with the user's profile.
    if (
      input.sortBy === "recommended" &&
      (!restaurant.availability.isAvailable || !restaurant.hasCompatibleDishes)
    ) {
      return false;
    }

    return true;
  });

  // 9. Apply the selected ranking mode.
  const sortedRestaurants = filteredRestaurants.sort((a, b) => {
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
        comparison = a.price_band - b.price_band;
        break;

      case "price_high":
        comparison = b.price_band - a.price_band;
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

    // Return the primary ranking comparison.
    if (comparison !== 0) {
      return comparison;
    }

    // Tie-breaker 1: Higher restaurant rating.
    const ratingDifference = b.rating - a.rating;

    if (ratingDifference !== 0) {
      return ratingDifference;
    }

    // Tie-breaker 2: Restaurant ID.
    return a.id.localeCompare(b.id);
  });

  // 10. Calculate pagination after filtering and ranking.
  const total = sortedRestaurants.length;

  const offset = (input.page - 1) * input.limit;

  const paginatedRestaurants = sortedRestaurants
    .slice(offset, offset + input.limit)
    .map((restaurant) => ({
      ...restaurant,

      distanceKm:
        restaurant.distanceKm !== null
          ? Number(restaurant.distanceKm.toFixed(2))
          : null,
    }));

  // 11. Return restaurants and applied filters.
  return {
    restaurants: paginatedRestaurants,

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
      query: input.query ?? null,
      cuisine: input.cuisine ?? null,
      minRating: input.minRating ?? null,
      priceBand: input.priceBand ?? null,
      openOnly: input.openOnly,
      availabilityMode: RESTAURANT_AVAILABILITY_MODE,
    },
  };
}

// Retrieve a restaurant by its unique ID.
export async function getRestaurantById(restaurantId: string) {
  const result = await pool.query<Restaurant>(
    `SELECT
       "id",
       "name",
       "city",
       "cuisine",
       "description",
       "lat",
       "lng",
       "rating",
       "open_hours",
       "is_open",
       "price_band"
     FROM "Restaurant"
     WHERE "id" = $1`,
    [restaurantId],
  );

  const restaurant = result.rows[0];

  if (!restaurant) {
    throw new AppError("Restaurant not found", 404);
  }

  // Include effective availability in restaurant details.
  const availability = checkRestaurantAvailability(
    restaurant,
    RESTAURANT_AVAILABILITY_MODE,
  );

  return {
    ...restaurant,
    availability,
  };
}

// Retrieve the menu of a specific restaurant.
export async function getRestaurantMenu(
  restaurantId: string,
  input: RestaurantMenuInput,
) {
  // Verify that the restaurant exists.
  // Restaurant details now include availability.
  const restaurant = await getRestaurantById(restaurantId);

  // Count all dishes belonging to this restaurant.
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total
     FROM "Dish"
     WHERE "restaurant_id" = $1`,
    [restaurantId],
  );

  const total = Number(countResult.rows[0]?.total ?? 0);

  // Calculate pagination offset.
  const offset = (input.page - 1) * input.limit;

  // Retrieve dishes from the database.
  const dishResult = await pool.query<Dish>(
    `SELECT
       "id",
       "restaurant_id",
       "name",
       "veg_type",
       "jain_friendly",
       "spice_level",
       "allergens",
       "price",
       "prep_minutes",
       "rating"
     FROM "Dish"
     WHERE "restaurant_id" = $1
     ORDER BY "id" ASC
     LIMIT $2
     OFFSET $3`,
    [restaurantId, input.limit, offset],
  );

  // Return restaurant, dishes and pagination.
  return {
    restaurant,
    dishes: dishResult.rows,

    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
      hasNextPage: input.page * input.limit < total,
      hasPreviousPage: input.page > 1,
    },
  };
}
