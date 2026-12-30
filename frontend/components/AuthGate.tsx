"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { AuthScreen } from "./AuthScreen";
import { SyncGuestModal } from "./SyncGuestModal";

export function AuthGate({ children }: { children: ReactNode }) {
  const { mode } = useAuth();

  if (mode === "loading") {
    return (
      <p role="status" className="px-4 py-16 text-center text-muted">
        Checking session…
      </p>
    );
  }

  if (mode === "signed-out") {
    return <AuthScreen />;
  }

  return (
    <>
      {children}
      <SyncGuestModal />
    </>
  );
}
