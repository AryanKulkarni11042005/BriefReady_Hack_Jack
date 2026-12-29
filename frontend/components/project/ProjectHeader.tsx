import { useState } from "react";
import type { SaveStatus } from "@/lib/autosave";
import { DeleteButton } from "./DeleteButton";

type Props = {
  id: string | null;
  title: string;
  status: SaveStatus | null;
  onTitleChange: (title: string) => void;
  onRetrySave: () => void;
  onDeleting: () => void;
};

export function ProjectHeader({
  id,
  title,
  status,
  onTitleChange,
  onRetrySave,
  onDeleting,
}: Props) {
  // An empty title is never saved. Leaving the field brings the last one back.
  const [isEmpty, setIsEmpty] = useState(false);

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 className="sr-only">{title}</h1>
      <input
        aria-label="Project title"
        value={isEmpty ? "" : title}
        onChange={(event) => {
          const next = event.target.value;
          setIsEmpty(next.trim() === "");
          if (next.trim()) onTitleChange(next);
        }}
        onBlur={() => setIsEmpty(false)}
        className="min-h-11 w-full min-w-0 flex-1 basis-72 rounded-lg border border-line px-3 font-serif text-2xl font-semibold text-brand hover:border-brand"
      />
      <div role="status" className="min-w-14 text-muted">
        {status === "saving" && "Saving"}
        {status === "saved" && "Saved"}
        {status === "failed" && (
          <span className="font-medium text-missing">
            Couldn&apos;t save.{" "}
            <button
              type="button"
              onClick={onRetrySave}
              className="min-h-11 cursor-pointer underline underline-offset-4"
            >
              Try again
            </button>
          </span>
        )}
      </div>
      {id && <DeleteButton id={id} onDeleting={onDeleting} />}
    </header>
  );
}
