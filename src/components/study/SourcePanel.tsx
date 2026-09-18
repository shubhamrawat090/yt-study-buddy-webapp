import { useState } from "react";
import { Link2, Loader2, RotateCcw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StepCard } from "./StepCard";
import { parseYoutubeLink } from "@/lib/youtube";
import { fetchVideoMeta } from "@/lib/youtube.functions";
import type { StudyVideo, Workspace } from "@/lib/types";

interface SourcePanelProps {
  step: number;
  workspace: Workspace;
  videos: StudyVideo[];
  onPatchWorkspace: (patch: Partial<Workspace>) => void;
  onAddVideo: (video: {
    title: string;
    url: string;
    youtubeId: string | null;
    durationSeconds: number;
    channel?: string;
  }) => void;
  onReset: () => void;
}

export function SourcePanel({
  step,
  workspace,
  videos,
  onPatchWorkspace,
  onAddVideo,
  onReset,
}: SourcePanelProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const runMeta = useServerFn(fetchVideoMeta);

  const load = async () => {
    const parsed = parseYoutubeLink(url);
    if (!parsed.valid) {
      toast.error("Paste a YouTube video or playlist link.");
      return;
    }
    if (parsed.playlistId && !parsed.videoId) {
      onPatchWorkspace({ playlistUrl: url.trim() });
      toast.info(
        "Playlist saved. YouTube doesn't expose playlist contents without an API key — add each video below.",
      );
      return;
    }
    if (videos.some((v) => v.youtubeId === parsed.videoId)) {
      toast.warning("That video is already in this course.");
      return;
    }
    setLoading(true);
    try {
      const meta = await runMeta({ data: { youtubeId: parsed.videoId! } });
      onAddVideo({
        title: meta.title ?? "Untitled lecture",
        url: url.trim(),
        youtubeId: parsed.videoId,
        durationSeconds: 600,
        ...(meta.channel ? { channel: meta.channel } : {}),
      });
      if (parsed.playlistId) onPatchWorkspace({ playlistUrl: url.trim() });
      setUrl("");
      toast.success("Video added — set its real duration in the course list below.");
    } catch {
      toast.error("Couldn't read that video. Add it manually below.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <StepCard
      step={step}
      title="YouTube Video or Playlist URL"
      description="Paste a lecture or course link. Titles are fetched automatically; durations are yours to set."
      actions={
        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw className="size-4" />
          Reset workspace
        </Button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={url}
          placeholder="https://www.youtube.com/watch?v=... or a playlist link"
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void load();
          }}
        />
        <Button onClick={load} disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
          Load video
        </Button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Input
          value={workspace.title}
          aria-label="Course title"
          placeholder="Course title"
          onChange={(e) => onPatchWorkspace({ title: e.target.value })}
        />
        <Input
          value={workspace.description}
          aria-label="Course description"
          placeholder="Short description"
          onChange={(e) => onPatchWorkspace({ description: e.target.value })}
        />
      </div>
    </StepCard>
  );
}
