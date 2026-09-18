import type { StudyVideo } from "./types";

export const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 1.75, 2] as const;

export function toSeconds(hours: number, minutes: number, seconds: number): number {
  const total =
    Math.max(0, Math.floor(hours)) * 3600 +
    Math.max(0, Math.floor(minutes)) * 60 +
    Math.max(0, Math.floor(seconds));
  return total;
}

export function splitDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  return {
    hours: Math.floor(safe / 3600),
    minutes: Math.floor((safe % 3600) / 60),
    seconds: safe % 60,
  };
}

export function formatDuration(totalSeconds: number): string {
  const { hours, minutes, seconds } = splitDuration(totalSeconds);
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

export function formatLongDuration(totalSeconds: number): string {
  const { hours, minutes } = splitDuration(totalSeconds);
  if (hours === 0) return `${minutes} min`;
  return `${hours} hr ${minutes} min`;
}

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} min`;
  return `${hours} hr ${minutes} min`;
}

export function formatCalendarDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function watchTimeAtSpeed(totalDurationSeconds: number, speed: number): number {
  if (speed <= 0) return totalDurationSeconds;
  return Math.round(totalDurationSeconds / speed);
}

export interface StudyStats {
  videoCount: number;
  completedCount: number;
  totalSeconds: number;
  watchedSeconds: number;
  remainingSeconds: number;
  completionPercent: number;
}

export function computeStats(videos: StudyVideo[]): StudyStats {
  const totalSeconds = videos.reduce((sum, v) => sum + v.durationSeconds, 0);
  const watchedSeconds = videos
    .filter((v) => v.completed)
    .reduce((sum, v) => sum + v.durationSeconds, 0);
  const completedCount = videos.filter((v) => v.completed).length;
  return {
    videoCount: videos.length,
    completedCount,
    totalSeconds,
    watchedSeconds,
    remainingSeconds: Math.max(0, totalSeconds - watchedSeconds),
    completionPercent: totalSeconds === 0 ? 0 : Math.round((watchedSeconds / totalSeconds) * 100),
  };
}

export function daysNeeded(remainingSeconds: number, speed: number, dailyMinutes: number): number {
  const dailySeconds = Math.max(1, dailyMinutes) * 60;
  return Math.ceil(watchTimeAtSpeed(remainingSeconds, speed) / dailySeconds);
}

export function projectedFinishDate(
  remainingSeconds: number,
  speed: number,
  dailyMinutes: number,
  from: Date = new Date(),
): Date {
  const days = daysNeeded(remainingSeconds, speed, dailyMinutes);
  const finish = new Date(from);
  finish.setDate(finish.getDate() + Math.max(0, days));
  return finish;
}

export function dailyMinutesForTarget(
  remainingSeconds: number,
  speed: number,
  targetDate: string | null,
  from: Date = new Date(),
): number | null {
  if (!targetDate) return null;
  const target = new Date(targetDate);
  if (Number.isNaN(target.getTime())) return null;
  const msPerDay = 86_400_000;
  const days = Math.ceil((target.getTime() - from.getTime()) / msPerDay);
  if (days <= 0) return null;
  return Math.ceil(watchTimeAtSpeed(remainingSeconds, speed) / days / 60);
}
