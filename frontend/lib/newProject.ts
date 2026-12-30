// Remembers which project was just analysed, so the animation plays only then.
// It is kept in memory: refreshing or reopening the project never plays it.
let newId: string | null = null;

export function markAsNew(id: string) {
  newId = id;
}

export const isNewProject = (id: string) => newId === id;

export function clearNewProject() {
  newId = null;
}
