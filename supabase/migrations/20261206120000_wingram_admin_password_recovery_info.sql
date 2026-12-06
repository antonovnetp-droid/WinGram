create or replace function private.wingram_admin_password_recovery_info_impl(p_identifier text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_role text := private.wingram_current_admin_role();
  v_identifier text := lower(regexp_replace(coalesce(trim(p_identifier), ''), '^@', ''));
  v_target_id uuid;
  v_target_username text;
begin
  if v_actor is null or v_role is null then
    raise exception 'Недостаточно прав для административной консоли.';
  end if;
  if v_identifier !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Укажи корректный @username.';
  end if;
  select p.id, p.username into v_target_id, v_target_username
    from public.profiles p where lower(p.username) = v_identifier limit 1;
  if v_target_id is null then
    raise exception 'Аккаунт с таким username не найден.';
  end if;
  insert into private.wingram_admin_audit_log(actor_id, action, target_user_id, details)
  values (v_actor, 'password_recovery_check', v_target_id,
    jsonb_build_object('username', v_target_username, 'result', 'unavailable',
      'reason', 'virtual_login_alias_is_not_deliverable'));
  return jsonb_build_object('ok', true, 'message',
    'Аккаунт найден, но сброс через e-mail сейчас невозможен: WinGram использует внутренний адрес входа, который не принимает письма. Пользователь должен войти в свой аккаунт и изменить пароль в Настройки → Аккаунт. Сброс по e-mail появится после добавления и подтверждения реального адреса восстановления.');
end;
$function$;
revoke all on function private.wingram_admin_password_recovery_info_impl(text) from public;
revoke all on function private.wingram_admin_password_recovery_info_impl(text) from anon;
grant usage on schema private to authenticated;
grant execute on function private.wingram_admin_password_recovery_info_impl(text) to authenticated;

create or replace function public.wingram_admin_password_recovery_info(p_identifier text)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.wingram_admin_password_recovery_info_impl(p_identifier);
$function$;
revoke all on function public.wingram_admin_password_recovery_info(text) from public;
revoke all on function public.wingram_admin_password_recovery_info(text) from anon;
grant execute on function public.wingram_admin_password_recovery_info(text) to authenticated;
