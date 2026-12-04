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
