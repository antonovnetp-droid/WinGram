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
  perform 1 from public.conversations c where c.id=p_conversation_id and c.kind='group' for update;
  if not found then raise exception 'Группа не найдена'; end if;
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

create or replace function private.wingram_join_group_by_invite(p_token text)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_invite private.wingram_group_invites%rowtype;
  v_count integer;
  v_hash text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Ссылка приглашения недействительна'; end if;
  v_hash := encode(extensions.digest(p_token,'sha256'),'hex');
  select * into v_invite from private.wingram_group_invites where token_hash=v_hash;
  if not found then raise exception 'Ссылка приглашения недействительна или истекла'; end if;
  perform 1 from public.conversations c where c.id=v_invite.conversation_id and c.kind='group' for update;
  if not found then raise exception 'Группа больше не существует'; end if;
  select * into v_invite from private.wingram_group_invites where id=v_invite.id and token_hash=v_hash for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at<=now() or (v_invite.max_uses is not null and v_invite.uses_count>=v_invite.max_uses) then
    raise exception 'Ссылка приглашения недействительна или истекла';
  end if;
  if exists(select 1 from public.conversation_members where conversation_id=v_invite.conversation_id and user_id=v_user_id) then return v_invite.conversation_id; end if;
  select count(*) into v_count from public.conversation_members where conversation_id=v_invite.conversation_id;
  if v_count>=100 then raise exception 'В группе достигнут лимит в 100 участников'; end if;
  insert into public.conversation_members(conversation_id,user_id,role) values(v_invite.conversation_id,v_user_id,'member');
  update private.wingram_group_invites set uses_count=uses_count+1 where id=v_invite.id;
  return v_invite.conversation_id;
end;
$function$;

revoke all on function private.wingram_add_group_members(uuid,uuid[]) from public, anon;
revoke all on function private.wingram_join_group_by_invite(text) from public, anon;
grant execute on function private.wingram_add_group_members(uuid,uuid[]) to authenticated;
grant execute on function private.wingram_join_group_by_invite(text) to authenticated;
