import { useState } from "react";
import type { FormEvent } from "react";

import { Link, Navigate, useNavigate } from "react-router-dom";

import {
  UserRound,
  Mail,
  LockKeyhole,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Check,
  MapPin,
  IndianRupee,
  ShieldCheck,
} from "lucide-react";

import { toast } from "sonner";

import AuthLayout from "../components/auth/AuthLayout";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

import { useAuthStore } from "../store/auth.store";

import type { Diet, City, Allergen } from "../types/auth.types";

const diets: { value: Diet; label: string }[] = [
  { value: "veg", label: "Vegetarian" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-vegetarian" },
];

const cities: City[] = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

const allergenOptions: {
  value: Allergen;
  label: string;
}[] = [
  { value: "gluten", label: "Gluten" },
  { value: "tree_nut", label: "Tree nuts" },
  { value: "peanut", label: "Peanuts" },
  { value: "soy", label: "Soy" },
  { value: "dairy", label: "Dairy" },
  { value: "egg", label: "Egg" },
  { value: "shellfish", label: "Shellfish" },
];

export default function RegisterPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [diet, setDiet] = useState<Diet | "">("");
  const [city, setCity] = useState<City | "">("");
  const [allergens, setAllergens] = useState<Allergen[]>([]);

  const [allergensReviewed, setAllergensReviewed] = useState(false);

  const [budget, setBudget] = useState("500");

  const [localError, setLocalError] = useState<string | null>(null);

  const register = useAuthStore((state) => state.register);

  const isLoading = useAuthStore((state) => state.isLoading);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const error = useAuthStore((state) => state.error);

  const clearError = useAuthStore((state) => state.clearError);

  function resetErrors() {
    setLocalError(null);
    clearError();
  }

  function toggleAllergen(value: Allergen) {
    setAllergens((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value],
    );

    setAllergensReviewed(false);
    resetErrors();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading) return;

    resetErrors();

    if (step === 1) {
      if (name.trim().length < 2) {
        setLocalError("Please enter at least two characters for your name.");
        return;
      }

      if (password.length < 8) {
        setLocalError("Password must contain at least 8 characters.");
        return;
      }

      if (new TextEncoder().encode(password).length > 72) {
        setLocalError("Password is too long.");
        return;
      }

      if (password !== confirmPassword) {
        setLocalError("Passwords do not match.");
        return;
      }

      setStep(2);
      return;
    }

    if (!diet || !city) {
      setLocalError("Please select your dietary preference and city.");
      return;
    }

    if (!allergensReviewed) {
      setLocalError("Please review and confirm your allergen preferences.");
      return;
    }

    const defaultBudget = Number(budget);

    if (
      !Number.isInteger(defaultBudget) ||
      defaultBudget < 1 ||
      defaultBudget > 100000
    ) {
      setLocalError("Please enter a valid budget between ₹1 and ₹100,000.");
      return;
    }

    try {
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        diet,
        allergens,
        city,
        defaultBudget,
      });

      if (useAuthStore.getState().isAuthenticated) {
        setPassword("");
        setConfirmPassword("");

        toast.success("Your Twiggy Genie account is ready!");

        navigate("/app", {
          replace: true,
        });
      }
    } catch {
      // API errors are handled by the authentication store.
    }
  }

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  const displayedError = localError || error;

  return (
    <AuthLayout
      title={step === 1 ? "Create your account" : "Make it yours"}
      subtitle={
        step === 1
          ? "Start your personalized AI food ordering journey."
          : "Help Genie understand your food preferences."
      }
    >
      {/* Registration progress */}
      <div className="mb-7 flex items-center gap-3">
        {[1, 2].map((item) => (
          <div key={item} className="flex flex-1 items-center gap-2">
            <div
              className={`
                flex h-8 w-8 shrink-0
                items-center justify-center
                rounded-full text-sm font-semibold
                ${
                  step >= item
                    ? "bg-primary text-white"
                    : "bg-gray-200 text-gray-500"
                }
              `}
            >
              {step > item ? <Check size={16} /> : item}
            </div>

            <span className="text-xs font-medium">
              {item === 1 ? "Account" : "Preferences"}
            </span>
          </div>
        ))}
      </div>

      <div className="mb-7 h-1.5 overflow-hidden rounded-full bg-gray-200">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{
            width: step === 1 ? "50%" : "100%",
          }}
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {displayedError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-danger"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />

            <p>{displayedError}</p>
          </div>
        )}

        {step === 1 ? (
          <>
            <Input
              label="Full name"
              name="name"
              placeholder="Enter your full name"
              autoComplete="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                resetErrors();
              }}
              icon={<UserRound size={18} />}
              minLength={2}
              maxLength={100}
              required
            />

            <Input
              label="Email address"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                resetErrors();
              }}
              icon={<Mail size={18} />}
              maxLength={254}
              required
            />

            <Input
              label="Password"
              name="password"
              type="password"
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                resetErrors();
              }}
              icon={<LockKeyhole size={18} />}
              minLength={8}
              required
            />

            <Input
              label="Confirm password"
              name="confirmPassword"
              type="password"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                resetErrors();
              }}
              icon={<LockKeyhole size={18} />}
              required
            />

            <Button type="submit" fullWidth>
              Continue
              <ArrowRight size={18} />
            </Button>
          </>
        ) : (
          <>
            {/* Dietary preferences */}
            <fieldset disabled={isLoading}>
              <legend className="mb-3 text-sm font-semibold">
                Dietary preference
              </legend>

              <div className="grid grid-cols-2 gap-3">
                {diets.map((option) => (
                  <label
                    key={option.value}
                    className={`
                      flex cursor-pointer items-center
                      gap-2 rounded-xl border p-3 text-sm
                      transition-colors
                      ${
                        diet === option.value
                          ? "border-primary bg-primary-light text-primary-dark"
                          : "border-border bg-white"
                      }
                    `}
                  >
                    <input
                      type="radio"
                      name="diet"
                      value={option.value}
                      checked={diet === option.value}
                      onChange={() => {
                        setDiet(option.value);
                        resetErrors();
                      }}
                      className="accent-primary"
                      required
                    />

                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Allergens */}
            <fieldset disabled={isLoading}>
              <legend className="mb-2 text-sm font-semibold">
                Food allergens
              </legend>

              <p className="mb-3 text-xs text-text-secondary">
                Select all ingredients you are allergic to.
              </p>

              <div className="flex flex-wrap gap-2">
                {allergenOptions.map((option) => {
                  const selected = allergens.includes(option.value);

                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleAllergen(option.value)}
                      className={`
                        inline-flex items-center gap-1.5
                        rounded-full border px-3 py-2
                        text-xs font-medium transition-colors
                        ${
                          selected
                            ? "border-primary bg-primary-light text-primary-dark"
                            : "border-border bg-white text-text-secondary"
                        }
                      `}
                    >
                      {selected && <Check size={14} />}

                      {option.label}
                    </button>
                  );
                })}
              </div>

              <label className="mt-4 flex items-start gap-2 text-xs leading-relaxed">
                <input
                  type="checkbox"
                  checked={allergensReviewed}
                  onChange={(event) => {
                    setAllergensReviewed(event.target.checked);
                    resetErrors();
                  }}
                  className="mt-0.5 accent-primary"
                  required
                />
                I have reviewed my allergen selections. Leaving all options
                unselected means no known allergens from this list.
              </label>
            </fieldset>

            {/* City */}
            <div className="space-y-2">
              <label
                htmlFor="register-city"
                className="block text-sm font-medium"
              >
                Your city
              </label>

              <div className="relative">
                <MapPin
                  size={18}
                  className="absolute left-3 top-3.5 text-text-secondary"
                  aria-hidden="true"
                />

                <select
                  id="register-city"
                  value={city}
                  onChange={(event) => {
                    setCity(event.target.value as City);
                    resetErrors();
                  }}
                  disabled={isLoading}
                  className="w-full rounded-xl border border-border bg-white py-3 pl-11 pr-4 text-sm"
                  required
                >
                  <option value="">Select your city</option>

                  {cities.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Budget */}
            <Input
              label="Default meal budget (₹)"
              type="number"
              name="budget"
              value={budget}
              onChange={(event) => {
                setBudget(event.target.value);
                resetErrors();
              }}
              icon={<IndianRupee size={18} />}
              min={1}
              max={100000}
              step={1}
              disabled={isLoading}
              required
            />

            <div className="flex items-start gap-3 rounded-xl bg-primary-light p-3 text-xs leading-relaxed text-primary-dark">
              <ShieldCheck size={20} className="shrink-0" />

              <p>
                Genie uses your preferences to filter meals and check orders
                against recorded allergens. Always verify ingredients with the
                restaurant if you have a serious food allergy.
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                variant="secondary"
                disabled={isLoading}
                onClick={() => {
                  resetErrors();
                  setStep(1);
                }}
              >
                <ArrowLeft size={16} />
                Back
              </Button>

              <Button type="submit" fullWidth isLoading={isLoading}>
                {isLoading ? "Creating account..." : "Create account"}
              </Button>
            </div>
          </>
        )}
      </form>

      <div className="my-7 border-t border-border" />

      <p className="text-center text-sm text-text-secondary">
        Already have an account?{" "}
        <Link
          to="/login"
          onClick={clearError}
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
