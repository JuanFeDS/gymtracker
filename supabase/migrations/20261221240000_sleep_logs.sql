create table public.sleep_logs (
  sleep_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  bedtime time,
  wake_time time,
  hours numeric(4,2) not null check (hours > 0 and hours <= 24),
  quality smallint check (quality between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

comment on table public.sleep_logs is 'Una noche de sueño por usuario. day es la fecha en que la persona se despierta.';

alter table public.sleep_logs enable row level security;

create policy sleep_logs_select_own on public.sleep_logs
  for select to authenticated using (user_id = (select auth.uid()));
create policy sleep_logs_insert_own on public.sleep_logs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy sleep_logs_update_own on public.sleep_logs
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy sleep_logs_delete_own on public.sleep_logs
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.sleep_logs to authenticated;
grant all on public.sleep_logs to service_role;

create trigger set_updated_at before update on public.sleep_logs
  for each row execute function public.set_updated_at();

alter table public.profiles
  add column sleep_goal_hours numeric(3,1) check (sleep_goal_hours between 4 and 12);

comment on column public.profiles.sleep_goal_hours is 'Meta de horas de sueño por noche.';
