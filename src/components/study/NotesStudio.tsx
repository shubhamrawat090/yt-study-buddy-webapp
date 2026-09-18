import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Download, Eye, Loader2, Pencil, Save, Sparkles, Trash2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

const MarkdownView = lazy(() => import("@/components/study/MarkdownView"));
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { StepCard } from "./StepCard";
import { NOTE_FORMATS, promptForFormat } from "@/lib/note-formats";
import { generateNotes } from "@/lib/ai.functions";
import { createNoteJob, getNoteJob, processNoteJob } from "@/lib/note-jobs.functions";
import type { NoteJobStatus } from "@/lib/note-jobs.functions";
import { BACKEND_LANG } from "@/lib/backend-config";
import {
  createNoteJob as createJavaNoteJob,
  generateNotes as generateJavaNotes,
  getNoteJob as getJavaNoteJob,
} from "@/lib/api-client";
import { downloadFile } from "@/lib/persistence";
import { newId } from "@/lib/demo-data";
import type { AiProviderId, NoteFormat, NoteRecord, StudyVideo } from "@/lib/types";

interface NotesStudioProps {
  step: number;
  video: StudyVideo | null;
  transcript: string;
  notes: NoteRecord[];
  geminiKey: string | null;
  /** When signed in, generation runs as an async job with live status. */
  useJobs: boolean;
  /** When signed in, saved notes go to the account, not just this browser. */
  cloudMode: boolean;
  onOpenKey: () => void;
  onSave: (note: NoteRecord) => void;
  onDelete: (id: string) => void;
}

interface ActiveJob {
  id: string;
  status: NoteJobStatus;
}

