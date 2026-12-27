import type { ReactNode } from "react";

import { Utensils, Sparkles, ShieldCheck, Mic, Users } from "lucide-react";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle: string;
}

const features = [
  {
    icon: Sparkles,
    title: "AI-powered recommendations",
    description: "Discover meals that match your cravings.",
  },
  {
    icon: ShieldCheck,
    title: "Safety-first ordering",
    description: "Personalized diet and allergen protection.",
  },
  {
    icon: Mic,
    title: "Voice-enabled experience",
    description: "Order food through natural conversations.",
  },
  {
    icon: Users,
    title: "Smart group ordering",
    description: "Enjoy meals together, without the confusion.",
  },
];

export default function AuthLayout({
  children,
  title,
  subtitle,
}: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Branding section */}
      <section
        className="
          relative hidden overflow-hidden
          bg-primary-dark p-12 text-white lg:flex
          lg:flex-col lg:justify-between xl:p-16
        "
      >
        {/* Decorative background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-green-400/10"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-green-300/10"
        />

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <div className="rounded-2xl bg-white/15 p-3">
            <Utensils size={28} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">Twiggy Genie</h1>

            <p className="text-xs text-green-200">Your AI food companion</p>
          </div>
        </div>

        {/* Main branding content */}
        <div className="relative my-12 max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium">
            <Sparkles size={15} />
            The future of food ordering
          </div>

          <h2 className="text-4xl font-bold leading-tight xl:text-6xl">
            Your cravings.
            <br />
            <span className="text-green-300">Our intelligence.</span>
          </h2>

          <p className="mt-6 text-base leading-relaxed text-green-100">
            Discover, personalize and order your favorite meals with an
            intelligent food companion built around you.
          </p>

          <div className="mt-10 space-y-6">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <div key={feature.title} className="flex items-center gap-4">
                  <div className="rounded-xl bg-white/10 p-3">
                    <Icon size={22} className="text-green-300" />
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">{feature.title}</h3>

                    <p className="mt-1 text-xs text-green-200">
                      {feature.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <footer className="relative border-t border-white/15 pt-6 text-xs text-green-200">
          Powered by Gemini AI & Model Context Protocol
        </footer>
      </section>

      {/* Authentication section */}
      <section className="flex min-h-screen items-center justify-center bg-background px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="rounded-xl bg-primary p-3 text-white">
              <Utensils size={24} />
            </div>

            <h1 className="text-xl font-bold text-primary-dark">
              Twiggy Genie
            </h1>
          </div>

          <header className="mb-8">
            <h2 className="text-3xl font-bold tracking-tight text-text-primary">
              {title}
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              {subtitle}
            </p>
          </header>

          {children}

          <div className="mt-8 flex items-center justify-center gap-2 text-xs text-text-secondary">
            <ShieldCheck size={16} className="text-primary" />
            Secure authentication
          </div>
        </div>
      </section>
    </main>
  );
}
