-- MVP upgrade: admin role, partner stores, Quest-store links, AI photo verification
-- results, CLICK events, and admin statistics/report functions.
-- Additive migration: existing tables keep their data; only new columns, tables,
-- functions and one widened CHECK constraint are introduced.

-- ---------------------------------------------------------------------------
-- 1. Admin role
-- ---------------------------------------------------------------------------

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

comment on table public.admin_users is
  'K-Quest operators. Rows are added manually in the SQL editor (see docs/admin-setup.md).';

alter table public.admin_users enable row level security;

create policy "Admins can read their own admin row"
on public.admin_users for select to authenticated
using (user_id = auth.uid());

grant select on public.admin_users to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.admin_users from anon, authenticated;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.assert_admin() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Partner stores
-- ---------------------------------------------------------------------------

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'OTHER',
  region text not null default 'Seoul',
  district text,
  address text,
  latitude double precision,
  longitude double precision,
  contact_name text,
  contact_phone text,
  partnership_status text not null default 'PILOT',
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint stores_name_length_check check (char_length(btrim(name)) between 1 and 100),
  constraint stores_category_check check (
    category in ('CAFE', 'RESTAURANT', 'MARKET', 'CRAFT', 'SHOP', 'OTHER')
  ),
  constraint stores_partnership_status_check check (
    partnership_status in ('PROSPECT', 'PILOT', 'PAID', 'PAUSED', 'ENDED')
  ),
  constraint stores_latitude_check check (latitude is null or latitude between -90 and 90),
  constraint stores_longitude_check check (longitude is null or longitude between -180 and 180)
);

comment on table public.stores is 'Partner and prospect stores that Quests can be linked to for store reports.';

create trigger stores_set_updated_at
before update on public.stores
for each row execute function public.set_updated_at();

alter table public.stores enable row level security;

create policy "Admins can read stores"
on public.stores for select to authenticated
using (public.is_admin());

create policy "Admins can create stores"
on public.stores for insert to authenticated
with check (public.is_admin());

create policy "Admins can update stores"
on public.stores for update to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "Admins can delete stores"
on public.stores for delete to authenticated
using (public.is_admin());

grant select, insert, update, delete on public.stores to authenticated;
revoke all on public.stores from anon;

-- ---------------------------------------------------------------------------
-- 3. Quest additions: store link, AI verification criteria, origin
-- ---------------------------------------------------------------------------

alter table public.quests
  add column store_id uuid references public.stores(id) on update cascade on delete set null,
  add column ai_verification_enabled boolean not null default false,
  add column verification_criteria text,
  add column origin text not null default 'PIPELINE',
  add column created_by uuid references auth.users(id) on delete set null;

alter table public.quests
  add constraint quests_origin_check check (origin in ('PIPELINE', 'ADMIN')),
  add constraint quests_ai_criteria_check check (
    not ai_verification_enabled
    or char_length(btrim(coalesce(verification_criteria, ''))) between 5 and 1000
  );

create index quests_store_id_idx on public.quests(store_id) where store_id is not null;

comment on column public.quests.store_id is 'Partner store this Quest sends visitors to (nullable).';
comment on column public.quests.ai_verification_enabled is 'When true, photo proof must pass the verify-quest-photo AI check.';
comment on column public.quests.verification_criteria is 'Admin-written pass conditions the AI checks the photo against.';

-- Admins can see Quests in every status (public clients still only see PUBLISHED).
create policy "Admins can read all quests"
on public.quests for select to authenticated
using (public.is_admin());

-- Admin-created Quests reuse the tour_places/Quest Detail pipeline through a
-- synthetic, numeric source_content_id so existing routes (/quest/:id) work.
create sequence public.admin_content_id_seq start with 9000000001;
revoke all on sequence public.admin_content_id_seq from public, anon, authenticated;

-- Admins can also read tour_places rows that are not AUTO_ACCEPTED.
create policy "Admins can read all tour places"
on public.tour_places for select to authenticated
using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. CLICK events
-- ---------------------------------------------------------------------------

