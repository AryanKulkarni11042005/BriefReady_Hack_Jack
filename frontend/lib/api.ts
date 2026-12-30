import { errorMessages, type AppErrorCode } from "./errors";
import { exampleProject } from "./exampleProject";
import type { ImportResponse, Project, ProjectPatch } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
// The backend can take about 40 seconds when it has to switch to the backup AI.
const TIMEOUT_MS = 60_000;
const HEALTH_TIMEOUT_MS = 15_000;
// Browsers refuse to finish larger requests after the page has closed.
const KEEPALIVE_LIMIT = 60_000;

export const usesFakeData = process.env.NEXT_PUBLIC_USE_FAKE_DATA === "true";

export class ApiError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(errorMessages[code]);
  }
}

export function getErrorCode(error: unknown): AppErrorCode {
  return error instanceof ApiError ? error.code : "SERVER_ERROR";
}

function readErrorCode(body: unknown): AppErrorCode {
  const code = (body as { error?: { code?: string } } | null)?.error?.code;
  return code && Object.hasOwn(errorMessages, code)
    ? (code as AppErrorCode)
    : "SERVER_ERROR";
}

async function request<T>(method: string, path: string, data?: unknown) {
  if (!API_URL) {
    console.error("NEXT_PUBLIC_API_URL is not set. See frontend/.env.example.");
    throw new ApiError("NETWORK");
  }

  const body = data === undefined ? undefined : JSON.stringify(data);
  let response: Response;
  let text: string;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body,
      keepalive:
        method === "PATCH" &&
        new TextEncoder().encode(body).length < KEEPALIVE_LIMIT,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await response.text();
  } catch {
    throw new ApiError("NETWORK");
  }

  if (response.status === 204) return undefined as T;
  let reply: unknown;
  try {
    reply = JSON.parse(text);
  } catch {
    throw new ApiError("SERVER_ERROR");
  }
  if (!response.ok) throw new ApiError(readErrorCode(reply));
  return reply as T;
}

export async function isServerAwake() {
  // Without a server to wake, the real request shows what is wrong.
  if (usesFakeData || !API_URL) return true;
  try {
    const response = await fetch(`${API_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;

export async function analyse(message: string): Promise<Project> {
  if (usesFakeData) return exampleProject;
  return request<Project>("POST", "/projects/analyse", { message });
}

export async function getProject(id: string): Promise<Project> {
  if (usesFakeData) {
    if (id === exampleProject.id) return exampleProject;
    throw new ApiError("NOT_FOUND");
  }
  return request<Project>("GET", projectPath(id));
}

export function updateProject(id: string, patch: ProjectPatch) {
  return request<Project>("PATCH", projectPath(id), patch);
}

export async function deleteProject(id: string): Promise<void> {
  if (!usesFakeData) await request<void>("DELETE", projectPath(id));
}

export async function importFile(file: File): Promise<ImportResponse> {
  if (usesFakeData) {
    return {
      text: exampleProject.original_message,
      source: "txt",
      warning: "Example mode is on, so the sample message was loaded instead.",
    };
  }
  if (!API_URL) {
    console.error("NEXT_PUBLIC_API_URL is not set. See frontend/.env.example.");
    throw new ApiError("NETWORK");
  }

  const form = new FormData();
  form.append("file", file);
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}/import`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await response.text();
  } catch {
    throw new ApiError("NETWORK");
  }

  let reply: unknown;
  try {
    reply = JSON.parse(text);
  } catch {
    throw new ApiError("SERVER_ERROR");
  }
  if (!response.ok) throw new ApiError(readErrorCode(reply));
  return reply as ImportResponse;
}
