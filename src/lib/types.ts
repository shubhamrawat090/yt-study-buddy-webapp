export type StorageMode = "local" | "cloud";

export type SyncState = "idle" | "loading" | "saving" | "saved" | "error" | "offline";

/** Where the browser copy is backed up to. "none" = this browser only. */
export type RemoteTarget = "none" | "builtin" | "custom";

export interface RemoteConfig {
  target: RemoteTarget;
  supabaseUrl: string;
  supabaseKey: string;
  autoSync: boolean;
}

export interface SyncMeta {
  localUpdatedAt: string | null;
  lastSyncedAt: string | null;
}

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

export type NoteFormat =
  | "comprehensive"
  | "summary"
  | "flashcards"
  | "interview"
  | "cheatsheet";

export type AiProviderId = "gemini" | "builtin";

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

export interface BackupFile {
  app: "yt-study-buddy";
  schemaVersion: number;
  exportedAt: string;
  data: StudyBuddyData;
}

export interface ImportSummary {
  imported: number;
  skipped: number;
  conflicts: number;
  invalid: number;
  errors: string[];
}
