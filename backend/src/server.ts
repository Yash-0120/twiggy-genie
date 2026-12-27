import "dotenv/config";

import app from "./app.js";

import { pool } from "./config/database.js";

import {
  startOrderSimulator,
  stopOrderSimulator,
} from "./services/order-lifecycle.service.js";

import { closeAllOrderStreams } from "./services/order-events.service.js";

const PORT = Number(process.env.PORT || 5000);

let isShuttingDown = false;

// Start the HTTP server.

const server = app.listen(PORT, () => {
  console.log("======================================");
  console.log("Twiggy Genie Commerce API");
  console.log(`Server running on port ${PORT}`);
  console.log(`API: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log("======================================");

  // Start automatic order progression.

  startOrderSimulator();
});

// Handle server startup errors.

server.on("error", (error) => {
  console.error("Server error:", error.message);

  void shutdown("SERVER_ERROR", 1);
});

// Gracefully shut down the backend.

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(`\n[Shutdown] Received ${signal}`);

  const forceShutdownTimer = setTimeout(() => {
    console.error("[Shutdown] Timeout exceeded");

    process.exit(1);
  }, 15000);

  forceShutdownTimer.unref();

  try {
    // Stop accepting new HTTP connections.

    const serverClosed = new Promise<void>((resolve, reject) => {
      if (!server.listening) {
        resolve();
        return;
      }

      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

    // Close active real-time tracking connections.

    closeAllOrderStreams();

    // Stop the simulator and finish active transactions.

    await Promise.all([serverClosed, stopOrderSimulator()]);

    // Close database connections.

    await pool.end();

    console.log("[Shutdown] Database connections closed");

    console.log("[Shutdown] Completed successfully");

    clearTimeout(forceShutdownTimer);

    process.exit(exitCode);
  } catch (error) {
    console.error(
      "[Shutdown] Failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    clearTimeout(forceShutdownTimer);

    process.exit(1);
  }
}

// Handle operating system shutdown signals.

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
