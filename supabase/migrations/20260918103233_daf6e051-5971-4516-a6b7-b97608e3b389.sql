create table public.workspaces (
  user_id uuid primary key,
  id text not null,
  title text not null default 'My Study Workspace',
  description text not null default '',
  playlist_url text,
  target_date text,
  daily_minutes integer not null default 60,
  playback_speed real not null default 1.5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table public.videos (
  id text primary key,
  user_id uuid not null,
  title text not null,
  url text not null,
  youtube_id text,
  duration_seconds integer not null default 0,
  order_index integer not null default 0,
  completed boolean not null default false,
  channel text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transcripts (
  video_id text primary key,
  user_id uuid not null,
  content text not null default '',
  source text not null default 'manual',
  updated_at timestamptz not null default now()
);

create table public.notes (
  id text primary key,
  user_id uuid not null,
  video_id text not null,
  format text not null,
  content text not null default '',
  provider text not null default 'builtin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.note_jobs (
  id text primary key,
  user_id uuid not null,
  video_id text not null,
  video_title text not null default '',
  format text not null,
  provider text not null default 'builtin',
  status text not null default 'pending',
  error text,
  result_content text,
  result_provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index videos_user_idx on public.videos (user_id, order_index);
create index transcripts_user_idx on public.transcripts (user_id);
create index notes_user_video_idx on public.notes (user_id, video_id);
create index note_jobs_user_idx on public.note_jobs (user_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transcripts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.note_jobs TO authenticated;
GRANT ALL ON public.workspaces TO service_role;
GRANT ALL ON public.videos TO service_role;
GRANT ALL ON public.transcripts TO service_role;
GRANT ALL ON public.notes TO service_role;
GRANT ALL ON public.note_jobs TO service_role;

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own workspace" ON public.workspaces FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage their own videos" ON public.videos FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage their own transcripts" ON public.transcripts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage their own notes" ON public.notes FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage their own note jobs" ON public.note_jobs FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);