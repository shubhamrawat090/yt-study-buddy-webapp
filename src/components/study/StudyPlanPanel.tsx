import { CalendarClock, Gauge, ListChecks } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  PLAYBACK_SPEEDS,
  dailyMinutesForTarget,
  formatCalendarDate,
  formatMinutes,
  formatLongDuration,
  projectedFinishDate,
  watchTimeAtSpeed,
  type StudyStats,
} from "@/lib/study-calc";
import type { Workspace } from "@/lib/types";

interface StudyPlanPanelProps {
  workspace: Workspace;
  stats: StudyStats;
  onPatch: (patch: Partial<Workspace>) => void;
  onMarkAll: (completed: boolean) => void;
}

export function StudyPlanPanel({ workspace, stats, onPatch, onMarkAll }: StudyPlanPanelProps) {
  const speed = workspace.playbackSpeed;
  const finish = projectedFinishDate(stats.remainingSeconds, speed, workspace.dailyMinutes);
  const neededDaily = dailyMinutesForTarget(stats.remainingSeconds, speed, workspace.targetDate);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-xl border border-border bg-card/70 p-5 lg:col-span-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Gauge className="size-4 text-primary" />
          Finish time by playback speed
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {PLAYBACK_SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onPatch({ playbackSpeed: s })}
              className={cn(
                "rounded-lg border p-3 text-left transition hover:border-primary/60",
                s === speed ? "border-primary bg-primary/10" : "border-border bg-secondary/40",
              )}
            >
              <div className={cn("text-sm font-bold", s === speed && "text-primary")}>{s}x</div>
              <div className={cn("mt-1 text-xs font-medium", s === speed ? "text-foreground" : "text-muted-foreground")}>
                {formatLongDuration(watchTimeAtSpeed(stats.totalSeconds, s))}
              </div>
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {stats.completedCount} of {stats.videoCount} videos watched
            </span>
            <span className="font-semibold">{stats.completionPercent}%</span>
          </div>
          <Progress value={stats.completionPercent} />
          <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-xs text-muted-foreground">
            <span>
              Total: <strong className="font-semibold text-foreground">{formatLongDuration(stats.totalSeconds)}</strong>
            </span>
            <span>
              Watched: <strong className="font-semibold text-foreground">{formatLongDuration(stats.watchedSeconds)}</strong>
            </span>
            <span>
              Remaining at <strong className="font-semibold text-primary">{speed}x</strong>:{" "}
              <strong className="font-semibold text-foreground">
                {formatLongDuration(watchTimeAtSpeed(stats.remainingSeconds, speed))}
              </strong>
            </span>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => onMarkAll(true)}>
            <ListChecks className="size-4" />
            Mark all watched
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onMarkAll(false)}>
            Clear all
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card/70 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <CalendarClock className="size-4 text-primary" />
          Study plan
        </div>
        <div className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="daily-minutes">Daily study time (minutes)</Label>
            <Input
              id="daily-minutes"
              type="number"
              min={5}
              step={5}
              value={workspace.dailyMinutes}
              onChange={(e) => onPatch({ dailyMinutes: Math.max(5, Number(e.target.value) || 5) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="target-date">Target completion date</Label>
            <Input
              id="target-date"
              type="date"
              value={workspace.targetDate ?? ""}
              onChange={(e) => onPatch({ targetDate: e.target.value || null })}
            />
          </div>
          <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            <p className="leading-7">
              At{" "}
              <strong className="rounded bg-primary/10 px-1.5 py-0.5 font-bold text-primary">
                {formatMinutes(workspace.dailyMinutes)} per day
              </strong>{" "}
              and{" "}
              <strong className="rounded bg-warning/10 px-1.5 py-0.5 font-bold text-warning">
                {speed}x speed
              </strong>{" "}
              you finish on{" "}
              <strong className="rounded bg-success/10 px-1.5 py-0.5 font-bold text-success">
                {formatCalendarDate(finish)}
              </strong>.
            </p>
            {neededDaily ? (
              <p className="mt-2 leading-7 text-muted-foreground">
                To hit your target date, study about{" "}
                <strong className="rounded bg-primary/10 px-1.5 py-0.5 font-bold text-primary">
                  {formatMinutes(neededDaily)} per day
                </strong>.
              </p>
            ) : workspace.targetDate ? (
              <p className="mt-2 text-warning">Your target date has passed.</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
