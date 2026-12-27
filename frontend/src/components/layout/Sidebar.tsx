import {
  Utensils,
  Sparkles,
  Compass,
  Package,
  UserRound,
  Plus,
  LogOut,
  X,
} from "lucide-react";

import { NavLink } from "react-router-dom";

import { useAuthStore } from "../../store/auth.store";

interface SidebarProps {
  onClose?: () => void;
  onNewChat: () => void;
}

const navigation = [
  {
    label: "Genie AI",
    path: "/app",
    icon: Sparkles,
  },
  {
    label: "Explore",
    path: "/app/explore",
    icon: Compass,
  },
  {
    label: "My orders",
    path: "/app/orders",
    icon: Package,
  },
  {
    label: "My profile",
    path: "/app/profile",
    icon: UserRound,
  },
];

export default function Sidebar({ onClose, onNewChat }: SidebarProps) {
  const user = useAuthStore((state) => state.user);

  const logout = useAuthStore((state) => state.logout);

  return (
    <aside className="flex h-full min-h-0 w-64 shrink-0 flex-col border-r border-border bg-white">
      {/* Branding */}
      <div className="flex shrink-0 items-center gap-3 px-5 py-6">
        <div className="rounded-2xl bg-linear-to-br from-primary to-primary-dark p-3 text-white shadow-card">
          <Utensils size={23} />
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold tracking-tight text-primary-dark">Twiggy Genie</h1>

          <p className="text-[11px] text-text-secondary">
            Your AI food companion
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-text-secondary hover:bg-background lg:hidden"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* New conversation */}
      <div className="shrink-0 px-4">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose?.();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
        >
          <Plus size={19} />
          New chat
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="mt-6 min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end
              onClick={onClose}
              className={({ isActive }) => `
                flex items-center gap-3
                rounded-xl px-3 py-3
                text-sm font-medium
                transition-colors
                ${
                  isActive
                    ? "bg-primary-light font-semibold text-primary-dark"
                    : "text-text-secondary hover:bg-background hover:text-text-primary"
                }
              `}
            >
              <Icon size={19} />

              {item.label}
            </NavLink>
          );
        })}
      </nav>

      {/* Account */}
      <div className="shrink-0 border-t border-border p-4">
        <p className="mb-4 rounded-lg bg-background px-3 py-2 text-xs text-text-secondary">Demo mode · Simulated orders</p>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light font-bold text-primary">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {user?.name || "User"}
            </p>

            <p className="truncate text-xs text-text-secondary">
              {user?.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-text-secondary transition-colors hover:bg-red-50 hover:text-danger"
        >
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </aside>
  );
}
