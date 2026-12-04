drop policy if exists "Creator adds initial members" on public.conversation_members;
drop policy if exists "Owners manage members" on public.conversation_members;
drop policy if exists "Authenticated users create conversations" on public.conversations;
drop policy if exists "Owners and admins update conversations" on public.conversations;

revoke insert, update, delete on table public.conversation_members from anon, authenticated;
revoke insert, update, delete on table public.conversations from anon, authenticated;
grant select on table public.conversation_members to authenticated;
grant select on table public.conversations to authenticated;
