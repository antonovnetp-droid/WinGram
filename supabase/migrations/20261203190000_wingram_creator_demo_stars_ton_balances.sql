create table if not exists public.wingram_demo_balances (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stars bigint not null default 0 check (stars >= 0 and stars <= 1000000000),
 ton numeric(24,9) not null default 0 check (ton >= 0 and ton <= 1000000),
 updated_at timestamptz not null default now()
);
alter table public.wingram_demo_balances enable row level security;
revoke all on public.wingram_demo_balances from anon, authenticated;
grant select on public.wingram_demo_balances to authenticated;
drop policy if exists "Users can read own demo balance" on public.wingram_demo_balances;
create policy "Users can read own demo balance" on public.wingram_demo_balances for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists private.wingram_demo_balance_ledger (
 id bigint generated always as identity primary key,
 actor_id uuid not null references auth.users(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 currency text not null check (currency in ('stars','ton')),
 operation text not null check (operation in ('grant','deduct')),
 amount numeric(24,9) not null check (amount > 0),
 balance_after numeric(24,9) not null check (balance_after >= 0),
 note text not null default '',
 created_at timestamptz not null default now()
);
create index if not exists wingram_demo_balance_ledger_user_created_idx on private.wingram_demo_balance_ledger(user_id, created_at desc);
alter table private.wingram_demo_balance_ledger enable row level security;
revoke all on private.wingram_demo_balance_ledger from public, anon, authenticated;

create or replace function public.wingram_creator_adjust_demo_balance(target_user_id uuid,currency text,amount numeric,operation text,note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare current_stars bigint; current_ton numeric(24,9); next_stars bigint; next_ton numeric(24,9); clean_note text := left(coalesce(note,''),160);
begin
 if auth.uid() is null or not exists(select 1 from private.creator_accounts ca where ca.user_id=auth.uid()) then raise exception 'Недостаточно прав Creator.'; end if;
 if target_user_id is null or not exists(select 1 from auth.users u where u.id=target_user_id) then raise exception 'Пользователь не найден.'; end if;
 if currency not in ('stars','ton') then raise exception 'Неизвестный тип баланса.'; end if;
 if operation not in ('grant','deduct') then raise exception 'Недопустимая операция.'; end if;
 if amount is null or amount<=0 or amount>1000000 then raise exception 'Сумма должна быть больше 0 и не больше 1 000 000.'; end if;
 if currency='stars' and amount<>trunc(amount) then raise exception 'Количество Stars должно быть целым числом.'; end if;
 if currency='ton' and amount<>round(amount,9) then raise exception 'Для TON DEMO допускается не более 9 знаков после запятой.'; end if;
 insert into public.wingram_demo_balances(user_id) values(target_user_id) on conflict(user_id) do nothing;
 select stars,ton into current_stars,current_ton from public.wingram_demo_balances where user_id=target_user_id for update;
 if currency='stars' then
  next_stars:=current_stars+(case when operation='grant' then amount::bigint else -amount::bigint end);
  if next_stars<0 or next_stars>1000000000 then raise exception 'Недостаточно Stars или превышен лимит.'; end if;
  update public.wingram_demo_balances set stars=next_stars,updated_at=now() where user_id=target_user_id;
  insert into private.wingram_demo_balance_ledger(actor_id,user_id,currency,operation,amount,balance_after,note) values(auth.uid(),target_user_id,currency,operation,amount,next_stars,clean_note);
  return jsonb_build_object('user_id',target_user_id,'stars',next_stars,'ton',current_ton);
 else
  next_ton:=current_ton+(case when operation='grant' then amount else -amount end);
  if next_ton<0 or next_ton>1000000 then raise exception 'Недостаточно TON DEMO или превышен лимит.'; end if;
  update public.wingram_demo_balances set ton=next_ton,updated_at=now() where user_id=target_user_id;
  insert into private.wingram_demo_balance_ledger(actor_id,user_id,currency,operation,amount,balance_after,note) values(auth.uid(),target_user_id,currency,operation,amount,next_ton,clean_note);
  return jsonb_build_object('user_id',target_user_id,'stars',current_stars,'ton',next_ton);
 end if;
end; $$;
revoke all on function public.wingram_creator_adjust_demo_balance(uuid,text,numeric,text,text) from public,anon;
grant execute on function public.wingram_creator_adjust_demo_balance(uuid,text,numeric,text,text) to authenticated;

create or replace function public.wingram_creator_get_demo_balance(target_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from private.creator_accounts ca where ca.user_id=auth.uid()) then raise exception 'Недостаточно прав Creator.'; end if;
 if not exists(select 1 from auth.users u where u.id=target_user_id) then raise exception 'Пользователь не найден.'; end if;
 insert into public.wingram_demo_balances(user_id) values(target_user_id) on conflict(user_id) do nothing;
 select jsonb_build_object('stars',b.stars,'ton',b.ton,'history',coalesce((
  select jsonb_agg(jsonb_build_object('currency',l.currency,'operation',l.operation,'amount',l.amount,'balance_after',l.balance_after,'note',l.note,'created_at',l.created_at) order by l.created_at desc)
  from (select * from private.wingram_demo_balance_ledger where user_id=target_user_id order by created_at desc limit 20) l
 ),'[]'::jsonb)) into result from public.wingram_demo_balances b where b.user_id=target_user_id;
 return result;
end; $$;
revoke all on function public.wingram_creator_get_demo_balance(uuid) from public,anon;
grant execute on function public.wingram_creator_get_demo_balance(uuid) to authenticated;

create or replace function public.wingram_get_my_demo_balance()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); result jsonb;
begin
 if uid is null then raise exception 'Сначала войди в аккаунт.'; end if;
 insert into public.wingram_demo_balances(user_id) values(uid) on conflict(user_id) do nothing;
 select jsonb_build_object('stars',b.stars,'ton',b.ton,'history',coalesce((
  select jsonb_agg(jsonb_build_object('currency',l.currency,'operation',l.operation,'amount',l.amount,'balance_after',l.balance_after,'note',l.note,'created_at',l.created_at) order by l.created_at desc)
  from (select * from private.wingram_demo_balance_ledger where user_id=uid order by created_at desc limit 20) l
 ),'[]'::jsonb)) into result from public.wingram_demo_balances b where b.user_id=uid;
 return result;
end; $$;
revoke all on function public.wingram_get_my_demo_balance() from public,anon;
grant execute on function public.wingram_get_my_demo_balance() to authenticated;