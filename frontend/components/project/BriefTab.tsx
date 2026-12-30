import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { rewordLine } from "@/lib/briefLines";
import { focusSoon } from "@/lib/dom";
import { briefAsText } from "@/lib/projectText";
import type { BriefLine, Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { CopyButton } from "../CopyButton";
import { Checklist } from "./Checklist";
import { LineEditor } from "./LineEditor";
import { lineMotion } from "./listMotion";

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

const replaceAt = <T,>(list: T[], index: number, value: T) =>
  list.map((entry, i) => (i === index ? value : entry));

export function BriefTab({ project, onEdit }: Props) {
  const { brief, checklist, items, title } = project;

  // Saved lines have no id, so these tell them apart while the tab is open.
  const [keys, setKeys] = useState(() =>
    brief.sections.map(({ lines }, s) => lines.map((_, i) => `${s}-${i}`)),
  );
  const [nextKey, setNextKey] = useState(0);
  const order = [...keys.flat(), ...checklist.map(({ id }) => id)].join();
  const moving = {
    ...lineMotion,
    layout: "position",
    layoutDependency: order,
  } as const;

  function changeLines(index: number, lines: BriefLine[]) {
    const section = { ...brief.sections[index], lines };
    onEdit({ brief: { sections: replaceAt(brief.sections, index, section) } });
  }

  function addLine(index: number) {
    const key = `new-${nextKey}`;
    setNextKey(nextKey + 1);
    setKeys(replaceAt(keys, index, [...keys[index], key]));
    changeLines(index, [
      ...brief.sections[index].lines,
      { text: "", to_be_confirmed: false, source_item_id: null },
    ]);
    focusSoon(`line-${key}`);
  }

  function removeLine(index: number, line: number) {
    const without = <T,>(list: T[]) => list.filter((_, i) => i !== line);
    setKeys(replaceAt(keys, index, without(keys[index])));
    changeLines(index, without(brief.sections[index].lines));
    focusSoon(`add-line-${index}`, { preventScroll: true });
  }

  return (
    <div className="space-y-8">
      <CopyButton label="Copy whole brief" text={briefAsText(title, brief)} />

      {brief.sections.map(({ heading, lines }, index) => (
        <motion.section
          key={index}
          {...moving}
          initial={false}
          aria-labelledby={`section-${index}`}
        >
          <h2 id={`section-${index}`} className="text-lg font-semibold">
            {heading}
          </h2>
          <ul className="relative -mx-2 mt-1">
            <AnimatePresence initial={false} mode="popLayout">
              {lines.map((line, i) => (
                <motion.li key={keys[index][i]} {...moving}>
                  <LineEditor
                    id={`line-${keys[index][i]}`}
                    label={`${heading}, line ${i + 1}`}
                    line={line}
                    items={items}
                    onChange={(text) =>
                      changeLines(
                        index,
                        replaceAt(lines, i, rewordLine(line, text, items)),
                      )
                    }
                    onRemove={() => removeLine(index, i)}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <motion.div {...moving} initial={false} className="-ml-3">
            <Button
              id={`add-line-${index}`}
              look="add"
              aria-label={`Add a line to ${heading}`}
              onClick={() => addLine(index)}
            >
              + Add a line
            </Button>
          </motion.div>
        </motion.section>
      ))}

      <motion.div {...moving} initial={false}>
        <Checklist project={project} onEdit={onEdit} moving={moving} />
      </motion.div>
    </div>
  );
}
