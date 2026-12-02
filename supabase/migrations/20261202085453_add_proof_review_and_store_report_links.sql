-- Admin review of AI photo decisions + shareable store reports for partner owners.
--
-- 1. Admins can list AI-checked proofs, view the photo, and either approve a photo
--    the AI asked to retake (completes the Quest with XP and streak, same as an AI
--    PASS) or confirm the AI's RETRY so it leaves the review queue.
-- 2. Each store can have a secret report link. Anyone holding the link sees that
--    store's Quest activity only (no contact details, memo, or other stores).

-- ---------------------------------------------------------------------------
-- 1. Admin review of AI photo decisions
-- ---------------------------------------------------------------------------

alter table public.quest_proofs
  add column admin_decision text,
  add column reviewed_by uuid references auth.users(id) on delete set null;

alter table public.quest_proofs
  add constraint quest_proofs_admin_decision_check check (
    admin_decision is null or admin_decision in ('APPROVED', 'KEPT_RETRY')
  );

comment on column public.quest_proofs.admin_decision is
  'Admin review of an AI RETRY: APPROVED (photo accepted, Quest completed) or KEPT_RETRY (AI decision confirmed). ai_result keeps the original AI call.';

create index quest_proofs_ai_review_idx
  on public.quest_proofs(submitted_at desc)
  where verification_method = 'AI';

-- Admins need to open proof photos to review them (bucket stays private).
create policy "Admins can read quest proof photos"
on storage.objects for select
to authenticated
using (bucket_id = 'quest-proofs' and public.is_admin());

