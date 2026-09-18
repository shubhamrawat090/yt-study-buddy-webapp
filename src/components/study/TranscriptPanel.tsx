import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Loader2, Upload, Youtube } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StepCard } from "./StepCard";
import { fetchTranscript } from "@/lib/youtube.functions";
import { BACKEND_LANG } from "@/lib/backend-config";
import { fetchTranscript as fetchTranscriptFromJava } from "@/lib/api-client";
import { downloadFile } from "@/lib/persistence";
import type { StudyVideo, TranscriptRecord } from "@/lib/types";
import type { TranscriptStatus } from "../../../shared/transcript";

interface TranscriptPanelProps {
  step: number;
  video: StudyVideo | null;
  transcript: TranscriptRecord | null;
  onSave: (record: TranscriptRecord) => void;
}

export function TranscriptPanel({ step, video, transcript, onSave }: TranscriptPanelProps) {
  const [text, setText] = useState(transcript?.content ?? "");
  const [loading, setLoading] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<{ status: TranscriptStatus; message: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const runFetch = useServerFn(fetchTranscript);

  useEffect(() => {
    setText(transcript?.content ?? "");
    setFetchStatus(null);
  }, [transcript?.videoId, transcript?.content]);

  const persist = (content: string, source: TranscriptRecord["source"]) => {
    if (!video) return;
    onSave({
      videoId: video.id,
      content,
      source,
      updatedAt: new Date().toISOString(),
    });
  };

  const generate = async () => {
    if (!video?.youtubeId) {
      const message = "Invalid YouTube URL. Check the video link and try again.";
      setFetchStatus({ status: "invalid_video_id", message });
      toast.error(message);
      return;
    }
    setLoading(true);
    try {
      const result = BACKEND_LANG === "java"
        ? await fetchTranscriptFromJava(video.youtubeId)
        : await runFetch({ data: { youtubeId: video.youtubeId } });
      if (result.status !== "success" || !result.content) {
        const message = result.message ?? result.error ?? "The transcript provider temporarily failed.";
        setFetchStatus({ status: result.status, message });
        toast.error(message);
        return;
      }
      setFetchStatus({
        status: "success",
        message: `Transcript successfully retrieved${result.language ? ` (${result.language})` : ""}.`,
      });
      setText(result.content);
      persist(result.content, "youtube");
      toast.success(
        `Transcript successfully retrieved${result.language ? ` (${result.language})` : ""}.`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "The transcript provider temporarily failed.";
      setFetchStatus({ status: "provider_temporarily_failed", message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const onUpload = async (file: File) => {
    const content = await file.text();
    setText(content);
    setFetchStatus(null);
    persist(content, "upload");
    toast.success("Transcript uploaded.");
  };

  return (
    <StepCard
      step={step}
      title="Lecture Transcript"
      description="Extract the transcript from YouTube, or upload / paste it manually."
      actions={
        <>
          <Button onClick={generate} disabled={loading || !video}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Youtube className="size-4" />}
            Generate Transcript
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={!video}>
            <Upload className="size-4" />
            Upload .txt
          </Button>
          <Button
            variant="secondary"
            disabled={!text.trim() || !video}
            onClick={() =>
              downloadFile(
                `${(video?.title ?? "transcript").slice(0, 60).replace(/[^\w -]/g, "")}.txt`,
                text,
              )
            }
          >
            <Download className="size-4" />
            Export .txt
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,text/plain,.md,.srt,.vtt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onUpload(file);
              e.target.value = "";
            }}
          />
        </>
      }
    >
      {fetchStatus ? (
        <div
          role="status"
          className={`mb-3 flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${
            fetchStatus.status === "success"
              ? "border-success/30 bg-success/10 text-success"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {fetchStatus.status === "success" ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          )}
          <span>{fetchStatus.message}</span>
        </div>
      ) : null}
      <p className="mb-3 text-sm text-info">
        {text.trim()
          ? `${text.trim().split(/\s+/).length.toLocaleString()} words loaded${
              transcript?.source ? ` • source: ${transcript.source}` : ""
            }.`
          : "No transcript loaded yet. Generate above or paste content below."}
      </p>
      <Textarea
        value={text}
        rows={10}
        placeholder="Paste or write lecture transcript here. Once transcript is populated, the 'Generate Notes' button will highlight below..."
        className="font-mono text-sm"
        onChange={(e) => {
          setText(e.target.value);
          setFetchStatus(null);
        }}
        onBlur={() => {
          if (text !== (transcript?.content ?? "")) persist(text, "manual");
        }}
      />
    </StepCard>
  );
}
