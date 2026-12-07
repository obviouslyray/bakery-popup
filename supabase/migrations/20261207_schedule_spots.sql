-- #calendar section - adds the exact spot to each schedule day, plus the month calendar customers see.
-- the spot can stay blank until it's permitted. customers only see it once the day has passed.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261117_schedule_and_shifts.sql. ok to run again.

begin; -- all or nothing

-- the exact spot, like "Garden of the Gods". optional
alter table public.schedule add column if not exists spot text;
alter table public.schedule drop constraint if exists schedule_spot_ok;
alter table public.schedule add constraint schedule_spot_ok
  check (spot is null or (length(trim(spot)) > 0 and length(spot) <= 80));

-- #security - customers can still read the next 7 days straight from the table (the next stop uses
-- that) but not the spot column. owners still read and write everything
revoke select on public.schedule from anon;
grant select (date, city, resting_up, created_at, updated_at) on public.schedule to anon;

-- #calendar section - what the customer month calendar reads: every day from the 1st of this month
-- through 6 days from now (colorado time). spots only come back for days that already happened.
-- security definer = runs with the owner's rights so it can read past days, but it only ever
-- hands back this range and hides today's + future spots
create or replace function public.public_calendar()
returns table (date date, city text, spot text, resting_up boolean)
language sql
stable
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'America/Denver')::date as d)
  select s.date,
         s.city,
         case when s.date < today.d then s.spot end, -- past days only
         s.resting_up
  from public.schedule s, today
  where s.date between date_trunc('month', today.d)::date and today.d + 6
  order by s.date;
$$;

revoke all on function public.public_calendar() from public;
grant execute on function public.public_calendar() to anon, authenticated;

commit;