create function public.admin_list_ai_proofs(p_filter text default 'NEEDS_REVIEW', p_limit integer default 200)
returns table (
  proof_id uuid,
  submitted_at timestamptz,
  quest_id uuid,
  quest_title text,
  store_name text,
  user_id uuid,
  user_display_name text,
  storage_path text,
  ai_result text,
  ai_confidence numeric,
  ai_reason text,
  ai_retry_tip text,
  criteria_snapshot text,
  admin_decision text,
  reviewed_at timestamptz,
  review_notes text,
  user_quest_status text
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  perform public.assert_admin();

  if p_filter not in ('NEEDS_REVIEW', 'RETRY', 'PASS', 'REVIEWED', 'ALL') then
    raise exception 'Unknown filter %', p_filter using errcode = '22023';
  end if;

  return query
  select
    p.id,
    p.submitted_at,
    p.quest_id,
    q.title,
    s.name,
    p.user_id,
    pr.display_name,
    p.storage_path,
    p.ai_result,
    p.ai_confidence,
    p.ai_reason,
    p.ai_retry_tip,
    p.criteria_snapshot,
    p.admin_decision,
    case when p.admin_decision is not null then p.reviewed_at end,
    case when p.admin_decision is not null then p.review_notes end,
    uq.status
  from public.quest_proofs p
  join public.quests q on q.id = p.quest_id
  left join public.stores s on s.id = q.store_id
  left join public.profiles pr on pr.user_id = p.user_id
  left join public.user_quests uq on uq.user_id = p.user_id and uq.quest_id = p.quest_id
  where p.verification_method = 'AI'
    and case p_filter
      -- Retakes the AI asked for, not yet reviewed, where the traveler has not
      -- since completed the Quest with another photo.
      when 'NEEDS_REVIEW' then p.ai_result = 'RETRY' and p.admin_decision is null
                               and coalesce(uq.status, '') <> 'COMPLETED'
      when 'RETRY' then p.ai_result = 'RETRY'
      when 'PASS' then p.ai_result = 'PASS'
      when 'REVIEWED' then p.admin_decision is not null
      else true
    end
  order by p.submitted_at desc
  limit greatest(1, least(coalesce(p_limit, 200), 500));
end;
$$;

revoke all on function public.admin_list_ai_proofs(text, integer) from public, anon;
grant execute on function public.admin_list_ai_proofs(text, integer) to authenticated;

create function public.admin_review_ai_proof(p_proof_id uuid, p_decision text, p_note text default null)
returns table (
  user_quest_status text,
  xp_awarded integer
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_proof public.quest_proofs%rowtype;
  v_quest public.quests%rowtype;
  v_local_score smallint;
  v_xp integer;
  v_awarded integer := 0;
  v_was_completed boolean;
  v_status text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform public.assert_admin();

  if p_decision not in ('APPROVED', 'KEPT_RETRY') then
    raise exception 'Decision must be APPROVED or KEPT_RETRY' using errcode = '22023';
  end if;

  select * into v_proof from public.quest_proofs where id = p_proof_id for update;
  if not found then raise exception 'Proof not found'; end if;
  if v_proof.verification_method <> 'AI' or v_proof.ai_result <> 'RETRY' then
    raise exception 'Only AI RETRY decisions can be reviewed';
  end if;
  if v_proof.admin_decision is not null then
    raise exception 'This photo was already reviewed';
  end if;

  select * into v_quest from public.quests where id = v_proof.quest_id;

  select (status = 'COMPLETED') into v_was_completed
  from public.user_quests where user_id = v_proof.user_id and quest_id = v_proof.quest_id;
  v_was_completed := coalesce(v_was_completed, false);

  if p_decision = 'APPROVED' then
    select local_score into v_local_score
    from public.tour_places
    where source_content_id = v_quest.source_content_id;

    -- Same formula as record_ai_photo_verification() and submit_quest_photo().
    v_xp := round((80 + coalesce(v_local_score, 70) * 0.7) / 10) * 10;

    insert into public.user_quests as uq (user_id, quest_id, status, started_at, completed_at, xp_awarded)
    values (v_proof.user_id, v_proof.quest_id, 'COMPLETED', now(), now(), v_xp)
    on conflict (user_id, quest_id) do update set
      status = 'COMPLETED',
      started_at = coalesce(uq.started_at, now()),
      completed_at = coalesce(uq.completed_at, now()),
      abandoned_at = null,
      xp_awarded = case when uq.status = 'COMPLETED' then uq.xp_awarded else v_xp end
    returning uq.status into v_status;

    if not v_was_completed then
      v_awarded := v_xp;

      insert into public.quest_events(user_id, quest_id, event_type)
      values (v_proof.user_id, v_proof.quest_id, 'COMPLETE')
      on conflict do nothing;

      perform public.bump_streak(v_proof.user_id);
    end if;

    update public.quest_proofs set
      proof_status = 'PASS',
      admin_decision = 'APPROVED',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_notes = coalesce(v_note, 'Approved by admin after AI RETRY'),
      updated_at = now()
    where id = p_proof_id;
  else
    update public.quest_proofs set
      admin_decision = 'KEPT_RETRY',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_notes = coalesce(v_note, 'AI RETRY confirmed by admin'),
      updated_at = now()
    where id = p_proof_id;

    select status into v_status
    from public.user_quests where user_id = v_proof.user_id and quest_id = v_proof.quest_id;
  end if;

  return query select v_status, v_awarded;
end;
$$;

revoke all on function public.admin_review_ai_proof(uuid, text, text) from public, anon;
grant execute on function public.admin_review_ai_proof(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Shareable store report links
-- ---------------------------------------------------------------------------

alter table public.stores
  add column report_token text unique,
  add column report_token_created_at timestamptz;

alter table public.stores
  add constraint stores_report_token_check check (report_token is null or char_length(report_token) = 32);

comment on column public.stores.report_token is
  'Secret for the read-only owner report link (/store-report/<token>). Null = link disabled. Regenerating invalidates the old link.';

create function public.admin_set_store_report_link(p_store_id uuid, p_enabled boolean)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token text;
begin
  perform public.assert_admin();

  v_token := case when p_enabled then encode(extensions.gen_random_bytes(16), 'hex') end;

  update public.stores set
    report_token = v_token,
    report_token_created_at = case when p_enabled then now() end
  where id = p_store_id;
  if not found then raise exception 'Store not found'; end if;

  return v_token;
end;
$$;

revoke all on function public.admin_set_store_report_link(uuid, boolean) from public, anon;
grant execute on function public.admin_set_store_report_link(uuid, boolean) to authenticated;

-- Read-only report for whoever holds the link. Returns null for an unknown or
-- disabled link without saying which. Deliberately callable without signing in:
-- store owners open it from a shared URL.
create function public.store_report_by_token(p_token text, p_from timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_store public.stores%rowtype;
  v_totals jsonb;
  v_quests jsonb;
  v_weekly jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return null; end if;

  select * into v_store from public.stores where report_token = p_token;
  if not found then return null; end if;

  select jsonb_build_object(
    'views', count(*) filter (where e.event_type = 'VIEW'),
    'unique_visitors', count(distinct e.user_id) filter (where e.event_type = 'VIEW'),
    'clicks', count(*) filter (where e.event_type = 'CLICK'),
    'starts', count(*) filter (where e.event_type = 'START'),
    'completions', count(*) filter (where e.event_type = 'COMPLETE'),
    'last_activity_at', max(e.created_at)
  ) into v_totals
  from public.quest_events e
  join public.quests q on q.id = e.quest_id
  where q.store_id = v_store.id
    and (p_from is null or e.created_at >= p_from);

  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.completions desc, t.views desc, t.title), '[]'::jsonb)
  into v_quests
  from (
    select
      q.title,
      q.status = 'PUBLISHED' as is_live,
      count(e.id) filter (where e.event_type = 'VIEW') as views,
      count(distinct e.user_id) filter (where e.event_type = 'VIEW') as unique_visitors,
      count(e.id) filter (where e.event_type = 'CLICK') as clicks,
      count(e.id) filter (where e.event_type = 'START') as starts,
      count(e.id) filter (where e.event_type = 'COMPLETE') as completions
    from public.quests q
    left join public.quest_events e
      on e.quest_id = q.id and (p_from is null or e.created_at >= p_from)
    where q.store_id = v_store.id and q.status <> 'DRAFT'
    group by q.id, q.title, q.status
  ) t;

  -- Last 8 weeks (Monday start, Asia/Seoul), regardless of p_from, for the trend chart.
  select coalesce(jsonb_agg(jsonb_build_object(
    'week_start', w.week_start,
    'views', coalesce(a.views, 0),
    'completions', coalesce(a.completions, 0)
  ) order by w.week_start), '[]'::jsonb)
  into v_weekly
  from (
    select generate_series(
      date_trunc('week', (now() at time zone 'Asia/Seoul'))::date - 49,
      date_trunc('week', (now() at time zone 'Asia/Seoul'))::date,
      interval '7 days'
    )::date as week_start
  ) w
  left join (
    select
      date_trunc('week', (e.created_at at time zone 'Asia/Seoul'))::date as week_start,
      count(*) filter (where e.event_type = 'VIEW') as views,
      count(*) filter (where e.event_type = 'COMPLETE') as completions
    from public.quest_events e
    join public.quests q on q.id = e.quest_id
    where q.store_id = v_store.id
      and e.created_at >= now() - interval '63 days'
    group by 1
  ) a on a.week_start = w.week_start;

  return jsonb_build_object(
    'store', jsonb_build_object(
      'name', v_store.name,
      'category', v_store.category,
      'district', v_store.district
    ),
    'period_from', p_from,
    'generated_at', now(),
    'totals', v_totals,
    'quests', v_quests,
    'weekly', v_weekly
  );
end;
$$;

revoke all on function public.store_report_by_token(text, timestamptz) from public;
grant execute on function public.store_report_by_token(text, timestamptz) to anon, authenticated;

comment on function public.admin_list_ai_proofs is 'Admin-only list of AI-checked proofs for review (NEEDS_REVIEW, RETRY, PASS, REVIEWED, ALL).';
comment on function public.admin_review_ai_proof is 'Admin-only: approve an AI RETRY photo (completes the Quest) or confirm the RETRY.';
comment on function public.store_report_by_token is 'Public read-only store report for a valid share-link token; null otherwise.';
