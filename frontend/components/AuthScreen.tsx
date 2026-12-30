"use client";

import { useState } from "react";
import { useAuth, validateEmail } from "@/lib/auth";
import { Button } from "./Button";
import { PasswordStrength } from "./PasswordStrength";
import { ThemeToggle } from "./ThemeToggle";

export function AuthScreen() {
  const {
    isConfigured,
    continueAsJudge,
    continueAsGuest,
    signInWithEmail,
    signUpWithEmail,
  } = useAuth();

  const [intent, setIntent] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<"judge" | "guest" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  function checkEmailIfEntered() {
    if (email.trim().length === 0) {
      setEmailError(null);
      return;
    }
    setEmailError(validateEmail(email));
  }

  async function handleJudge() {
    setError(null);
    setBusy("judge");
    const result = await continueAsJudge();
    setBusy(null);
    if (result.error) setError(result.error);
  }

  async function handleGuest() {
    setError(null);
    setBusy("guest");
    const result = await continueAsGuest();
    setBusy(null);
    if (result.error) setError(result.error);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const emailErr = validateEmail(email);
    setEmailError(emailErr);
    if (emailErr) return;
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setBusy("email");
    const result =
      intent === "login"
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password);
    setBusy(null);
    if (result.error) setError(result.error);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-6 lg:py-8">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <span className="text-base font-semibold text-ink">BriefReady</span>
          <ThemeToggle />
        </div>

        <h1 className="rise mt-5 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          Sign in to BriefReady
        </h1>
        <p className="rise mt-1.5 text-sm text-muted [animation-delay:60ms]">
          Turn a client&apos;s message into confirmed facts, unclear points,
          questions and a brief.
        </p>

        <div className="rise mt-5 rounded-2xl bg-card p-5 transition-colors duration-500 sm:p-6 [animation-delay:120ms]">
          <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr] md:gap-7">
            {/* Left column: normal email + password login/signup */}
            <div>
              <div className="relative grid grid-cols-2 rounded-lg bg-page p-1 transition-colors duration-500">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-md transition-all duration-500 ease-out ${
                    intent === "signup"
                      ? "translate-x-full bg-neutral-700"
                      : "translate-x-0 bg-ink"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setIntent("login");
                    setError(null);
                  }}
                  className={`relative z-10 min-h-9 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors duration-200 active:scale-[0.98] ${
                    intent === "login"
                      ? "text-on-fill"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIntent("signup");
                    setError(null);
                  }}
                  className={`relative z-10 min-h-9 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors duration-200 active:scale-[0.98] ${
                    intent === "signup"
                      ? "text-white"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Sign up
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-ink"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    onBlur={checkEmailIfEntered}
                    aria-invalid={Boolean(emailError)}
                    disabled={busy !== null}
                    className={`mt-1 min-h-10 w-full rounded-lg border bg-page px-3 text-sm text-ink transition-colors duration-500 focus:outline-none ${
                      emailError
                        ? "border-danger focus:border-danger"
                        : "border-line focus:border-ink"
                    }`}
                  />
                  {emailError && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-danger"
                    >
                      {emailError}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-ink"
                  >
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        intent === "login" ? "current-password" : "new-password"
                      }
                      value={password}
                      onFocus={checkEmailIfEntered}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={busy !== null}
                      className="min-h-10 w-full rounded-lg border border-line bg-page pr-10 pl-3 text-sm text-ink transition-colors duration-500 focus:border-ink focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      disabled={busy !== null}
                      className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted transition-colors duration-200 hover:bg-card hover:text-ink active:scale-95 disabled:cursor-default disabled:opacity-50"
                    >
                      {showPassword ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  {intent === "signup" && password.length > 0 && (
                    <PasswordStrength password={password} email={email} />
                  )}
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg bg-danger/10 p-2.5 text-sm font-medium text-danger"
                  >
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  look="primary"
                  disabled={busy !== null || !isConfigured}
                  className={`w-full overflow-hidden text-sm transition-all duration-500 ease-out ${
                    intent === "signup" ? "bg-neutral-700! text-white!" : "bg-ink!"
                  }`}
                >
                  <span
                    key={intent}
                    style={
                      {
                        "--from": intent === "signup" ? "22px" : "-22px",
                        animationDuration: "450ms",
                      } as React.CSSProperties
                    }
                    className="slide-in inline-block"
                  >
                    {busy === "email"
                      ? intent === "login"
                        ? "Logging in..."
                        : "Creating account..."
                      : intent === "login"
                        ? "Log in"
                        : "Create account"}
                  </span>
                </Button>
              </form>
            </div>

            {/* Right column: judge & guest options */}
            <div className="flex flex-col justify-center gap-4 border-t border-line pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-7">
              <p className="text-xs font-medium tracking-wide text-muted uppercase">
                Quick access
              </p>
              {!isConfigured && (
                <p className="text-sm text-danger">
                  Judge and email login are off, because the Supabase address or
                  key is missing. You can still continue as a guest.
                </p>
              )}

              <div className="space-y-1.5">
                <Button
                  look="soft"
                  disabled={busy !== null || !isConfigured}
                  onClick={handleJudge}
                  className="w-full text-sm"
                >
                  {busy === "judge"
                    ? "Starting judge session..."
                    : "Continue as judge"}
                </Button>
                <p className="text-xs text-muted">
                  One-click anonymous judge session with restaurant template
                </p>
              </div>

              <div className="space-y-1.5">
                <Button
                  look="soft"
                  disabled={busy !== null}
                  onClick={handleGuest}
                  className="w-full text-sm"
                >
                  {busy === "guest"
                    ? "Opening guest mode..."
                    : "Continue as guest"}
                </Button>
                <p className="text-xs text-muted">
                  History is stored locally. To save your history, sign up.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
