-- #daily special - the "Today's special" line at the top of the Menu tab. one row, id is always 1.
-- customers can read it, owners can change it. ok to run again.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261107_menu_items.sql (uses its set_updated_at function)

begin; -- all or nothing

create table if not exists public.daily_special (
  id          smallint primary key default 1 check (id = 1), -- only one row ever
  special     text check (special is null or length(trim(special)) between 1 and 200), -- empty = no special today
  updated_at  timestamptz not null default now()
);

insert into public.daily_special (id, special) values (1, null) on conflict (id) do nothing;

drop trigger if exists daily_special_set_updated_at on public.daily_special;
create trigger daily_special_set_updated_at
  before update on public.daily_special
  for each row execute function public.set_updated_at();

alter table public.daily_special enable row level security; -- RLS on

-- #security - start from nothing then give back what's needed. nobody can add or delete rows
revoke all on public.daily_special from anon, authenticated;
grant select on public.daily_special to anon, authenticated;
grant update (special) on public.daily_special to authenticated;

drop policy if exists "Everyone reads the special" on public.daily_special;
create policy "Everyone reads the special"
  on public.daily_special for select to anon, authenticated
  using (true);

-- owners are the supabase logins (sign ups are off), same rule as the menu
drop policy if exists "Owners edit the special" on public.daily_special;
create policy "Owners edit the special"
  on public.daily_special for update to authenticated
  using (true) with check (true);

commit;
