-- #security - takes away access to two old functions that signed-out and signed-in users could
-- run through the API. the app doesn't call either one (it uses the shifts table, not truck_status).
-- already applied in supabase on dec 13 2026. pushing to github does NOT run this,
-- it has to be pasted into the supabase SQL editor. ok to run again.
-- undo: grant execute on function public.rls_auto_enable() to anon, authenticated;
--       grant execute on function public.set_truck_status(boolean, integer) to authenticated;

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.set_truck_status(boolean, integer) from public, anon, authenticated;
