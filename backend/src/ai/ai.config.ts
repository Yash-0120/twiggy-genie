import "dotenv/config";
import { z } from "zod";

const aiConfigSchema = z.object({
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().trim().min(1),

  GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.5-flash-lite"),

  MCP_SERVER_URL: z.url({
    protocol: /^https?$/,
  }),

  AI_MAX_STEPS: z.coerce.number().int().min(1).max(20).default(10),

  AI_MAX_OUTPUT_TOKENS: z.coerce
    .number()
    .int()
    .min(256)
    .max(8192)
    .default(2048),
});

const result = aiConfigSchema.safeParse(process.env);

if (!result.success) {
  const invalidFields = result.error.issues
    .map((issue) => issue.path.join("."))
    .join(", ");

  throw new Error(`Invalid AI configuration: ${invalidFields}`);
}

export const aiConfig = Object.freeze({
  apiKey: result.data.GOOGLE_GENERATIVE_AI_API_KEY,
  model: result.data.GEMINI_MODEL,
  mcpServerUrl: result.data.MCP_SERVER_URL,
  maxSteps: result.data.AI_MAX_STEPS,
  maxOutputTokens: result.data.AI_MAX_OUTPUT_TOKENS,
});
