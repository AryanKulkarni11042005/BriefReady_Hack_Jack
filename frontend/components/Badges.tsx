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

const looks: Record<Origin, string> = {
  confirmed: "border-confirmed text-confirmed",
  open: "border-dashed border-field text-muted",
  edited: "border-field text-ink",
  filled: "border-field text-ink",
  added: "border-field text-ink",
};

export function OriginBadge({ origin }: { origin: Origin }) {
  return (
    <span
      className={`inline-block shrink-0 rounded border bg-page px-2 py-0.5 text-sm ${looks[origin]}`}
    >
      {originWords[origin]}
    </span>
  );
}
