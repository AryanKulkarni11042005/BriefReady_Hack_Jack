import { findItem, getOrigin, isStillOpen } from "./origin";
import type { Brief, BriefLine, Item, Project } from "./types";

const openText = (item: Item) => `${item.text}: To be confirmed`;

// An empty line is not saved, so it counts as removed.
export function findLine(brief: Brief, itemId: string) {
  return brief.sections
    .flatMap(({ lines }) => lines)
    .find((line) => line.source_item_id === itemId && line.text.trim());
}

export function rewordLine(
  line: BriefLine,
  text: string,
  items: Item[],
): BriefLine {
  const item = findItem(items, line.source_item_id);
  const isOpen =
    !!item && item.status !== "confirmed" && isStillOpen(text, item);
  return { ...line, text, to_be_confirmed: isOpen };
}

export function getAnswer(line: BriefLine, item: Item) {
  if (isStillOpen(line.text, item)) return "";
  const start = `${item.text}: `;
  return line.text.startsWith(start)
    ? line.text.slice(start.length)
    : line.text;
}

// An empty answer opens the point again.
export function fillIn(brief: Brief, item: Item, answer: string): Brief {
  function getText(line: BriefLine) {
    if (!answer.trim()) return openText(item);
    const isOwnWording =
      !isStillOpen(line.text, item) && !line.text.startsWith(`${item.text}: `);
    return isOwnWording ? answer : `${item.text}: ${answer}`;
  }

  return {
    sections: brief.sections.map((section) => ({
      ...section,
      lines: section.lines.map((line) =>
        line.source_item_id === item.id
          ? rewordLine(line, getText(line), [item])
          : line,
      ),
    })),
  };
}

export function isFilledIn({ brief, items }: Project, itemId: string | null) {
  const line = itemId && findLine(brief, itemId);
  return !!line && getOrigin(line, items) === "filled";
}

// Points whose line was removed from the brief are left out of the total.
export function getReadiness({ brief, items }: Project) {
  const inBrief = items.flatMap((item) => {
    const line = findLine(brief, item.id);
    return line ? [{ item, line }] : [];
  });
  const settledIds = inBrief
    .filter(
      ({ item, line }) =>
        item.status === "confirmed" || getOrigin(line, items) === "filled",
    )
    .map(({ item }) => item.id);
  const total = inBrief.length;
  return {
    settledIds,
    total,
    isReady: total > 0 && settledIds.length === total,
  };
}
