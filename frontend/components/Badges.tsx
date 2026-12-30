import type { Origin } from "@/lib/origin";
import type { Status } from "@/lib/types";

export const statusWords: Record<Status, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

export const originWords: Record<Origin, string> = {
  confirmed: "Confirmed",
  open: "To be confirmed",
  edited: "Edited by you",
  filled: "Filled in by you",
  added: "Added by you",
};

export function OriginLabel({ origin }: { origin: Origin }) {
  return (
    <span
      className={`text-sm ${origin === "confirmed" ? "text-confirmed" : "text-muted"}`}
    >
      {originWords[origin]}
    </span>
  );
}
