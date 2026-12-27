import type { Request, Response, NextFunction } from "express";

import { verifyToken } from "../utils/jwt.js";

import { AppError } from "../utils/app-error.js";

// ==========================================
// AUTHENTICATE USER OR MCP AGENT
// ==========================================

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const authorization = req.headers.authorization;

  if (!authorization) {
    next(new AppError("Authentication required", 401));

    return;
  }

  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    next(new AppError("Invalid authorization format", 401));

    return;
  }

  try {
    const payload = verifyToken(match[1]);

    req.user = {
      userId: payload.userId,
      scope: payload.scope,
    };
  } catch {
    next(new AppError("Invalid or expired token", 401));

    return;
  }

  next();
}

// ==========================================
// REQUIRE USER SESSION
// ==========================================

export function requireUserScope(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new AppError("Authentication required", 401));

    return;
  }

  if (req.user.scope !== "user") {
    next(new AppError("This operation requires a user session", 403));

    return;
  }

  next();
}

// ==========================================
// REQUIRE MCP SESSION
// ==========================================

export function requireMcpScope(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new AppError("Authentication required", 401));

    return;
  }

  if (req.user.scope !== "mcp") {
    next(new AppError("This operation requires an MCP session", 403));

    return;
  }

  next();
}
