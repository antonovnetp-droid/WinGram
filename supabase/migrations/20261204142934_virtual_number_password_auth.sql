alter table public.profiles
  drop constraint if exists profiles_virtual_number_format;

alter table public.profiles
  add constraint profiles_virtual_number_format
  check (
    virtual_number is null
    or virtual_number ~ '^\\+[1-9][0-9]{7,14}$'
  );

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_number text;
  requested_number text;
  attempt integer;
begin
  if new.is_anonymous then
    -- Anonymous accounts retain their server-generated +888 identifier.
    for attempt in 1..100 loop
      generated_number := '+888' || lpad((floor(random() * 100000000)::bigint)::text, 8, '0');
      begin
        insert into public.profiles (id, display_name, username, virtual_number)
        values (
          new.id,
          coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), 'WinGram user'),
          null,
          generated_number
        )
        on conflict (id) do nothing;
        return new;
      exception when unique_violation then
        if attempt = 100 then
          raise exception 'Unable to allocate a unique WinGram anonymous number';
        end if;
      end;
    end loop;
  else
    requested_number := nullif(btrim(new.raw_user_meta_data ->> 'virtual_number'), '');
    insert into public.profiles (id, display_name, username, virtual_number)
    values (
      new.id,
      coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), 'WinGram user'),
      nullif(new.raw_user_meta_data ->> 'username', ''),
      requested_number
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

create table if not exists private.wingram_password_signup_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0)
);
alter table private.wingram_password_signup_limits enable row level security;
revoke all on table private.wingram_password_signup_limits from public, anon, authenticated;

create or replace function public.wingram_consume_password_signup_limit(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed boolean;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into private.wingram_password_signup_limits (ip_hash, window_started_at, attempts)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when private.wingram_password_signup_limits.window_started_at < now() - interval '1 hour' then now()
          else private.wingram_password_signup_limits.window_started_at
        end,
        attempts = case
          when private.wingram_password_signup_limits.window_started_at < now() - interval '1 hour' then 1
          else private.wingram_password_signup_limits.attempts + 1
        end;

  select attempts <= 5
    into allowed
    from private.wingram_password_signup_limits
    where ip_hash = p_ip_hash;
  return coalesce(allowed, false);
end;
$$;
revoke all on function public.wingram_consume_password_signup_limit(text) from public, anon, authenticated;
grant execute on function public.wingram_consume_password_signup_limit(text) to service_role;
