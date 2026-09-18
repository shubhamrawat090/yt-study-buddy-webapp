import { useEffect, useState } from "react";
import { Download, Eye, Loader2, Pencil, Save, Sparkles, Trash2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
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
import { NOTE_FORMATS, generateMockNotes } from "@/lib/mock-ai";
import { generateNotes } from "@/lib/ai.functions";
import { downloadFile } from "@/lib/persistence";
import { newId } from "@/lib/demo-data";
import type { AiProviderId, NoteFormat, NoteRecord, StudyVideo } from "@/lib/types";

interface NotesStudioProps {
  step: number;
  video: StudyVideo | null;
  transcript: string;
  notes: NoteRecord[];
  geminiKey: string | null;
  preferMock: boolean;
  onOpenKey: () => void;
  onSave: (note: NoteRecord) => void;
  onDelete: (id: string) => void;
}

export function NotesStudio({
  step,
  video,
  transcript,
  notes,
  geminiKey,
  preferMock,
  onOpenKey,
  onSave,
  onDelete,
}: NotesStudioProps) {
  const [format, setFormat] = useState<NoteFormat>("comprehensive");
  const [content, setContent] = useState("");
  const [provider, setProvider] = useState<AiProviderId>("mock");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"text" | "preview">("text");
  const runGenerate = useServerFn(generateNotes);

  useEffect(() => {
    setContent("");
    setActiveNoteId(null);
    setViewMode("text");
  }, [video?.id]);

  const ready = transcript.trim().length >= 40;

  const providerLabel = preferMock
    ? "Mock AI (offline demo)"
    : geminiKey
      ? "Your Gemini key"
      : "Built-in AI";

  const generate = async () => {
    if (!video || !ready) {
      toast.error("Add a transcript in the previous step first.");
      return;
    }
    setLoading(true);
    try {
      if (preferMock) {
        const mock = generateMockNotes(transcript, format, video.title);
        setContent(mock);
        setProvider("mock");
        toast.success("Mock notes generated.");
      } else {
        const result = await runGenerate({
          data: { transcript, format, videoTitle: video.title, geminiKey },
        });
        setContent(result.content);
        setProvider(result.provider);
        toast.success(
          result.provider === "gemini" ? "Notes generated with your Gemini key." : "Notes generated.",
        );
      }
      setActiveNoteId(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Note generation failed.");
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
    toast.success("Saved locally.");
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
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={!ready || loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          Generate Study Notes
        </Button>
        <button
          type="button"
          onClick={onOpenKey}
          className="text-sm text-info underline-offset-4 hover:underline"
        >
          Using {providerLabel} (click to change)
        </button>
        {!ready ? (
          <span className="text-sm italic text-muted-foreground">
            * Generate or paste a transcript above to enable this button.
          </span>
        ) : null}
      </div>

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
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
            </article>
          )}
          <div className="flex flex-wrap gap-2">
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
