"use client";

import { useEffect, useState } from "react";
import { getErrorCode, getProject } from "@/lib/api";
import { waitForSaves } from "@/lib/autosave";
import { errorMessages, type AppErrorCode } from "@/lib/errors";
import { clearPassedOn, getPassedOn } from "@/lib/newProject";
import { forgetProject, rememberProject } from "@/lib/recentProjects";
import type { Project } from "@/lib/types";
import { Button } from "../Button";
import { PageMessage } from "../PageMessage";
import { ProjectEditor } from "./ProjectEditor";

export function ProjectLoader({ id }: { id: string }) {
  const [passedOn] = useState(() => getPassedOn(id));
  const [project, setProject] = useState<Project | null>(
    passedOn?.project ?? null,
  );
  const [error, setError] = useState<AppErrorCode | null>(null);
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    clearPassedOn();
  }, []);

  useEffect(() => {
    if (passedOn) return;
    let isCurrent = true;

    async function load() {
      try {
        await waitForSaves(id);
        const loaded = await getProject(id);
        if (!isCurrent) return;
        rememberProject(id, loaded.title);
        setProject(loaded);
      } catch (caught) {
        if (!isCurrent) return;
        const code = getErrorCode(caught);
        if (code === "NOT_FOUND") forgetProject(id);
        setError(code);
      }
    }

    load();
    return () => {
      isCurrent = false;
    };
  }, [id, attempt, passedOn]);

  if (project) {
    return <ProjectEditor initialProject={project} from={passedOn?.from} />;
  }

  if (error === "NOT_FOUND") {
    return (
      <PageMessage title="Project not found">
        <p>{errorMessages.NOT_FOUND}</p>
      </PageMessage>
    );
  }

  if (error) {
    return (
      <PageMessage title="We couldn't open this project">
        <p role="alert">{errorMessages[error]}</p>
        <Button
          look="primary"
          onClick={() => {
            setError(null);
            setAttempt(attempt + 1);
          }}
        >
          Try again
        </Button>
      </PageMessage>
    );
  }

  return (
    <p role="status" className="px-4 py-16 text-center text-muted">
      Opening the project…
    </p>
  );
}
