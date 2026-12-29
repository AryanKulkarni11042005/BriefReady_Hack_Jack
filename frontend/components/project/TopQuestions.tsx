import { sortedQuestions } from "@/lib/projectText";
import type { Project } from "@/lib/types";

const MAX_SHOWN = 3;

// Only on wide screens. On a phone the Questions tab is right below.
export function TopQuestions({ project }: { project: Project }) {
  const questions = sortedQuestions(project)
    .filter(({ text }) => text.trim())
    .slice(0, MAX_SHOWN);
  if (questions.length === 0) return null;

  return (
    <section
      aria-labelledby="top-questions"
      className="hidden rounded-2xl bg-card p-4 @4xl:block"
    >
      <h2
        id="top-questions"
        className="font-serif text-lg font-semibold text-brand"
      >
        Most important to ask
      </h2>
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        {questions.map(({ id, text }) => (
          <li key={id} className="wrap-anywhere">
            {text}
          </li>
        ))}
      </ol>
    </section>
  );
}
