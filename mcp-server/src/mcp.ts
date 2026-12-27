import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { env } from "./config/env.js";

import { MCP_SECURITY_INSTRUCTIONS } from "./config/security.js";

import { CommerceClient } from "./clients/commerce.client.js";

import type { McpAuthContext } from "./types/auth.types.js";

import { registerSearchRestaurantsTool } from "./tools/search-restaurants.tool.js";

import { registerGetMenuTool } from "./tools/get-menu.tool.js";

import { registerAddToCartTool } from "./tools/add-to-cart.tool.js";

import { registerViewCartTool } from "./tools/view-cart.tool.js";

import { registerPreviewOrderTool } from "./tools/preview-order.tool.js";

import { registerPlaceOrderTool } from "./tools/place-order.tool.js";

import { registerTrackOrderTool } from "./tools/track-order.tool.js";

import { registerCancelOrderTool } from "./tools/cancel-order.tool.js";

export function createMcpServer(auth: McpAuthContext): McpServer {
  const server = new McpServer(
    {
      name: env.MCP_SERVER_NAME,
      version: env.MCP_SERVER_VERSION,
    },
    {
      capabilities: {
        tools: {},
      },

      instructions: MCP_SECURITY_INSTRUCTIONS,
    },
  );

  const client = new CommerceClient(auth.token);

  // Restaurant discovery tools.

  registerSearchRestaurantsTool(server, client);

  registerGetMenuTool(server, client);

  // Cart management tools.

  registerAddToCartTool(server, client);

  registerViewCartTool(server, client);

  // Secure order management tools.

  registerPreviewOrderTool(server, client);

  registerPlaceOrderTool(server, client);

  // Order lifecycle tools.

  registerTrackOrderTool(server, client);

  registerCancelOrderTool(server, client);

  return server;
}
