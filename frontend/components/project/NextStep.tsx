import { getNextStep } from "@/lib/nextStep";
import type { Project } from "@/lib/types";
import { Button } from "../Button";
import type { TabId } from "./Tabs";

type Props = { project: Project; tab: TabId; onGo: (tab: TabId) => void };

export function NextStep({ project, tab, onGo }: Props) {
  const { text, go } = getNextStep(project, tab);

  return (
    <section
      aria-labelledby="next-title"
      className="rounded-2xl border border-brand p-4"
    >
      <h2
        id="next-title"
        className="font-serif text-lg font-semibold text-brand"
      >
        What to do next
      </h2>
      <p className="mt-1">{text}</p>
      {go && (
        <Button look="primary" className="mt-3" onClick={() => onGo(go.tab)}>
          {go.label}
        </Button>
      )}
    </section>
  );
}
