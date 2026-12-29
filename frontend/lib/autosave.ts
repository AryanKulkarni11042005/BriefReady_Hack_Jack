import { useEffect, useState } from "react";
import { updateProject } from "./api";
import type { ProjectPatch } from "./types";

export type SaveStatus = "saving" | "saved" | "failed";

const DELAY_MS = 1000;
const isEmpty = (patch: ProjectPatch) => Object.keys(patch).length === 0;

const lastSaves = new Map<string, Promise<void>>();

// Opening a project again must not show data from before its last save.
export async function waitForSaves(id: string) {
  await lastSaves.get(id);
}

class Autosaver {
  private pending: ProjectPatch = {};
  private timer?: ReturnType<typeof setTimeout>;
  private isDue = false;
  private running?: Promise<void>;

  constructor(
    private id: string,
    private onStatus: (status: SaveStatus) => void,
  ) {}

  change(patch: ProjectPatch) {
    this.pending = { ...this.pending, ...patch };
    this.onStatus("saving");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.send(), DELAY_MS);
  }

  // Only one save runs at a time. Later changes wait for it to finish.
  send() {
    clearTimeout(this.timer);
    this.isDue = true;
    if (this.running) return;
    this.running = this.run().finally(() => (this.running = undefined));
    lastSaves.set(this.id, this.running);
  }

  // The page is closing, so there is no time to wait for a running save.
  sendBeforeClosing() {
    if (this.running && !isEmpty(this.pending)) {
      updateProject(this.id, this.pending).catch(() => {});
    } else {
      this.send();
    }
  }

  stop() {
    clearTimeout(this.timer);
    this.pending = {};
  }

  private async run() {
    while (this.isDue && !isEmpty(this.pending)) {
      const patch = this.pending;
      this.pending = {};
      this.isDue = false;
      this.onStatus("saving");
      try {
        await updateProject(this.id, patch);
      } catch {
        this.pending = { ...patch, ...this.pending };
        this.onStatus("failed");
        return;
      }
    }
    if (isEmpty(this.pending)) this.onStatus("saved");
  }
}

export function useAutosave(id: string | null) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [saver] = useState(() => (id ? new Autosaver(id, setStatus) : null));

  useEffect(() => {
    if (!saver) return;
    const handleHidden = () => {
      if (document.visibilityState === "hidden") saver.send();
    };
    const handleClosing = () => saver.sendBeforeClosing();
    document.addEventListener("visibilitychange", handleHidden);
    window.addEventListener("pagehide", handleClosing);
    return () => {
      document.removeEventListener("visibilitychange", handleHidden);
      window.removeEventListener("pagehide", handleClosing);
      saver.send();
    };
  }, [saver]);

  return { status, saver };
}
