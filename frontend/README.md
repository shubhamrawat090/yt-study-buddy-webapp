# /frontend

The frontend of YT Study-Buddy lives in **`/src`** at the repository root, not inside this
folder.

## Why it isn't physically in here

This project is hosted by Lovable, whose build requires `package.json`, `vite.config.ts`
and `src/` to sit at the repository root, and which regenerates files inside
`src/integrations/` automatically. Moving `src/` into `/frontend` would stop the app from
building and break those generated files. The folder stays here as the documented home of
the frontend so the layout still reads `frontend / backend/js / backend/java`.

## What counts as frontend code

| Path | Role |
| --- | --- |
| `src/routes/` | Pages (TanStack Start file routing) |
| `src/components/` | UI components, including `components/study/*` panels |
| `src/hooks/` | React state hooks (`use-study-buddy`, `use-theme`, …) |
| `src/styles.css` | Design tokens, palette, typography |
| `src/lib/api-client.ts` | HTTP client for the selected external backend |
| `src/lib/backend-config.ts` | Reads `BACKEND_FRAMEWORK_LANG` and resolves the one active URL |
| `src/lib/persistence.ts` | Local-storage copy — the app's live source of truth |

## What is backend code

| Path | Role |
| --- | --- |
| `src/lib/*.functions.ts`, `src/lib/*.server.ts` | Lovable's built-in server functions (the always-available fallback) |
| `backend/js/` | Standalone Node + Express backend |
| `backend/java/` | Standalone Spring Boot backend |
| `shared/` | Types, prompts and study maths both sides agree on |

## Run the frontend

```bash
npm install
npm run dev        # http://localhost:8080
```

It works with no backend running at all — everything is kept in this browser. Start one of
the two backends only when you want server-side storage and AI.
