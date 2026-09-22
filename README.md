# YT Study-Buddy

Turn a YouTube lecture or course playlist into a study plan, transcripts, and AI-generated study notes. Everything you create is stored in your own browser — no account, no server database required.

## What it does

1. **Load a video** — paste a YouTube video or playlist link; the title and channel are fetched automatically.
2. **Build the course** — add, edit, reorder, delete and tick off videos, each with its own duration.
3. **Plan your study** — see total watch time at 1x / 1.25x / 1.5x / 1.75x / 2x, set a daily study budget or a target date, and get a projected finish date.
4. **Get the transcript** — pull published YouTube captions, upload a `.txt`, or paste your own. Export it back out any time.
5. **Generate notes** — comprehensive notes, quick summary, flashcards, interview questions, or a cheat sheet. Save, edit and export as Markdown.
6. **Back up** — export a JSON backup of everything, and import it again later. Imports only ever add records; nothing is deleted or overwritten. API keys are never included in exports.

## Running it

```bash
cp .env.example .env   # first time — fill in values; .env is never committed
bun install            # or: npm install
bun run dev            # starts the app on http://localhost:8080
```

Other scripts:

```bash
bun run build    # production build
bun run preview  # preview the production build
bun run lint     # lint the codebase
bun run format   # format with Prettier
```

## AI options

Open **AI settings** in the header (the button showing the current AI status):

| Mode | When to use | Setup |
| --- | --- | --- |
| **Built-in AI** (default) | Normal use — nothing to configure | None |
| **Your Gemini key** | You want to use your own Google AI Studio key | Paste the key; it is kept in your browser only and never exported |

## Testing it by hand

1. Click **Load Demo Course** in the header — a five-part Spring Boot course appears.
2. Click any module card to switch videos; use **Previous / Next Video** to move through the course.
3. In *Study Plan*, change playback speed and daily minutes and watch the estimates update. Set a target date to see the required daily study time.
4. In *Lecture Transcript*, click **Generate Transcript** on a real video with captions, or paste any text.
5. Choose a note format and click **Generate Study Notes**.
6. Click **Save notes**, then reload the page — the notes, videos and progress are still there.
7. Click **Export JSON backup**, then **Reset workspace**, then **Import backup** and confirm the preview counts match what you exported.

## Notes and limits

- YouTube does not expose playlist contents without an API key, so a playlist link saves the playlist and you add its videos individually.
- Transcripts are only available when the uploader published captions; otherwise upload or paste one.
- Durations are entered by you (hours / minutes / seconds) — YouTube does not publish them without an API key.
- Clearing your browser's site data removes everything. Export a backup first.

## How it is built

- **TanStack Start** (React 19 + TanStack Router/Query) with TypeScript and Vite.
- **Tailwind CSS v4** with a semantic dark design system in `src/styles.css`.
- Server-side work (YouTube metadata, caption extraction, AI note generation) runs in TanStack server functions under `src/lib/*.functions.ts`, so no API key ever reaches the browser.
- `src/lib/persistence.ts` defines a storage interface with a local-storage implementation, so a database-backed provider can be added later without touching the UI.

```text
frontend/           README — the frontend lives in /src (see below for why)
src/                the frontend itself + Lovable's built-in server functions
  components/study/ UI panels (header, video, modules, plan, transcript, notes, backup)
  hooks/            use-study-buddy: the local-first application store
  lib/              types, YouTube parsing, time maths, persistence, AI, api-client
  routes/index.tsx  the single-page study workflow
backend/js/         standalone Node + Express backend (default)
backend/java/       standalone Spring Boot 3 / Java 21 backend
shared/             types, AI prompts and study maths shared by frontend and backends
```

Lovable's hosting requires `package.json`, `vite.config.ts` and `src/` to stay at the
repository root, so the frontend code cannot physically move into `/frontend`;
`frontend/README.md` documents exactly which files belong to it.

## Choosing a backend

The app works with **no backend at all** — everything is kept in your browser. When you do
want a server, exactly one of the two runs, chosen by a single flag in `.env` (copy
`.env.example` to get started):

```dotenv
BACKEND_FRAMEWORK_LANG=js      # js (default) or java
VITE_BACKEND_FRAMEWORK_LANG=js
BACKEND_JS_URL=http://localhost:4000
BACKEND_JAVA_URL=http://localhost:8081
```

| Value | Backend | Start it with |
| --- | --- | --- |
| `js` (default, also used if the flag is missing) | `backend/js` | `cd backend/js && npm install && npm start` |
| `java` | `backend/java` | `cd backend/java && mvn spring-boot:run` (or `docker compose up`) |

Both expose the identical REST contract (`/api/health`, `/api/youtube/*`, `/api/notes`,
`/api/notes/jobs`, `/api/state`), so switching is only ever an `.env` change and a restart.
For exact installation, switching, startup, verification, and troubleshooting steps, read
[`JAVA_LOCAL_SETUP.md`](JAVA_LOCAL_SETUP.md). Java cannot be compiled or run inside Lovable;
run it on your own machine.

