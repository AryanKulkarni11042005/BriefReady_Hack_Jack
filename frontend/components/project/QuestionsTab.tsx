import { AnimatePresence, motion, Reorder } from "motion/react";
import { useState } from "react";
import { isFilledIn } from "@/lib/briefLines";
import { focusSoon } from "@/lib/dom";
import { findItem } from "@/lib/origin";
import {
  moveQuestion,
  nextId,
  questionsAsText,
  sortedQuestions,
} from "@/lib/projectText";
import type { Project, ProjectPatch, Question } from "@/lib/types";
import { Button } from "../Button";
import { CopyButton } from "../CopyButton";
import { lineMotion } from "./listMotion";
import { QuestionRow } from "./QuestionRow";

const MAX_QUESTIONS = 20;

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

export function QuestionsTab({ project, onEdit }: Props) {
  const [moved, setMoved] = useState("");
  const questions = sortedQuestions(project);
  const ids = questions.map(({ id }) => id);
  const isFull = questions.length >= MAX_QUESTIONS;

  // Also numbers the priorities from 1 again.
  const save = (next: Question[]) =>
    onEdit({
      questions: next.map((q, index) => ({ ...q, priority: index + 1 })),
    });

  function move(from: number, step: -1 | 1, buttonId: string) {
    const to = from + step;
    if (to < 0 || to >= questions.length) return;
    onEdit({ questions: moveQuestion(questions, from, to) });
    setMoved(`Moved to number ${to + 1}`);
    focusSoon(buttonId);
  }

  function addQuestion() {
    if (isFull) return;
    const id = nextId("q", questions);
    save([...questions, { id, priority: 0, text: "", source_item_id: null }]);
    focusSoon(`question-${id}`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          {questions.length === 0
            ? "There are no questions. Add one if you still need to ask something."
            : "The most important question is first. Drag to change the order."}
        </p>
        <CopyButton label="Copy questions" text={questionsAsText(questions)} />
      </div>
      <p role="status" className="sr-only">
        {moved}
      </p>

      <Reorder.Group
        as="ol"
        axis="y"
        values={ids}
        onReorder={(next: string[]) =>
          save(next.flatMap((id) => questions.filter((q) => q.id === id)))
        }
        className="relative mt-3"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {questions.map((question, index) => (
            <QuestionRow
              key={question.id}
              question={question}
              number={index + 1}
              about={findItem(project.items, question.source_item_id)?.text}
              isAnswered={isFilledIn(project, question.source_item_id)}
              isLast={index === questions.length - 1}
              onChange={(text) =>
                save(
                  questions.map((q) =>
                    q.id === question.id ? { ...q, text } : q,
                  ),
                )
              }
              onMove={(step, buttonId) => move(index, step, buttonId)}
              onRemove={() => {
                save(questions.filter(({ id }) => id !== question.id));
                focusSoon("add-question", { preventScroll: true });
              }}
            />
          ))}
        </AnimatePresence>
      </Reorder.Group>

      <motion.div
        layout="position"
        layoutDependency={ids.join()}
        transition={lineMotion.transition}
        className="mt-2 -ml-3"
      >
        <Button
          id="add-question"
          look="add"
          aria-disabled={isFull}
          className="aria-disabled:cursor-default aria-disabled:opacity-60"
          onClick={addQuestion}
        >
          + Add a question
        </Button>
        {isFull && (
          <p className="mt-2 px-3 text-muted">
            You have {MAX_QUESTIONS} questions, which is the maximum.
          </p>
        )}
      </motion.div>
    </div>
  );
}
