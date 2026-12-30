"use client";

import { useEffect, useState } from "react";
import { Button } from "./Button";
import { Tick } from "./Tick";

type Props = { label: string; text: string; look?: "primary" | "secondary" };

export function CopyButton({ label, text, look }: Props) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const isCopied = result === "copied";

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 3000);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  // Both labels share one place, so the button keeps its size.
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button look={look} aria-label={label} onClick={copy}>
        <span aria-hidden className="grid place-items-center *:[grid-area:1/1]">
          <span
            className={`transition-opacity duration-150 ${isCopied ? "opacity-0" : ""}`}
          >
            {label}
          </span>
          {isCopied && (
            <span className="flex items-center gap-1.5">
              <Tick />
              Copied
            </span>
          )}
        </span>
      </Button>
      <span
        role="status"
        className={result === "failed" ? "text-sm" : "sr-only"}
      >
        {isCopied && "Copied"}
        {result === "failed" &&
          "Couldn't copy. Select the text and copy it yourself."}
      </span>
    </div>
  );
}
