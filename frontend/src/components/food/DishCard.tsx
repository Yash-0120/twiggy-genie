import {
  Utensils,
  Star,
  Clock,
  Flame,
  Plus,
  Leaf,
  Egg,
  AlertCircle,
  Loader2,
} from "lucide-react";

import type { GenieDishResult } from "../../types/food-result.types";

import { formatCurrency } from "../../utils/format";

// ==========================================
// DISH CARD PROPS
// ==========================================

interface DishCardProps {
  dish: GenieDishResult;

  onAddToCart?: (dishId: string) => void;

  isAdding?: boolean;

  isDisabled?: boolean;
}

// ==========================================
// FOOD LABEL HELPERS
// ==========================================

function getDietLabel(dish: GenieDishResult) {
  if (dish.jain_friendly && dish.veg_type === "veg") {
    return "Jain friendly";
  }

  switch (dish.veg_type) {
    case "veg":
      return "Vegetarian";

    case "egg":
      return "Contains egg";

    case "nonveg":
      return "Non-vegetarian";

    default:
      return "Diet information unavailable";
  }
}

function formatAllergen(allergen: string) {
  return allergen
    .replaceAll("_", " ")
    .replace(/^\w/, (character) => character.toUpperCase());
}

// ==========================================
// DISH CARD
// ==========================================

export default function DishCard({
  dish,
  onAddToCart,
  isAdding = false,
  isDisabled = false,
}: DishCardProps) {
  const isAvailable = dish.availability.isAvailable;

  const isVegetarian = dish.veg_type === "veg";

  const spiceLevel = Math.max(0, Math.min(5, dish.spice_level));

  const isAddButtonDisabled =
    !isAvailable || isAdding || isDisabled || !onAddToCart;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-card transition-shadow hover:shadow-elevated">
      {/* Dish cover */}

      <div className="relative flex h-28 items-center justify-center bg-linear-to-br from-orange-50 to-amber-100">
        <Utensils size={46} strokeWidth={1.4} className="text-amber-600/70" />

        {/* Diet indicator */}

        <span
          className={`absolute left-3 top-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
            isVegetarian
              ? "bg-green-50 text-success"
              : dish.veg_type === "egg"
                ? "bg-amber-50 text-amber-700"
                : "bg-red-50 text-danger"
          }`}
        >
          {isVegetarian ? (
            <Leaf size={12} />
          ) : dish.veg_type === "egg" ? (
            <Egg size={12} />
          ) : (
            <Utensils size={12} />
          )}

          {getDietLabel(dish)}
        </span>

        {/* Rating */}

        <span className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold shadow-sm">
          <Star size={13} className="fill-amber-400 text-amber-400" />

          {dish.rating.toFixed(1)}
        </span>
      </div>

      {/* Dish details */}

      <div className="flex flex-1 flex-col p-4">
        <h3 className="wrap-break-word text-base font-semibold text-text-primary">
          {dish.name}
        </h3>

        <p className="mt-1 wrap-break-word text-xs text-text-secondary">
          {dish.restaurant_name}
        </p>

        <p className="mt-1 text-[11px] text-text-secondary">
          {dish.cuisine} · {dish.city}
        </p>

        {/* Delivery and spice information */}

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
          <span className="flex items-center gap-1">
            <Clock size={14} />

            {dish.estimatedMinutes !== null
              ? `${dish.estimatedMinutes} min`
              : "ETA unavailable"}
          </span>

          <span
            className="flex items-center gap-0.5"
            title={`Spice level ${spiceLevel} of 5`}
          >
            {Array.from({ length: 5 }, (_, index) => (
              <Flame
                key={index}
                size={13}
                className={
                  index < spiceLevel
                    ? "fill-orange-500 text-orange-500"
                    : "text-gray-300"
                }
              />
            ))}

            <span className="ml-1">{spiceLevel}/5</span>
          </span>
        </div>

        {/* Allergen information */}

        <div className="mt-4 rounded-lg bg-background p-2.5">
          {dish.allergens.length > 0 ? (
            <div className="flex items-start gap-1.5">
              <AlertCircle
                size={14}
                className="mt-0.5 shrink-0 text-amber-600"
              />

              <p className="wrap-break-word text-[11px] leading-relaxed text-text-secondary">
                Contains: {dish.allergens.map(formatAllergen).join(", ")}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-text-secondary">
              No allergens listed in the dataset.
            </p>
          )}
        </div>

        {/* Price and cart action */}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <div>
              <p className="text-lg font-bold text-text-primary">
                {formatCurrency(dish.price)}
              </p>

              <p className="text-[10px] text-text-secondary">
                Excludes delivery
              </p>
            </div>

            <button
              type="button"
              onClick={() => onAddToCart?.(dish.id)}
              disabled={isAddButtonDisabled}
              aria-busy={isAdding}
              aria-label={`Add ${dish.name} to cart`}
              title={
                !isAvailable
                  ? "Dish currently unavailable"
                  : isAdding
                    ? "Adding dish to cart"
                    : isDisabled
                      ? "Please wait for the current operation"
                      : !onAddToCart
                        ? "Cart action unavailable"
                        : "Add dish to cart"
              }
              className="flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
            >
              {isAdding ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Plus size={16} />
              )}

              {!isAvailable ? "Unavailable" : isAdding ? "Adding..." : "Add"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
