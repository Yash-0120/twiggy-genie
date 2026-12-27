import { useEffect, useState } from "react";

import { useAddToCart } from "../hooks/useAddToCart";

import { useSearchParams } from "react-router-dom";

import {
  Compass,
  ShieldCheck,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  SearchX,
  RefreshCw,
} from "lucide-react";

import { foodApi } from "../api/food.api";
import { getApiErrorMessage } from "../api/client";

import { useAuthStore } from "../store/auth.store";

import FoodFilters, {
  defaultFoodFilters,
} from "../components/food/FoodFilters";

import type { FoodFilterValues } from "../components/food/FoodFilters";

import RestaurantCard from "../components/food/RestaurantCard";
import DishCard from "../components/food/DishCard";
import FoodSkeleton from "../components/food/FoodSkeleton";

import type {
  ExploreMode,
  RestaurantSearchItem,
  DishSearchItem,
  FoodSearchParams,
} from "../types/food.types";

import type { Pagination } from "../types/api.types";

import { formatDiet } from "../utils/format";

// ==========================================
// EXPLORE PAGE
// ==========================================

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedRestaurantId = searchParams.get("restaurantId");

  const restaurantId =
    requestedRestaurantId && /^R\d{3}$/.test(requestedRestaurantId)
      ? requestedRestaurantId
      : null;

  const requestedMode = searchParams.get("mode");

  const mode: ExploreMode = restaurantId
    ? "dishes"
    : requestedMode === "restaurants"
      ? "restaurants"
      : "dishes";

  // Remount search workspace when navigation changes.
  // This resets pagination and filters automatically.

  return (
    <ExploreWorkspace
      key={`${mode}:${restaurantId ?? "all"}`}
      mode={mode}
      restaurantId={restaurantId}
      onModeChange={(nextMode) => {
        setSearchParams({
          mode: nextMode,
        });
      }}
      onViewMenu={(id) => {
        setSearchParams({
          restaurantId: id,
        });
      }}
    />
  );
}

// ==========================================
// EXPLORE WORKSPACE PROPS
// ==========================================

interface ExploreWorkspaceProps {
  mode: ExploreMode;

  restaurantId: string | null;

  onModeChange: (mode: ExploreMode) => void;

  onViewMenu: (restaurantId: string) => void;
}

// ==========================================
// EXPLORE WORKSPACE
// ==========================================

