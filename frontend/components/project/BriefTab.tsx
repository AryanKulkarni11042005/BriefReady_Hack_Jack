import { useState } from "react";
import { focusSoon } from "@/lib/dom";
import { findItem, isStillOpen } from "@/lib/origin";
import { briefAsText } from "@/lib/projectText";
import type { BriefLine, Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { CopyButton } from "../CopyButton";
import { Pills } from "../Pills";
import { Checklist } from "./Checklist";
import { LineEditor } from "./LineEditor";

const CHECKLIST = "checklist";

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

export function BriefTab({ project, onEdit }: Props) {
  const { brief, checklist, items } = project;
  const [shown, setShown] = useState(brief.sections.length ? "0" : CHECKLIST);
  const sectionIndex = Number(shown);
  const section = brief.sections[sectionIndex];

  function changeLines(lines: BriefLine[]) {
    onEdit({
      brief: {
        sections: brief.sections.map((s, index) =>
          index === sectionIndex ? { ...s, lines } : s,
        ),
      },
    });
  }

  function reword(line: BriefLine, text: string): BriefLine {
    const item = findItem(items, line.source_item_id);
    const isOpen =
      !!item && item.status !== "confirmed" && isStillOpen(text, item);
    return { ...line, text, to_be_confirmed: isOpen };
  }

  return (
    <div className="space-y-4">
      <Pills
        label="Show part of the brief"
        options={[
          ...brief.sections.map(({ heading, lines }, index) => ({
            id: String(index),
            name: `${heading} (${lines.length})`,
          })),
          { id: CHECKLIST, name: `Checklist (${checklist.length})` },
        ]}
        selected={shown}
        onSelect={setShown}
      />

      {section ? (
        <section aria-label={section.heading}>
          <ul className="grid gap-3 @lg:grid-cols-2">
            {section.lines.map((line, index) => (
              <LineEditor
                key={`${shown}-${index}`}
                id={`line-${shown}-${index}`}
                label={`${section.heading}, line ${index + 1}`}
                line={line}
                items={items}
                onChange={(text) =>
                  changeLines(
                    section.lines.map((l, i) =>
                      i === index ? reword(l, text) : l,
                    ),
                  )
                }
                onRemove={() => {
                  changeLines(section.lines.filter((_, i) => i !== index));
                  focusSoon("add-line");
                }}
              />
            ))}
          </ul>
          <Button
            id="add-line"
            look="quiet"
            className="mt-1"
            aria-label={`Add a line to ${section.heading}`}
            onClick={() => {
              changeLines([
                ...section.lines,
                { text: "", to_be_confirmed: false, source_item_id: null },
              ]);
              focusSoon(`line-${shown}-${section.lines.length}`);
            }}
          >
            Add a line
          </Button>
        </section>
      ) : (
        <Checklist project={project} onEdit={onEdit} />
      )}

      <div className="border-t border-line pt-4">
        <CopyButton
          label="Copy whole brief"
          text={briefAsText(project.title, brief)}
        />
      </div>
    </div>
  );
}
