import { useState } from "react";
import { getReadiness } from "@/lib/briefLines";
import type { Project } from "@/lib/types";
import { Tick } from "../Tick";

// While the animation plays, only the items that have landed are counted.
type Props = { project: Project; landedIds: string[] | null };

export function Readiness({ project, landedIds }: Props) {
  const { settledIds, total, isReady: isReadyInTheEnd } = getReadiness(project);
  const settled = landedIds
    ? settledIds.filter((id) => landedIds.includes(id)).length
    : settledIds.length;
  const isReady = total > 0 && settled === total;

  // The "Brief ready" moment is only for a brief that was still open before.
  const [wasOpen, setWasOpen] = useState(!isReady);
  if (!isReady && !wasOpen) setWasOpen(true);
  const isMoment = isReady && wasOpen;

  return (
    <div data-readiness>
      <p role="status" className="sr-only">
        {isReadyInTheEnd && "Brief ready. "}
        {settledIds.length} of {total} settled
      </p>
      <p aria-hidden className="flex h-6 items-center justify-between gap-4">
        <span className="font-medium tabular-nums">
          {settled} of {total} settled
        </span>
        {isReady && (
          <span
            className={`flex items-center gap-1.5 font-medium ${isMoment ? "rise" : ""}`}
          >
            <Tick isDrawn={isMoment} />
            Brief ready
          </span>
        )}
      </p>
      <div
        aria-hidden
        className={`mt-2 h-1.5 overflow-hidden rounded-full bg-line ${isMoment ? "swell" : ""}`}
      >
        <div
          className="h-full w-full rounded-full bg-ink transition-transform duration-500 ease-out"
          style={{
            transform: `translateX(${total ? (settled / total) * 100 - 100 : -100}%)`,
          }}
        />
      </div>
    </div>
  );
}
