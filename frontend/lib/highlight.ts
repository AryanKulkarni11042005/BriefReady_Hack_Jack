import type { Item } from "./types";

export type Segment = { text: string; itemIds: string[] };

// Cuts the message wherever a quote starts or ends. Overlapping quotes share a
// segment, so no text is repeated or lost. The shortest quote comes first.
export function splitByQuotes(message: string, items: Item[]): Segment[] {
  const ranges = items.flatMap((item) => {
    const start = item.quote ? message.indexOf(item.quote) : -1;
    return item.quote && start >= 0
      ? [{ id: item.id, start, end: start + item.quote.length }]
      : [];
  });
  ranges.sort((a, b) => a.end - a.start - (b.end - b.start));

  const cuts = new Set([0, message.length]);
  ranges.forEach(({ start, end }) => cuts.add(start).add(end));
  const points = [...cuts].sort((a, b) => a - b);

  return points.slice(0, -1).map((start, index) => {
    const end = points[index + 1];
    return {
      text: message.slice(start, end),
      itemIds: ranges
        .filter((range) => range.start <= start && range.end >= end)
        .map((range) => range.id),
    };
  });
}

// Choosing the same segment again moves to the next item that quotes it.
export function nextItemId(itemIds: string[], selectedId: string | null) {
  return itemIds[(itemIds.indexOf(selectedId ?? "") + 1) % itemIds.length];
}
