import express from "express";

import type { Request, Response, NextFunction } from "express";

import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { env } from "./config/env.js";

import { createMcpServer } from "./mcp.js";

import { authenticateMcp } from "./middleware/auth.middleware.js";

import type { McpAuthContext } from "./types/auth.types.js";

const app = express();

app.disable("x-powered-by");

app.use(helmet());

// Custom Morgan token for safe request logging.
morgan.token("path", (req) => (req as Request).path);

app.use(
  morgan(":method :path :status :response-time ms", {
    skip: () => false,
  }),
);

// Reject unexpected browser origins.

app.use((req: Request, res: Response, next: NextFunction): void => {
  const origin = req.headers.origin;

  if (origin && !env.ALLOWED_ORIGINS.includes(origin)) {
    res.status(403).json({
      success: false,
      message: "Origin not allowed",
    });

    return;
  }

  next();
});

// Configure browser access.

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },

    methods: ["GET", "POST", "DELETE", "OPTIONS"],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "MCP-Protocol-Version",
      "Mcp-Session-Id",
      "Last-Event-ID",
    ],

    exposedHeaders: [
      "Mcp-Session-Id",
      "MCP-Protocol-Version",
      "WWW-Authenticate",
    ],

    credentials: false,
  }),
);

app.use(
  express.json({
    limit: "256kb",
  }),
);

// Public health endpoint.

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "healthy",
    service: env.MCP_SERVER_NAME,
    version: env.MCP_SERVER_VERSION,
    transport: "streamable-http",
    mode: "stateless",
    timestamp: new Date().toISOString(),
  });
});

// Authenticated MCP endpoint.

app.post("/mcp", authenticateMcp, async (req: Request, res: Response) => {
  const auth = res.locals.mcpAuth as McpAuthContext;

  const server = createMcpServer(auth);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  let cleanupStarted = false;

  async function cleanup(): Promise<void> {
    if (cleanupStarted) {
      return;
    }

    cleanupStarted = true;

    await Promise.allSettled([transport.close(), server.close()]);
  }

  res.once("close", () => {
    void cleanup();
  });

  try {
    await server.connect(transport);

    await transport.handleRequest(req, res, req.body);
  } catch {
    console.error("MCP request failed");

    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "Internal MCP server error",
        },
        id: null,
      });
    } else if (!res.writableEnded) {
      res.end();
    }

    await cleanup();
  }
});

// Stateless transport does not maintain persistent sessions.

app.get("/mcp", authenticateMcp, (_req, res) => {
  res.setHeader("Allow", "POST");

  res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "GET is not supported in stateless mode",
    },
    id: null,
  });
});

app.delete("/mcp", authenticateMcp, (_req, res) => {
  res.setHeader("Allow", "POST");

  res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "DELETE is not supported in stateless mode",
    },
    id: null,
  });
});

// Unknown endpoints.

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Centralized HTTP error handling.

app.use(
  (error: unknown, _req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(error);
      return;
    }

    const status =
      typeof error === "object" && error !== null && "status" in error
        ? error.status
        : undefined;

    if (status === 400 || status === 413) {
      res.status(status).json({
        success: false,
        message:
          status === 413 ? "Request body too large" : "Invalid request body",
      });

      return;
    }

    console.error("Unexpected MCP server error");

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  },
);

// Start the MCP HTTP server.

const httpServer = app.listen(env.MCP_PORT, env.MCP_HOST, () => {
  console.log("======================================");
  console.log("Twiggy Genie MCP Server");
  console.log(`Server: http://${env.MCP_HOST}:${env.MCP_PORT}`);
  console.log(`MCP: http://${env.MCP_HOST}:${env.MCP_PORT}/mcp`);
  console.log(`Commerce API: ${env.COMMERCE_API_URL}`);
  console.log("Transport: Streamable HTTP");
  console.log("Mode: Stateless");
  console.log("======================================");
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log(`Received ${signal}. Shutting down MCP server.`);

  const timeout = setTimeout(() => {
    process.exit(1);
  }, 15000);

  timeout.unref();

  httpServer.close((error) => {
    clearTimeout(timeout);

    if (error) {
      process.exit(1);
    }

    console.log("MCP server stopped");

    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));

process.on("SIGTERM", () => shutdown("SIGTERM"));
