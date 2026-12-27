import {
  UserRound,
  MapPin,
  ShieldCheck,
  Wallet,
  AlertTriangle,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";

import { formatCurrency, formatDiet } from "../utils/format";

export default function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);

  return (
    <section className="mx-auto max-w-4xl p-6 sm:p-8">
      <h1 className="text-3xl font-bold">My profile</h1>

      <p className="mt-2 text-sm text-text-secondary">
        Your account and personalized food preferences.
      </p>

      <div className="mt-8 rounded-2xl border border-border bg-white p-6">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-primary-light p-5 text-primary">
            <UserRound size={32} />
          </div>

          <div className="min-w-0">
            <h2 className="wrap-break-word text-xl font-bold">{user?.name}</h2>

            <p className="break-all text-sm text-text-secondary">
              {user?.email}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-background p-5">
            <MapPin className="mb-3 text-primary" />

            <p className="text-sm text-text-secondary">City</p>

            <p className="mt-1 font-semibold">
              {profile?.city ?? "Not configured"}
            </p>
          </div>

          <div className="rounded-xl bg-background p-5">
            <ShieldCheck className="mb-3 text-primary" />

            <p className="text-sm text-text-secondary">Dietary preference</p>

            <p className="mt-1 font-semibold">
              {profile ? formatDiet(profile.diet) : "Not configured"}
            </p>
          </div>

          <div className="rounded-xl bg-background p-5">
            <Wallet className="mb-3 text-primary" />

            <p className="text-sm text-text-secondary">Default budget</p>

            <p className="mt-1 font-semibold">
              {profile
                ? formatCurrency(profile.defaultBudget)
                : "Not configured"}
            </p>
          </div>

          <div className="rounded-xl bg-background p-5">
            <AlertTriangle className="mb-3 text-orange-500" />

            <p className="text-sm text-text-secondary">Recorded allergens</p>

            <div className="mt-2 flex flex-wrap gap-2">
              {!profile ? (
                <span className="text-sm">Not configured</span>
              ) : profile.allergens.length > 0 ? (
                profile.allergens.map((allergen) => (
                  <span
                    key={allergen}
                    className="rounded-full bg-orange-50 px-3 py-1 text-xs font-medium capitalize text-orange-700"
                  >
                    {allergen.replace(/_/g, " ")}
                  </span>
                ))
              ) : (
                <span className="text-sm">No recorded allergens</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-5 text-xs text-text-secondary">
        Profile editing and delivery address management will be available in
        Step 32.13.
      </p>
    </section>
  );
}
