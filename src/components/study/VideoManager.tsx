import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { splitDuration, toSeconds, formatDuration } from "@/lib/study-calc";
import { parseYoutubeLink } from "@/lib/youtube";
import type { StudyVideo } from "@/lib/types";

interface VideoManagerProps {
  videos: StudyVideo[];
  onAdd: (video: {
    title: string;
    url: string;
    youtubeId: string | null;
    durationSeconds: number;
  }) => void;
  onUpdate: (id: string, patch: Partial<StudyVideo>) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
}

interface DraftState {
  title: string;
  url: string;
  hours: number;
  minutes: number;
  seconds: number;
}

const emptyDraft: DraftState = { title: "", url: "", hours: 0, minutes: 0, seconds: 0 };

export function VideoManager({ videos, onAdd, onUpdate, onDelete, onMove }: VideoManagerProps) {
  const [draft, setDraft] = useState<DraftState>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<DraftState>(emptyDraft);

  const submitAdd = () => {
    if (!draft.title.trim()) {
      toast.error("Give the video a title.");
      return;
    }
    const parsed = parseYoutubeLink(draft.url);
    if (draft.url.trim() && !parsed.valid) {
      toast.error("That doesn't look like a YouTube link.");
      return;
    }
    const durationSeconds = toSeconds(draft.hours, draft.minutes, draft.seconds);
    if (durationSeconds <= 0) {
      toast.error("Enter a duration greater than zero.");
      return;
    }
    if (parsed.videoId && videos.some((v) => v.youtubeId === parsed.videoId)) {
      toast.warning("That video is already in this course — adding it again.");
    }
    onAdd({
      title: draft.title.trim(),
      url: draft.url.trim(),
      youtubeId: parsed.videoId,
      durationSeconds,
    });
    setDraft(emptyDraft);
    toast.success("Video added.");
  };

  const startEdit = (video: StudyVideo) => {
    const { hours, minutes, seconds } = splitDuration(video.durationSeconds);
    setEditingId(video.id);
    setEditDraft({ title: video.title, url: video.url, hours, minutes, seconds });
  };

  const saveEdit = (id: string) => {
    const parsed = parseYoutubeLink(editDraft.url);
    const durationSeconds = toSeconds(editDraft.hours, editDraft.minutes, editDraft.seconds);
    if (!editDraft.title.trim() || durationSeconds <= 0) {
      toast.error("Title and a duration above zero are required.");
      return;
    }
    onUpdate(id, {
      title: editDraft.title.trim(),
      url: editDraft.url.trim(),
      youtubeId: parsed.videoId,
      durationSeconds,
    });
    setEditingId(null);
    toast.success("Video updated.");
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-lg border border-border bg-secondary/30 p-4 md:grid-cols-[2fr_2fr_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="new-title">Title</Label>
          <Input
            id="new-title"
            value={draft.title}
            placeholder="Lecture title"
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-url">YouTube URL</Label>
          <Input
            id="new-url"
            value={draft.url}
            placeholder="https://www.youtube.com/watch?v=..."
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Duration (h / m / s)</Label>
          <div className="flex items-end gap-2">
            {(["hours", "minutes", "seconds"] as const).map((unit) => (
              <Input
                key={unit}
                type="number"
                min={0}
                aria-label={unit}
                className="w-16"
                value={draft[unit]}
                onChange={(e) => setDraft({ ...draft, [unit]: Number(e.target.value) || 0 })}
              />
            ))}
            <Button onClick={submitAdd}>
              <Plus className="size-4" />
              Add
            </Button>
          </div>
        </div>
      </div>

      {videos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No videos yet. Paste a link above, add one manually, or load the demo course.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {videos.map((video, index) => (
            <li key={video.id} className="p-3">
              {editingId === video.id ? (
                <div className="grid gap-2 md:grid-cols-[2fr_2fr_auto]">
                  <Input
                    value={editDraft.title}
                    onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                  />
                  <Input
                    value={editDraft.url}
                    onChange={(e) => setEditDraft({ ...editDraft, url: e.target.value })}
                  />
                  <div className="flex items-center gap-2">
                    {(["hours", "minutes", "seconds"] as const).map((unit) => (
                      <Input
                        key={unit}
                        type="number"
                        min={0}
                        aria-label={unit}
                        className="w-16"
                        value={editDraft[unit]}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, [unit]: Number(e.target.value) || 0 })
                        }
                      />
                    ))}
                    <Button size="icon" onClick={() => saveEdit(video.id)} aria-label="Save">
                      <Check className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel"
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <Checkbox
                    checked={video.completed}
                    aria-label={`Mark ${video.title} watched`}
                    onCheckedChange={(checked) =>
                      onUpdate(video.id, { completed: checked === true })
                    }
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <span className="text-muted-foreground">#{index + 1}</span> {video.title}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatDuration(video.durationSeconds)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Move up"
                      disabled={index === 0}
                      onClick={() => onMove(video.id, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Move down"
                      disabled={index === videos.length - 1}
                      onClick={() => onMove(video.id, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit"
                      onClick={() => startEdit(video)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete"
                      onClick={() => {
                        onDelete(video.id);
                        toast.success("Video removed.");
                      }}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
