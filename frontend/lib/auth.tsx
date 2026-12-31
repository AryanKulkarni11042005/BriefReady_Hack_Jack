"use client";

import type { Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createJudgeSample, notifyProjectsChanged, usesFakeData } from "./api";
import {
  enterGuestMode,
  exitGuestMode,
  getGuestProjects,
  useGuestModeActive,
} from "./guestStore";
import { waitForServer } from "./server";
import { getSupabaseClient } from "./supabase";

export type KnownAccount = {
  email: string;
  name: string | null;
};

const KNOWN_ACCOUNTS_KEY = "briefready-known-accounts";

export function getKnownAccounts(): KnownAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KNOWN_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is KnownAccount =>
        Boolean(a) && typeof a === "object" && typeof (a as KnownAccount).email === "string",
    );
  } catch {
    return [];
  }
}

function rememberAccount(email: string | null | undefined, name: unknown) {
  if (typeof window === "undefined" || !email) return;
  const cleanEmail = email.trim();
  const cleanName = typeof name === "string" && name.trim() ? name.trim() : null;
  const existing = getKnownAccounts().filter(
    (a) => a.email.toLowerCase() !== cleanEmail.toLowerCase(),
  );
  try {
    window.localStorage.setItem(
      KNOWN_ACCOUNTS_KEY,
      JSON.stringify([{ email: cleanEmail, name: cleanName }, ...existing].slice(0, 10)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export type AuthMode = "loading" | "signed-out" | "guest" | "judge" | "user";

type AuthResult = { error: string | null; projectId?: string | null };

type AuthContextValue = {
  mode: AuthMode;
  userEmail: string | null;
  userName: string | null;
  isAnonymous: boolean;
  isConfigured: boolean;
  pendingGuestSync: boolean;
  dismissGuestSync: () => void;
  continueAsJudge: () => Promise<AuthResult>;
  continueAsGuest: () => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthResult>;
  updateUserName: (name: string) => Promise<{ error: string | null }>;
  verifyCurrentPassword: (password: string) => Promise<{ error: string | null }>;
  updatePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const EMAIL_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

export function validateEmail(raw: string): string | null {
  const email = raw.trim();
  if (!email) return "Enter your email address.";
  if (email.length > 254 || /\s/.test(email)) {
    return "Enter a valid email address.";
  }
  const atIndex = email.indexOf("@");
  if (atIndex <= 0 || atIndex !== email.lastIndexOf("@")) {
    return "Enter a valid email address.";
  }
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    domain.length > 253 ||
    domain.includes("..") ||
    !EMAIL_RE.test(email)
  ) {
    return "Enter a valid email address (e.g. name@example.com).";
  }
  return null;
}

const KEYBOARD_SEQUENCES = [
  "qwertyuiop",
  "poiuytrewq",
  "asdfghjkl",
  "lkjhgfdsa",
  "zxcvbnm",
  "mnbvcxz",
  "1qaz2wsx",
  "password",
  "admin",
];

function hasSequentialRun(text: string, minLen: number, digitsOnly: boolean): boolean {
  let asc = 1;
  let desc = 1;
  let repeat = 1;
  for (let i = 1; i < text.length; i++) {
    const prev = text.charCodeAt(i - 1);
    const curr = text.charCodeAt(i);
    const valid = digitsOnly
      ? prev >= 48 && prev <= 57 && curr >= 48 && curr <= 57
      : prev >= 97 && prev <= 122 && curr >= 97 && curr <= 122;

    if (!valid) {
      asc = 1;
      desc = 1;
      repeat = 1;
      continue;
    }

    asc = curr === prev + 1 ? asc + 1 : 1;
    desc = curr === prev - 1 ? desc + 1 : 1;
    repeat = curr === prev ? repeat + 1 : 1;
    if (asc >= minLen || desc >= minLen || repeat >= minLen) return true;
  }
  return false;
}

export function findPasswordIssues(password: string, email: string): string[] {
  if (password.length < 4) return [];
  const lower = password.toLowerCase();
  const issues: string[] = [];

  if (hasSequentialRun(lower, 4, true)) {
    issues.push("Avoid obvious number sequences (e.g. 1234, 9876).");
  }

  const hasKeyboardSeq = KEYBOARD_SEQUENCES.some((seq) => {
    for (let i = 0; i <= seq.length - 4; i++) {
      if (lower.includes(seq.slice(i, i + 4))) return true;
    }
    return false;
  });
  if (hasSequentialRun(lower, 4, false) || hasKeyboardSeq) {
    issues.push("Avoid obvious letter or keyboard sequences (e.g. abcd, qwer).");
  }

  const trimmedEmail = email.trim().toLowerCase();
  const [local = "", domain = ""] = trimmedEmail.split("@");
  const domainMain = domain.split(".")[0] ?? "";
  const clauses = new Set(
    [local, ...local.split(/[._+-]/), domainMain].filter((c) => c.length >= 4),
  );
  if ([...clauses].some((clause) => lower.includes(clause))) {
    issues.push("Avoid using part of your email address.");
  }

  return issues;
}

function mapAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (
    lower.includes("unable to validate email") ||
    lower.includes("invalid format")
  ) {
    return "Enter a valid email address (e.g. name@example.com).";
  }
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }
  if (
    lower.includes("already registered") ||
    lower.includes("already been registered") ||
    lower.includes("user already exists")
  ) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (lower.includes("password") && (lower.includes("weak") || lower.includes("least"))) {
    return "Password is too weak. Use at least 6 characters.";
  }
  if (lower.includes("anonymous sign-ins are disabled")) {
    return "Anonymous sign-ins are not enabled in Supabase Auth yet.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email confirmation is turned on in Supabase. Turn it off in Auth settings.";
  }
  return message || "Something went wrong. Please try again.";
}

// A sleeping server or a lost connection must never lock the login screen.
const JUDGE_WAIT_MS = 15_000;

function giveUpAfter<T>(work: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Took too long.")), ms),
    ),
  ]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const supabase = getSupabaseClient();
  const guestActive = useGuestModeActive();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(() => usesFakeData || supabase === null);
  // Keeps the login screen up until the judge's sample project is ready.
  const [isStartingJudge, setIsStartingJudge] = useState(false);
  const [pendingGuestSync, setPendingGuestSync] = useState(false);

  const dismissGuestSync = useCallback(() => {
    setPendingGuestSync(false);
  }, []);

  useEffect(() => {
    if (usesFakeData || !supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      if (data.session?.user.email) {
        rememberAccount(
          data.session.user.email,
          data.session.user.user_metadata?.full_name,
        );
      }
      setReady(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        if (nextSession?.user.email) {
          rememberAccount(
            nextSession.user.email,
            nextSession.user.user_metadata?.full_name,
          );
        }
        setReady(true);
        notifyProjectsChanged();
      },
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [supabase]);

  const mode: AuthMode = usesFakeData
    ? "guest"
    : !ready
      ? "loading"
      : isStartingJudge
        ? "signed-out"
        : session
        ? session.user.is_anonymous
          ? "judge"
          : "user"
        : guestActive
          ? "guest"
          : "signed-out";

  const continueAsJudge = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) {
      return {
        error:
          "Supabase is not configured. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
      };
    }
    exitGuestMode();
    setIsStartingJudge(true);
    try {
      const { data, error } = await giveUpAfter(
        supabase.auth.signInAnonymously(),
        JUDGE_WAIT_MS,
      );
      if (error || !data.session) {
        setIsStartingJudge(false);
        return { error: mapAuthError(error?.message ?? "Could not start judge session.") };
      }
      setSession(data.session);
      try {
        const { access_token } = data.session;
        const sample = await giveUpAfter(
          waitForServer().then(() => createJudgeSample(access_token)),
          JUDGE_WAIT_MS,
        );
        // Together, so the start page never shows in between.
        startTransition(() => {
          router.push(`/projects/${sample.id}`);
          setIsStartingJudge(false);
        });
        return { error: null, projectId: sample.id };
      } catch {
        // The judge can start already. A late sample still joins the list.
        setIsStartingJudge(false);
        return { error: null, projectId: null };
      }
    } catch {
      setIsStartingJudge(false);
      return {
        error:
          "We couldn't reach the login service. Check your connection and try again.",
      };
    }
  }, [supabase, router]);

  const continueAsGuest = useCallback(async (): Promise<AuthResult> => {
    enterGuestMode();
    notifyProjectsChanged();
    return { error: null };
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: "Supabase is not configured." };
      }
      const emailErr = validateEmail(email);
      if (emailErr) return { error: emailErr };
      exitGuestMode();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { error: mapAuthError(error.message) };
      setSession(data.session ?? null);
      if (getGuestProjects().length > 0) setPendingGuestSync(true);
      notifyProjectsChanged();
      return { error: null };
    },
    [supabase],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: "Supabase is not configured." };
      }
      const emailErr = validateEmail(email);
      if (emailErr) return { error: emailErr };
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return {
          error:
            "Use at least 8 characters with both letters and numbers.",
        };
      }
      const pwdIssues = findPasswordIssues(password, email);
      if (pwdIssues.length > 0) {
        return { error: pwdIssues[0] };
      }
      exitGuestMode();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) return { error: mapAuthError(error.message) };
      if (!data.session) {
        return {
          error:
            "Account created, but email confirmation is enabled in Supabase. Turn off 'Confirm email' in Supabase Auth settings.",
        };
      }
      setSession(data.session);
      if (getGuestProjects().length > 0) setPendingGuestSync(true);
      notifyProjectsChanged();
      return { error: null };
    },
    [supabase],
  );

  const updateUserName = useCallback(
    async (name: string): Promise<{ error: string | null }> => {
      if (!supabase || !session) return { error: "Not signed in." };
      const trimmed = name.trim();
      if (!trimmed) return { error: "Enter a display name." };
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: trimmed },
      });
      if (error) return { error: mapAuthError(error.message) };
      if (data.user) {
        rememberAccount(data.user.email, trimmed);
        setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
      }
      return { error: null };
    },
    [supabase, session],
  );

  const verifyCurrentPassword = useCallback(
    async (password: string): Promise<{ error: string | null }> => {
      if (!supabase || !session?.user.email) {
        return { error: "Not signed in with an email account." };
      }
      if (!password) return { error: "Enter your current password." };
      const { error } = await supabase.auth.signInWithPassword({
        email: session.user.email,
        password,
      });
      if (error) return { error: "Incorrect password." };
      return { error: null };
    },
    [supabase, session],
  );

  const updatePassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string,
    ): Promise<{ error: string | null }> => {
      const check = await verifyCurrentPassword(currentPassword);
      if (check.error) return check;
      if (
        newPassword.length < 8 ||
        !/[A-Za-z]/.test(newPassword) ||
        !/\d/.test(newPassword)
      ) {
        return {
          error: "Use at least 8 characters with both letters and numbers.",
        };
      }
      const issues = findPasswordIssues(
        newPassword,
        session?.user.email ?? "",
      );
      if (issues.length > 0) return { error: issues[0] };
      if (!supabase) return { error: "Supabase is not configured." };
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) return { error: mapAuthError(error.message) };
      return { error: null };
    },
    [supabase, session, verifyCurrentPassword],
  );

  const signOut = useCallback(async () => {
    exitGuestMode();
    setPendingGuestSync(false);
    if (supabase && session) {
      await supabase.auth.signOut();
    }
    setSession(null);
    notifyProjectsChanged();
  }, [supabase, session]);

  const rawName = session?.user.user_metadata?.full_name;
  const userName = typeof rawName === "string" && rawName.trim() ? rawName.trim() : null;

  return (
    <AuthContext.Provider
      value={{
        mode,
        userEmail: session?.user.email ?? null,
        userName,
        isAnonymous: Boolean(session?.user.is_anonymous),
        isConfigured: supabase !== null,
        pendingGuestSync,
        dismissGuestSync,
        continueAsJudge,
        continueAsGuest,
        signInWithEmail,
        signUpWithEmail,
        updateUserName,
        verifyCurrentPassword,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
