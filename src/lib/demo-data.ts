import type { StudyBuddyData, StudyVideo, Workspace } from "./types";

export function newId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function nowIso() {
  return new Date().toISOString();
}

export function createEmptyWorkspace(): Workspace {
  const ts = nowIso();
  return {
    id: newId("ws"),
    title: "My Study Workspace",
    description: "Add a YouTube course link to get started.",
    playlistUrl: null,
    targetDate: null,
    dailyMinutes: 60,
    playbackSpeed: 1.5,
    videos: [],
    createdAt: ts,
    updatedAt: ts,
    version: 1,
  };
}

export function createEmptyData(): StudyBuddyData {
  return {
    schemaVersion: 1,
    workspace: createEmptyWorkspace(),
    transcripts: [],
    notes: [],
    preferences: { preferMock: false, geminiKey: null, activeVideoId: null },
  };
}

interface DemoSeed {
  title: string;
  youtubeId: string;
  durationSeconds: number;
  completed: boolean;
}

const DEMO_SEEDS: DemoSeed[] = [
  {
    title: "Spring Boot & Spring Framework Full Course | Spring Boot Full Course #1",
    youtubeId: "SqcXvc3ZmRU",
    durationSeconds: 4440,
    completed: true,
  },
  {
    title: "Circular Dependency in Spring | Bean Scope, Lazy & Eager Beans",
    youtubeId: "35EQXmHKZYs",
    durationSeconds: 2880,
    completed: true,
  },
  {
    title: "Spring Boot CRUD Project with Soft Delete | Spring JPA",
    youtubeId: "9SGDpanrc8U",
    durationSeconds: 3900,
    completed: false,
  },
  {
    title: "Spring Boot application.properties, @Value & Runners",
    youtubeId: "msXL2oDexqw",
    durationSeconds: 3120,
    completed: false,
  },
  {
    title: "Hibernate Internals | Persistence Context, L1 Cache & Dirty Checking",
    youtubeId: "0CBhh5J4Ll8",
    durationSeconds: 4920,
    completed: false,
  },
];

export function createDemoWorkspace(): Workspace {
  const ts = nowIso();
  const videos: StudyVideo[] = DEMO_SEEDS.map((seed, index) => ({
    id: newId("vid"),
    title: seed.title,
    url: `https://www.youtube.com/watch?v=${seed.youtubeId}`,
    youtubeId: seed.youtubeId,
    durationSeconds: seed.durationSeconds,
    order: index,
    completed: seed.completed,
    channel: "Coder Army",
    createdAt: ts,
    updatedAt: ts,
  }));

  return {
    id: newId("ws"),
    title: "Spring Boot & Spring Framework Full Course",
    description: "Demo course seeded by YT Study-Buddy — Java backend track.",
    playlistUrl: "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX",
    targetDate: null,
    dailyMinutes: 60,
    playbackSpeed: 1.5,
    videos,
    createdAt: ts,
    updatedAt: ts,
    version: 1,
  };
}

export const DEMO_TRANSCRIPT = `Welcome back. In this lecture we walk through the Spring Boot application lifecycle end to end.
We start with the entry point annotated with @SpringBootApplication, which combines @Configuration, @EnableAutoConfiguration and @ComponentScan.
Component scanning discovers your beans, auto-configuration wires sensible defaults from the classpath, and the embedded Tomcat server boots on port 8080.
Next we look at dependency injection: constructor injection is preferred because it makes dependencies explicit and keeps beans immutable and testable.
We then cover bean scopes — singleton by default, prototype for per-request instances — and why circular dependencies are a design smell.
Finally we build a small REST controller, map it with @GetMapping, return a DTO, and add Bean Validation with @Valid so bad input is rejected before it reaches the service layer.`;
