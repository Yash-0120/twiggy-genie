import { pool } from "../config/database.js";

import {
  ORDER_STATUS_SEQUENCE,
  ORDER_STAGE_TIMINGS,
  ORDER_STATUS_MESSAGES,
  ORDER_SIMULATOR_ENABLED,
  ORDER_SIMULATOR_INTERVAL_MS,
  ORDER_SIMULATOR_BATCH_SIZE,
  canTransitionOrder,
} from "../config/order-lifecycle.js";

import type { OrderStatus } from "../validators/order.validator.js";

interface PendingOrder {
  id: number;
  status: OrderStatus;
  createdAt: Date;
}

interface OrderTransition {
  orderId: number;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  updatedAt: Date;
}

let simulatorTimer: NodeJS.Timeout | null = null;

let activeTick: Promise<void> | null = null;

let simulatorStopping = false;

// Determine which statuses are due based on elapsed time.

function getDueStatuses(
  currentStatus: OrderStatus,
  createdAt: Date,
  now: Date,
): OrderStatus[] {
  const currentIndex = ORDER_STATUS_SEQUENCE.findIndex(
    (status) => status === currentStatus,
  );

  if (currentIndex === -1) {
    return [];
  }

  const elapsedMs = Math.max(0, now.getTime() - createdAt.getTime());

  const dueStatuses: OrderStatus[] = [];

  for (
    let index = currentIndex + 1;
    index < ORDER_STATUS_SEQUENCE.length;
    index++
  ) {
    const nextStatus = ORDER_STATUS_SEQUENCE[index];

    if (elapsedMs >= ORDER_STAGE_TIMINGS[nextStatus]) {
      dueStatuses.push(nextStatus);
    } else {
      break;
    }
  }

  return dueStatuses;
}

// Process pending orders inside a database transaction.

export async function processPendingOrders(): Promise<OrderTransition[]> {
  const client = await pool.connect();

  const transitions: OrderTransition[] = [];

  try {
    await client.query("BEGIN");

    const pendingResult = await client.query<PendingOrder>(
      `
      SELECT
        "id",
        "status",
        "createdAt"
      FROM "Order"
      WHERE
        (
          "status" = 'PLACED'
          AND "createdAt" <= NOW() -
            ($2::integer * INTERVAL '1 millisecond')
        )
        OR
        (
          "status" = 'ACCEPTED'
          AND "createdAt" <= NOW() -
            ($3::integer * INTERVAL '1 millisecond')
        )
        OR
        (
          "status" = 'PREPARING'
          AND "createdAt" <= NOW() -
            ($4::integer * INTERVAL '1 millisecond')
        )
        OR
        (
          "status" = 'OUT_FOR_DELIVERY'
          AND "createdAt" <= NOW() -
            ($5::integer * INTERVAL '1 millisecond')
        )
      ORDER BY "createdAt" ASC, "id" ASC
      LIMIT $1
      FOR UPDATE SKIP LOCKED
      `,
      [
        ORDER_SIMULATOR_BATCH_SIZE,
        ORDER_STAGE_TIMINGS.ACCEPTED,
        ORDER_STAGE_TIMINGS.PREPARING,
        ORDER_STAGE_TIMINGS.OUT_FOR_DELIVERY,
        ORDER_STAGE_TIMINGS.DELIVERED,
      ],
    );

    const timeResult = await client.query<{
      now: Date;
    }>("SELECT clock_timestamp() AS now");

    const now = timeResult.rows[0].now;

    for (const order of pendingResult.rows) {
      let currentStatus = order.status;

      const dueStatuses = getDueStatuses(currentStatus, order.createdAt, now);

      for (const nextStatus of dueStatuses) {
        if (!canTransitionOrder(currentStatus, nextStatus)) {
          throw new Error(
            `Invalid order transition: ${currentStatus} -> ${nextStatus}`,
          );
        }

        const updateResult = await client.query<{
          updatedAt: Date;
        }>(
          `
          UPDATE "Order"
          SET
            "status" = $1,
            "updatedAt" = clock_timestamp(),
            "deliveredAt" = CASE
              WHEN $1 = 'DELIVERED'
              THEN clock_timestamp()
              ELSE "deliveredAt"
            END
          WHERE
            "id" = $2
            AND "status" = $3
          RETURNING "updatedAt"
          `,
          [nextStatus, order.id, currentStatus],
        );

        if (updateResult.rowCount !== 1) {
          throw new Error(`Order ${order.id} status update failed`);
        }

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
            order.id,
            nextStatus,
            ORDER_STATUS_MESSAGES[nextStatus],
            updateResult.rows[0].updatedAt,
          ],
        );

        transitions.push({
          orderId: order.id,
          previousStatus: currentStatus,
          newStatus: nextStatus,
          updatedAt: updateResult.rows[0].updatedAt,
        });

        currentStatus = nextStatus;
      }
    }

    await client.query("COMMIT");

    return transitions;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}

// Execute one simulator cycle.

async function runSimulatorTick(): Promise<void> {
  try {
    const transitions = await processPendingOrders();

    for (const transition of transitions) {
      console.log(
        `[Order Simulator] Order #${transition.orderId}: ` +
          `${transition.previousStatus} -> ` +
          `${transition.newStatus}`,
      );
    }
  } catch (error) {
    console.error(
      "[Order Simulator] Failed to process pending orders:",
      error instanceof Error ? error.name : "Unknown error",
    );
  }
}

// Prevent overlapping simulator cycles.

function scheduleSimulatorTick(): void {
  if (simulatorStopping || activeTick !== null) {
    return;
  }

  activeTick = runSimulatorTick().finally(() => {
    activeTick = null;
  });
}

// Start the background simulator.

export function startOrderSimulator(): void {
  if (!ORDER_SIMULATOR_ENABLED) {
    console.log("[Order Simulator] Disabled");

    return;
  }

  if (simulatorTimer !== null || activeTick !== null) {
    return;
  }

  simulatorStopping = false;

  console.log(
    `[Order Simulator] Started with ` +
      `${ORDER_SIMULATOR_INTERVAL_MS}ms interval`,
  );

  simulatorTimer = setInterval(
    scheduleSimulatorTick,
    ORDER_SIMULATOR_INTERVAL_MS,
  );

  scheduleSimulatorTick();
}

// Stop the simulator and wait for active work.

export async function stopOrderSimulator(): Promise<void> {
  simulatorStopping = true;

  if (simulatorTimer !== null) {
    clearInterval(simulatorTimer);

    simulatorTimer = null;
  }

  if (activeTick !== null) {
    await activeTick;
  }

  console.log("[Order Simulator] Stopped");
}
