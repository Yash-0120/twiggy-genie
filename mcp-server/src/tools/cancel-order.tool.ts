import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerCancelOrderTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "cancel_order",
    {
      title: "Cancel Food Order",

      description: [
        "Cancel an eligible order belonging to the authenticated user.",
        "Only call this tool when the user explicitly requests cancellation.",
        "Use track_order first if cancellation eligibility is uncertain.",
        "Never cancel an order automatically.",
        "Orders cannot be cancelled once preparation has started.",
        "The backend enforces ownership and cancellation eligibility.",
        "No real payment or refund is processed.",
      ].join(" "),

      inputSchema: {
        orderId: z.number().int().positive().max(2147483647),

        reason: z.string().trim().min(3).max(300).optional(),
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
        const result = await client.post<{
          orderId: number;
          previousStatus: string;
          status: string;
          cancelledAt: string;
          pricing: unknown;
          payment: unknown;
        }>(`/orders/${input.orderId}/cancel`, {
          reason: input.reason,
        });

        return toolSuccess({
          orderId: result.orderId,
          previousStatus: result.previousStatus,
          status: result.status,
          cancelledAt: result.cancelledAt,
          pricing: result.pricing,
          payment: result.payment,

          message: "Order cancelled successfully",
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
