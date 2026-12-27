import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { z } from "zod";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerTrackOrderTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "track_order",
    {
      title: "Track Food Order",

      description: [
        "Retrieve the current status of an existing food order.",
        "Returns delivery progress and estimated delivery time.",
        "Includes whether cancellation is currently permitted.",
        "Only tracks orders belonging to the authenticated user.",
        "Ask for clarification if the order ID is unknown or ambiguous.",
        "Delivery timings are simulated.",
      ].join(" "),

      inputSchema: {
        orderId: z.number().int().positive().max(2147483647),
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
        const tracking = await client.get<{
          orderId: number;
          status: string;
          message: string;
          restaurant: unknown;
          pricing: unknown;
          progress: unknown;
          delivery: unknown;
          simulation: unknown;
          cancellation: {
            allowed: boolean;
            cancelledAt: string | null;
          };
          statusHistory: {
            status: string;
            createdAt: string;
          }[];
          createdAt: string;
          updatedAt: string;
        }>(`/orders/${input.orderId}/track`);

        return toolSuccess({
          orderId: tracking.orderId,
          status: tracking.status,
          message: tracking.message,
          restaurant: tracking.restaurant,
          pricing: tracking.pricing,
          progress: tracking.progress,
          delivery: tracking.delivery,
          simulation: tracking.simulation,

          cancellation: {
            allowed: tracking.cancellation.allowed,
            cancelledAt: tracking.cancellation.cancelledAt,
          },

          statusHistory: tracking.statusHistory.map((entry) => ({
            status: entry.status,
            createdAt: entry.createdAt,
          })),

          createdAt: tracking.createdAt,
          updatedAt: tracking.updatedAt,
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
