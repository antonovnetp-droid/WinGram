create or replace function public.wingram_admin_can_create_account(actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select actor_id is not null and (
    exists (
      select 1 from private.creator_accounts ca where ca.user_id = actor_id
    )
    or exists (
      select 1 from private.wingram_admin_accounts aa
      where aa.user_id = actor_id and aa.role = 'admin'
    )
  );
$function$;

revoke all on function public.wingram_admin_can_create_account(uuid) from public, anon, authenticated;
grant execute on function public.wingram_admin_can_create_account(uuid) to service_role;
