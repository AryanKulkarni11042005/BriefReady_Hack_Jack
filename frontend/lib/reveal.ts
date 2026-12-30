import { findQuotes } from "./highlight";
import type { Item } from "./types";

// Everything ends within 4 seconds, however many items there are:
// words 1900 + flight 600 + missing 750 + fade 250 = 3500 ms.
const WORDS_MS = 1900;
const MISSING_MS = 750;
const LIFT_MS = 150;
const FLIGHT_MS = 450;
const FADE_MS = 250;

export const prefersNoMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const isPhone = () => window.matchMedia("(max-width: 767px)").matches;

export function scrollWordsIntoView(root: HTMLElement, itemId: string) {
  const box = root.querySelector<HTMLElement>("[data-message]");
  const words = root.querySelector(`[data-quote="${CSS.escape(itemId)}"]`);
  if (!box || !words) return;
  const outer = box.getBoundingClientRect();
  const inner = words.getClientRects()[0];
  if (!inner || (inner.top >= outer.top && inner.bottom <= outer.bottom)) return;
  box.scrollTo({
    top: box.scrollTop + inner.top - outer.top - outer.height / 3,
    behavior: prefersNoMotion() ? "auto" : "smooth",
  });
}

// Moves a copy of the words. The real item is already in its place.
function flyWords(layer: HTMLElement, from: Element, to: HTMLElement) {
  const start = from.getClientRects()[0];
  const end = to.getBoundingClientRect();
  if (!start) return;
  const fromStyle = getComputedStyle(from);
  const scale =
    parseFloat(getComputedStyle(to).fontSize) / parseFloat(fromStyle.fontSize);

  const copy = document.createElement("div");
  copy.textContent = to.textContent;
  Object.assign(copy.style, {
    position: "absolute",
    top: "0",
    left: "0",
    width: `${end.width / scale}px`,
    font: fromStyle.font,
    lineHeight: "1.5",
    transformOrigin: "0 0",
    opacity: "0",
  });
  layer.append(copy);
  copy.animate(
    [
      { transform: `translate(${start.left}px, ${start.top}px)`, opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { opacity: 1, offset: 0.85 },
      {
        transform: `translate(${end.left}px, ${end.top}px) scale(${scale})`,
        opacity: 0,
      },
    ],
    { duration: FLIGHT_MS + 80, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  );
}

export function playReveal(
  root: HTMLElement,
  message: string,
  items: Item[],
  onEnd: () => void,
) {
  const animations: Animation[] = [];
  const timers: number[] = [];
  const canFly = !isPhone();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.className = "pointer-events-none fixed inset-0 z-30 overflow-hidden";
  document.body.append(layer);

  const find = (attribute: string, id: string) =>
    root.querySelectorAll<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`);

  function fadeIn(id: string, delay: number) {
    find("data-item", id).forEach((element) =>
      animations.push(
        element.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay,
          duration: FADE_MS,
          fill: "backwards",
        }),
      ),
    );
  }

  function highlight(id: string, colour: string, delay: number) {
    const tint = `color-mix(in srgb, var(--color-${colour}) 30%, transparent)`;
    find("data-quote", id).forEach((element) => {
      animations.push(
        element.animate([{ textDecorationColor: "transparent" }, {}], {
          delay,
          duration: LIFT_MS,
          fill: "backwards",
        }),
        element.animate(
          [{}, { backgroundColor: tint, offset: 0.25 }, {}],
          { delay, duration: LIFT_MS + FLIGHT_MS },
        ),
      );
    });
  }

  const inMessage = findQuotes(message, items).map(({ id }) => id);
  const quoted = items
    .filter(({ status }) => status !== "missing")
    .sort((a, b) => inMessage.indexOf(a.id) - inMessage.indexOf(b.id));
  const missing = items.filter(({ status }) => status === "missing");

  const wordsGap = Math.min(420, WORDS_MS / Math.max(1, quoted.length));
  quoted.forEach(({ id, status }, index) => {
    const start = index * wordsGap;
    highlight(id, status, start);
    fadeIn(id, start + LIFT_MS + FLIGHT_MS - 100);
    timers.push(
      window.setTimeout(() => scrollWordsIntoView(root, id), start),
      window.setTimeout(() => {
        const words = find("data-quote", id)[0];
        const target = find("data-item-quote", id)[0];
        if (canFly && words && target) flyWords(layer, words, target);
      }, start + LIFT_MS),
    );
  });

  const landed =
    quoted.length === 0
      ? 0
      : (quoted.length - 1) * wordsGap + LIFT_MS + FLIGHT_MS;
  const missingGap = Math.min(180, MISSING_MS / Math.max(1, missing.length));
  missing.forEach(({ id }, index) => fadeIn(id, landed + index * missingGap));

  function stop() {
    timers.forEach(clearTimeout);
    animations.forEach((animation) => animation.cancel());
    layer.remove();
    document.removeEventListener("click", handleInput, true);
    document.removeEventListener("keydown", handleInput, true);
  }

  function end() {
    stop();
    onEnd();
  }

  // The Skip button handles its own click, so it can't also start a replay.
  function handleInput(event: Event) {
    const target = event.target as Element | null;
    const pressesButton =
      event instanceof KeyboardEvent ? [" ", "Enter"].includes(event.key) : true;
    if (pressesButton && target?.closest?.("[data-reveal-button]")) return;
    end();
  }

  document.addEventListener("click", handleInput, true);
  document.addEventListener("keydown", handleInput, true);
  timers.push(
    window.setTimeout(end, landed + missing.length * missingGap + FADE_MS),
  );
  return { stop, end };
}
