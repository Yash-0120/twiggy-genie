import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerPlaceOrderTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "place_order",
    {
      title: "Place Confirmed Food Order",

      description: [
        "Place an order using a valid confirmation ID.",
        "The confirmation ID must come from preview_order.",
        "The user must approve the exact order through the trusted interface.",
        "Orders above INR 2000 require additional approval.",
        "Never invent a confirmation ID or claim approval without verification.",
        "If the cart changes, generate a new preview and request approval again.",
        "Do not automatically retry failed order placement.",
        "All confirmation requirements are enforced by the Commerce API.",
      ].join(" "),

      inputSchema: {
        confirmationId: z.string().regex(/^[a-f0-9]{64}$/),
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
        const order = await client.post<{
          orderId: number;
          status: string;
          restaurant: unknown;
          items: unknown;
          pricing: unknown;
          deliveryETA: unknown;
          estimatedDeliveryAt: string;
          confirmation: unknown;
          statusHistory: unknown;
          cartCleared: boolean;
          createdAt: string;
        }>("/orders/place", {
          confirmationId: input.confirmationId,
        });

        return toolSuccess({
          orderId: order.orderId,
          status: order.status,
          restaurant: order.restaurant,
          items: order.items,
          pricing: order.pricing,
          deliveryETA: order.deliveryETA,
          estimatedDeliveryAt: order.estimatedDeliveryAt,
          confirmation: order.confirmation,
          statusHistory: order.statusHistory,
          cartCleared: order.cartCleared,
          createdAt: order.createdAt,

          message: "Order placed successfully",
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
