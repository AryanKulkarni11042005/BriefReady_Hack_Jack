import { getNextStep } from "@/lib/nextStep";
import type { Project } from "@/lib/types";
import { Button } from "../Button";
import type { TabId } from "./Tabs";

type Props = { project: Project; tab: TabId; onGo: (tab: TabId) => void };

export function NextStep({ project, tab, onGo }: Props) {
  const { text, go } = getNextStep(project, tab);

  return (
    <section
      aria-label="What to do next"
      className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line pt-5"
    >
      <p className="flex-1 basis-72 text-muted">{text}</p>
      {go && (
        <Button look="primary" onClick={() => onGo(go.tab)}>
          {go.label}
        </Button>
      )}
    </section>
  );
}
