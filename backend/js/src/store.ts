import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { config } from "./config.js";
import type { NoteJobView, StudyBuddyData } from "../../../shared/types.js";

export interface Store {
  readonly kind: "file" | "postgres";
  loadState(userId: string): Promise<StudyBuddyData | null>;
  saveState(userId: string, data: StudyBuddyData): Promise<string>;
  putJob(userId: string, job: NoteJobView): Promise<void>;
  getJob(userId: string, id: string): Promise<NoteJobView | null>;
}

interface FileShape {
  states: Record<string, StudyBuddyData>;
  jobs: Record<string, NoteJobView>;
}

/** Default store: a single JSON file. Zero setup, good for local use. */
class FileStore implements Store {
  readonly kind = "file" as const;
  private readonly path = resolve(process.cwd(), "data/state.json");

  private async read(): Promise<FileShape> {
    try {
      return JSON.parse(await readFile(this.path, "utf8")) as FileShape;
    } catch {
      return { states: {}, jobs: {} };
    }
  }

  private async write(shape: FileShape): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, JSON.stringify(shape, null, 2), "utf8");
  }

  async loadState(userId: string): Promise<StudyBuddyData | null> {
    return (await this.read()).states[userId] ?? null;
  }

  async saveState(userId: string, data: StudyBuddyData): Promise<string> {
    const shape = await this.read();
    shape.states[userId] = data;
    await this.write(shape);
    return new Date().toISOString();
  }

  async putJob(userId: string, job: NoteJobView): Promise<void> {
    const shape = await this.read();
    shape.jobs[`${userId}:${job.id}`] = job;
    await this.write(shape);
  }

  async getJob(userId: string, id: string): Promise<NoteJobView | null> {
    return (await this.read()).jobs[`${userId}:${id}`] ?? null;
  }
}

/** Opt-in store: set DATABASE_URL to keep everything in Postgres instead. */
class PostgresStore implements Store {
  readonly kind = "postgres" as const;
  // Loaded lazily so `pg` is only required when DATABASE_URL is set.
  private pool: import("pg").Pool | null = null;

  private async db() {
    if (!this.pool) {
      const { Pool } = await import("pg");
      this.pool = new Pool({ connectionString: config.databaseUrl! });
      await this.pool.query(`
        create table if not exists study_state (
          user_id text primary key,
          data jsonb not null,
          updated_at timestamptz not null default now()
        );
        create table if not exists note_jobs (
          id text primary key,
          user_id text not null,
          status text not null,
          error text,
          result_content text,
          result_provider text,
          updated_at timestamptz not null default now()
        );
      `);
    }
    return this.pool;
  }

  async loadState(userId: string): Promise<StudyBuddyData | null> {
    const db = await this.db();
    const res = await db.query<{ data: StudyBuddyData }>(
      "select data from study_state where user_id = $1",
      [userId],
    );
    return res.rows[0]?.data ?? null;
  }

  async saveState(userId: string, data: StudyBuddyData): Promise<string> {
    const db = await this.db();
    const res = await db.query<{ updated_at: Date }>(
      `insert into study_state (user_id, data, updated_at) values ($1, $2, now())
       on conflict (user_id) do update set data = excluded.data, updated_at = now()
       returning updated_at`,
      [userId, data],
    );
    return (res.rows[0]?.updated_at ?? new Date()).toISOString();
  }

  async putJob(userId: string, job: NoteJobView): Promise<void> {
    const db = await this.db();
    await db.query(
      `insert into note_jobs (id, user_id, status, error, result_content, result_provider, updated_at)
       values ($1, $2, $3, $4, $5, $6, now())
       on conflict (id) do update set status = excluded.status, error = excluded.error,
         result_content = excluded.result_content, result_provider = excluded.result_provider,
         updated_at = now()`,
      [job.id, userId, job.status, job.error, job.resultContent, job.resultProvider],
    );
  }

  async getJob(userId: string, id: string): Promise<NoteJobView | null> {
    const db = await this.db();
    const res = await db.query<{
      id: string;
      status: NoteJobView["status"];
      error: string | null;
      result_content: string | null;
      result_provider: NoteJobView["resultProvider"];
      updated_at: Date;
    }>("select * from note_jobs where id = $1 and user_id = $2", [id, userId]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      error: row.error,
      resultContent: row.result_content,
      resultProvider: row.result_provider,
      updatedAt: row.updated_at.toISOString(),
    };
  }
}

export const store: Store = config.databaseUrl ? new PostgresStore() : new FileStore();
