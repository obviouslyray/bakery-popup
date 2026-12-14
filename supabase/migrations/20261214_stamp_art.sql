-- #stamp art - stamp pictures owners add from the calendar, one per day.
-- separate from the schedule table so clearing a day doesn't delete its art.
-- pushing to github does NOT run this, it has to be pasted into the supabase SQL editor.
-- ok to run again

begin; -- all or nothing

create table if not exists public.stamp_art (
  date        date primary key, -- the day the stamp is for
  photo_path  text not null check (length(trim(photo_path)) > 0), -- file in the stamp-art bucket
  artist      text check (length(artist) <= 60), -- name for the credit, optional
  created_at  timestamptz not null default now()
);

alter table public.stamp_art enable row level security; -- RLS on

revoke all on public.stamp_art from anon, authenticated;
grant select (date, photo_path, artist) on public.stamp_art to anon;
grant select, insert, update, delete on public.stamp_art to authenticated;

-- #security - customers only see art for today and earlier (colorado time), so upcoming stamps stay a surprise
drop policy if exists "Customers read stamp art up to today" on public.stamp_art;
create policy "Customers read stamp art up to today"
  on public.stamp_art for select to anon
  using (date <= (now() at time zone 'America/Denver')::date);

drop policy if exists "Owners manage stamp art" on public.stamp_art;
create policy "Owners manage stamp art"
  on public.stamp_art for all to authenticated
  using (true) with check (true);

-- #security - anyone can view a picture if they have the link, but the file names are random and customers
-- can't list them. only owners can upload/delete. 1 MB max
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stamp-art', 'stamp-art', true, 1048576, array['image/webp', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "Owners upload stamp art" on storage.objects;
create policy "Owners upload stamp art"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'stamp-art');

-- deleting a file needs read access too
drop policy if exists "Owners read stamp art files" on storage.objects;
create policy "Owners read stamp art files"
  on storage.objects for select to authenticated
  using (bucket_id = 'stamp-art');

drop policy if exists "Owners delete stamp art" on storage.objects;
create policy "Owners delete stamp art"
  on storage.objects for delete to authenticated
  using (bucket_id = 'stamp-art');

commit;
