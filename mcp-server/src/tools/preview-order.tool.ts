import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerPreviewOrderTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "preview_order",
    {
      title: "Preview Order Before Confirmation",

      description: [
        "Generate a secure preview of the current cart.",
        "Returns items, pricing, delivery estimates and confirmation ID.",
        "Uses the default delivery address unless an address ID is provided.",
        "Checks dietary restrictions, allergens and restaurant availability.",
        "Orders above INR 2000 require additional user approval.",
        "This operation does not approve or place an order.",
        "Show the preview to the user and wait for trusted confirmation.",
        "Generating another preview invalidates the previous unused confirmation.",
      ].join(" "),

      inputSchema: {
        addressId: z.number().int().positive().max(2147483647).optional(),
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
        const preview = await client.post<{
          confirmationId: string;
          status: string;
          restaurant: unknown;
          items: unknown;
          itemCount: number;
          totalQuantity: number;
          pricing: unknown;
          deliveryETA: unknown;
          budget: unknown;
          safety: unknown;
          confirmation: unknown;
          cartVersion: number;
        }>("/orders/preview", {
          addressId: input.addressId,
        });

        return toolSuccess({
          confirmationId: preview.confirmationId,
          status: preview.status,
          restaurant: preview.restaurant,
          items: preview.items,
          itemCount: preview.itemCount,
          totalQuantity: preview.totalQuantity,
          pricing: preview.pricing,
          deliveryETA: preview.deliveryETA,
          budget: preview.budget,
          safety: preview.safety,
          confirmation: preview.confirmation,
          cartVersion: preview.cartVersion,

          userActionRequired: true,

          message:
            "Order preview generated. Wait for explicit user approval through the trusted confirmation interface.",
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
