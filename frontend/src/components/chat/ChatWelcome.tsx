import {
  Sparkles,
  Flame,
  Leaf,
  Wallet,
  Clock,
  ArrowUpRight,
} from "lucide-react";

import { useAuthStore } from "../../store/auth.store";

interface ChatWelcomeProps {
  onSuggestionClick: (message: string) => void;
}

const suggestions = [
  {
    icon: Flame,
    title: "Something spicy",
    description: "Discover bold and flavorful meals",
    prompt: "Find me something spicy to eat.",
    color: "bg-orange-50 text-orange-600",
  },
  {
    icon: Leaf,
    title: "Healthy meals",
    description: "Fresh and wholesome food options",
    prompt: "Suggest some healthy meals for me.",
    color: "bg-green-50 text-green-600",
  },
  {
    icon: Wallet,
    title: "Under ₹300",
    description: "Delicious food within your budget",
    prompt: "Find me a meal under ₹300 including delivery.",
    color: "bg-blue-50 text-blue-600",
  },
  {
    icon: Clock,
    title: "Quick delivery",
    description: "Find meals with faster delivery",
    prompt: "Find food that can be delivered within 30 minutes.",
    color: "bg-purple-50 text-purple-600",
  },
];

export default function ChatWelcome({ onSuggestionClick }: ChatWelcomeProps) {
  const user = useAuthStore((state) => state.user);

  const firstName = user?.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-10 sm:px-6">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-light text-primary shadow-card">
        <Sparkles size={38} />
      </div>

      <div className="mb-4 rounded-full border border-green-200 bg-green-50 px-4 py-1.5 text-xs font-medium text-primary">
        Your intelligent food companion
      </div>

      <h1 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">
        Hi, {firstName}!
      </h1>

      <h2 className="mt-2 text-center text-2xl font-semibold text-primary sm:text-3xl">
        What are you craving today?
      </h2>

      <p className="mt-4 max-w-md text-center text-sm leading-relaxed text-text-secondary">
        Tell me what you feel like eating. I'll help you discover meals that
        match your taste, dietary preferences and budget.
      </p>

      <div className="mt-9 grid w-full gap-3 sm:grid-cols-2">
        {suggestions.map((suggestion) => {
          const Icon = suggestion.icon;

          return (
            <button
              key={suggestion.title}
              type="button"
              onClick={() => onSuggestionClick(suggestion.prompt)}
              className="group rounded-2xl border border-border bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className={`rounded-xl p-3 ${suggestion.color}`}>
                  <Icon size={22} />
                </div>

                <ArrowUpRight
                  size={18}
                  className="text-gray-400 transition-colors group-hover:text-primary"
                />
              </div>

              <h3 className="text-sm font-semibold">{suggestion.title}</h3>

              <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                {suggestion.description}
              </p>
            </button>
          );
        })}
      </div>

      <p className="mt-7 text-center text-xs text-text-secondary">
        Personalized recommendations. Your preferences always come first.
      </p>
    </div>
  );
}
