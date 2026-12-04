create index if not exists wingram_group_invites_created_by_idx
  on private.wingram_group_invites(created_by);

create or replace function public.list_conversation_previews(p_conversation_ids uuid[])
returns table(id uuid,conversation_id uuid,sender_id uuid,body text,created_at timestamptz,edited_at timestamptz)
language sql stable security invoker set search_path to ''
as $function$
  select distinct on (m.conversation_id)
    m.id,m.conversation_id,m.sender_id,m.body,m.created_at,m.edited_at
  from public.messages m
  where m.conversation_id=any(coalesce(p_conversation_ids,'{}'::uuid[]))
  order by m.conversation_id,m.created_at desc,m.id desc;
$function$;
revoke all on function public.list_conversation_previews(uuid[]) from public, anon;
grant execute on function public.list_conversation_previews(uuid[]) to authenticated;
