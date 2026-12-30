import { getReadiness } from "@/lib/briefLines";
import { getNextStep } from "@/lib/nextStep";
import type { Project } from "@/lib/types";
import { Button } from "../Button";
import type { TabId } from "./Tabs";

type Props = { project: Project; onGo: (tab: TabId) => void };

export function Readiness({ project, onGo }: Props) {
  const { settled, total, isReady } = getReadiness(project);
  const go = isReady
    ? ({ tab: "brief", label: "Check the brief" } as const)
    : getNextStep(project, "review").go;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1 basis-60">
        <p role="status">
          {isReady && <span className="font-medium">Brief ready. </span>}
          <span className={isReady ? "text-muted" : "font-medium"}>
            {settled} of {total} settled
          </span>
        </p>
        <div aria-hidden className="mt-2 h-1.5 rounded-full bg-line">
          <div
            className="h-full rounded-full bg-ink transition-[width] duration-200"
            style={{ width: `${total ? (settled / total) * 100 : 0}%` }}
          />
        </div>
      </div>
      {go && (
        <Button look="primary" onClick={() => onGo(go.tab)}>
          {go.label}
        </Button>
      )}
    </div>
  );
}
