alter table public.profiles
  add column terms_version text,
  add column terms_accepted_at timestamptz;

-- La versión aceptada llega en el registro; la hora la pone el servidor.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  version text := left(new.raw_user_meta_data ->> 'terms_version', 20);
begin
  insert into public.profiles (user_id, digest_email, terms_version, terms_accepted_at)
  values (new.id, new.email, version, case when version is not null then now() end);
  return new;
end;
$$;

create function public.accept_terms(version text)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.profiles
  set terms_version = left(version, 20), terms_accepted_at = now()
  where user_id = auth.uid();
$$;

revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- Latido del cron: permite saber desde fuera si los avisos dejaron de correr.
create table public.job_runs (
  job text primary key,
  ran_at timestamptz not null default now(),
  sent integer not null default 0,
  failed integer not null default 0
);

alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;
grant select, insert, update on public.job_runs to service_role;
