import { motion } from "motion/react";
import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";

const tabs = [
  { id: "review", name: "Review" },
  { id: "brief", name: "Brief" },
  { id: "questions", name: "Questions" },
  { id: "message", name: "Message to client" },
] as const;

export type TabId = (typeof tabs)[number]["id"];
export type Direction = -1 | 0 | 1;

const indexOf = (id: TabId) => tabs.findIndex((tab) => tab.id === id);

export const getDirection = (from: TabId, to: TabId) =>
  Math.sign(indexOf(to) - indexOf(from)) as Direction;

type ListProps = { selected: TabId; onSelect: (id: TabId) => void };

export function TabList({ selected, onSelect }: ListProps) {
  function handleKeyDown(event: KeyboardEvent) {
    const current = indexOf(selected);
    const target = {
      ArrowRight: (current + 1) % tabs.length,
      ArrowLeft: (current + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onSelect(tabs[target].id);
    document.getElementById(`tab-${tabs[target].id}`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Project"
      onKeyDown={handleKeyDown}
      className="flex gap-1 rounded-full bg-card p-1 sm:w-fit"
    >
      {tabs.map(({ id, name }) => {
        const isSelected = id === selected;
        return (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={isSelected ? "tab-panel" : undefined}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(id)}
            className={`relative min-h-11 flex-auto cursor-pointer rounded-full px-2 text-sm font-medium transition-colors duration-150 sm:px-5 ${isSelected ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {isSelected && (
              <motion.span
                layoutId="tab-marker"
                layoutDependency={selected}
                transition={{ duration: 0.2, ease: "easeOut" }}
                style={{ borderRadius: 999 }}
                className="absolute inset-0 border border-line bg-page"
              />
            )}
            <span className="relative">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

type PanelProps = {
  ref: Ref<HTMLDivElement>;
  selected: TabId;
  direction: Direction;
  children: ReactNode;
};

export function TabPanel({ ref, selected, direction, children }: PanelProps) {
  return (
    <div
      id="tab-panel"
      ref={ref}
      role="tabpanel"
      aria-labelledby={`tab-${selected}`}
      className="@container mt-8"
    >
      <div
        key={selected}
        className={direction ? "slide-in" : ""}
        style={{ "--from": `${direction * 8}px` } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
