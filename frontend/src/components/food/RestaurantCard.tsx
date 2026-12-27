import { Store, Star, Clock, MapPin, ArrowRight, Utensils } from "lucide-react";

import type { GenieRestaurantResult } from "../../types/food-result.types";

interface RestaurantCardProps {
  restaurant: GenieRestaurantResult;
  onViewMenu: (restaurantId: string) => void;
}

export default function RestaurantCard({
  restaurant,
  onViewMenu,
}: RestaurantCardProps) {
  const isAvailable = restaurant.availability.isAvailable;

  const priceBand = Math.min(4, Math.max(1, restaurant.price_band));

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-card transition-shadow hover:shadow-elevated">
      {/* Restaurant cover */}
      <div className="relative flex h-32 items-center justify-center bg-linear-to-br from-green-50 to-emerald-100">
        <Store size={52} strokeWidth={1.4} className="text-primary/70" />

        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-medium ${
            isAvailable ? "bg-white text-success" : "bg-red-50 text-danger"
          }`}
        >
          {isAvailable ? "Available" : "Unavailable"}
        </span>

        <span className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold shadow-sm">
          <Star size={13} className="fill-amber-400 text-amber-400" />

          {restaurant.rating.toFixed(1)}
        </span>
      </div>

      {/* Restaurant details */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="wrap-break-word text-base font-semibold text-text-primary">
          {restaurant.name}
        </h3>

        <p className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary">
          <Utensils size={13} />
          {restaurant.cuisine} · {restaurant.city}
        </p>

        {/* Delivery information */}
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
          <span className="flex items-center gap-1">
            <Clock size={15} />

            {restaurant.estimatedMinutes !== null
              ? `${restaurant.estimatedMinutes} min`
              : "ETA unavailable"}
          </span>

          {restaurant.distanceKm !== null && (
            <span className="flex items-center gap-1">
              <MapPin size={15} />
              {restaurant.distanceKm.toFixed(1)} km
            </span>
          )}

          <span
            title={`Price band ${priceBand} of 4`}
            className="font-semibold text-primary"
          >
            {"₹".repeat(priceBand)}
          </span>
        </div>

        {/* Dietary compatibility */}
        <div className="mt-4">
          <span
            className={`inline-flex rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
              restaurant.hasCompatibleDishes
                ? "bg-primary-light text-primary-dark"
                : "bg-gray-100 text-text-secondary"
            }`}
          >
            {restaurant.hasCompatibleDishes
              ? "Matches your food preferences"
              : "No compatible dishes found"}
          </span>
        </div>

        {/* Menu action */}
        <div className="mt-auto pt-4">
          <button
            type="button"
            onClick={() => onViewMenu(restaurant.id)}
            disabled={!isAvailable || !restaurant.hasCompatibleDishes}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:border-border disabled:bg-gray-50 disabled:text-gray-400"
          >
            View menu
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}
