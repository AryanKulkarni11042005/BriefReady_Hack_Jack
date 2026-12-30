// Waits one frame, so the element from the latest change exists.
export function focusSoon(id: string, options?: FocusOptions) {
  requestAnimationFrame(() => document.getElementById(id)?.focus(options));
}
