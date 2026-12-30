"use client";

import { useState } from "react";
import { saveLocalProjectToCloud } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { getGuestProjects } from "@/lib/guestStore";
import { Button } from "./Button";

export function SyncGuestModal() {
  const { mode, userEmail, pendingGuestSync, dismissGuestSync } = useAuth();
  const [projects] = useState(() => getGuestProjects());
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(getGuestProjects().map((p) => [p.id ?? "", true])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (mode !== "user" || !pendingGuestSync || projects.length === 0) {
    return null;
  }

  function toggle(id: string) {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleSync() {
    const toSync = projects.filter((p) => p.id && selected[p.id]);
    if (toSync.length === 0) {
      dismissGuestSync();
      return;
    }
    setBusy(true);
    setError(null);
    const syncedIds: string[] = [];
    try {
      for (const proj of toSync) {
        await saveLocalProjectToCloud(proj);
        if (proj.id) syncedIds.push(proj.id);
      }
      dismissGuestSync();
    } catch {
      setError("Some projects could not be synced. You can retry in Settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-guest-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="rise w-full max-w-md rounded-2xl bg-page p-6 text-ink shadow-xl">
        <h2 id="sync-guest-title" className="font-serif text-2xl font-semibold">
          Sync local projects?
        </h2>
        <p className="mt-2 text-sm text-muted">
          You have {projects.length} local guest{" "}
          {projects.length === 1 ? "project" : "projects"} in this browser.
          Select which ones to sync to{" "}
          <span className="font-medium text-ink">
            {userEmail ?? "your account"}
          </span>
          .
        </p>

        <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto rounded-xl bg-card p-3">
          {projects.map((p) => {
            const id = p.id ?? "";
            return (
              <li key={id}>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(selected[id])}
                    onChange={() => toggle(id)}
                    disabled={busy}
                    className="h-4 w-4 accent-ink"
                  />
                  <span className="truncate font-medium text-ink">
                    {p.title}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button disabled={busy} onClick={dismissGuestSync}>
            Skip
          </Button>
          <Button look="primary" disabled={busy} onClick={handleSync}>
            {busy ? "Syncing..." : "Sync selected"}
          </Button>
        </div>
      </div>
    </div>
  );
}
