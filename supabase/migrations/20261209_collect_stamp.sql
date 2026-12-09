-- #get new stamp - customers trade the truck's stamp code for a passport stamp.
-- the code is shifts.stamp_code (new every time the truck opens). customers can't read that column,
-- so the only way to get it is the qr the owner shows at the truck.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261117_schedule_and_shifts.sql. ok to run again.

begin; -- all or nothing

-- #get new stamp - hands back today's date + city, but only if the code matches the shift that's open
-- right now. wrong code or truck closed = no rows. the city comes from today's schedule (just the part
-- before the comma, like "Colorado Springs"), or the spot name if today has no city set.
-- security definer = runs with the owner's rights so it can check stamp_code without showing it
create or replace function public.collect_stamp(code text)
returns table (date date, city text)
language sql
stable
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'America/Denver')::date as d)
  select today.d,
         coalesce(nullif(trim(split_part(sc.city, ',', 1)), ''), sh.spot_name)
  from public.shifts sh
  cross join today
  left join public.schedule sc on sc.date = today.d and not sc.resting_up
  where sh.is_open
    and sh.stamp_code = upper(trim(code))
  limit 1;
$$;

revoke all on function public.collect_stamp(text) from public;
grant execute on function public.collect_stamp(text) to anon, authenticated;

commit;
