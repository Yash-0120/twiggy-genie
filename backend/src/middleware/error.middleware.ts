import type { Request, Response, NextFunction } from "express";

import { ZodError } from "zod";
import { AppError } from "../utils/app-error.js";

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  // Handle validation errors
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });

    return;
  }

  // Handle known application errors
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });

    return;
  }

  // Handle unexpected errors
  console.error(
    "Unexpected server error:",
    error instanceof Error ? error.name : "UnknownError",
  );

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}
