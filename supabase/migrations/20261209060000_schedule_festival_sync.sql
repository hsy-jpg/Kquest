-- Runs the sync-festivals Edge Function every day at 04:00 KST (19:00 UTC).
--
-- Needs one Vault secret with this project's URL, created once per project:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
-- pg_cron and pg_net are included in every Supabase plan at no extra cost.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Shared secret between the scheduled job and the function, generated here so
-- nobody has to copy it by hand.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'sync_festivals_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'sync_festivals_secret');
  end if;
end $$;

create or replace function public.is_valid_festival_sync_secret(p_secret text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select coalesce(p_secret, '') <> ''
    and exists (select 1 from vault.decrypted_secrets where name = 'sync_festivals_secret' and decrypted_secret = p_secret);
$$;

revoke all on function public.is_valid_festival_sync_secret(text) from public, anon, authenticated;
grant execute on function public.is_valid_festival_sync_secret(text) to service_role;

select cron.unschedule('sync-festivals-daily')
where exists (select 1 from cron.job where jobname = 'sync-festivals-daily');

select cron.schedule(
  'sync-festivals-daily',
  '0 19 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/sync-festivals',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_festivals_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);
