-- The wall photo a customer sends to Noa. One per request. Development only; prod gets its own migration.
create table if not exists dev.photos (
  project_id uuid primary key references dev.projects(id) on delete cascade,
  data bytea not null,
  created_at timestamptz not null default now()
);
alter table dev.photos enable row level security;
alter table dev.photos owner to nagaria_dev;
