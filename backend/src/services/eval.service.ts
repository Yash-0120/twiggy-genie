import { randomUUID, randomBytes } from "node:crypto";

import { registerUser } from "./auth.service.js";

import { generateToken } from "../utils/jwt.js";

import type { EvalTokenInput } from "../validators/eval.validator.js";

interface EvalTokenResponse {
  token: string;
}

// Create a fresh evaluation user and generate
// a restricted MCP access token.
export async function createEvalToken(
  input: EvalTokenInput,
): Promise<EvalTokenResponse> {
  // Generate a unique identifier.
  const uniqueId = randomUUID();

  // Generate a unique test email.
  const email = `eval-${uniqueId}@example.com`;

  // Generate a secure random password.
  const password = randomBytes(32).toString("hex");

  // Create the evaluation user.
  const result = await registerUser({
    name: "Evaluation User",
    email,
    password,
    diet: input.diet,
    allergens: input.allergens,
    city: input.city,
    defaultBudget: input.budget,
  });

  // Generate a restricted MCP token.
  const token = generateToken(result.user.id, "mcp");

  // Return the required hackathon response.
  return {
    token,
  };
}
