import { useState } from "react";

import { useOutletContext } from "react-router-dom";

import { toast } from "sonner";
import { useCheckoutStore } from "../store/checkout.store";
import { useCartStore } from "../store/cart.store";
import { formatCurrency } from "../utils/format";
import { AlertCircle, X, ShieldCheck } from "lucide-react";

import ChatWelcome from "../components/chat/ChatWelcome";
import ChatComposer from "../components/chat/ChatComposer";
import ChatMessageList from "../components/chat/ChatMessageList";

import { useChatStore } from "../store/chat.store";

import type { WorkspaceContext } from "../components/layout/AppLayout";

function GenieWorkspace() {
  const [message, setMessage] = useState("");

  const messages = useChatStore((state) => state.messages);

  const isStreaming = useChatStore((state) => state.isStreaming);

  const error = useChatStore((state) => state.error);

  const orderPreview = useChatStore((state) => state.orderPreview);

  const sendMessage = useChatStore((state) => state.sendMessage);

  const stopStreaming = useChatStore((state) => state.stopStreaming);

  const clearError = useChatStore((state) => state.clearError);

  const checkoutOpen = useCheckoutStore((state) => state.isOpen);
  const checkoutLoading = useCheckoutStore((state) => state.isLoading);
  const placementUncertain = useCheckoutStore((state) => state.placementUncertain);
  const cartLoading = useCartStore((state) => state.isLoading);
  const cartMutating = useCartStore((state) => state.isMutating);

  async function handleReviewPreview() {
    const checkout = useCheckoutStore.getState();
    const chat = useChatStore.getState();
    if (checkout.isOpen || checkout.isLoading || chat.isStreaming || !chat.orderPreview) return;
    if (checkout.placementUncertain) {
      toast.error("Check your order history before attempting another order.");
      return;
    }
    const success = await checkout.openCheckout("genie", chat.orderPreview.confirmationId);
    const current = useCheckoutStore.getState();
    if (!success && !current.isOpen && current.error) toast.error(current.error);
  }

  function handleSend() {
    const content = message.trim();

    if (!content || isStreaming) return;
    const checkout = useCheckoutStore.getState();
    if (checkout.isOpen || checkout.isLoading) return;
    if (useCartStore.getState().isMutating) {
      toast.info("Wait until your cart finishes updating.");
      return;
    }

    setMessage("");

    void sendMessage(content);
  }

  function handleSuggestionClick(prompt: string) {
    if (isStreaming) return;

    setMessage(prompt);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Welcome screen or conversation */}
      {messages.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="my-auto w-full">
            <ChatWelcome onSuggestionClick={handleSuggestionClick} />
          </div>
        </div>
      ) : (
        <ChatMessageList messages={messages} isStreaming={isStreaming} />
      )}

      {/* Bottom workspace */}
      <div className="shrink-0 pt-3">
        {/* Request error */}
        {error && (
          <div
            role="alert"
            className="mx-auto mb-3 flex w-full max-w-3xl items-start gap-3 px-4 sm:px-6"
          >
            <div className="flex w-full items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-danger">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />

              <p className="flex-1 wrap-break-word">{error}</p>

              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss error"
                className="shrink-0"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Temporary secure checkout notice */}
        {orderPreview && !isStreaming && (
          <div className="mx-auto mb-3 w-full max-w-3xl px-4 sm:px-6">
            <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-primary-light p-4 text-sm text-primary-dark">
              <ShieldCheck size={21} className="shrink-0" />

              <div>
                <p className="font-semibold">Order preview received</p>

                <p className="mt-1 text-xs leading-relaxed">
                  Review the total of {formatCurrency(orderPreview.totalAmount)} before approving. No order has been placed.
                </p>
                <button
                  type="button"
                  disabled={checkoutOpen || checkoutLoading || placementUncertain || cartLoading || cartMutating}
                  onClick={() => void handleReviewPreview()}
                  className="mt-3 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
                >
                  Review order
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Chat input */}
        <ChatComposer
          message={message}
          onMessageChange={setMessage}
          onSend={handleSend}
          onStop={stopStreaming}
          isLoading={isStreaming}
        />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { chatVersion } = useOutletContext<WorkspaceContext>();

  return <GenieWorkspace key={chatVersion} />;
}
