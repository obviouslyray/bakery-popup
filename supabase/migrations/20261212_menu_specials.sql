-- #menu specials - owners star menu items to make them today's specials (any number, bakery or drinks).
-- replaces the typed "Today's special" line. the old daily_special table (20261205_daily_special.sql)
-- isn't used by the app anymore but is left in place.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261107_menu_items.sql. ok to run again.

begin; -- all or nothing

-- #menu specials - starred or not. the existing menu_items rules already cover it:
-- customers read it (only for items on today's menu), owners read and change it
alter table public.menu_items add column if not exists is_special boolean not null default false;

commit;
