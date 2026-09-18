import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { persistence, hasMigratableData, normalizeData } from "@/lib/persistence";
import { loadStudyData, saveStudyData } from "@/lib/study-data.functions";
import { createDemoWorkspace, createEmptyData, newId } from "@/lib/demo-data";
import { useAuthState } from "@/hooks/use-auth-state";
import type {
  NoteRecord,
  Preferences,
  StudyBuddyData,
  StudyVideo,
  SyncState,
  TranscriptRecord,
  Workspace,
} from "@/lib/types";
import { computeStats } from "@/lib/study-calc";

/**
 * Single source of truth for the workspace. In "local" mode everything lives
 * in the browser; in "cloud" mode it syncs (debounced) to the signed-in
 * account, and a one-time migration moves local data up on first sign-in.
 */
export function useStudyBuddy() {
  const [data, setData] = useState<StudyBuddyData>(() => createEmptyData());
  const [mode, setMode] = useState<"local" | "cloud">("local");
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [migrationOffer, setMigrationOffer] = useState(false);
  const { ready: authReady, signedIn, email, signOut } = useAuthState();

  const loadCloud = useServerFn(loadStudyData);
  const saveCloud = useServerFn(saveStudyData);

  // Guards so a stale render never writes over freshly loaded cloud data.
  const cloudLoadedRef = useRef(false);
  const skipNextSaveRef = useRef(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Decide the storage mode once the session is known.
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    if (signedIn) {
      setSyncState("loading");
      loadCloud()
        .then((cloud) => {
          if (cancelled) return;
          cloudLoadedRef.current = true;
          skipNextSaveRef.current = true;
          if (cloud) {
            setData(normalizeData(cloud));
            setMigrationOffer(false);
          } else if (hasMigratableData(persistence.load())) {
            setMigrationOffer(true);
          }
          setMode("cloud");
          setSyncState("idle");
        })
        .catch(() => {
          if (cancelled) return;
          cloudLoadedRef.current = false;
          setMode("local");
          setData(persistence.load());
          setSyncState("error");
        });
    } else {
      cloudLoadedRef.current = false;
      setMode("local");
      setData(persistence.load());
      setSyncState("idle");
    }

    return () => {
      cancelled = true;
    };
  }, [authReady, signedIn, loadCloud]);

  // Persist changes: instantly to local storage, debounced to the cloud.
  useEffect(() => {
    if (!authReady) return;
    if (mode === "local") {
      if (!signedIn) persistence.save(data);
      return;
    }
    if (!cloudLoadedRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      setSyncState("saving");
      saveCloud({ data })
        .then(() => setSyncState("saved"))
        .catch(() => setSyncState("error"));
    }, 900);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [data, mode, signedIn, authReady, saveCloud]);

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
