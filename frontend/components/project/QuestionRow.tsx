import { Reorder, useDragControls } from "motion/react";
import type { Question } from "@/lib/types";
import { IconButton } from "../IconButton";
import { TextArea } from "../TextArea";
import { lineMotion } from "./listMotion";

type Props = {
  question: Question;
  number: number;
  about?: string;
  isAnswered: boolean;
  isLast: boolean;
  onChange: (text: string) => void;
  onMove: (step: -1 | 1, buttonId: string) => void;
  onRemove: () => void;
};

export function QuestionRow({
  question: { id, text, source_item_id },
  number,
  about,
  isAnswered,
  isLast,
  onChange,
  onMove,
  onRemove,
}: Props) {
  const drag = useDragControls();
  const label = `Question ${number}`;
  const mark = isAnswered
    ? "Answered"
    : source_item_id === null
      ? "Added by you"
      : null;

  // Only the handle starts a drag, so text can still be selected. The buttons
  // do the same with the keyboard, so the row itself is not a tab stop.
  return (
    <Reorder.Item
      value={id}
      {...lineMotion}
      layout="position"
      dragListener={false}
      dragControls={drag}
      tabIndex={undefined}
      whileDrag={{ scale: 1.01 }}
      className="relative flex items-start gap-1 border-b border-line bg-page py-2"
    >
      <span
        aria-hidden
        data-drag-handle
        title="Drag to reorder"
        onPointerDown={(event) => {
          event.preventDefault();
          drag.start(event);
        }}
        className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-muted hover:text-ink active:cursor-grabbing"
      >
        <svg viewBox="0 0 12 20" className="h-5 w-3 fill-current">
          {[4, 10, 16].flatMap((y) =>
            [3, 9].map((x) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={1.5} />
            )),
          )}
        </svg>
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-end">
        <div className="flex min-w-0 flex-1 basis-72 items-start">
          <span
            aria-hidden
            className="w-7 shrink-0 py-2.5 text-right tabular-nums"
          >
            {number}.
          </span>
          <div className="min-w-0 flex-1">
            <TextArea
              id={`question-${id}`}
              singleLine
              look="plain"
              aria-label={isAnswered ? `${label}, answered` : label}
              value={text}
              onChange={onChange}
              className={isAnswered ? "text-muted" : ""}
            />
            {(about || mark) && (
              <p className="px-2 text-sm text-muted wrap-anywhere">
                {mark && (
                  <span className={isAnswered ? "font-medium text-ink" : ""}>
                    {mark}
                  </span>
                )}
                {mark && about && " · "}
                {about && `About: ${about}`}
              </p>
            )}
          </div>
        </div>
        <div className="flex">
          <IconButton
            id={`up-${id}`}
            icon="up"
            label={`Move ${label} up`}
            aria-disabled={number === 1}
            onClick={() => onMove(-1, `up-${id}`)}
          />
          <IconButton
            id={`down-${id}`}
            icon="down"
            label={`Move ${label} down`}
            aria-disabled={isLast}
            onClick={() => onMove(1, `down-${id}`)}
          />
          <IconButton
            icon="remove"
            label={`Remove ${label}`}
            onClick={onRemove}
          />
        </div>
      </div>
    </Reorder.Item>
  );
}
