import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import authRoutes from "./routes/auth.routes.js";
import profileRoutes from "./routes/profile.routes.js";
import addressRoutes from "./routes/address.routes.js";
import evalRoutes from "./routes/eval.routes.js";
import restaurantRoutes from "./routes/restaurant.routes.js";
import dishRoutes from "./routes/dish.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import orderRoutes from "./routes/order.routes.js";
import chatRoutes from "./routes/chat.routes.js";

import { errorHandler } from "./middleware/error.middleware.js";

const app = express();

// Explicit browser-origin allowlist. Requests without an Origin header
// (MCP, local tools and other authenticated server clients) still work.
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// ==========================================
// GLOBAL MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(
  cors({
    origin: allowedOrigins,
  }),
);

app.use(express.json());

app.use(morgan("dev"));

// ==========================================
// ROOT ENDPOINT
// ==========================================

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Twiggy Genie API",
    version: "1.0.0",
  });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "healthy",
    service: "Twiggy Commerce API",
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);

app.use("/api/profile", profileRoutes);

app.use("/api/addresses", addressRoutes);

app.use("/api/eval", evalRoutes);

app.use("/api/restaurants", restaurantRoutes);

app.use("/api/dishes", dishRoutes);

app.use("/api/cart", cartRoutes);

app.use("/api/orders", orderRoutes);

app.use("/api/chat", chatRoutes);

// ==========================================
// ROUTE NOT FOUND
// ==========================================

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use(errorHandler);

export default app;
