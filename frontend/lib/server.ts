import { useSyncExternalStore } from "react";
import { ApiError, isServerAwake } from "./api";

// The free server sleeps when nobody uses it and needs about a minute to wake.
const NOTICE_AFTER_MS = 1500;
const RETRY_MS = 3000;
const GIVE_UP_MS = 120_000;
// After this long without a check, it may have gone back to sleep.
const TRUST_MS = 5 * 60_000;

let isWaking = false;
let lastAwake: number | null = null;
let running: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function setIsWaking(next: boolean) {
  isWaking = next;
  listeners.forEach((listener) => listener());
}

async function wake() {
  const start = Date.now();
  const notice = setTimeout(() => setIsWaking(true), NOTICE_AFTER_MS);
  try {
    while (Date.now() - start < GIVE_UP_MS) {
      if (await isServerAwake()) {
        lastAwake = Date.now();
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
    return false;
  } finally {
    clearTimeout(notice);
    setIsWaking(false);
    running = null;
  }
}

export function wakeServer() {
  running ??= wake();
  return running;
}

export async function waitForServer() {
  if (lastAwake !== null && Date.now() - lastAwake < TRUST_MS) return;
  if (!(await wakeServer())) throw new ApiError("NETWORK");
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useIsWaking = () =>
  useSyncExternalStore(
    subscribe,
    () => isWaking,
    () => false,
  );
