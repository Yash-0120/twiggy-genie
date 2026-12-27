import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { aiConfig } from "./ai.config.js";

export const GENIE_TOOL_NAMES = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;

export type GenieToolName = (typeof GENIE_TOOL_NAMES)[number];

const allowedTools = new Set<string>(GENIE_TOOL_NAMES);

export class GenieMcpClient {
  private readonly client: Client;

  private readonly transport: StreamableHTTPClientTransport;

  private connected = false;

  private closed = false;

  constructor(mcpToken: string) {
    if (!mcpToken || /\s/.test(mcpToken)) {
      throw new Error("Invalid MCP authentication token");
    }

    this.client = new Client(
      {
        name: "twiggy-genie-ai",
        version: "1.0.0",
      },
      {
        capabilities: {},
      },
    );

    this.transport = new StreamableHTTPClientTransport(
      new URL(aiConfig.mcpServerUrl),
      {
        requestInit: {
          headers: {
            Authorization: `Bearer ${mcpToken}`,
          },
        },
      },
    );
  }

  async connect(): Promise<void> {
    if (this.closed) {
      throw new Error("MCP client is closed");
    }

    if (this.connected) {
      return;
    }

    try {
      await this.client.connect(this.transport);

      this.connected = true;
    } catch (error) {
      await this.close();

      throw error;
    }
  }

  async listTools() {
    this.ensureConnected();

    const tools = [];
    let cursor: string | undefined;

    do {
      const result = await this.client.listTools(
        cursor ? { cursor } : undefined,
      );

      tools.push(...result.tools.filter((tool) => allowedTools.has(tool.name)));

      cursor = result.nextCursor;
    } while (cursor);

    return tools;
  }

  async callTool(name: GenieToolName, args: Record<string, unknown> = {}) {
    this.ensureConnected();

    if (!allowedTools.has(name)) {
      throw new Error("Tool is not allowed");
    }

    return this.client.callTool(
      {
        name,
        arguments: args,
      },
      undefined,
      {
        timeout: 20000,
      },
    );
  }

  private ensureConnected(): void {
    if (!this.connected || this.closed) {
      throw new Error("MCP client is not connected");
    }
  }

  async close(): Promise<void> {
    if (this.closed) {
      return;
    }

    this.closed = true;
    this.connected = false;

    await Promise.allSettled([this.client.close(), this.transport.close()]);
  }
}

export async function createGenieMcpClient(
  mcpToken: string,
): Promise<GenieMcpClient> {
  const client = new GenieMcpClient(mcpToken);

  await client.connect();

  return client;
}

