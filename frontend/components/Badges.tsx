import type { Origin } from "@/lib/origin";
import type { Status } from "@/lib/types";

export const statusWords: Record<Status, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

const statusColours: Record<Status, string> = {
  confirmed: "border-confirmed text-confirmed",
  unclear: "border-unclear text-unclear",
  missing: "border-missing text-missing",
};

const yourOwn = "border-dashed border-field text-ink";

const origins: Record<Origin, { word: string; colour: string }> = {
  confirmed: { word: "Confirmed", colour: statusColours.confirmed },
  open: { word: "To be confirmed", colour: statusColours.unclear },
  edited: { word: "Edited by you", colour: yourOwn },
  filled: { word: "Filled in by you", colour: yourOwn },
  added: { word: "Added by you", colour: yourOwn },
};

function Badge({ word, colour }: { word: string; colour: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded border bg-page px-2 py-0.5 text-sm font-medium ${colour}`}
    >
      {word}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge word={statusWords[status]} colour={statusColours[status]} />;
}

export function OriginBadge({ origin }: { origin: Origin }) {
  return <Badge {...origins[origin]} />;
}
