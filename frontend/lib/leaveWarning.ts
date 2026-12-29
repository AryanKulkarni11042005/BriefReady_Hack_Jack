import { useEffect } from "react";

let warning: string | null = null;

// Links inside the app call this before they open another page.
export function canLeave() {
  return warning === null || window.confirm(warning);
}

export function useLeaveWarning(text: string | null) {
  useEffect(() => {
    if (text === null) return;
    warning = text;
    const handleUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      warning = null;
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [text]);
}
