import type { ReactNode } from "react";
import { findItem, getOrigin } from "@/lib/origin";
import type { Item } from "@/lib/types";
import { OriginLabel } from "../Badges";
import { IconButton } from "../IconButton";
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
    <div className="group flex items-start gap-1">
      {children}
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3">
        <div className="min-w-0 flex-1 basis-64">
          <TextArea
            id={id}
            singleLine
            look="plain"
            aria-label={label}
            value={line.text}
            onChange={onChange}
          />
          {isYourWording && quote && (
            <p className="px-2 pb-1 text-sm text-muted wrap-anywhere">
              Client&apos;s words:{" "}
              <span className="font-serif">&ldquo;{quote}&rdquo;</span>
            </p>
          )}
        </div>
        <OriginLabel origin={origin} />
      </div>
      <IconButton
        icon="remove"
        label={`Remove ${label}`}
        onClick={onRemove}
        className="group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
      />
    </div>
  );
}
