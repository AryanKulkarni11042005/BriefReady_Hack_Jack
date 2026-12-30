"use client";

import { MotionConfig, preloadFeatures, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { appTitle } from "@/lib/about";
import { usesFakeData } from "@/lib/api";
import { useAutosave } from "@/lib/autosave";
import { useLeaveWarning } from "@/lib/leaveWarning";
import type { Box } from "@/lib/newProject";
import { withoutEmptyLines } from "@/lib/projectText";
import { rememberProject } from "@/lib/recentProjects";
import { scrollWordsIntoView } from "@/lib/reveal";
import type { Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { pageWidth } from "../messageStyles";
import { BriefTab } from "./BriefTab";
import { ClientMessage, type MessageView } from "./ClientMessage";
import { MessageTab } from "./MessageTab";
import { NextStep } from "./NextStep";
import { ProjectHeader } from "./ProjectHeader";
import { QuestionsTab } from "./QuestionsTab";
import { Readiness } from "./Readiness";
import { ReviewTab } from "./ReviewTab";
import { TabList, TabPanel, type TabId } from "./Tabs";
import { useReveal } from "./useReveal";
import { useTab } from "./useTab";

type Props = {
  initialProject: Project;
  // Set for a new analysis: where the message box was on the start page.
  from?: Box;
  onBack?: () => void;
};

export function ProjectEditor({ initialProject, from, onBack }: Props) {
  const [project, setProject] = useState(initialProject);
  const root = useRef<HTMLDivElement>(null);
  const { tab, direction, panel, changeTab } = useTab();
  const { isPlaying, landedIds, play, skip } = useReveal(root, project, from);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pointedId, setPointedId] = useState<string | null>(null);
  const [messageView, setMessageView] = useState<MessageView>("short");
  const activeId = isPlaying ? null : (pointedId ?? selectedId);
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
    preloadFeatures();
  }, []);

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

  function openTab(next: TabId) {
    setPointedId(null);
    changeTab(next);
  }

  function pointAtItem(itemId: string | null) {
    setPointedId(itemId);
    if (itemId && root.current && !isPlaying) {
      scrollWordsIntoView(root.current, itemId);
    }
  }

  function selectItem(itemId: string) {
    if (messageView === "hidden") setMessageView("short");
    setSelectedId(itemId);
    requestAnimationFrame(() => {
      if (root.current) scrollWordsIntoView(root.current, itemId);
    });
  }

  function selectWords(itemId: string) {
    setSelectedId(itemId);
    openTab("review");
    requestAnimationFrame(() => {
      const item = document.getElementById(`item-${itemId}`);
      const message = root.current?.querySelector("[data-message-section]");
      if (!item || !message) return;
      item.scrollIntoView({ block: "nearest" });
      // Browsers count an item behind the pinned message as visible.
      const covered =
        message.getBoundingClientRect().bottom -
        item.getBoundingClientRect().top;
      if (covered > 0) window.scrollBy(0, -covered - 16);
    });
  }

  function goToTab(next: TabId) {
    openTab(next);
    requestAnimationFrame(() =>
      document.getElementById(`tab-${next}`)?.focus({ preventScroll: true }),
    );
  }

  function handleReveal() {
    if (isPlaying) return skip();
    window.scrollTo({ top: 0 });
    openTab("review");
    setMessageView("short");
    play();
  }

  return (
    <MotionConfig skipAnimations={useReducedMotion() ?? false}>
      <div ref={root} className={`${pageWidth} py-6`}>
        <div data-enter>
          <ProjectHeader
            id={id}
            title={project.title}
            status={saver && status}
            onTitleChange={(title) => edit({ title })}
            onRetrySave={() => saver?.send()}
            onDeleting={() => saver?.stop()}
          />
          {id === null && <NotSaved onBack={onBack} />}
          <div className="mt-5 mb-6">
            <TabList selected={tab} onSelect={openTab} />
          </div>
        </div>

        <ClientMessage
          message={project.original_message}
          items={project.items}
          activeId={activeId}
          selectedId={selectedId}
          view={messageView}
          isPinned={tab === "review"}
          onView={setMessageView}
          onSelect={selectWords}
          onPoint={setPointedId}
          actions={
            <button
              type="button"
              data-reveal-button
              onClick={handleReveal}
              className="min-h-11 min-w-16 md:min-h-9 cursor-pointer px-2 text-sm text-muted underline underline-offset-4 hover:text-ink motion-reduce:hidden"
            >
              {isPlaying ? "Skip" : "Replay"}
            </button>
          }
        />

        <div data-enter className="mt-5">
          <Readiness project={project} landedIds={landedIds} />
          <TabPanel ref={panel} selected={tab} direction={direction}>
            {tab === "review" && (
              <ReviewTab
                project={project}
                activeId={activeId}
                onPoint={pointAtItem}
                onSelect={selectItem}
                onEdit={edit}
              />
            )}
            {tab === "brief" && <BriefTab project={project} onEdit={edit} />}
            {tab === "questions" && (
              <QuestionsTab project={project} onEdit={edit} />
            )}
            {tab === "message" && (
              <MessageTab project={project} onEdit={edit} />
            )}
            <NextStep project={project} tab={tab} onGo={goToTab} />
          </TabPanel>
        </div>
      </div>
    </MotionConfig>
  );
}

function NotSaved({ onBack }: { onBack?: () => void }) {
  return (
    <div className="mt-4 rounded-lg border border-danger p-4">
      <p className="font-medium text-danger">
        These results were not saved, and your edits won&apos;t be saved either.
        Copy what you need before you leave.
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
  );
}
