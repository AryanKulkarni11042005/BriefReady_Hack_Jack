import type { TabId } from "@/components/project/Tabs";
import { getReadiness } from "./briefLines";
import { messageMatchesQuestions, sortedQuestions } from "./projectText";
import type { Project, Status } from "./types";

type NextStep = { text: string; go?: { tab: TabId; label: string } };

const count = (number: number, word: string) =>
  `${number} ${word}${number === 1 ? "" : "s"}`;

const toMessage = { tab: "message", label: "Go to the message" } as const;

export function getNextStep(project: Project, tab: TabId): NextStep {
  const questions = sortedQuestions(project).filter(({ text }) => text.trim());
  const countItems = (status: Status) =>
    project.items.filter((item) => item.status === status).length;
  const unclear = countItems("unclear");
  const missing = countItems("missing");

  if (tab === "message") {
    return messageMatchesQuestions(project.mail_draft, questions)
      ? { text: "Copy the message and send it to your client." }
      : {
          text: "This message doesn't match your questions. Update or edit it, then send it to your client.",
        };
  }

  if (tab === "questions") {
    return questions.length > 0
      ? {
          text: `When your ${count(questions.length, "question")} look right, copy the message to your client.`,
          go: toMessage,
        }
      : {
          text: "Add a question if something is still open, or tell your client you are ready.",
          go: toMessage,
        };
  }

  if (unclear + missing === 0 || getReadiness(project).isReady) {
    return tab === "brief"
      ? { text: "Everything is settled. Check the brief, then copy it." }
      : {
          text: "Everything is settled. Check the brief next.",
          go: { tab: "brief", label: "Check the brief" },
        };
  }

  return {
    text: `Your client's message left ${count(unclear, "point")} unclear and ${count(missing, "point")} missing. Check what to ask them.`,
    go: {
      tab: "questions",
      label:
        questions.length > 0
          ? `Check ${count(questions.length, "question")}`
          : "Add a question",
    },
  };
}
