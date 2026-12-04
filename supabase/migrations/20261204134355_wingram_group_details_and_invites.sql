-- Group metadata, public group avatars, and revocable invitation links.
alter table public.conversations add column if not exists description text, add column if not exists avatar_path text;
alter table public.conversations drop constraint if exists conversations_description_length;
alter table public.conversations add constraint conversations_description_length check (description is null or char_length(description) <= 500);

create table if not exists private.wingram_group_invites (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  max_uses integer,
  uses_count integer not null default 0,
  revoked_at timestamptz,
  constraint wingram_group_invites_max_uses_check check (max_uses is null or max_uses between 1 and 1000),
  constraint wingram_group_invites_uses_count_check check (uses_count >= 0)
);
create index if not exists wingram_group_invites_conversation_idx on private.wingram_group_invites(conversation_id, created_at desc);
alter table private.wingram_group_invites enable row level security;
revoke all on private.wingram_group_invites from public, anon, authenticated;

create or replace function private.wingram_update_group_details(p_conversation_id uuid,p_title text,p_description text,p_avatar_path text default null)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if char_length(v_title)<1 or char_length(v_title)>80 then raise exception 'Название группы должно содержать от 1 до 80 символов'; end if;
  if v_description is not null and char_length(v_description)>500 then raise exception 'Описание группы должно быть не длиннее 500 символов'; end if;
  if p_avatar_path is not null and p_avatar_path !~ ('^'||p_conversation_id::text||'/'||v_user_id::text||'/[A-Za-z0-9._-]+$') then
    raise exception 'Недопустимый путь аватара группы';
  end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Недостаточно прав администратора группы'; end if;
  update public.conversations set title=v_title,description=v_description,avatar_path=p_avatar_path,updated_at=now() where id=p_conversation_id;
  return true;
end;
$function$;

create or replace function private.wingram_create_group_invite(p_conversation_id uuid,p_expires_in_hours integer default 168,p_max_uses integer default null)
returns text language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_token text := encode(extensions.gen_random_bytes(32),'hex');
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_expires_in_hours is null or p_expires_in_hours<1 or p_expires_in_hours>720 then raise exception 'Срок действия ссылки должен быть от 1 до 720 часов'; end if;
  if p_max_uses is not null and (p_max_uses<1 or p_max_uses>1000) then raise exception 'Лимит использований должен быть от 1 до 1000'; end if;
  perform 1 from public.conversations c where c.id=p_conversation_id and c.kind='group' for update;
  if not found then raise exception 'Группа не найдена'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Создавать ссылки приглашения могут только администраторы'; end if;
  update private.wingram_group_invites set revoked_at=now() where conversation_id=p_conversation_id and revoked_at is null;
  insert into private.wingram_group_invites(conversation_id,token_hash,created_by,expires_at,max_uses)
  values(p_conversation_id,encode(extensions.digest(v_token,'sha256'),'hex'),v_user_id,now()+make_interval(hours=>p_expires_in_hours),p_max_uses);
  return v_token;
end;
$function$;

create or replace function private.wingram_join_group_by_invite(p_token text)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_invite private.wingram_group_invites%rowtype;
  v_kind text;
  v_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Ссылка приглашения недействительна'; end if;
  select * into v_invite from private.wingram_group_invites where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at<=now() or (v_invite.max_uses is not null and v_invite.uses_count>=v_invite.max_uses) then
    raise exception 'Ссылка приглашения недействительна или истекла';
  end if;
  select kind into v_kind from public.conversations where id=v_invite.conversation_id;
  if v_kind is distinct from 'group' then raise exception 'Группа больше не существует'; end if;
  if exists(select 1 from public.conversation_members where conversation_id=v_invite.conversation_id and user_id=v_user_id) then return v_invite.conversation_id; end if;
  select count(*) into v_count from public.conversation_members where conversation_id=v_invite.conversation_id;
  if v_count>=100 then raise exception 'В группе достигнут лимит в 100 участников'; end if;
  insert into public.conversation_members(conversation_id,user_id,role) values(v_invite.conversation_id,v_user_id,'member');
  update private.wingram_group_invites set uses_count=uses_count+1 where id=v_invite.id;
  return v_invite.conversation_id;
end;
$function$;

create or replace function private.wingram_revoke_group_invite(p_conversation_id uuid)
returns boolean language plpgsql security definer set search_path to ''
as $function$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Недостаточно прав администратора группы'; end if;
  update private.wingram_group_invites set revoked_at=now() where conversation_id=p_conversation_id and revoked_at is null;
  return found;
end;
$function$;

revoke all on function private.wingram_update_group_details(uuid,text,text,text) from public, anon;
revoke all on function private.wingram_create_group_invite(uuid,integer,integer) from public, anon;
revoke all on function private.wingram_join_group_by_invite(text) from public, anon;
revoke all on function private.wingram_revoke_group_invite(uuid) from public, anon;
grant execute on function private.wingram_update_group_details(uuid,text,text,text) to authenticated;
grant execute on function private.wingram_create_group_invite(uuid,integer,integer) to authenticated;
grant execute on function private.wingram_join_group_by_invite(text) to authenticated;
grant execute on function private.wingram_revoke_group_invite(uuid) to authenticated;

create or replace function public.update_group_details(p_conversation_id uuid,p_title text,p_description text,p_avatar_path text default null)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_update_group_details(p_conversation_id,p_title,p_description,p_avatar_path); $function$;
create or replace function public.create_group_invite(p_conversation_id uuid,p_expires_in_hours integer default 168,p_max_uses integer default null)
returns text language sql security invoker set search_path to ''
as $function$ select private.wingram_create_group_invite(p_conversation_id,p_expires_in_hours,p_max_uses); $function$;
create or replace function public.join_group_by_invite(p_token text)
returns uuid language sql security invoker set search_path to ''
as $function$ select private.wingram_join_group_by_invite(p_token); $function$;
create or replace function public.revoke_group_invite(p_conversation_id uuid)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_revoke_group_invite(p_conversation_id); $function$;

revoke all on function public.update_group_details(uuid,text,text,text) from public, anon;
revoke all on function public.create_group_invite(uuid,integer,integer) from public, anon;
revoke all on function public.join_group_by_invite(text) from public, anon;
revoke all on function public.revoke_group_invite(uuid) from public, anon;
grant execute on function public.update_group_details(uuid,text,text,text) to authenticated;
grant execute on function public.create_group_invite(uuid,integer,integer) to authenticated;
grant execute on function public.join_group_by_invite(text) to authenticated;
grant execute on function public.revoke_group_invite(uuid) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wingram-group-avatars','wingram-group-avatars',true,5242880,array['image/jpeg','image/png','image/webp','image/gif','image/avif']::text[])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Public can view WinGram group avatars" on storage.objects;
create policy "Public can view WinGram group avatars" on storage.objects for select to public using(bucket_id='wingram-group-avatars');
drop policy if exists "Group admins upload group avatars" on storage.objects;
create policy "Group admins upload group avatars" on storage.objects for insert to authenticated
with check(bucket_id='wingram-group-avatars' and (storage.foldername(name))[2]=(select auth.uid())::text and private.wingram_has_admin_role(((storage.foldername(name))[1])::uuid));
drop policy if exists "Group admins delete group avatars" on storage.objects;
create policy "Group admins delete group avatars" on storage.objects for delete to authenticated
using(bucket_id='wingram-group-avatars' and private.wingram_has_admin_role(((storage.foldername(name))[1])::uuid));
