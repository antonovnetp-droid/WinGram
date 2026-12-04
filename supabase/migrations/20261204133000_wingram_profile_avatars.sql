insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wingram-avatars', 'wingram-avatars', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username))
  where username is not null;

drop policy if exists "Public can view WinGram avatars" on storage.objects;
create policy "Public can view WinGram avatars"
  on storage.objects for select
  using (bucket_id = 'wingram-avatars');

drop policy if exists "Users upload their own WinGram avatar" on storage.objects;
create policy "Users upload their own WinGram avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'wingram-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users update their own WinGram avatar" on storage.objects;
create policy "Users update their own WinGram avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'wingram-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'wingram-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users delete their own WinGram avatar" on storage.objects;
create policy "Users delete their own WinGram avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'wingram-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
