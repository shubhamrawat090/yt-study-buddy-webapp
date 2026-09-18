# YT Study-Buddy — Core Workflow (Phase 1)

A study companion that turns a YouTube course into a study plan, transcripts, and AI notes.
Dark UI matching your screenshots: numbered step cards, red/YouTube accent, module thumbnail strip.

## What you'll be able to do

1. Paste a YouTube video or playlist link, or load the demo course.
2. See the current video, thumbnail, and a clickable strip of course modules.
3. Add / edit / delete / reorder videos manually with hours-minutes-seconds duration.
4. See total course duration and finish-time estimates at 1x, 1.25x, 1.5x, 1.75x, 2x, plus
  remaining time, watched progress, and a daily-hours target-date estimate.
5. Mark videos watched / unwatched (single and bulk).
6. A generate transcript feature which extracts transcript of the youtube video.
7. The user can also manually paste a transcript or upload a .txt file; export it back out as .txt.
8. Generate study notes in several formats; edit, save, and export notes as Markdown.
9. Export everything as a JSON backup and re-import it, with a preview and an
  imported/skipped/conflict summary. Import never deletes existing data.
10. See a clear storage badge: "Local Storage Mode".

## AI behaviour

- If you've pasted your own Gemini key (stored in your browser only, masked in the UI), it is used.
- Otherwise the app's built-in AI is used.
- A "Mock AI" toggle gives deterministic offline output for demos and tests.
- Failures show the real reason (quota, bad key, rate limit), never a fake answer.

## Two backends, kept in sync

- **Version A — Node/TypeScript (runs here).** The live app. All API logic lives in
typed server functions so it can be run, previewed, and tested immediately.
- **Version B — Java 21 / Spring Boot 3 (source only).** A parallel `java-backend/` Maven
project mirroring the same endpoints, DTOs, validation, and study-calculation rules, with
Docker Compose + PostgreSQL and its own README covering setup, run, and test. It is written
as source; it cannot be compiled or run on this platform. Every later change to the Node
backend gets mirrored into the Java code in the same step.

## Not in this phase

Accounts/JWT login, SQL-mode switching and migration UI, async job queue with live updates.
These are Phase 2; the Node API and the Java code will be shaped so they drop in cleanly.

## Technical notes

- Frontend/backend: TanStack Start (React 19 + TypeScript, Vite, TanStack Query, Tailwind),
server functions under `src/lib/*.functions.ts` for AI calls and link parsing.
- Persistence: `localStorage` behind a `PersistenceProvider` interface with a
`LocalStoragePersistenceProvider`; a SQL provider slots in later without touching UI code.
- Durations stored as integer seconds; `watchTimeAtSpeed = totalSeconds / speed`.
- YouTube: video/playlist IDs parsed from the URL, thumbnails from `img.youtube.com`, embed
player via iframe. No YouTube API key required. Video titles/durations are entered manually
(or come from the demo seed) unless you later add a YouTube Data API key.
- Java mirror: controllers, DTOs with Bean Validation, JPA entities, services, JUnit 5 +
Mockito tests, `docker-compose.yml`, `application.yml`, README.
- Root `README.md` covers running and testing the Node version.

## Build order

1. Design system + shell + demo seed data.
2. Workspace/video CRUD, duration and speed math, progress.
3. Generate Transcript feature which extracts youtube video's transcript. If it is already present then extract it otherwise generate it from the video.
4. Transcript paste/upload/export.
5. Notes studio + AI provider chain (own key → built-in → mock).
6. JSON export/import with preview and summary.
7. Java backend mirror + both READMEs.