"use client";

import { useEffect, useState } from "react";
import { appTitle } from "@/lib/about";
import { usesFakeData } from "@/lib/api";
import { useAutosave } from "@/lib/autosave";
import { focusSoon } from "@/lib/dom";
import { useLeaveWarning } from "@/lib/leaveWarning";
import { withoutEmptyLines } from "@/lib/projectText";
import { rememberProject } from "@/lib/recentProjects";
import type { Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { BriefTab } from "./BriefTab";
import { ClientMessage } from "./ClientMessage";
import { MessageTab } from "./MessageTab";
import { NextStep } from "./NextStep";
import { ProjectHeader } from "./ProjectHeader";
import { QuestionsTab } from "./QuestionsTab";
import { ReviewTab } from "./ReviewTab";
import { Tabs, type TabId } from "./Tabs";
import { TopQuestions } from "./TopQuestions";

type Props = {
  initialProject: Project;
  isNew?: boolean;
  onBack?: () => void;
};

export function ProjectEditor({
  initialProject,
  isNew = false,
  onBack,
}: Props) {
  const [project, setProject] = useState(initialProject);
  const [tab, setTab] = useState<TabId>("review");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messageView, setMessageView] = useState<"short" | "all" | "hidden">(
    "short",
  );
  const [shouldPlay, setShouldPlay] = useState(isNew);
  const { id } = project;
  const { status, saver } = useAutosave(usesFakeData ? null : id);

  useLeaveWarning(
    id === null
      ? "These results are not saved. Leave them anyway?"
      : status === "failed"
        ? "Your last changes are not saved. Leave them anyway?"
        : null,
  );

  useEffect(() => {
    if (id === null) return;
    document.title = `${project.title} | ${appTitle}`;
    return () => {
      document.title = appTitle;
    };
  }, [id, project.title]);

  function edit(patch: ProjectPatch) {
    setProject((current) => ({ ...current, ...patch }));
    saver?.change(withoutEmptyLines(patch));
    if (id && patch.title) rememberProject(id, patch.title);
  }

  function openInReview(itemId: string) {
    setSelectedId(itemId);
    setTab("review");
    focusSoon(`choose-${itemId}`);
  }

  function goToTab(next: TabId) {
    setTab(next);
    focusSoon(`tab-${next}`);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <ProjectHeader
        id={id}
        title={project.title}
        status={saver && status}
        onTitleChange={(title) => edit({ title })}
        onRetrySave={() => saver?.send()}
        onDeleting={() => saver?.stop()}
      />

      {id === null && (
        <div className="mt-4 rounded-lg border border-danger p-4">
          <p className="font-medium text-danger">
            These results were not saved, and your edits won&apos;t be saved
            either. Copy what you need before you leave.
          </p>
          <Button
            className="mt-3"
            onClick={() => {
              if (window.confirm("These results will be lost. Go back?"))
                onBack?.();
            }}
          >
            Back to my message
          </Button>
        </div>
      )}

      <div className="mt-5">
        <Tabs selected={tab} onSelect={setTab}>
          {tab === "review" ? (
            <ReviewTab
              project={project}
              isNew={shouldPlay}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onEdit={edit}
              onGo={goToTab}
              onPlayed={() => setShouldPlay(false)}
            />
          ) : (
            <div className="grid gap-8 @4xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @4xl:gap-12">
              <div className="space-y-6 @4xl:sticky @4xl:top-6 @4xl:self-start">
                <ClientMessage
                  message={project.original_message}
                  items={project.items}
                  activeId={selectedId}
                  selectedId={selectedId}
                  view={messageView}
                  onView={setMessageView}
                  onSelect={openInReview}
                />
                <NextStep project={project} tab={tab} onGo={goToTab} />
                {tab !== "questions" && <TopQuestions project={project} />}
              </div>
              <div className="@container min-w-0">
                {tab === "brief" && (
                  <BriefTab project={project} onEdit={edit} />
                )}
                {tab === "questions" && (
                  <QuestionsTab project={project} onEdit={edit} />
                )}
                {tab === "message" && (
                  <MessageTab project={project} onEdit={edit} />
                )}
              </div>
            </div>
          )}
        </Tabs>
      </div>
    </div>
  );
}
