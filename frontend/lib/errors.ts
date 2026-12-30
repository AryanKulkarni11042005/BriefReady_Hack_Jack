import type { ErrorCode } from "./types";

// NETWORK is ours: the backend could not be reached or took too long.
export type AppErrorCode = ErrorCode | "NETWORK";

export const errorMessages: Record<AppErrorCode, string> = {
  EMPTY_MESSAGE: "Paste a client's message first.",
  MESSAGE_TOO_LONG:
    "This message is over 10,000 characters. Shorten it and try again.",
  INVALID_REQUEST:
    "Something was wrong with this request. Check the message and try again.",
  NOT_FOUND: "This project doesn't exist or was deleted.",
  NO_REQUIREMENTS_FOUND:
    "This doesn't look like a project request. Paste a message where a client asks for some work, or try the example.",
  RATE_LIMITED: "Too many requests. Wait a minute, then try again.",
  AI_FAILED: "The AI couldn't read this. Please try again.",
  AI_BUSY: "The AI service is busy. Wait a minute, then try again.",
  SERVER_ERROR: "Something went wrong on our side. Please try again.",
  FILE_TOO_LARGE: "This file is over 10 MB. Upload a smaller file.",
  EMPTY_FILE: "This file has no readable text.",
  UNSUPPORTED_FILE_TYPE:
    "Upload a voice note, or a valid .pdf, .txt, or .eml file.",
  PASSWORD_PROTECTED_PDF:
    "This PDF is password-protected. Remove the password and try again.",
  SCANNED_PDF:
    "This PDF has no selectable text. It may be scanned — paste the text instead.",
  CORRUPT_FILE: "This file appears damaged or unreadable.",
  TOO_MANY_PAGES: "This PDF has more than 20 pages. Upload only the key pages.",
  IMPORT_TIMEOUT: "Reading this file took too long. Try a smaller file.",
  NO_SPEECH:
    "We couldn't hear any clear speech in this voice note. Try another one, or type the message.",
  VOICE_UNAVAILABLE:
    "Voice notes aren't available right now. Type or paste the message instead.",
  UNAUTHORIZED: "Your session expired. Sign in again to continue.",
  NETWORK:
    "We couldn't reach BriefReady, or it took too long to answer. Check your connection and try again.",
};
