import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Clock,
  Loader2, Package, RefreshCw, ShoppingBag, Truck, XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { orderApi } from "../api/order.api";
import { useAuthStore } from "../store/auth.store";
import { formatCurrency } from "../utils/format";
import type { OrderDetails, OrderHistory, OrderStatus, OrderTracking } from "../types/order.types";

const labels: Record<OrderStatus, string> = {
  PLACED: "Order placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

const actionClass = "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50";

function formatTime(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  });
}

function errorText(error: unknown) {
  const response = (error as { response?: { data?: { message?: unknown } } } | null)?.response;
  if (typeof response?.data?.message === "string") return response.data.message;
  return error instanceof Error ? error.message : "Unable to retrieve orders.";
}

function Status({ status }: { status: OrderStatus }) {
  const color = status === "CANCELLED"
    ? "bg-red-50 text-red-700"
    : status === "DELIVERED"
      ? "bg-green-50 text-green-700"
      : "bg-orange-50 text-orange-700";
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${color}`}>{labels[status] ?? status}</span>;
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) { resolve(); return; }
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish, { once: true });
  });
}

function TrackingPanel({ id, token, onChanged }: { id: number; token: string; onChanged: () => void }) {
  const [tracking, setTracking] = useState<OrderTracking | null>(null);
  const [details, setDetails] = useState<OrderDetails | null>(null);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [mode, setMode] = useState<"connecting" | "live" | "refreshing" | "complete" | "offline">("connecting");
  const [revision, setRevision] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelNotice, setCancelNotice] = useState("");
  const [cancelChecked, setCancelChecked] = useState(false);
  const [cancelConfirmed, setCancelConfirmed] = useState(false);
  const busy = useRef(false);
  const latest = useRef<OrderTracking | null>(null);
  const mounted = useRef(false);
  const onChangedRef = useRef(onChanged);
  useEffect(() => { onChangedRef.current = onChanged; }, [onChanged]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const current = () => !signal.aborted && useAuthStore.getState().token === token;
    function update(data: OrderTracking) {
      if (!current() || data.orderId !== id) return;
      const prior = latest.current;
      if (prior && Date.parse(prior.updatedAt) > Date.parse(data.updatedAt)) return;
      latest.current = data;
      setTracking(data);
      setError("");
      setCancelChecked(true);
      if (!prior || prior.status !== data.status) onChangedRef.current();
      if (data.progress.isTerminal) setMode("complete");
    }

    async function run() {
      setMode("connecting");
      setError("");
      setCancelChecked(false);
      try {
        const first = await orderApi.track(id, signal);
        if (!current()) return;
        update(first);
        if (first.progress.isTerminal) return;
        try {
          await orderApi.stream(id, token, signal, update, () => {
            if (current()) setMode("live");
          });
        } catch { /* Read-only polling fallback below. */ }
        if (!current() || latest.current?.progress.isTerminal) return;
        // Read-only fallback; no mutation is retried.
        setMode("refreshing");
        let failures = 0;
        while (current() && !latest.current?.progress.isTerminal) {
          try {
            const snapshot = await orderApi.track(id, signal);
            if (!current()) return;
            update(snapshot);
            failures = 0;
          } catch (err) {
            if (!current()) return;
            failures++;
            setError(errorText(err));
            setCancelChecked(false);
            if (failures >= 3) { setMode("offline"); return; }
          }
          if (!latest.current?.progress.isTerminal) await wait(3000, signal);
        }
      } catch (err) {
        if (current()) { setError(errorText(err)); setMode("offline"); }
      }
    }

    void run();
    setDetailError("");
    void orderApi.details(id, signal).then((result) => {
      if (current()) setDetails(result);
    }).catch((err) => {
      if (current()) setDetailError(errorText(err));
    });
    return () => controller.abort();
  }, [id, token, revision]);

  async function cancelOrder() {
    if (busy.current || cancelConfirmed || !confirm || !latest.current?.cancellation.allowed || !cancelChecked || useAuthStore.getState().token !== token) return;
    busy.current = true;
    setCancelling(true);
    setCancelChecked(false);
    setCancelNotice("");
    try {
      const result = await orderApi.cancel(id, reason);
      if (!mounted.current || useAuthStore.getState().token !== token) return;
      if (result.orderId !== id || result.status !== "CANCELLED") throw new Error("Cancellation could not be verified.");
      setCancelConfirmed(true);
      setCancelNotice("Order cancelled. No real payment was collected.");
      toast.success("Order cancelled");
    } catch (err) {
      if (mounted.current && useAuthStore.getState().token === token) {
        setCancelNotice(`${errorText(err)} Check the refreshed status before attempting any further action.`);
      }
    } finally {
      busy.current = false;
      if (mounted.current && useAuthStore.getState().token === token) {
        setCancelling(false);
        setConfirm(false);
        setRevision((value) => value + 1);
        onChangedRef.current();
      }
    }
  }

  return (
    <section className="order-first min-w-0 rounded-2xl border border-border bg-white p-5 2xl:order-0 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-text-secondary">Order #{id}</p>
          <h2 className="mt-1 text-xl font-bold">
            {tracking?.restaurant.name ?? "Order tracking"}
          </h2>
        </div>
        <button
          className={actionClass}
          disabled={cancelling}
          onClick={() => setRevision((v) => v + 1)}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {!tracking && !error && (
        <div className="flex items-center gap-2 py-10 text-sm text-text-secondary">
          <Loader2 size={18} className="animate-spin" /> Loading order...
        </div>
      )}
      {tracking && (
        <>
          <div className="mt-5 rounded-2xl bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Status status={tracking.status} />
              <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                {mode === "live" && (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
                )}
                {mode === "live"
                  ? "Live updates"
                  : mode === "complete"
                    ? "Final status"
                    : mode === "refreshing"
                      ? "Auto-refreshing"
                      : mode === "offline"
                        ? "Updates unavailable"
                        : "Connecting"}
              </span>
            </div>
            <p className="mt-3 font-semibold">{tracking.message}</p>
            {tracking.status !== "CANCELLED" &&
              tracking.progress.percentage !== null && (
                <>
                  <div className="mt-4 flex justify-between text-xs text-text-secondary">
                    <span>Delivery progress</span>
                    <span>{tracking.progress.percentage}%</span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200"
                    role="progressbar"
                    aria-label="Delivery progress"
                    aria-valuenow={tracking.progress.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{
                        width: `${Math.max(0, Math.min(100, tracking.progress.percentage))}%`,
                      }}
                    />
                  </div>
                </>
              )}
          </div>
          {tracking.status !== "CANCELLED" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-3">
                <Clock className="mb-2 text-primary" size={19} />
                <p className="text-xs text-text-secondary">
                  Estimated delivery
                </p>
                <p className="font-semibold">
                  {tracking.status === "DELIVERED"
                    ? "Delivered"
                    : `${tracking.delivery.estimatedMinutes} min`}
                </p>
                {tracking.delivery.deliveredAt && (
                  <p className="text-xs text-text-secondary">
                    {formatTime(tracking.delivery.deliveredAt)}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-border p-3">
                <Truck className="mb-2 text-primary" size={19} />
                <p className="text-xs text-text-secondary">
                  {tracking.simulation.enabled
                    ? "Demo delivery simulation"
                    : "Remaining estimate"}
                </p>
                <p className="font-semibold">
                  {tracking.status === "DELIVERED"
                    ? "Complete"
                    : tracking.simulation.enabled
                      ? `${tracking.simulation.remainingSeconds ?? "—"} sec remaining`
                      : `${tracking.delivery.remainingMinutes ?? "—"} min`}
                </p>
              </div>
            </div>
          )}
          <h3 className="mt-6 font-bold">Delivery timeline</h3>
          <ol className="mt-3 space-y-0">
            {tracking.progress.stages.map((stage) => (
              <li
                key={stage.status}
                className="flex items-center gap-3 border-b border-border py-3 last:border-0"
              >
                {stage.completed ? (
                  <CheckCircle2 size={21} className="shrink-0 text-green-600" />
                ) : (
                  <span className="mx-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-gray-300" />
                )}
                <span
                  className={
                    stage.completed || stage.current
                      ? "text-sm font-semibold"
                      : "text-sm text-text-secondary"
                  }
                >
                  {labels[stage.status]}
                </span>
                {stage.current && (
                  <span className="ml-auto text-xs font-medium text-primary">
                    Current
                  </span>
                )}
              </li>
            ))}
            {tracking.status === "CANCELLED" && (
              <li className="flex items-center gap-3 py-3 text-red-700">
                <XCircle size={21} />
                <span className="text-sm font-semibold">Cancelled</span>
              </li>
            )}
          </ol>
          <div className="mt-5 border-t border-border pt-4">
            <h3 className="font-bold">Order items</h3>
            {detailError && (
              <p className="mt-2 text-xs text-text-secondary">{detailError}</p>
            )}
            {!details && !detailError && (
              <p className="mt-2 text-sm text-text-secondary">
                Loading items...
              </p>
            )}
            {details?.items?.map((item, index) => (
              <div
                key={`${item.dishId}-${index}`}
                className="flex justify-between gap-3 py-2 text-sm"
              >
                <span>
                  {item.quantity} × {item.dishName}
                </span>
                <span className="shrink-0 font-medium">
                  {formatCurrency(item.totalPrice)}
                </span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-border pt-3 font-bold">
              <span>Order total (simulated)</span>
              <span>{formatCurrency(tracking.pricing.totalAmount)}</span>
            </div>
          </div>
          <details className="mt-5 rounded-xl border border-border p-3">
            <summary className="cursor-pointer text-sm font-semibold">
              Status history
            </summary>
            <ul className="mt-3 space-y-3">
              {tracking.statusHistory.map((entry, index) => (
                <li key={`${entry.createdAt}-${index}`} className="text-sm">
                  <p className="font-medium">{labels[entry.status]}</p>
                  <p className="text-xs text-text-secondary">
                    {formatTime(entry.createdAt)} · {entry.message}
                  </p>
                </li>
              ))}
            </ul>
          </details>
          <div className="mt-5 border-t border-border pt-4">
            {cancelNotice && (
              <p
                role="status"
                className="mb-3 rounded-xl bg-background p-3 text-sm"
              >
                {cancelNotice}
              </p>
            )}
            {tracking.cancellation.allowed &&
            cancelChecked &&
            !cancelConfirmed &&
            !error ? (
              confirm ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="font-semibold text-red-800">
                    Cancel this order?
                  </p>
                  <p className="mt-1 text-sm text-red-700">
                    This action cannot be undone.
                  </p>
                  <label
                    className="mt-3 block text-xs font-medium"
                    htmlFor="cancel-reason"
                  >
                    Reason (optional)
                  </label>
                  <textarea
                    id="cancel-reason"
                    maxLength={100}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    disabled={cancelling}
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-red-200 bg-white p-2 text-sm"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      className={actionClass}
                      disabled={cancelling}
                      onClick={() => setConfirm(false)}
                    >
                      Keep order
                    </button>
                    <button
                      disabled={cancelling}
                      onClick={() => void cancelOrder()}
                      className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {cancelling ? "Cancelling..." : "Yes, cancel order"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                  onClick={() => setConfirm(true)}
                  disabled={cancelling}
                >
                  Cancel order
                </button>
              )
            ) : (
              <p className="text-xs text-text-secondary">
                {cancelling
                  ? "Checking cancellation..."
                  : !cancelChecked
                    ? "Refresh status to verify cancellation eligibility."
                    : tracking.cancellation.message}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function OrdersWorkspace({ token }: { token: string }) {
  const [params, setParams] = useSearchParams();
  const rawId = params.get("orderId");
  const parsedId = rawId && /^\d+$/.test(rawId) ? Number(rawId) : 0;
  const selectedId = Number.isSafeInteger(parsedId) && parsedId > 0 && parsedId <= 2147483647 ? parsedId : null;
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<OrderStatus | "">("");
  const [history, setHistory] = useState<OrderHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && useAuthStore.getState().token === token;
    setLoading(true);
    setError("");
    void orderApi.history(page, filter, controller.signal).then((data) => {
      if (current()) setHistory(data);
    }).catch((err) => {
      if (current()) setError(errorText(err));
    }).finally(() => {
      if (current()) setLoading(false);
    });
    return () => controller.abort();
  }, [page, filter, token, revision]);

  function selectOrder(id: number) {
    setParams({ orderId: String(id) });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-text-primary">My orders</h1><p className="mt-1 text-sm text-text-secondary">Track deliveries and view your order history.</p></div>
        <Link to="/app/explore" className={actionClass}><ShoppingBag size={16} /> Explore food</Link>
      </div>
      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.15fr)]">
        <section className="min-w-0 rounded-2xl border border-border bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Order history</h2>
            <button className={actionClass} onClick={() => setRevision((v) => v + 1)} disabled={loading}><RefreshCw size={15} /> Refresh</button>
          </div>
          <label className="mt-4 block text-xs text-text-secondary" htmlFor="order-filter">Filter by status</label>
          <select id="order-filter" value={filter} onChange={(e) => { setFilter(e.target.value as OrderStatus | ""); setPage(1); setHistory(null); }} className="mt-1 w-full rounded-xl border border-border bg-white p-2.5 text-sm">
            <option value="">All orders</option>
            {(Object.keys(labels) as OrderStatus[]).map((status) => <option key={status} value={status}>{labels[status]}</option>)}
          </select>
          {error && <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18} className="shrink-0" />{error}</p>}
          {loading && !history && <p className="flex items-center gap-2 py-8 text-sm text-text-secondary"><Loader2 size={18} className="animate-spin" /> Loading orders...</p>}
          {!loading && !error && history?.orders.length === 0 && <div className="py-12 text-center"><Package className="mx-auto mb-3 text-text-secondary" size={32} /><p className="font-medium">No orders found</p></div>}
          <div className="mt-3 space-y-2">
            {history?.orders.map((order) => (
              <button key={order.orderId} type="button" onClick={() => selectOrder(order.orderId)} aria-pressed={selectedId === order.orderId} className={`w-full rounded-xl border p-3 text-left transition hover:border-primary ${selectedId === order.orderId ? "border-primary bg-orange-50/50" : "border-border bg-white"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold text-text-secondary">#{order.orderId}</span><Status status={order.status} /></div>
                <p className="mt-2 font-semibold">{order.restaurant.name}</p>
                <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-text-secondary"><span>{order.totalQuantity} item(s) · {formatTime(order.createdAt)}</span><span className="font-bold text-text-primary">{formatCurrency(order.pricing.totalAmount)}</span></div>
              </button>
            ))}
          </div>
          {history && history.pagination.totalPages > 1 && <div className="mt-4 flex items-center justify-between gap-2"><button className={actionClass} disabled={loading || !history.pagination.hasPreviousPage} onClick={() => { setPage((p) => p - 1); setHistory(null); }} aria-label="Previous page"><ArrowLeft size={16} /></button><span className="text-xs text-text-secondary">Page {page} of {history.pagination.totalPages}</span><button className={actionClass} disabled={loading || !history.pagination.hasNextPage} onClick={() => { setPage((p) => p + 1); setHistory(null); }} aria-label="Next page"><ArrowRight size={16} /></button></div>}
        </section>
        {selectedId ? <TrackingPanel key={selectedId} id={selectedId} token={token} onChanged={() => setRevision((v) => v + 1)} /> : <div className="rounded-2xl border border-border bg-white px-6 py-14 text-center shadow-card"><Truck size={36} className="mx-auto mb-3 text-primary" /><h2 className="font-semibold">Select an order</h2><p className="mt-1 text-sm text-text-secondary">View its current status, items and delivery timeline.</p></div>}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const token = useAuthStore((state) => state.token);
  const userId = useAuthStore((state) => state.user?.id);
  if (!token || !userId) return null;
  return <OrdersWorkspace key={`${userId}:${token}`} token={token} />;
}
