import { createBrowserStore } from "./browserStore";
import { examples } from "./examples";

export const draft = createBrowserStore("sessionStorage", "briefready-draft");

// The user's own text, kept when an example takes its place.
export const replacedDraft = createBrowserStore(
  "sessionStorage",
  "briefready-replaced-draft",
);

export function fillExample(example: string) {
  const current = draft.read();
  const isOwnText =
    current.trim() !== "" && examples.every((e) => e.message !== current);
  if (isOwnText) replacedDraft.write(current);
  draft.write(example);
}
