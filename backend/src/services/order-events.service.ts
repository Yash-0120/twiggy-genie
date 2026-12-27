import type { Request, Response } from "express";

import {
  ORDER_SSE_POLL_INTERVAL_MS,
  ORDER_SSE_HEARTBEAT_INTERVAL_MS,
} from "../config/order-lifecycle.js";

import { trackOrder } from "./order-tracking.service.js";

import { AppError } from "../utils/app-error.js";

type OrderTrackingData = Awaited<ReturnType<typeof trackOrder>>;

const MAX_STREAMS_PER_USER = 3;

const MAX_TOTAL_STREAMS = 100;

const MAX_STREAM_DURATION_MS = 5 * 60 * 1000;

const activeStreams = new Map<number, Set<() => void>>();

let totalStreams = 0;

let acceptingStreams = true;

// Send an SSE event to the connected client.

function sendEvent(res: Response, event: string, data: unknown): boolean {
  if (res.writableEnded || res.destroyed) {
    return false;
  }

  return res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// Create an authenticated order tracking stream.

export async function streamOrderEvents(
  req: Request,
  res: Response,
  userId: number,
  orderId: number,
  tokenExpiresAt: number,
): Promise<void> {
  // Verify order ownership.

  const initialTracking = await trackOrder(userId, orderId);

  // Validate authentication token lifetime.

  const remainingTokenLifetime = tokenExpiresAt - Date.now();

  if (!Number.isFinite(remainingTokenLifetime) || remainingTokenLifetime <= 0) {
    throw new AppError("Authentication token expired", 401);
  }

  const streamDuration = Math.min(
    MAX_STREAM_DURATION_MS,
    remainingTokenLifetime,
  );

  if (!acceptingStreams) {
    throw new AppError("Order tracking service is shutting down", 503);
  }

  if (res.destroyed || res.writableEnded) {
    return;
  }

  const existingStreams = activeStreams.get(userId);

  if (
    totalStreams >= MAX_TOTAL_STREAMS ||
    (existingStreams?.size ?? 0) >= MAX_STREAMS_PER_USER
  ) {
    throw new AppError("Too many active tracking connections", 429);
  }

  let closed = false;

  let polling = false;

  let lastStatus = initialTracking.status;

  let lastUpdatedAt = initialTracking.updatedAt.getTime();

  let pollTimer: ReturnType<typeof setInterval> | null = null;

  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  let durationTimer: ReturnType<typeof setTimeout> | null = null;

  // Clean up timers and connection resources.

  function cleanup(): void {
    if (closed) {
      return;
    }

    closed = true;

    if (pollTimer !== null) {
      clearInterval(pollTimer);
    }

    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
    }

    if (durationTimer !== null) {
      clearTimeout(durationTimer);
    }

    const userStreams = activeStreams.get(userId);

    if (userStreams?.delete(cleanup)) {
      totalStreams--;
    }

    if (userStreams?.size === 0) {
      activeStreams.delete(userId);
    }

    req.off("aborted", cleanup);

    res.off("close", cleanup);

    res.off("error", cleanup);

    if (!res.writableEnded && !res.destroyed) {
      res.end();
    }
  }

  // Check authentication before sending updates.

  function checkAuthentication(): boolean {
    if (Date.now() < tokenExpiresAt) {
      return true;
    }

    try {
      sendEvent(res, "authentication_expired", {
        orderId,
        message: "Authentication expired. Please authenticate again.",
      });
    } finally {
      cleanup();
    }

    return false;
  }

  // Register the active connection.

  const userStreams = existingStreams ?? new Set<() => void>();

  userStreams.add(cleanup);

  activeStreams.set(userId, userStreams);

  totalStreams++;

  req.once("aborted", cleanup);

  res.once("close", cleanup);

  res.once("error", cleanup);

  // Configure SSE response headers.

  try {
    res.status(200);

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");

    res.setHeader("Cache-Control", "no-cache, no-store, no-transform");

    res.setHeader("Connection", "keep-alive");

    res.setHeader("X-Accel-Buffering", "no");

    res.flushHeaders();

    if (!checkAuthentication()) {
      return;
    }

    if (!res.write("retry: 3000\n\n")) {
      cleanup();
      return;
    }

    // Send the current order state immediately.

    if (!sendEvent(res, "order_snapshot", initialTracking)) {
      cleanup();
      return;
    }

    // Completed or cancelled orders need no polling.

    if (initialTracking.progress.isTerminal) {
      sendEvent(res, "stream_complete", {
        orderId,
        status: initialTracking.status,
      });

      cleanup();
      return;
    }

    // Poll the database for committed status changes.

    async function pollOrder(): Promise<void> {
      if (closed || polling) {
        return;
      }

      polling = true;

      try {
        if (!checkAuthentication()) {
          return;
        }

        const tracking: OrderTrackingData = await trackOrder(userId, orderId);

        if (closed || !checkAuthentication()) {
          return;
        }

        const updatedAt = tracking.updatedAt.getTime();

        const hasChanged =
          tracking.status !== lastStatus || updatedAt !== lastUpdatedAt;

        if (hasChanged) {
          lastStatus = tracking.status;

          lastUpdatedAt = updatedAt;

          if (!sendEvent(res, "order_update", tracking)) {
            cleanup();
            return;
          }
        }

        if (tracking.progress.isTerminal) {
          sendEvent(res, "stream_complete", {
            orderId,
            status: tracking.status,
          });

          cleanup();
        }
      } catch {
        if (!closed) {
          try {
            sendEvent(res, "stream_error", {
              message: "Unable to retrieve order updates",
            });
          } finally {
            cleanup();
          }
        }
      } finally {
        polling = false;
      }
    }

    pollTimer = setInterval(() => {
      void pollOrder().catch(cleanup);
    }, ORDER_SSE_POLL_INTERVAL_MS);

    // Keep idle connections alive.

    heartbeatTimer = setInterval(() => {
      if (closed) {
        return;
      }

      try {
        if (!checkAuthentication()) {
          return;
        }

        const written = res.write(`: heartbeat ${Date.now()}\n\n`);

        if (!written) {
          cleanup();
        }
      } catch {
        cleanup();
      }
    }, ORDER_SSE_HEARTBEAT_INTERVAL_MS);

    // Limit connection lifetime and enforce token expiry.

    durationTimer = setTimeout(() => {
      try {
        const tokenExpired = Date.now() >= tokenExpiresAt;

        sendEvent(
          res,
          tokenExpired ? "authentication_expired" : "stream_timeout",
          {
            orderId,
            message: tokenExpired
              ? "Authentication expired. Please authenticate again."
              : "Reconnect to continue tracking.",
          },
        );
      } catch {
        // Connection may already be unavailable.
      } finally {
        cleanup();
      }
    }, streamDuration);
  } catch (error) {
    cleanup();

    throw error;
  }
}

// Close all active streams during server shutdown.

export function closeAllOrderStreams(): void {
  acceptingStreams = false;

  for (const streams of activeStreams.values()) {
    for (const closeStream of [...streams]) {
      closeStream();
    }
  }

  console.log("[Order SSE] All streams closed");
}

// Return the number of active tracking connections.

export function getActiveOrderStreamCount(): number {
  return totalStreams;
}
