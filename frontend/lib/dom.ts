// These wait one frame, so the element from the latest change exists.

export function focusSoon(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

export function scrollToSoon(selector: string) {
  requestAnimationFrame(() =>
    document.querySelector(selector)?.scrollIntoView({ block: "nearest" }),
  );
}
