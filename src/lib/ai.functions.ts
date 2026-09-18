import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { promptForFormat } from "./note-formats";
import type { GenerateResult } from "./ai.server";

const NoteFormatSchema = z.enum([
  "comprehensive",
  "summary",
  "flashcards",
  "interview",
  "cheatsheet",
]);

const GenerateNotesInput = z.object({
  transcript: z.string().min(40, "Transcript is too short to summarise."),
  format: NoteFormatSchema,
  videoTitle: z.string().min(1),
  geminiKey: z.string().nullable().optional(),
  customPrompt: z.string().min(1).max(4000).nullable().optional(),
});

export interface GenerateNotesResult {
  content: string;
  provider: "gemini" | "builtin";
}

/**
 * Direct (synchronous) note generation — used in demo/local mode. In cloud
 * mode the Notes studio uses the async job flow in note-jobs.functions.ts.
 */
export const generateNotes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => GenerateNotesInput.parse(input))
  .handler(async ({ data }): Promise<GenerateResult> => {
    const system =
      data.customPrompt && data.customPrompt.trim().length > 0
        ? data.customPrompt
        : promptForFormat(data.format, data.videoTitle);
    const { generateNoteContent } = await import("./ai.server");
    return generateNoteContent({
      system,
      transcript: data.transcript,
      geminiKey: data.geminiKey ?? null,
    });
  });
