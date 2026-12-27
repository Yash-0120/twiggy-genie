import type { Request, Response, NextFunction } from "express";

import { generateToken } from "../utils/jwt.js";

import { AppError } from "../utils/app-error.js";

// ==========================================
// GENERATE RESTRICTED MCP TOKEN
// ==========================================

export async function createMcpToken(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    if (req.user.scope !== "user") {
      throw new AppError("Only user sessions can generate MCP tokens", 403);
    }

    const token = generateToken(req.user.userId, "mcp");

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,

      message: "MCP access token generated successfully",

      data: {
        token,

        tokenType: "Bearer",

        scope: "mcp",

        expiresIn: 3600,
      },
    });
  } catch (error) {
    next(error);
  }
}
