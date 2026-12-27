import { create } from "zustand";

import { checkoutApi } from "../api/checkout.api";

import { getApiErrorMessage } from "../api/client";

import { useAuthStore } from "./auth.store";
import { useCartStore } from "./cart.store";
import { useChatStore } from "./chat.store";

import type {
  CheckoutPreview,
  CheckoutStage,
  CheckoutSource,
  DeliveryAddress,
  PlacedOrder,
} from "../types/checkout.types";

// ==========================================
// CHECKOUT STORE INTERFACE
// ==========================================

interface CheckoutState {
  isOpen: boolean;

  source: CheckoutSource | null;

  stage: CheckoutStage;

  addresses: DeliveryAddress[];

  selectedAddressId: number | null;

  preview: CheckoutPreview | null;

  placedOrder: PlacedOrder | null;

  isLoading: boolean;

  error: string | null;

  placementUncertain: boolean;

  openCheckout: (
    source: CheckoutSource,
    confirmationId?: string,
  ) => Promise<boolean>;

  loadAddresses: () => Promise<boolean>;

  selectAddress: (addressId: number) => void;

  generatePreview: () => Promise<boolean>;

  confirmOrder: () => Promise<boolean>;

  confirmExtra: () => Promise<boolean>;

  placeOrder: () => Promise<boolean>;

  closeCheckout: () => void;

  clearError: () => void;

  reset: () => void;
}

// ==========================================
// REQUEST MANAGEMENT
// ==========================================

let requestVersion = 0;

function isValidConfirmationId(confirmationId: string): boolean {
  return /^[a-f0-9]{64}$/i.test(confirmationId);
}

function isPreviewExpired(preview: CheckoutPreview): boolean {
  const expiresAt = Date.parse(preview.confirmation.expiresAt);

  return !Number.isFinite(expiresAt) || expiresAt <= Date.now();
}

// ==========================================
// INITIAL CHECKOUT STATE
// ==========================================

const initialState = {
  isOpen: false,

  source: null as CheckoutSource | null,

  stage: "idle" as CheckoutStage,

  addresses: [] as DeliveryAddress[],

  selectedAddressId: null as number | null,

  preview: null as CheckoutPreview | null,

  placedOrder: null as PlacedOrder | null,

  isLoading: false,

  error: null as string | null,

  placementUncertain: false,
};

// ==========================================
// ZUSTAND CHECKOUT STORE
// ==========================================

