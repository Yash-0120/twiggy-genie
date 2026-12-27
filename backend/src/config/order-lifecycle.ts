import "dotenv/config";

import type { OrderStatus } from "../validators/order.validator.js";

export const ORDER_STATUS_SEQUENCE = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const satisfies readonly OrderStatus[];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const ORDER_STAGE_TIMINGS = {
  PLACED: 0,
  ACCEPTED: 10_000,
  PREPARING: 20_000,
  OUT_FOR_DELIVERY: 50_000,
  DELIVERED: 80_000,
} as const;

export const ORDER_STATUS_MESSAGES: Record<OrderStatus, string> = {
  PLACED: "Your order has been placed successfully.",

  ACCEPTED: "The restaurant has accepted your order.",

  PREPARING: "The restaurant is preparing your food.",

  OUT_FOR_DELIVERY: "Your food is on its way.",

  DELIVERED: "Your order has been delivered successfully.",

  CANCELLED: "Your order has been cancelled.",
};

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
];

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  "DELIVERED",
  "CANCELLED",
];

const simulatorEnabled = process.env.ORDER_SIMULATOR_ENABLED ?? "true";

if (!["true", "false"].includes(simulatorEnabled)) {
  throw new Error("ORDER_SIMULATOR_ENABLED must be true or false");
}

export const ORDER_SIMULATOR_ENABLED = simulatorEnabled === "true";

export const ORDER_SIMULATOR_INTERVAL_MS = Number(
  process.env.ORDER_SIMULATOR_INTERVAL_MS ?? 2000,
);

if (
  !Number.isSafeInteger(ORDER_SIMULATOR_INTERVAL_MS) ||
  ORDER_SIMULATOR_INTERVAL_MS < 500 ||
  ORDER_SIMULATOR_INTERVAL_MS > 60000
) {
  throw new Error(
    "ORDER_SIMULATOR_INTERVAL_MS must be an integer between 500 and 60000",
  );
}

export const ORDER_SIMULATOR_BATCH_SIZE = 100;

export const ORDER_SSE_POLL_INTERVAL_MS = 2000;

export const ORDER_SSE_HEARTBEAT_INTERVAL_MS = 15000;

export function canTransitionOrder(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): boolean {
  return ORDER_TRANSITIONS[currentStatus].includes(nextStatus);
}

export function canCancelOrder(status: OrderStatus): boolean {
  return CANCELLABLE_ORDER_STATUSES.includes(status);
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.includes(status);
}
