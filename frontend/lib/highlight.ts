import type { Item } from "./types";

type Quote = { id: string; start: number; end: number; lane: number };
export type Segment = { text: string; quotes: Quote[] };

const MAX_LANE = 2;

// Overlapping quotes get different lanes, so each keeps its own unbroken line.
export function findQuotes(message: string, items: Item[]): Quote[] {
  const quotes: Quote[] = items.flatMap(({ id, quote }) => {
    const start = quote ? message.indexOf(quote) : -1;
    return quote && start >= 0
      ? [{ id, start, end: start + quote.length, lane: 0 }]
      : [];
  });
  quotes.sort((a, b) => a.start - b.start || b.end - a.end);

  const laneEnds: number[] = [];
  for (const quote of quotes) {
    const free = laneEnds.findIndex((end) => end <= quote.start);
    const lane = free === -1 ? laneEnds.length : free;
    laneEnds[lane] = quote.end;
    quote.lane = Math.min(lane, MAX_LANE);
  }
  return quotes;
}

// Cuts the message wherever a quote starts or ends, so no text is repeated or
// lost. In each segment the shortest quote comes first.
export function splitByQuotes(message: string, items: Item[]): Segment[] {
  const quotes = findQuotes(message, items).sort(
    (a, b) => a.end - a.start - (b.end - b.start),
  );
  const cuts = new Set([0, message.length]);
  quotes.forEach(({ start, end }) => cuts.add(start).add(end));
  const points = [...cuts].sort((a, b) => a - b);

  return points.slice(0, -1).map((start, index) => {
    const end = points[index + 1];
    return {
      text: message.slice(start, end),
      quotes: quotes.filter((q) => q.start <= start && q.end >= end),
    };
  });
}

// Choosing the same words again moves to the next item that quotes them.
export function nextItemId(quotes: Quote[], selectedId: string | null) {
  const current = quotes.findIndex(({ id }) => id === selectedId);
  return quotes[(current + 1) % quotes.length].id;
}
