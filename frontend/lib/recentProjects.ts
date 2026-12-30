import { useEffect, useState } from "react";
import {
  listProjects,
  notifyProjectsChanged,
  PROJECTS_CHANGED_EVENT,
} from "./api";
import { useAuth } from "./auth";
import { useGuestProjectSummaries } from "./guestStore";
import type { ProjectSummary } from "./types";

export function useRecentProjects() {
  const { mode } = useAuth();
  const guest = useGuestProjectSummaries();
  const [remoteProjects, setRemoteProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mode !== "user" && mode !== "judge") return;
    let active = true;

    async function refresh() {
      setLoading(true);
      try {
        const items = await listProjects();
        if (active) setRemoteProjects(items);
      } catch {
        // Keep current list on transient fetch failure
      } finally {
        if (active) setLoading(false);
      }
    }

    refresh();
    window.addEventListener(PROJECTS_CHANGED_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(PROJECTS_CHANGED_EVENT, refresh);
    };
  }, [mode]);

  if (mode === "guest") {
    return {
      projects: guest.projects,
      isBlocked: guest.isBlocked,
      isGuest: true,
      loading: false,
    };
  }

  return {
    projects: remoteProjects,
    isBlocked: false,
    isGuest: false,
    loading,
  };
}

export function rememberProject(id: string, title: string) {
  void id;
  void title;
  notifyProjectsChanged();
}

export function forgetProject(id: string) {
  void id;
  notifyProjectsChanged();
}
