import { useState } from "react";
import { focusSoon } from "@/lib/dom";
import { findItem } from "@/lib/origin";
import {
  moveQuestion,
  nextId,
  questionsAsText,
  sortedQuestions,
} from "@/lib/projectText";
import type { Project, ProjectPatch, Question } from "@/lib/types";
import { OriginBadge } from "../Badges";
import { Button } from "../Button";
import { CopyButton } from "../CopyButton";
import { TextArea } from "../TextArea";

const MAX_QUESTIONS = 20;
const smallButton =
  "min-h-11 cursor-pointer px-2 text-brand underline underline-offset-4 aria-disabled:cursor-default aria-disabled:text-muted aria-disabled:no-underline";

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

export function QuestionsTab({ project, onEdit }: Props) {
  const [moved, setMoved] = useState("");
  const questions = sortedQuestions(project);
  const last = questions.length - 1;
  const isFull = questions.length >= MAX_QUESTIONS;

  // Also numbers the priorities from 1 again.
  const save = (next: Question[]) =>
    onEdit({
      questions: next.map((q, index) => ({ ...q, priority: index + 1 })),
    });

  function move(from: number, to: number, buttonId: string) {
    if (to < 0 || to > last) return;
    onEdit({ questions: moveQuestion(questions, from, to) });
    setMoved(`Moved to number ${to + 1}`);
    focusSoon(buttonId);
  }

  return (
    <div className="space-y-5">
      <CopyButton label="Copy questions" text={questionsAsText(questions)} />
      <p role="status" className="sr-only">
        {moved}
      </p>
      {questions.length === 0 ? (
        <p className="text-muted">
          There are no questions. Add one if you still need to ask something.
        </p>
      ) : (
        <p className="text-muted">The most important question is first.</p>
      )}
      <ol className="grid gap-3 @lg:grid-cols-2">
        {questions.map((question, index) => {
          const { id, text, source_item_id } = question;
          const about = findItem(project.items, source_item_id);
          const label = `Question ${index + 1}`;
          return (
            <li key={id} className="rounded-lg bg-card p-3">
              <div className="flex items-start gap-3">
                <span aria-hidden className="w-6 pt-2 text-right font-medium">
                  {index + 1}.
                </span>
                <TextArea
                  id={`question-${id}`}
                  singleLine
                  aria-label={label}
                  value={text}
                  onChange={(next) =>
                    save(
                      questions.map((q) =>
                        q.id === id ? { ...q, text: next } : q,
                      ),
                    )
                  }
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
                {source_item_id === null ? (
                  <OriginBadge origin="added" />
                ) : (
                  <span className="text-sm text-muted wrap-anywhere">
                    {about && `About: ${about.text}`}
                  </span>
                )}
                <div>
                  <button
                    type="button"
                    id={`up-${id}`}
                    aria-label={`Move ${label} up`}
                    aria-disabled={index === 0}
                    onClick={() => move(index, index - 1, `up-${id}`)}
                    className={smallButton}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    id={`down-${id}`}
                    aria-label={`Move ${label} down`}
                    aria-disabled={index === last}
                    onClick={() => move(index, index + 1, `down-${id}`)}
                    className={smallButton}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => {
                      save(questions.filter((q) => q.id !== id));
                      focusSoon("add-question");
                    }}
                    className={smallButton}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div>
        <Button
          id="add-question"
          aria-disabled={isFull}
          className="aria-disabled:cursor-default aria-disabled:opacity-60"
          onClick={() => {
            if (isFull) return;
            const id = nextId("q", questions);
            save([
              ...questions,
              { id, priority: 0, text: "", source_item_id: null },
            ]);
            focusSoon(`question-${id}`);
          }}
        >
          Add a question
        </Button>
        {isFull && (
          <p className="mt-2 text-muted">
            You have {MAX_QUESTIONS} questions, which is the maximum.
          </p>
        )}
      </div>
    </div>
  );
}
