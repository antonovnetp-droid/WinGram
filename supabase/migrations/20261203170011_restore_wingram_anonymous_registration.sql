create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_number text;
  attempt integer;
begin
  if new.is_anonymous then
    -- +888 is an internal WinGram account ID, not a telephone number.
    -- Allocate it on the server so clients cannot choose or impersonate IDs.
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
    insert into public.profiles (id, display_name, username, virtual_number)
    values (
      new.id,
      coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 60), ''), 'WinGram user'),
      nullif(new.raw_user_meta_data ->> 'username', ''),
      null
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
