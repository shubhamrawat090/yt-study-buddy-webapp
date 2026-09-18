import { describe, expect, it } from "vitest";
import { promptForFormat } from "../../../shared/note-formats.js";
import { computeStats, daysNeeded, watchTimeAtSpeed } from "../../../shared/study-calc.js";
import { clockToSeconds, decodeEntities } from "../src/youtube.js";
import type { StudyVideo } from "../../../shared/types.js";

const video = (over: Partial<StudyVideo>): StudyVideo => ({
  id: "1",
  title: "t",
  url: "u",
  youtubeId: null,
  durationSeconds: 600,
  order: 0,
  completed: false,
  createdAt: "",
  updatedAt: "",
  ...over,
});

describe("prompts", () => {
  it("always asks for English output and never contains the transcript", () => {
    const prompt = promptForFormat("summary", "Intro to Spring Boot");
    expect(prompt).toContain("Always write the notes in English");
    expect(prompt).toContain("Intro to Spring Boot");
    expect(prompt).not.toContain("TRANSCRIPT:");
  });

  it("varies by format", () => {
    expect(promptForFormat("flashcards", "x")).toContain("flashcards");
    expect(promptForFormat("cheatsheet", "x")).toContain("cheat sheet");
  });
});

describe("study calc", () => {
  it("scales watch time by speed", () => {
    expect(watchTimeAtSpeed(3600, 2)).toBe(1800);
    expect(watchTimeAtSpeed(3600, 0)).toBe(3600);
  });

  it("totals and completion", () => {
    const stats = computeStats([
      video({ id: "a", durationSeconds: 600, completed: true }),
      video({ id: "b", durationSeconds: 600 }),
    ]);
    expect(stats.totalSeconds).toBe(1200);
    expect(stats.remainingSeconds).toBe(600);
    expect(stats.completionPercent).toBe(50);
  });

  it("rounds days up", () => {
    expect(daysNeeded(3600, 1, 30)).toBe(2);
  });
});

describe("youtube helpers", () => {
  it("parses clock durations", () => {
    expect(clockToSeconds("1:02:03")).toBe(3723);
    expect(clockToSeconds(undefined)).toBe(0);
  });

  it("decodes caption entities and strips tags", () => {
    expect(decodeEntities("a &amp;quot;b&amp;quot; <b>c</b>")).toBe('a "b"  c ');
  });
});
