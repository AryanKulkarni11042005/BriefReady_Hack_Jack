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
  AI_FAILED: "The AI couldn't analyse this message. Please try again.",
  AI_BUSY: "The AI service is busy. Wait a minute, then try again.",
  SERVER_ERROR: "Something went wrong on our side. Please try again.",
  NETWORK:
    "We couldn't reach BriefReady, or it took too long to answer. Check your connection and try again.",
};
