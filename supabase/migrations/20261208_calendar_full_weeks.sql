-- #calendar section - the month calendar now fills out whole weeks (like Nov 29-30 on the December page),
-- so the customer calendar starts on the sunday before the 1st instead of the 1st itself.
-- same rules as before: spots only for days that already happened, nothing past 6 days from now.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261207_schedule_spots.sql. ok to run again.

create or replace function public.public_calendar()
returns table (date date, city text, spot text, resting_up boolean)
language sql
stable
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'America/Denver')::date as d),
       start as ( -- the sunday on or before the 1st of this month
         select date_trunc('month', d)::date - extract(dow from date_trunc('month', d))::int as s from today
       )
  select s.date,
         s.city,
         case when s.date < today.d then s.spot end, -- past days only
         s.resting_up
  from public.schedule s, today, start
  where s.date between start.s and today.d + 6
  order by s.date;
$$;

revoke all on function public.public_calendar() from public;
grant execute on function public.public_calendar() to anon, authenticated;
