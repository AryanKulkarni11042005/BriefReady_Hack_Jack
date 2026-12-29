import type {
  Brief,
  MailDraft,
  Project,
  ProjectPatch,
  Question,
} from "./types";

const hasText = ({ text }: { text: string }) => text.trim() !== "";

export function sortedQuestions({ questions }: Project) {
  return [...questions].sort((a, b) => a.priority - b.priority);
}

function renumber(questions: Question[]): Question[] {
  return questions.map((question, index) => ({
    ...question,
    priority: index + 1,
  }));
}

export function moveQuestion(questions: Question[], from: number, to: number) {
  const next = [...questions];
  next.splice(to, 0, ...next.splice(from, 1));
  return renumber(next);
}

// Lines that are still empty stay on screen but are not saved.
export function withoutEmptyLines(patch: ProjectPatch): ProjectPatch {
  const next = { ...patch };
  if (next.brief) {
    next.brief = {
      sections: next.brief.sections.map((section) => ({
        ...section,
        lines: section.lines.filter(hasText),
      })),
    };
  }
  if (next.checklist) next.checklist = next.checklist.filter(hasText);
  if (next.questions) next.questions = renumber(next.questions.filter(hasText));
  return next;
}

export function nextId(prefix: string, list: { id: string }[]) {
  const numbers = list.map(({ id }) => Number(id.slice(prefix.length)) || 0);
  return `${prefix}${Math.max(0, ...numbers) + 1}`;
}

export function briefAsText(title: string, brief: Brief) {
  const sections = brief.sections
    .map(({ heading, lines }) => ({ heading, lines: lines.filter(hasText) }))
    .filter(({ lines }) => lines.length > 0)
    .map(({ heading, lines }) =>
      [heading, ...lines.map((line) => `- ${line.text.trim()}`)].join("\n"),
    );
  return [title, ...sections].join("\n\n");
}

const numbered = (questions: Question[]) =>
  questions
    .filter(hasText)
    .map((question, index) => `${index + 1}. ${question.text.trim()}`);

export function questionsAsText(questions: Question[]) {
  return numbered(questions).join("\n");
}

// The same wording as backend/app/analysis/builder.py.
export function buildMessage(questions: Question[]): MailDraft {
  const lines = numbered(questions);
  if (lines.length === 0) {
    return {
      subject: "Everything looks clear",
      long: "Hi,\n\nThanks for the details. Everything looks clear and I am ready to get started.\n\nThank you",
      short: "Hi! Everything looks clear and I am ready to get started.",
    };
  }
  return {
    subject: "A few questions before I start",
    long: `Hi,\n\nThanks for the details. Before I start, could you confirm:\n${lines.join("\n")}\n\nThank you`,
    short: `Hi! Before I start: ${lines.join(" ")}`,
  };
}

function containsInOrder(text: string, questions: string[]) {
  let position = 0;
  return questions.every((question) => {
    const found = text.indexOf(question, position);
    position = found + question.length;
    return found >= 0;
  });
}

// True when both versions ask exactly the current questions, in this order.
// Other wording in the message can differ, because the user may edit it.
export function messageMatchesQuestions(
  message: MailDraft,
  questions: Question[],
) {
  const texts = questions.filter(hasText).map(({ text }) => text.trim());
  const asked = [...message.long.matchAll(/^\s*\d+\.\s+(.+)$/gm)];
  return (
    containsInOrder(message.long, texts) &&
    containsInOrder(message.short, texts) &&
    asked.every(([, text]) => texts.includes(text.trim()))
  );
}
