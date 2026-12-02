-- Security Advisor fixes (applied to production 2026-12-02).
--
-- journal_entries_with_counts was a SECURITY DEFINER view that is auto-updatable
-- and granted INSERT/UPDATE/DELETE to anon/authenticated, so anyone holding the
-- public anon key could edit or delete every journal entry, bypassing RLS.
-- Reads are unchanged: journal tables already let any authenticated user read.

-- 1) journal_entries_with_counts: run with caller's RLS, read-only via API
alter view public.journal_entries_with_counts set (security_invoker = on);
revoke insert, update, delete, truncate, references, trigger on public.journal_entries_with_counts from anon, authenticated;

-- 2) public_xp_totals: keep owner rights (leaderboard needs every user's total,
--    user_quests RLS only shows a user their own rows) but read-only.
--    The view is an aggregate and not updatable; this just removes unused grants.
revoke insert, update, delete, truncate, references, trigger on public.public_xp_totals from anon, authenticated;

-- 3) functions that should not be callable by unauthenticated / API callers
revoke execute on function public.is_admin() from anon, public;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
