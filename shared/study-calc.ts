import type { StudyVideo } from "./types";

export const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 1.75, 2] as const;

export interface StudyStats {
  videoCount: number;
  completedCount: number;
  totalSeconds: number;
  watchedSeconds: number;
  remainingSeconds: number;
  completionPercent: number;
}

export function watchTimeAtSpeed(totalDurationSeconds: number, speed: number): number {
  if (speed <= 0) return totalDurationSeconds;
  return Math.round(totalDurationSeconds / speed);
}

export function computeStats(videos: StudyVideo[]): StudyStats {
  const totalSeconds = videos.reduce((sum, v) => sum + v.durationSeconds, 0);
  const watchedSeconds = videos
    .filter((v) => v.completed)
    .reduce((sum, v) => sum + v.durationSeconds, 0);
  return {
    videoCount: videos.length,
    completedCount: videos.filter((v) => v.completed).length,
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
  const finish = new Date(from);
  finish.setDate(finish.getDate() + Math.max(0, daysNeeded(remainingSeconds, speed, dailyMinutes)));
  return finish;
}
