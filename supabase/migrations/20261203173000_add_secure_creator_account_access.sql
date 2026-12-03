create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists private.creator_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.creator_accounts enable row level security;
revoke all on table private.creator_accounts from public, anon;
grant select on table private.creator_accounts to authenticated;
drop policy if exists creator_accounts_select_self on private.creator_accounts;
create policy creator_accounts_select_self
  on private.creator_accounts for select to authenticated
  using (user_id = (select auth.uid()));

insert into private.creator_accounts (user_id)
select p.id from public.profiles p where lower(p.username) = 'creator'
on conflict (user_id) do nothing;

create or replace function public.wingram_is_creator()
returns boolean language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from private.creator_accounts ca
    where ca.user_id = (select auth.uid())
  );
$$;
revoke all on function public.wingram_is_creator() from public, anon;
grant execute on function public.wingram_is_creator() to authenticated;
