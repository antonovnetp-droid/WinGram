-- Keep legacy Creator admin RPCs aligned with the role table and deny anonymous execution.
create or replace function private.wingram_has_admin_access()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select
    exists (select 1 from private.creator_accounts ca where ca.user_id = (select auth.uid()))
    or exists (
      select 1 from private.wingram_admin_accounts aa
      where aa.user_id = (select auth.uid()) and aa.role in ('admin','moderator')
    );
$function$;
revoke all on function private.wingram_has_admin_access() from public, anon, authenticated;

create or replace function public.wingram_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select coalesce(private.wingram_has_admin_access(), false);
$function$;
revoke all on function public.wingram_is_admin() from public, anon;
grant execute on function public.wingram_is_admin() to authenticated;

create or replace function public.wingram_is_owner()
returns boolean language sql stable security definer set search_path = ''
as $function$
  select coalesce(private.wingram_is_owner(), false);
$function$;
revoke all on function public.wingram_is_owner() from public, anon;
grant execute on function public.wingram_is_owner() to authenticated;

create or replace function public.wingram_admin_role()
returns text language sql stable security definer set search_path = ''
as $function$
  select private.wingram_current_admin_role();
$function$;
revoke all on function public.wingram_admin_role() from public, anon;
grant execute on function public.wingram_admin_role() to authenticated;

create or replace function public.wingram_creator_list_admins()
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare result jsonb;
begin
  if auth.uid() is null or not private.wingram_is_owner() then
    raise exception 'Только Creator может просматривать список администраторов.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',aa.user_id,'role',aa.role,'display_name',p.display_name,
    'username',p.username,'virtual_number',p.virtual_number,'created_at',aa.created_at
  ) order by aa.created_at desc),'[]'::jsonb)
  into result from private.wingram_admin_accounts aa
  left join public.profiles p on p.id=aa.user_id;
  return result;
end;
$function$;
revoke all on function public.wingram_creator_list_admins() from public, anon;
grant execute on function public.wingram_creator_list_admins() to authenticated;

create or replace function public.wingram_creator_set_admin(target_user_id uuid, grant_access boolean)
returns boolean language plpgsql security definer set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.wingram_is_owner() then
    raise exception 'Только Creator может управлять доступом администраторов.';
  end if;
  if target_user_id is null or not exists(select 1 from auth.users u where u.id=target_user_id) then
    raise exception 'Пользователь не найден.';
  end if;
  if exists(select 1 from private.creator_accounts ca where ca.user_id=target_user_id) then
    raise exception 'Нельзя изменить доступ Creator.';
  end if;
  if grant_access then
    insert into private.wingram_admin_accounts(user_id,role,granted_by)
    values(target_user_id,'admin',auth.uid())
    on conflict(user_id) do update set role='admin',granted_by=excluded.granted_by;
    insert into private.wingram_admin_audit_log(actor_id,target_user_id,action,details)
    values(auth.uid(),target_user_id,'role_grant',jsonb_build_object('role','admin','source','creator_rpc'));
  else
    delete from private.wingram_admin_accounts where user_id=target_user_id;
    insert into private.wingram_admin_audit_log(actor_id,target_user_id,action,details)
    values(auth.uid(),target_user_id,'role_revoke',jsonb_build_object('source','creator_rpc'));
  end if;
  return grant_access;
end;
$function$;
revoke all on function public.wingram_creator_set_admin(uuid,boolean) from public, anon;
grant execute on function public.wingram_creator_set_admin(uuid,boolean) to authenticated;
