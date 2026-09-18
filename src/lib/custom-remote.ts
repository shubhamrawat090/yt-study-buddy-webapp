import type { StudyBuddyData } from "./types";
import { normalizeData } from "./persistence";

/**
 * Talks directly (from the browser) to a user-owned Supabase project over its
 * REST API. One row holds the whole workspace as JSON, so the user only has to
 * create a single table.
 */

const TABLE = "study_buddy_state";
const ROW_ID = "default";

export const CUSTOM_SETUP_SQL = `-- Run this once in your own Supabase project (SQL editor)
create table if not exists public.study_buddy_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.study_buddy_state to anon, authenticated;

alter table public.study_buddy_state enable row level security;

drop policy if exists "study buddy state open" on public.study_buddy_state;
create policy "study buddy state open"
  on public.study_buddy_state for all
  using (true) with check (true);`;

export interface CustomRemoteConfig {
  url: string;
  key: string;
}

function restBase(url: string) {
  return `${url.replace(/\/+$/, "")}/rest/v1/${TABLE}`;
}

function headers(key: string, extra: Record<string, string> = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export interface RemoteSnapshot {
  data: StudyBuddyData | null;
  updatedAt: string | null;
}

export async function pullCustom(cfg: CustomRemoteConfig): Promise<RemoteSnapshot> {
  const res = await fetch(`${restBase(cfg.url)}?id=eq.${ROW_ID}&select=data,updated_at`, {
    headers: headers(cfg.key),
  });
  if (!res.ok) throw new Error(await describe(res));
  const rows = (await res.json()) as Array<{ data: unknown; updated_at: string }>;
  const row = rows[0];
  if (!row || !row.data || typeof row.data !== "object") return { data: null, updatedAt: null };
  return {
    data: normalizeData(row.data as Partial<StudyBuddyData>),
    updatedAt: row.updated_at,
  };
}

export async function pushCustom(
  cfg: CustomRemoteConfig,
  data: StudyBuddyData,
): Promise<string> {
  const updatedAt = new Date().toISOString();
  const body = [
    {
      id: ROW_ID,
      // The private Gemini key never leaves this browser.
      data: { ...data, preferences: { ...data.preferences, geminiKey: null } },
      updated_at: updatedAt,
    },
  ];
  const res = await fetch(`${restBase(cfg.url)}?on_conflict=id`, {
    method: "POST",
    headers: headers(cfg.key, { Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await describe(res));
  return updatedAt;
}

async function describe(res: Response) {
  let detail = "";
  try {
    const payload = (await res.json()) as { message?: string; hint?: string };
    detail = payload.message ?? "";
  } catch {
    detail = await res.text().catch(() => "");
  }
  if (res.status === 404 || /study_buddy_state/.test(detail)) {
    return "Table not found. Run the setup script in your Supabase project first.";
  }
  if (res.status === 401 || res.status === 403) {
    return "Your project rejected the key. Check the URL and anon key.";
  }
  return detail || `Request failed (${res.status}).`;
}
