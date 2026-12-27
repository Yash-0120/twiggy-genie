import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { CommerceApiError } from "../utils/commerce-error.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerAddToCartTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "add_to_cart",
    {
      title: "Manage Shopping Cart",

      description: [
        "Add, update or remove dishes in the user's cart.",
        "Use add to increase the existing quantity.",
        "Use update to set an exact quantity.",
        "Use remove to remove a dish completely.",
        "Use clear only when the user explicitly requests an empty cart.",
        "Dietary and allergen restrictions are enforced by the backend.",
        "Only one restaurant is allowed per personal cart.",
        "This tool does not place an order.",
      ].join(" "),

      inputSchema: {
        action: z.enum(["add", "update", "remove", "clear"]).default("add"),

        dishId: z
          .string()
          .regex(/^D\d{4}$/)
          .optional(),

        quantity: z.number().int().min(1).max(20).optional(),
      },

      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
    },

    async (input) => {
      try {
        const { action, dishId, quantity } = input;

        if (action === "clear") {
          if (dishId !== undefined || quantity !== undefined) {
            throw new CommerceApiError(
              "Clear action does not accept dishId or quantity",
              400,
              "INVALID_CART_ACTION",
            );
          }

          const cart = await client.delete<unknown>("/cart");

          return toolSuccess({
            action: "clear",
            message: "Cart cleared successfully",
            cart,
          });
        }

        if (!dishId) {
          throw new CommerceApiError(
            "A valid dish ID is required",
            400,
            "DISH_ID_REQUIRED",
          );
        }

        switch (action) {
          case "add": {
            const cart = await client.post<unknown>("/cart/items", {
              dishId,
              quantity: quantity ?? 1,
            });

            return toolSuccess({
              action: "add",
              message: "Dish added to cart",
              cart,
            });
          }

          case "update": {
            if (quantity === undefined) {
              throw new CommerceApiError(
                "Quantity is required for update",
                400,
                "QUANTITY_REQUIRED",
              );
            }

            const cart = await client.patch<unknown>(`/cart/items/${dishId}`, {
              quantity,
            });

            return toolSuccess({
              action: "update",
              message: "Cart quantity updated",
              cart,
            });
          }

          case "remove": {
            if (quantity !== undefined) {
              throw new CommerceApiError(
                "Remove action does not accept quantity",
                400,
                "INVALID_CART_ACTION",
              );
            }

            const cart = await client.delete<unknown>(`/cart/items/${dishId}`);

            return toolSuccess({
              action: "remove",
              message: "Dish removed from cart",
              cart,
            });
          }
        }
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

