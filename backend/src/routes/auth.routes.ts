import { Router } from "express";

import { register, login, getMe } from "../controllers/auth.controller.js";

import { verifyMcpAuthentication } from "../controllers/mcp-auth.controller.js";

import { createMcpToken } from "../controllers/mcp-token.controller.js";

import {
  authenticate,
  requireUserScope,
  requireMcpScope,
} from "../middleware/auth.middleware.js";

const router = Router();

// Public authentication endpoints.

router.post("/register", register);

router.post("/login", login);

// User account information.

router.get("/me", authenticate, requireUserScope, getMe);

// Generate a restricted MCP access token.

router.post("/mcp-token", authenticate, requireUserScope, createMcpToken);

// Verify restricted MCP access token.

router.get(
  "/mcp-verify",
  authenticate,
  requireMcpScope,
  verifyMcpAuthentication,
);

export default router;
