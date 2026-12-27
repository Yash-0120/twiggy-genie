import type { OrderStatus } from "./checkout.types";

export type { OrderStatus };

export interface OrderSummary {
  orderId: number;
  restaurant: { id: string; name: string; city: string };
  status: OrderStatus;
  totalQuantity: number;
  pricing: { subtotal: number; deliveryFee: number; totalAmount: number; currency: string };
  estimatedMinutes: number;
  isGroupOrder: boolean;
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
  cancelledAt: string | null;
}

export interface OrderHistory {
  orders: OrderSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface OrderDetails extends OrderSummary {
  items: {
    dishId: string;
    dishName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
}

export interface OrderTracking {
  orderId: number;
  status: OrderStatus;
  message: string;
  restaurant: OrderSummary["restaurant"];
  pricing: { totalAmount: number; currency: string };
  progress: {
    percentage: number | null;
    stages: { status: OrderStatus; completed: boolean; current: boolean }[];
    isTerminal: boolean;
  };
  delivery: {
    estimatedMinutes: number;
    estimatedDeliveryAt: string | null;
    remainingMinutes: number | null;
    deliveredAt: string | null;
  };
  simulation: {
    enabled: boolean;
    totalDurationSeconds: number;
    remainingSeconds: number | null;
  };
  cancellation: { allowed: boolean; cancelledAt: string | null; message: string };
  statusHistory: { status: OrderStatus; message: string | null; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface CancelOrderResult {
  orderId: number;
  status: "CANCELLED";
  cancelledAt: string;
  message: string;
}
