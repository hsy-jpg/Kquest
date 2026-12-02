-- Traveler-facing partner stores.
--
-- public.stores stays admin-only: it also holds contact details, internal memos
-- and report tokens. Travelers read stores only through list_partner_stores(),
-- which returns a fixed set of safe columns for stores in an active partnership
-- (PILOT or PAID). Additive migration: two nullable columns and one function.

-- 1) Benefit shown to travelers (e.g. "10% off for K-Quest travelers")
alter table public.stores
  add column benefit_title text,
  add column benefit_detail text;

alter table public.stores
  add constraint stores_benefit_title_length_check
    check (benefit_title is null or char_length(btrim(benefit_title)) between 1 and 80),
  add constraint stores_benefit_detail_length_check
    check (benefit_detail is null or char_length(benefit_detail) <= 500);

comment on column public.stores.benefit_title is 'Short traveler-facing benefit, shown on Quest and store screens.';
comment on column public.stores.benefit_detail is 'How to claim the benefit (conditions, what to show staff).';

-- 2) Public read path with safe columns only.
--    SECURITY DEFINER so it can read past the admin-only RLS on stores, but it
--    never returns contact_name, contact_phone, memo or report_token.
create function public.list_partner_stores()
returns table (
  id uuid,
  name text,
  category text,
  region text,
  district text,
  address text,
  latitude double precision,
  longitude double precision,
  benefit_title text,
  benefit_detail text,
  published_quest_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.id,
    s.name,
    s.category,
    s.region,
    s.district,
    s.address,
    s.latitude,
    s.longitude,
    s.benefit_title,
    s.benefit_detail,
    (select count(*) from public.quests q where q.store_id = s.id and q.status = 'PUBLISHED') as published_quest_count
  from public.stores s
  where s.partnership_status in ('PILOT', 'PAID')
  order by s.name;
$$;

revoke all on function public.list_partner_stores() from public;
grant execute on function public.list_partner_stores() to anon, authenticated;

comment on function public.list_partner_stores() is
  'Traveler-facing list of active partner stores (PILOT/PAID) with safe columns only.';
