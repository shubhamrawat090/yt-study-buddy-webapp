import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { promptForFormat } from "./note-formats";
import type { NoteFormat } from "./types";

const NoteFormatSchema = z.enum([
  "comprehensive",
  "summary",
  "flashcards",
  "interview",
  "cheatsheet",
]);

export type NoteJobStatus = "pending" | "running" | "done" | "failed";

export interface NoteJobView {
  id: string;
  status: NoteJobStatus;
  error: string | null;
  resultContent: string | null;
  resultProvider: "gemini" | "builtin" | null;
  updatedAt: string;
}

/** Creates a note-generation job row and returns it. */
export const createNoteJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        videoId: z.string().min(1),
        videoTitle: z.string().min(1),
        format: NoteFormatSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const id = crypto.randomUUID();
    const { error } = await context.supabase.from("note_jobs").insert({
      id,
      user_id: context.userId,
      video_id: data.videoId,
      video_title: data.videoTitle,
      format: data.format,
      // The Gemini key never reaches the DB; result_provider is set on completion.
      provider: "builtin",
      status: "pending",
    });
    if (error) throw new Error(error.message);
    return { id, status: "pending" as NoteJobStatus };
  });

/**
 * Runs a pending note job: marks it running, calls the AI, and stores the
 * result or failure back on the job row. Fire-and-forget from the client —
 * progress is observed by polling getNoteJob.
 */
export const processNoteJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        jobId: z.string().min(1),
        transcript: z.string().min(40),
        geminiKey: z.string().nullable().optional(),
        customPrompt: z.string().min(1).max(4000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const jobRes = await supabase
      .from("note_jobs")
      .select("id, status, video_title, format")
      .eq("id", data.jobId)
      .eq("user_id", userId)
      .maybeSingle();
    if (jobRes.error) throw new Error(jobRes.error.message);
    const job = jobRes.data;
    if (!job) throw new Error("Note job not found.");
    if (job.status !== "pending") return { id: job.id, status: job.status };

    const touch = await supabase
      .from("note_jobs")
      .update({ status: "running", updated_at: new Date().toISOString() })
      .eq("id", job.id)
      .eq("user_id", userId);
    if (touch.error) throw new Error(touch.error.message);

    try {
      const system =
        data.customPrompt && data.customPrompt.trim().length > 0
          ? data.customPrompt
          : promptForFormat(job.format as NoteFormat, job.video_title);
      const { generateNoteContent } = await import("./ai.server");
      const result = await generateNoteContent({
        system,
        transcript: data.transcript,
        geminiKey: data.geminiKey ?? null,
      });
      const done = await supabase
        .from("note_jobs")
        .update({
          status: "done",
          result_content: result.content,
          result_provider: result.provider,
          error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id)
        .eq("user_id", userId);
      if (done.error) throw new Error(done.error.message);
      return { id: job.id, status: "done" as NoteJobStatus };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Note generation failed.";
      await supabase
        .from("note_jobs")
        .update({ status: "failed", error: message, updated_at: new Date().toISOString() })
        .eq("id", job.id)
        .eq("user_id", userId);
      return { id: job.id, status: "failed" as NoteJobStatus };
    }
  });

/** Polls a note job's status. Running jobs older than 3 minutes read as failed. */
export const getNoteJob = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ jobId: z.string().min(1) }).parse(input))
  .handler(async ({ data, context }): Promise<NoteJobView> => {
    const res = await context.supabase
      .from("note_jobs")
      .select("id, status, error, result_content, result_provider, updated_at")
      .eq("id", data.jobId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (res.error) throw new Error(res.error.message);
    const job = res.data;
    if (!job) throw new Error("Note job not found.");

    const staleMinutes = (Date.now() - new Date(job.updated_at).getTime()) / 60_000;
    if (job.status === "running" && staleMinutes > 3) {
      return {
        id: job.id,
        status: "failed",
        error: "This job was interrupted (page closed or timed out). Try again.",
        resultContent: null,
        resultProvider: null,
        updatedAt: job.updated_at,
      };
    }

    return {
      id: job.id,
      status: job.status as NoteJobStatus,
      error: job.error ?? null,
      resultContent: job.result_content ?? null,
      resultProvider: (job.result_provider ?? null) as NoteJobView["resultProvider"],
      updatedAt: job.updated_at,
    };
  });
