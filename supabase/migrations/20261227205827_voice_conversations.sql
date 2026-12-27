-- Conversations with the voice agent: text only, never a recording. The rows also count calls, which cost money.
-- shortcut: dev only; add the same table for prod in a second migration before the agent goes to production.
create table if not exists dev.conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references dev.projects (id) on delete cascade,
  started_at timestamptz not null default now(),
  lines jsonb not null default '[]',
  summary text not null default ''
);
create index if not exists conversations_project on dev.conversations (project_id, started_at);
create index if not exists conversations_started_at on dev.conversations (started_at);
alter table dev.conversations enable row level security;
alter table dev.conversations owner to nagaria_dev;
