import { useEffect, useState } from "react";

import {
  ShoppingCart,
  X,
  Plus,
  Minus,
  Trash2,
  Utensils,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Wallet,
} from "lucide-react";

import { toast } from "sonner";

import { useCartStore } from "../../store/cart.store";
import { useCheckoutStore } from "../../store/checkout.store";
import { useChatStore } from "../../store/chat.store";

import { formatCurrency } from "../../utils/format";

// ==========================================
// CART PANEL PROPS
// ==========================================

interface CartPanelProps {
  onClose?: () => void;
}

// ==========================================
// CART PANEL
// ==========================================

export default function CartPanel({ onClose }: CartPanelProps) {
  const cart = useCartStore((state) => state.cart);

  const isLoading = useCartStore((state) => state.isLoading);

  const isMutating = useCartStore((state) => state.isMutating);

  const activeDishId = useCartStore((state) => state.activeDishId);

  const error = useCartStore((state) => state.error);

  const fetchCart = useCartStore((state) => state.fetchCart);

  const updateItem = useCartStore((state) => state.updateItem);

  const removeItem = useCartStore((state) => state.removeItem);

  const clearCart = useCartStore((state) => state.clearCart);

  const clearError = useCartStore((state) => state.clearError);

  const isStreaming = useChatStore((state) => state.isStreaming);

  const clearOrderPreview = useChatStore((state) => state.clearOrderPreview);

  const [confirmClear, setConfirmClear] = useState(false);

  const checkoutOpen = useCheckoutStore((state) => state.isOpen);
  const checkoutLoading = useCheckoutStore((state) => state.isLoading);
  const placementUncertain = useCheckoutStore((state) => state.placementUncertain);
  const controlsDisabled = isLoading || isMutating || isStreaming || checkoutOpen || checkoutLoading;

  async function handleReviewOrder() {
    const checkout = useCheckoutStore.getState();
    if (checkout.isOpen || checkout.isLoading) return;
    if (checkout.placementUncertain) {
      toast.error("Check your order history before attempting another order.");
      return;
    }
    const success = await checkout.openCheckout("cart");
    const current = useCheckoutStore.getState();
    if (!success && !current.isOpen && current.error) toast.error(current.error);
  }

  // ==========================================
  // INITIAL CART FETCH
  // ==========================================

  useEffect(() => {
    const state = useCartStore.getState();

    if (!state.cart && !state.isLoading && !state.isMutating) {
      void fetchCart();
    }
  }, [fetchCart]);

  // ==========================================
  // CART ACTION HANDLERS
  // ==========================================

  async function handleUpdate(dishId: string, quantity: number) {
    if (controlsDisabled) return;

    clearOrderPreview();

    const success = await updateItem(dishId, quantity);

    if (success) {
      toast.success("Quantity updated");
    }
  }

  async function handleRemove(dishId: string) {
    if (controlsDisabled) return;

    clearOrderPreview();

    const success = await removeItem(dishId);

    if (success) {
      toast.success("Item removed from cart");
    }
  }

  async function handleClearCart() {
    if (controlsDisabled) return;

    clearOrderPreview();

    const success = await clearCart();

    setConfirmClear(false);

    if (success) {
      toast.success("Cart cleared");
    }
  }

  // ==========================================
  // BUDGET CALCULATIONS FOR DISPLAY
  // ==========================================

  const budgetPercentage =
    cart && cart.budget.defaultBudget > 0
      ? Math.min(
          100,
          (cart.pricing.totalAmount / cart.budget.defaultBudget) * 100,
        )
      : 0;

  const hasItems = Boolean(cart && cart.items.length > 0);

  // ==========================================
  // CART PANEL UI
  // ==========================================

  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-white">
      {/* Cart header */}

      <div className="shrink-0 border-b border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart size={21} className="text-primary" />

            <h2 className="text-lg font-bold text-text-primary">Your cart</h2>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void fetchCart()}
              disabled={controlsDisabled}
              aria-label="Refresh cart"
              title="Refresh cart"
              className="rounded-lg p-2 text-text-secondary transition hover:bg-background hover:text-primary disabled:opacity-40"
            >
              <RefreshCw
                size={17}
                className={isLoading ? "animate-spin" : ""}
              />
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close cart"
                className="rounded-lg p-2 text-text-secondary hover:bg-background"
              >
                <X size={20} />
              </button>
            )}
          </div>
        </div>

        <p className="mt-1 text-xs text-text-secondary">
          {cart
            ? `${cart.totalQuantity} item(s) in your cart`
            : "Manage your food order"}
        </p>
      </div>

      {/* Scrollable cart content */}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {/* AI activity indicator */}

        {isStreaming && (
          <div className="flex items-center gap-2 rounded-xl bg-primary-light p-3 text-xs text-primary-dark">
            <Loader2 size={16} className="shrink-0 animate-spin" />
            Genie is working. Cart controls are temporarily paused.
          </div>
        )}

        {/* Error message */}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3"
          >
            <div className="flex items-start gap-2">
              <AlertCircle size={17} className="shrink-0 text-danger" />

              <p className="flex-1 text-xs leading-relaxed text-danger">
                {error}
              </p>

              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss cart error"
                className="text-danger"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Loading state */}

        {isLoading && !cart && (
          <div className="flex flex-col items-center justify-center py-16">
            <Loader2 size={30} className="animate-spin text-primary" />

            <p className="mt-3 text-sm text-text-secondary">
              Loading your cart...
            </p>
          </div>
        )}

        {/* Cart unavailable */}

        {!isLoading && !cart && (
          <div className="py-12 text-center">
            <AlertCircle size={38} className="mx-auto text-gray-400" />

            <h3 className="mt-3 font-semibold">Cart unavailable</h3>

            <p className="mt-2 text-xs text-text-secondary">
              Refresh to retrieve your latest cart.
            </p>

            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() => void fetchCart()}
              className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              Reload cart
            </button>
          </div>
        )}

        {/* Empty cart */}

        {!isLoading && cart && cart.items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-light">
              <ShoppingCart size={34} className="text-primary" />
            </div>

            <h3 className="mt-4 font-semibold">Your cart is empty</h3>

            <p className="mt-2 max-w-48 text-xs leading-relaxed text-text-secondary">
              Ask Genie to find something delicious or explore available dishes.
            </p>
          </div>
        )}

        {/* Restaurant information */}

        {cart && hasItems && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-wider text-text-secondary">
                  Ordering from
                </p>

                <h3 className="truncate text-sm font-semibold">
                  {cart.restaurantName ?? "Selected restaurant"}
                </h3>
              </div>

              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => setConfirmClear(true)}
                className="shrink-0 text-xs font-medium text-danger hover:underline disabled:opacity-40"
              >
                Clear cart
              </button>
            </div>

            {/* Clear cart confirmation */}

            {confirmClear && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="text-xs font-medium text-danger">
                  Remove all items from your cart?
                </p>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="flex-1 rounded-lg border border-border bg-white py-2 text-xs"
                  >
                    Keep items
                  </button>

                  <button
                    type="button"
                    disabled={controlsDisabled}
                    onClick={() => void handleClearCart()}
                    className="flex-1 rounded-lg bg-danger py-2 text-xs text-white disabled:opacity-50"
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}

            {/* Cart items */}

            <div className="space-y-3">
              {cart.items.map((item) => {
                const itemBusy = isMutating && activeDishId === item.dishId;

                const itemUnsafe = !item.safety.safe;

                const itemUnavailable = !item.availability.isAvailable;

                return (
                  <div
                    key={item.cartItemId}
                    className="rounded-xl border border-border p-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                        <Utensils size={22} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold leading-snug">
                          {item.name}
                        </h4>

                        <p className="mt-1 text-xs text-text-secondary">
                          {formatCurrency(item.unitPrice)} each
                        </p>

                        <p className="mt-1 text-sm font-semibold text-primary">
                          {formatCurrency(item.totalPrice)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={controlsDisabled}
                        onClick={() => void handleRemove(item.dishId)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded-lg p-1.5 text-text-secondary hover:bg-red-50 hover:text-danger disabled:opacity-40"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {/* Quantity controls */}

                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-text-secondary">
                        Quantity
                      </span>

                      <div className="flex items-center rounded-lg border border-border">
                        <button
                          type="button"
                          disabled={controlsDisabled || item.quantity <= 1}
                          onClick={() =>
                            void handleUpdate(item.dishId, item.quantity - 1)
                          }
                          aria-label={`Decrease ${item.name} quantity`}
                          className="p-2 text-primary hover:bg-primary-light disabled:opacity-30"
                        >
                          <Minus size={15} />
                        </button>

                        <span className="flex min-w-8 items-center justify-center text-sm font-semibold">
                          {itemBusy ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            item.quantity
                          )}
                        </span>

                        <button
                          type="button"
                          disabled={
                            controlsDisabled ||
                            item.quantity >= 20 ||
                            itemUnsafe ||
                            itemUnavailable
                          }
                          onClick={() =>
                            void handleUpdate(item.dishId, item.quantity + 1)
                          }
                          aria-label={`Increase ${item.name} quantity`}
                          className="p-2 text-primary hover:bg-primary-light disabled:opacity-30"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Item safety warnings */}

                    {itemUnsafe && (
                      <div className="mt-3 rounded-lg bg-red-50 p-2 text-xs text-danger">
                        <p className="font-medium">
                          Dietary or allergen conflict
                        </p>

                        {item.safety.reasons.map((reason, index) => (
                          <p key={index} className="mt-1">
                            {reason}
                          </p>
                        ))}
                      </div>
                    )}

                    {itemUnavailable && (
                      <div className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-700">
                        This item is currently unavailable.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Cart safety summary */}

            {cart.safety.hasSafetyViolations ||
            cart.safety.hasUnavailableItems ? (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                <AlertCircle size={18} className="shrink-0 text-danger" />

                <p className="text-xs leading-relaxed text-danger">
                  Remove conflicting or unavailable items before proceeding to
                  checkout.
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl bg-primary-light p-3">
                <ShieldCheck size={18} className="shrink-0 text-primary" />

                <p className="text-xs leading-relaxed text-primary-dark">
                  Cart items match your recorded dietary and allergen
                  preferences.
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Cart pricing footer */}

      {cart && hasItems && (
        <div className="shrink-0 space-y-4 border-t border-border bg-white p-4">
          {/* Budget indicator */}

          <div className="rounded-xl bg-background p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Wallet size={15} className="text-primary" />

                <span className="text-xs font-semibold">Your budget</span>
              </div>

              <span className="text-xs text-text-secondary">
                {formatCurrency(cart.budget.defaultBudget)}
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Budget usage"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(budgetPercentage)}
              className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200"
            >
              <div
                className={`h-full rounded-full transition-all ${
                  cart.budget.withinBudget ? "bg-primary" : "bg-danger"
                }`}
                style={{
                  width: `${budgetPercentage}%`,
                }}
              />
            </div>

            <p
              className={`mt-2 text-[11px] ${
                cart.budget.withinBudget ? "text-primary" : "text-danger"
              }`}
            >
              {cart.budget.withinBudget
                ? `${formatCurrency(cart.budget.remainingBudget)} remaining`
                : `${formatCurrency(
                    Math.max(
                      0,
                      cart.pricing.totalAmount - cart.budget.defaultBudget,
                    ),
                  )} over budget`}
            </p>
          </div>

          {/* Pricing summary */}

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-text-secondary">Subtotal</span>

              <span className="font-medium">
                {formatCurrency(cart.pricing.subtotal)}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-text-secondary">Delivery fee</span>

              <span
                className={
                  cart.pricing.deliveryFee === 0
                    ? "font-semibold text-primary"
                    : "font-medium"
                }
              >
                {cart.pricing.deliveryFee === 0
                  ? "FREE"
                  : formatCurrency(cart.pricing.deliveryFee)}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-sm font-semibold">Total amount</span>

              <span className="text-xl font-bold text-primary">
                {formatCurrency(cart.pricing.totalAmount)}
              </span>
            </div>
          </div>

          {/* Checkout button - enabled in Step 32.11 */}

          <button
            type="button"
            disabled={controlsDisabled || placementUncertain || !cart.safety.canProceedToPreview}
            onClick={() => void handleReviewOrder()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            Review order
            <ArrowRight size={17} />
          </button>

          <p className="text-center text-[10px] text-text-secondary">
            Review and explicitly approve your order before placement.
          </p>
        </div>
      )}
    </aside>
  );
}
