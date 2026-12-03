-- WinGram backend schema for Supabase (PostgreSQL).
-- Apply in the Supabase SQL Editor. Uses Supabase Auth as the identity provider.
-- Phone numbers are deliberately not used as unverified account identifiers.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'WinGram user',
  avatar_url text,
  virtual_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null or username ~ '^[A-Za-z0-9_]{3,24}$'
  ),
  constraint profiles_virtual_number_format check (
    virtual_number is null or virtual_number ~ '^\+888[0-9]{6,10}$'
  ),
  constraint profiles_display_name_length check (
    char_length(display_name) between 1 and 60
  )
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind in ('direct','group')),
  title text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_title_length check (
    title is null or char_length(title) between 1 and 80
  )
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id),
  body text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  constraint messages_body_length check (char_length(body) between 1 and 4000)
);

create unique index if not exists profiles_virtual_number_unique on public.profiles (virtual_number) where virtual_number is not null;

create index if not exists conversation_members_user_idx
  on public.conversation_members(user_id, joined_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages(conversation_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists conversations_touch_updated_at on public.conversations;
create trigger conversations_touch_updated_at before update on public.conversations
for each row execute function public.touch_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
  generated_number text;
  attempt integer;
begin
  if new.is_anonymous then
    -- +888 is an internal WinGram account ID, never a telephone number.
    for attempt in 1..100 loop
      generated_number := '+888' || lpad((floor(random() * 100000000)::bigint)::text, 8, '0');
      begin
        insert into public.profiles (id, display_name, username, virtual_number)
        values (
          new.id,
          coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), 'WinGram user'),
          null,
          generated_number
        )
        on conflict (id) do nothing;
        return new;
      exception when unique_violation then
        if attempt = 100 then
          raise exception 'Unable to allocate a unique WinGram anonymous number';
        end if;
      end;
    end loop;
  else
    insert into public.profiles (id, display_name, username, virtual_number)
    values (
      new.id,
      coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), 'WinGram user'),
      nullif(new.raw_user_meta_data ->> 'username', ''),
      null
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$;

drop trigger if exists on_auth_user_created_wingram on auth.users;
create trigger on_auth_user_created_wingram
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Profiles visible to signed-in users" on public.profiles;
create policy "Profiles visible to signed-in users"
on public.profiles for select to authenticated using (true);

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Members read their conversations" on public.conversations;
create policy "Members read their conversations"
on public.conversations for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conversations.id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Authenticated users create conversations" on public.conversations;
create policy "Authenticated users create conversations"
on public.conversations for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "Owners and admins update conversations" on public.conversations;
create policy "Owners and admins update conversations"
on public.conversations for update to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conversations.id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  )
)
with check (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conversations.id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  )
);

drop policy if exists "Members read membership list" on public.conversation_members;
create policy "Members read membership list"
on public.conversation_members for select to authenticated
using (
  exists (
    select 1 from public.conversation_members mine
    where mine.conversation_id = conversation_members.conversation_id
      and mine.user_id = (select auth.uid())
  )
);

drop policy if exists "Creator adds initial members" on public.conversation_members;
create policy "Creator adds initial members"
on public.conversation_members for insert to authenticated
with check (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_members.conversation_id
      and c.created_by = (select auth.uid())
  )
  and (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_members.conversation_id
        and c.created_by = (select auth.uid())
    )
  )
);

drop policy if exists "Owners manage members" on public.conversation_members;
create policy "Owners manage members"
on public.conversation_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.conversation_members mine
    where mine.conversation_id = conversation_members.conversation_id
      and mine.user_id = (select auth.uid())
      and mine.role in ('owner','admin')
  )
);

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages"
on public.messages for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Members send as themselves" on public.messages;
create policy "Members send as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Authors edit their messages" on public.messages;
create policy "Authors edit their messages"
on public.messages for update to authenticated
using (sender_id = (select auth.uid()))
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Authors delete their messages" on public.messages;
create policy "Authors delete their messages"
on public.messages for delete to authenticated
using (sender_id = (select auth.uid()));

-- Never put a Supabase service-role key in browser code.
-- Only the project's publishable/anon key may be used in a public client.

-- Replace membership subqueries with SECURITY DEFINER helpers. This avoids
-- recursive RLS evaluation on conversation_members.
create or replace function public.wingram_is_member(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
  );
$$;

create or replace function public.wingram_has_admin_role(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  );
$$;

create or replace function public.wingram_is_creator(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and c.created_by = (select auth.uid())
  );
$$;

drop policy if exists "Members read their conversations" on public.conversations;
create policy "Members read their conversations"
on public.conversations for select to authenticated
using (public.wingram_is_member(conversations.id));

drop policy if exists "Owners and admins update conversations" on public.conversations;
create policy "Owners and admins update conversations"
on public.conversations for update to authenticated
using (public.wingram_has_admin_role(conversations.id))
with check (public.wingram_has_admin_role(conversations.id));

drop policy if exists "Members read membership list" on public.conversation_members;
create policy "Members read membership list"
on public.conversation_members for select to authenticated
using (public.wingram_is_member(conversation_members.conversation_id));

drop policy if exists "Creator adds initial members" on public.conversation_members;
create policy "Creator adds initial members"
on public.conversation_members for insert to authenticated
with check (public.wingram_is_creator(conversation_members.conversation_id));

