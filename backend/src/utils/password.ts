import "dotenv/config";
import bcrypt from "bcrypt";

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 12);

if (!Number.isInteger(SALT_ROUNDS) || SALT_ROUNDS < 10 || SALT_ROUNDS > 15) {
  throw new Error("Invalid bcrypt salt rounds");
}

// Hash password during registration
export async function hashPassword(password: string): Promise<string> {
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Password exceeds bcrypt byte limit");
  }

  return bcrypt.hash(password, SALT_ROUNDS);
}

// Verify password during login
export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  if (Buffer.byteLength(password, "utf8") > 72) {
    return false;
  }

  return bcrypt.compare(password, passwordHash);
}
