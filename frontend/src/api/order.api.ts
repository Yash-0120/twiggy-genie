import { apiClient } from "./client";
import { appConfig } from "../config/app.config";
import type {
  OrderHistory,
  OrderDetails,
  OrderTracking,
  OrderStatus,
  CancelOrderResult,
} from "../types/order.types";

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

function unwrap<T>(body: Envelope<T>): T {
  if (!body.success || body.data == null) {
    throw new Error(body.message || "Unable to retrieve order information.");
  }
  return body.data;
}

async function history(page: number, status: OrderStatus | "", signal?: AbortSignal) {
  const response = await apiClient.get<Envelope<OrderHistory>>("/orders", {
    params: { page, limit: 10, ...(status ? { status } : {}) },
    signal,
  });
  return unwrap(response.data);
}

async function details(id: number, signal?: AbortSignal) {
  const response = await apiClient.get<Envelope<OrderDetails>>(`/orders/${id}`, { signal });
  return unwrap(response.data);
}

async function track(id: number, signal?: AbortSignal) {
  const response = await apiClient.get<Envelope<OrderTracking>>(`/orders/${id}/track`, { signal });
  return unwrap(response.data);
}

async function cancel(id: number, reason: string) {
  // Explicit user action only. Never automatically retry this mutation.
  const response = await apiClient.post<Envelope<CancelOrderResult>>("/chat/cancel-order", {
    orderId: id,
    ...(reason.trim() ? { reason: reason.trim() } : {}),
  });
  return unwrap(response.data);
}

async function stream(
  id: number,
  token: string,
  signal: AbortSignal,
  onUpdate: (tracking: OrderTracking) => void,
  onConnection: () => void,
): Promise<void> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) abort();

  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  function resetWatchdog() {
    clearTimeout(watchdog);
    watchdog = setTimeout(abort, 35_000);
  }

  try {
    resetWatchdog();
    const response = await fetch(`${appConfig.apiBaseUrl}/orders/${id}/events`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
      throw new Error("Live tracking connection unavailable.");
    }
    reader = response.body.getReader();
    onConnection();
    const decoder = new TextDecoder();
    let buffer = "";

    function handle(block: string): boolean {
      let event = "message";
      const data: string[] = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
      }
      if (event === "stream_complete") return true;
      if (["stream_error", "stream_timeout", "authentication_expired"].includes(event)) {
        throw new Error("Live tracking stream closed.");
      }
      if (event === "order_snapshot" || event === "order_update") {
        const payload = JSON.parse(data.join("\n"));
        const snapshot = (payload.tracking ?? payload.data ?? payload) as OrderTracking;
        if (snapshot.orderId !== id || !snapshot.progress || !snapshot.cancellation) {
          throw new Error("Invalid order update.");
        }
        onUpdate(snapshot);
        return snapshot.progress.isTerminal;
      }
      return false;
    }

    while (!controller.signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      resetWatchdog();
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.match(/\r?\n\r?\n/);
      while (boundary && boundary.index !== undefined) {
        const block = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (handle(block)) return;
        boundary = buffer.match(/\r?\n\r?\n/);
      }
      if (buffer.length > 1_000_000) throw new Error("Order stream buffer exceeded.");
    }
  } finally {
    clearTimeout(watchdog);
    signal.removeEventListener("abort", abort);
    if (reader) {
      try { await reader.cancel(); } catch { /* connection closed */ }
      reader.releaseLock();
    }
  }
}

export const orderApi = { history, details, track, cancel, stream };
