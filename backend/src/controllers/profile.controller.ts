import type { Request, Response, NextFunction } from "express";

import { getProfile, updateProfile } from "../services/profile.service.js";

import { updateProfileSchema } from "../validators/profile.validator.js";

import { AppError } from "../utils/app-error.js";

// Retrieve user profile
export async function getUserProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const profile = await getProfile(req.user.userId);

    res.status(200).json({
      success: true,
      message: "Profile retrieved successfully",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}

// Update user profile
export async function updateUserProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const input = updateProfileSchema.parse(req.body);

    const profile = await updateProfile(req.user.userId, input);

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}
