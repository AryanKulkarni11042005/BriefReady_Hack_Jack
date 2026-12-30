import type { Project } from "./types";

// Where the message box was on the start page, measured from the window.
export type Box = { top: number; height: number };
type NewProject = { project: Project; from: Box };

// Hands a new analysis to its page, so the message box can turn into the
// client's message. It is kept in memory: refreshing or reopening the project
// never plays the animation.
let latest: NewProject | null = null;

export function passOn(next: NewProject) {
  latest = next;
}

export function getPassedOn(id: string) {
  return latest?.project.id === id ? latest : null;
}

export function clearPassedOn() {
  latest = null;
}
