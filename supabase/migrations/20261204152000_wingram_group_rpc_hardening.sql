create or replace function private.wingram_create_group_conversation(p_title text, p_member_ids uuid[] default '{}'::uuid[])
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_members uuid[];
  v_conversation_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if char_length(v_title)<1 or char_length(v_title)>80 then raise exception 'Название группы должно содержать от 1 до 80 символов'; end if;
  select coalesce(array_agg(distinct member_id), '{}'::uuid[]) into v_members
  from unnest(coalesce(p_member_ids, '{}'::uuid[])) as requested(member_id)
  where member_id is not null and member_id<>v_user_id;
  if cardinality(v_members)>99 then raise exception 'В группе может быть не более 100 участников'; end if;
  if exists (
    select 1 from unnest(v_members) requested(member_id)
    where not exists (select 1 from public.friend_requests fr where fr.status='accepted'
      and ((fr.sender_id=v_user_id and fr.receiver_id=requested.member_id)
        or (fr.sender_id=requested.member_id and fr.receiver_id=v_user_id)))
  ) then raise exception 'Добавлять можно только друзей с принятой заявкой'; end if;
  insert into public.conversations(kind,title,created_by) values('group',v_title,v_user_id) returning id into v_conversation_id;
  insert into public.conversation_members(conversation_id,user_id,role) values(v_conversation_id,v_user_id,'owner');
  insert into public.conversation_members(conversation_id,user_id,role)
  select v_conversation_id,member_id,'member' from unnest(v_members) as requested(member_id);
  return v_conversation_id;
end;
$function$;

create or replace function private.wingram_add_group_members(p_conversation_id uuid,p_member_ids uuid[])
returns integer language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_members uuid[];
  v_added integer:=0;
  v_existing_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Недостаточно прав администратора группы'; end if;
  select coalesce(array_agg(distinct member_id), '{}'::uuid[]) into v_members
  from unnest(coalesce(p_member_ids, '{}'::uuid[])) as requested(member_id) where member_id is not null;
  if cardinality(v_members)=0 then return 0; end if;
  if exists (
    select 1 from unnest(v_members) requested(member_id)
    where not exists(select 1 from public.friend_requests fr where fr.status='accepted'
      and ((fr.sender_id=v_user_id and fr.receiver_id=requested.member_id)
        or (fr.sender_id=requested.member_id and fr.receiver_id=v_user_id)))
  ) then raise exception 'Добавлять можно только друзей с принятой заявкой'; end if;
  select count(*) into v_existing_count from public.conversation_members cm where cm.conversation_id=p_conversation_id;
  if v_existing_count+(select count(*) from unnest(v_members) x(member_id)
    where not exists(select 1 from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=x.member_id))>100
  then raise exception 'В группе может быть не более 100 участников'; end if;
  insert into public.conversation_members(conversation_id,user_id,role)
  select p_conversation_id,member_id,'member' from unnest(v_members) as requested(member_id)
  on conflict(conversation_id,user_id) do nothing;
  get diagnostics v_added=row_count;
  return v_added;
end;
$function$;

create or replace function private.wingram_remove_group_member(p_conversation_id uuid,p_member_id uuid)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_actor_role text;
  v_target_role text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Недостаточно прав администратора группы'; end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  select cm.role into v_actor_role from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=v_user_id;
  select cm.role into v_target_role from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=p_member_id;
  if v_target_role is null then return false; end if;
  if v_target_role='owner' then raise exception 'Нельзя удалить владельца группы'; end if;
  if v_actor_role='admin' and v_target_role='admin' then raise exception 'Администратор не может удалить другого администратора'; end if;
  delete from public.conversation_members where conversation_id=p_conversation_id and user_id=p_member_id;
  return true;
end;
$function$;

create or replace function private.wingram_leave_group_conversation(p_conversation_id uuid)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_role text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  select cm.role into v_role from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=v_user_id;
  if v_role is null then return false; end if;
  if v_role='owner' then raise exception 'Передай владельца другому участнику перед выходом из группы'; end if;
  delete from public.conversation_members where conversation_id=p_conversation_id and user_id=v_user_id;
  return true;
end;
$function$;

create or replace function private.wingram_rename_group_conversation(p_conversation_id uuid,p_title text)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare v_title text:=btrim(coalesce(p_title,''));
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(v_title)<1 or char_length(v_title)>80 then raise exception 'Название группы должно содержать от 1 до 80 символов'; end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Недостаточно прав администратора группы'; end if;
  update public.conversations set title=v_title,updated_at=now() where id=p_conversation_id;
  return true;
end;
$function$;

grant usage on schema private to authenticated;
revoke all on function private.wingram_create_group_conversation(text,uuid[]) from public,anon;
revoke all on function private.wingram_add_group_members(uuid,uuid[]) from public,anon;
revoke all on function private.wingram_remove_group_member(uuid,uuid) from public,anon;
revoke all on function private.wingram_leave_group_conversation(uuid) from public,anon;
revoke all on function private.wingram_rename_group_conversation(uuid,text) from public,anon;
grant execute on function private.wingram_create_group_conversation(text,uuid[]) to authenticated;
grant execute on function private.wingram_add_group_members(uuid,uuid[]) to authenticated;
grant execute on function private.wingram_remove_group_member(uuid,uuid) to authenticated;
grant execute on function private.wingram_leave_group_conversation(uuid) to authenticated;
grant execute on function private.wingram_rename_group_conversation(uuid,text) to authenticated;

create or replace function public.create_group_conversation(p_title text,p_member_ids uuid[] default '{}'::uuid[])
returns uuid language sql security invoker set search_path to ''
as $function$ select private.wingram_create_group_conversation(p_title,p_member_ids); $function$;
create or replace function public.add_group_members(p_conversation_id uuid,p_member_ids uuid[])
returns integer language sql security invoker set search_path to ''
as $function$ select private.wingram_add_group_members(p_conversation_id,p_member_ids); $function$;
create or replace function public.remove_group_member(p_conversation_id uuid,p_member_id uuid)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_remove_group_member(p_conversation_id,p_member_id); $function$;
create or replace function public.leave_group_conversation(p_conversation_id uuid)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_leave_group_conversation(p_conversation_id); $function$;
create or replace function public.rename_group_conversation(p_conversation_id uuid,p_title text)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_rename_group_conversation(p_conversation_id,p_title); $function$;

revoke all on function public.create_group_conversation(text,uuid[]) from public,anon;
revoke all on function public.add_group_members(uuid,uuid[]) from public,anon;
revoke all on function public.remove_group_member(uuid,uuid) from public,anon;
revoke all on function public.leave_group_conversation(uuid) from public,anon;
revoke all on function public.rename_group_conversation(uuid,text) from public,anon;
grant execute on function public.create_group_conversation(text,uuid[]) to authenticated;
grant execute on function public.add_group_members(uuid,uuid[]) to authenticated;
grant execute on function public.remove_group_member(uuid,uuid) to authenticated;
grant execute on function public.leave_group_conversation(uuid) to authenticated;
grant execute on function public.rename_group_conversation(uuid,text) to authenticated;
