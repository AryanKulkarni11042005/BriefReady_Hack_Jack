import { findQuotes } from "./highlight";
import { prefersNoMotion } from "./motion";
import type { Box } from "./newProject";
import type { Item } from "./types";

// About 5 seconds at most, however many items there are:
// words 2700 + lift and flight 1100 + missing 800 + border 400 = 5000 ms.
// After a new analysis, the message box first moves into place (600 ms).
const MORPH_MS = 600;
const WORDS_MS = 2700;
const LIFT_MS = 250;
const FLIGHT_MS = 850;
const MISSING_MS = 800;
const BORDER_MS = 400;
const FADE_MS = 200;

const CHIP_PADDING = 8;

export function scrollWordsIntoView(root: HTMLElement, itemId: string) {
  const box = root.querySelector<HTMLElement>("[data-message]");
  const words = root.querySelector(`[data-quote="${CSS.escape(itemId)}"]`);
  if (!box || !words) return;
  const outer = box.getBoundingClientRect();
  const inner = words.getClientRects()[0];
  if (!inner || (inner.top >= outer.top && inner.bottom <= outer.bottom))
    return;
  box.scrollTo({
    top: box.scrollTop + inner.top - outer.top - outer.height / 3,
    behavior: prefersNoMotion() ? "auto" : "smooth",
  });
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

// Lifts a copy of the words off the message and carries it along a curve. It
// has a solid background, and it lands exactly on the same words in the item.
function flyWords(
  layer: HTMLElement,
  from: Element,
  to: HTMLElement,
  colour: string,
) {
  const start = from.getClientRects()[0];
  const end = to.getBoundingClientRect();
  if (!start) return;
  const toStyle = getComputedStyle(to);
  const endScale =
    parseFloat(toStyle.fontSize) / parseFloat(getComputedStyle(from).fontSize);

  const chip = document.createElement("div");
  chip.textContent = to.textContent;
  Object.assign(chip.style, {
    position: "absolute",
    top: "0",
    left: "0",
    boxSizing: "content-box",
    width: "max-content",
    maxWidth: `${end.width}px`,
    padding: `${CHIP_PADDING}px`,
    margin: `-${CHIP_PADDING + 1}px`,
    border: `1px solid var(--color-${colour})`,
    borderRadius: "10px",
    background: "var(--color-page)",
    font: toStyle.font,
    lineHeight: toStyle.lineHeight,
    overflowWrap: "anywhere",
    transformOrigin: "0 0",
    willChange: "transform",
    opacity: "0",
  });
  layer.append(chip);

  // Made at its final size, so it is only enlarged while it is on the move.
  const x0 = start.left + window.scrollX;
  const y0 = start.top + window.scrollY;
  const x1 = end.left + window.scrollX;
  const y1 = end.top + window.scrollY;
  const bendX = x0 + (x1 - x0) * 0.85 + 24;
  const bendY = y0 + (y1 - y0) * 0.2;
  // It always stays inside the page, also on a phone.
  const pageEnd = document.documentElement.clientWidth - 4;
  const width = chip.offsetWidth;
  const startScale = Math.min(1 / endScale, (pageEnd - 16) / width);
  const total = LIFT_MS + FLIGHT_MS;
  const place = (x: number, y: number, scale: number) =>
    `translate(${Math.min(x, pageEnd - width * scale)}px, ${y}px) scale(${scale})`;

  const steps = 24;
  const flight = Array.from({ length: steps + 1 }, (_, index) => {
    const t = ease(index / steps);
    const mix = (a: number, bend: number, b: number) =>
      (1 - t) ** 2 * a + 2 * (1 - t) * t * bend + t ** 2 * b;
    return {
      transform: place(
        mix(x0, bendX, x1),
        mix(y0 - 10, bendY, y1),
        startScale + (1 - startScale) * t,
      ),
      opacity: 1,
      offset: (LIFT_MS + (index / steps) * FLIGHT_MS) / (total + FADE_MS),
    };
  });
  chip.animate(
    [
      { transform: place(x0, y0, startScale), opacity: 1, offset: 0 },
      ...flight,
      { transform: place(x1, y1, 1), opacity: 0, offset: 1 },
    ],
    { duration: total + FADE_MS },
  );
}

type Options = {
  root: HTMLElement;
  message: string;
  items: Item[];
  from?: Box;
  onLand: (itemId: string) => void;
  onEnd: () => void;
};

export function playReveal({
  root,
  message,
  items,
  from,
  onLand,
  onEnd,
}: Options) {
  const animations: Animation[] = [];
  const timers: number[] = [];
  const at = (delay: number, action: () => void) =>
    timers.push(window.setTimeout(action, delay));

  // It uses page positions, so scrolling moves the words with the page.
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.revealLayer = "";
  layer.className =
    "pointer-events-none absolute inset-x-0 top-0 z-30 overflow-hidden";
  layer.style.height = `${document.documentElement.scrollHeight}px`;
  document.body.append(layer);

  const find = (attribute: string, id: string) =>
    root.querySelectorAll<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`);

  function animate(
    elements: Iterable<Element>,
    frames: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    for (const element of elements) {
      animations.push(
        element.animate(frames, {
          fill: "backwards",
          easing: "ease-out",
          ...options,
        }),
      );
    }
  }

  const fadeIn = (
    elements: Iterable<Element>,
    delay: number,
    duration = FADE_MS,
  ) => animate(elements, [{ opacity: 0 }, { opacity: 1 }], { delay, duration });

  function moveBoxIntoPlace({ top, height }: Box) {
    window.scrollTo(0, 0);
    const box = root.querySelector<HTMLElement>("[data-message-box]");
    const section = root.querySelector<HTMLElement>("[data-message-section]");
    if (!box || !section || !height) return;
    const now = box.getBoundingClientRect();
    const options = {
      duration: MORPH_MS,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    };
    animate(
      [section],
      [{ transform: `translateY(${top - now.top}px)` }, { transform: "none" }],
      options,
    );
    animate(
      [box],
      [
        {
          transform: `scaleY(${height / now.height})`,
          borderColor: "var(--color-field)",
        },
        { transform: "none" },
      ],
      { ...options, fill: "backwards" },
    );
    fadeIn(root.querySelectorAll("[data-enter]"), MORPH_MS / 2, MORPH_MS / 2);
  }

  function highlight(id: string, colour: string, delay: number) {
    const tint = `color-mix(in srgb, var(--color-${colour}) 30%, transparent)`;
    const words = find("data-quote", id);
    animate(words, [{ textDecorationColor: "transparent" }, {}], {
      delay,
      duration: LIFT_MS,
    });
    animate(words, [{}, { backgroundColor: tint, offset: 0.25 }, {}], {
      delay,
      duration: LIFT_MS + FLIGHT_MS,
      fill: "none",
    });
  }

  if (from) moveBoxIntoPlace(from);
  const begin = from ? MORPH_MS + 100 : 100;

  const inMessage = findQuotes(message, items).map(({ id }) => id);
  const quoted = items
    .filter(({ status }) => status !== "missing")
    .sort((a, b) => inMessage.indexOf(a.id) - inMessage.indexOf(b.id));
  const missing = items.filter(({ status }) => status === "missing");

  const wordsGap = Math.min(650, WORDS_MS / Math.max(1, quoted.length - 1));
  let landed = begin;
  quoted.forEach(({ id, status }, index) => {
    const start = begin + index * wordsGap;
    landed = start + LIFT_MS + FLIGHT_MS;
    highlight(id, status, start);
    fadeIn(find("data-item", id), landed - FADE_MS);
    at(Math.max(0, start - 200), () => scrollWordsIntoView(root, id));
    at(start, () => {
      const words = find("data-quote", id)[0];
      const target = find("data-item-quote", id)[0];
      if (words && target) flyWords(layer, words, target, status);
    });
    at(landed, () => onLand(id));
  });

  const missingGap = Math.min(220, MISSING_MS / Math.max(1, missing.length));
  missing.forEach(({ id }, index) => {
    const start = landed + index * missingGap;
    fadeIn(find("data-item", id), start);
    animate(
      find("data-border", id),
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { delay: start, duration: BORDER_MS },
    );
    at(start, () => onLand(id));
  });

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
      event instanceof KeyboardEvent
        ? [" ", "Enter"].includes(event.key)
        : true;
    if (pressesButton && target?.closest?.("[data-reveal-button]")) return;
    end();
  }

  document.addEventListener("click", handleInput, true);
  document.addEventListener("keydown", handleInput, true);
  at(
    missing.length > 0
      ? landed + (missing.length - 1) * missingGap + BORDER_MS
      : landed + FADE_MS,
    end,
  );
  return { stop, end };
}
