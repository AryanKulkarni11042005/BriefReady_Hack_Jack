import { errorMessages, type AppErrorCode } from "./errors";
import { exampleProject } from "./exampleProject";
import {
  deleteGuestProject,
  getGuestProject,
  isGuestModeActive,
  saveGuestProject,
  updateGuestProject,
} from "./guestStore";
import { getSupabaseClient } from "./supabase";
import type {
  ImportResponse,
  Project,
  ProjectPatch,
  ProjectSummary,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
// The backend can take about 40 seconds when it has to switch to the backup AI.
const TIMEOUT_MS = 60_000;
const HEALTH_TIMEOUT_MS = 15_000;
// Browsers refuse to finish larger requests after the page has closed.
const KEEPALIVE_LIMIT = 60_000;

export const usesFakeData = process.env.NEXT_PUBLIC_USE_FAKE_DATA === "true";
export const PROJECTS_CHANGED_EVENT = "briefready:projects-changed";

export function notifyProjectsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  }
}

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

async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function request<T>(
  method: string,
  path: string,
  data?: unknown,
  explicitToken?: string,
  allowGuest = false,
) {
  if (!API_URL) {
    console.error("NEXT_PUBLIC_API_URL is not set. See frontend/.env.example.");
    throw new ApiError("NETWORK");
  }

  const token = explicitToken ?? (await getAccessToken());
  if (!token && !allowGuest) throw new ApiError("UNAUTHORIZED");

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const body = data === undefined ? undefined : JSON.stringify(data);
  if (body) headers["Content-Type"] = "application/json";

  let response: Response;
  let text: string;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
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

export async function listProjects(): Promise<ProjectSummary[]> {
  if (usesFakeData) {
    return [
      {
        id: exampleProject.id ?? "",
        title: exampleProject.title,
        created_at: exampleProject.created_at,
        updated_at: exampleProject.updated_at,
      },
    ];
  }
  return request<ProjectSummary[]>("GET", "/projects");
}

export async function createJudgeSample(
  accessToken?: string,
): Promise<Project> {
  if (usesFakeData) return exampleProject;
  const project = await request<Project>(
    "POST",
    "/projects/sample",
    undefined,
    accessToken,
  );
  notifyProjectsChanged();
  return project;
}

export async function analyse(message: string): Promise<Project> {
  if (usesFakeData) return exampleProject;
  const guest = isGuestModeActive();
  const project = await request<Project>(
    "POST",
    "/projects/analyse",
    { message },
    undefined,
    guest,
  );
  const result = guest ? saveGuestProject(project) : project;
  notifyProjectsChanged();
  return result;
}

export async function getProject(id: string): Promise<Project> {
  if (usesFakeData) {
    if (id === exampleProject.id) return exampleProject;
    throw new ApiError("NOT_FOUND");
  }
  if (isGuestModeActive()) {
    const local = getGuestProject(id);
    if (!local) throw new ApiError("NOT_FOUND");
    return local;
  }
  return request<Project>("GET", projectPath(id));
}

export async function updateProject(
  id: string,
  patch: ProjectPatch,
): Promise<Project> {
  if (isGuestModeActive()) {
    const updated = updateGuestProject(id, patch);
    if (!updated) throw new ApiError("NOT_FOUND");
    if (patch.title) notifyProjectsChanged();
    return updated;
  }
  const updated = await request<Project>("PATCH", projectPath(id), patch);
  if (patch.title) notifyProjectsChanged();
  return updated;
}

export async function deleteProject(id: string): Promise<void> {
  if (usesFakeData) return;
  if (isGuestModeActive()) {
    deleteGuestProject(id);
    notifyProjectsChanged();
    return;
  }
  await request<void>("DELETE", projectPath(id));
  notifyProjectsChanged();
}

export async function saveLocalProjectToCloud(
  project: Project,
  accessToken?: string,
): Promise<Project> {
  if (usesFakeData) return project;
  const saved = await request<Project>(
    "POST",
    "/projects",
    project,
    accessToken,
  );
  notifyProjectsChanged();
  return saved;
}

export async function deleteAllAccountProjects(): Promise<void> {
  if (usesFakeData) return;
  await request<void>("DELETE", "/projects");
  notifyProjectsChanged();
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

  const token = await getAccessToken();
  if (!token && !isGuestModeActive()) throw new ApiError("UNAUTHORIZED");

  const form = new FormData();
  form.append("file", file);
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}/import`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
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
