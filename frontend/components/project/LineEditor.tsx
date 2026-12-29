import type { ReactNode } from "react";
import { findItem, getOrigin } from "@/lib/origin";
import type { Item } from "@/lib/types";
import { OriginBadge } from "../Badges";
import { TextArea } from "../TextArea";

type Props = {
  id: string;
  label: string;
  line: { text: string; source_item_id: string | null };
  items: Item[];
  onChange: (text: string) => void;
  onRemove: () => void;
  children?: ReactNode;
};

export function LineEditor({
  id,
  label,
  line,
  items,
  onChange,
  onRemove,
  children,
}: Props) {
  const origin = getOrigin(line, items);
  const quote = findItem(items, line.source_item_id)?.quote;
  const isYourWording = origin === "edited" || origin === "filled";

  return (
    <li className="rounded-lg bg-card p-3">
      <div className="flex items-start gap-3">
        {children}
        <TextArea
          id={id}
          singleLine
          aria-label={label}
          value={line.text}
          onChange={onChange}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <OriginBadge origin={origin} />
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="min-h-11 cursor-pointer px-2 text-brand underline underline-offset-4"
        >
          Remove
        </button>
      </div>
      {isYourWording && quote && (
        <p className="text-sm text-muted wrap-anywhere">
          Client&apos;s words: &ldquo;{quote}&rdquo;
        </p>
      )}
    </li>
  );
}
