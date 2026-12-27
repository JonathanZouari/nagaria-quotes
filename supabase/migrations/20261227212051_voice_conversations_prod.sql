-- The same table as in dev, for production.
create table if not exists prod.conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references prod.projects (id) on delete cascade,
  started_at timestamptz not null default now(),
  lines jsonb not null default '[]',
  summary text not null default ''
);
create index if not exists conversations_project on prod.conversations (project_id, started_at);
create index if not exists conversations_started_at on prod.conversations (started_at);
alter table prod.conversations enable row level security;
alter table prod.conversations owner to nagaria_prod;
