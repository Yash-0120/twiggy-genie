import type { City, Diet, Allergen } from "./auth.types";

import type { Pagination } from "./api.types";

export type VegType = "veg" | "egg" | "nonveg";

export type FoodSortBy =
  | "recommended"
  | "rating"
  | "price_low"
  | "price_high"
  | "nearest"
  | "fastest";

export type AvailabilityMode = "dataset" | "realtime";

export interface FoodAvailability {
  datasetOpen: boolean;
  withinOperatingHours: boolean;
  openingHours: string;
  currentTimeIST: string;
  mode: AvailabilityMode;
  isAvailable: boolean;
  reason: string;
}

export interface DeliveryETA {
  distanceKm: number;
  estimatedRoadDistanceKm: number;
  preparationMinutes: number;
  travelMinutes: number;
  pickupMinutes: number;
  estimatedMinutes: number;
}

export interface Restaurant {
  id: string;
  name: string;
  city: City;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RestaurantSearchItem extends Restaurant {
  availability: FoodAvailability;
  distanceKm: number | null;
  hasCompatibleDishes: boolean;
  minPreparationMinutes: number | null;
  estimatedMinutes: number | null;
  deliveryETA: DeliveryETA | null;
  recommendationScore: number;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: Allergen[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface DishSearchItem extends Dish {
  restaurant_name: string;
  city: City;
  cuisine: string;
  restaurant_rating: number;
  is_open: boolean;
  open_hours: string;
  lat: number;
  lng: number;
  availability: FoodAvailability;
  distanceKm: number | null;
  estimatedMinutes: number | null;
  deliveryETA: DeliveryETA | null;
  withinBudget: boolean;
  recommendationScore: number;
}

export interface FoodSearchParams {
  query?: string;
  city?: City;
  cuisine?: string;
  addressId?: number;
  minRating?: number;
  maxDistanceKm?: number;
  maxEtaMinutes?: number;
  sortBy?: FoodSortBy;
  openOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface RestaurantSearchParams extends FoodSearchParams {
  priceBand?: number;
}

export interface DishSearchParams extends FoodSearchParams {
  restaurantId?: string;
  minPrice?: number;
  maxPrice?: number;
  minSpiceLevel?: number;
  maxSpiceLevel?: number;
}

export interface FoodSearchFilters {
  city: City;
  addressId: number | null;
  maxDistanceKm: number | null;
  maxEtaMinutes: number | null;
  sortBy: FoodSortBy;
  diet: Diet;
  allergens: Allergen[];
  query: string | null;
  cuisine: string | null;
  minRating: number | null;
  openOnly: boolean;
  availabilityMode: AvailabilityMode;
}

export interface RestaurantSearchFilters extends FoodSearchFilters {
  priceBand: number | null;
}

export interface DishSearchFilters extends FoodSearchFilters {
  defaultBudget: number;
  rankingBudget: number;
  restaurantId: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  minSpiceLevel: number | null;
  maxSpiceLevel: number | null;
}

export interface RestaurantSearchResponse {
  restaurants: RestaurantSearchItem[];
  pagination: Pagination;
  filters: RestaurantSearchFilters;
}

export interface DishSearchResponse {
  dishes: DishSearchItem[];
  pagination: Pagination;
  filters: DishSearchFilters;
}

export type ExploreMode = "restaurants" | "dishes";
