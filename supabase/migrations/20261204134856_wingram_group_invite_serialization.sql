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
