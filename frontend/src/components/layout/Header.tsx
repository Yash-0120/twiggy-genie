import { Menu, MapPin, ShieldCheck, ShoppingBag } from "lucide-react";

import { useAuthStore } from "../../store/auth.store";

import { formatDiet } from "../../utils/format";

interface HeaderProps {
  title: string;
  onMenuClick: () => void;
  onCartClick: () => void;
}

export default function Header({
  title,
  onMenuClick,
  onCartClick,
}: HeaderProps) {
  const profile = useAuthStore((state) => state.profile);

  return (
    <header className="flex min-h-17 shrink-0 items-center justify-between gap-3 border-b border-border bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="rounded-lg p-2 text-text-secondary hover:bg-background lg:hidden"
        >
          <Menu size={23} />
        </button>

        <h2 className="truncate text-lg font-bold">{title}</h2>
      </div>

      <div className="flex items-center gap-3 sm:gap-5">
        <div className="flex items-center gap-1.5 text-sm">
          <MapPin size={17} className="text-primary" />

          <span className="font-medium">{profile?.city || "Select city"}</span>
        </div>

        {profile && (
          <div className="hidden items-center gap-2 rounded-full bg-primary-light px-3 py-1.5 text-xs font-medium text-primary-dark sm:flex">
            <ShieldCheck size={15} />

            {formatDiet(profile.diet)}
          </div>
        )}

        <button
          type="button"
          onClick={onCartClick}
          aria-label="Open cart"
          className="rounded-xl border border-border p-2.5 text-primary hover:bg-primary-light xl:hidden"
        >
          <ShoppingBag size={20} />
        </button>
      </div>
    </header>
  );
}
