import { useEffect, useState } from "react";
import { prefersNoMotion } from "./motion";

const DURATION_MS = 900;

// Shows a text as if it is typed in quickly. Any key or click finishes it.
export function useTyping(text: string) {
  const [count, setCount] = useState<number | null>(null);
  const isTyping = count !== null;
  const { length } = text;

  useEffect(() => {
    if (!isTyping) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function type(now) {
      const progress = (now - start) / DURATION_MS;
      if (progress >= 1) return setCount(null);
      setCount(Math.max(0, Math.floor(progress * length)));
      frame = requestAnimationFrame(type);
    });

    const finish = () => setCount(null);
    const handleKey = (event: KeyboardEvent) => {
      finish();
      const isShortcut = event.ctrlKey || event.metaKey || event.altKey;
      if (event.key !== "Tab" && !isShortcut) event.preventDefault();
    };
    document.addEventListener("keydown", handleKey, true);
    document.addEventListener("pointerdown", finish, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKey, true);
      document.removeEventListener("pointerdown", finish, true);
    };
  }, [isTyping, length]);

  return {
    isTyping,
    shown: isTyping ? text.slice(0, count) : text,
    startTyping: () => {
      if (!prefersNoMotion()) setCount(0);
    },
  };
}
