# /backend/js — Node + Express backend

The default backend. Same REST contract as `/backend/java`; only one of the two runs
at a time (chosen by `BACKEND_FRAMEWORK_LANG` in the frontend's `.env`).

## Run it

```bash
cd backend/js
cp .env.example .env     # optional — the defaults work
npm install
npm start                # http://localhost:4000
```

Requires Node 20+. No database needed: state is written to `backend/js/data/state.json`.
Set `DATABASE_URL` in `.env` to use Postgres instead (tables are created on first use).

## Point the app at it

In the project root `.env`:

```dotenv
BACKEND_FRAMEWORK_LANG=js
VITE_BACKEND_FRAMEWORK_LANG=js
BACKEND_JS_URL=http://localhost:4000
VITE_BACKEND_JS_URL=http://localhost:4000
```

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness + which backend answered |
| GET | `/api/youtube/meta?youtubeId=` | Title + channel (oEmbed) |
| GET | `/api/youtube/playlist?playlistId=` | Playlist items, no API key |
| GET | `/api/youtube/transcript?youtubeId=` | Caption text (never throws) |
| POST | `/api/notes` | Generate notes and wait |
| POST | `/api/notes/jobs` | Start an async note job (202) |
| GET | `/api/notes/jobs/:id` | Poll a job |
| GET | `/api/state` | Load the saved workspace |
| PUT | `/api/state` | Save the workspace |

Requests are scoped by the optional `x-user-id` header (default `local`).

## AI keys

`GEMINI_API_KEY` or `LOVABLE_API_KEY` in `.env`. A Gemini key sent by the app in the
request body wins over both and is never stored.

## Tests

```bash
npm test
```
