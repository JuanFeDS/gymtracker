create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- El secreto se genera dentro de la base: nadie lo ve ni lo escribe.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'cron_secret', 'Autentica al cron ante send-notifications')
where not exists (select 1 from vault.secrets where name = 'cron_secret');

create function public.check_cron_secret(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets where name = 'cron_secret' and decrypted_secret = candidate
  );
$$;

revoke execute on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

select cron.schedule(
  'send-notifications',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://iivsnzvmfpgfvumelxns.supabase.co/functions/v1/send-notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
