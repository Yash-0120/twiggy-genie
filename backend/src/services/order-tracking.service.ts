import { pool } from "../config/database.js";

import { AppError } from "../utils/app-error.js";

import {
  ORDER_STATUS_SEQUENCE,
  ORDER_STATUS_MESSAGES,
  ORDER_STAGE_TIMINGS,
  ORDER_SIMULATOR_ENABLED,
  canCancelOrder,
  canTransitionOrder,
  isTerminalOrderStatus,
} from "../config/order-lifecycle.js";

import type { OrderStatus } from "../validators/order.validator.js";

import type { CancelOrderInput } from "../validators/order-tracking.validator.js";

interface TrackingOrder {
  orderId: number;
  userId: number;
  restaurantId: string;
  restaurantName: string;
  city: string;
  status: OrderStatus;
  totalAmount: number;
  estimatedMinutes: number;
  createdAt: Date;
  updatedAt: Date;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
}

interface StatusHistory {
  status: OrderStatus;
  message: string | null;
  createdAt: Date;
}

// Calculate progress based on the current order status.

function calculateOrderProgress(status: OrderStatus): number | null {
  if (status === "CANCELLED") {
    return null;
  }

  const index = ORDER_STATUS_SEQUENCE.findIndex((stage) => stage === status);

  if (index === -1) {
    return 0;
  }

  return Math.round((index / (ORDER_STATUS_SEQUENCE.length - 1)) * 100);
}

// Check cancellation eligibility using status and elapsed time.

function isCancellationAllowed(
  status: OrderStatus,
  createdAt: Date,
  now: Date,
): boolean {
  if (!canCancelOrder(status)) {
    return false;
  }

  if (!ORDER_SIMULATOR_ENABLED) {
    return true;
  }

  const elapsedMs = now.getTime() - createdAt.getTime();

  return elapsedMs < ORDER_STAGE_TIMINGS.PREPARING;
}

// Retrieve the current order status and tracking details.

export async function trackOrder(userId: number, orderId: number) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");

    const orderResult = await client.query<TrackingOrder>(
      `
      SELECT
        o."id" AS "orderId",
        o."userId",
        o."restaurantId",
        r."name" AS "restaurantName",
        r."city",
        o."status",
        o."totalAmount",
        o."estimatedMinutes",
        o."createdAt",
        o."updatedAt",
        o."deliveredAt",
        o."cancelledAt"
      FROM "Order" o
      INNER JOIN "Restaurant" r
        ON r."id" = o."restaurantId"
      WHERE
        o."id" = $1
        AND o."userId" = $2
      `,
      [orderId, userId],
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    const historyResult = await client.query<StatusHistory>(
      `
        SELECT
          "status",
          "message",
          "createdAt"
        FROM "OrderStatusHistory"
        WHERE "orderId" = $1
        ORDER BY "createdAt" ASC, "id" ASC
        `,
      [orderId],
    );

    // Use database time for consistent timing.

    const timeResult = await client.query<{
      now: Date;
    }>("SELECT clock_timestamp() AS now");

    const now = timeResult.rows[0].now;

    const cancellationAllowed = isCancellationAllowed(
      order.status,
      order.createdAt,
      now,
    );

    const estimatedDeliveryAt = new Date(
      order.createdAt.getTime() + order.estimatedMinutes * 60_000,
    );

    const isTerminal = isTerminalOrderStatus(order.status);

    const remainingMinutes =
      order.status === "CANCELLED"
        ? null
        : order.status === "DELIVERED"
          ? 0
          : Math.max(
              0,
              Math.ceil(
                (estimatedDeliveryAt.getTime() - now.getTime()) / 60_000,
              ),
            );

    const simulatedDeliveryAt = new Date(
      order.createdAt.getTime() + ORDER_STAGE_TIMINGS.DELIVERED,
    );

    const remainingSimulationSeconds =
      !ORDER_SIMULATOR_ENABLED || order.status === "CANCELLED"
        ? null
        : order.status === "DELIVERED"
          ? 0
          : Math.max(
              0,
              Math.ceil((simulatedDeliveryAt.getTime() - now.getTime()) / 1000),
            );

    const completedStatuses = new Set(
      historyResult.rows.map((entry) => entry.status),
    );

    const stages = ORDER_STATUS_SEQUENCE.map((status) => ({
      status,
      completed: completedStatuses.has(status),
      current: order.status === status,
    }));

    const response = {
      orderId: order.orderId,

      status: order.status,

      message: ORDER_STATUS_MESSAGES[order.status],

      restaurant: {
        id: order.restaurantId,
        name: order.restaurantName,
        city: order.city,
      },

      pricing: {
        totalAmount: order.totalAmount,
        currency: "INR",
      },

      progress: {
        percentage: calculateOrderProgress(order.status),
        stages,
        isTerminal,
      },

      delivery: {
        estimatedMinutes: order.estimatedMinutes,

        estimatedDeliveryAt:
          order.status === "CANCELLED" ? null : estimatedDeliveryAt,

        remainingMinutes,

        deliveredAt: order.deliveredAt,
      },

      simulation: {
        enabled: ORDER_SIMULATOR_ENABLED,

        totalDurationSeconds: ORDER_STAGE_TIMINGS.DELIVERED / 1000,

        remainingSeconds: remainingSimulationSeconds,
      },

      cancellation: {
        allowed: cancellationAllowed,

        cancelledAt: order.cancelledAt,

        message: cancellationAllowed
          ? "This order can still be cancelled."
          : "This order is no longer eligible for cancellation.",
      },

      statusHistory: historyResult.rows,

      createdAt: order.createdAt,

      updatedAt: order.updatedAt,
    };

    await client.query("COMMIT");

    return response;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}

