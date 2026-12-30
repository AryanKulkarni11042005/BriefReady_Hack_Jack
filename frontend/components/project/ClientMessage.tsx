import { useEffect, useRef, useState, type ReactNode } from "react";
import { nextItemId, splitByQuotes, type Segment } from "@/lib/highlight";
import { findItem } from "@/lib/origin";
import type { Item, Status } from "@/lib/types";
import { statusWords } from "../Badges";
import { messageBox, messageHeading, messageText } from "../messageStyles";

const lines: Record<Status, string> = {
  confirmed: "decoration-confirmed",
  unclear: "decoration-unclear decoration-dashed",
  missing: "",
};

const tints: Record<Status, string> = {
  confirmed: "bg-confirmed/25",
  unclear: "bg-unclear/25",
  missing: "",
};

const laneOffsets = [
  "underline-offset-[4px]",
  "underline-offset-[7px]",
  "underline-offset-[10px]",
];

const linkButton =
  "min-h-11 md:min-h-9 cursor-pointer px-2 text-sm text-muted underline underline-offset-4 hover:text-ink";

export type MessageView = "short" | "all" | "hidden";

type Props = {
  message: string;
  items: Item[];
  activeId: string | null;
  selectedId: string | null;
  view: MessageView;
  isPinned: boolean;
  actions: ReactNode;
  onView: (view: MessageView) => void;
  onSelect: (itemId: string) => void;
  onPoint: (itemId: string | null) => void;
};

export function ClientMessage({
  message,
  items,
  activeId,
  selectedId,
  view,
  isPinned,
  actions,
  onView,
  onSelect,
  onPoint,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [isCut, setIsCut] = useState(false);
  const segments = splitByQuotes(message, items);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setIsCut(element.scrollHeight > element.clientHeight + 1),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // One tab stop per quote, even if overlaps cut it into several parts.
  const isFirstPart = (index: number) =>
    segments.findIndex(
      (s) => s.quotes[0]?.id === segments[index].quotes[0].id,
    ) === index;

  function renderWords({ text, quotes }: Segment) {
    return quotes.reduce<ReactNode>((inner, { id, lane }) => {
      const status = findItem(items, id)?.status ?? "missing";
      return (
        <span
          data-quote={id}
          className={`underline decoration-2 transition-colors duration-150 [text-decoration-skip-ink:none] ${lines[status]} ${laneOffsets[lane]} ${id === activeId ? tints[status] : ""}`}
        >
          {inner}
        </span>
      );
    }, text);
  }

  return (
    <section
      aria-labelledby="message-title"
      data-message-section
      className={`bg-page ${isPinned && view !== "all" ? "sticky top-0 z-10" : "relative z-10"}`}
    >
      <div className={`relative border border-transparent ${messageBox}`}>
        <div
          aria-hidden
          data-message-box
          className="absolute -inset-px origin-top rounded-2xl border border-line bg-card"
        />
        <div className={`relative ${messageHeading}`}>
          <h2 id="message-title" className="mr-auto text-sm text-muted">
            Client&apos;s message
          </h2>
          {actions}
          {(isCut || view === "all") && (
            <button
              type="button"
              aria-controls="message-text"
              onClick={() => onView(view === "all" ? "short" : "all")}
              className={linkButton}
            >
              {view === "all" ? "Show less" : "Show all"}
            </button>
          )}
          <button
            type="button"
            aria-expanded={view !== "hidden"}
            aria-controls="message-text"
            onClick={() => onView(view === "hidden" ? "short" : "hidden")}
            className={`${linkButton} md:hidden`}
          >
            {view === "hidden" ? "Show" : "Hide"}
          </button>
        </div>
        <div
          id="message-text"
          ref={box}
          data-message
          className={`relative overflow-y-auto ${messageText} ${view === "all" ? "" : "max-h-28 md:max-h-42"} ${view === "hidden" ? "hidden md:block" : ""}`}
        >
          {segments.map((segment, index) => {
            const { text, quotes } = segment;
            if (quotes.length === 0) return <span key={index}>{text}</span>;

            const isSelected = quotes.some(({ id }) => id === selectedId);
            const item = findItem(
              items,
              isSelected ? selectedId : quotes[0].id,
            );
            const select = () => onSelect(nextItemId(quotes, selectedId));
            const point = () => onPoint(isSelected ? selectedId : quotes[0].id);
            const mouse = {
              onClick: select,
              onMouseEnter: point,
              onMouseLeave: () => onPoint(null),
              className: "cursor-pointer",
            };
            if (!isFirstPart(index) || !item) {
              return (
                <span key={index} {...mouse}>
                  {renderWords(segment)}
                </span>
              );
            }
            return (
              <span
                key={index}
                {...mouse}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`${text.trim()}. ${statusWords[item.status]}: ${item.text}`}
                onFocus={point}
                onBlur={() => onPoint(null)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  select();
                }}
              >
                {renderWords(segment)}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
