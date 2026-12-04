-- Resolve the effective global WinGram role from trusted private tables.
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
  select coalesce(private.wingram_has_admin_access(), false);
$function$;
revoke all on function public.wingram_is_admin() from public, anon;
grant execute on function public.wingram_is_admin() to authenticated;
