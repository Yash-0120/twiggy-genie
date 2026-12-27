import { toast } from "sonner";

import { useCartStore } from "../store/cart.store";
import { useChatStore } from "../store/chat.store";

// ==========================================
// REUSABLE ADD TO CART HOOK
// ==========================================

export function useAddToCart() {
  const isMutating = useCartStore((state) => state.isMutating);

  const isLoading = useCartStore((state) => state.isLoading);

  const activeDishId = useCartStore((state) => state.activeDishId);

  const isStreaming = useChatStore((state) => state.isStreaming);

  const isCartBusy = isMutating || isLoading || isStreaming;

  // ==========================================
  // ADD DISH TO CART
  // ==========================================

  async function handleAddToCart(dishId: string): Promise<void> {
    const cartState = useCartStore.getState();

    const chatState = useChatStore.getState();

    if (chatState.isStreaming) {
      toast.info("Please wait until Genie finishes responding.");

      return;
    }

    if (cartState.isMutating || cartState.isLoading) {
      return;
    }

    // Invalidate any previous order preview.

    chatState.clearOrderPreview();

    // Send authenticated request to backend.

    const success = await cartState.addItem(dishId, 1);

    if (success) {
      toast.success("Dish added to your cart");

      return;
    }

    const error = useCartStore.getState().error;

    if (error) {
      toast.error(error);
    }
  }

  return {
    handleAddToCart,

    isCartBusy,

    activeDishId,

    isMutating,
  };
}
