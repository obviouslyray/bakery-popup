-- #month artist - who drew the stamps each month, shown above the calendar.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor.
-- ok to run again

begin; -- all or nothing

create table if not exists public.month_artists (
  month       date primary key check (extract(day from month) = 1), -- always the 1st, like 2026-12-01
  name        text not null check (length(trim(name)) between 1 and 60),
  hometown    text check (length(hometown) <= 60), -- where they're from, optional
  created_at  timestamptz not null default now()
);

alter table public.month_artists enable row level security; -- RLS on

revoke all on public.month_artists from anon, authenticated;
grant select (month, name, hometown) on public.month_artists to anon;
grant select, insert, update, delete on public.month_artists to authenticated;

-- #security - customers only see this month and earlier (colorado time), so next month's artist stays a surprise
drop policy if exists "Customers read month artists up to now" on public.month_artists;
create policy "Customers read month artists up to now"
  on public.month_artists for select to anon
  using (month <= (now() at time zone 'America/Denver')::date);

drop policy if exists "Owners manage month artists" on public.month_artists;
create policy "Owners manage month artists"
  on public.month_artists for all to authenticated
  using (true) with check (true);

commit;
