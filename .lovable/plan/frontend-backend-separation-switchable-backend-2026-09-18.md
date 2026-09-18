# Frontend / backend separation + switchable backend

## The one constraint

This project runs on Lovable's hosting, which requires `package.json`, `vite.config.ts` and
`src/` to stay at the repo root. It also auto-generates files inside `src/integrations/`.
If `src/` moves into `/frontend`, the app stops building here and cloud features stop
regenerating. So the app source cannot physically move.

What I can do instead: make the separation explicit and give you the exact three-folder
layout for everything that *is* movable, plus a clearly documented rule for the frontend.

## Proposed layout

```text
/                   Lovable-hosted app shell (config files only, cannot move)
/frontend/          -> README pointing at src/, which is 100% frontend code
/backend/js/        Standalone Node + Express + TypeScript backend (runnable: npm start)
/backend/java/      Spring Boot 3 / Java 21 backend (runnable: mvn spring-boot:run)
/shared/            Types + prompt/study-plan logic used by the app and the JS backend
```

Inside `src/` the split becomes strict:
- `src/components`, `src/hooks`, `src/routes`, `src/styles.css` — frontend only.
- `src/lib/*.functions.ts` and `src/lib/*.server.ts` — the built-in (default) backend;
  these become thin routers that either do the work inline or forward to your chosen backend.

## Switching backends (one at a time, via .env)

Only one external backend ever runs. A single flag in `.env` picks which one the app talks to:

```dotenv
# java | js   (missing or unrecognised -> js)
BACKEND_FRAMEWORK_LANG=js
VITE_BACKEND_FRAMEWORK_LANG=js   # same value, readable by the browser build

BACKEND_JS_URL=http://localhost:4000
BACKEND_JAVA_URL=http://localhost:8081
```

| Flag value | App talks to | You run |
|---|---|---|
| `js` (default) | `BACKEND_JS_URL` | `/backend/js` |
| `java` | `BACKEND_JAVA_URL` | `/backend/java` |

`src/lib/backend-config.ts` resolves the flag once (lowercased, trimmed; anything other
than `java` falls back to `js`) and exports the single active base URL. Nothing in the app
can reach the inactive backend — there is no runtime toggle and no second connection.
The built-in Lovable server functions stay as the offline/no-server fallback used when no
external backend is reachable, so the app never hard-fails.

The app calls one small client (`src/lib/api-client.ts`) against that single base URL.
Both backends expose an identical REST contract:


```text
POST /api/notes            generate study notes
POST /api/notes/jobs       create async note job
GET  /api/notes/jobs/:id   poll job status
GET  /api/youtube/playlist fetch playlist items
GET  /api/youtube/transcript
GET  /api/state            load saved workspace
PUT  /api/state            save workspace
GET  /api/health
```

If the selected backend is unreachable, the app shows a clear message and keeps working
from local storage — nothing breaks offline.

## What gets built

1. `/shared` — study-plan maths, note-format prompts, and the workspace types, published
   as a plain TS folder both the app and the JS backend import.
2. `/backend/js` — Express server implementing the contract above, Postgres optional
   (falls back to a JSON file), `.env.example`, tests with Vitest, own README.
3. `/backend/java` — Spring Boot 3 / Java 21: entities, repositories, services,
   controllers mirroring the same contract, JUnit 5 + Mockito tests, `docker-compose.yml`
   for Postgres, and a README with the no-Docker path.
4. `src/lib/backend-config.ts` (reads the flag, exports the one active base URL) and
   `src/lib/api-client.ts`; the settings panel shows which backend is active, read-only,
   with a "Test connection" button — switching is done in `.env`, not in the UI.

5. `/frontend/README.md` and an updated root README explaining the layout and how to run
   each piece.

Neither external backend runs on this platform — they are yours to run locally. The app
keeps working exactly as it does now on the default `builtin` mode.
