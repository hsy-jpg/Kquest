-- App Store Review Guideline 1.2 / Google Play UGC policy: travelers must be
-- able to report objectionable posts and block abusive users, and staff must
-- be able to act on reports.

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('JOURNAL_ENTRY', 'JOURNAL_COMMENT', 'GROUP_MESSAGE', 'QUEST_REVIEW', 'PROFILE')),
  target_id text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('SPAM', 'HARASSMENT', 'HATE', 'SEXUAL', 'VIOLENCE', 'PRIVACY', 'OTHER')),
  details text check (char_length(details) <= 500),
  status text not null default 'OPEN' check (status in ('OPEN', 'REMOVED', 'DISMISSED')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, target_type, target_id)
);

create index if not exists content_reports_open_idx on public.content_reports (created_at desc) where status = 'OPEN';

alter table public.content_reports enable row level security;

drop policy if exists "Users can report content as themselves" on public.content_reports;
create policy "Users can report content as themselves"
  on public.content_reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'OPEN');

drop policy if exists "Users can see their own reports" on public.content_reports;
create policy "Users can see their own reports"
  on public.content_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "Admins can resolve reports" on public.content_reports;
create policy "Admins can resolve reports"
  on public.content_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert on public.content_reports to authenticated;
grant update (status, resolved_at) on public.content_reports to authenticated;

create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;

drop policy if exists "Users manage their own blocks" on public.user_blocks;
create policy "Users manage their own blocks"
  on public.user_blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

grant select, insert, delete on public.user_blocks to authenticated;

-- Let staff remove reported posts from the admin console.
drop policy if exists "Admins can remove journal entries" on public.journal_entries;
create policy "Admins can remove journal entries" on public.journal_entries for delete to authenticated using (public.is_admin());
drop policy if exists "Admins can remove journal comments" on public.journal_comments;
create policy "Admins can remove journal comments" on public.journal_comments for delete to authenticated using (public.is_admin());
drop policy if exists "Admins can remove group messages" on public.group_messages;
create policy "Admins can remove group messages" on public.group_messages for delete to authenticated using (public.is_admin());
drop policy if exists "Admins can remove quest reviews" on public.quest_reviews;
create policy "Admins can remove quest reviews" on public.quest_reviews for delete to authenticated using (public.is_admin());
grant delete on public.group_messages to authenticated;
