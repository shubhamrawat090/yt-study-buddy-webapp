# YT Study-Buddy — roadmap

## Phase 1 — core workflow (done)
- [x] Local-storage persistence behind a provider interface
- [x] Demo course + sample transcript
- [x] YouTube URL / playlist parsing + oEmbed title & channel lookup
- [x] Video CRUD, reordering, watched tracking, active-video switching
- [x] Study plan: playback-speed estimates, daily minutes, target date, finish date
- [x] Transcript: YouTube caption extraction, upload, paste, export
- [x] AI notes: built-in AI, user Gemini key; save/edit/export
- [x] JSON backup export + non-destructive import with preview and summary
- [x] README with run and manual test instructions
- [x] Apply selected Zen dashboard redesign with locked navy/off-white/purple palette
- [x] Verify dark/light and desktop/mobile presentation

## Phase 2 — cloud backend (in progress)
- [x] Lovable Cloud enabled: PostgreSQL database + email accounts
- [x] Cloud storage mode: workspace/videos/transcripts/notes tables with per-user access rules
- [x] Sign in / create account (email + password, confirmation link)
- [x] First-sign-in migration offer: move local browser data to the account (never deletes the local copy)
- [x] Debounced auto-save to the cloud + sync status in the header
- [x] Async note-generation jobs with live status (queued → writing → done)
- [x] README with run and test instructions
- [x] Java 21 / Spring Boot 3 backend mirror (source-only; cannot run here)
- [x] JUnit test suite for the Java backend
- [x] Docker Compose setup for the Java side

## Phase 3 — frontend / backend separation (done)
- [x] `/frontend`, `/backend/js`, `/backend/java`, `/shared` layout
- [x] Node + Express backend with the full REST contract, file or Postgres storage, Vitest tests
- [x] Spring Boot backend with the same contract, H2 or Postgres, JUnit tests, Docker Compose
- [x] `BACKEND_FRAMEWORK_LANG` env flag (js default) — only one backend is ever contacted
- [x] `src/lib/backend-config.ts` + `src/lib/api-client.ts` + read-only backend panel with "Test connection"
- [x] `.env.example` and READMEs for every folder

## Blocked on the user
- Nothing.

