import type { Request, Response, NextFunction } from "express";

import { AppError } from "../utils/app-error.js";

export function verifyMcpAuthentication(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    if (req.user.scope !== "mcp") {
      throw new AppError("MCP token required", 403);
    }

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      message: "MCP authentication verified",
      data: {
        userId: req.user.userId,
        scope: req.user.scope,
      },
    });
  } catch (error) {
    next(error);
  }
}
