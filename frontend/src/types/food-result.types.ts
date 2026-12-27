import type { RestaurantSearchItem, DishSearchItem } from "./food.types";

export type GenieRestaurantResult = Pick<
  RestaurantSearchItem,
  | "id"
  | "name"
  | "city"
  | "cuisine"
  | "rating"
  | "price_band"
  | "distanceKm"
  | "estimatedMinutes"
  | "hasCompatibleDishes"
> & {
  availability: {
    isAvailable: boolean;
  };
};

export type GenieDishResult = Pick<
  DishSearchItem,
  | "id"
  | "restaurant_id"
  | "name"
  | "restaurant_name"
  | "city"
  | "cuisine"
  | "veg_type"
  | "jain_friendly"
  | "spice_level"
  | "allergens"
  | "price"
  | "rating"
  | "prep_minutes"
  | "distanceKm"
  | "estimatedMinutes"
  | "withinBudget"
> & {
  availability: {
    isAvailable: boolean;
  };
};

export interface GenieFoodResults {
  source: "search_restaurants" | "get_menu";

  restaurants: GenieRestaurantResult[];

  dishes: GenieDishResult[];
}

export interface ChatFoodResults {
  restaurants: GenieRestaurantResult[];

  dishes: GenieDishResult[];
}
