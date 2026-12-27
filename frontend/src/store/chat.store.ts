import { create } from "zustand";

import { chatApi } from "../api/chat.api";

import { useAuthStore } from "./auth.store";
import { useCartStore } from "./cart.store";

import type {
  ChatMessage,
  ChatMessageStatus,
  OrderPreview,
  ToolTrace,
} from "../types/chat.types";

import type {
  ChatFoodResults,
  GenieFoodResults,
} from "../types/food-result.types";

// ==========================================
// CHAT STORE TYPES
// ==========================================

interface ChatState {
  messages: ChatMessage[];

  conversationId: string | null;

  orderPreview: OrderPreview | null;

  isStreaming: boolean;

  error: string | null;

  sendMessage: (message: string) => Promise<void>;

  stopStreaming: () => void;

  newChat: () => Promise<void>;

  clearError: () => void;

  clearOrderPreview: () => void;

  reset: () => void;
}

// ==========================================
// REQUEST MANAGEMENT
// ==========================================

let activeController: AbortController | null = null;

let requestVersion = 0;

const MAX_RESTAURANT_RESULTS = 12;

const MAX_DISH_RESULTS = 12;

// ==========================================
// CREATE CHAT MESSAGE
// ==========================================

function createMessage(
  role: "user" | "assistant",
  content: string,
  status: ChatMessageStatus,
): ChatMessage {
  return {
    id: crypto.randomUUID(),

    role,

    content,

    status,

    createdAt: new Date().toISOString(),

    toolTraces: [],

    ...(role === "assistant"
      ? {
          foodResults: {
            restaurants: [],
            dishes: [],
          },
        }
      : {}),
  };
}

// ==========================================
// MERGE STRUCTURED FOOD RESULTS
// ==========================================

function mergeFoodResults(
  existing: ChatFoodResults | undefined,

  incoming: GenieFoodResults,
): ChatFoodResults {
  const restaurants = new Map(
    (existing?.restaurants ?? []).map((restaurant) => [
      restaurant.id,
      restaurant,
    ]),
  );

  const dishes = new Map(
    (existing?.dishes ?? []).map((dish) => [dish.id, dish]),
  );

  for (const restaurant of incoming.restaurants) {
    if (!restaurant.availability.isAvailable) {
      restaurants.delete(restaurant.id);

      continue;
    }

    if (!restaurant.hasCompatibleDishes) {
      restaurants.delete(restaurant.id);

      continue;
    }

    if (
      restaurants.has(restaurant.id) ||
      restaurants.size < MAX_RESTAURANT_RESULTS
    ) {
      restaurants.set(restaurant.id, restaurant);
    }
  }

  for (const dish of incoming.dishes) {
    if (!dish.availability.isAvailable) {
      dishes.delete(dish.id);

      continue;
    }

    if (dishes.has(dish.id) || dishes.size < MAX_DISH_RESULTS) {
      dishes.set(dish.id, dish);
    }
  }

  return {
    restaurants: [...restaurants.values()],

    dishes: [...dishes.values()],
  };
}

// ==========================================
// UPDATE MCP TOOL TRACES
// ==========================================

function updateToolTraces(
  traces: ToolTrace[],

  incoming: ToolTrace,
): ToolTrace[] {
  if (incoming.status === "started") {
    return [...traces, incoming];
  }

  let index = -1;

  for (let i = traces.length - 1; i >= 0; i--) {
    if (
      traces[i].toolName === incoming.toolName &&
      traces[i].status === "started"
    ) {
      index = i;

      break;
    }
  }

  if (index === -1) {
    return [...traces, incoming];
  }

  return traces.map((trace, currentIndex) =>
    currentIndex === index ? { ...trace, ...incoming } : trace,
  );
}