alter table public.quest_events
  add column click_target text;

alter table public.quest_events
  drop constraint quest_events_type_check;

alter table public.quest_events
  add constraint quest_events_type_check check (event_type in ('VIEW', 'START', 'COMPLETE', 'CLICK')),
  add constraint quest_events_click_target_check check (
    (event_type = 'CLICK' and click_target in ('START_CTA', 'MAP_GOOGLE', 'MAP_KAKAO', 'HOMEPAGE', 'PHONE'))
    or (event_type <> 'CLICK' and click_target is null)
  );

comment on column public.quest_events.click_target is 'Which CTA was clicked for CLICK events.';

create function public.record_quest_click(p_quest_id uuid, p_target text)
returns table (event_id uuid, recorded boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_event_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_target not in ('START_CTA', 'MAP_GOOGLE', 'MAP_KAKAO', 'HOMEPAGE', 'PHONE') then
    raise exception 'Unsupported click target';
  end if;
  if not exists (select 1 from public.quests where id = p_quest_id and status = 'PUBLISHED') then
    raise exception 'Published quest not found';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || p_quest_id::text || ':CLICK:' || p_target, 0));

  -- Ignore accidental double taps on the same button.
  select id into v_event_id
  from public.quest_events
  where user_id = v_user_id
    and quest_id = p_quest_id
    and event_type = 'CLICK'
    and click_target = p_target
    and created_at >= now() - interval '10 seconds'
  order by created_at desc
  limit 1;

  if v_event_id is not null then
    return query select v_event_id, false;
    return;
  end if;

  insert into public.quest_events(user_id, quest_id, event_type, click_target)
  values (v_user_id, p_quest_id, 'CLICK', p_target)
  returning id into v_event_id;

  return query select v_event_id, true;
end;
$$;

