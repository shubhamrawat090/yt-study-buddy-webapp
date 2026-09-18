import type {
  BackupFile,
  ImportSummary,
  RemoteConfig,
  StudyBuddyData,
  StorageMode,
  SyncMeta,
} from "./types";
import { createEmptyData } from "./demo-data";

export const SCHEMA_VERSION = 1;
const STORAGE_KEY = "yt-study-buddy:v1";
const REMOTE_KEY = "yt-study-buddy:remote:v1";
const META_KEY = "yt-study-buddy:sync-meta:v1";

export const DEFAULT_REMOTE: RemoteConfig = {
  target: "none",
  supabaseUrl: "",
  supabaseKey: "",
  autoSync: true,
};

export function loadRemoteConfig(): RemoteConfig {
  if (typeof window === "undefined") return DEFAULT_REMOTE;
  try {
    const raw = window.localStorage.getItem(REMOTE_KEY);
    if (!raw) return DEFAULT_REMOTE;
    return { ...DEFAULT_REMOTE, ...(JSON.parse(raw) as Partial<RemoteConfig>) };
  } catch {
    return DEFAULT_REMOTE;
  }
}

export function saveRemoteConfig(config: RemoteConfig) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REMOTE_KEY, JSON.stringify(config));
}

export function loadSyncMeta(): SyncMeta {
  if (typeof window === "undefined") return { localUpdatedAt: null, lastSyncedAt: null };
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return { localUpdatedAt: null, lastSyncedAt: null };
    return { localUpdatedAt: null, lastSyncedAt: null, ...(JSON.parse(raw) as Partial<SyncMeta>) };
  } catch {
    return { localUpdatedAt: null, lastSyncedAt: null };
  }
}

export function saveSyncMeta(meta: SyncMeta) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(META_KEY, JSON.stringify(meta));
}

/**
 * Storage-agnostic contract. A SQL-backed provider can be added later without
 * touching any UI code.
 */
export interface PersistenceProvider {
  readonly mode: StorageMode;
  load(): StudyBuddyData;
  save(data: StudyBuddyData): void;
  clear(): void;
}

export class LocalStoragePersistenceProvider implements PersistenceProvider {
  readonly mode: StorageMode = "local";

  load(): StudyBuddyData {
    if (typeof window === "undefined") return createEmptyData();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyData();
      const parsed = JSON.parse(raw) as StudyBuddyData;
      return normalizeData(parsed);
    } catch {
      return createEmptyData();
    }
  }

  save(data: StudyBuddyData): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  clear(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export const persistence: PersistenceProvider = new LocalStoragePersistenceProvider();

export function normalizeData(data: Partial<StudyBuddyData>): StudyBuddyData {
  const empty = createEmptyData();
  if (!data || typeof data !== "object" || !data.workspace) return empty;
  return {
    schemaVersion: SCHEMA_VERSION,
    workspace: {
      ...empty.workspace,
      ...data.workspace,
      videos: Array.isArray(data.workspace.videos) ? data.workspace.videos : [],
    },
    transcripts: Array.isArray(data.transcripts) ? data.transcripts : [],
    notes: Array.isArray(data.notes) ? data.notes : [],
    preferences: { ...empty.preferences, ...(data.preferences ?? {}) },
  };
}

/** True when local data is worth offering to migrate into an account. */
export function hasMigratableData(data: StudyBuddyData): boolean {
  return data.workspace.videos.length > 0 || data.transcripts.length > 0 || data.notes.length > 0;
}

export function buildBackup(data: StudyBuddyData): BackupFile {
  return {
    app: "yt-study-buddy",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    // Never export the user's private API key.
    data: { ...data, preferences: { ...data.preferences, geminiKey: null } },
  };
}

export interface BackupPreview {
  valid: boolean;
  error?: string;
  workspaceTitle?: string;
  videoCount?: number;
  transcriptCount?: number;
  noteCount?: number;
  backup?: BackupFile;
}

export function previewBackup(rawJson: string): BackupPreview {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: "That file isn't valid JSON." };
  }
  const backup = parsed as BackupFile;
  if (!backup || backup.app !== "yt-study-buddy") {
    return { valid: false, error: "This isn't a YT Study-Buddy backup file." };
  }
  if (backup.schemaVersion !== SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Backup version ${backup.schemaVersion} isn't supported (expected ${SCHEMA_VERSION}).`,
    };
  }
  if (!backup.data?.workspace) {
    return { valid: false, error: "The backup is missing its workspace." };
  }
  return {
    valid: true,
    backup,
    workspaceTitle: backup.data.workspace.title,
    videoCount: backup.data.workspace.videos?.length ?? 0,
    transcriptCount: backup.data.transcripts?.length ?? 0,
    noteCount: backup.data.notes?.length ?? 0,
  };
}

/**
 * Merges a backup into the current data. Existing records are never deleted:
 * conflicting ids are kept as-is and reported.
 */
export function mergeBackup(
  current: StudyBuddyData,
  backup: BackupFile,
): { data: StudyBuddyData; summary: ImportSummary } {
  const summary: ImportSummary = {
    imported: 0,
    skipped: 0,
    conflicts: 0,
    invalid: 0,
    errors: [],
  };

  const videos = [...current.workspace.videos];
  const videoIds = new Set(videos.map((v) => v.id));
  let order = videos.length;

  for (const video of backup.data.workspace.videos ?? []) {
    if (!video?.id || typeof video.title !== "string") {
      summary.invalid += 1;
      continue;
    }
    if (videoIds.has(video.id)) {
      summary.conflicts += 1;
      summary.skipped += 1;
      continue;
    }
    videos.push({ ...video, order: order++ });
    videoIds.add(video.id);
    summary.imported += 1;
  }

  const transcripts = [...current.transcripts];
  const transcriptIds = new Set(transcripts.map((t) => t.videoId));
  for (const transcript of backup.data.transcripts ?? []) {
    if (!transcript?.videoId || typeof transcript.content !== "string") {
      summary.invalid += 1;
      continue;
    }
    if (transcriptIds.has(transcript.videoId)) {
      summary.conflicts += 1;
      summary.skipped += 1;
      continue;
    }
    transcripts.push(transcript);
    transcriptIds.add(transcript.videoId);
    summary.imported += 1;
  }

  const notes = [...current.notes];
  const noteIds = new Set(notes.map((n) => n.id));
  for (const note of backup.data.notes ?? []) {
    if (!note?.id || typeof note.content !== "string") {
      summary.invalid += 1;
      continue;
    }
    if (noteIds.has(note.id)) {
      summary.conflicts += 1;
      summary.skipped += 1;
      continue;
    }
    notes.push(note);
    noteIds.add(note.id);
    summary.imported += 1;
  }

  return {
    data: {
      ...current,
      workspace: { ...current.workspace, videos, updatedAt: new Date().toISOString() },
      transcripts,
      notes,
    },
    summary,
  };
}

export function downloadFile(filename: string, contents: string, mime = "text/plain") {
  const blob = new Blob([contents], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
