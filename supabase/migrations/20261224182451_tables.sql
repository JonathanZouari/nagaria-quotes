-- The app's tables, the same in both areas. They already exist in the cloud, so there this only records them.
do $$
declare area text;
begin
  foreach area in array array['dev', 'prod'] loop
    perform set_config('search_path', area, true);
    create table if not exists projects (
      id uuid primary key default gen_random_uuid(),
      token text unique not null,
      name text not null,
      phone text not null,
      consent_at timestamptz,
      status text not null default 'draft' check (status in ('draft', 'waiting', 'sent', 'changes', 'approved', 'rejected')),
      design jsonb not null,
      lines jsonb,
      margin_pct double precision,
      vat_pct double precision,
      total integer,
      owner_note text not null default '',
      customer_note text not null default '',
      measure_request text not null default '',
      call_reason text not null default '',
      waiting_since timestamptz,
      sent_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists projects_created_at on projects (created_at desc);
    create table if not exists settings (key text primary key, value jsonb not null);

    -- Nothing here is reachable through the Supabase web API; this is a second lock. The owning role is not affected.
    alter table projects enable row level security;
    alter table settings enable row level security;
    execute format('alter table projects owner to %I', 'nagaria_' || area);
    execute format('alter table settings owner to %I', 'nagaria_' || area);
  end loop;
end $$;
