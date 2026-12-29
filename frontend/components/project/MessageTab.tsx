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

type Version = "long" | "short";
type Field = { name: keyof MailDraft; label: string; copy: string };

const versions: { id: Version; name: string }[] = [
  { id: "long", name: "Long, for email" },
  { id: "short", name: "Short, for chat" },
];

const fields: Record<Version, Field[]> = {
  long: [
    { name: "subject", label: "Email subject", copy: "Copy subject" },
    { name: "long", label: "Long version", copy: "Copy long version" },
  ],
  short: [{ name: "short", label: "Short version", copy: "Copy short version" }],
};

type Props = { project: Project; onEdit: (patch: ProjectPatch) => void };

export function MessageTab({ project, onEdit }: Props) {
  const [version, setVersion] = useState<Version>("long");
  const { mail_draft: message } = project;
  const questions = sortedQuestions(project);

  return (
    <div className="space-y-4">
      <Pills
        label="Show message"
        options={versions}
        selected={version}
        onSelect={setVersion}
      />
      {!messageMatchesQuestions(message, questions) && (
        <div className="rounded-lg border border-unclear p-4">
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
      {fields[version].map(({ name, label, copy }) => (
        <div key={name}>
          <label htmlFor={`message-${name}`} className="font-medium">
            {label}
          </label>
          <TextArea
            id={`message-${name}`}
            singleLine={name === "subject"}
            value={message[name]}
            onChange={(text) =>
              onEdit({ mail_draft: { ...message, [name]: text } })
            }
            className="mt-1 mb-2"
          />
          <CopyButton label={copy} text={message[name].trim()} />
        </div>
      ))}
    </div>
  );
}
