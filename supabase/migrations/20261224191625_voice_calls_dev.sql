-- Voice conversations, development area only. Production gets the same table in its own migration before the release.
create table dev.voice_calls (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references dev.projects (id) on delete cascade,
  call_id text not null default '', -- OpenAI's name for the call, needed to hang up
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  transcript jsonb not null default '[]'
);
create index voice_calls_project on dev.voice_calls (project_id);
create index voice_calls_started_at on dev.voice_calls (started_at);
alter table dev.voice_calls enable row level security;
alter table dev.voice_calls owner to nagaria_dev;
