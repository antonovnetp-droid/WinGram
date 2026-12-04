create or replace function private.wingram_update_group_details(p_conversation_id uuid,p_title text,p_description text,p_avatar_path text default null)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(v_title)<1 or char_length(v_title)>80 then raise exception 'Название группы должно содержать от 1 до 80 символов'; end if;
  if v_description is not null and char_length(v_description)>500 then raise exception 'Описание группы должно быть не длиннее 500 символов'; end if;
  if not exists(select 1 from public.conversations c where c.id=p_conversation_id and c.kind='group') then raise exception 'Группа не найдена'; end if;
  if not private.wingram_has_admin_role(p_conversation_id) then raise exception 'Недостаточно прав администратора группы'; end if;
  if p_avatar_path is not null then
    if p_avatar_path !~ ('^'||p_conversation_id::text||'/[0-9a-fA-F-]{36}/[A-Za-z0-9._-]+$') then raise exception 'Недопустимый путь аватара группы'; end if;
    if not exists(select 1 from storage.objects where bucket_id='wingram-group-avatars' and name=p_avatar_path) then raise exception 'Файл аватара группы не найден'; end if;
  end if;
  update public.conversations set title=v_title,description=v_description,avatar_path=p_avatar_path,updated_at=now() where id=p_conversation_id;
  return true;
end;
$function$;
revoke all on function private.wingram_update_group_details(uuid,text,text,text) from public, anon;
grant execute on function private.wingram_update_group_details(uuid,text,text,text) to authenticated;
