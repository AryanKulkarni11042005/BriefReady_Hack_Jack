"use client";

import { findPasswordIssues } from "@/lib/auth";

const PASSWORD_RULES = [
  { label: "8+ characters", test: (p: string) => p.length >= 8 },
  {
    label: "Upper & lowercase",
    test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p),
  },
  { label: "A number", test: (p: string) => /\d/.test(p) },
  { label: "A symbol", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export function PasswordStrength({
  password,
  email,
}: {
  password: string;
  email: string;
}) {
  const issues = findPasswordIssues(password, email);
  const rawPassed = PASSWORD_RULES.filter((r) => r.test(password)).length;
  const passed = issues.length > 0 ? Math.min(rawPassed, 1) : rawPassed;
  const label =
    password.length === 0
      ? "Enter a password"
      : passed <= 1
        ? "Weak"
        : passed === 2
          ? "Fair"
          : passed === 3
            ? "Good"
            : "Strong";

  const barColor =
    passed <= 1
      ? "bg-danger"
      : passed === 2
        ? "bg-unclear"
        : "bg-confirmed";

  const labelColor =
    password.length === 0
      ? "text-muted"
      : passed <= 1
        ? "text-danger"
        : passed === 2
          ? "text-unclear"
          : "text-confirmed";

  return (
    <div
      style={{ animationDuration: "250ms" } as React.CSSProperties}
      className="rise mt-2.5 rounded-lg bg-page p-2.5 transition-colors duration-500"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-1 rounded-full transition-all duration-300 ${
                password.length > 0 && idx < passed ? barColor : "bg-line"
              }`}
            />
          ))}
        </div>
        <span
          className={`text-xs font-medium transition-colors duration-300 ${labelColor}`}
        >
          {label}
        </span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <li
              key={rule.label}
              className={`flex items-center gap-1.5 transition-colors duration-200 ${
                ok ? "text-confirmed" : "text-muted"
              }`}
            >
              <span aria-hidden="true">{ok ? "✓" : "○"}</span>
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
      {issues.length > 0 && (
        <ul
          role="alert"
          className="mt-2 space-y-0.5 text-xs font-medium text-danger"
        >
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
