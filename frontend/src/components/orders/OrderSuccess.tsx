import {
  CheckCircle2,
  ShoppingBag,
  Clock,
  Receipt,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Store,
} from "lucide-react";

import { motion } from "motion/react";

import type { PlacedOrder } from "../../types/checkout.types";

import { formatCurrency } from "../../utils/format";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface OrderSuccessProps {
  order: PlacedOrder;

  onTrackOrder: (orderId: number) => void;

  onContinueShopping: () => void;

  isLoading?: boolean;
}

// ==========================================
// ORDER SUCCESS COMPONENT
// ==========================================

export default function OrderSuccess({
  order,
  onTrackOrder,
  onContinueShopping,
  isLoading = false,
}: OrderSuccessProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* SUCCESS HEADER */}

      <div className="py-5 text-center">
        <motion.div
          initial={{ scale: 0.7 }}
          animate={{ scale: 1 }}
          transition={{
            type: "spring",
            stiffness: 180,
            damping: 15,
          }}
          className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-primary-light"
        >
          <CheckCircle2 size={56} className="text-success" />

          <Sparkles
            size={22}
            className="absolute -right-2 top-0 text-amber-500"
          />

          <Sparkles
            size={16}
            className="absolute -left-1 bottom-2 text-primary"
          />
        </motion.div>

        <h2 className="mt-5 text-2xl font-bold text-text-primary">
          Order placed successfully!
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          Your order has been received. You can now track its progress.
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary-light px-4 py-2 text-sm font-semibold text-primary">
          <ShoppingBag size={16} />
          Order #{order.orderId}
        </div>
      </div>

      {/* ORDER INFORMATION */}

      <div className="divide-y divide-border rounded-2xl border border-border bg-white">
        {/* Restaurant */}

        <div className="flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Store size={22} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs text-text-secondary">Restaurant</p>

            <p className="mt-1 font-semibold">{order.restaurant.name}</p>

            <p className="text-xs text-text-secondary">
              {order.restaurant.city}
            </p>
          </div>
        </div>

        {/* Delivery ETA */}

        <div className="flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-50 text-primary">
            <Clock size={22} />
          </div>

          <div className="flex-1">
            <p className="text-xs text-text-secondary">Estimated delivery</p>

            <p className="mt-1 font-semibold">
              {order.deliveryETA.estimatedMinutes} minutes
            </p>
          </div>
        </div>

        {/* Total amount */}

        <div className="flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Receipt size={22} />
          </div>

          <div className="flex-1">
            <p className="text-xs text-text-secondary">Order total</p>

            <p className="mt-1 text-lg font-bold text-primary">
              {formatCurrency(order.pricing.totalAmount)}
            </p>
          </div>
        </div>
      </div>

      {/* ORDER ITEMS */}

      <section className="rounded-2xl border border-border p-4">
        <h3 className="mb-3 font-semibold">Your order</h3>

        <div className="divide-y divide-border">
          {order.items.map((item) => (
            <div
              key={item.dishId}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.dishName}</p>

                <p className="mt-1 text-xs text-text-secondary">
                  Quantity: {item.quantity}
                </p>
              </div>

              <p className="shrink-0 text-sm font-semibold">
                {formatCurrency(item.totalPrice)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* SECURE CONFIRMATION */}

      <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
        <ShieldCheck size={22} className="shrink-0 text-success" />

        <div>
          <p className="text-sm font-semibold text-primary">
            Secure checkout completed
          </p>

          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Your order was placed after explicit confirmation and backend
            validation.
          </p>
        </div>
      </div>

      {/* ACTION BUTTONS */}

      <div className="space-y-3">
        <button
          type="button"
          disabled={isLoading}
          onClick={() => onTrackOrder(order.orderId)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
        >
          Track My Order
          <ArrowRight size={18} />
        </button>

        <button
          type="button"
          disabled={isLoading}
          onClick={onContinueShopping}
          className="w-full rounded-xl border border-border px-4 py-3 text-sm font-semibold transition-colors hover:bg-background disabled:opacity-50"
        >
          Continue Shopping
        </button>
      </div>

      {/* SIMULATION NOTICE */}

      <p className="text-center text-xs leading-relaxed text-text-secondary">
        This is a simulated food order. No real payment has been collected.
      </p>
    </motion.section>
  );
}
