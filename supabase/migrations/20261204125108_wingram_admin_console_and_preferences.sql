-- WinGram global admin console and per-account interface preferences.
-- The Creator role is backed by private.creator_accounts and cannot be granted from the client.

create table if not exists private.wingram_admin_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','moderator')),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table private.wingram_admin_accounts enable row level security;
revoke all on table private.wingram_admin_accounts from public, anon, authenticated;

create table if not exists private.wingram_admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table private.wingram_admin_audit_log enable row level security;
revoke all on table private.wingram_admin_audit_log from public, anon, authenticated;

create table if not exists private.wingram_user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now()
);
alter table private.wingram_user_preferences enable row level security;
revoke all on table private.wingram_user_preferences from public, anon, authenticated;

create or replace function private.wingram_current_admin_role()
returns text language sql stable security definer set search_path = ''
as $function$
  select case
    when exists (select 1 from private.creator_accounts ca where ca.user_id = (select auth.uid())) then 'creator'
    else (select aa.role from private.wingram_admin_accounts aa where aa.user_id = (select auth.uid()))
  end;
$function$;
revoke all on function private.wingram_current_admin_role() from public, anon, authenticated;

create or replace function public.wingram_admin_role()
returns text language sql stable security definer set search_path = ''
as $function$
  select private.wingram_current_admin_role();
$function$;
revoke all on function public.wingram_admin_role() from public, anon;
grant execute on function public.wingram_admin_role() to authenticated;

create or replace function public.wingram_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select private.wingram_current_admin_role() is not null;
$function$;
revoke all on function public.wingram_is_admin() from public, anon;
grant execute on function public.wingram_is_admin() to authenticated;

create or replace function public.wingram_admin_command(p_command text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_role text := private.wingram_current_admin_role();
  v_parts text[];
  v_cmd text;
  v_identifier text;
  v_target_role text;
  v_target_id uuid;
  v_target_name text;
  v_target_username text;
  v_verified boolean;
  v_data jsonb;
begin
  if v_actor is null or v_role is null then raise exception 'Недостаточно прав для административной консоли.'; end if;
  if p_command is null or char_length(trim(p_command)) = 0 or char_length(p_command) > 300 then
    raise exception 'Команда пустая или слишком длинная (максимум 300 символов).';
  end if;
  v_parts := regexp_split_to_array(trim(p_command), '\s+');
  v_cmd := lower(v_parts[1]);

  if v_cmd in ('/help','help') then
    return jsonb_build_object('ok',true,'message',
      E'Доступные команды:\n/help — справка\n/stats — статистика\n/users [поиск] — список аккаунтов\n/verify @username — выдать галочку\n/unverify @username — снять галочку\n/roles — список администраторов\n/role grant @username admin|moderator — выдать роль (только Creator)\n/role revoke @username — отозвать роль (только Creator)\n/audit — последние действия');
  elsif v_cmd = '/stats' then
    select jsonb_build_object(
      'users',(select count(*) from public.profiles),
      'verified',(select count(*) from public.profiles where verified),
      'anonymous',(select count(*) from auth.users where is_anonymous),
      'administrators',(select count(*) from private.wingram_admin_accounts)
    ) into v_data;
    return jsonb_build_object('ok',true,'message','Статистика WinGram','data',v_data);
  elsif v_cmd = '/users' then
    v_identifier := nullif(regexp_replace(coalesce(v_parts[2],''), '^@', ''), '');
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',q.id,'username',q.username,'display_name',q.display_name,
      'virtual_number',q.virtual_number,'verified',q.verified,'created_at',q.created_at
    ) order by q.created_at desc),'[]'::jsonb)
    into v_data
    from (
      select p.id,p.username,p.display_name,p.virtual_number,p.verified,p.created_at
      from public.profiles p
      where v_identifier is null
         or lower(coalesce(p.username,'')) like lower(v_identifier) || '%'
         or p.virtual_number like v_identifier || '%'
      order by p.created_at desc limit 30
    ) q;
    return jsonb_build_object('ok',true,'message','Найденные аккаунты','data',v_data);
  elsif v_cmd in ('/verify','/unverify') then
    v_identifier := nullif(regexp_replace(coalesce(v_parts[2],''), '^@', ''), '');
    if v_identifier is null then raise exception 'Укажи @username или номер +888.'; end if;
    select p.id,p.display_name,p.username into v_target_id,v_target_name,v_target_username
    from public.profiles p
    where lower(coalesce(p.username,'')) = lower(v_identifier) or p.virtual_number = v_identifier or p.id::text = v_identifier
    limit 1;
    if v_target_id is null then raise exception 'Аккаунт не найден.'; end if;
    v_verified := (v_cmd = '/verify');
    update public.profiles set verified = v_verified where id = v_target_id;
    insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
    values (v_actor,v_cmd,v_target_id,jsonb_build_object('username',v_target_username,'verified',v_verified));
    return jsonb_build_object('ok',true,'message',case when v_verified then 'Галочка выдана.' else 'Галочка снята.' end,
      'data',jsonb_build_object('id',v_target_id,'username',v_target_username,'display_name',v_target_name,'verified',v_verified));
  elsif v_cmd = '/role' then
    if v_role <> 'creator' then raise exception 'Выдавать и отзывать роли может только Creator.'; end if;
    if lower(coalesce(v_parts[2],'')) not in ('grant','revoke') then
      raise exception 'Формат: /role grant @username admin|moderator или /role revoke @username.';
    end if;
    v_identifier := nullif(regexp_replace(coalesce(v_parts[3],''), '^@', ''), '');
    if v_identifier is null then raise exception 'Укажи @username или номер +888.'; end if;
    select p.id,p.display_name,p.username into v_target_id,v_target_name,v_target_username
    from public.profiles p
    where lower(coalesce(p.username,'')) = lower(v_identifier) or p.virtual_number = v_identifier or p.id::text = v_identifier
    limit 1;
    if v_target_id is null then raise exception 'Аккаунт не найден.'; end if;
    if exists (select 1 from private.creator_accounts ca where ca.user_id = v_target_id) then
      raise exception 'У Creator уже есть полный доступ; его роль нельзя менять этой командой.';
    end if;
    if lower(v_parts[2]) = 'grant' then
      v_target_role := lower(coalesce(v_parts[4],''));
      if v_target_role not in ('admin','moderator') then raise exception 'Роль должна быть admin или moderator.'; end if;
      insert into private.wingram_admin_accounts(user_id,role,granted_by)
      values (v_target_id,v_target_role,v_actor)
      on conflict (user_id) do update set role = excluded.role, granted_by = excluded.granted_by;
      insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
      values (v_actor,'role_grant',v_target_id,jsonb_build_object('role',v_target_role,'username',v_target_username));
      return jsonb_build_object('ok',true,'message','Роль '||v_target_role||' выдана аккаунту '||coalesce('@'||v_target_username,v_target_name)||'.');
    else
      delete from private.wingram_admin_accounts where user_id = v_target_id returning role into v_target_role;
      if v_target_role is null then raise exception 'У аккаунта нет отдельной административной роли.'; end if;
      insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
      values (v_actor,'role_revoke',v_target_id,jsonb_build_object('previous_role',v_target_role,'username',v_target_username));
      return jsonb_build_object('ok',true,'message','Роль '||v_target_role||' отозвана у аккаунта '||coalesce('@'||v_target_username,v_target_name)||'.');
    end if;
  elsif v_cmd = '/roles' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id',aa.user_id,'role',aa.role,'username',p.username,'display_name',p.display_name,'created_at',aa.created_at
    ) order by aa.created_at desc),'[]'::jsonb) into v_data
    from private.wingram_admin_accounts aa left join public.profiles p on p.id=aa.user_id;
    return jsonb_build_object('ok',true,'message','Административные роли','data',v_data);
  elsif v_cmd = '/audit' then
    if v_role not in ('creator','admin') then raise exception 'Журнал доступен Creator и Admin.'; end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'action',a.action,'actor',coalesce(ap.username,ap.display_name,'аккаунт'),
      'target',coalesce(tp.username,tp.display_name,'удалённый аккаунт'),
      'details',a.details,'created_at',a.created_at
    ) order by a.created_at desc),'[]'::jsonb) into v_data
    from (select * from private.wingram_admin_audit_log order by created_at desc limit 25) a
    left join public.profiles ap on ap.id=a.actor_id
    left join public.profiles tp on tp.id=a.target_user_id;
    return jsonb_build_object('ok',true,'message','Последние административные действия','data',v_data);
  else
    raise exception 'Неизвестная команда. Введи /help.';
  end if;
