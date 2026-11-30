-- #shift hours - open + close time for each shift. owners set them in "Open the truck",
-- 6 to 11 unless they change it. ok to run again.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261117_schedule_and_shifts.sql

begin; -- all or nothing

-- new columns, old shifts just get 6 and 11
alter table public.shifts add column if not exists open_time  time not null default '06:00';
alter table public.shifts add column if not exists close_time time not null default '11:00';

-- closing has to be after opening
alter table public.shifts drop constraint if exists shifts_close_after_open;
alter table public.shifts add constraint shifts_close_after_open check (close_time > open_time);

-- #security - customers can see the hours of the open shift (same as the other public columns)
grant select (open_time, close_time) on public.shifts to anon;

commit;
