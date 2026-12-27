import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Store,
  Utensils,
} from "lucide-react";

import type { FormEvent } from "react";

import type { ExploreMode, FoodSortBy } from "../../types/food.types";

export interface FoodFilterValues {
  query: string;
  cuisine: string;
  maxPrice: string;
  minSpiceLevel: string;
  maxEtaMinutes: string;
  sortBy: FoodSortBy;
}

export const defaultFoodFilters: FoodFilterValues = {
  query: "",
  cuisine: "",
  maxPrice: "",
  minSpiceLevel: "",
  maxEtaMinutes: "",
  sortBy: "recommended",
};

interface FoodFiltersProps {
  mode: ExploreMode;
  filters: FoodFilterValues;
  onModeChange: (mode: ExploreMode) => void;
  onChange: (filters: FoodFilterValues) => void;
  onSearch: () => void;
  onReset: () => void;
  isLoading?: boolean;
}

const cuisines = [
  "North Indian",
  "South Indian",
  "Chinese",
  "Italian",
  "Desserts",
];

const selectClass =
  "w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary";

export default function FoodFilters({
  mode,
  filters,
  onModeChange,
  onChange,
  onSearch,
  onReset,
  isLoading = false,
}: FoodFiltersProps) {
  function updateFilter<K extends keyof FoodFilterValues>(
    key: K,
    value: FoodFilterValues[K],
  ) {
    onChange({
      ...filters,
      [key]: value,
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isLoading) {
      onSearch();
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-white p-4 shadow-card sm:p-5">
      {/* Discovery mode */}
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onModeChange("dishes")}
          aria-pressed={mode === "dishes"}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
            mode === "dishes"
              ? "bg-primary text-white"
              : "bg-background text-text-secondary hover:bg-primary-light"
          }`}
        >
          <Utensils size={17} />
          Dishes
        </button>

        <button
          type="button"
          onClick={() => onModeChange("restaurants")}
          aria-pressed={mode === "restaurants"}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
            mode === "restaurants"
              ? "bg-primary text-white"
              : "bg-background text-text-secondary hover:bg-primary-light"
          }`}
        >
          <Store size={17} />
          Restaurants
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Search bar */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border px-4 focus-within:border-primary">
            <Search size={20} className="shrink-0 text-text-secondary" />

            <input
              type="search"
              value={filters.query}
              onChange={(event) => updateFilter("query", event.target.value)}
              placeholder={
                mode === "dishes" ? "Search dishes..." : "Search restaurants..."
              }
              aria-label="Search food"
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="rounded-xl bg-primary px-6 py-3 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-50"
          >
            {isLoading ? "Searching..." : "Search"}
          </button>
        </div>

        {/* Filter heading */}
        <div className="mb-3 mt-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={17} className="text-primary" />

            <h3 className="text-sm font-semibold">Filters</h3>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <RotateCcw size={14} />
            Reset filters
          </button>
        </div>

        {/* Filter controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {/* Cuisine */}
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-text-secondary">
              Cuisine
            </span>

            <select
              value={filters.cuisine}
              onChange={(event) => updateFilter("cuisine", event.target.value)}
              className={selectClass}
            >
              <option value="">All cuisines</option>

              {cuisines.map((cuisine) => (
                <option key={cuisine} value={cuisine}>
                  {cuisine}
                </option>
              ))}
            </select>
          </label>

          {/* Maximum dish price */}
          {mode === "dishes" && (
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-text-secondary">
                Maximum dish price
              </span>

              <select
                value={filters.maxPrice}
                onChange={(event) =>
                  updateFilter("maxPrice", event.target.value)
                }
                className={selectClass}
              >
                <option value="">Any price</option>
                <option value="150">Up to ₹150</option>
                <option value="200">Up to ₹200</option>
                <option value="300">Up to ₹300</option>
                <option value="500">Up to ₹500</option>
                <option value="1000">Up to ₹1,000</option>
              </select>
            </label>
          )}

          {/* Spice level */}
          {mode === "dishes" && (
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-text-secondary">
                Minimum spice level
              </span>

              <select
                value={filters.minSpiceLevel}
                onChange={(event) =>
                  updateFilter("minSpiceLevel", event.target.value)
                }
                className={selectClass}
              >
                <option value="">Any spice level</option>
                <option value="2">Moderate — 2+</option>
                <option value="3">Spicy — 3+</option>
                <option value="4">Very spicy — 4+</option>
                <option value="5">Extra spicy — 5</option>
              </select>
            </label>
          )}

          {/* Delivery time */}
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-text-secondary">
              Maximum delivery time
            </span>

            <select
              value={filters.maxEtaMinutes}
              onChange={(event) =>
                updateFilter("maxEtaMinutes", event.target.value)
              }
              className={selectClass}
            >
              <option value="">Any delivery time</option>
              <option value="20">Within 20 minutes</option>
              <option value="30">Within 30 minutes</option>
              <option value="45">Within 45 minutes</option>
              <option value="60">Within 60 minutes</option>
              <option value="90">Within 90 minutes</option>
            </select>
          </label>

          {/* Sorting */}
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-text-secondary">
              Sort by
            </span>

            <select
              value={filters.sortBy}
              onChange={(event) =>
                updateFilter("sortBy", event.target.value as FoodSortBy)
              }
              className={selectClass}
            >
              <option value="recommended">Recommended</option>

              <option value="rating">Highest rated</option>

              <option value="price_low">Price: Low to high</option>

              <option value="price_high">Price: High to low</option>

              <option value="fastest">Fastest delivery</option>

              <option value="nearest">Nearest first</option>
            </select>
          </label>
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-text-secondary">
          Your dietary preferences and recorded allergen restrictions are
          automatically applied to compatible dish results. Dish prices exclude
          delivery charges.
        </p>
      </form>
    </section>
  );
}
