-- Pre-launch security fixes flagged by the Supabase security advisor.

-- 1. public_xp_totals was a SECURITY DEFINER view readable by anyone, including
--    visitors who are not signed in. Keep the same columns for the app, but
--    compute them in a function that lives outside the API schema, and make the
--    view run with the caller's permissions. Only signed-in users (including
--    the app's anonymous sessions) can read it.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create or replace function private.xp_totals()
returns table (user_id uuid, total_xp integer, completed_quest_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select uq.user_id,
         coalesce(sum(uq.xp_awarded), 0)::integer as total_xp,
         count(*)::integer as completed_quest_count
  from public.user_quests uq
  where uq.status = 'COMPLETED'
  group by uq.user_id;
$$;

revoke all on function private.xp_totals() from public, anon;
grant execute on function private.xp_totals() to authenticated, service_role;

create or replace view public.public_xp_totals
with (security_invoker = true)
as select user_id, total_xp, completed_quest_count from private.xp_totals();

revoke all on public.public_xp_totals from anon;
grant select on public.public_xp_totals to authenticated, service_role;

-- 2. Quest idea submissions are only reviewed by staff, so their photos should
--    not be readable by anyone with the link.
update storage.buckets set public = false where id = 'quest-submission-photos';

drop policy if exists "Public can view Quest submission photos" on storage.objects;

drop policy if exists "Users can view their own Quest submission photos" on storage.objects;
create policy "Users can view their own Quest submission photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'quest-submission-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Admins can view Quest submission photos" on storage.objects;
create policy "Admins can view Quest submission photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'quest-submission-photos' and public.is_admin());