revoke all on function public.record_quest_click(uuid, text) from public, anon;
grant execute on function public.record_quest_click(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. AI photo verification results
-- ---------------------------------------------------------------------------

alter table public.quest_proofs
  add column verification_method text not null default 'AUTO_UPLOAD',
  add column ai_result text,
  add column ai_confidence numeric(4, 3),
  add column ai_reason text,
  add column ai_retry_tip text,
  add column ai_model text,
  add column criteria_snapshot text;

alter table public.quest_proofs
  add constraint quest_proofs_verification_method_check check (verification_method in ('AUTO_UPLOAD', 'AI')),
  add constraint quest_proofs_ai_result_check check (ai_result is null or ai_result in ('PASS', 'RETRY')),
  add constraint quest_proofs_ai_confidence_check check (ai_confidence is null or ai_confidence between 0 and 1),
  add constraint quest_proofs_ai_fields_check check (
    verification_method <> 'AI' or ai_result is not null
  );

create index quest_proofs_quest_status_idx on public.quest_proofs(quest_id, proof_status, submitted_at desc);

comment on column public.quest_proofs.ai_result is 'PASS completes the Quest; RETRY asks the user to submit another photo.';

-- Stored only by the verify-quest-photo Edge Function (service role).
create function public.record_ai_photo_verification(
  p_user_id uuid,
  p_quest_id uuid,
  p_storage_path text,
  p_mime_type text,
  p_size_bytes bigint,
  p_passed boolean,
  p_confidence numeric,
  p_reason text,
  p_retry_tip text,
  p_model text
)
returns table (
  user_quest_id uuid,
  proof_id uuid,
  quest_status text,
  proof_status text,
  xp_awarded integer
)
language plpgsql
security definer
set search_path = public, storage
as $$
#variable_conflict use_column
declare
  v_quest public.quests%rowtype;
  v_user_quest_id uuid;
  v_quest_status text;
  v_proof_id uuid;
  v_local_score smallint;
  v_xp integer;
  v_awarded integer := 0;
  v_was_completed boolean;
begin
  if p_user_id is null then raise exception 'User is required'; end if;

  select * into v_quest from public.quests
  where id = p_quest_id and status = 'PUBLISHED';
  if not found then raise exception 'Published quest not found'; end if;
  if not v_quest.ai_verification_enabled then raise exception 'Quest does not use AI photo verification'; end if;
  if p_storage_path not like p_user_id::text || '/%' then raise exception 'Invalid proof storage path'; end if;
  if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp') then raise exception 'Unsupported image type'; end if;
  if p_size_bytes <= 0 or p_size_bytes > 10485760 then raise exception 'Invalid image size'; end if;
  if p_confidence is not null and (p_confidence < 0 or p_confidence > 1) then raise exception 'Invalid confidence'; end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'quest-proofs' and name = p_storage_path and owner_id = p_user_id::text
  ) then raise exception 'Uploaded proof object not found'; end if;

  select (status = 'COMPLETED') into v_was_completed
  from public.user_quests where user_id = p_user_id and quest_id = p_quest_id;
  v_was_completed := coalesce(v_was_completed, false);

  if p_passed then
    select local_score into v_local_score
    from public.tour_places
    where source_content_id = v_quest.source_content_id;

    -- Same formula as adaptPublishedQuest() and submit_quest_photo().
    v_xp := round((80 + coalesce(v_local_score, 70) * 0.7) / 10) * 10;

    insert into public.user_quests as uq (user_id, quest_id, status, started_at, completed_at, xp_awarded)
    values (p_user_id, p_quest_id, 'COMPLETED', now(), now(), v_xp)
    on conflict (user_id, quest_id) do update set
      status = 'COMPLETED',
      started_at = coalesce(uq.started_at, now()),
      completed_at = coalesce(uq.completed_at, now()),
      abandoned_at = null,
      xp_awarded = case when uq.status = 'COMPLETED' then uq.xp_awarded else v_xp end
    returning uq.id, uq.status into v_user_quest_id, v_quest_status;

    if not v_was_completed then v_awarded := v_xp; end if;
  else
    insert into public.user_quests as uq (user_id, quest_id, status, started_at)
    values (p_user_id, p_quest_id, 'IN_PROGRESS', now())
    on conflict (user_id, quest_id) do update set
      status = case when uq.status = 'COMPLETED' then uq.status else 'IN_PROGRESS' end,
      started_at = coalesce(uq.started_at, now()),
      abandoned_at = null
    returning uq.id, uq.status into v_user_quest_id, v_quest_status;
  end if;

  insert into public.quest_proofs (
    user_quest_id, user_id, quest_id, proof_type, proof_status,
    storage_path, mime_type, size_bytes,
    proof_requirement_snapshot, completion_rule_snapshot,
    reviewed_at, review_notes,
    verification_method, ai_result, ai_confidence, ai_reason, ai_retry_tip, ai_model, criteria_snapshot
  ) values (
    v_user_quest_id, p_user_id, p_quest_id, 'PHOTO', case when p_passed then 'PASS' else 'FAIL' end,
    p_storage_path, p_mime_type, p_size_bytes,
    v_quest.proof_requirement, v_quest.completion_rule,
    now(), 'AI photo verification',
    'AI', case when p_passed then 'PASS' else 'RETRY' end,
    p_confidence, left(p_reason, 500), left(p_retry_tip, 500), left(p_model, 100), v_quest.verification_criteria
  ) returning id into v_proof_id;

  if p_passed then
    insert into public.quest_events(user_id, quest_id, event_type)
    values (p_user_id, p_quest_id, 'COMPLETE')
    on conflict do nothing;

    if not v_was_completed then
      perform public.bump_streak(p_user_id);
    end if;
  end if;

  return query select
    v_user_quest_id,
    v_proof_id,
    v_quest_status,
    case when p_passed then 'PASS' else 'FAIL' end::text,
    v_awarded;
end;
$$;

