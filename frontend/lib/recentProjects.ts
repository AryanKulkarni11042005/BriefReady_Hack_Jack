import { createBrowserStore } from "./browserStore";

type RecentProject = { id: string; title: string };

const MAX_RECENT = 20;
const store = createBrowserStore("localStorage", "briefready-recent");

function parse(text: string): RecentProject[] {
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list)) return [];
    return list.filter(
      (entry) =>
        typeof entry?.id === "string" && typeof entry?.title === "string",
    );
  } catch {
    return [];
  }
}

export function useRecentProjects() {
  return { projects: parse(store.useValue()), isBlocked: store.isBlocked() };
}

// A known project keeps its place in the list. A new one goes on top.
export function rememberProject(id: string, title: string) {
  const list = parse(store.read());
  const known = list.find((entry) => entry.id === id);
  if (known?.title === title) return;
  const next = known
    ? list.map((entry) => (entry.id === id ? { id, title } : entry))
    : [{ id, title }, ...list].slice(0, MAX_RECENT);
  store.write(JSON.stringify(next));
}

export function forgetProject(id: string) {
  const list = parse(store.read());
  store.write(JSON.stringify(list.filter((entry) => entry.id !== id)));
}
