import { createBrowserStore } from "./browserStore";
import { examples } from "./examples";

export const draft = createBrowserStore("sessionStorage", "briefready-draft");

// The user's own text, kept when an example takes its place.
export const replacedDraft = createBrowserStore(
  "sessionStorage",
  "briefready-replaced-draft",
);

// Stays while a voice note's text is corrected, even on another page.
export const voiceWarning = createBrowserStore(
  "sessionStorage",
  "briefready-voice-warning",
);

export function fillExample(example: string) {
  const current = draft.read();
  const isOwnText =
    current.trim() !== "" && examples.every((e) => e.message !== current);
  if (isOwnText) replacedDraft.write(current);
  draft.write(example);
}
