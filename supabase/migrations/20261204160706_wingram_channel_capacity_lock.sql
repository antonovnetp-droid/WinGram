-- Serialize subscriber additions so concurrent requests cannot exceed the channel member cap.
create or replace function private.wingram_add_channel_subscribers(p_conversation_id uuid, p_member_ids uuid[])
returns integer language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_members uuid[];
  v_added integer := 0;
  v_existing_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  perform 1 from public.conversations c
  where c.id=p_conversation_id and c.kind='channel' and c.created_by=v_user_id
  for update;
  if not found then raise exception 'Канал не найден или нет прав владельца'; end if;

  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id=p_conversation_id and cm.user_id=v_user_id and cm.role='owner'
  ) then raise exception 'Канал не найден или нет прав владельца'; end if;

  select coalesce(array_agg(distinct member_id), '{}'::uuid[]) into v_members
  from unnest(coalesce(p_member_ids, '{}'::uuid[])) requested(member_id)
  where member_id is not null and member_id<>v_user_id;
  if cardinality(v_members)=0 then return 0; end if;

  if exists (
    select 1 from unnest(v_members) requested(member_id)
    where not exists (
      select 1 from public.friend_requests fr where fr.status='accepted'
        and ((fr.sender_id=v_user_id and fr.receiver_id=requested.member_id)
          or (fr.sender_id=requested.member_id and fr.receiver_id=v_user_id))
    )
  ) then raise exception 'Добавлять можно только друзей с принятой заявкой'; end if;

  select count(*) into v_existing_count from public.conversation_members cm where cm.conversation_id=p_conversation_id;
  if v_existing_count+(select count(*) from unnest(v_members) x(member_id)
    where not exists(select 1 from public.conversation_members cm where cm.conversation_id=p_conversation_id and cm.user_id=x.member_id))>100
  then raise exception 'В канале может быть не более 100 участников на этом этапе'; end if;

  insert into public.conversation_members(conversation_id,user_id,role)
  select p_conversation_id,member_id,'member' from unnest(v_members) requested(member_id)
  on conflict(conversation_id,user_id) do nothing;
  get diagnostics v_added=row_count;
  return v_added;
end;
$function$;