function ExploreWorkspace({
  mode,
  restaurantId,
  onModeChange,
  onViewMenu,
}: ExploreWorkspaceProps) {
  const profile = useAuthStore((state) => state.profile);
  const { handleAddToCart, isCartBusy, activeDishId, isMutating } =
    useAddToCart();

  const [filters, setFilters] = useState<FoodFilterValues>({
    ...defaultFoodFilters,
  });

  const [appliedFilters, setAppliedFilters] = useState<FoodFilterValues>({
    ...defaultFoodFilters,
  });

  const [restaurants, setRestaurants] = useState<RestaurantSearchItem[]>([]);

  const [dishes, setDishes] = useState<DishSearchItem[]>([]);

  const [restaurantName, setRestaurantName] = useState<string | null>(null);

  const [pagination, setPagination] = useState<Pagination | null>(null);

  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [refreshVersion, setRefreshVersion] = useState(0);

  // ==========================================
  // FETCH PERSONALIZED FOOD RESULTS
  // ==========================================

  useEffect(() => {
    const controller = new AbortController();

    let active = true;

    async function loadFood() {
      setIsLoading(true);

      setError(null);

      setRestaurants([]);

      setDishes([]);

      setPagination(null);

      const commonParams: FoodSearchParams = {
        page,

        limit: 12,

        openOnly: true,

        sortBy: appliedFilters.sortBy,

        ...(appliedFilters.query.trim()
          ? {
              query: appliedFilters.query.trim(),
            }
          : {}),

        ...(appliedFilters.cuisine
          ? {
              cuisine: appliedFilters.cuisine,
            }
          : {}),

        ...(appliedFilters.maxEtaMinutes
          ? {
              maxEtaMinutes: Number(appliedFilters.maxEtaMinutes),
            }
          : {}),
      };

      try {
        // ==========================================
        // RESTAURANT SEARCH
        // ==========================================

        if (mode === "restaurants") {
          const result = await foodApi.searchRestaurants(commonParams, {
            signal: controller.signal,
          });

          if (!active) return;

          setRestaurants(result.restaurants);

          setPagination(result.pagination);
        } else {
          // ==========================================
          // DISH SEARCH PARAMETERS
          // ==========================================

          const dishParams = {
            ...commonParams,

            ...(appliedFilters.maxPrice
              ? {
                  maxPrice: Number(appliedFilters.maxPrice),
                }
              : {}),

            ...(appliedFilters.minSpiceLevel
              ? {
                  minSpiceLevel: Number(appliedFilters.minSpiceLevel),
                }
              : {}),
          };

          // ==========================================
          // RESTAURANT MENU OR GENERAL DISH SEARCH
          // ==========================================

          const result = restaurantId
            ? await foodApi.getRestaurantMenu(
                restaurantId,

                dishParams,

                {
                  signal: controller.signal,
                },
              )
            : await foodApi.searchDishes(
                dishParams,

                {
                  signal: controller.signal,
                },
              );

          if (!active) return;

          setDishes(result.dishes);

          setPagination(result.pagination);

          // Retrieve restaurant name from actual
          // backend menu results.

          if (restaurantId && result.dishes.length > 0) {
            setRestaurantName(result.dishes[0].restaurant_name);
          }
        }
      } catch (requestError) {
        if (!active || controller.signal.aborted) {
          return;
        }

        setError(getApiErrorMessage(requestError));
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadFood();

    return () => {
      active = false;

      controller.abort();
    };
  }, [mode, appliedFilters, restaurantId, page, refreshVersion, profile]);

  // ==========================================
  // SEARCH AND FILTER HANDLERS
  // ==========================================

  function handleSearch() {
    setPage(1);

    setAppliedFilters({
      ...filters,
    });
  }

  function handleReset() {
    setFilters({
      ...defaultFoodFilters,
    });

    setAppliedFilters({
      ...defaultFoodFilters,
    });

    setPage(1);
  }

  function handleModeChange(nextMode: ExploreMode) {
    if (nextMode === mode && !restaurantId) {
      return;
    }

    onModeChange(nextMode);
  }

  function handleViewMenu(selectedRestaurantId: string) {
    const restaurant = restaurants.find(
      (item) => item.id === selectedRestaurantId,
    );

    if (!restaurant) return;

    onViewMenu(restaurant.id);
  }

  function handleBackToRestaurants() {
    onModeChange("restaurants");
  }

  function handleRefresh() {
    setRefreshVersion((previous) => previous + 1);
  }

  const resultCount =
    mode === "restaurants" ? restaurants.length : dishes.length;

  // ==========================================
  // EXPLORE PAGE UI
  // ==========================================

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Page heading */}

      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary">
          <Compass size={25} />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-text-primary">Explore food</h1>

          <p className="mt-1 text-sm text-text-secondary">
            Discover restaurants and meals matching your preferences.
          </p>
        </div>
      </div>

      {/* Personalized food preferences */}

      {profile && (
        <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-primary-light p-4">
          <ShieldCheck size={21} className="shrink-0 text-primary" />

          <div>
            <p className="text-sm font-semibold text-primary-dark">
              Personalized for you
            </p>

            <p className="mt-1 text-xs leading-relaxed text-primary-dark">
              {profile.city} · {formatDiet(profile.diet)}
              {profile.allergens.length > 0
                ? ` · Avoiding ${profile.allergens
                    .map((item) => item.replaceAll("_", " "))
                    .join(", ")}`
                : " · No allergens specified"}
            </p>

            <p className="mt-1 text-[11px] text-primary-dark">
              Results use recorded dietary and allergen information.
            </p>
          </div>
        </div>
      )}

      {/* Selected restaurant */}

      {restaurantId && (
        <div className="rounded-2xl border border-border bg-white p-4 shadow-card">
          <button
            type="button"
            onClick={handleBackToRestaurants}
            className="flex items-center gap-2 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft size={15} />
            Back to restaurants
          </button>

          <h2 className="mt-3 text-xl font-semibold">
            {restaurantName ?? `Restaurant ${restaurantId}`}
          </h2>

          <p className="mt-1 text-xs text-text-secondary">
            Personalized restaurant menu
          </p>
        </div>
      )}

      {/* Search and filters */}

      <FoodFilters
        mode={mode}
        filters={filters}
        onModeChange={handleModeChange}
        onChange={setFilters}
        onSearch={handleSearch}
        onReset={handleReset}
        isLoading={isLoading}
      />

      {/* Results heading */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {restaurantId
              ? "Compatible menu items"
              : mode === "restaurants"
                ? "Restaurants"
                : "Discover dishes"}
          </h2>

          {pagination && !isLoading && (
            <p className="mt-1 text-xs text-text-secondary">
              {pagination.total} results found
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium text-text-secondary hover:text-primary disabled:opacity-50"
        >
          <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Loading state */}

      {isLoading && <FoodSkeleton count={6} />}

      {/* Error state */}

      {!isLoading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center"
        >
          <AlertCircle size={32} className="mx-auto text-danger" />

          <h3 className="mt-3 font-semibold text-danger">
            Unable to load food
          </h3>

          <p className="mt-2 text-sm text-danger">{error}</p>

          <button
            type="button"
            onClick={handleRefresh}
            className="mt-4 rounded-xl bg-white px-4 py-2 text-sm font-medium text-danger"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty results */}

      {!isLoading && !error && resultCount === 0 && (
        <div className="rounded-2xl border border-border bg-white px-6 py-12 text-center">
          <SearchX size={42} className="mx-auto text-gray-400" />

          <h3 className="mt-4 font-semibold">No matching results</h3>

          <p className="mx-auto mt-2 max-w-sm text-sm text-text-secondary">
            Try changing your search, cuisine, price or delivery-time filters.
            Your dietary restrictions remain active.
          </p>

          <button
            type="button"
            onClick={handleReset}
            className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-dark"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Restaurant cards */}

      {!isLoading && !error && mode === "restaurants" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {restaurants.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              onViewMenu={handleViewMenu}
            />
          ))}
        </div>
      )}

      {/* Dish cards */}

      {!isLoading && !error && mode === "dishes" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {dishes.map((dish) => (
            <DishCard
              key={dish.id}
              dish={dish}
              onAddToCart={handleAddToCart}
              isDisabled={isCartBusy}
              isAdding={isMutating && activeDishId === dish.id}
            />
          ))}
        </div>
      )}

      {/* Pagination */}

      {!isLoading && !error && pagination && pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-4">
          <button
            type="button"
            disabled={!pagination.hasPreviousPage}
            onClick={() => setPage((previous) => Math.max(1, previous - 1))}
            className="flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-background disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <span className="text-xs text-text-secondary">
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage((previous) => previous + 1)}
            className="flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-background disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
