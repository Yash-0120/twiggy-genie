import { useState } from "react";

import { Outlet, useLocation, useNavigate } from "react-router-dom";

import { toast } from "sonner";

import Sidebar from "./Sidebar";
import Header from "./Header";
import CartPanel from "../cart/CartPanel";
import OrderPreviewModal from "../orders/OrderPreviewModal";

import { useCheckoutStore } from "../../store/checkout.store";
import { useChatStore } from "../../store/chat.store";

const pageTitles: Record<string, string> = {
  "/app": "Genie AI",
  "/app/explore": "Explore food",
  "/app/orders": "My orders",
  "/app/profile": "My profile",
};

export interface WorkspaceContext {
  chatVersion: number;
}

export default function AppLayout() {
  const location = useLocation();

  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);

  const [chatVersion, setChatVersion] = useState(0);

  const newChat = useChatStore((state) => state.newChat);

  const placementUncertain = useCheckoutStore((state) => state.placementUncertain);

  const title = pageTitles[location.pathname] || "Twiggy Genie";

  function handleNewChat() {
    if (useChatStore.getState().isStreaming) {
      toast.info("Stop the current response before starting a new chat.");

      setSidebarOpen(false);
      navigate("/app");

      return;
    }

    void newChat();

    setChatVersion((previous) => previous + 1);

    setSidebarOpen(false);

    navigate("/app");
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <div className="hidden h-full lg:block">
        <Sidebar onNewChat={handleNewChat} />
      </div>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <div className="relative h-full w-64 max-w-[85vw] shadow-elevated">
            <Sidebar
              onClose={() => setSidebarOpen(false)}
              onNewChat={handleNewChat}
            />
          </div>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Header
          title={title}
          onMenuClick={() => setSidebarOpen(true)}
          onCartClick={() => setCartOpen(true)}
        />

        {placementUncertain && (
          <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Order placement is uncertain. New checkout is blocked for this session. Check order history before trying again.
          </div>
        )}
        <div className="flex min-h-0 flex-1">
          {/* Current page */}
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
            <Outlet context={{ chatVersion }} />
          </main>

          {/* Desktop cart */}
          <div className="hidden h-full xl:block">
            <CartPanel />
          </div>
        </div>
      </div>

      {/* Mobile and tablet cart */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button
            type="button"
            aria-label="Dismiss cart"
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <div className="absolute right-0 top-0 h-full w-full max-w-sm shadow-elevated">
            <CartPanel onClose={() => setCartOpen(false)} />
          </div>
        </div>
      )}
      <OrderPreviewModal />
    </div>
  );
}
