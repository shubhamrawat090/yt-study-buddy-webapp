/**
 * Shared domain types.
 *
 * Source of truth for the contract between the frontend (`/src`) and the
 * backends (`/backend/js`, `/backend/java`). The Java backend mirrors these
 * shapes as records/entities.
 */

export type NoteFormat =
  | "comprehensive"
  | "summary"
  | "flashcards"
  | "interview"
  | "cheatsheet";

export type AiProviderId = "gemini" | "builtin";

export type NoteJobStatus = "pending" | "running" | "done" | "failed";

export interface StudyVideo {
  id: string;
  title: string;
  url: string;
  youtubeId: string | null;
  durationSeconds: number;
  order: number;
  completed: boolean;
  channel?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptRecord {
  videoId: string;
  content: string;
  source: "youtube" | "upload" | "manual";
  updatedAt: string;
}

export interface NoteRecord {
  id: string;
  videoId: string;
  format: NoteFormat;
  content: string;
  provider: AiProviderId;
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  title: string;
  description: string;
  playlistUrl: string | null;
  targetDate: string | null;
  dailyMinutes: number;
  playbackSpeed: number;
  videos: StudyVideo[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface Preferences {
  geminiKey: string | null;
  activeVideoId: string | null;
}

export interface StudyBuddyData {
  schemaVersion: number;
  workspace: Workspace;
  transcripts: TranscriptRecord[];
  notes: NoteRecord[];
  preferences: Preferences;
}

/* ---------- REST contract (identical for the JS and Java backends) ---------- */

export interface HealthResponse {
  ok: true;
  backend: "js" | "java";
  version: string;
}

export interface GenerateNotesRequest {
  transcript: string;
  format: NoteFormat;
  videoTitle: string;
  /** Optional user-edited instructions; when absent the default prompt is used. */
  prompt?: string | null;
  /** Optional user Gemini key; never stored server-side. */
  geminiKey?: string | null;
}

export interface GenerateNotesResponse {
  content: string;
  provider: AiProviderId;
}

export interface NoteJobView {
  id: string;
  status: NoteJobStatus;
  error: string | null;
  resultContent: string | null;
  resultProvider: AiProviderId | null;
  updatedAt: string;
}

export interface PlaylistItem {
  youtubeId: string;
  title: string;
  durationSeconds: number;
  channel: string | null;
}

export interface PlaylistResponse {
  title: string | null;
  items: PlaylistItem[];
}

export type {
  Transcript,
  TranscriptErrorCode,
  TranscriptProvider,
  TranscriptStatus,
} from "./transcript.js";
export type TranscriptResponse = import("./transcript.js").Transcript;

export interface SaveStateResponse {
  ok: true;
  savedAt: string;
}
