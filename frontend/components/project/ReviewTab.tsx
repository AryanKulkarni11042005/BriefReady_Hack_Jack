import { useLayoutEffect, useRef, useState } from "react";
import { fillIn } from "@/lib/briefLines";
import { playReveal, prefersNoMotion, scrollWordsIntoView } from "@/lib/reveal";
import type { Item, Project, ProjectPatch, Status } from "@/lib/types";
import { statusWords } from "../Badges";
import { ClientMessage } from "./ClientMessage";
import { Readiness } from "./Readiness";
import { ReviewItem } from "./ReviewItem";
import type { TabId } from "./Tabs";

const groups: { status: Status; look: string; hint: string; empty: string }[] = [
  {
    status: "confirmed",
    look: "border-confirmed text-confirmed",
    hint: "The client said this clearly.",
    empty: "The client didn't confirm anything.",
  },
  {
    status: "unclear",
    look: "border-unclear text-unclear",
    hint: "Mentioned, but it needs more detail.",
    empty: "Nothing is unclear.",
  },
  {
    status: "missing",
    look: "border-dashed border-field text-muted",
    hint: "The client didn't mention this.",
    empty: "Nothing important is missing.",
  },
];

type Props = {
  project: Project;
  isNew: boolean;
  selectedId: string | null;
  onSelect: (itemId: string) => void;
  onEdit: (patch: ProjectPatch) => void;
  onGo: (tab: TabId) => void;
  onPlayed: () => void;
};

export function ReviewTab({
  project,
  isNew,
  selectedId,
  onSelect,
  onEdit,
  onGo,
  onPlayed,
}: Props) {
  const { items, original_message: message, brief } = project;
  const root = useRef<HTMLDivElement>(null);
  const reveal = useRef<{ end: () => void } | null>(null);
  const [isPlaying, setIsPlaying] = useState(
    () => isNew && !prefersNoMotion(),
  );
  const [pointedId, setPointedId] = useState<string | null>(null);
  const [view, setView] = useState<"short" | "all" | "hidden">("short");
  const activeId = pointedId ?? selectedId;

  useLayoutEffect(() => {
    if (!isPlaying || !root.current) return;
    const running = playReveal(root.current, message, items, () => {
      setIsPlaying(false);
      onPlayed();
    });
    reveal.current = running;
    return running.stop;
    // Only starting and stopping matters: the message and items never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  function pointAtItem(itemId: string | null) {
    setPointedId(itemId);
    if (itemId && root.current && !isPlaying) {
      scrollWordsIntoView(root.current, itemId);
    }
  }

  function selectItem(itemId: string) {
    if (view === "hidden") setView("short");
    onSelect(itemId);
    requestAnimationFrame(() => {
      if (root.current) scrollWordsIntoView(root.current, itemId);
    });
  }

  function selectWords(itemId: string) {
    onSelect(itemId);
    document
      .getElementById(`item-${itemId}`)
      ?.scrollIntoView({ block: "nearest" });
  }

  function handleReveal() {
    if (isPlaying) return reveal.current?.end();
    window.scrollTo({ top: 0 });
    setView("short");
    setIsPlaying(true);
  }

  return (
    <div ref={root}>
      <ClientMessage
        message={message}
        items={items}
        activeId={isPlaying ? null : activeId}
        selectedId={selectedId}
        view={view}
        isPinned
        onView={setView}
        onSelect={selectWords}
        onPoint={setPointedId}
        actions={
          <button
            type="button"
            data-reveal-button
            onClick={handleReveal}
            className="min-h-11 min-w-16 cursor-pointer px-2 text-sm text-muted underline underline-offset-4 hover:text-ink motion-reduce:hidden"
          >
            {isPlaying ? "Skip" : "Replay"}
          </button>
        }
      />

      <div className="mt-6">
        <Readiness project={project} onGo={onGo} />
      </div>

      <div className="mt-8 grid gap-8 @2xl:grid-cols-3 @2xl:gap-6 @4xl:gap-10">
        {groups.map(({ status, look, hint, empty }) => {
          const group = items.filter((item) => item.status === status);
          return (
            <section key={status} aria-labelledby={`group-${status}`}>
              <h2
                id={`group-${status}`}
                className={`border-t-2 pt-2 font-semibold ${look}`}
              >
                {statusWords[status]} ({group.length})
              </h2>
              <p className="text-sm text-muted">
                {group.length > 0 ? hint : empty}
              </p>
              <ul className={`mt-2 ${status === "missing" ? "space-y-2" : ""}`}>
                {group.map((item: Item) => (
                  <ReviewItem
                    key={item.id}
                    item={item}
                    brief={brief}
                    isActive={!isPlaying && item.id === activeId}
                    onPoint={pointAtItem}
                    onSelect={selectItem}
                    onFill={(filled, answer) =>
                      onEdit({ brief: fillIn(brief, filled, answer) })
                    }
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
