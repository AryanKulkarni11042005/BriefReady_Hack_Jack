"use client";

import { useEffect, useState } from "react";
import { Button } from "./Button";

export function CopyButton({ label, text }: { label: string; text: string }) {
  const [result, setResult] = useState("");

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(""), 3000);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("Copied");
    } catch {
      setResult("Couldn't copy. Select the text and copy it yourself.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={copy}>{label}</Button>
      <span role="status" className="text-sm font-medium text-brand">
        {result}
      </span>
    </div>
  );
}
