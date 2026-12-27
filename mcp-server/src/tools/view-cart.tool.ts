import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { CommerceClient } from "../clients/commerce.client.js";

import { toolSuccess, toolError } from "../utils/tool-response.js";

export function registerViewCartTool(
  server: McpServer,
  client: CommerceClient,
): void {
  server.registerTool(
    "view_cart",
    {
      title: "View Shopping Cart",

      description: [
        "Retrieve the authenticated user's current cart.",
        "Returns dishes, quantities and item prices.",
        "Includes subtotal, delivery fee and total amount.",
        "Includes budget information and safety checks.",
        "Use this tool before suggesting cart modifications.",
        "Viewing the cart does not confirm or place an order.",
      ].join(" "),

      inputSchema: {},

      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },

    async () => {
      try {
        const cart = await client.get<unknown>("/cart");

        return toolSuccess({
          message: "Current shopping cart",
          cart,
        });
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
