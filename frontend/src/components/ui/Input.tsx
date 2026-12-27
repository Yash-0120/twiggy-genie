import { useId, useState } from "react";

import type { InputHTMLAttributes, ReactNode } from "react";

import { Eye, EyeOff } from "lucide-react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: ReactNode;
}

export default function Input({
  label,
  error,
  icon,
  type = "text",
  id,
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";

  return (
    <div className="w-full space-y-2">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-text-primary"
      >
        {label}
      </label>

      <div className="relative">
        {icon && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-3 flex items-center text-text-secondary"
          >
            {icon}
          </div>
        )}

        <input
          {...props}
          id={inputId}
          type={isPassword && showPassword ? "text" : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`
            w-full rounded-xl border bg-white
            px-4 py-3 text-sm
            text-text-primary
            placeholder:text-gray-400
            outline-none transition-all
            focus:border-primary
            focus:ring-2 focus:ring-primary/10
            ${icon ? "pl-11" : ""}
            ${isPassword ? "pr-12" : ""}
            ${error ? "border-danger" : "border-border"}
            ${className}
          `}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((previous) => !previous)}
            className="absolute inset-y-0 right-3 flex items-center text-text-secondary"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>

      {error && (
        <p id={`${inputId}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
