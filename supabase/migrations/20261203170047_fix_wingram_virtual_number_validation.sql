alter table public.profiles
  drop constraint if exists profiles_virtual_number_format;

alter table public.profiles
  add constraint profiles_virtual_number_format
  check (
    virtual_number is null
    or virtual_number ~ '^\+888[0-9]{6,10}$'
  );
