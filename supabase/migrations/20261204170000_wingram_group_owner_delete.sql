-- Owner-only group deletion. Conversation foreign keys cascade to members and messages.
create or replace function private.wingram_delete_group_conversation(p_conversation_id uuid)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_kind text;
  v_role text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  select c.kind, cm.role
    into v_kind, v_role
  from public.conversations c
  left join public.conversation_members cm
    on cm.conversation_id = c.id and cm.user_id = v_user_id
  where c.id = p_conversation_id
  for update of c;
  if v_kind is distinct from 'group' then raise exception 'Группа не найдена'; end if;
  if v_role is distinct from 'owner' then raise exception 'Удалить группу может только владелец'; end if;
  delete from public.conversations where id = p_conversation_id;
  return true;
end;
$function$;

revoke all on function private.wingram_delete_group_conversation(uuid) from public, anon;
grant execute on function private.wingram_delete_group_conversation(uuid) to authenticated;

create or replace function public.delete_group_conversation(p_conversation_id uuid)
returns boolean
language sql
security invoker
set search_path to ''
as $function$
  select private.wingram_delete_group_conversation(p_conversation_id);
$function$;

revoke all on function public.delete_group_conversation(uuid) from public, anon;
grant execute on function public.delete_group_conversation(uuid) to authenticated;
