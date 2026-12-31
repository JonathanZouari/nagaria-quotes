-- When each request got its current status, for the board. Development area only:
-- add the same for prod. in a second migration before merging into main.
-- Rows from before this have no value, and the backend shows an estimate for them.
alter table dev.projects add column if not exists status_since timestamptz;

create or replace function dev.stamp_status() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.status_since := now();
  end if;
  return new;
end $$;
alter function dev.stamp_status() owner to nagaria_dev;

drop trigger if exists stamp_status on dev.projects;
create trigger stamp_status before insert or update on dev.projects for each row execute function dev.stamp_status();
