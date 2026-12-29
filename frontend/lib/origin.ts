import type { Item } from "./types";

export type Origin = "confirmed" | "edited" | "filled" | "added" | "open";

export function findItem(items: Item[], id: string | null) {
  return items.find((item) => item.id === id);
}

export function isStillOpen(text: string, item: Item) {
  const trimmed = text.trim();
  return (
    trimmed === "" ||
    /to be confirmed\.?$/i.test(trimmed) ||
    trimmed.replace(/[\s:]+$/, "") === item.text.trim()
  );
}

// Compares a line with the client's original item, so the user's own words
// are never labelled as something the client confirmed.
export function getOrigin(
  line: { text: string; source_item_id: string | null },
  items: Item[],
): Origin {
  if (line.source_item_id === null) return "added";
  const item = findItem(items, line.source_item_id);
  if (!item) return "edited";
  if (item.status === "confirmed") {
    return line.text.trim() === item.text.trim() ? "confirmed" : "edited";
  }
  return isStillOpen(line.text, item) ? "open" : "filled";
}
