import { pool } from "../config/database.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { generateToken } from "../utils/jwt.js";
import { AppError } from "../utils/app-error.js";
import type {
  RegisterInput,
  LoginInput,
} from "../validators/auth.validator.js";

interface RegisteredUser {
  id: number;
  name: string;
  email: string;
  createdAt: Date;
}

interface RegisteredProfile {
  id: number;
  userId: number;
  diet: string;
  allergens: string[];
  city: string;
  defaultBudget: number;
}

export async function registerUser(input: RegisterInput) {
  // Hash the password before opening a transaction
  const passwordHash = await hashPassword(input.password);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Create user and prevent duplicate emails
    const userResult = await client.query<RegisteredUser>(
      `
      INSERT INTO "User"
        ("name", "email", "passwordHash", "createdAt", "updatedAt")
      VALUES ($1, $2, $3, NOW(), NOW())
      ON CONFLICT ("email") DO NOTHING
      RETURNING "id", "name", "email", "createdAt"
      `,
      [input.name, input.email, passwordHash],
    );

    const user = userResult.rows[0];

    if (!user) {
      throw new AppError("Email already registered", 409);
    }

    // Create the user's dietary profile
    const profileResult = await client.query<RegisteredProfile>(
      `
        INSERT INTO "UserProfile"
          ("userId", "diet", "allergens", "city", "defaultBudget")
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
          "id",
          "userId",
          "diet",
          "allergens",
          "city",
          "defaultBudget"
        `,
      [user.id, input.diet, input.allergens, input.city, input.defaultBudget],
    );

    const profile = profileResult.rows[0];

    if (!profile) {
      throw new AppError("Unable to create user profile", 500);
    }

    // Generate authentication token
    const token = generateToken(user.id);

    // Save both records permanently
    await client.query("COMMIT");

    return {
      token,
      user: {
        ...user,
        profile,
      },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
interface LoginUser extends RegisteredUser {
  passwordHash: string;
}

export async function loginUser(input: LoginInput) {
  // Find user by email
  const userResult = await pool.query<LoginUser>(
    `SELECT
      "id",
      "name",
      "email",
      "passwordHash",
      "createdAt"
    FROM "User"
    WHERE "email" = $1`,
    [input.email],
  );

  const user = userResult.rows[0];

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  // Verify password
  const isPasswordValid = await verifyPassword(
    input.password,
    user.passwordHash,
  );

  if (!isPasswordValid) {
    throw new AppError("Invalid email or password", 401);
  }

  // Retrieve user profile
  const profileResult = await pool.query<RegisteredProfile>(
    `SELECT
      "id",
      "userId",
      "diet",
      "allergens",
      "city",
      "defaultBudget"
    FROM "UserProfile"
    WHERE "userId" = $1`,
    [user.id],
  );

  const profile = profileResult.rows[0];

  if (!profile) {
    throw new AppError("User profile not found", 500);
  }

  // Generate JWT
  const token = generateToken(user.id);

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      profile,
    },
  };
}
export async function getCurrentUser(userId: number) {
  // Retrieve user information
  const userResult = await pool.query<RegisteredUser>(
    `SELECT
      "id",
      "name",
      "email",
      "createdAt"
    FROM "User"
    WHERE "id" = $1`,
    [userId],
  );

  const user = userResult.rows[0];

  if (!user) {
    throw new AppError("User not found", 404);
  }

  // Retrieve user profile
  const profileResult = await pool.query<RegisteredProfile>(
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

  const profile = profileResult.rows[0];

  if (!profile) {
    throw new AppError("User profile not found", 404);
  }

  return {
    ...user,
    profile,
  };
}