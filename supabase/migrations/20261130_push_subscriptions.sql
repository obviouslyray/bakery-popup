-- #push notifications - table for the phones that tapped "Notify me", plus a column on shifts
-- so the "we're open" notification only goes out once per shift. ok to run again.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor
-- run after 20261117_schedule_and_shifts.sql

begin; -- all or nothing

-- one row per phone. endpoint is the phone's push address, it comes inside the subscription
create table if not exists public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  endpoint      text not null unique, -- same phone signing up twice just updates its row
  subscription  jsonb not null, -- what the phone gave us (endpoint + keys), the edge function sends to this
  created_at    timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security; -- RLS on

-- #security - customers get no direct access at all, they go through the two functions below.
-- that way nobody can read the list of phones except the owners
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

drop policy if exists "Owners read push subscriptions" on public.push_subscriptions;
create policy "Owners read push subscriptions"
  on public.push_subscriptions for select to authenticated
  using (true);

drop policy if exists "Owners delete push subscriptions" on public.push_subscriptions;
create policy "Owners delete push subscriptions"
  on public.push_subscriptions for delete to authenticated
  using (true);

-- #push notifications - "Notify me" calls this to save the phone. checks it looks like a real
-- subscription first. security definer = runs with the table owner's rights, so it can write
-- even though customers can't touch the table themselves
create or replace function public.save_push_subscription(sub jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  ep text := sub->>'endpoint';
begin
  if ep is null or ep not like 'https://%' or length(ep) > 1000
     or coalesce(sub->'keys'->>'p256dh', '') = '' or coalesce(sub->'keys'->>'auth', '') = ''
     or length(sub::text) > 2000 then
    raise exception 'not a valid push subscription';
  end if;
  insert into public.push_subscriptions (endpoint, subscription)
  values (ep, sub)
  on conflict (endpoint) do update set subscription = excluded.subscription;
end;
$$;

-- "Notifications on" -> off. you have to know the phone's endpoint to delete it, so
-- people can only really remove their own phone
create or replace function public.remove_push_subscription(ep text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions where endpoint = ep;
$$;

-- only these two functions are open to customers
revoke all on function public.save_push_subscription(jsonb) from public;
revoke all on function public.remove_push_subscription(text) from public;
grant execute on function public.save_push_subscription(jsonb) to anon, authenticated;
grant execute on function public.remove_push_subscription(text) to anon, authenticated;

-- #push notifications - when the notification went out for this shift. customers can't see it
-- (they only have select on the columns listed in the shifts migration)
alter table public.shifts add column if not exists notified_at timestamptz;

commit;
