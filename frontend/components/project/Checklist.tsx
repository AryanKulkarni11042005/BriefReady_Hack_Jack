import { focusSoon } from "@/lib/dom";
import { nextId } from "@/lib/projectText";
import type { ChecklistItem, Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { LineEditor } from "./LineEditor";

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

export function Checklist({ project, onEdit }: Props) {
  const { checklist, items } = project;

  function change(id: string, update: Partial<ChecklistItem>) {
    onEdit({
      checklist: checklist.map((entry) =>
        entry.id === id ? { ...entry, ...update } : entry,
      ),
    });
  }

  return (
    <section aria-label="Checklist">
      {checklist.length === 0 && (
        <p className="text-muted">
          There are no tasks yet. Add the first one below.
        </p>
      )}
      <ul className="grid gap-3 @lg:grid-cols-2">
        {checklist.map((entry, index) => (
          <LineEditor
            key={entry.id}
            id={`task-${entry.id}`}
            label={`Task ${index + 1}`}
            line={entry}
            items={items}
            onChange={(text) => change(entry.id, { text })}
            onRemove={() => {
              onEdit({ checklist: checklist.filter((e) => e !== entry) });
              focusSoon("add-task");
            }}
          >
            <input
              type="checkbox"
              aria-label={`Task ${index + 1} done`}
              checked={entry.done}
              onChange={(event) =>
                change(entry.id, { done: event.target.checked })
              }
              className="mt-2.5 size-6 shrink-0 cursor-pointer accent-confirmed"
            />
          </LineEditor>
        ))}
      </ul>
      <Button
        id="add-task"
        look="quiet"
        className="mt-1"
        onClick={() => {
          const id = nextId("c", checklist);
          onEdit({
            checklist: [
              ...checklist,
              { id, text: "", done: false, source_item_id: null },
            ],
          });
          focusSoon(`task-${id}`);
        }}
      >
        Add a task
      </Button>
    </section>
  );
}
