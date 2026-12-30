// These match Plan.md section 5. Field names must stay exactly the same.

export type Status = "confirmed" | "unclear" | "missing";

export type Category =
  | "deliverable"
  | "feature"
  | "design"
  | "content"
  | "deadline"
  | "budget"
  | "constraint"
  | "responsibility"
  | "other";

export type Item = {
  id: string;
  category: Category;
  text: string;
  status: Status;
  quote: string | null;
  note: string | null;
};

// source_item_id is null when the user added the line.
export type BriefLine = {
  text: string;
  to_be_confirmed: boolean;
  source_item_id: string | null;
};

export type Brief = {
  sections: { heading: string; lines: BriefLine[] }[];
};

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
  source_item_id: string | null;
};

export type Question = {
  id: string;
  priority: number;
  text: string;
  source_item_id: string | null;
};

export type MailDraft = {
  subject: string;
  long: string;
  short: string;
};

export type ProjectSummary = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

// id is null when the analysis worked but saving failed.
export type Project = {
  id: string | null;
  saved: boolean;
  title: string;
  original_message: string;
  items: Item[];
  vague_terms: string[];
  brief: Brief;
  checklist: ChecklistItem[];
  questions: Question[];
  mail_draft: MailDraft;
  created_at: string;
  updated_at: string;
};

export type ProjectPatch = Partial<
  Pick<Project, "title" | "brief" | "checklist" | "questions" | "mail_draft">
>;

export type ImportSource = "pdf" | "txt" | "eml" | "voice";

export type ImportResponse = {
  text: string;
  source: ImportSource;
  warning: string | null;
};

export type ErrorCode =
  | "EMPTY_MESSAGE"
  | "MESSAGE_TOO_LONG"
  | "INVALID_REQUEST"
  | "NOT_FOUND"
  | "NO_REQUIREMENTS_FOUND"
  | "RATE_LIMITED"
  | "AI_FAILED"
  | "AI_BUSY"
  | "SERVER_ERROR"
  | "FILE_TOO_LARGE"
  | "EMPTY_FILE"
  | "UNSUPPORTED_FILE_TYPE"
  | "PASSWORD_PROTECTED_PDF"
  | "SCANNED_PDF"
  | "CORRUPT_FILE"
  | "TOO_MANY_PAGES"
  | "IMPORT_TIMEOUT"
  | "NO_SPEECH"
  | "VOICE_UNAVAILABLE"
  | "UNAUTHORIZED";
