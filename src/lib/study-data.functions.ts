import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type {
  AiProviderId,
  NoteFormat,
  NoteRecord,
  StudyBuddyData,
  StudyVideo,
  TranscriptRecord,
  Workspace,
} from "./types";

const LooseRecord = z.record(z.string(), z.unknown());

const StudyDataInput = z.object({
  workspace: LooseRecord,
  videos: z.array(LooseRecord).max(2000),
  transcripts: z.array(LooseRecord).max(2000),
  notes: z.array(LooseRecord).max(2000),
  preferences: LooseRecord.optional(),
});

export type LoadStudyDataResult = StudyBuddyData | null;

/** Loads the signed-in user's whole workspace from the cloud. */
export const loadStudyData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LoadStudyDataResult> => {
    const { supabase, userId } = context;

    const [wsRes, videoRes, transcriptRes, noteRes] = await Promise.all([
      supabase.from("workspaces").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("videos").select("*").eq("user_id", userId).order("order_index", { ascending: true }),
      supabase.from("transcripts").select("*").eq("user_id", userId),
      supabase.from("notes").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
    ]);

    if (wsRes.error) throw new Error(wsRes.error.message);
    if (videoRes.error) throw new Error(videoRes.error.message);
    if (transcriptRes.error) throw new Error(transcriptRes.error.message);
    if (noteRes.error) throw new Error(noteRes.error.message);

    const ws = wsRes.data;
    if (!ws) return null;

    const workspace: Workspace = {
      id: ws.id,
      title: ws.title,
      description: ws.description ?? "",
      playlistUrl: ws.playlist_url ?? null,
      targetDate: ws.target_date ?? null,
      dailyMinutes: ws.daily_minutes ?? 60,
      playbackSpeed: ws.playback_speed ?? 1.5,
      videos: (videoRes.data ?? []).map(
        (v): StudyVideo => ({
          id: v.id,
          title: v.title,
          url: v.url,
          youtubeId: v.youtube_id ?? null,
          durationSeconds: v.duration_seconds ?? 0,
          order: v.order_index ?? 0,
          completed: v.completed ?? false,
          ...(v.channel ? { channel: v.channel } : {}),
          createdAt: v.created_at,
          updatedAt: v.updated_at,
        }),
      ),
      createdAt: ws.created_at,
      updatedAt: ws.updated_at,
      version: ws.version ?? 1,
    };

    const transcripts: TranscriptRecord[] = (transcriptRes.data ?? []).map((t) => ({
      videoId: t.video_id,
      content: t.content ?? "",
      source: (t.source ?? "manual") as TranscriptRecord["source"],
      updatedAt: t.updated_at,
    }));

    const notes: NoteRecord[] = (noteRes.data ?? []).map((n) => ({
      id: n.id,
      videoId: n.video_id,
      format: n.format as NoteFormat,
      content: n.content ?? "",
      provider: (n.provider ?? "builtin") as AiProviderId,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    }));

    return {
      schemaVersion: 1,
      workspace,
      transcripts,
      notes,
      preferences: {
        geminiKey: null, // the Gemini key never leaves the browser
        activeVideoId: ws.active_video_id ?? workspace.videos[0]?.id ?? null,
      },
    };
  });

/** Replaces the signed-in user's whole workspace in the cloud. */
export const saveStudyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => StudyDataInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const ws = data.workspace as unknown as Workspace;

    const workspaceRow = {
      user_id: userId,
      id: ws.id,
      title: ws.title ?? "My Study Workspace",
      description: ws.description ?? "",
      playlist_url: ws.playlistUrl ?? null,
      target_date: ws.targetDate ?? null,
      daily_minutes: ws.dailyMinutes ?? 60,
      playback_speed: ws.playbackSpeed ?? 1.5,
      active_video_id: (data.preferences?.["activeVideoId"] as string | undefined) ?? null,
      created_at: ws.createdAt,
      updated_at: new Date().toISOString(),
      version: ws.version ?? 1,
    };

    const videoRows = data.videos.map((v, index) => {
      const video = v as unknown as StudyVideo;
      return {
        user_id: userId,
        id: video.id,
        title: video.title ?? `Video ${index + 1}`,
        url: video.url ?? "",
        youtube_id: video.youtubeId ?? null,
        duration_seconds: Math.max(0, Math.floor(video.durationSeconds ?? 0)),
        order_index: Number.isFinite(video.order) ? video.order : index,
        completed: Boolean(video.completed),
        channel: video.channel ?? null,
        created_at: video.createdAt,
        updated_at: video.updatedAt,
      };
    });

    const transcriptRows = data.transcripts.map((t) => {
      const transcript = t as unknown as TranscriptRecord;
      return {
        user_id: userId,
        video_id: transcript.videoId,
        content: transcript.content ?? "",
        source: transcript.source ?? "manual",
        updated_at: transcript.updatedAt ?? new Date().toISOString(),
      };
    });

    const noteRows = data.notes.map((n) => {
      const note = n as unknown as NoteRecord;
      return {
        user_id: userId,
        id: note.id,
        video_id: note.videoId,
        format: note.format ?? "comprehensive",
        content: note.content ?? "",
        provider: note.provider ?? "builtin",
        created_at: note.createdAt,
        updated_at: note.updatedAt,
      };
    });

    // Replace-strategy sync: upsert the workspace, then swap out child rows.
    const wsResult = await supabase.from("workspaces").upsert(workspaceRow);
    if (wsResult.error) throw new Error(wsResult.error.message);

    const videosDel = await supabase.from("videos").delete().eq("user_id", userId);
    if (videosDel.error) throw new Error(videosDel.error.message);
    if (videoRows.length > 0) {
      const videosIns = await supabase.from("videos").insert(videoRows);
      if (videosIns.error) throw new Error(videosIns.error.message);
    }

    const transcriptsDel = await supabase.from("transcripts").delete().eq("user_id", userId);
    if (transcriptsDel.error) throw new Error(transcriptsDel.error.message);
    if (transcriptRows.length > 0) {
      const transcriptsIns = await supabase.from("transcripts").insert(transcriptRows);
      if (transcriptsIns.error) throw new Error(transcriptsIns.error.message);
    }

    const notesDel = await supabase.from("notes").delete().eq("user_id", userId);
    if (notesDel.error) throw new Error(notesDel.error.message);
    if (noteRows.length > 0) {
      const notesIns = await supabase.from("notes").insert(noteRows);
      if (notesIns.error) throw new Error(notesIns.error.message);
    }

    return { ok: true, savedAt: new Date().toISOString() };
  });
