import { useState } from "react";
import type { FormEvent } from "react";

import { Link, Navigate, useNavigate } from "react-router-dom";

import { Mail, LockKeyhole, ArrowRight, AlertCircle } from "lucide-react";

import { toast } from "sonner";

import AuthLayout from "../components/auth/AuthLayout";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

import { useAuthStore } from "../store/auth.store";

export default function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const login = useAuthStore((state) => state.login);

  const isLoading = useAuthStore((state) => state.isLoading);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const error = useAuthStore((state) => state.error);

  const clearError = useAuthStore((state) => state.clearError);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading) return;

    clearError();

    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
      });

      if (useAuthStore.getState().isAuthenticated) {
        setPassword("");

        toast.success("Welcome to Twiggy Genie!");

        navigate("/app", {
          replace: true,
        });
      }
    } catch {
      // Authentication errors are handled by the store.
    }
  }

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue your personalized food ordering experience."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-danger"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />

            <p>{error}</p>
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          name="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            clearError();
          }}
          icon={<Mail size={18} />}
          disabled={isLoading}
          maxLength={254}
          required
        />

        <Input
          label="Password"
          type="password"
          name="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            clearError();
          }}
          icon={<LockKeyhole size={18} />}
          disabled={isLoading}
          required
        />

        <Button type="submit" fullWidth isLoading={isLoading} className="mt-2">
          {isLoading ? "Signing in..." : "Sign in"}

          {!isLoading && <ArrowRight size={18} />}
        </Button>
      </form>

      <div className="my-7 border-t border-border" />

      <p className="text-center text-sm text-text-secondary">
        New to Twiggy Genie?{" "}
        <Link
          to="/register"
          onClick={clearError}
          className="font-semibold text-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
