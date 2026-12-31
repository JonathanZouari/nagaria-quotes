-- The same as voice_calls and status_since in dev, for production. Pushed before the code that needs them.
create table prod.voice_calls (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references prod.projects (id) on delete cascade,
  call_id text not null default '', -- OpenAI's name for the call, needed to hang up
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  transcript jsonb not null default '[]'
);
create index voice_calls_project on prod.voice_calls (project_id);
create index voice_calls_started_at on prod.voice_calls (started_at);
alter table prod.voice_calls enable row level security;
alter table prod.voice_calls owner to nagaria_prod;

alter table prod.projects add column if not exists status_since timestamptz;

create or replace function prod.stamp_status() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.status_since := now();
  end if;
  return new;
end $$;
alter function prod.stamp_status() owner to nagaria_prod;

drop trigger if exists stamp_status on prod.projects;
create trigger stamp_status before insert or update on prod.projects for each row execute function prod.stamp_status();
