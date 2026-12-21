create table public.daily_reports (
  report_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id),
  day date not null,
  tomorrow_place text check (tomorrow_place in ('casa', 'oficina', 'otro')),
  tomorrow_note text,
  content jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

comment on table public.daily_reports is 'Resumen del día generado por el modelo, con el plan del día siguiente. Uno por usuario y día; regenerar lo reemplaza.';

alter table public.daily_reports enable row level security;

create policy daily_reports_select_own on public.daily_reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy daily_reports_insert_own on public.daily_reports
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy daily_reports_update_own on public.daily_reports
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.daily_reports to authenticated;
grant all on public.daily_reports to service_role;
