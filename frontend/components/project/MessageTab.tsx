import { useState } from "react";
import {
  buildMessage,
  messageMatchesQuestions,
  sortedQuestions,
} from "@/lib/projectText";
import type { MailDraft, Project, ProjectPatch } from "@/lib/types";
import { Button } from "../Button";
import { CopyButton } from "../CopyButton";
import { Pills } from "../Pills";
import { TextArea } from "../TextArea";

type Version = "email" | "chat";

const versions: { id: Version; name: string }[] = [
  { id: "email", name: "Email" },
  { id: "chat", name: "Chat" },
];

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

export function MessageTab({ project, onEdit }: Props) {
  const [version, setVersion] = useState<Version>("email");
  const { mail_draft: message } = project;
  const questions = sortedQuestions(project);
  const isEmail = version === "email";
  const change = (patch: Partial<MailDraft>) =>
    onEdit({ mail_draft: { ...message, ...patch } });

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pills
          label="Show message as"
          options={versions}
          selected={version}
          onSelect={setVersion}
        />
        <CopyButton
          key={version}
          look="primary"
          label={isEmail ? "Copy email" : "Copy message"}
          text={
            isEmail
              ? `Subject: ${message.subject.trim()}\n\n${message.long.trim()}`
              : message.short.trim()
          }
        />
      </div>

      {!messageMatchesQuestions(message, questions) && (
        <div className="border-l-2 border-field pl-4">
          <p>
            This message doesn&apos;t match your questions.{" "}
            <strong className="font-medium">
              Updating it replaces the subject and both versions, including your
              own edits.
            </strong>
          </p>
          <Button
            className="mt-3"
            onClick={() => onEdit({ mail_draft: buildMessage(questions) })}
          >
            Update message
          </Button>
        </div>
      )}

      {isEmail ? (
        <div key="email" className="rise rounded-xl border border-line">
          <div className="flex items-center gap-1 border-b border-line px-4 py-1">
            <span className="w-16 shrink-0 text-sm text-muted">To</span>
            <span className="px-2 py-2.5">Your client</span>
          </div>
          <div className="flex items-start gap-1 border-b border-line px-4 py-1">
            <label
              htmlFor="message-subject"
              className="w-16 shrink-0 py-3 text-sm text-muted"
            >
              Subject
            </label>
            <TextArea
              id="message-subject"
              singleLine
              look="plain"
              value={message.subject}
              onChange={(subject) => change({ subject })}
              className="font-medium"
            />
          </div>
          <div className="p-2">
            <TextArea
              id="message-long"
              look="plain"
              aria-label="Email text"
              value={message.long}
              onChange={(long) => change({ long })}
              className="min-h-64"
            />
          </div>
        </div>
      ) : (
        <div key="chat" className="rise flex justify-end py-4">
          <div className="w-full max-w-md rounded-2xl rounded-br-sm bg-card p-2">
            <TextArea
              id="message-short"
              look="plain"
              aria-label="Chat text"
              value={message.short}
              onChange={(short) => change({ short })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
