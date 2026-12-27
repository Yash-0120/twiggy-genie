import { create } from "zustand";

import { cartApi } from "../api/cart.api";

import { getApiErrorMessage } from "../api/client";

import { useAuthStore } from "./auth.store";

import type { Cart } from "../types/cart.types";

// ==========================================
// CART STORE INTERFACE
// ==========================================

interface CartState {
  cart: Cart | null;

  isLoading: boolean;

  isMutating: boolean;

  activeDishId: string | null;

  error: string | null;

  fetchCart: () => Promise<boolean>;

  addItem: (dishId: string, quantity?: number) => Promise<boolean>;

  updateItem: (dishId: string, quantity: number) => Promise<boolean>;

  removeItem: (dishId: string) => Promise<boolean>;

  clearCart: () => Promise<boolean>;

  clearError: () => void;

  reset: () => void;
}

// ==========================================
// REQUEST MANAGEMENT
// ==========================================

let requestVersion = 0;

let activeFetchController: AbortController | null = null;

function cancelActiveFetch() {
  activeFetchController?.abort();

  activeFetchController = null;
}

// ==========================================
// ZUSTAND CART STORE
// ==========================================

export const useCartStore = create<CartState>((set, get) => {
  // ==========================================
  // SESSION VALIDATION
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
  // SHARED CART MUTATION HANDLER
  // ==========================================

  async function executeMutation(
    operation: () => Promise<Cart>,
    dishId: string | null = null,
  ): Promise<boolean> {
    const auth = useAuthStore.getState();

    if (!auth.token || !auth.user) {
      set({
        error: "Please sign in to manage your cart.",
      });

      return false;
    }

    // Prevent overlapping cart mutations.

    if (get().isMutating) {
      return false;
    }

    const token = auth.token;

    const userId = auth.user.id;

    cancelActiveFetch();

    const version = ++requestVersion;

    set({
      isMutating: true,

      isLoading: false,

      activeDishId: dishId,

      error: null,
    });

    try {
      const updatedCart = await operation();

      if (!isCurrentRequest(version, token, userId)) {
        return false;
      }

      // Only use backend-confirmed cart data.

      set({
        cart: updatedCart,
      });

      return true;
    } catch (requestError) {
      if (!isCurrentRequest(version, token, userId)) {
        return false;
      }

      const message = getApiErrorMessage(requestError);

      // ==========================================
      // CART ERROR RECOVERY
      // ==========================================

      // A failed response does not necessarily
      // mean the backend mutation failed.
      // Retrieve the latest cart without
      // automatically repeating the mutation.

      try {
        const latestCart = await cartApi.getCart();

        if (isCurrentRequest(version, token, userId)) {
          set({
            cart: latestCart,

            error: message,
          });
        }
      } catch {
        if (isCurrentRequest(version, token, userId)) {
          // Both mutation and reconciliation
          // failed. Do not display stale data.

          set({
            cart: null,

            error:
              "Cart state could not be verified. Refresh your cart before continuing.",
          });
        }
      }

      return false;
    } finally {
      if (isCurrentRequest(version, token, userId)) {
        set({
          isMutating: false,

          activeDishId: null,
        });
      }
    }
  }

  // ==========================================
  // STORE STATE AND ACTIONS
  // ==========================================

  return {
    cart: null,

    isLoading: false,

    isMutating: false,

    activeDishId: null,

    error: null,

    // ==========================================
    // FETCH CART
    // ==========================================

    fetchCart: async () => {
      const auth = useAuthStore.getState();

      if (!auth.token || !auth.user) {
        return false;
      }

      if (get().isMutating) {
        return false;
      }

      cancelActiveFetch();

      const controller = new AbortController();

      activeFetchController = controller;

      const version = ++requestVersion;

      const token = auth.token;

      const userId = auth.user.id;

      set({
        isLoading: true,

        error: null,
      });

      try {
        const cart = await cartApi.getCart({
          signal: controller.signal,
        });

        if (
          controller.signal.aborted ||
          !isCurrentRequest(version, token, userId)
        ) {
          return false;
        }

        set({
          cart,
        });

        return true;
      } catch (requestError) {
        if (
          controller.signal.aborted ||
          !isCurrentRequest(version, token, userId)
        ) {
          return false;
        }

        set({
          cart: null,

          error: getApiErrorMessage(requestError),
        });

        return false;
      } finally {
        if (isCurrentRequest(version, token, userId)) {
          set({
            isLoading: false,
          });
        }

        if (activeFetchController === controller) {
          activeFetchController = null;
        }
      }
    },

    // ==========================================
    // ADD ITEM
    // ==========================================

    addItem: async (dishId, quantity = 1) => {
      if (get().isMutating) {
        return false;
      }

      if (
        !/^D\d{4}$/.test(dishId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        set({
          error: "Invalid dish or quantity.",
        });

        return false;
      }

      return executeMutation(
        () =>
          cartApi.addItem({
            dishId,
            quantity,
          }),

        dishId,
      );
    },

    // ==========================================
    // UPDATE QUANTITY
    // ==========================================

    updateItem: async (dishId, quantity) => {
      if (get().isMutating) {
        return false;
      }

      if (
        !/^D\d{4}$/.test(dishId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        set({
          error: "Quantity must be between 1 and 20.",
        });

        return false;
      }

      return executeMutation(
        () => cartApi.updateItem(dishId, { quantity }),

        dishId,
      );
    },

    // ==========================================
    // REMOVE ITEM
    // ==========================================

    removeItem: async (dishId) => {
      if (get().isMutating) {
        return false;
      }

      if (!/^D\d{4}$/.test(dishId)) {
        set({
          error: "Invalid dish ID.",
        });

        return false;
      }

      return executeMutation(
        () => cartApi.removeItem(dishId),

        dishId,
      );
    },

    // ==========================================
    // CLEAR CART
    // ==========================================

    clearCart: async () => {
      return executeMutation(() => cartApi.clearCart());
    },

    // ==========================================
    // CLEAR ERROR
    // ==========================================

    clearError: () => {
      set({
        error: null,
      });
    },

    // ==========================================
    // RESET STORE
    // ==========================================

    reset: () => {
      ++requestVersion;

      cancelActiveFetch();

      set({
        cart: null,

        isLoading: false,

        isMutating: false,

        activeDishId: null,

        error: null,
      });
    },
  };
});

// ==========================================
// AUTHENTICATION SESSION SYNCHRONIZATION
// ==========================================

useAuthStore.subscribe((state, previousState) => {
  const tokenChanged = state.token !== previousState.token;

  const userChanged = state.user?.id !== previousState.user?.id;

  if (tokenChanged || userChanged) {
    useCartStore.getState().reset();
  }
});
