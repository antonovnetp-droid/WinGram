alter table public.profiles
  add column if not exists verified boolean not null default false;

create or replace function public.wingram_guard_profile_verified()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if new.verified is distinct from old.verified
     and not exists (
       select 1 from private.creator_accounts ca
       where ca.user_id = (select auth.uid())
     ) then
    raise exception 'Только Creator может менять статус подтверждения.';
  end if;
  return new;
end;
$$;

drop trigger if exists wingram_guard_profile_verified on public.profiles;
create trigger wingram_guard_profile_verified
before update of verified on public.profiles
for each row execute function public.wingram_guard_profile_verified();

create or replace function public.wingram_creator_set_verified(target_user_id uuid, make_verified boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.creator_accounts ca where ca.user_id = auth.uid()
  ) then raise exception 'Недостаточно прав Creator.'; end if;
  update public.profiles set verified = make_verified where id = target_user_id;
  if not found then raise exception 'Пользователь не найден.'; end if;
  return make_verified;
end;
$$;
revoke all on function public.wingram_creator_set_verified(uuid,boolean) from public, anon;
grant execute on function public.wingram_creator_set_verified(uuid,boolean) to authenticated;

create or replace function public.wingram_creator_stats()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from private.creator_accounts ca where ca.user_id = auth.uid()
  ) then raise exception 'Недостаточно прав Creator.'; end if;
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'verified', (select count(*) from public.profiles where verified),
    'anonymous', (select count(*) from auth.users where is_anonymous)
  ) into result;
  return result;
end;
$$;
revoke all on function public.wingram_creator_stats() from public, anon;
grant execute on function public.wingram_creator_stats() to authenticated;
