import { useState } from "react";
import type { SaveStatus } from "@/lib/autosave";
import { TextArea } from "../TextArea";
import { DeleteButton } from "./DeleteButton";

// The states share one place and fade into each other.
const show = (isShown: boolean) =>
  `transition-[opacity,visibility] duration-200 ${isShown ? "" : "invisible opacity-0"}`;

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
    <header className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <h1 className="sr-only">{title}</h1>
      <div className="-ml-2 min-w-0 flex-1 basis-72">
        <TextArea
          singleLine
          aria-label="Project title"
          title="Click to edit the title"
          value={isEmpty ? "" : title}
          onChange={(next) => {
            setIsEmpty(next.trim() === "");
            if (next.trim()) onTitleChange(next);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
          onBlur={() => setIsEmpty(false)}
          look="heading"
        />
      </div>
      {status && (
        <div
          role="status"
          className="mr-auto grid items-center text-sm sm:mr-0 text-muted *:[grid-area:1/1] sm:justify-items-end"
        >
          <span className={show(status === "saving")}>Saving</span>
          <span className={show(status === "saved")}>Saved</span>
          <span
            className={`font-medium text-danger ${show(status === "failed")}`}
          >
            Couldn&apos;t save.{" "}
            <button
              type="button"
              onClick={onRetrySave}
              className="min-h-11 cursor-pointer underline underline-offset-4"
            >
              Try again
            </button>
          </span>
        </div>
      )}
      {id && <DeleteButton id={id} onDeleting={onDeleting} />}
    </header>
  );
}
