"use client";

import { useEffect } from "react";
import { useIsWaking, wakeServer } from "@/lib/server";

// Wakes the server when the app opens. It floats, so the page never shifts.
export function ServerNotice() {
  const isWaking = useIsWaking();

  useEffect(() => {
    wakeServer();
  }, []);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex justify-center"
    >
      {isWaking && (
        <p className="rise rounded-lg border border-field bg-page px-4 py-2.5 text-sm">
          Waking up the server. This can take a minute.
        </p>
      )}
    </div>
  );
}
