import type { Request, Response, NextFunction } from "express";

import { z } from "zod";

import { CommerceClient } from "../clients/commerce.client.js";

import { CommerceApiError } from "../utils/commerce-error.js";

import type { McpAuthContext } from "../types/auth.types.js";

const identitySchema = z.object({
  userId: z.number().int().positive(),
  scope: z.literal("mcp"),
});

export async function authenticateMcp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  res.setHeader("Cache-Control", "no-store");

  const authorization = req.headers.authorization;

  const match = authorization?.match(/^Bearer ([^\s]+)$/i);

  if (!match || match[1].length > 8192) {
    res.setHeader("WWW-Authenticate", "Bearer");

    res.status(401).json({
      success: false,
      message: "Valid Bearer token required",
    });

    return;
  }

  const token = match[1];

  try {
    const client = new CommerceClient(token);

    const response = await client.get<unknown>("/auth/mcp-verify");

    const identity = identitySchema.safeParse(response);

    if (!identity.success) {
      res.status(502).json({
        success: false,
        message: "Invalid authentication response",
      });

      return;
    }

    const authContext: McpAuthContext = {
      userId: identity.data.userId,
      scope: identity.data.scope,
      token,
    };

    res.locals.mcpAuth = authContext;

    next();
  } catch (error) {
    if (error instanceof CommerceApiError) {
      if (error.statusCode === 401) {
        res.setHeader("WWW-Authenticate", "Bearer");

        res.status(401).json({
          success: false,
          message: "Invalid or expired MCP token",
        });

        return;
      }

      if (error.statusCode === 403) {
        res.status(403).json({
          success: false,
          message: "MCP-scoped token required",
        });

        return;
      }
    }

    res.status(503).json({
      success: false,
      message: "Authentication service unavailable",
    });
  }
}
