import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  MCP_PORT: z.coerce.number().int().min(1).max(65535).default(5001),

  MCP_HOST: z.string().min(1).default("127.0.0.1"),

  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  MCP_SERVER_NAME: z.string().min(1).default("twiggy-mcp-server"),

  MCP_SERVER_VERSION: z.string().min(1).default("1.0.0"),

  COMMERCE_API_URL: z.url().refine(
    (value) => {
      const url = new URL(value);

      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      );
    },
    {
      message: "Invalid Commerce API URL",
    },
  ),

  COMMERCE_API_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(10000),

  ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://localhost:6274"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid MCP environment configuration:");

  for (const issue of result.error.issues) {
    console.error(`${issue.path.join(".")}: ${issue.message}`);
  }

  throw new Error("MCP environment validation failed");
}

export const env = Object.freeze({
  ...result.data,

  COMMERCE_API_URL: result.data.COMMERCE_API_URL.replace(/\/+$/, ""),

  ALLOWED_ORIGINS: Object.freeze(
    result.data.ALLOWED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ),
});
