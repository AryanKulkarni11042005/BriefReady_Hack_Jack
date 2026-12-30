import type { KeyboardEvent, ReactNode } from "react";

const tabs = [
  { id: "review", name: "Review" },
  { id: "brief", name: "Brief" },
  { id: "questions", name: "Questions" },
  { id: "message", name: "Message to client" },
] as const;

export type TabId = (typeof tabs)[number]["id"];

type Props = {
  selected: TabId;
  onSelect: (id: TabId) => void;
  children: ReactNode;
};

export function Tabs({ selected, onSelect, children }: Props) {
  function handleKeyDown(event: KeyboardEvent) {
    const current = tabs.findIndex(({ id }) => id === selected);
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
    <div className="min-w-0">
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
              className={`min-h-11 flex-auto cursor-pointer rounded-full px-2 text-sm font-medium sm:px-5 ${isSelected ? "bg-page text-ink ring-1 ring-line" : "text-muted hover:text-ink"}`}
            >
              {name}
            </button>
          );
        })}
      </div>
      <div
        id="tab-panel"
        role="tabpanel"
        aria-labelledby={`tab-${selected}`}
        className="@container pt-4"
      >
        {children}
      </div>
    </div>
  );
}
