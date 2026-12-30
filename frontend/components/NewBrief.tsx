"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyse, getErrorCode } from "@/lib/api";
import { focusSoon } from "@/lib/dom";
import { draft, replacedDraft } from "@/lib/draft";
import type { AppErrorCode } from "@/lib/errors";
import { passOn, type Box } from "@/lib/newProject";
import { rememberProject } from "@/lib/recentProjects";
import type { Project } from "@/lib/types";
import { MAX_LENGTH, PasteForm } from "./PasteForm";
import { ProjectEditor } from "./project/ProjectEditor";
import { NEW_BRIEF_EVENT } from "./Sidebar";

export function NewBrief() {
  const router = useRouter();
  const message = draft.useValue();
  const isOnPage = useRef(true);
  const [isWaiting, setIsWaiting] = useState(false);
  const [error, setError] = useState<AppErrorCode | null>(null);
  const [unsaved, setUnsaved] = useState<{
    project: Project;
    from: Box;
  } | null>(null);

  function showForm() {
    setUnsaved(null);
    focusSoon("message");
  }

  useEffect(() => {
    isOnPage.current = true;
    window.addEventListener(NEW_BRIEF_EVENT, showForm);
    return () => {
      isOnPage.current = false;
      window.removeEventListener(NEW_BRIEF_EVENT, showForm);
    };
  }, []);

  async function handleAnalyse() {
    // Counted like the backend: trimmed, and an emoji is one character.
    const length = [...message.trim()].length;
    if (length === 0) return setError("EMPTY_MESSAGE");
    if (length > MAX_LENGTH) return setError("MESSAGE_TOO_LONG");

    setError(null);
    setIsWaiting(true);
    try {
      const project = await analyse(message);
      const box = document.getElementById("message-box");
      const { top = 0, height = 0 } = box?.getBoundingClientRect() ?? {};
      const from = { top, height };
      if (project.saved && project.id) {
        draft.write("");
        replacedDraft.write("");
        rememberProject(project.id, project.title);
        passOn({ project, from });
        if (isOnPage.current) router.push(`/projects/${project.id}`);
        return;
      }
      setUnsaved({ project, from });
    } catch (caught) {
      setError(getErrorCode(caught));
    }
    setIsWaiting(false);
  }

  if (unsaved) {
    return (
      <ProjectEditor
        initialProject={unsaved.project}
        from={unsaved.from}
        onBack={showForm}
      />
    );
  }

  return (
    <PasteForm
      message={message}
      isWaiting={isWaiting}
      error={error}
      onChange={(text) => {
        draft.write(text);
        setError(null);
      }}
      onAnalyse={handleAnalyse}
    />
  );
}
