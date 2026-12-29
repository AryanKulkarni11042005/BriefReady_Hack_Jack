import { useSyncExternalStore } from "react";

// Text kept in the browser. If storage is blocked, it is kept in memory instead.
export function createBrowserStore(
  kind: "localStorage" | "sessionStorage",
  key: string,
) {
  let value: string | null = null;
  let isBlocked = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  function read() {
    if (value === null) {
      try {
        value = window[kind].getItem(key) ?? "";
      } catch {
        isBlocked = true;
        value = "";
      }
    }
    return value;
  }

  function write(next: string) {
    value = next;
    try {
      window[kind].setItem(key, next);
    } catch {
      isBlocked = true;
    }
    notify();
  }

  function handleOtherTab(event: StorageEvent) {
    if (event.key !== key) return;
    value = event.newValue ?? "";
    notify();
  }

  function subscribe(listener: () => void) {
    if (listeners.size === 0) window.addEventListener("storage", handleOtherTab);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0)
        window.removeEventListener("storage", handleOtherTab);
    };
  }

  return {
    read,
    write,
    isBlocked: () => isBlocked,
    useValue: () => useSyncExternalStore(subscribe, read, () => ""),
  };
}