revoke all on function public.record_ai_photo_verification(uuid, uuid, text, text, bigint, boolean, numeric, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_ai_photo_verification(uuid, uuid, text, text, bigint, boolean, numeric, text, text, text)
  to service_role;

-- The upload-only path must not bypass AI verification for Quests that require it.
-- Body otherwise identical to 20260818010000_restore_xp_streak_after_photo_completion_fix.sql.
create or replace function public.submit_quest_photo(
  p_quest_id uuid,
  p_storage_path text,
  p_mime_type text,
  p_size_bytes bigint
)
returns table (
  user_quest_id uuid,
  proof_id uuid,
  quest_status text,
  proof_status text
)
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_user_id uuid := auth.uid();
  v_quest public.quests%rowtype;
  v_user_quest_id uuid;
  v_proof_id uuid;
  v_local_score smallint;
  v_xp integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;

  select * into v_quest from public.quests
  where id = p_quest_id and status = 'PUBLISHED';
  if not found then raise exception 'Published quest not found'; end if;
  if v_quest.ai_verification_enabled then raise exception 'This Quest requires AI photo verification'; end if;
  if p_storage_path not like v_user_id::text || '/%' then raise exception 'Invalid proof storage path'; end if;
  if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp') then raise exception 'Unsupported image type'; end if;
  if p_size_bytes <= 0 or p_size_bytes > 10485760 then raise exception 'Invalid image size'; end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'quest-proofs' and name = p_storage_path and owner_id = v_user_id::text
  ) then raise exception 'Uploaded proof object not found'; end if;

  select local_score into v_local_score
  from public.tour_places
  where source_content_id = v_quest.source_content_id;

  v_xp := round((80 + coalesce(v_local_score, 70) * 0.7) / 10) * 10;

  insert into public.user_quests (user_id, quest_id, status, started_at, completed_at, xp_awarded)
  values (v_user_id, p_quest_id, 'COMPLETED', now(), now(), v_xp)
  on conflict (user_id, quest_id) do update set
    status = 'COMPLETED',
    started_at = coalesce(public.user_quests.started_at, now()),
    completed_at = coalesce(public.user_quests.completed_at, now()),
    abandoned_at = null,
    xp_awarded = case when public.user_quests.status = 'COMPLETED' then public.user_quests.xp_awarded else v_xp end
  returning id into v_user_quest_id;

  insert into public.quest_proofs (
    user_quest_id, user_id, quest_id, proof_type, proof_status,
    storage_path, mime_type, size_bytes,
    proof_requirement_snapshot, completion_rule_snapshot,
    reviewed_at, review_notes
  ) values (
    v_user_quest_id, v_user_id, p_quest_id, 'PHOTO', 'PASS',
    p_storage_path, p_mime_type, p_size_bytes,
    v_quest.proof_requirement, v_quest.completion_rule,
    now(), 'MVP: any supported image upload automatically passes every published Quest.'
  ) returning id into v_proof_id;

  insert into public.quest_events(user_id, quest_id, event_type)
  values (v_user_id, p_quest_id, 'COMPLETE')
  on conflict do nothing;

  perform public.bump_streak(v_user_id);

  return query select v_user_quest_id, v_proof_id, 'COMPLETED'::text, 'PASS'::text;
end;
$$;

revoke all on function public.submit_quest_photo(uuid, text, text, bigint) from public, anon;
grant execute on function public.submit_quest_photo(uuid, text, text, bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Admin Quest management
-- ---------------------------------------------------------------------------

create function public.admin_normalize_steps(p_steps jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if p_steps is null or jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
    raise exception 'At least one step is required';
  end if;
  if jsonb_array_length(p_steps) > 10 then raise exception 'At most 10 steps are allowed'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_steps) s
    where jsonb_typeof(s) <> 'object'
      or coalesce(s->>'kind', '') not in ('VISIT', 'EXPLORE', 'PHOTO', 'ACTION')
      or char_length(btrim(coalesce(s->>'prompt', ''))) not between 3 and 500
  ) then
    raise exception 'Each step needs a kind (VISIT, EXPLORE, PHOTO, ACTION) and a 3-500 character prompt';
  end if;

  select jsonb_agg(
    jsonb_build_object('order', ordinality::integer, 'kind', s->>'kind', 'prompt', btrim(s->>'prompt'))
    order by ordinality
  )
  into v_result
  from jsonb_array_elements(p_steps) with ordinality as t(s, ordinality);

  return v_result;
