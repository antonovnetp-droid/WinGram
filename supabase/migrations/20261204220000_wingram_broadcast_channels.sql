-- Private broadcast channels: members can read; only the owner can publish.
alter table public.conversations drop constraint if exists conversations_kind_check;
alter table public.conversations add constraint conversations_kind_check
  check (kind = any (array['direct'::text, 'group'::text, 'channel'::text]));

create or replace function private.wingram_can_send_message(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path to ''
as $function$
  select exists (
    select 1 from public.conversations c
    join public.conversation_members cm on cm.conversation_id = c.id
    where c.id = p_conversation_id and cm.user_id = (select auth.uid())
      and (c.kind <> 'channel' or cm.role = 'owner')
  );
$function$;
revoke all on function private.wingram_can_send_message(uuid) from public, anon;
grant execute on function private.wingram_can_send_message(uuid) to authenticated;

create or replace function private.wingram_create_channel(p_title text, p_member_ids uuid[] default '{}'::uuid[])
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_members uuid[];
  v_conversation_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if char_length(v_title) < 1 or char_length(v_title) > 80 then
    raise exception 'Название канала должно содержать от 1 до 80 символов';
  end if;
  select coalesce(array_agg(distinct member_id), '{}'::uuid[]) into v_members
  from unnest(coalesce(p_member_ids, '{}'::uuid[])) as requested(member_id)
  where member_id is not null and member_id <> v_user_id;
  if cardinality(v_members) > 99 then
    raise exception 'В канале может быть не более 100 участников на этом этапе';
  end if;
  if exists (
    select 1 from unnest(v_members) requested(member_id)
    where not exists (
      select 1 from public.friend_requests fr where fr.status = 'accepted'
        and ((fr.sender_id = v_user_id and fr.receiver_id = requested.member_id)
          or (fr.sender_id = requested.member_id and fr.receiver_id = v_user_id))
    )
  ) then raise exception 'Приглашать в канал можно только друзей с принятой заявкой'; end if;
  insert into public.conversations(kind, title, created_by)
  values ('channel', v_title, v_user_id) returning id into v_conversation_id;
  insert into public.conversation_members(conversation_id, user_id, role)
  values (v_conversation_id, v_user_id, 'owner');
  insert into public.conversation_members(conversation_id, user_id, role)
  select v_conversation_id, member_id, 'member' from unnest(v_members) as requested(member_id);
  return v_conversation_id;
end;
$function$;

create or replace function private.wingram_rename_channel(p_conversation_id uuid, p_title text)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare v_title text := btrim(coalesce(p_title, ''));
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(v_title) < 1 or char_length(v_title) > 80 then
    raise exception 'Название канала должно содержать от 1 до 80 символов';
  end if;
  update public.conversations c set title = v_title, updated_at = now()
  where c.id = p_conversation_id and c.kind = 'channel'
    and c.created_by = (select auth.uid())
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = c.id and cm.user_id = (select auth.uid()) and cm.role = 'owner'
    );
  if not found then raise exception 'Канал не найден или нет прав владельца'; end if;
  return true;
end;
$function$;

revoke all on function private.wingram_create_channel(text, uuid[]) from public, anon;
revoke all on function private.wingram_rename_channel(uuid, text) from public, anon;
grant execute on function private.wingram_create_channel(text, uuid[]) to authenticated;
grant execute on function private.wingram_rename_channel(uuid, text) to authenticated;

create or replace function public.create_channel(p_title text, p_member_ids uuid[] default '{}'::uuid[])
returns uuid language sql security invoker set search_path to ''
as $function$ select private.wingram_create_channel(p_title, p_member_ids); $function$;
create or replace function public.rename_channel(p_conversation_id uuid, p_title text)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_rename_channel(p_conversation_id, p_title); $function$;
revoke all on function public.create_channel(text, uuid[]) from public, anon;
revoke all on function public.rename_channel(uuid, text) from public, anon;
grant execute on function public.create_channel(text, uuid[]) to authenticated;
grant execute on function public.rename_channel(uuid, text) to authenticated;

drop policy if exists "Members send as themselves" on public.messages;
create policy "Members send as themselves" on public.messages
for insert to authenticated
with check (sender_id = (select auth.uid()) and private.wingram_can_send_message(conversation_id));