// Cancel an eligible order securely.

export async function cancelOrder(
  userId: number,
  orderId: number,
  input: CancelOrderInput,
) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const orderResult = await client.query<{
      id: number;
      status: OrderStatus;
      totalAmount: number;
      createdAt: Date;
    }>(
      `
      SELECT
        "id",
        "status",
        "totalAmount",
        "createdAt"
      FROM "Order"
      WHERE
        "id" = $1
        AND "userId" = $2
      FOR UPDATE
      `,
      [orderId, userId],
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.status === "CANCELLED") {
      throw new AppError("Order has already been cancelled", 409);
    }

    if (
      !canCancelOrder(order.status) ||
      !canTransitionOrder(order.status, "CANCELLED")
    ) {
      throw new AppError(
        `Order cannot be cancelled in ${order.status} status`,
        409,
      );
    }

    // Check the cancellation deadline after acquiring
    // the database row lock.

    const timeResult = await client.query<{
      now: Date;
    }>("SELECT clock_timestamp() AS now");

    if (
      !isCancellationAllowed(
        order.status,
        order.createdAt,
        timeResult.rows[0].now,
      )
    ) {
      throw new AppError("The cancellation window has expired", 409);
    }

    const cancellationReason = input.reason ?? "Cancelled by customer";

    // Recheck the deadline during the actual update
    // to prevent cancellation after the cutoff.

    const updateResult = await client.query<{
      cancelledAt: Date;
      updatedAt: Date;
    }>(
      `
      UPDATE "Order"
      SET
        "status" = 'CANCELLED',
        "cancelledAt" = clock_timestamp(),
        "updatedAt" = clock_timestamp()
      WHERE
        "id" = $1
        AND "userId" = $2
        AND "status" = $3
        AND (
          NOT $4::boolean
          OR clock_timestamp() <
            "createdAt" +
            ($5::integer * INTERVAL '1 millisecond')
        )
      RETURNING
        "cancelledAt",
        "updatedAt"
      `,
      [
        orderId,
        userId,
        order.status,
        ORDER_SIMULATOR_ENABLED,
        ORDER_STAGE_TIMINGS.PREPARING,
      ],
    );

    if (updateResult.rowCount !== 1) {
      throw new AppError(
        "Order status changed or cancellation window expired",
        409,
      );
    }

    const updatedOrder = updateResult.rows[0];

    await client.query(
      `
      INSERT INTO "OrderStatusHistory"
      (
        "orderId",
        "status",
        "message",
        "createdAt"
      )
      VALUES ($1, $2, $3, $4)
      `,
      [
        orderId,
        "CANCELLED",
        `Order cancelled: ${cancellationReason}`,
        updatedOrder.updatedAt,
      ],
    );

    await client.query("COMMIT");

    return {
      orderId,

      previousStatus: order.status,

      status: "CANCELLED",

      reason: cancellationReason,

      cancelledAt: updatedOrder.cancelledAt,

      pricing: {
        totalAmount: order.totalAmount,
        currency: "INR",
      },

      payment: {
        mode: "SIMULATED",
        refundRequired: false,
        message: "No real payment was collected.",
      },

      message: "Order cancelled successfully.",
    };
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}
