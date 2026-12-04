-- Expand the safe, server-side WinGram admin command set.
create or replace function public.wingram_admin_command(p_command text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_role text := private.wingram_current_admin_role();
  v_parts text[];
  v_cmd text;
  v_identifier text;
  v_operation text;
  v_target_role text;
  v_target_id uuid;
  v_target_name text;
  v_target_username text;
  v_verified boolean;
  v_data jsonb;
  v_amount numeric;
  v_current_stars bigint;
  v_current_ton numeric(24,9);
  v_next_stars bigint;
  v_next_ton numeric(24,9);
  v_note text;
begin
  if v_actor is null or v_role is null then
    raise exception 'Недостаточно прав для административной консоли.';
  end if;
  if p_command is null or char_length(trim(p_command)) = 0 or char_length(p_command) > 300 then
    raise exception 'Команда пустая или слишком длинная (максимум 300 символов).';
  end if;
  v_parts := regexp_split_to_array(trim(p_command), '\s+');
  v_cmd := lower(v_parts[1]);

  if v_cmd in ('/help','help') then
    return jsonb_build_object('ok',true,'message',
      E'Доступные команды:\n/help — справка\n/stats — статистика\n/users [поиск] — список аккаунтов\n/user <аккаунт> — карточка пользователя\n/verify <аккаунт> — выдать галочку\n/unverify <аккаунт> — снять галочку\n/balance <аккаунт> — демо-баланс\n/support — статистика обращений\n/roles — список администраторов\n/role grant <аккаунт> admin|moderator — выдать роль (только Creator)\n/role revoke <аккаунт> — отозвать роль (только Creator)\n/stars grant|deduct <аккаунт> <сумма> [причина] — демо Stars (только Creator)\n/ton grant|deduct <аккаунт> <сумма> [причина] — TON DEMO (только Creator)\n/audit — последние действия');
  elsif v_cmd = '/stats' then
    select jsonb_build_object(
      'users',(select count(*) from public.profiles),
      'verified',(select count(*) from public.profiles where verified),
      'anonymous',(select count(*) from auth.users where is_anonymous),
      'admins',(select count(*) from private.wingram_admin_accounts where role='admin'),
      'moderators',(select count(*) from private.wingram_admin_accounts where role='moderator')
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
      order by p.created_at desc
      limit 30
    ) q;
    return jsonb_build_object('ok',true,'message','Найденные аккаунты','data',v_data);

  elsif v_cmd in ('/user','/verify','/unverify','/balance') then
    v_identifier := nullif(regexp_replace(coalesce(v_parts[2],''), '^@', ''), '');
    if v_identifier is null then raise exception 'Укажи @username или номер +888.'; end if;
    v_target_id := null;
    if v_identifier ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select p.id,p.display_name,p.username into v_target_id,v_target_name,v_target_username
      from public.profiles p where p.id = v_identifier::uuid;
    else
      select p.id,p.display_name,p.username into v_target_id,v_target_name,v_target_username
      from public.profiles p
      where lower(coalesce(p.username,'')) = lower(v_identifier) or p.virtual_number = v_identifier
      limit 1;
    end if;
    if v_target_id is null then raise exception 'Аккаунт не найден.'; end if;

    if v_cmd = '/user' then
      select jsonb_build_object(
        'id',p.id,'username',p.username,'display_name',p.display_name,
        'virtual_number',p.virtual_number,'verified',p.verified,'created_at',p.created_at
      ) into v_data from public.profiles p where p.id=v_target_id;
      return jsonb_build_object('ok',true,'message','Карточка аккаунта','data',v_data);
    elsif v_cmd = '/balance' then
      select jsonb_build_object('stars',coalesce(b.stars,0),'ton',coalesce(b.ton,0))
      into v_data from (select 1) seed
      left join public.wingram_demo_balances b on b.user_id=v_target_id;
      return jsonb_build_object('ok',true,'message','Демо-баланс аккаунта','data',v_data);
    else
      v_verified := (v_cmd = '/verify');
      update public.profiles set verified = v_verified where id = v_target_id;
      insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
      values (v_actor,v_cmd,v_target_id,jsonb_build_object('username',v_target_username,'verified',v_verified));
      return jsonb_build_object('ok',true,'message',
        case when v_verified then 'Галочка выдана.' else 'Галочка снята.' end,
        'data',jsonb_build_object('id',v_target_id,'username',v_target_username,'display_name',v_target_name,'verified',v_verified));
    end if;

  elsif v_cmd = '/support' then
    select jsonb_build_object(
      'total',count(*),
      'open',count(*) filter (where status='open'),
      'closed',count(*) filter (where status='closed')
    ) into v_data from public.support_threads;
    return jsonb_build_object('ok',true,'message','Статистика обращений поддержки','data',v_data);

  elsif v_cmd in ('/stars','/ton') then
    if v_role <> 'creator' then raise exception 'Выдавать и списывать демо-балансы может только Creator.'; end if;
    v_operation := lower(coalesce(v_parts[2],''));
    if v_operation not in ('grant','deduct') then
      raise exception 'Формат: /stars|/ton grant|deduct <аккаунт> <сумма> [причина].';
    end if;
    v_identifier := nullif(regexp_replace(coalesce(v_parts[3],''), '^@', ''), '');
    if v_identifier is null then raise exception 'Укажи @username или номер +888.'; end if;
    v_target_id := null;
    if v_identifier ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select p.id into v_target_id from public.profiles p where p.id=v_identifier::uuid;
    else
      select p.id into v_target_id from public.profiles p
      where lower(coalesce(p.username,''))=lower(v_identifier) or p.virtual_number=v_identifier limit 1;
    end if;
    if v_target_id is null then raise exception 'Аккаунт не найден.'; end if;
    if coalesce(v_parts[4],'') !~ '^[0-9]+([.][0-9]{1,9})?$' then
      raise exception 'Укажи корректную положительную сумму.';
    end if;
    v_amount := v_parts[4]::numeric;
    if v_amount <= 0 or v_amount > 1000000 then raise exception 'Сумма должна быть больше 0 и не больше 1 000 000.'; end if;
    if v_cmd='/stars' and v_amount<>trunc(v_amount) then raise exception 'Stars должны быть целым числом.'; end if;
    v_note := left(array_to_string(v_parts[5:array_length(v_parts,1)],' '),160);
    insert into public.wingram_demo_balances(user_id) values(v_target_id) on conflict(user_id) do nothing;
    select stars,ton into v_current_stars,v_current_ton
      from public.wingram_demo_balances where user_id=v_target_id for update;
    if v_cmd='/stars' then
      v_next_stars := v_current_stars + case when v_operation='grant' then v_amount::bigint else -v_amount::bigint end;
      if v_next_stars<0 or v_next_stars>1000000000 then raise exception 'Недостаточно Stars или превышен лимит.'; end if;
      update public.wingram_demo_balances set stars=v_next_stars,updated_at=now() where user_id=v_target_id;
      insert into private.wingram_demo_balance_ledger(actor_id,user_id,currency,operation,amount,balance_after,note)
      values(v_actor,v_target_id,'stars',v_operation,v_amount,v_next_stars,coalesce(v_note,''));
      v_data:=jsonb_build_object('stars',v_next_stars,'ton',v_current_ton);
    else
      v_next_ton := v_current_ton + case when v_operation='grant' then v_amount else -v_amount end;
      if v_next_ton<0 or v_next_ton>1000000 then raise exception 'Недостаточно TON DEMO или превышен лимит.'; end if;
      update public.wingram_demo_balances set ton=v_next_ton,updated_at=now() where user_id=v_target_id;
      insert into private.wingram_demo_balance_ledger(actor_id,user_id,currency,operation,amount,balance_after,note)
      values(v_actor,v_target_id,'ton',v_operation,v_amount,v_next_ton,coalesce(v_note,''));
      v_data:=jsonb_build_object('stars',v_current_stars,'ton',v_next_ton);
    end if;
    insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
    values(v_actor,v_cmd||'_'||v_operation,v_target_id,jsonb_build_object('amount',v_amount,'note',coalesce(v_note,'')));
    return jsonb_build_object('ok',true,'message','Демо-баланс обновлён.','data',v_data);

  elsif v_cmd = '/role' then
    if v_role <> 'creator' then raise exception 'Выдавать и отзывать роли может только Creator.'; end if;
    if lower(coalesce(v_parts[2],'')) not in ('grant','revoke') then
      raise exception 'Формат: /role grant <аккаунт> admin|moderator или /role revoke <аккаунт>.';
    end if;
    v_identifier := nullif(regexp_replace(coalesce(v_parts[3],''), '^@', ''), '');
    if v_identifier is null then raise exception 'Укажи @username или номер +888.'; end if;
    v_target_id := null;
    if v_identifier ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select p.id,p.display_name,p.username into v_target_id,v_target_name,v_target_username
      from public.profiles p where p.id=v_identifier::uuid;
    else
      select p.id,p.display_name,p.username into v_target_id,v_target_name,v_target_username
      from public.profiles p
      where lower(coalesce(p.username,''))=lower(v_identifier) or p.virtual_number=v_identifier limit 1;
    end if;
    if v_target_id is null then raise exception 'Аккаунт не найден.'; end if;
    if exists(select 1 from private.creator_accounts ca where ca.user_id=v_target_id) then
      raise exception 'Нельзя менять роль владельца.';
    end if;
    if lower(v_parts[2])='grant' then
      v_target_role:=lower(coalesce(v_parts[4],''));
      if v_target_role not in ('admin','moderator') then raise exception 'Роль должна быть admin или moderator.'; end if;
      insert into private.wingram_admin_accounts(user_id,role,granted_by)
      values(v_target_id,v_target_role,v_actor)
      on conflict(user_id) do update set role=excluded.role,granted_by=excluded.granted_by;
      insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
      values(v_actor,'role_grant',v_target_id,jsonb_build_object('role',v_target_role,'username',v_target_username));
      return jsonb_build_object('ok',true,'message','Роль '||v_target_role||' выдана аккаунту '||coalesce('@'||v_target_username,v_target_name)||'.');
    else
      delete from private.wingram_admin_accounts where user_id=v_target_id returning role into v_target_role;
      if v_target_role is null then raise exception 'У аккаунта нет отдельной административной роли.'; end if;
      insert into private.wingram_admin_audit_log(actor_id,action,target_user_id,details)
      values(v_actor,'role_revoke',v_target_id,jsonb_build_object('previous_role',v_target_role,'username',v_target_username));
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
revoke all on function public.wingram_admin_command(text) from public;
grant execute on function public.wingram_admin_command(text) to authenticated;

-- The private support inbox remains Creator-only; Admin command /support exposes counts only.
create or replace function private.wingram_support_is_creator()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1 from private.creator_accounts ca
    where ca.user_id = (select auth.uid())
  );
$function$;
revoke all on function private.wingram_support_is_creator() from public;
grant execute on function private.wingram_support_is_creator() to authenticated;

-- Keep sensitive Creator-only balance/verification RPCs owner-only. Admin moderation
-- is performed through wingram_admin_command, which checks the caller's role.
do $migration$
declare
  fn regprocedure;
  definition text;
begin
  foreach fn in array array[
    'public.wingram_creator_stats()'::regprocedure,
    'public.wingram_creator_set_verified(uuid,boolean)'::regprocedure,
    'public.wingram_creator_get_demo_balance(uuid)'::regprocedure,
    'public.wingram_creator_adjust_demo_balance(uuid,text,numeric,text,text)'::regprocedure
  ] loop
    definition := pg_get_functiondef(fn);
    definition := replace(definition, 'private.wingram_has_admin_access()', 'private.wingram_is_owner()');
    execute definition;
  end loop;
end
$migration$;

notify pgrst, 'reload schema';