export const useCheckoutStore = create<CheckoutState>((set, get) => {
  // ==========================================
  // AUTHENTICATION SESSION VALIDATION
  // ==========================================

  function isCurrentRequest(
    version: number,
    token: string,
    userId: number,
  ): boolean {
    const auth = useAuthStore.getState();

    return (
      requestVersion === version &&
      auth.token === token &&
      auth.user?.id === userId
    );
  }

  // ==========================================
  // VALIDATE CURRENT ORDER PREVIEW
  // ==========================================

  function validatePreview(preview: CheckoutPreview | null): boolean {
    if (!preview) {
      set({
        error: "Generate an order preview first.",
      });

      return false;
    }

    if (!isValidConfirmationId(preview.confirmationId)) {
      set({
        preview: null,

        stage: "selecting_address",

        error: "Invalid order confirmation.",
      });

      return false;
    }

    if (isPreviewExpired(preview)) {
      set({
        preview: null,

        stage: "selecting_address",

        error: "Order preview expired. Generate a new preview.",
      });

      return false;
    }

    const cartState = useCartStore.getState();

    const chatState = useChatStore.getState();

    if (cartState.isLoading || cartState.isMutating || chatState.isStreaming) {
      set({
        error: "Please wait until your cart and Genie finish updating.",
      });

      return false;
    }

    const cart = cartState.cart;

    if (
      !cart ||
      cart.version !== preview.cartVersion ||
      !cart.safety.canProceedToPreview
    ) {
      set({
        preview: null,

        stage: "selecting_address",

        error:
          "Your cart has changed or is unavailable. Generate a new preview.",
      });

      return false;
    }

    return true;
  }

  // ==========================================
  // STORE ACTIONS
  // ==========================================

  return {
    ...initialState,

    // ==========================================
    // OPEN CHECKOUT
    // ==========================================

    openCheckout: async (source, confirmationId) => {
      if (get().isLoading || get().placementUncertain) {
        return false;
      }

      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        set({
          error: "Please sign in to continue.",
        });

        return false;
      }

      const cartState = useCartStore.getState();

      if (
        cartState.isLoading ||
        cartState.isMutating ||
        useChatStore.getState().isStreaming
      ) {
        set({
          error: "Please wait until the current operation finishes.",
        });

        return false;
      }

      if (
        !cartState.cart ||
        cartState.cart.items.length === 0 ||
        !cartState.cart.safety.canProceedToPreview
      ) {
        set({
          error: "Your cart is empty, unsafe or unavailable.",
        });

        return false;
      }

      if (
        source === "genie" &&
        (!confirmationId || !isValidConfirmationId(confirmationId))
      ) {
        set({
          error: "Genie has not generated a valid order preview.",
        });

        return false;
      }

      const token = auth.token;

      const userId = auth.user.id;

      const version = ++requestVersion;

      set({
        ...initialState,

        isOpen: true,

        source,

        stage: "selecting_address",

        isLoading: true,
      });

      try {
        const addresses = await checkoutApi.getAddresses();

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (!Array.isArray(addresses)) {
          throw new Error("Invalid delivery address response.");
        }

        const defaultAddress =
          addresses.find((address) => address.isDefault) ?? addresses[0];

        set({
          addresses,

          selectedAddressId: defaultAddress?.id ?? null,
        });

        // Retrieve Genie's existing preview
        // from the authenticated backend.

        if (source === "genie" && confirmationId) {
          const preview = await checkoutApi.getOrderPreview(confirmationId);

          if (!isCurrentRequest(version, token, userId)) {
            return false;
          }

          if (
            preview.confirmationId !== confirmationId ||
            isPreviewExpired(preview) ||
            preview.cartVersion !== useCartStore.getState().cart?.version
          ) {
            set({
              stage: "selecting_address",

              error:
                "The previous preview is no longer valid. Generate a new preview.",
            });

            return false;
          }

          set({
            preview,

            selectedAddressId: preview.deliveryAddress.id,

            // Always present the preview for
            // explicit review in the UI.

            stage: "reviewing",
          });
        }

        return true;
      } catch (error) {
        if (isCurrentRequest(version, token, userId)) {
          set({
            error: getApiErrorMessage(error),

            stage: "selecting_address",
          });
        }

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }
      }
    },

    // ==========================================
    // LOAD SAVED ADDRESSES
    // ==========================================

    loadAddresses: async () => {
      if (!get().isOpen || get().isLoading || get().placementUncertain) {
        return false;
      }

      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        return false;
      }

      const token = auth.token;

      const userId = auth.user.id;

      const version = ++requestVersion;

      set({
        isLoading: true,

        error: null,
      });

      try {
        const addresses = await checkoutApi.getAddresses();

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (!Array.isArray(addresses)) {
          throw new Error("Invalid delivery address response.");
        }

        const currentAddress = addresses.find(
          (address) => address.id === get().selectedAddressId,
        );

        const defaultAddress =
          currentAddress ??
          addresses.find((address) => address.isDefault) ??
          addresses[0];

        set({
          addresses,

          selectedAddressId: defaultAddress?.id ?? null,

          preview: null,

          stage: "selecting_address",
        });

        return true;
      } catch (error) {
        if (isCurrentRequest(version, token, userId)) {
          set({
            error: getApiErrorMessage(error),
          });
        }

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }
      }
    },

    // ==========================================
    // SELECT DELIVERY ADDRESS
    // ==========================================

    selectAddress: (addressId) => {
      if (
        !get().isOpen ||
        get().isLoading ||
        get().placementUncertain ||
        get().stage === "success"
      ) {
        return;
      }

      const address = get().addresses.find((item) => item.id === addressId);

      if (!address) {
        set({
          error: "Invalid delivery address.",
        });

        return;
      }

      if (addressId === get().selectedAddressId) {
        return;
      }

      useChatStore.getState().clearOrderPreview();

      set({
        selectedAddressId: addressId,

        preview: null,

        stage: "selecting_address",

        error: null,
      });
    },

    // ==========================================
    // GENERATE ORDER PREVIEW
    // ==========================================

    generatePreview: async () => {
      if (
        !get().isOpen ||
        get().isLoading ||
        get().placementUncertain ||
        get().stage === "success"
      ) {
        return false;
      }

      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        return false;
      }

      const addressId = get().selectedAddressId;

      if (!addressId) {
        set({
          error: "Select a delivery address first.",
        });

        return false;
      }

      const cartState = useCartStore.getState();

      if (
        cartState.isLoading ||
        cartState.isMutating ||
        useChatStore.getState().isStreaming ||
        !cartState.cart ||
        !cartState.cart.safety.canProceedToPreview
      ) {
        set({
          error: "Your cart is not ready for checkout.",
        });

        return false;
      }

      const token = auth.token;

      const userId = auth.user.id;

      const version = ++requestVersion;

      useChatStore.getState().clearOrderPreview();

      set({
        isLoading: true,

        stage: "loading_preview",

        preview: null,

        error: null,
      });

      try {
        const preview = await checkoutApi.previewOrder({
          addressId,
        });

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (
          !isValidConfirmationId(preview.confirmationId) ||
          isPreviewExpired(preview) ||
          preview.cartVersion !== useCartStore.getState().cart?.version
        ) {
          throw new Error("The order preview could not be verified.");
        }

        set({
          preview,

          stage: "reviewing",
        });

        return true;
      } catch (error) {
        if (isCurrentRequest(version, token, userId)) {
          set({
            preview: null,

            stage: "selecting_address",

            error: getApiErrorMessage(error),
          });
        }

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }
      }
    },

    // ==========================================
    // EXPLICIT USER CONFIRMATION
    // ==========================================

    confirmOrder: async () => {
      if (
        !get().isOpen ||
        get().isLoading ||
        get().placementUncertain ||
        get().stage !== "reviewing"
      ) {
        return false;
      }

      const preview = get().preview;

      if (!preview || !validatePreview(preview)) {
        return false;
      }

      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        return false;
      }

      const token = auth.token;

      const userId = auth.user.id;

      const version = ++requestVersion;

      set({
        isLoading: true,

        stage: "confirming",

        error: null,
      });

      try {
        const result = await checkoutApi.confirmOrder({
          confirmationId: preview.confirmationId,

          approved: true,
        });

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (
          result.confirmationId !== preview.confirmationId ||
          (result.status !== "AWAITING_EXTRA_CONFIRMATION" &&
            result.status !== "READY_TO_PLACE")
        ) {
          throw new Error("Unexpected confirmation response.");
        }

        const updatedPreview = await checkoutApi.getOrderPreview(
          preview.confirmationId,
        );

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (
          updatedPreview.confirmationId !== preview.confirmationId ||
          !updatedPreview.confirmation.confirmed ||
          !validatePreview(updatedPreview)
        ) {
          throw new Error("Order approval could not be verified.");
        }

        const requiresExtra = updatedPreview.confirmation.requiresExtraApproval;

        const extraConfirmed = updatedPreview.confirmation.extraConfirmed;

        set({
          preview: updatedPreview,

          stage:
            requiresExtra && !extraConfirmed
              ? "extra_confirmation"
              : "ready_to_place",
        });

        return true;
      } catch (error) {
        if (isCurrentRequest(version, token, userId)) {
          set({
            preview: null,

            stage: "selecting_address",

            error: getApiErrorMessage(error),
          });
        }

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }
      }
    },

    // ==========================================
    // HIGH-VALUE ORDER CONFIRMATION
    // ==========================================

    confirmExtra: async () => {
      if (
        !get().isOpen ||
        get().isLoading ||
        get().placementUncertain ||
        get().stage !== "extra_confirmation"
      ) {
        return false;
      }

      const preview = get().preview;

      if (
        !preview ||
        !validatePreview(preview) ||
        !preview.confirmation.confirmed ||
        !preview.confirmation.requiresExtraApproval
      ) {
        return false;
      }

      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        return false;
      }

      const token = auth.token;

      const userId = auth.user.id;

      const version = ++requestVersion;

      set({
        isLoading: true,

        error: null,
      });

      try {
        const result = await checkoutApi.confirmExtra({
          confirmationId: preview.confirmationId,

          approved: true,
        });

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (
          result.confirmationId !== preview.confirmationId ||
          result.status !== "READY_TO_PLACE"
        ) {
          throw new Error("Additional approval could not be verified.");
        }

        const updatedPreview = await checkoutApi.getOrderPreview(
          preview.confirmationId,
        );

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (
          updatedPreview.confirmationId !== preview.confirmationId ||
          !updatedPreview.confirmation.confirmed ||
          !updatedPreview.confirmation.extraConfirmed ||
          !validatePreview(updatedPreview)
        ) {
          throw new Error("High-value approval is incomplete.");
        }

        set({
          preview: updatedPreview,

          stage: "ready_to_place",
        });

        return true;
      } catch (error) {
        if (isCurrentRequest(version, token, userId)) {
          set({
            preview: null,

            stage: "selecting_address",

            error: getApiErrorMessage(error),
          });
        }

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }
      }
    },

    // ==========================================
    // PLACE CONFIRMED ORDER
    // ==========================================

    placeOrder: async () => {
      if (
        !get().isOpen ||
        get().isLoading ||
        get().placementUncertain ||
        get().stage !== "ready_to_place"
      ) {
        return false;
      }

      const preview = get().preview;

      if (!preview || !validatePreview(preview)) {
        return false;
      }

      if (
        !preview.confirmation.confirmed ||
        preview.status !== "READY_TO_PLACE" ||
        ((preview.confirmation.requiresExtraApproval ||
          preview.pricing.totalAmount > 2000) &&
          !preview.confirmation.extraConfirmed)
      ) {
        set({
          error: "Complete all required approvals before placing the order.",
        });

        return false;
      }

      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        return false;
      }

      const token = auth.token;

      const userId = auth.user.id;

      const version = ++requestVersion;

      set({
        isLoading: true,

        stage: "placing",

        error: null,
      });

      try {
        const order = await checkoutApi.placeOrder({
          confirmationId: preview.confirmationId,
        });

        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        if (
          !Number.isInteger(order.orderId) ||
          order.orderId <= 0 ||
          order.status !== "PLACED" ||
          !order.cartCleared
        ) {
          throw new Error("Order placement response could not be verified.");
        }

        set({
          placedOrder: order,

          preview: null,

          stage: "success",

          placementUncertain: false,
        });

        useChatStore.getState().clearOrderPreview();

        await useCartStore.getState().fetchCart();

        return true;
      } catch (error) {
        if (!isCurrentRequest(version, token, userId)) {
          return false;
        }

        // Never automatically retry an order.
        // The backend may already have placed it.

        set({
          preview: null,

          stage: "error",

          placementUncertain: true,

          error:
            `${getApiErrorMessage(error)} ` +
            "Check your order history before attempting another order.",
        });

        useChatStore.getState().clearOrderPreview();

        await useCartStore.getState().fetchCart();

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }
      }
    },

    // ==========================================
    // CLOSE CHECKOUT
    // ==========================================

    closeCheckout: () => {
      if (get().isLoading) {
        return;
      }

      // Preserve uncertain placement state
      // until the user checks order history.

      if (get().placementUncertain) {
        set({
          isOpen: false,
        });

        return;
      }

      ++requestVersion;

      set({
        ...initialState,
      });
    },

    // ==========================================
    // CLEAR ERROR
    // ==========================================

    clearError: () => {
      if (get().placementUncertain) {
        return;
      }

      set({
        error: null,
      });
    },

    // ==========================================
    // RESET CHECKOUT
    // ==========================================

    reset: () => {
      ++requestVersion;

      set({
        ...initialState,
      });
    },
  };
});

// ==========================================
// AUTHENTICATION SESSION ISOLATION
// ==========================================

useAuthStore.subscribe((state, previousState) => {
  if (
    state.token !== previousState.token ||
    state.user?.id !== previousState.user?.id
  ) {
    useCheckoutStore.getState().reset();
  }
});

// ==========================================
// INVALIDATE OUTDATED CHECKOUT PREVIEWS
// ==========================================

useCartStore.subscribe((state, previousState) => {
  const checkout = useCheckoutStore.getState();

  if (
    !checkout.isOpen ||
    !checkout.preview ||
    checkout.stage === "placing" ||
    checkout.stage === "success"
  ) {
    return;
  }

  if (state.cart === previousState.cart) {
    return;
  }

  if (
    !state.cart ||
    state.cart.version !== checkout.preview.cartVersion ||
    !state.cart.safety.canProceedToPreview
  ) {
    ++requestVersion;

    useCheckoutStore.setState({
      preview: null,

      isLoading: false,

      stage: "selecting_address",

      error: "Your cart has changed. Generate a new order preview.",
    });
  }
});
