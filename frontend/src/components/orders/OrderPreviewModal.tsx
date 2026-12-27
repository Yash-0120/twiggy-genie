import { useEffect, useRef, useState } from "react";

import {
  X,
  ShoppingBag,
  MapPin,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Wallet,
  Loader2,
  Store,
  ClipboardCheck,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Plus,
  ArrowLeft,
} from "lucide-react";

import { useCheckoutStore } from "../../store/checkout.store";

import { formatCurrency } from "../../utils/format";

import AddressForm from "./AddressForm";
import OrderSuccess from "./OrderSuccess";
import { useNavigate } from "react-router-dom";

// ==========================================
// SHARED STYLES
// ==========================================

const primaryButton =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-background disabled:cursor-not-allowed disabled:opacity-50";

// ==========================================
// ORDER PREVIEW MODAL
// ==========================================

export default function OrderPreviewModal() {
  const navigate = useNavigate();
  const {
    isOpen,
    stage,
    preview,
    addresses,
    selectedAddressId,
    isLoading,
    error,
    placedOrder,
    placementUncertain,
    closeCheckout,
    selectAddress,
    generatePreview,
    loadAddresses,
    clearError,
    confirmOrder,
    confirmExtra,
    placeOrder,
  } = useCheckoutStore();

  const dialogRef = useRef<HTMLDialogElement>(null);

  const [now, setNow] = useState(Date.now);

  const [showAddressForm, setShowAddressForm] = useState(false);

  const [reviewedId, setReviewedId] = useState<string | null>(null);
  const reviewed = Boolean(preview && reviewedId === preview.confirmationId);

  const [extraApprovedId, setExtraApprovedId] = useState<string | null>(null);
  const extraApproved = Boolean(preview && extraApprovedId === preview.confirmationId);

  // ==========================================
  // NATIVE MODAL MANAGEMENT
  // ==========================================

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    }

    if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // ==========================================
  // CONFIRMATION EXPIRY TIMER
  // ==========================================

  useEffect(() => {
    if (!isOpen) return;

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [isOpen]);

  const expiryTime = preview ? Date.parse(preview.confirmation.expiresAt) : 0;

  const remainingSeconds = Number.isFinite(expiryTime)
    ? Math.max(0, Math.ceil((expiryTime - now) / 1000))
    : 0;

  const expiryMinutes = Math.floor(remainingSeconds / 60);

  const expirySeconds = remainingSeconds % 60;

  const isExpired = Boolean(preview) && remainingSeconds === 0;

  const requiresExtraApproval =
    Boolean(preview?.confirmation.requiresExtraApproval) ||
    (preview?.pricing.totalAmount ?? 0) > 2000;

  const canApprove =
    Boolean(preview?.safety.canProceedToPreview) &&
    !isExpired &&
    !isLoading &&
    !placementUncertain;

  // ==========================================
  // CHECKOUT ACTIONS
  // ==========================================

  function resetLocalState() {
    setReviewedId(null);

    setExtraApprovedId(null);

    setShowAddressForm(false);
  }

  function handleClose() {
    if (isLoading || showAddressForm) return;

    resetLocalState();

    closeCheckout();
  }

  function handleNavigate(path: string) {
    if (isLoading || showAddressForm) return;
    handleClose();
    navigate(path);
  }

  async function handleGeneratePreview() {
    setReviewedId(null);

    setExtraApprovedId(null);

    setNow(Date.now());

    await generatePreview();
  }

  async function handleChangeAddress() {
    setReviewedId(null);

    setExtraApprovedId(null);

    await loadAddresses();
  }

  async function handleConfirmOrder() {
    if (!reviewed || !canApprove) return;

    setReviewedId(null);

    await confirmOrder();
  }

  async function handleConfirmExtra() {
    if (!extraApproved || !canApprove) return;

    setExtraApprovedId(null);

    await confirmExtra();
  }

  async function handlePlaceOrder() {
    if (!canApprove || stage !== "ready_to_place") {
      return;
    }

    await placeOrder();
  }

  // ==========================================
  // MODAL UI
  // ==========================================

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="checkout-title"
      onCancel={(event) => {
        event.preventDefault();

        handleClose();
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-3xl border border-border bg-white p-0 text-text-primary shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[92dvh] flex-col">
        {/* MODAL HEADER */}

        <header className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
              <ShoppingBag size={22} />
            </div>

            <div>
              <h2 id="checkout-title" className="text-lg font-bold">
                Secure Checkout
              </h2>

              <p className="text-xs text-text-secondary">
                Review your order before confirming
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isLoading || showAddressForm}
            aria-label="Close checkout"
            className="rounded-xl p-2 text-text-secondary hover:bg-background disabled:opacity-40"
          >
            <X size={22} />
          </button>
        </header>

        {/* SCROLLABLE CONTENT */}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* ERROR MESSAGE */}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
            >
              <AlertTriangle
                size={20}
                className="mt-0.5 shrink-0 text-danger"
              />

              <p className="flex-1 text-sm text-red-700">{error}</p>

              {!placementUncertain && (
                <button
                  type="button"
                  onClick={clearError}
                  aria-label="Dismiss error"
                  className="text-red-600"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )}

          {/* UNCERTAIN ORDER PLACEMENT */}

          {placementUncertain && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <AlertTriangle size={30} className="mb-3 text-amber-600" />

              <h3 className="font-semibold text-amber-900">
                Order status could not be verified
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-amber-800">
                Your order may already have been placed. Check your order
                history before attempting another order.
              </p>
            </section>
          )}

          {/* LOADING STATE */}

          {isLoading && !preview && !placedOrder && (
            <div
              role="status"
              className="flex flex-col items-center justify-center py-12"
            >
              <Loader2 size={32} className="animate-spin text-primary" />

              <p className="mt-3 text-sm text-text-secondary">
                Preparing your checkout...
              </p>
            </div>
          )}

          {/* ======================================
              DELIVERY ADDRESS SELECTION
          ====================================== */}

          {!preview && !placedOrder && !placementUncertain && !isLoading && (
            <section className="space-y-4">
              {showAddressForm ? (
                <AddressForm
                  onCancel={() => setShowAddressForm(false)}
                  onSuccess={async (address) => {
                    setShowAddressForm(false);

                    const loaded = await loadAddresses();

                    if (loaded) {
                      selectAddress(address.id);
                    }
                  }}
                />
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin size={20} className="text-primary" />

                      <h3 className="font-semibold">Delivery address</h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => void loadAddresses()}
                      aria-label="Refresh addresses"
                      className="rounded-lg p-2 text-text-secondary hover:bg-background"
                    >
                      <RefreshCw size={17} />
                    </button>
                  </div>

                  {addresses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-background p-6 text-center">
                      <MapPin
                        size={32}
                        className="mx-auto text-text-secondary"
                      />

                      <p className="mt-3 font-medium">
                        No saved delivery addresses
                      </p>

                      <p className="mt-2 text-sm text-text-secondary">
                        Add your first delivery address to continue.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {addresses.map((address) => (
                        <label
                          key={address.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                            selectedAddressId === address.id
                              ? "border-primary bg-green-50"
                              : "border-border hover:bg-background"
                          }`}
                        >
                          <input
                            type="radio"
                            name="checkout-address"
                            checked={selectedAddressId === address.id}
                            onChange={() => selectAddress(address.id)}
                            className="mt-1 accent-green-700"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold">{address.label}</p>

                              {address.isDefault && (
                                <span className="rounded-full bg-primary-light px-2 py-0.5 text-[10px] font-medium text-primary">
                                  Default
                                </span>
                              )}
                            </div>

                            <p className="mt-1 wrap-break-word text-sm text-text-secondary">
                              {address.addressLine}
                            </p>

                            <p className="text-sm text-text-secondary">
                              {address.city} - {address.pincode}
                            </p>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowAddressForm(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary bg-green-50 px-4 py-3 text-sm font-semibold text-primary hover:bg-primary-light"
                  >
                    <Plus size={19} />
                    Add New Address
                  </button>
                </>
              )}
            </section>
          )}

          {/* ======================================
              ORDER PREVIEW
          ====================================== */}

          {preview && !placementUncertain && stage !== "success" && (
            <>
              {/* RESTAURANT */}

              <section className="flex items-center gap-3 rounded-2xl border border-border bg-background p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                  <Store size={23} />
                </div>

                <div>
                  <h3 className="font-semibold">{preview.restaurant.name}</h3>

                  <p className="text-sm text-text-secondary">
                    {preview.restaurant.city}
                  </p>
                </div>
              </section>

              {/* PREVIEW EXPIRY */}

              <div
                className={`flex items-center gap-2 rounded-xl p-3 text-sm ${
                  isExpired
                    ? "bg-red-50 text-danger"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                <Clock size={18} />

                {isExpired ? (
                  <span>Preview expired. Generate a new preview.</span>
                ) : (
                  <span>
                    Preview expires in{" "}
                    <strong className="tabular-nums">
                      {expiryMinutes}:{String(expirySeconds).padStart(2, "0")}
                    </strong>
                  </span>
                )}
              </div>

              {/* ORDER ITEMS */}

              <section className="rounded-2xl border border-border p-4">
                <h3 className="mb-4 flex items-center gap-2 font-semibold">
                  <ShoppingBag size={19} className="text-primary" />
                  Order items
                </h3>

                <div className="divide-y divide-border">
                  {preview.items.map((item) => (
                    <div
                      key={item.dishId}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="wrap-break-word text-sm font-medium">
                          {item.name}
                        </p>

                        <p className="mt-1 text-xs text-text-secondary">
                          {formatCurrency(item.unitPrice)}
                          {" × "}
                          {item.quantity}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm font-semibold">
                        {formatCurrency(item.totalPrice)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* DELIVERY INFORMATION */}

              <section className="space-y-4 rounded-2xl border border-border p-4">
                <div className="flex items-start gap-3">
                  <MapPin size={20} className="mt-0.5 shrink-0 text-primary" />

                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold">
                      Delivering to {preview.deliveryAddress.label}
                    </h3>

                    <p className="mt-1 wrap-break-word text-sm text-text-secondary">
                      {preview.deliveryAddress.addressLine}
                    </p>

                    <p className="text-sm text-text-secondary">
                      {preview.deliveryAddress.city}
                      {" - "}
                      {preview.deliveryAddress.pincode}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleChangeAddress()}
                    className="shrink-0 text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                  >
                    Change
                  </button>
                </div>

                <div className="flex items-center gap-3 border-t border-border pt-4">
                  <Clock size={20} className="text-primary" />

                  <div>
                    <p className="text-sm font-semibold">Estimated delivery</p>

                    <p className="text-sm text-text-secondary">
                      {preview.deliveryETA.estimatedMinutes} minutes
                    </p>
                  </div>
                </div>
              </section>

              {/* FOOD SAFETY */}

              <section
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  preview.safety.canProceedToPreview
                    ? "border-green-200 bg-green-50"
                    : "border-red-200 bg-red-50"
                }`}
              >
                {preview.safety.canProceedToPreview ? (
                  <ShieldCheck size={23} className="shrink-0 text-success" />
                ) : (
                  <AlertTriangle size={23} className="shrink-0 text-danger" />
                )}

                <div>
                  <h3 className="text-sm font-semibold">
                    {preview.safety.canProceedToPreview
                      ? "Food safety checks passed"
                      : "Food safety checks failed"}
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    {preview.safety.canProceedToPreview
                      ? "Items match your saved dietary and allergen preferences according to the available dataset."
                      : "Review your cart before continuing."}
                  </p>
                </div>
              </section>

              {/* BUDGET WARNING */}

              {!preview.budget.withinBudget && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <Wallet size={21} className="shrink-0 text-amber-600" />

                  <div>
                    <p className="text-sm font-semibold text-amber-900">
                      Your budget has been exceeded
                    </p>

                    <p className="mt-1 text-xs text-amber-800">
                      Saved budget:{" "}
                      {formatCurrency(preview.budget.defaultBudget)}
                    </p>
                  </div>
                </div>
              )}

              {/* BILL SUMMARY */}

              <section className="rounded-2xl border border-border p-4">
                <h3 className="mb-4 flex items-center gap-2 font-semibold">
                  <Wallet size={19} className="text-primary" />
                  Bill summary
                </h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Item subtotal</span>

                    <span>{formatCurrency(preview.pricing.subtotal)}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-text-secondary">Delivery fee</span>

                    <span>
                      {preview.pricing.deliveryFee === 0
                        ? "FREE"
                        : formatCurrency(preview.pricing.deliveryFee)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="font-semibold">Total amount</span>

                    <span className="text-xl font-bold text-primary">
                      {formatCurrency(preview.pricing.totalAmount)}
                    </span>
                  </div>
                </div>
              </section>

              {/* HIGH-VALUE ORDER WARNING */}

              {requiresExtraApproval && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <AlertTriangle
                    size={22}
                    className="shrink-0 text-amber-600"
                  />

                  <div>
                    <h3 className="text-sm font-semibold text-amber-900">
                      Additional confirmation required
                    </h3>

                    <p className="mt-1 text-xs leading-relaxed text-amber-800">
                      Orders above ₹2,000 require an additional explicit
                      approval before placement.
                    </p>
                  </div>
                </div>
              )}

              {/* EXPLICIT USER CONFIRMATION */}

              {stage === "reviewing" && !isExpired && (
                <label
                  key={preview.confirmationId}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-primary bg-green-50 p-4"
                >
                  <input
                    type="checkbox"
                    checked={reviewed}
                    disabled={isLoading}
                    onChange={(event) => setReviewedId(event.target.checked ? preview.confirmationId : null)}
                    className="mt-1 h-4 w-4 shrink-0 accent-green-700"
                  />

                  <span className="text-sm leading-relaxed">
                    I have reviewed the food items, quantities, delivery address
                    and total amount of{" "}
                    <strong>
                      {formatCurrency(preview.pricing.totalAmount)}
                    </strong>
                    . I approve this order preview.
                  </span>
                </label>
              )}

              {/* ADDITIONAL HIGH-VALUE APPROVAL */}

              {stage === "extra_confirmation" && !isExpired && (
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
                  <input
                    type="checkbox"
                    checked={extraApproved}
                    disabled={isLoading}
                    onChange={(event) => setExtraApprovedId(event.target.checked ? preview.confirmationId : null)}
                    className="mt-1 h-4 w-4 shrink-0 accent-amber-600"
                  />

                  <span className="text-sm leading-relaxed text-amber-900">
                    I understand that this order exceeds ₹2,000 and explicitly
                    approve the total amount of{" "}
                    <strong>
                      {formatCurrency(preview.pricing.totalAmount)}
                    </strong>
                    .
                  </span>
                </label>
              )}

              {/* READY TO PLACE */}

              {stage === "ready_to_place" && !isExpired && (
                <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
                  <CheckCircle2 size={23} className="shrink-0 text-success" />

                  <div>
                    <p className="text-sm font-semibold text-primary">
                      All required approvals completed
                    </p>

                    <p className="mt-1 text-xs text-text-secondary">
                      Your order has not been placed yet. Click Place Order to
                      complete checkout.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ======================================
              ORDER SUCCESS
          ====================================== */}

          {stage === "success" && placedOrder && !placementUncertain && (
            <OrderSuccess
              order={placedOrder}
              isLoading={isLoading}
              onTrackOrder={(orderId) => handleNavigate(`/app/orders?orderId=${orderId}`)}
              onContinueShopping={() => handleNavigate("/app/explore")}
            />
          )}
        </div>

        {/* ======================================
            CHECKOUT FOOTER
        ====================================== */}

        <footer className="shrink-0 space-y-3 border-t border-border bg-white p-5 sm:px-6">
          {placementUncertain ? (
            <button
              type="button"
              onClick={() => handleNavigate("/app/orders")}
              disabled={isLoading}
              className={`${secondaryButton} w-full`}
            >
              Close and check orders
            </button>
          ) : stage === "success" ? null : showAddressForm ? (
            <p className="text-center text-xs text-text-secondary">
              Save or cancel the address form to continue.
            </p>
          ) : isLoading ? (
            <button type="button" disabled className={primaryButton}>
              <Loader2 size={18} className="animate-spin" />

              {stage === "placing"
                ? "Placing your order..."
                : stage === "confirming"
                  ? "Verifying approval..."
                  : "Please wait..."}
            </button>
          ) : !preview || isExpired ? (
            <button
              type="button"
              disabled={selectedAddressId === null}
              onClick={() => void handleGeneratePreview()}
              className={primaryButton}
            >
              <ArrowRight size={18} />

              {isExpired ? "Generate New Preview" : "Review Order"}
            </button>
          ) : stage === "reviewing" ? (
            <button
              type="button"
              disabled={!reviewed || !canApprove}
              onClick={() => void handleConfirmOrder()}
              className={primaryButton}
            >
              <ClipboardCheck size={18} />
              Confirm Order
            </button>
          ) : stage === "extra_confirmation" ? (
            <button
              type="button"
              disabled={!extraApproved || !canApprove}
              onClick={() => void handleConfirmExtra()}
              className={primaryButton}
            >
              <ShieldCheck size={18} />
              Confirm High-Value Order
            </button>
          ) : stage === "ready_to_place" ? (
            <button
              type="button"
              disabled={!canApprove}
              onClick={() => void handlePlaceOrder()}
              className={primaryButton}
            >
              <ShoppingBag size={18} />
              Place Order — {formatCurrency(preview.pricing.totalAmount)}
            </button>
          ) : null}

          {preview &&
            !isLoading &&
            !placementUncertain &&
            stage !== "success" && (
              <button
                type="button"
                onClick={() => void handleChangeAddress()}
                className={`${secondaryButton} w-full`}
              >
                <ArrowLeft size={16} />
                Back to Address Selection
              </button>
            )}

          <p className="text-center text-[11px] leading-relaxed text-text-secondary">
            No real payment is collected. Orders require explicit confirmation
            before placement.
          </p>
        </footer>
      </div>
    </dialog>
  );
}