// ==========================================
// ZUSTAND CHAT STORE
// ==========================================

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],

  conversationId: null,

  orderPreview: null,

  isStreaming: false,

  error: null,

  // ==========================================
  // SEND CHAT MESSAGE
  // ==========================================

  sendMessage: async (rawMessage) => {
    const message = rawMessage.trim();

    if (!message || get().isStreaming) {
      return;
    }

    // Prevent conflicting cart operations.

    const cartState = useCartStore.getState();

    if (cartState.isMutating) {
      set({
        error: "Please wait until your cart update finishes.",
      });

      return;
    }

    if (message.length > 4000) {
      set({
        error: "Messages cannot exceed 4,000 characters.",
      });

      return;
    }

    const auth = useAuthStore.getState();

    const token = auth.token;

    const userId = auth.user?.id;

    if (!token || !userId) {
      set({
        error: "Please sign in to continue.",
      });

      return;
    }

    const version = ++requestVersion;

    const controller = new AbortController();

    activeController = controller;

    const userMessage = createMessage("user", message, "completed");

    const assistantMessage = createMessage("assistant", "", "streaming");

    const conversationId = get().conversationId;

    // ==========================================
    // VERIFY ACTIVE REQUEST
    // ==========================================

    function isCurrentRequest() {
      const currentAuth = useAuthStore.getState();

      return (
        requestVersion === version &&
        currentAuth.user?.id === userId &&
        currentAuth.token === token &&
        !controller.signal.aborted
      );
    }

    // ==========================================
    // UPDATE CURRENT ASSISTANT MESSAGE
    // ==========================================

    function updateAssistant(updater: (message: ChatMessage) => ChatMessage) {
      if (!isCurrentRequest()) return;

      set((state) => ({
        messages: state.messages.map((item) =>
          item.id === assistantMessage.id ? updater(item) : item,
        ),
      }));
    }

    // ==========================================
    // HANDLE REQUEST FAILURE
    // ==========================================

    function failRequest(errorMessage: string) {
      if (!isCurrentRequest()) return;

      updateAssistant((item) => ({
        ...item,

        status: "failed",

        error: errorMessage,

        foodResults: undefined,
      }));

      set({
        error: errorMessage,

        orderPreview: null,
      });
    }

    set((state) => ({
      messages: [...state.messages, userMessage, assistantMessage],

      isStreaming: true,

      error: null,

      orderPreview: null,
    }));

    try {
      await chatApi.streamChat({
        request: {
          message,

          ...(conversationId ? { conversationId } : {}),
        },

        token,

        signal: controller.signal,

        callbacks: {
          // Conversation initialization.

          onConversation: (id) => {
            if (!isCurrentRequest()) return;

            set({
              conversationId: id,
            });
          },

          // Streaming assistant text.

          onTextDelta: (text) => {
            updateAssistant((item) => ({
              ...item,

              content: item.content + text,
            }));
          },

          // ==========================================
          // LIVE MCP TOOL TRACES
          // ==========================================

          onToolTrace: (trace) => {
            if (!isCurrentRequest()) return;

            updateAssistant((item) => ({
              ...item,

              toolTraces: updateToolTraces(item.toolTraces, trace),
            }));

            // Synchronize after cart mutations.

            if (
              trace.toolName === "add_to_cart" &&
              (trace.status === "completed" || trace.status === "failed")
            ) {
              void useCartStore.getState().fetchCart();
            }
          },

          // ==========================================
          // STRUCTURED FOOD RESULTS
          // ==========================================

          onFoodResults: (results) => {
            updateAssistant((item) => ({
              ...item,

              foodResults: mergeFoodResults(item.foodResults, results),
            }));
          },

          // ==========================================
          // SECURE ORDER PREVIEW
          // ==========================================

          onOrderPreview: (preview) => {
            if (!isCurrentRequest()) return;

            set({
              orderPreview: preview,
            });
          },

          // Invalidate outdated preview.

          onPreviewInvalidated: () => {
            if (!isCurrentRequest()) return;

            set({
              orderPreview: null,
            });
          },

          // ==========================================
          // COMPLETED ASSISTANT RESPONSE
          // ==========================================

          onComplete: (event) => {
            if (!isCurrentRequest()) return;

            updateAssistant((item) => ({
              ...item,

              content: event.response,

              status: "completed",

              metrics: event.metrics,
            }));

            set({
              conversationId: event.conversationId,
            });
          },

          // Handle streaming errors.

          onError: (event) => {
            failRequest(event.message);
          },
        },
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        failRequest(
          error instanceof Error
            ? error.message
            : "Unable to communicate with Genie.",
        );
      }
    } finally {
      if (isCurrentRequest()) {
        // Final backend cart reconciliation.

        const synchronized = await useCartStore.getState().fetchCart();

        if (isCurrentRequest()) {
          const cart = useCartStore.getState().cart;

          const preview = get().orderPreview;

          // Validate the preview against
          // the latest confirmed cart.

          if (
            preview &&
            (!synchronized ||
              !cart ||
              cart.version !== preview.cartVersion ||
              !cart.safety.canProceedToPreview)
          ) {
            set({
              orderPreview: null,
            });
          }
        }
      }

      if (requestVersion === version) {
        activeController = null;

        set({
          isStreaming: false,
        });
      }
    }
  },

  // ==========================================
  // STOP STREAMING
  // ==========================================

  stopStreaming: () => {
    if (!get().isStreaming) return;

    requestVersion++;

    activeController?.abort();

    activeController = null;

    set((state) => ({
      isStreaming: false,

      orderPreview: null,

      messages: state.messages.map((message) =>
        message.status === "streaming"
          ? {
              ...message,

              status: "cancelled" as const,

              foodResults: undefined,
            }
          : message,
      ),

      error:
        "Response stopped. Check your cart before sending another request.",
    }));

    // Capture the authentication session.

    const stoppedToken = useAuthStore.getState().token;

    const stoppedUserId = useAuthStore.getState().user?.id;

    const stoppedVersion = requestVersion;

    // Immediate cart reconciliation.

    void useCartStore.getState().fetchCart();

    // Delayed reconciliation for operations
    // that may finish after interruption.

    setTimeout(() => {
      const auth = useAuthStore.getState();

      const cartState = useCartStore.getState();

      if (
        !stoppedToken ||
        auth.token !== stoppedToken ||
        auth.user?.id !== stoppedUserId ||
        requestVersion !== stoppedVersion ||
        get().isStreaming ||
        cartState.isMutating
      ) {
        return;
      }

      void cartState.fetchCart();
    }, 3000);
  },

  // ==========================================
  // START NEW CONVERSATION
  // ==========================================

  newChat: async () => {
    const previousConversationId = get().conversationId;

    // Do not interrupt an active request
    // by starting a new conversation.

    if (get().isStreaming) {
      return;
    }

    requestVersion++;

    activeController?.abort();

    activeController = null;

    set({
      messages: [],

      conversationId: null,

      orderPreview: null,

      isStreaming: false,

      error: null,
    });

    if (previousConversationId && useAuthStore.getState().isAuthenticated) {
      try {
        await chatApi.deleteConversation(previousConversationId);
      } catch {
        // Local conversation has been reset.
        // Server-side conversations expire
        // automatically.
      }
    }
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
  // CLEAR ORDER PREVIEW
  // ==========================================

  clearOrderPreview: () => {
    set({
      orderPreview: null,
    });
  },

  // ==========================================
  // RESET CHAT STORE
  // ==========================================

  reset: () => {
    requestVersion++;

    activeController?.abort();

    activeController = null;

    set({
      messages: [],

      conversationId: null,

      orderPreview: null,

      isStreaming: false,

      error: null,
    });
  },
}));

// ==========================================
// USER SESSION ISOLATION
// ==========================================

useAuthStore.subscribe((state, previousState) => {
  if (
    state.token !== previousState.token ||
    state.user?.id !== previousState.user?.id
  ) {
    useChatStore.getState().reset();
  }
});

// ==========================================
// CART AND ORDER PREVIEW SYNCHRONIZATION
// ==========================================

useCartStore.subscribe((state, previousState) => {
  const chatState = useChatStore.getState();

  const preview = chatState.orderPreview;

  if (!preview) return;

  // During streaming, the final reconciliation
  // validates the latest preview and cart together.

  if (chatState.isStreaming) return;

  // Ignore loading-state-only changes.

  if (state.cart === previousState.cart) {
    return;
  }

  // Invalidate preview when cart state
  // cannot be verified.

  if (!state.cart) {
    chatState.clearOrderPreview();

    return;
  }

  // Invalidate outdated or unsafe previews.

  if (
    state.cart.version !== preview.cartVersion ||
    !state.cart.safety.canProceedToPreview
  ) {
    chatState.clearOrderPreview();
  }
});
