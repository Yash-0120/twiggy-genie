import { Users, Link2, ShieldCheck, Wallet } from "lucide-react";

import Button from "../components/ui/Button";

const features = [
  {
    icon: Link2,
    title: "Invite your friends",
    description: "Share a link to start a group order.",
  },
  {
    icon: ShieldCheck,
    title: "Personalized food safety",
    description: "Respect every member's diet and allergens.",
  },
  {
    icon: Wallet,
    title: "Smart bill splitting",
    description: "Calculate each member's share.",
  },
];

export default function GroupPage() {
  return (
    <section className="mx-auto max-w-5xl p-6 sm:p-8">
      <div className="mb-6 inline-flex rounded-2xl bg-primary-light p-4 text-primary">
        <Users size={30} />
      </div>

      <h1 className="text-3xl font-bold">Better food, together.</h1>

      <p className="mt-2 text-sm text-text-secondary">
        Plan meals with friends using intelligent group ordering.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {features.map((feature) => {
          const Icon = feature.icon;

          return (
            <div
              key={feature.title}
              className="rounded-2xl border border-border bg-white p-5"
            >
              <Icon size={27} className="mb-4 text-primary" />

              <h2 className="font-semibold">{feature.title}</h2>

              <p className="mt-2 text-sm text-text-secondary">
                {feature.description}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-2xl border border-border bg-white p-8 text-center">
        <h2 className="text-xl font-bold">Start a group order</h2>

        <p className="mb-5 mt-2 text-sm text-text-secondary">
          Group ordering functionality is coming in Phase 15.
        </p>

        <Button disabled>
          <Users size={18} />
          Create group
        </Button>
      </div>
    </section>
  );
}
