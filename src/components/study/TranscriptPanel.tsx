import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Upload, Youtube } from "lucide-react";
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

interface TranscriptPanelProps {
  step: number;
  video: StudyVideo | null;
  transcript: TranscriptRecord | null;
  onSave: (record: TranscriptRecord) => void;
}

export function TranscriptPanel({ step, video, transcript, onSave }: TranscriptPanelProps) {
  const [text, setText] = useState(transcript?.content ?? "");
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const runFetch = useServerFn(fetchTranscript);

  useEffect(() => {
    setText(transcript?.content ?? "");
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
      toast.error("This video has no YouTube link, so captions can't be fetched.");
      return;
    }
    setLoading(true);
    try {
      const result = BACKEND_LANG === "java"
        ? await fetchTranscriptFromJava(video.youtubeId)
        : await runFetch({ data: { youtubeId: video.youtubeId } });
      if (result.error || !result.content) {
        toast.error(result.error ?? "Could not extract the transcript.");
        return;
      }
      setText(result.content);
      persist(result.content, "youtube");
      toast.success(
        `Transcript extracted${result.language ? ` (${result.language})` : ""}.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not extract the transcript.");
    } finally {
      setLoading(false);
    }
  };

  const onUpload = async (file: File) => {
    const content = await file.text();
    setText(content);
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
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text !== (transcript?.content ?? "")) persist(text, "manual");
        }}
      />
    </StepCard>
  );
}
