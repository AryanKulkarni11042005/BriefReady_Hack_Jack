import { createBrowserStore } from "./browserStore";
import type { Project, ProjectPatch, ProjectSummary } from "./types";

const GUEST_MODE_KEY = "briefready-guest-mode";
const GUEST_PROJECTS_KEY = "briefready-guest-projects";

const modeStore = createBrowserStore("localStorage", GUEST_MODE_KEY);
const projectsStore = createBrowserStore("localStorage", GUEST_PROJECTS_KEY);

function parseProjects(raw: string): Project[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is Project =>
        Boolean(p) &&
        typeof p === "object" &&
        typeof (p as Project).id === "string" &&
        typeof (p as Project).title === "string",
    );
  } catch {
    return [];
  }
}

export function isGuestModeActive(): boolean {
  return modeStore.read() === "true";
}

export function useGuestModeActive(): boolean {
  return modeStore.useValue() === "true";
}

export function enterGuestMode(): void {
  modeStore.write("true");
}

export function exitGuestMode(): void {
  modeStore.write("false");
}

export function useGuestProjectSummaries(): {
  projects: ProjectSummary[];
  isBlocked: boolean;
} {
  const list = parseProjects(projectsStore.useValue());
  const sorted = [...list].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );
  return {
    projects: sorted.map((p) => ({
      id: p.id ?? "",
      title: p.title,
      created_at: p.created_at,
      updated_at: p.updated_at,
    })),
    isBlocked: projectsStore.isBlocked(),
  };
}

export function getGuestProjects(): Project[] {
  return parseProjects(projectsStore.read());
}

export function getGuestProject(id: string): Project | null {
  const list = parseProjects(projectsStore.read());
  return list.find((p) => p.id === id) ?? null;
}

export function saveGuestProject(project: Project): Project {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `guest-${Date.now()}`;
  const stored: Project = {
    ...project,
    id,
    saved: true,
    created_at: project.created_at || now,
    updated_at: now,
  };
  const list = parseProjects(projectsStore.read());
  projectsStore.write(JSON.stringify([stored, ...list]));
  return stored;
}

export function clearGuestProjects(): void {
  projectsStore.write("[]");
}

export function removeGuestProjects(ids: string[]): void {
  const removeSet = new Set(ids);
  const list = parseProjects(projectsStore.read());
  projectsStore.write(
    JSON.stringify(list.filter((p) => !removeSet.has(p.id ?? ""))),
  );
}

export function updateGuestProject(
  id: string,
  patch: ProjectPatch,
): Project | null {
  const list = parseProjects(projectsStore.read());
  const index = list.findIndex((p) => p.id === id);
  if (index === -1) return null;
  const updated: Project = {
    ...list[index],
    ...patch,
    updated_at: new Date().toISOString(),
  };
  const next = list.map((p, i) => (i === index ? updated : p));
  projectsStore.write(JSON.stringify(next));
  return updated;
}

export function deleteGuestProject(id: string): void {
  const list = parseProjects(projectsStore.read());
  projectsStore.write(JSON.stringify(list.filter((p) => p.id !== id)));
}
