-- WinGram private developer support inbox with SpamBlock and AI replies.
-- Applied to the Supabase project on 2026-12-04.

create table if not exists public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_role text not null check (sender_role in ('user','assistant','developer')),
  body text not null check (char_length(body) between 1 and 4000),
  is_spam boolean not null default false,
  spam_reason text,
  reply_to_message_id uuid references public.support_messages(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint support_messages_sender_role_sender_check check (
    (sender_role in ('user','developer') and sender_id is not null) or
    (sender_role = 'assistant' and sender_id is null)
  )
);

create index if not exists support_messages_thread_created_idx
  on public.support_messages(thread_id, created_at);
create index if not exists support_messages_user_created_idx
  on public.support_messages(user_id, created_at desc);
create unique index if not exists support_messages_single_ai_reply_idx
  on public.support_messages(reply_to_message_id)
  where reply_to_message_id is not null;

create or replace function private.wingram_support_is_creator()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1 from private.creator_accounts ca
    where ca.user_id = (select auth.uid())
  );
$function$;
revoke all on function private.wingram_support_is_creator() from public;
grant execute on function private.wingram_support_is_creator() to authenticated;

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "Support thread owner or creator reads" on public.support_threads;
create policy "Support thread owner or creator reads"
on public.support_threads for select to authenticated
using (user_id = (select auth.uid()) or (select private.wingram_support_is_creator()));

drop policy if exists "Users create own support thread" on public.support_threads;
create policy "Users create own support thread"
on public.support_threads for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Creators update support threads" on public.support_threads;
create policy "Creators update support threads"
on public.support_threads for update to authenticated
using ((select private.wingram_support_is_creator()))
with check ((select private.wingram_support_is_creator()));

drop policy if exists "Support message owner or creator reads" on public.support_messages;
create policy "Support message owner or creator reads"
on public.support_messages for select to authenticated
using (user_id = (select auth.uid()) or (select private.wingram_support_is_creator()));

drop policy if exists "Users send support messages" on public.support_messages;
create policy "Users send support messages"
on public.support_messages for insert to authenticated
with check (
  sender_role = 'user' and sender_id = (select auth.uid()) and user_id = (select auth.uid())
  and exists (select 1 from public.support_threads st where st.id = thread_id and st.user_id = (select auth.uid()))
);

drop policy if exists "Creators reply to support messages" on public.support_messages;
create policy "Creators reply to support messages"
on public.support_messages for insert to authenticated
with check (
  sender_role = 'developer' and sender_id = (select auth.uid())
  and (select private.wingram_support_is_creator())
  and exists (select 1 from public.support_threads st where st.id = support_messages.thread_id and st.user_id = support_messages.user_id)
);

grant select, insert, update on public.support_threads to authenticated;
grant select, insert on public.support_messages to authenticated;

create or replace function private.wingram_support_touch_thread()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  update public.support_threads set updated_at = now() where id = new.thread_id;
  return new;
end;
$function$;
revoke all on function private.wingram_support_touch_thread() from public;

drop trigger if exists wingram_support_touch_thread on public.support_messages;
create trigger wingram_support_touch_thread
after insert on public.support_messages
for each row execute function private.wingram_support_touch_thread();

do $publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'support_messages'
     ) then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end
$publication$;