drop policy if exists "Owners manage members" on public.conversation_members;
create policy "Owners manage members"
on public.conversation_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or public.wingram_has_admin_role(conversation_members.conversation_id)
);

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages"
on public.messages for select to authenticated
using (public.wingram_is_member(messages.conversation_id));

drop policy if exists "Members send as themselves" on public.messages;
create policy "Members send as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and public.wingram_is_member(messages.conversation_id)
);

drop policy if exists "Authors edit their messages" on public.messages;
create policy "Authors edit their messages"
on public.messages for update to authenticated
using (sender_id = (select auth.uid()))
with check (
  sender_id = (select auth.uid())
  and public.wingram_is_member(messages.conversation_id)
);

  ),
  constraint profiles_display_name_length check (
    char_length(display_name) between 1 and 60
  )
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind in ('direct','group')),
  title text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_title_length check (
    title is null or char_length(title) between 1 and 80
  )
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id),
  body text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  constraint messages_body_length check (char_length(body) between 1 and 4000)
);

create index if not exists conversation_members_user_idx
  on public.conversation_members(user_id, joined_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages(conversation_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists conversations_touch_updated_at on public.conversations;
create trigger conversations_touch_updated_at before update on public.conversations
for each row execute function public.touch_updated_at();

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), 'WinGram user')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_wingram on auth.users;
create trigger on_auth_user_created_wingram
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Profiles visible to signed-in users" on public.profiles;
create policy "Profiles visible to signed-in users"
on public.profiles for select to authenticated using (true);

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Members read their conversations" on public.conversations;
create policy "Members read their conversations"
on public.conversations for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conversations.id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Authenticated users create conversations" on public.conversations;
create policy "Authenticated users create conversations"
on public.conversations for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "Owners and admins update conversations" on public.conversations;
create policy "Owners and admins update conversations"
on public.conversations for update to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conversations.id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  )
)
with check (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conversations.id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  )
);

drop policy if exists "Members read membership list" on public.conversation_members;
create policy "Members read membership list"
on public.conversation_members for select to authenticated
using (
  exists (
    select 1 from public.conversation_members mine
    where mine.conversation_id = conversation_members.conversation_id
      and mine.user_id = (select auth.uid())
  )
);

drop policy if exists "Creator adds initial members" on public.conversation_members;
create policy "Creator adds initial members"
on public.conversation_members for insert to authenticated
with check (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_members.conversation_id
      and c.created_by = (select auth.uid())
  )
  and (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_members.conversation_id
        and c.created_by = (select auth.uid())
    )
  )
);

drop policy if exists "Owners manage members" on public.conversation_members;
create policy "Owners manage members"
on public.conversation_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.conversation_members mine
    where mine.conversation_id = conversation_members.conversation_id
      and mine.user_id = (select auth.uid())
      and mine.role in ('owner','admin')
  )
);

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages"
on public.messages for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Members send as themselves" on public.messages;
create policy "Members send as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Authors edit their messages" on public.messages;
create policy "Authors edit their messages"
on public.messages for update to authenticated
using (sender_id = (select auth.uid()))
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Authors delete their messages" on public.messages;
create policy "Authors delete their messages"
on public.messages for delete to authenticated
using (sender_id = (select auth.uid()));

-- Never put a Supabase service-role key in browser code.
-- Only the project's publishable/anon key may be used in a public client.

-- Replace membership subqueries with SECURITY DEFINER helpers. This avoids
-- recursive RLS evaluation on conversation_members.
create or replace function public.wingram_is_member(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
  );
$$;

create or replace function public.wingram_has_admin_role(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  );
$$;

create or replace function public.wingram_is_creator(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and c.created_by = (select auth.uid())
  );
$$;

drop policy if exists "Members read their conversations" on public.conversations;
create policy "Members read their conversations"
on public.conversations for select to authenticated
using (public.wingram_is_member(conversations.id));

drop policy if exists "Owners and admins update conversations" on public.conversations;
create policy "Owners and admins update conversations"
on public.conversations for update to authenticated
using (public.wingram_has_admin_role(conversations.id))
with check (public.wingram_has_admin_role(conversations.id));

drop policy if exists "Members read membership list" on public.conversation_members;
create policy "Members read membership list"
on public.conversation_members for select to authenticated
using (public.wingram_is_member(conversation_members.conversation_id));

drop policy if exists "Creator adds initial members" on public.conversation_members;
create policy "Creator adds initial members"
on public.conversation_members for insert to authenticated
with check (public.wingram_is_creator(conversation_members.conversation_id));

drop policy if exists "Owners manage members" on public.conversation_members;
create policy "Owners manage members"
on public.conversation_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or public.wingram_has_admin_role(conversation_members.conversation_id)
);

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages"
on public.messages for select to authenticated
using (public.wingram_is_member(messages.conversation_id));

drop policy if exists "Members send as themselves" on public.messages;
create policy "Members send as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and public.wingram_is_member(messages.conversation_id)
);

drop policy if exists "Authors edit their messages" on public.messages;
create policy "Authors edit their messages"
on public.messages for update to authenticated
using (sender_id = (select auth.uid()))
with check (
  sender_id = (select auth.uid())
  and public.wingram_is_member(messages.conversation_id)
);
