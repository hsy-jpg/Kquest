-- Trending Quests: rank published quests by how many different travelers
-- actually viewed, started and completed them. Only per-quest counts leave the
-- database; who did what stays private.
create schema if not exists private;

create or replace function private.quest_popularity()
returns table (
  quest_id uuid,
  recent_viewers integer,
  recent_starters integer,
  recent_completers integer,
  total_viewers integer,
  total_starters integer,
  total_completers integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.quest_id,
         count(distinct e.user_id) filter (where e.event_type = 'VIEW' and e.created_at >= now() - interval '30 days')::integer,
         count(distinct e.user_id) filter (where e.event_type = 'START' and e.created_at >= now() - interval '30 days')::integer,
         count(distinct e.user_id) filter (where e.event_type = 'COMPLETE' and e.created_at >= now() - interval '30 days')::integer,
         count(distinct e.user_id) filter (where e.event_type = 'VIEW')::integer,
         count(distinct e.user_id) filter (where e.event_type = 'START')::integer,
         count(distinct e.user_id) filter (where e.event_type = 'COMPLETE')::integer
  from public.quest_events e
  join public.quests q on q.id = e.quest_id and q.status = 'PUBLISHED'
  where e.event_type in ('VIEW', 'START', 'COMPLETE')
  group by e.quest_id;
$$;

revoke all on function private.quest_popularity() from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.quest_popularity() to anon, authenticated, service_role;

create or replace view public.quest_popularity
with (security_invoker = true)
as select * from private.quest_popularity();

grant select on public.quest_popularity to anon, authenticated, service_role;
