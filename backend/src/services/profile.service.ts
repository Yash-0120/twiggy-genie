import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import type { UpdateProfileInput } from "../validators/profile.validator.js";

interface UserProfile {
  id: number;
  userId: number;
  diet: string;
  allergens: string[];
  city: string;
  defaultBudget: number;
}

// Retrieve user profile
export async function getProfile(userId: number): Promise<UserProfile> {
  const result = await pool.query<UserProfile>(
    `SELECT
      "id",
      "userId",
      "diet",
      "allergens",
      "city",
      "defaultBudget"
    FROM "UserProfile"
    WHERE "userId" = $1`,
    [userId],
  );

  const profile = result.rows[0];

  if (!profile) {
    throw new AppError("User profile not found", 404);
  }

  return profile;
}

// Update user profile
export async function updateProfile(
  userId: number,
  input: UpdateProfileInput,
): Promise<UserProfile> {
  const result = await pool.query<UserProfile>(
    `UPDATE "UserProfile"
    SET
      "diet" = COALESCE($1, "diet"),
      "allergens" = COALESCE($2::text[], "allergens"),
      "city" = COALESCE($3, "city"),
      "defaultBudget" = COALESCE($4, "defaultBudget")
    WHERE "userId" = $5
    RETURNING
      "id",
      "userId",
      "diet",
      "allergens",
      "city",
      "defaultBudget"`,
    [
      input.diet ?? null,
      input.allergens ?? null,
      input.city ?? null,
      input.defaultBudget ?? null,
      userId,
    ],
  );

  const profile = result.rows[0];

  if (!profile) {
    throw new AppError("User profile not found", 404);
  }

  return profile;
}

