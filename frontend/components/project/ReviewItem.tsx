import { useState } from "react";
import { findLine, getAnswer } from "@/lib/briefLines";
import { focusSoon } from "@/lib/dom";
import { getOrigin, type Origin } from "@/lib/origin";
import type { Brief, Item, Status } from "@/lib/types";
import { originWords, statusWords } from "../Badges";
import { TextArea } from "../TextArea";
import { BoxBorder } from "./BoxBorder";

const activeTints: Record<Status, string> = {
  confirmed: "bg-confirmed/15",
  unclear: "bg-unclear/15",
  missing: "bg-card",
};

const yourWords: Origin[] = ["filled", "edited"];
const smallButton =
  "min-h-11 cursor-pointer px-2 text-sm text-muted underline underline-offset-4 hover:text-ink";

type Props = {
  item: Item;
  brief: Brief;
  isActive: boolean;
  onPoint: (itemId: string | null) => void;
  onSelect: (itemId: string) => void;
  onFill: (item: Item, answer: string) => void;
};

export function ReviewItem({
  item,
  brief,
  isActive,
  onPoint,
  onSelect,
  onFill,
}: Props) {
  const { id, status, text, quote, note } = item;
  const line = findLine(brief, id);
  const origin = line && getOrigin(line, [item]);
  const canFill = status !== "confirmed" && !!line;
  const isFilled = origin === "filled";
  const [draft, setDraft] = useState<string | null>(null);
  const isEditing = draft !== null && canFill;

  function choose() {
    onSelect(id);
    if (!canFill) return;
    setDraft(isEditing ? null : getAnswer(line, item));
    if (!isEditing) focusSoon(`answer-${id}`);
  }

  function close() {
    setDraft(null);
    focusSoon(`choose-${id}`);
  }

  const look =
    status === "missing"
      ? "relative rounded-lg px-3"
      : "border-b border-line px-2";

  return (
    <li
      id={`item-${id}`}
      data-item={id}
      onMouseEnter={() => onPoint(id)}
      onMouseLeave={() => onPoint(null)}
      onFocus={() => onPoint(id)}
      onBlur={() => onPoint(null)}
      className={`scroll-mt-[46vh] scroll-mb-4 transition-colors duration-150 md:scroll-mt-96 ${look} ${isActive ? activeTints[status] : ""}`}
    >
      {status === "missing" && <BoxBorder id={id} isSolid={isFilled} />}
      <button
        id={`choose-${id}`}
        type="button"
        disabled={status === "missing" && !canFill}
        aria-expanded={canFill ? isEditing : undefined}
        aria-pressed={canFill ? undefined : isActive}
        onClick={choose}
        className="block min-h-11 w-full cursor-pointer py-3 text-left wrap-anywhere disabled:cursor-default"
      >
        <span className="sr-only">{statusWords[status]}: </span>
        <span className="flex items-baseline justify-between gap-3">
          <span
            className={`min-w-0 ${status === "missing" && !isFilled ? "text-muted" : "font-medium"}`}
          >
            {text}
          </span>
          {canFill && !isFilled && !isEditing && (
            <span className="shrink-0 text-sm text-muted">Fill in</span>
          )}
        </span>
        {quote && (
          <span
            data-item-quote={id}
            className="mt-1 block font-serif text-[0.9375rem] leading-normal"
          >
            &ldquo;{quote}&rdquo;
          </span>
        )}
        {note && !isFilled && (
          <span className="mt-1 block text-sm text-muted">{note}</span>
        )}
        {isFilled && !isEditing && (
          <span className="mt-1 block">{getAnswer(line!, item)}</span>
        )}
        {origin && yourWords.includes(origin) && (
          <span className="mt-1 block text-sm text-muted">
            {originWords[origin]}
          </span>
        )}
        {!line && (
          <span className="mt-1 block text-sm text-muted">
            Not in the brief
          </span>
        )}
      </button>

      {isEditing && (
        <div className="rise pb-3">
          <label htmlFor={`answer-${id}`} className="text-sm text-muted">
            Your answer
          </label>
          <TextArea
            id={`answer-${id}`}
            singleLine
            value={draft}
            onChange={(answer) => {
              setDraft(answer);
              onFill(item, answer);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              event.preventDefault();
              close();
            }}
            className="mt-1"
          />
        </div>
      )}

      {(isEditing || isFilled) && (
        <div className="-mt-2 flex justify-end pb-1">
          {isFilled && (
            <button
              type="button"
              aria-label={`Undo your answer for ${text}`}
              onClick={() => {
                onFill(item, "");
                close();
              }}
              className={smallButton}
            >
              Undo
            </button>
          )}
          {isEditing && (
            <button type="button" onClick={close} className={smallButton}>
              Done
            </button>
          )}
        </div>
      )}
    </li>
  );
}
