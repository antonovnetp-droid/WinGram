create or replace function private.wingram_set_group_member_role(p_conversation_id uuid,p_member_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid:=auth.uid();
  v_actor_role text;
  v_target_role text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_role not in ('member','admin','owner') then raise exception 'Недопустимая роль участника'; end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  select cm.role into v_actor_role from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=v_user_id;
  if v_actor_role<>'owner' then raise exception 'Только владелец может менять роли участников'; end if;
  select cm.role into v_target_role from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=p_member_id;
  if v_target_role is null then raise exception 'Участник не найден'; end if;
  if v_target_role='owner' then raise exception 'Нельзя изменить роль владельца таким способом'; end if;
  if p_role='owner' then
    update public.conversation_members set role='admin' where conversation_id=p_conversation_id and user_id=v_user_id and role='owner';
    update public.conversation_members set role='owner' where conversation_id=p_conversation_id and user_id=p_member_id;
  else
    update public.conversation_members set role=p_role where conversation_id=p_conversation_id and user_id=p_member_id;
  end if;
  update public.conversations set updated_at=now() where id=p_conversation_id;
  return true;
end;
$function$;

revoke all on function private.wingram_set_group_member_role(uuid,uuid,text) from public,anon;
grant execute on function private.wingram_set_group_member_role(uuid,uuid,text) to authenticated;

create or replace function public.set_group_member_role(p_conversation_id uuid,p_member_id uuid,p_role text)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.wingram_set_group_member_role(p_conversation_id,p_member_id,p_role); $function$;
revoke all on function public.set_group_member_role(uuid,uuid,text) from public,anon;
grant execute on function public.set_group_member_role(uuid,uuid,text) to authenticated;