end;
$function$;
revoke all on function public.wingram_admin_command(text) from public, anon;
grant execute on function public.wingram_admin_command(text) to authenticated;

create or replace function public.wingram_get_preferences()
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
declare v_settings jsonb;
begin
  if auth.uid() is null then raise exception 'Требуется вход.'; end if;
  select settings into v_settings from private.wingram_user_preferences where user_id = auth.uid();
  return coalesce(v_settings,jsonb_build_object('theme','night','fontSize',15,'compact',false,'enterSend',true,'accentColor',null,'chatBackground',null));
end;
$function$;
revoke all on function public.wingram_get_preferences() from public, anon;
grant execute on function public.wingram_get_preferences() to authenticated;

create or replace function public.wingram_save_preferences(p_settings jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_theme text;
  v_font_size integer;
  v_compact boolean;
  v_enter_send boolean;
  v_accent text;
  v_chat_bg text;
  v_clean jsonb;
begin
  if auth.uid() is null then raise exception 'Требуется вход.'; end if;
  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then raise exception 'Неверный формат настроек.'; end if;
  if exists (
    select 1 from jsonb_object_keys(p_settings) as keys(key)
    where key not in ('theme','fontSize','compact','enterSend','accentColor','chatBackground')
  ) then raise exception 'Переданы неизвестные параметры настроек.'; end if;
  v_theme := coalesce(p_settings->>'theme','night');
  if v_theme not in ('night','darkblue','day','arctic','bluebubbles') then raise exception 'Неизвестная тема.'; end if;
  v_font_size := coalesce((p_settings->>'fontSize')::integer,15);
  if v_font_size < 13 or v_font_size > 19 then raise exception 'Размер текста должен быть от 13 до 19.'; end if;
  v_compact := coalesce((p_settings->>'compact')::boolean,false);
  v_enter_send := coalesce((p_settings->>'enterSend')::boolean,true);
  v_accent := nullif(p_settings->>'accentColor','');
  v_chat_bg := nullif(p_settings->>'chatBackground','');
  if v_accent is not null and v_accent !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Неверный цвет акцента.'; end if;
  if v_chat_bg is not null and v_chat_bg !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Неверный цвет фона.'; end if;
  v_clean := jsonb_build_object('theme',v_theme,'fontSize',v_font_size,'compact',v_compact,
    'enterSend',v_enter_send,'accentColor',v_accent,'chatBackground',v_chat_bg);
  insert into private.wingram_user_preferences(user_id,settings,updated_at)
  values (auth.uid(),v_clean,now())
  on conflict (user_id) do update set settings=excluded.settings,updated_at=now();
  return v_clean;
end;
$function$;
revoke all on function public.wingram_save_preferences(jsonb) from public, anon;
grant execute on function public.wingram_save_preferences(jsonb) to authenticated;
