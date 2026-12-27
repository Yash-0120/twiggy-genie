import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerSearchRestaurantsTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "search_restaurants",
    {
      title: "Search Restaurants and Food",

      description: [
        "Search restaurants or dishes for the authenticated user.",
        "Use dish mode for food names, price limits or spice preferences.",
        "Use restaurant mode for restaurant names and price bands.",
        "Diet and allergen restrictions are enforced by the backend.",
        "Delivery estimates require a saved delivery address.",
      ].join(" "),

      inputSchema: {
        mode: z.enum(["restaurants", "dishes"]).default("restaurants"),

        query: z.string().trim().min(1).max(100).optional(),

        city: z
          .enum([
            "Bengaluru",
            "Mumbai",
            "Delhi",
            "Hyderabad",
            "Chennai",
            "Pune",
          ])
          .optional(),

        cuisine: z.string().trim().min(1).max(100).optional(),

        addressId: z.number().int().positive().optional(),

        minRating: z.number().min(0).max(5).optional(),

        priceBand: z.number().int().min(1).max(4).optional(),

        minPrice: z.number().int().min(0).max(100000).optional(),

        maxPrice: z.number().int().min(0).max(100000).optional(),

        minSpiceLevel: z.number().int().min(0).max(5).optional(),

        maxSpiceLevel: z.number().int().min(0).max(5).optional(),

        maxDistanceKm: z.number().min(0.1).max(100).optional(),

        maxEtaMinutes: z.number().int().min(1).max(180).optional(),

        sortBy: z
          .enum([
            "recommended",
            "rating",
            "price_low",
            "price_high",
            "nearest",
            "fastest",
          ])
          .default("recommended"),

        page: z.number().int().min(1).max(10000).default(1),

        limit: z.number().int().min(1).max(50).default(10),
      },

      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },

    async (input) => {
      try {
        const commonFilters = {
          query: input.query,
          city: input.city,
          cuisine: input.cuisine,
          addressId: input.addressId,
          minRating: input.minRating,
          maxDistanceKm: input.maxDistanceKm,
          maxEtaMinutes: input.maxEtaMinutes,
          sortBy: input.sortBy,
          page: input.page,
          limit: input.limit,
          openOnly: true,
        };

        const useDishSearch =
          input.mode === "dishes" ||
          input.minPrice !== undefined ||
          input.maxPrice !== undefined ||
          input.minSpiceLevel !== undefined ||
          input.maxSpiceLevel !== undefined;

        if (useDishSearch) {
          if (input.priceBand !== undefined) {
            return toolError(new Error("Incompatible search filters"));
          }

          const result = await client.get<{
            dishes: Record<string, unknown>[];
            pagination: unknown;
          }>("/dishes/search", {
            ...commonFilters,
            minPrice: input.minPrice,
            maxPrice: input.maxPrice,
            minSpiceLevel: input.minSpiceLevel,
            maxSpiceLevel: input.maxSpiceLevel,
          });

          return toolSuccess({
            mode: "dishes",
            dishes: result.dishes,
            pagination: result.pagination,
          });
        }

        const result = await client.get<{
          restaurants: Record<string, unknown>[];
          pagination: unknown;
        }>("/restaurants/search", {
          ...commonFilters,
          priceBand: input.priceBand,
        });

        const safeRestaurants = result.restaurants.map((restaurant) => {
          const { description: _description, ...safeRestaurant } = restaurant;

          return safeRestaurant;
        });

        return toolSuccess({
          mode: "restaurants",
          restaurants: safeRestaurants,
          pagination: result.pagination,
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
