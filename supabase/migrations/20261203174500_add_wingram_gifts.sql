create table if not exists public.wingram_gifts (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  gift_code text not null check (gift_code in ('star','heart','cake','rocket','trophy','flower','planet','diamond')),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  constraint wingram_gifts_not_self check (sender_id <> recipient_id)
);
create index if not exists wingram_gifts_recipient_created_idx on public.wingram_gifts (recipient_id, created_at desc);
create index if not exists wingram_gifts_sender_created_idx on public.wingram_gifts (sender_id, created_at desc);
alter table public.wingram_gifts enable row level security;
revoke all on table public.wingram_gifts from public, anon, authenticated;
grant select on table public.wingram_gifts to authenticated;
drop policy if exists wingram_gifts_participant_read on public.wingram_gifts;
create policy wingram_gifts_participant_read on public.wingram_gifts
  for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

create or replace function public.wingram_send_gift(target_user_id uuid, gift_code text, gift_note text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare sender uuid := auth.uid(); gift_id uuid;
begin
  if sender is null then raise exception 'Войди в аккаунт.'; end if;
  if target_user_id is null or target_user_id = sender then raise exception 'Нельзя отправить подарок этому аккаунту.'; end if;
  if gift_code not in ('star','heart','cake','rocket','trophy','flower','planet','diamond') then raise exception 'Неизвестный подарок.'; end if;
  if char_length(coalesce(gift_note,'')) > 120 then raise exception 'Подпись не должна превышать 120 символов.'; end if;
  if not exists (select 1 from public.friend_requests fr where fr.status = 'accepted'
    and ((fr.sender_id = sender and fr.receiver_id = target_user_id) or (fr.sender_id = target_user_id and fr.receiver_id = sender))) then
    raise exception 'Подарки можно отправлять только друзьям.';
  end if;
  insert into public.wingram_gifts(sender_id, recipient_id, gift_code, note)
  values (sender, target_user_id, gift_code, coalesce(gift_note,'')) returning id into gift_id;
  return gift_id;
end;
$$;
revoke all on function public.wingram_send_gift(uuid,text,text) from public, anon;
grant execute on function public.wingram_send_gift(uuid,text,text) to authenticated;
