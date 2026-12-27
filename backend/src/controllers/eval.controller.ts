import type { Request, Response, NextFunction } from "express";

import { evalTokenSchema } from "../validators/eval.validator.js";

import { createEvalToken } from "../services/eval.service.js";

import { AppError } from "../utils/app-error.js";

// Generate an evaluation user token
export async function generateEvalToken(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Check whether evaluation mode is enabled
    if (process.env.ENABLE_EVAL_ENDPOINT !== "true") {
      throw new AppError("Evaluation endpoint is disabled", 403);
    }

    // Validate the request body
    const input = evalTokenSchema.parse(req.body);

    // Create a fresh evaluation user
    const result = await createEvalToken(input);

    // Return the required hackathon response
    res.status(200).json({
      token: result.token,
    });
  } catch (error) {
    next(error);
  }
}
