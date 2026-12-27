import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerGetMenuTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "get_menu",
    {
      title: "Get Personalized Restaurant Menu",

      description: [
        "Retrieve compatible dishes from a restaurant.",
        "Requires a restaurant ID obtained from search_restaurants.",
        "Automatically excludes incompatible dietary and allergen items.",
        "Supports price and spice filters.",
      ].join(" "),

      inputSchema: {
        restaurantId: z.string().regex(/^R\d{3}$/),

        query: z.string().trim().min(1).max(100).optional(),

        minPrice: z.number().int().min(0).max(100000).optional(),

        maxPrice: z.number().int().min(0).max(100000).optional(),

        minSpiceLevel: z.number().int().min(0).max(5).optional(),

        maxSpiceLevel: z.number().int().min(0).max(5).optional(),

        page: z.number().int().min(1).max(10000).default(1),

        limit: z.number().int().min(1).max(50).default(25),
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
        const restaurant = await client.get<{
          id: string;
          name: string;
          city: string;
          cuisine: string;
          rating: number;
          availability: unknown;
        }>(`/restaurants/${input.restaurantId}`);

        const result = await client.get<{
          dishes: Record<string, unknown>[];
          pagination: unknown;
        }>("/dishes/search", {
          restaurantId: input.restaurantId,
          city: restaurant.city,
          query: input.query,
          minPrice: input.minPrice,
          maxPrice: input.maxPrice,
          minSpiceLevel: input.minSpiceLevel,
          maxSpiceLevel: input.maxSpiceLevel,
          page: input.page,
          limit: input.limit,
          openOnly: true,
          sortBy: "recommended",
        });

        return toolSuccess({
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
            city: restaurant.city,
            cuisine: restaurant.cuisine,
            rating: restaurant.rating,
            availability: restaurant.availability,
          },
          dishes: result.dishes,
          pagination: result.pagination,
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