end;
$$;

revoke all on function public.admin_normalize_steps(jsonb) from public, anon, authenticated;

create function public.admin_save_quest(
  p_quest_id uuid,
  p_title text,
  p_description text,
  p_quest_type text,
  p_region text,
  p_district text,
  p_address text,
  p_latitude double precision,
  p_longitude double precision,
  p_image text,
  p_steps jsonb,
  p_proof_requirement text,
  p_ai_verification_enabled boolean,
  p_verification_criteria text,
  p_store_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_steps jsonb;
  v_completion_rule jsonb;
  v_source_content_id text;
  v_quest public.quests%rowtype;
  v_id uuid;
begin
  perform public.assert_admin();

  if char_length(btrim(coalesce(p_title, ''))) not between 2 and 120 then raise exception 'Title must be 2-120 characters'; end if;
  if char_length(btrim(coalesce(p_region, ''))) = 0 then raise exception 'Region is required'; end if;
  if coalesce(p_quest_type, '') not in (
    'LOCAL_FOOD', 'MARKET', 'SHOPPING', 'NATURE', 'FESTIVAL', 'NIGHTLIFE',
    'CULTURE', 'CULTURAL_HERITAGE', 'CRAFT_EXPERIENCE', 'NEIGHBORHOOD', 'GENERIC_LOCAL_DISCOVERY'
  ) then raise exception 'Unsupported quest type'; end if;
  if (p_latitude is null) <> (p_longitude is null) then raise exception 'Latitude and longitude must be set together'; end if;
  if p_store_id is not null and not exists (select 1 from public.stores where id = p_store_id) then
    raise exception 'Store not found';
  end if;

  v_steps := public.admin_normalize_steps(p_steps);
  v_completion_rule := jsonb_build_object(
    'requiredStepOrders', (select jsonb_agg((s->>'order')::integer) from jsonb_array_elements(v_steps) s),
    'minimumCompletedSteps', jsonb_array_length(v_steps),
    'proofRequired', true,
    'proofType', 'PHOTO'
  );

  if p_quest_id is null then
    v_source_content_id := nextval('public.admin_content_id_seq')::text;

    insert into public.tour_places (
      source_provider, source_content_id, title, description, region, district,
      latitude, longitude, image, content_type, local_score, quality_score,
      selection_status, detail_data
    ) values (
      'KQUEST_ADMIN', v_source_content_id, btrim(p_title), nullif(btrim(p_description), ''),
      btrim(p_region), nullif(btrim(p_district), ''), p_latitude, p_longitude,
      nullif(btrim(p_image), ''), 'ADMIN', 70, 70, 'AUTO_ACCEPTED',
      case when nullif(btrim(p_address), '') is null then '{}'::jsonb
           else jsonb_build_object('address', btrim(p_address)) end
    );

    insert into public.quests (
      quest_id, source_content_id, title, description, quest_type, template_id, steps,
      classification_confidence, region, district, latitude, longitude, image, status,
      proof_type, proof_requirement, completion_rule,
      store_id, ai_verification_enabled, verification_criteria, origin, created_by
    ) values (
      'admin-' || v_source_content_id, v_source_content_id, btrim(p_title), nullif(btrim(p_description), ''),
      p_quest_type, 'ADMIN_MANUAL_V1', v_steps, 1, btrim(p_region), nullif(btrim(p_district), ''),
      p_latitude, p_longitude, nullif(btrim(p_image), ''), 'DRAFT',
      'PHOTO', nullif(btrim(p_proof_requirement), ''), v_completion_rule,
      p_store_id, coalesce(p_ai_verification_enabled, false), nullif(btrim(p_verification_criteria), ''),
      'ADMIN', auth.uid()
    ) returning id into v_id;

    return v_id;
  end if;

  select * into v_quest from public.quests where id = p_quest_id for update;
  if not found then raise exception 'Quest not found'; end if;

  update public.quests set
    title = btrim(p_title),
    description = nullif(btrim(p_description), ''),
    quest_type = p_quest_type,
    region = btrim(p_region),
    district = nullif(btrim(p_district), ''),
    latitude = p_latitude,
    longitude = p_longitude,
    image = nullif(btrim(p_image), ''),
    steps = v_steps,
    proof_type = 'PHOTO',
    proof_requirement = nullif(btrim(p_proof_requirement), ''),
    completion_rule = v_completion_rule,
    store_id = p_store_id,
    ai_verification_enabled = coalesce(p_ai_verification_enabled, false),
    verification_criteria = nullif(btrim(p_verification_criteria), '')
  where id = p_quest_id;

  -- Admin-created Quests own their tour_places row, so keep it in sync.
  if v_quest.origin = 'ADMIN' then
    update public.tour_places set
      title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      region = btrim(p_region),
      district = nullif(btrim(p_district), ''),
      latitude = p_latitude,
      longitude = p_longitude,
      image = nullif(btrim(p_image), ''),
      detail_data = case when nullif(btrim(p_address), '') is null then detail_data - 'address'
                         else detail_data || jsonb_build_object('address', btrim(p_address)) end
    where source_content_id = v_quest.source_content_id;
  end if;

  return p_quest_id;
end;
$$;

revoke all on function public.admin_save_quest(uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb, text, boolean, text, uuid)
  from public, anon;
grant execute on function public.admin_save_quest(uuid, text, text, text, text, text, text, double precision, double precision, text, jsonb, text, boolean, text, uuid)
  to authenticated;

create function public.admin_set_quest_status(p_quest_id uuid, p_status text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  perform public.assert_admin();
  if p_status not in ('DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED') then raise exception 'Unsupported status'; end if;

  update public.quests set
    status = p_status,
    published_at = case when p_status = 'PUBLISHED' then coalesce(published_at, now()) else published_at end
  where id = p_quest_id
  returning status into v_status;

  if v_status is null then raise exception 'Quest not found'; end if;
  return v_status;
end;
$$;

revoke all on function public.admin_set_quest_status(uuid, text) from public, anon;
grant execute on function public.admin_set_quest_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Admin statistics and store report
-- ---------------------------------------------------------------------------

create function public.admin_quest_stats(p_from timestamptz default null, p_to timestamptz default null)
returns table (
  quest_id uuid,
  quest_code text,
  route_id text,
  title text,
  status text,
  origin text,
  region text,
  district text,
  store_id uuid,
  store_name text,
  ai_verification_enabled boolean,
  views bigint,
  unique_viewers bigint,
  clicks bigint,
  starts bigint,
  completions bigint,
  ai_pass bigint,
  ai_retry bigint,
  last_activity_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  perform public.assert_admin();

  return query
  with ev as (
    select
      e.quest_id,
      count(*) filter (where e.event_type = 'VIEW') as views,
      count(distinct e.user_id) filter (where e.event_type = 'VIEW') as unique_viewers,
      count(*) filter (where e.event_type = 'CLICK') as clicks,
      count(*) filter (where e.event_type = 'START') as starts,
      count(*) filter (where e.event_type = 'COMPLETE') as completions,
      max(e.created_at) as last_at
    from public.quest_events e
    where (p_from is null or e.created_at >= p_from)
      and (p_to is null or e.created_at < p_to)
    group by e.quest_id
  ),
  pr as (
    select
      p.quest_id,
      count(*) filter (where p.verification_method = 'AI' and p.ai_result = 'PASS') as ai_pass,
      count(*) filter (where p.verification_method = 'AI' and p.ai_result = 'RETRY') as ai_retry,
      max(p.submitted_at) as last_at
    from public.quest_proofs p
    where (p_from is null or p.submitted_at >= p_from)
      and (p_to is null or p.submitted_at < p_to)
    group by p.quest_id
  )
  select
    q.id,
    q.quest_id,
    q.source_content_id,
    q.title,
    q.status,
    q.origin,
    q.region,
    q.district,
    q.store_id,
    s.name,
    q.ai_verification_enabled,
    coalesce(ev.views, 0),
    coalesce(ev.unique_viewers, 0),
    coalesce(ev.clicks, 0),
    coalesce(ev.starts, 0),
    coalesce(ev.completions, 0),
    coalesce(pr.ai_pass, 0),
    coalesce(pr.ai_retry, 0),
    greatest(ev.last_at, pr.last_at)
  from public.quests q
  left join public.stores s on s.id = q.store_id
  left join ev on ev.quest_id = q.id
  left join pr on pr.quest_id = q.id
  where q.status <> 'ARCHIVED' or ev.quest_id is not null or pr.quest_id is not null;
end;
$$;

revoke all on function public.admin_quest_stats(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_quest_stats(timestamptz, timestamptz) to authenticated;

create function public.admin_store_report(p_from timestamptz default null, p_to timestamptz default null)
returns table (
  store_id uuid,
  store_name text,
  category text,
  district text,
  partnership_status text,
  linked_quests bigint,
  published_quests bigint,
  views bigint,
  unique_visitors bigint,
  clicks bigint,
  starts bigint,
  completions bigint,
  ai_retry bigint,
  completion_rate numeric,
  last_activity_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  perform public.assert_admin();

  return query
  with qs as (
    select
      q.store_id,
      count(*) as linked_quests,
      count(*) filter (where q.status = 'PUBLISHED') as published_quests
    from public.quests q
    where q.store_id is not null
    group by q.store_id
  ),
  ev as (
    select
      q.store_id,
      count(*) filter (where e.event_type = 'VIEW') as views,
      count(distinct e.user_id) filter (where e.event_type = 'VIEW') as unique_visitors,
      count(*) filter (where e.event_type = 'CLICK') as clicks,
      count(*) filter (where e.event_type = 'START') as starts,
      count(*) filter (where e.event_type = 'COMPLETE') as completions,
      max(e.created_at) as last_at
    from public.quest_events e
    join public.quests q on q.id = e.quest_id
    where q.store_id is not null
      and (p_from is null or e.created_at >= p_from)
      and (p_to is null or e.created_at < p_to)
    group by q.store_id
  ),
  pr as (
    select
      q.store_id,
      count(*) filter (where p.verification_method = 'AI' and p.ai_result = 'RETRY') as ai_retry
    from public.quest_proofs p
    join public.quests q on q.id = p.quest_id
    where q.store_id is not null
      and (p_from is null or p.submitted_at >= p_from)
      and (p_to is null or p.submitted_at < p_to)
    group by q.store_id
  )
  select
    s.id,
    s.name,
    s.category,
    s.district,
    s.partnership_status,
    coalesce(qs.linked_quests, 0),
    coalesce(qs.published_quests, 0),
    coalesce(ev.views, 0),
    coalesce(ev.unique_visitors, 0),
    coalesce(ev.clicks, 0),
    coalesce(ev.starts, 0),
    coalesce(ev.completions, 0),
    coalesce(pr.ai_retry, 0),
    case when coalesce(ev.unique_visitors, 0) = 0 then null
         else round(coalesce(ev.completions, 0)::numeric / ev.unique_visitors, 4) end,
    ev.last_at
  from public.stores s
  left join qs on qs.store_id = s.id
  left join ev on ev.store_id = s.id
  left join pr on pr.store_id = s.id;
end;
$$;

revoke all on function public.admin_store_report(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_store_report(timestamptz, timestamptz) to authenticated;

comment on function public.admin_quest_stats is 'Admin-only per-Quest VIEW/CLICK/START/COMPLETE counts and AI PASS/RETRY counts for an optional [from, to) window.';
comment on function public.admin_store_report is 'Admin-only per-store aggregate of linked Quest activity for an optional [from, to) window.';
