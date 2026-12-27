import type { TokenScope } from "../utils/jwt.js";

export {};

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
        scope: TokenScope;
      };
    }
  }
}
