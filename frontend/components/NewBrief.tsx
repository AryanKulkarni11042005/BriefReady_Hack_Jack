"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyse, getErrorCode } from "@/lib/api";
import { focusSoon } from "@/lib/dom";
import { draft, replacedDraft } from "@/lib/draft";
import type { AppErrorCode } from "@/lib/errors";
import { passOn, type Box } from "@/lib/newProject";
import { rememberProject } from "@/lib/recentProjects";
import { waitForServer } from "@/lib/server";
import type { Project } from "@/lib/types";
import { MAX_LENGTH, PasteForm } from "./PasteForm";
import { ProjectEditor } from "./project/ProjectEditor";
import { NEW_BRIEF_EVENT } from "./Sidebar";

// Counted like the backend: trimmed, and an emoji is one character.
function findProblem(text: string): AppErrorCode | null {
  const { length } = [...text.trim()];
  if (length === 0) return "EMPTY_MESSAGE";
  return length > MAX_LENGTH ? "MESSAGE_TOO_LONG" : null;
}

export function NewBrief() {
  const router = useRouter();
  const message = draft.useValue();
  const isOnPage = useRef(true);
  const [stage, setStage] = useState<"queued" | "reading" | null>(null);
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
    const problem = findProblem(message);
    setError(problem);
    if (problem) return;

    setStage("queued");
    try {
      await waitForServer();
      if (!isOnPage.current) return;

      // The text can still be changed until the server is awake.
      const text = draft.read();
      const newProblem = findProblem(text);
      if (newProblem) {
        setError(newProblem);
        return setStage(null);
      }

      setStage("reading");
      const project = await analyse(text);
      const box = document.getElementById("message-box");
      const { top = 0, height = 0 } = box?.getBoundingClientRect() ?? {};
      const from = { top, height };
      if (project.saved && project.id) {
        // Text typed since then, after leaving and coming back, is kept.
        if (draft.read() === text) {
          draft.write("");
          replacedDraft.write("");
        }
        rememberProject(project.id, project.title);
        passOn({ project, from });
        if (isOnPage.current) router.push(`/projects/${project.id}`);
        return;
      }
      setUnsaved({ project, from });
    } catch (caught) {
      setError(getErrorCode(caught));
    }
    setStage(null);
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
      stage={stage}
      error={error}
      onChange={(text) => {
        draft.write(text);
        setError(null);
      }}
      onAnalyse={handleAnalyse}
    />
  );
}
