-- Chat media, private storage, and per-user reactions.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('wingram-chat-files','wingram-chat-files',false,26214400,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif','application/pdf','text/plain','application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','audio/mpeg','audio/mp4','audio/ogg','video/mp4','video/webm'])
on conflict (id) do update set public=false,file_size_limit=26214400;

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 26214400),
  created_at timestamptz not null default now()
);
alter table public.message_attachments enable row level security;
revoke all on public.message_attachments from anon, public;
grant select,insert,delete on public.message_attachments to authenticated;
create policy "Members read message attachments" on public.message_attachments
for select to authenticated using (private.wingram_is_member(conversation_id));
create policy "Members attach files to own messages" on public.message_attachments
for insert to authenticated with check (
  uploader_id = (select auth.uid())
  and private.wingram_is_member(message_attachments.conversation_id)
  and exists (
    select 1 from public.messages m
    where m.id = message_attachments.message_id
      and m.conversation_id = message_attachments.conversation_id
      and m.sender_id = (select auth.uid())
  )
);
create policy "Uploaders delete own attachments" on public.message_attachments
for delete to authenticated using (uploader_id = (select auth.uid()));

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👍','❤️','😂','🔥','👏','😮','😢')),
  created_at timestamptz not null default now(),
  unique(message_id,user_id,emoji)
);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, public;
grant select,insert,delete on public.message_reactions to authenticated;
create policy "Members read message reactions" on public.message_reactions
for select to authenticated using (private.wingram_is_member(conversation_id));
create policy "Members react as themselves" on public.message_reactions
for insert to authenticated with check (user_id = (select auth.uid()) and private.wingram_is_member(conversation_id));
create policy "Users remove own reactions" on public.message_reactions
for delete to authenticated using (user_id = (select auth.uid()));

create policy "Chat members read files" on storage.objects for select to authenticated
using (bucket_id = 'wingram-chat-files' and private.wingram_is_member(((storage.foldername(name))[1])::uuid));
create policy "Chat members upload own files" on storage.objects for insert to authenticated
with check (
  bucket_id = 'wingram-chat-files'
  and private.wingram_is_member(((storage.foldername(name))[1])::uuid)
  and (storage.foldername(name))[2] = (select auth.uid())::text
);
create policy "Users delete own chat files" on storage.objects for delete to authenticated
using (
  bucket_id = 'wingram-chat-files'
  and private.wingram_is_member(((storage.foldername(name))[1])::uuid)
  and (storage.foldername(name))[2] = (select auth.uid())::text
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='message_reactions'
  ) then
    alter publication supabase_realtime add table public.message_reactions;
  end if;
end $$;
