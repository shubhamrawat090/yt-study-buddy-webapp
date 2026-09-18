import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  DEFAULT_REMOTE,
  loadRemoteConfig,
  loadSyncMeta,
  persistence,
  normalizeData,
  saveRemoteConfig,
  saveSyncMeta,
} from "@/lib/persistence";
import { loadStudyData, saveStudyData } from "@/lib/study-data.functions";
import { pullCustom, pushCustom } from "@/lib/custom-remote";
import { createDemoWorkspace, createEmptyData, newId } from "@/lib/demo-data";
import { useAuthState } from "@/hooks/use-auth-state";
import type {
  NoteRecord,
  Preferences,
  RemoteConfig,
  RemoteTarget,
  StudyBuddyData,
  StudyVideo,
  SyncState,
  TranscriptRecord,
  Workspace,
} from "@/lib/types";
import { computeStats } from "@/lib/study-calc";

const AUTOSAVE_DELAY = 4000;

/**
 * Single source of truth for the workspace. The browser copy (local storage)
 * is always the live one — the app works fully offline. A remote target is an
 * optional backup that is pushed in the background and reconciled
 * newest-wins on an explicit sync.
 */
export function useStudyBuddy() {
  const [data, setData] = useState<StudyBuddyData>(() => createEmptyData());
  const [hydrated, setHydrated] = useState(false);
  const [remote, setRemoteState] = useState<RemoteConfig>(DEFAULT_REMOTE);
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const { ready: authReady, signedIn, email, signOut } = useAuthState();

  const loadCloud = useServerFn(loadStudyData);
  const saveCloud = useServerFn(saveStudyData);

  const dataRef = useRef(data);
  dataRef.current = data;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** The target we can actually talk to right now. */
  const target: RemoteTarget =
    remote.target === "builtin" && !signedIn
      ? "none"
      : remote.target === "custom" && (!remote.supabaseUrl || !remote.supabaseKey)
        ? "none"
        : remote.target;

  // Hydrate from the browser once on mount.
  useEffect(() => {
    setData(persistence.load());
    setRemoteState(loadRemoteConfig());
    setLastSyncedAt(loadSyncMeta().lastSyncedAt);
    setOnline(navigator.onLine);
    setHydrated(true);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  // The browser copy is written on every change — instantly, always.
  useEffect(() => {
    if (!hydrated) return;
    persistence.save(data);
    saveSyncMeta({ localUpdatedAt: new Date().toISOString(), lastSyncedAt });
  }, [data, hydrated, lastSyncedAt]);

  const pushRemote = useCallback(
    async (payload: StudyBuddyData) => {
      if (remote.target === "custom") {
        await pushCustom({ url: remote.supabaseUrl, key: remote.supabaseKey }, payload);
      } else {
        await saveCloud({ data: payload });
      }
      const now = new Date().toISOString();
      setLastSyncedAt(now);
      saveSyncMeta({ localUpdatedAt: loadSyncMeta().localUpdatedAt, lastSyncedAt: now });
    },
    [remote, saveCloud],
  );

  /** Newest-wins reconcile with the remote copy. */
  const syncNow = useCallback(async () => {
    if (target === "none") return;
    if (!navigator.onLine) {
      setSyncState("offline");
      return;
    }
    setSyncState("loading");
    setSyncError(null);
    try {
      let remoteData: StudyBuddyData | null = null;
      let remoteUpdatedAt: string | null = null;
      if (target === "custom") {
        const snapshot = await pullCustom({ url: remote.supabaseUrl, key: remote.supabaseKey });
        remoteData = snapshot.data;
        remoteUpdatedAt = snapshot.updatedAt;
      } else {
        const cloud = await loadCloud();
        remoteData = cloud ? normalizeData(cloud) : null;
        remoteUpdatedAt = cloud?.workspace.updatedAt ?? null;
      }

      const localUpdatedAt = loadSyncMeta().localUpdatedAt;
      const remoteIsNewer =
        Boolean(remoteData) &&
        Boolean(remoteUpdatedAt) &&
        (!localUpdatedAt || new Date(remoteUpdatedAt!) > new Date(localUpdatedAt));

      if (remoteIsNewer && remoteData) {
        const merged: StudyBuddyData = {
          ...remoteData,
          preferences: {
            ...remoteData.preferences,
            // The Gemini key is browser-only and never round-trips.
            geminiKey: dataRef.current.preferences.geminiKey,
          },
        };
        setData(merged);
        const now = new Date().toISOString();
        setLastSyncedAt(now);
      } else {
        setSyncState("saving");
        await pushRemote(dataRef.current);
      }
      setSyncState("saved");
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Sync failed.");
      setSyncState("error");
    }
  }, [target, remote, loadCloud, pushRemote]);

  // Background auto-save to the remote target; failures never block the app.
  useEffect(() => {
    if (!hydrated || target === "none" || !remote.autoSync || !online) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      setSyncState("saving");
      pushRemote(dataRef.current)
        .then(() => setSyncState("saved"))
        .catch((error: unknown) => {
          setSyncError(error instanceof Error ? error.message : "Backup failed.");
          setSyncState("error");
        });
    }, AUTOSAVE_DELAY);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [data, hydrated, target, remote.autoSync, online, pushRemote]);

  /** Changes the backup destination and reconciles once. */
  const setRemote = useCallback(
    (next: RemoteConfig) => {
      setRemoteState(next);
      saveRemoteConfig(next);
    },
    [],
  );

  const update = useCallback((fn: (draft: StudyBuddyData) => StudyBuddyData) => {
    setData((prev) => fn(prev));
  }, []);

  const patchWorkspace = useCallback(
    (patch: Partial<Workspace>) =>
      update((prev) => ({
        ...prev,
        workspace: {
          ...prev.workspace,
          ...patch,
          updatedAt: new Date().toISOString(),
          version: prev.workspace.version + 1,
        },
      })),
    [update],
  );

  const patchPreferences = useCallback(
    (patch: Partial<Preferences>) =>
      update((prev) => ({ ...prev, preferences: { ...prev.preferences, ...patch } })),
    [update],
  );

  const videos = useMemo(
    () => [...data.workspace.videos].sort((a, b) => a.order - b.order),
    [data.workspace.videos],
  );

  const activeVideo = useMemo(() => {
    const byId = videos.find((v) => v.id === data.preferences.activeVideoId);
    return byId ?? videos[0] ?? null;
  }, [videos, data.preferences.activeVideoId]);

  const stats = useMemo(() => computeStats(videos), [videos]);

  const setActiveVideo = useCallback(
    (id: string) => patchPreferences({ activeVideoId: id }),
    [patchPreferences],
  );

  const addVideo = useCallback(
    (video: Omit<StudyVideo, "id" | "order" | "createdAt" | "updatedAt" | "completed"> & {
      completed?: boolean;
    }) => {
      const ts = new Date().toISOString();
      const id = newId("vid");
      update((prev) => ({
        ...prev,
        workspace: {
          ...prev.workspace,
          videos: [
            ...prev.workspace.videos,
            {
              ...video,
              id,
              completed: video.completed ?? false,
              order: prev.workspace.videos.length,
              createdAt: ts,
              updatedAt: ts,
            },
          ],
          updatedAt: ts,
        },
        preferences: { ...prev.preferences, activeVideoId: id },
      }));
      return id;
    },
    [update],
  );

  const replaceVideos = useCallback(
    (
      items: Array<
        Omit<StudyVideo, "id" | "order" | "createdAt" | "updatedAt" | "completed"> & {
          completed?: boolean;
        }
      >,
    ) => {
      const ts = new Date().toISOString();
      const vids: StudyVideo[] = items.map((item, index) => ({
        ...item,
        id: newId("vid"),
        completed: item.completed ?? false,
        order: index,
        createdAt: ts,
        updatedAt: ts,
      }));
      const keptIds = new Set(vids.map((v) => v.id));
      update((prev) => ({
        ...prev,
        workspace: {
          ...prev.workspace,
          videos: vids,
          updatedAt: ts,
        },
        transcripts: prev.transcripts.filter((t) => keptIds.has(t.videoId)),
        notes: prev.notes.filter((n) => keptIds.has(n.videoId)),
        preferences: { ...prev.preferences, activeVideoId: vids[0]?.id ?? null },
      }));
    },
    [update],
  );

  const updateVideo = useCallback(
    (id: string, patch: Partial<StudyVideo>) =>
      update((prev) => ({
        ...prev,
        workspace: {
          ...prev.workspace,
          videos: prev.workspace.videos.map((v) =>
            v.id === id ? { ...v, ...patch, updatedAt: new Date().toISOString() } : v,
          ),
          updatedAt: new Date().toISOString(),
        },
      })),
    [update],
  );

  const deleteVideo = useCallback(
    (id: string) =>
      update((prev) => {
        const remaining = prev.workspace.videos
          .filter((v) => v.id !== id)
          .sort((a, b) => a.order - b.order)
          .map((v, index) => ({ ...v, order: index }));
        return {
          ...prev,
          workspace: { ...prev.workspace, videos: remaining },
          transcripts: prev.transcripts.filter((t) => t.videoId !== id),
          notes: prev.notes.filter((n) => n.videoId !== id),
          preferences: {
            ...prev.preferences,
            activeVideoId:
              prev.preferences.activeVideoId === id ? (remaining[0]?.id ?? null) : prev.preferences.activeVideoId,
          },
        };
      }),
    [update],
  );

  const moveVideo = useCallback(
    (id: string, direction: -1 | 1) =>
      update((prev) => {
        const sorted = [...prev.workspace.videos].sort((a, b) => a.order - b.order);
        const index = sorted.findIndex((v) => v.id === id);
        const target = index + direction;
        const a = sorted[index];
        const b = sorted[target];
        if (index < 0 || !a || !b) return prev;
        sorted[index] = b;
        sorted[target] = a;
        return {
          ...prev,
          workspace: {
            ...prev.workspace,
            videos: sorted.map((v, i) => ({ ...v, order: i })),
          },
        };
      }),
    [update],
  );

  const setAllCompleted = useCallback(
    (completed: boolean) =>
      update((prev) => ({
        ...prev,
        workspace: {
          ...prev.workspace,
          videos: prev.workspace.videos.map((v) => ({ ...v, completed })),
        },
      })),
    [update],
  );

  const saveTranscript = useCallback(
    (record: TranscriptRecord) =>
      update((prev) => ({
        ...prev,
        transcripts: [
          ...prev.transcripts.filter((t) => t.videoId !== record.videoId),
          record,
        ],
      })),
    [update],
  );

  const saveNote = useCallback(
    (note: NoteRecord) =>
      update((prev) => ({
        ...prev,
        notes: [...prev.notes.filter((n) => n.id !== note.id), note],
      })),
    [update],
  );

  const deleteNote = useCallback(
    (id: string) => update((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) })),
    [update],
  );

  const loadDemo = useCallback(() => {
    const workspace = createDemoWorkspace();
    update((prev) => ({
      ...prev,
      workspace,
      transcripts: [],
      notes: [],
      preferences: { ...prev.preferences, activeVideoId: workspace.videos[0]?.id ?? null },
    }));
  }, [update]);

  const resetWorkspace = useCallback(() => {
    const empty = createEmptyData();
    update((prev) => ({ ...empty, preferences: { ...prev.preferences, activeVideoId: null } }));
  }, [update]);

  const transcriptFor = useCallback(
    (videoId: string | null) =>
      videoId ? (data.transcripts.find((t) => t.videoId === videoId) ?? null) : null,
    [data.transcripts],
  );

  const notesFor = useCallback(
    (videoId: string | null) => (videoId ? data.notes.filter((n) => n.videoId === videoId) : []),
    [data.notes],
  );

  /** Copies the browser workspace into the signed-in account. */
  const migrateLocalToCloud = useCallback(async () => {
    const local = persistence.load();
    if (!hasMigratableData(local)) {
      setMigrationOffer(false);
      return;
    }
    setSyncState("saving");
    try {
      await saveCloud({ data: local });
      cloudLoadedRef.current = true;
      skipNextSaveRef.current = true;
      setData(normalizeData(local));
      setMigrationOffer(false);
      setSyncState("saved");
    } catch {
      setSyncState("error");
    }
  }, [saveCloud]);

  /** Ignores the local data and starts the account empty. */
  const discardLocalMigration = useCallback(() => {
    setMigrationOffer(false);
    cloudLoadedRef.current = true;
    skipNextSaveRef.current = true;
    setData(createEmptyData());
  }, []);

  return {
    data,
    setData,
    authReady,
    signedIn,
    email,
    mode,
    syncState,
    migrationOffer,
    migrateLocalToCloud,
    discardLocalMigration,
    signOut,
    videos,
    activeVideo,
    stats,
    workspace: data.workspace,
    preferences: data.preferences,
    patchWorkspace,
    patchPreferences,
    setActiveVideo,
    addVideo,
    replaceVideos,
    updateVideo,
    deleteVideo,
    moveVideo,
    setAllCompleted,
    saveTranscript,
    saveNote,
    deleteNote,
    loadDemo,
    resetWorkspace,
    transcriptFor,
    notesFor,
  };
}

export type StudyBuddyStore = ReturnType<typeof useStudyBuddy>;
