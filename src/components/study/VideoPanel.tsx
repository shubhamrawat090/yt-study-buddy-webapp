import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ListVideo, Play, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { embedUrl, thumbnailUrl, watchUrl } from "@/lib/youtube";
import { formatDuration } from "@/lib/study-calc";
import type { StudyVideo, Workspace } from "@/lib/types";

interface VideoPanelProps {
  workspace: Workspace;
  videos: StudyVideo[];
  activeVideo: StudyVideo;
  onSelect: (id: string) => void;
  onToggleComplete: (id: string, completed: boolean) => void;
}

export function VideoPanel({
  workspace,
  videos,
  activeVideo,
  onSelect,
  onToggleComplete,
}: VideoPanelProps) {
  const [playing, setPlaying] = useState(false);
  const index = videos.findIndex((v) => v.id === activeVideo.id);
  const isPlaylist = videos.length > 1;
  const embed = embedUrl(activeVideo.youtubeId);

  // Click-and-drag to scroll (mouse only; touch scrolls natively).
  // Pointer capture is taken only once movement passes the threshold,
  // so a plain click still reaches the card buttons.
  const useDragScroll = (axis: "x" | "y") => {
    const ref = useRef<HTMLDivElement>(null);
    const drag = useRef({ active: false, start: 0, scrollStart: 0, moved: false });

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      const pos = axis === "x" ? e.clientX : e.clientY;
      drag.current = {
        active: true,
        start: pos,
        scrollStart: axis === "x" ? el.scrollLeft : el.scrollTop,
        moved: false,
      };
    };
    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (!drag.current.active || !el) return;
      const delta = (axis === "x" ? e.clientX : e.clientY) - drag.current.start;
      if (!drag.current.moved && Math.abs(delta) > 5) {
        drag.current.moved = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* pointer already released */
        }
      }
      if (drag.current.moved) {
        if (axis === "x") el.scrollLeft = drag.current.scrollStart - delta;
        else el.scrollTop = drag.current.scrollStart - delta;
      }
    };
    const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (el && drag.current.moved) {
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          /* not captured */
        }
      }
      drag.current.active = false;
    };
    return { ref, drag, onPointerDown, onPointerMove, endDrag };
  };

  const strip = useDragScroll("x");
  const sidebar = useDragScroll("y");

  const go = (delta: number) => {
    const next = videos[index + delta];
    if (next) {
      setPlaying(false);
      onSelect(next.id);
    }
  };

  const pick = (id: string) => {
    // Ignore clicks that were actually the end of a drag-scroll.
    if (strip.drag.current.moved) {
      strip.drag.current.moved = false;
      return;
    }
    if (sidebar.drag.current.moved) {
      sidebar.drag.current.moved = false;
      return;
    }
    setPlaying(false);
    onSelect(id);
  };

  return (
    <section className="overflow-hidden rounded-lg border border-border/80 bg-card/70 shadow-sm backdrop-blur-md">
      <div className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <Badge
              className={cn(
                "gap-1.5",
                isPlaylist
                  ? "bg-primary/15 text-primary hover:bg-primary/15"
                  : "bg-info/15 text-info hover:bg-info/15",
              )}
            >
              <ListVideo className="size-3.5" />
              {isPlaylist ? `Playlist Video ${index + 1} of ${videos.length}` : "Single Video Mode"}
            </Badge>
            {activeVideo.channel ? <span>• {activeVideo.channel}</span> : null}
            <span>• {formatDuration(activeVideo.durationSeconds)}</span>
          </div>
          <h2 className="mt-2 truncate text-xl font-bold tracking-tight">{activeVideo.title}</h2>
          {isPlaylist ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Course: <span className="font-medium text-foreground">{workspace.title}</span>
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="sm" disabled={index <= 0} onClick={() => go(-1)}>
            <ChevronLeft className="size-4" />
            Previous
          </Button>
          <Button size="sm" disabled={index >= videos.length - 1} onClick={() => go(1)}>
            Next Video
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Video preview &amp; thumbnail
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground sm:mr-2">
                  <Checkbox
                    checked={activeVideo.completed}
                    onCheckedChange={(checked) => onToggleComplete(activeVideo.id, checked === true)}
                  />
                  Watched
                </label>
                <Button variant="secondary" size="sm" onClick={() => setPlaying((p) => !p)}>
                  <Tv className="size-4" />
                  {playing ? "Show Thumbnail" : "Embed Video Player"}
                </Button>
                <Button variant="secondary" size="sm" asChild>
                  <a href={watchUrl(activeVideo.youtubeId)} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" />
                    Open on YouTube
                  </a>
                </Button>
              </div>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-secondary">
              {playing && embed ? (
                <iframe
                  src={embed}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="size-full"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => embed && setPlaying(true)}
                  className="group relative size-full"
                >
                  {thumbnailUrl(activeVideo.youtubeId) ? (
                    <img
                      src={thumbnailUrl(activeVideo.youtubeId)!}
                      alt={activeVideo.title}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      No thumbnail available
                    </div>
                  )}
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/20 transition group-hover:bg-background/35">
                    <span className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl">
                      <Play className="size-7 fill-current" />
                    </span>
                    <span className="rounded-full bg-background/80 px-3 py-1 text-xs text-foreground">
                      Click to start interactive lecture player
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>

          {isPlaylist ? (
            <aside className="hidden w-[360px] shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-secondary/30 lg:flex">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="truncate text-sm font-semibold">
                  {workspace.title || "Course Modules"}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {index + 1} / {videos.length}
                </span>
              </div>
              <div
                ref={sidebar.ref}
                onPointerDown={sidebar.onPointerDown}
                onPointerMove={sidebar.onPointerMove}
                onPointerUp={sidebar.endDrag}
                onPointerCancel={sidebar.endDrag}
                className="scrollbar-subtle max-h-[26rem] cursor-grab select-none overflow-y-auto active:cursor-grabbing"
              >
                {videos.map((video, i) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => pick(video.id)}
                    className={cn(
                      "flex w-full items-start gap-3 px-3 py-2 text-left transition hover:bg-secondary/70",
                      video.id === activeVideo.id && "bg-primary/10 hover:bg-primary/15",
                    )}
                  >
                    <span className="w-4 shrink-0 pt-6 text-center text-xs text-muted-foreground">
                      {video.id === activeVideo.id ? (
                        <Play className="size-3 fill-primary text-primary" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="relative block aspect-video w-28 shrink-0 overflow-hidden rounded-md">
                      {thumbnailUrl(video.youtubeId, "mq") ? (
                        <img
                          src={thumbnailUrl(video.youtubeId, "mq")!}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : null}
                      <span className="absolute bottom-1 right-1 rounded bg-background/85 px-1 py-0.5 font-mono text-[10px]">
                        {formatDuration(video.durationSeconds)}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm leading-snug",
                          video.id === activeVideo.id && "font-semibold text-primary",
                        )}
                      >
                        {video.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {video.channel ?? ""}
                        {video.completed ? (
                          <span className="ml-1 font-medium text-success">• Watched</span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </aside>
          ) : null}
        </div>

        {isPlaylist ? (
          <div className="mt-5 lg:hidden">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Course Modules ({videos.length} Videos)
              </span>
            </div>
            <div
              ref={strip.ref}
              onPointerDown={strip.onPointerDown}
              onPointerMove={strip.onPointerMove}
              onPointerUp={strip.endDrag}
              onPointerCancel={strip.endDrag}
              className="scrollbar-subtle -mx-5 cursor-grab touch-pan-x select-none overflow-x-auto px-5 pb-2 active:cursor-grabbing"
            >
              <div className="flex w-max gap-3">
                {videos.map((video, i) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => pick(video.id)}
                    className={cn(
                      "w-44 overflow-hidden rounded-lg border bg-secondary/60 text-left transition hover:border-primary/60",
                      video.id === activeVideo.id ? "border-primary" : "border-border",
                    )}
                  >
                    <span className="relative block aspect-video w-full overflow-hidden">
                      {thumbnailUrl(video.youtubeId, "mq") ? (
                        <img
                          src={thumbnailUrl(video.youtubeId, "mq")!}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : null}
                      <span className="absolute bottom-1 right-1 rounded bg-background/85 px-1.5 py-0.5 font-mono text-[10px]">
                        {formatDuration(video.durationSeconds)}
                      </span>
                      {video.completed ? (
                        <span className="absolute left-1 top-1 rounded bg-success/90 px-1.5 py-0.5 text-[10px] font-semibold text-background">
                          Watched
                        </span>
                      ) : null}
                    </span>
                    <span className="block px-2 py-2 text-xs leading-snug">
                      #{i + 1} {video.title.length > 58 ? `${video.title.slice(0, 58)}…` : video.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
