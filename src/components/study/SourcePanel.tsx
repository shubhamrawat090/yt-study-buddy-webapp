import { useState } from "react";
import { Link2, Loader2, RotateCcw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StepCard } from "./StepCard";
import { parseYoutubeLink } from "@/lib/youtube";
import { fetchPlaylistVideos, fetchVideoMeta } from "@/lib/youtube.functions";
import { BACKEND_LANG } from "@/lib/backend-config";
import {
  fetchPlaylist as fetchPlaylistFromJava,
  fetchVideoMeta as fetchVideoMetaFromJava,
} from "@/lib/api-client";
import type { Workspace } from "@/lib/types";

interface SourcePanelProps {
  step: number;
  onPatchWorkspace: (patch: Partial<Workspace>) => void;
  onReplaceVideos: (videos: Array<{
    title: string;
    url: string;
    youtubeId: string | null;
    durationSeconds: number;
    channel?: string;
  }>) => void;
  onReset: () => void;
}

export function SourcePanel({
  step,
  onPatchWorkspace,
  onReplaceVideos,
  onReset,
}: SourcePanelProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const runMeta = useServerFn(fetchVideoMeta);
  const runPlaylist = useServerFn(fetchPlaylistVideos);

  const load = async () => {
    const parsed = parseYoutubeLink(url);
    if (!parsed.valid) {
      toast.error("Paste a YouTube video or playlist link.");
      return;
    }
    if (parsed.playlistId) {
      setLoading(true);
      try {
        const playlist = BACKEND_LANG === "java"
          ? await fetchPlaylistFromJava(parsed.playlistId)
          : await runPlaylist({ data: { playlistId: parsed.playlistId } });
        onReplaceVideos(
          playlist.items.map((item) => ({
            title: item.title,
            url: `https://www.youtube.com/watch?v=${item.youtubeId}&list=${parsed.playlistId}`,
            youtubeId: item.youtubeId,
            durationSeconds: item.durationSeconds,
            ...(item.channel ? { channel: item.channel } : {}),
          })),
        );
        onPatchWorkspace({
          playlistUrl: url.trim(),
          ...(playlist.title ? { title: playlist.title } : {}),
        });
        toast.success(
          playlist.items.length > 0
            ? `Loaded ${playlist.items.length} video${playlist.items.length === 1 ? "" : "s"} from the playlist.`
            : "That playlist has no videos.",
        );
        setUrl("");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Couldn't read that playlist. Try again.",
        );
      } finally {
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    try {
      const videoId = parsed.videoId;
      if (!videoId) return;
      const meta = BACKEND_LANG === "java"
        ? await fetchVideoMetaFromJava(videoId)
        : await runMeta({ data: { youtubeId: videoId } });
      onReplaceVideos([
        {
          title: meta.title ?? "Untitled lecture",
          url: url.trim(),
          youtubeId: videoId,
          durationSeconds: 600,
          ...(meta.channel ? { channel: meta.channel } : {}),
        },
      ]);
      if (parsed.playlistId) onPatchWorkspace({ playlistUrl: url.trim() });
      setUrl("");
      toast.success("Video loaded.");
    } catch {
      toast.error("Couldn't read that video. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <StepCard
      step={step}
      title="YouTube Video or Playlist URL"
      description="Paste a lecture or course link. Loading a new link replaces the current list."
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
    </StepCard>
  );
}
