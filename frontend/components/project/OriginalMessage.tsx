import { findItem } from "@/lib/origin";
import { nextItemId, splitByQuotes } from "@/lib/highlight";
import type { Item, Status } from "@/lib/types";
import { statusWords } from "../Badges";

const underline: Record<Status, string> = {
  confirmed: "decoration-confirmed decoration-solid",
  unclear: "decoration-unclear decoration-dashed",
  missing: "",
};

const filled: Record<Status, string> = {
  confirmed: "bg-confirmed",
  unclear: "bg-unclear",
  missing: "",
};

type Props = {
  message: string;
  items: Item[];
  selectedId: string | null;
  isOpen: boolean;
  isPinned: boolean;
  onToggle: () => void;
  onSelect: (itemId: string) => void;
};

export function OriginalMessage({
  message,
  items,
  selectedId,
  isOpen,
  isPinned,
  onToggle,
  onSelect,
}: Props) {
  return (
    <section
      aria-labelledby="original-title"
      className={`z-10 bg-page @4xl:static @4xl:border-0 @4xl:p-0 ${isPinned ? "sticky top-0 border-b border-line py-3" : ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="original-title"
          className="font-serif text-xl font-semibold text-brand"
        >
          Original message
        </h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="original-text"
          onClick={onToggle}
          className="min-h-11 cursor-pointer px-2 font-medium text-brand underline underline-offset-4 @4xl:hidden"
        >
          {isOpen ? "Hide" : "Show"}
        </button>
      </div>
      <div
        id="original-text"
        className={`mt-2 max-h-[30vh] overflow-y-auto rounded-2xl bg-card p-4 leading-relaxed wrap-anywhere whitespace-pre-wrap @4xl:block @4xl:max-h-[40dvh] @4xl:p-5 ${isOpen ? "" : "hidden"}`}
      >
        {splitByQuotes(message, items).map(({ text, itemIds }, index) => {
          const isSelected = itemIds.includes(selectedId ?? "");
          const item = findItem(items, isSelected ? selectedId : itemIds[0]);
          if (!item) return <span key={index}>{text}</span>;

          const select = () => onSelect(nextItemId(itemIds, selectedId));
          return (
            <span
              key={index}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${text.trim()}. ${statusWords[item.status]}: ${item.text}`}
              data-quotes={itemIds.join(" ")}
              onClick={select}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                select();
              }}
              className={`cursor-pointer rounded-sm underline decoration-2 underline-offset-4 ${isSelected ? `${filled[item.status]} text-on-fill decoration-on-fill` : `${underline[item.status]} hover:bg-page`}`}
            >
              {text}
            </span>
          );
        })}
      </div>
    </section>
  );
}
