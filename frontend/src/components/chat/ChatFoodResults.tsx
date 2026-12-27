import { useState } from "react";

import { Utensils, Store, ChevronDown, ChevronUp } from "lucide-react";

import { useNavigate } from "react-router-dom";

import RestaurantCard from "../food/RestaurantCard";

import DishCard from "../food/DishCard";

import type { ChatFoodResults as ChatFoodResultsType } from "../../types/food-result.types";

interface ChatFoodResultsProps {
  results: ChatFoodResultsType;
}

const INITIAL_VISIBLE_RESULTS = 4;

export default function ChatFoodResults({ results }: ChatFoodResultsProps) {
  const navigate = useNavigate();

  const [showAllRestaurants, setShowAllRestaurants] = useState(false);

  const [showAllDishes, setShowAllDishes] = useState(false);

  const { restaurants, dishes } = results;

  if (restaurants.length === 0 && dishes.length === 0) {
    return null;
  }

  const visibleRestaurants = showAllRestaurants
    ? restaurants
    : restaurants.slice(0, INITIAL_VISIBLE_RESULTS);

  const visibleDishes = showAllDishes
    ? dishes
    : dishes.slice(0, INITIAL_VISIBLE_RESULTS);

  function handleViewMenu(restaurantId: string) {
    navigate(`/app/explore?restaurantId=${encodeURIComponent(restaurantId)}`);
  }

  return (
    <section
      className="mt-4 space-y-5 border-t border-border pt-4"
      aria-label="Food search results"
    >
      {/* Section heading */}

      <div>
        <div className="flex items-center gap-2">
          <Utensils size={18} className="text-primary" />

          <h3 className="font-semibold text-text-primary">
            Food search results
          </h3>
        </div>

        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          Results retrieved from Twiggy's food catalogue. These may include
          options beyond Genie's final recommendations.
        </p>
      </div>

      {/* Restaurant results */}

      {restaurants.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Store size={16} className="text-primary" />

              <h4 className="text-sm font-semibold">Restaurants</h4>
            </div>

            <span className="text-xs text-text-secondary">
              {restaurants.length} results
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                onViewMenu={handleViewMenu}
              />
            ))}
          </div>

          {restaurants.length > INITIAL_VISIBLE_RESULTS && (
            <button
              type="button"
              onClick={() => setShowAllRestaurants((current) => !current)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-medium text-primary transition hover:bg-primary-light"
            >
              {showAllRestaurants ? (
                <>
                  Show fewer restaurants
                  <ChevronUp size={16} />
                </>
              ) : (
                <>
                  Show all {restaurants.length} restaurants
                  <ChevronDown size={16} />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Dish results */}

      {dishes.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Utensils size={16} className="text-primary" />

              <h4 className="text-sm font-semibold">Dishes</h4>
            </div>

            <span className="text-xs text-text-secondary">
              {dishes.length} results
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleDishes.map((dish) => (
              <DishCard key={dish.id} dish={dish} />
            ))}
          </div>

          {dishes.length > INITIAL_VISIBLE_RESULTS && (
            <button
              type="button"
              onClick={() => setShowAllDishes((current) => !current)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-sm font-medium text-primary transition hover:bg-primary-light"
            >
              {showAllDishes ? (
                <>
                  Show fewer dishes
                  <ChevronUp size={16} />
                </>
              ) : (
                <>
                  Show all {dishes.length} dishes
                  <ChevronDown size={16} />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Food safety information */}

      <p className="text-xs leading-relaxed text-text-secondary">
        Prices exclude delivery charges. Availability and dietary compatibility
        are checked again before adding items or placing an order.
      </p>
    </section>
  );
}
