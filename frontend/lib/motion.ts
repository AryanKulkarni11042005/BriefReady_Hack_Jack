export const prefersNoMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
