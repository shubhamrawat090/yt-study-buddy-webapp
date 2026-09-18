import cors from "cors";
import express, { type Request } from "express";
import { z } from "zod";
import { config } from "./config.js";
import { generateNoteContent } from "./ai.js";
import { store } from "./store.js";
import { fetchPlaylistVideos, fetchTranscript, fetchVideoMeta } from "./youtube.js";
import { promptForFormat } from "../../../shared/note-formats.js";
import type { NoteFormat, NoteJobView } from "../../../shared/types.js";

const NoteRequest = z.object({
  transcript: z.string().min(40, "The transcript is too short to summarise."),
  format: z.enum(["comprehensive", "summary", "flashcards", "interview", "cheatsheet"]),
  videoTitle: z.string().min(1),
  prompt: z.string().min(10).nullable().optional(),
  geminiKey: z.string().nullable().optional(),
});

/** No login in the local backends — one workspace per `x-user-id` header. */
function userIdOf(req: Request): string {
  const header = req.header("x-user-id");
  return header && header.trim() ? header.trim() : "local";
}

function systemPrompt(body: z.infer<typeof NoteRequest>): string {
  return body.prompt?.trim() || promptForFormat(body.format as NoteFormat, body.videoTitle);
}

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.corsOrigins, credentials: false }));
  app.use(express.json({ limit: "8mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, backend: "js", version: config.version, storage: store.kind });
  });

  /* ---------------- YouTube ---------------- */

  app.get("/api/youtube/meta", async (req, res, next) => {
    try {
      const id = z.string().min(5).max(20).parse(req.query["youtubeId"]);
      res.json(await fetchVideoMeta(id));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/youtube/playlist", async (req, res, next) => {
    try {
      const id = z.string().min(2).max(64).parse(req.query["playlistId"]);
      res.json(await fetchPlaylistVideos(id));
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/youtube/transcript", async (req, res, next) => {
    try {
      const id = z.string().min(5).max(20).parse(req.query["youtubeId"]);
      res.json(await fetchTranscript(id));
    } catch (err) {
      next(err);
    }
  });

  /* ---------------- Notes (sync) ---------------- */

  app.post("/api/notes", async (req, res, next) => {
    try {
      const body = NoteRequest.parse(req.body);
      const result = await generateNoteContent({
        system: systemPrompt(body),
        transcript: body.transcript,
        geminiKey: body.geminiKey ?? null,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /* ---------------- Notes (async jobs) ---------------- */

  app.post("/api/notes/jobs", async (req, res, next) => {
    try {
      const body = NoteRequest.parse(req.body);
      const userId = userIdOf(req);
      const job: NoteJobView = {
        id: crypto.randomUUID(),
        status: "running",
        error: null,
        resultContent: null,
        resultProvider: null,
        updatedAt: new Date().toISOString(),
      };
      await store.putJob(userId, job);
      res.status(202).json({ id: job.id, status: job.status });

      // Fire-and-forget: the client polls GET /api/notes/jobs/:id.
      void generateNoteContent({
        system: systemPrompt(body),
        transcript: body.transcript,
        geminiKey: body.geminiKey ?? null,
      })
        .then((result) =>
          store.putJob(userId, {
            ...job,
            status: "done",
            resultContent: result.content,
            resultProvider: result.provider,
            updatedAt: new Date().toISOString(),
          }),
        )
        .catch((err: unknown) =>
          store.putJob(userId, {
            ...job,
            status: "failed",
            error: err instanceof Error ? err.message : "Note generation failed.",
            updatedAt: new Date().toISOString(),
          }),
        );
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/notes/jobs/:id", async (req, res, next) => {
    try {
      const job = await store.getJob(userIdOf(req), String(req.params.id));
      if (!job) {
        res.status(404).json({ error: "That note job no longer exists. Try generating again." });
        return;
      }
      res.json(job);
    } catch (err) {
      next(err);
    }
  });

  /* ---------------- Workspace state ---------------- */

  app.get("/api/state", async (req, res, next) => {
    try {
      res.json(await store.loadState(userIdOf(req)));
    } catch (err) {
      next(err);
    }
  });

  app.put("/api/state", async (req, res, next) => {
    try {
      const data = z
        .object({
          schemaVersion: z.number(),
          workspace: z.object({}).passthrough(),
          transcripts: z.array(z.object({}).passthrough()),
          notes: z.array(z.object({}).passthrough()),
        })
        .passthrough()
        .parse(req.body);
      const savedAt = await store.saveState(userIdOf(req), data as never);
      res.json({ ok: true, savedAt });
    } catch (err) {
      next(err);
    }
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ): void => {
      if (err instanceof z.ZodError) {
        res.status(400).json({ error: err.issues[0]?.message ?? "Invalid request." });
        return;
      }
      const message = err instanceof Error ? err.message : "Something went wrong.";
      res.status(500).json({ error: message });
    },
  );

  return app;
}
