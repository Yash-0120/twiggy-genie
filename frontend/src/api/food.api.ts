import { apiClient } from "./client";

import type { ApiResponse } from "../types/api.types";

import type {
  RestaurantSearchParams,
  RestaurantSearchResponse,
  DishSearchParams,
  DishSearchResponse,
} from "../types/food.types";

interface FoodRequestOptions {
  signal?: AbortSignal;
}

async function searchRestaurants(
  params: RestaurantSearchParams = {},
  options: FoodRequestOptions = {},
): Promise<RestaurantSearchResponse> {
  const response = await apiClient.get<ApiResponse<RestaurantSearchResponse>>(
    "/restaurants/search",
    {
      params: {
        page: 1,
        limit: 12,
        sortBy: "recommended",
        openOnly: true,
        ...params,
      },

      signal: options.signal,
    },
  );

  return response.data.data;
}

async function searchDishes(
  params: DishSearchParams = {},
  options: FoodRequestOptions = {},
): Promise<DishSearchResponse> {
  const response = await apiClient.get<ApiResponse<DishSearchResponse>>(
    "/dishes/search",
    {
      params: {
        page: 1,
        limit: 12,
        sortBy: "recommended",
        openOnly: true,
        ...params,
      },

      signal: options.signal,
    },
  );

  return response.data.data;
}

async function getRestaurantMenu(
  restaurantId: string,
  params: Omit<DishSearchParams, "restaurantId"> = {},
  options: FoodRequestOptions = {},
): Promise<DishSearchResponse> {
  return searchDishes(
    {
      ...params,
      restaurantId,
    },
    options,
  );
}

export const foodApi = {
  searchRestaurants,
  searchDishes,
  getRestaurantMenu,
};
