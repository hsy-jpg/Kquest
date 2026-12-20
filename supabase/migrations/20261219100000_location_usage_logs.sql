-- 위치정보법 Art. 16(2): a location-based service must automatically record and
-- keep "facts of use and provision of location information" (위치정보 이용·제공사실
-- 확인자료). K-Quest uses coordinates only on the device, so each record holds
-- who, when and which feature, never the coordinates themselves.
-- Retention: at least 6 months (Enforcement Decree). Purge older rows only after that.

create table if not exists public.location_usage_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  feature text not null check (feature in ('NEARBY_QUESTS', 'MAP_LOCATE')),
  provided_to text check (provided_to is null or char_length(provided_to) <= 100),
  created_at timestamptz not null default now()
);

create index if not exists location_usage_logs_user_idx on public.location_usage_logs (user_id, created_at desc);

alter table public.location_usage_logs enable row level security;

drop policy if exists "Users log their own location use" on public.location_usage_logs;
create policy "Users log their own location use"
  on public.location_usage_logs for insert to authenticated
  with check (user_id = auth.uid() and provided_to is null);

drop policy if exists "Users and admins can read location use" on public.location_usage_logs;
create policy "Users and admins can read location use"
  on public.location_usage_logs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Supabase's default privileges grant every column; keep the record tamper-proof
-- (users can't set created_at or user_id themselves).
revoke all on public.location_usage_logs from anon, authenticated;
grant select on public.location_usage_logs to authenticated;
grant insert (feature) on public.location_usage_logs to authenticated;
