/**
 * HTTP client for the external backend selected by BACKEND_FRAMEWORK_LANG.
 *
 * Every call is optional: if the backend isn't running, the caller falls back to
 * Lovable's built-in server functions (and local storage), so the app keeps
 * working offline. Nothing here ever contacts the backend that wasn't selected.
 */

import { BACKEND_LABEL, BACKEND_LANG, BACKEND_URL } from "./backend-config";
import type {
  AiProviderId,
  NoteFormat,
  StudyBuddyData,
  TranscriptRecord,
} from "./types";

const TIMEOUT_MS = 120_000;
const USER_ID = "local";

export interface BackendPlaylistItem {
  youtubeId: string;
  title: string;
  durationSeconds: number;
  channel: string | null;
}

export interface BackendNoteJob {
  id: string;
  status: "pending" | "running" | "done" | "failed";
  error: string | null;
  resultContent: string | null;
  resultProvider: AiProviderId | null;
  updatedAt: string;
}

export class BackendUnavailableError extends Error {
  constructor() {
    super(
      `The ${BACKEND_LABEL} backend at ${BACKEND_URL} isn't responding. Start it, or keep working from this browser.`,
    );
    this.name = "BackendUnavailableError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-user-id": USER_ID,
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new BackendUnavailableError();
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `The backend returned an error (${res.status}).`);
  }
  return (await res.json()) as T;
}

export const backendInfo = { lang: BACKEND_LANG, url: BACKEND_URL, label: BACKEND_LABEL };

/** True when the selected backend answers /api/health. */
export async function pingBackend(): Promise<{ ok: boolean; backend?: string; error?: string }> {
  try {
    const health = await request<{ ok: boolean; backend: string }>("/api/health", {
      method: "GET",
    });
    return { ok: true, backend: health.backend };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unreachable." };
  }
}

export function fetchVideoMeta(youtubeId: string) {
  return request<{ title: string | null; channel: string | null }>(
    `/api/youtube/meta?youtubeId=${encodeURIComponent(youtubeId)}`,
    { method: "GET" },
  );
}

export function fetchPlaylist(playlistId: string) {
  return request<{ title: string | null; items: BackendPlaylistItem[] }>(
    `/api/youtube/playlist?playlistId=${encodeURIComponent(playlistId)}`,
    { method: "GET" },
  );
}

export function fetchTranscript(youtubeId: string) {
  return request<Pick<TranscriptRecord, "content"> & { language: string | null; error?: string }>(
    `/api/youtube/transcript?youtubeId=${encodeURIComponent(youtubeId)}`,
    { method: "GET" },
  );
}

export interface GenerateNotesArgs {
  transcript: string;
  format: NoteFormat;
  videoTitle: string;
  prompt?: string | null;
  geminiKey?: string | null;
}

export function generateNotes(args: GenerateNotesArgs) {
  return request<{ content: string; provider: AiProviderId }>("/api/notes", {
    method: "POST",
    body: JSON.stringify(args),
  });
}

export function createNoteJob(args: GenerateNotesArgs) {
  return request<{ id: string; status: BackendNoteJob["status"] }>("/api/notes/jobs", {
    method: "POST",
    body: JSON.stringify(args),
  });
}

export function getNoteJob(id: string) {
  return request<BackendNoteJob>(`/api/notes/jobs/${encodeURIComponent(id)}`, { method: "GET" });
}

export function loadState() {
  return request<StudyBuddyData | null>("/api/state", { method: "GET" });
}

export function saveState(data: StudyBuddyData) {
  return request<{ ok: true; savedAt: string }>("/api/state", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}
