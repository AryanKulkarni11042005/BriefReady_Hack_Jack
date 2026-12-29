"use client";

import { useEffect, useState } from "react";
import { appTitle } from "@/lib/about";
import { usesFakeData } from "@/lib/api";
import { useAutosave } from "@/lib/autosave";
import { focusSoon, scrollToSoon } from "@/lib/dom";
import { useLeaveWarning } from "@/lib/leaveWarning";
import { findItem } from "@/lib/origin";
import { withoutEmptyLines } from "@/lib/projectText";
import { rememberProject } from "@/lib/recentProjects";
import type { Project, ProjectPatch, Status } from "@/lib/types";
import { Button } from "../Button";
import { BriefTab } from "./BriefTab";
import { MessageTab } from "./MessageTab";
import { NextStep } from "./NextStep";
import { OriginalMessage } from "./OriginalMessage";
import { ProjectHeader } from "./ProjectHeader";
import { QuestionsTab } from "./QuestionsTab";
import { ReviewTab } from "./ReviewTab";
import { Tabs, type TabId } from "./Tabs";
import { TopQuestions } from "./TopQuestions";

type Props = {
  initialProject: Project;
  onBack?: () => void;
};

export function ProjectEditor({ initialProject, onBack }: Props) {
  const [project, setProject] = useState(initialProject);
  const [tab, setTab] = useState<TabId>("review");
  const [shown, setShown] = useState<Status>("confirmed");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isMessageOpen, setIsMessageOpen] = useState(true);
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

  function selectItem(itemId: string) {
    setSelectedId(itemId);
    setIsMessageOpen(true);
    scrollToSoon(`[data-quotes~="${itemId}"]`);
  }

  function selectQuote(itemId: string) {
    setSelectedId(itemId);
    setTab("review");
    const item = findItem(project.items, itemId);
    if (item) setShown(item.status);
    scrollToSoon(`#item-${itemId}`);
  }

  function goToTab(next: TabId) {
    setTab(next);
    focusSoon(`tab-${next}`);
  }

  return (
    <div className="mx-auto max-w-[92rem] px-4 py-6">
      <ProjectHeader
        id={id}
        title={project.title}
        status={saver && status}
        onTitleChange={(title) => edit({ title })}
        onRetrySave={() => saver?.send()}
        onDeleting={() => saver?.stop()}
      />

      {id === null && (
        <div className="mt-4 rounded-lg border border-unclear p-4">
          <p className="font-medium text-unclear">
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

      <div className="mt-6 flex flex-col gap-6 @4xl:grid @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @4xl:gap-10">
        <div className="contents @4xl:sticky @4xl:top-6 @4xl:block @4xl:space-y-4 @4xl:self-start">
          <OriginalMessage
            message={project.original_message}
            items={project.items}
            selectedId={selectedId}
            isOpen={isMessageOpen}
            isPinned={tab === "review"}
            onToggle={() => setIsMessageOpen(!isMessageOpen)}
            onSelect={selectQuote}
          />
          <NextStep project={project} tab={tab} onGo={goToTab} />
          {tab !== "questions" && <TopQuestions project={project} />}
        </div>
        <Tabs selected={tab} onSelect={setTab}>
          {tab === "review" && (
            <ReviewTab
              items={project.items}
              selectedId={selectedId}
              shown={shown}
              onShow={setShown}
              onSelect={selectItem}
            />
          )}
          {tab === "brief" && <BriefTab project={project} onEdit={edit} />}
          {tab === "questions" && (
            <QuestionsTab project={project} onEdit={edit} />
          )}
          {tab === "message" && <MessageTab project={project} onEdit={edit} />}
        </Tabs>
      </div>
    </div>
  );
}
