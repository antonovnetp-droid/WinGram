-- Expand the gift allowlist for the WinGram 22-item catalog.
alter table public.wingram_gifts
  drop constraint if exists wingram_gifts_gift_code_check;

alter table public.wingram_gifts
  add constraint wingram_gifts_gift_code_check
  check (gift_code in (
    'star','heart','cake','flower','coffee','cookie','tulips','music',
    'rocket','trophy','crown','gamepad','sakura','sunglasses',
    'planet','diamond','phoenix','unicorn',
    'comet','dragon','crystal','fireworks'
  ));

create or replace function public.wingram_send_gift(target_user_id uuid, gift_code text, gift_note text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender uuid := auth.uid();
  gift_id uuid;
begin
  if sender is null then raise exception 'Войди в аккаунт.'; end if;
  if target_user_id is null or target_user_id = sender then
    raise exception 'Нельзя отправить подарок этому аккаунту.';
  end if;
  if gift_code not in (
    'star','heart','cake','flower','coffee','cookie','tulips','music',
    'rocket','trophy','crown','gamepad','sakura','sunglasses',
    'planet','diamond','phoenix','unicorn',
    'comet','dragon','crystal','fireworks'
  ) then
    raise exception 'Неизвестный подарок.';
  end if;
  if char_length(coalesce(gift_note,'')) > 120 then
    raise exception 'Подпись не должна превышать 120 символов.';
  end if;
  if not exists (
    select 1 from public.friend_requests fr
    where fr.status = 'accepted'
      and (
        (fr.sender_id = sender and fr.receiver_id = target_user_id)
        or (fr.sender_id = target_user_id and fr.receiver_id = sender)
      )
  ) then
    raise exception 'Подарки можно отправлять только друзьям.';
  end if;
  insert into public.wingram_gifts(sender_id, recipient_id, gift_code, note)
  values (sender, target_user_id, gift_code, coalesce(gift_note,''))
  returning id into gift_id;
  return gift_id;
end;
$$;

revoke all on function public.wingram_send_gift(uuid,text,text) from public, anon;
grant execute on function public.wingram_send_gift(uuid,text,text) to authenticated;
