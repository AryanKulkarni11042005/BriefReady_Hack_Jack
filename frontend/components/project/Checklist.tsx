import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { focusSoon } from "@/lib/dom";
import { nextId } from "@/lib/projectText";
import type { ChecklistItem, Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { LineEditor } from "./LineEditor";

type Props = {
  project: Project;
  moving: Pick<HTMLMotionProps<"li">, "layout" | "layoutDependency">;
  onEdit: (patch: ProjectPatch) => void;
};

export function Checklist({ project, moving, onEdit }: Props) {
  const { checklist, items } = project;

  function change(id: string, update: Partial<ChecklistItem>) {
    onEdit({
      checklist: checklist.map((entry) =>
        entry.id === id ? { ...entry, ...update } : entry,
      ),
    });
  }

  function addTask() {
    const id = nextId("c", checklist);
    onEdit({
      checklist: [
        ...checklist,
        { id, text: "", done: false, source_item_id: null },
      ],
    });
    focusSoon(`task-${id}`);
  }

  return (
    <section aria-labelledby="checklist">
      <h2 id="checklist" className="text-lg font-semibold">
        Checklist
      </h2>
      {checklist.length === 0 && (
        <p className="mt-1 text-muted">There are no tasks yet.</p>
      )}
      <ul className="relative -mx-2 mt-1">
        <AnimatePresence initial={false} mode="popLayout">
          {checklist.map((entry, index) => (
            <motion.li key={entry.id} {...moving}>
              <LineEditor
                id={`task-${entry.id}`}
                label={`Task ${index + 1}`}
                line={entry}
                items={items}
                onChange={(text) => change(entry.id, { text })}
                onRemove={() => {
                  onEdit({ checklist: checklist.filter((e) => e !== entry) });
                  focusSoon("add-task", { preventScroll: true });
                }}
              >
                <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label={`Task ${index + 1} done`}
                    checked={entry.done}
                    onChange={(event) =>
                      change(entry.id, { done: event.target.checked })
                    }
                    className="size-5 cursor-pointer accent-ink"
                  />
                </label>
              </LineEditor>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <motion.div {...moving} className="-ml-3">
        <Button id="add-task" look="add" onClick={addTask}>
          + Add a task
        </Button>
      </motion.div>
    </section>
  );
}