export function NotesStudio({
  step,
  video,
  transcript,
  notes,
  geminiKey,
  useJobs,
  cloudMode,
  onOpenKey,
  onSave,
  onDelete,
}: NotesStudioProps) {
  const [format, setFormat] = useState<NoteFormat>("comprehensive");
  const [content, setContent] = useState("");
  const [provider, setProvider] = useState<AiProviderId>("builtin");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [job, setJob] = useState<ActiveJob | null>(null);
  const [viewMode, setViewMode] = useState<"text" | "preview">("text");
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptText, setPromptText] = useState(() => promptForFormat("comprehensive", ""));
  const [promptDirty, setPromptDirty] = useState(false);

  const defaultPrompt = promptForFormat(format, video?.title ?? "");

  const runGenerate = useServerFn(generateNotes);
  const runCreateJob = useServerFn(createNoteJob);
  const runProcessJob = useServerFn(processNoteJob);
  const runGetJob = useServerFn(getNoteJob);
  const jobCancelledRef = useRef(false);
  const pollCountRef = useRef(0);

  // Leaving the video (or unmounting) abandons any in-flight polling.
  useEffect(() => {
    setContent("");
    setActiveNoteId(null);
    setViewMode("text");
    setJob(null);
    jobCancelledRef.current = true;
  }, [video?.id]);

  // A new format (or video) resets any prompt customisation to the default.
  useEffect(() => {
    setPromptText(promptForFormat(format, video?.title ?? ""));
    setPromptDirty(false);
  }, [format, video?.id]);

  const ready = transcript.trim().length >= 40;

  const providerLabel = geminiKey ? "Your Gemini key" : "Built-in AI";

  const pollJob = async (jobId: string) => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    for (let i = 0; i < 160; i += 1) {
      await sleep(1500);
      if (jobCancelledRef.current) return;
      pollCountRef.current = i;
      const view = BACKEND_LANG === "java"
        ? await getJavaNoteJob(jobId)
        : await runGetJob({ data: { jobId } });
      if (jobCancelledRef.current) return;
      setJob({ id: jobId, status: view.status });
      if (view.status === "done") {
        setContent(view.resultContent ?? "");
        setProvider(view.resultProvider ?? "builtin");
        setJob(null);
        setActiveNoteId(null);
        toast.success(
          view.resultProvider === "gemini"
            ? "Notes generated with your Gemini key."
            : "Notes generated.",
        );
        return;
      }
      if (view.status === "failed") {
        toast.error(view.error ?? "Note generation failed.");
        setJob(null);
        return;
      }
    }
    toast.error("Note generation timed out. Try again.");
    setJob(null);
  };

  const generate = async () => {
    if (!video || !ready) {
      toast.error("Add a transcript in the previous step first.");
      return;
    }
    setLoading(true);
    jobCancelledRef.current = false;
    try {
      if (useJobs) {
        const created = BACKEND_LANG === "java"
          ? await createJavaNoteJob({
              transcript,
              format,
              videoTitle: video.title,
              prompt: promptDirty ? promptText : null,
              geminiKey,
            })
          : await runCreateJob({
              data: { videoId: video.id, videoTitle: video.title, format },
            });
        setJob({ id: created.id, status: "pending" });
        if (BACKEND_LANG !== "java") {
          // The hosted job needs an explicit processor call; Java starts it itself.
          void runProcessJob({
            data: {
              jobId: created.id,
              transcript,
              geminiKey,
              customPrompt: promptDirty ? promptText : null,
            },
          }).catch(() => {
            /* failures land on the job row and surface via polling */
          });
        }
        await pollJob(created.id);
      } else {
        const args = {
            transcript,
            format,
            videoTitle: video.title,
            geminiKey,
            prompt: promptDirty ? promptText : null,
          };
        const result = BACKEND_LANG === "java"
          ? await generateJavaNotes(args)
          : await runGenerate({
              data: {
                transcript: args.transcript,
                format: args.format,
                videoTitle: args.videoTitle,
                geminiKey: args.geminiKey,
                customPrompt: args.prompt,
              },
            });
        setContent(result.content);
        setProvider(result.provider);
        toast.success(
          result.provider === "gemini" ? "Notes generated with your Gemini key." : "Notes generated.",
        );
        setActiveNoteId(null);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Note generation failed.");
      setJob(null);
    } finally {
      setLoading(false);
    }
  };

  const save = () => {
    if (!video || !content.trim()) return;
    const ts = new Date().toISOString();
    const existing = activeNoteId ? notes.find((n) => n.id === activeNoteId) : null;
    const note: NoteRecord = {
      id: existing?.id ?? newId("note"),
      videoId: video.id,
      format,
      content,
      provider,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    onSave(note);
    setActiveNoteId(note.id);
    toast.success(cloudMode ? "Saved to your account." : "Saved locally.");
  };

  return (
    <StepCard
      step={step}
      title="Generate Study Notes"
      description="Synthesize key concepts, code snippets, architectural trade-offs, and interview questions."
      actions={
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Format:</span>
          <Select value={format} onValueChange={(v) => setFormat(v as NoteFormat)}>
            <SelectTrigger className="w-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NOTE_FORMATS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button onClick={generate} disabled={!ready || loading}>
          {loading || job ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          Generate Study Notes
        </Button>
        <button
          type="button"
          onClick={onOpenKey}
          className="text-sm text-info underline-offset-4 hover:underline"
        >
          Using {providerLabel} (click to change)
        </button>
        <button
          type="button"
          onClick={() => setPromptOpen((open) => !open)}
          aria-expanded={promptOpen}
          className="text-sm text-info underline-offset-4 hover:underline"
        >
          {promptDirty ? "Edit Prompt (customized)" : "Edit Prompt"}
        </button>
        {!ready ? (
          <span className="text-sm italic text-muted-foreground">
            * Generate or paste a transcript above to enable this button.
          </span>
        ) : null}
      </div>

      {promptOpen ? (
        <div className="mt-3 space-y-2 rounded-md border border-border bg-muted/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Instructions sent to the AI</p>
            {promptDirty ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPromptText(defaultPrompt);
                  setPromptDirty(false);
                }}
              >
                Reset to default
              </Button>
            ) : null}
          </div>
          <Textarea
            value={promptText}
            rows={8}
            className="font-mono text-xs"
            aria-label="AI prompt instructions"
            onChange={(e) => {
              setPromptText(e.target.value);
              setPromptDirty(e.target.value !== defaultPrompt);
            }}
          />
          <p className="text-xs text-muted-foreground">
            The video transcript is added below these instructions automatically — no need to paste
            it here. Edits apply to the next generation.
          </p>
        </div>
      ) : null}

      {job ? (
        <p
          className="mt-2 flex items-center justify-end gap-2 text-sm text-muted-foreground"
          aria-live="polite"
        >
          <Loader2 className="size-3.5 animate-spin text-primary" />
          {job.status === "pending" ? "Note job queued…" : "Writing your notes…"}
        </p>
      ) : null}

      {content ? (
        <div className="mt-5 space-y-3">
          <div className="flex justify-end">
            <div className="flex rounded-md border border-border bg-muted/40 p-1" aria-label="Notes view">
              <Button
                type="button"
                size="sm"
                variant={viewMode === "text" ? "secondary" : "ghost"}
                aria-pressed={viewMode === "text"}
                onClick={() => setViewMode("text")}
              >
                <Pencil className="size-4" />
                Text
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "preview" ? "secondary" : "ghost"}
                aria-pressed={viewMode === "preview"}
                onClick={() => setViewMode("preview")}
              >
                <Eye className="size-4" />
                Preview
              </Button>
            </div>
          </div>
          {viewMode === "text" ? (
            <Textarea
              value={content}
              rows={16}
              className="font-mono text-sm"
              onChange={(e) => setContent(e.target.value)}
            />
          ) : (
            <article className="markdown-preview scrollbar-subtle min-h-96 max-h-[38rem] overflow-auto rounded-md border border-border bg-background p-5 text-sm leading-7">
              <Suspense
                fallback={<p className="text-sm text-muted-foreground">Rendering preview…</p>}
              >
                <MarkdownView content={content} />
              </Suspense>
            </article>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={save}>
              <Save className="size-4" />
              Save notes
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                downloadFile(
                  `${(video?.title ?? "notes").slice(0, 60).replace(/[^\w -]/g, "")}-notes.md`,
                  content,
                  "text/markdown",
                )
              }
            >
              <Download className="size-4" />
              Export .md
            </Button>
          </div>
        </div>
      ) : null}

      {notes.length > 0 ? (
        <div className="mt-6 space-y-2">
          <h3 className="text-sm font-semibold">Saved notes for this video</h3>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {notes.map((note) => (
              <li key={note.id} className="flex flex-wrap items-center gap-3 p-3">
                <Badge variant="outline">
                  {NOTE_FORMATS.find((f) => f.value === note.format)?.label ?? note.format}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {new Date(note.updatedAt).toLocaleString()} • {note.provider}
                </span>
                <div className="ml-auto flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setContent(note.content);
                      setFormat(note.format);
                      setProvider(note.provider);
                      setActiveNoteId(note.id);
                    }}
                  >
                    Open
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete note"
                    onClick={() => {
                      onDelete(note.id);
                      if (activeNoteId === note.id) {
                        setActiveNoteId(null);
                        setContent("");
                      }
                    }}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </StepCard>
  );
}
