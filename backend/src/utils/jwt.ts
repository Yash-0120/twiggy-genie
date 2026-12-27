import "dotenv/config";

import jwt, { type SignOptions } from "jsonwebtoken";

// ==========================================
// JWT CONFIGURATION
// ==========================================

const JWT_SECRET = process.env.JWT_SECRET ?? "";

if (!/^[a-f0-9]{128}$/i.test(JWT_SECRET)) {
  throw new Error("JWT_SECRET must be a 128-character hexadecimal string");
}

const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN ||
  "1d") as SignOptions["expiresIn"];

const ISSUER = "twiggy-genie";
const AUDIENCE = "twiggy-api";

// ==========================================
// AUTHORIZATION SCOPES
// ==========================================

export type TokenScope = "user" | "mcp";

export interface AuthTokenPayload {
  userId: number;
  scope: TokenScope;
}

// ==========================================
// GENERATE TOKEN
// ==========================================

export function generateToken(
  userId: number,
  scope: TokenScope = "user",
): string {
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error("Invalid user ID");
  }

  if (scope !== "user" && scope !== "mcp") {
    throw new Error("Invalid token scope");
  }

  return jwt.sign(
    {
      userId,
      scope,
    },
    JWT_SECRET,
    {
      algorithm: "HS256",

      expiresIn: scope === "mcp" ? "1h" : JWT_EXPIRES_IN,

      issuer: ISSUER,

      audience: AUDIENCE,

      subject: String(userId),
    },
  );
}

// ==========================================
// VERIFY TOKEN
// ==========================================

export function verifyToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, JWT_SECRET, {
    algorithms: ["HS256"],

    issuer: ISSUER,

    audience: AUDIENCE,
  });

  if (typeof decoded === "string") {
    throw new Error("Invalid token payload");
  }

  if (
    typeof decoded.userId !== "number" ||
    !Number.isSafeInteger(decoded.userId) ||
    decoded.userId <= 0 ||
    decoded.sub !== String(decoded.userId) ||
    typeof decoded.exp !== "number"
  ) {
    throw new Error("Invalid token identity");
  }

  // Reject missing or unsupported scopes.
  if (decoded.scope !== "user" && decoded.scope !== "mcp") {
    throw new Error("Invalid token scope");
  }

  return {
    userId: decoded.userId,
    scope: decoded.scope,
  };
}
