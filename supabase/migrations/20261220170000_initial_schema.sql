-- Modelo inicial de Root (RFC-017, sección 4.11).
-- Reemplaza las migraciones 001 a 005 de database/migrations: se aplica sobre una base vacía.
-- Unidades: peso y cargas en kg, medidas corporales en cm. Fechas como timestamptz en UTC;
-- el día local se deriva con profiles.timezone.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Perfil -------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text not null default 'America/Bogota',
  quiet_hours_start time not null default '22:00',
  quiet_hours_end time not null default '07:00',
  prompt_windows jsonb not null default '{"manana":["07:00","11:00"],"tarde":["13:00","17:00"],"noche":["18:00","21:00"]}'
    check (jsonb_typeof(prompt_windows) = 'object'),
  daily_prompt_cap smallint not null default 3 check (daily_prompt_cap between 0 and 10),
  digest_email text,
  target_weight_kg numeric(5,1) check (target_weight_kg > 0),
  -- Ejercicios de referencia fijados a mano (F8). Va aquí y no en exercises porque
  -- el catálogo es compartido y de solo lectura: la preferencia es de cada usuario.
  reference_exercise_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, digest_email)
  values (new.id, new.email);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Medidas ------------------------------------------------------------------

create table public.measurements (
  measurement_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'weight' check (kind in ('weight', 'waist', 'chest', 'arm', 'thigh')),
  value numeric(6,2) not null check (value > 0),
  measured_at timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index measurements_user_kind_measured_idx
  on public.measurements (user_id, kind, measured_at desc);

-- Catálogo de ejercicios (user_id nulo) y ejercicios propios ---------------

create table public.exercises (
  exercise_id uuid primary key default gen_random_uuid(),
  code text unique,
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null,
  muscle_group text,
  equipment text,
  difficulty text check (difficulty in ('Principiante', 'Intermedio', 'Avanzado')),
  description text,
  movement_pattern text check (movement_pattern in (
    'empuje', 'jalon', 'sentadilla', 'bisagra', 'zancada',
    'core', 'cardio', 'aislamiento', 'cuerpo_completo'
  )),
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (is_custom = (user_id is not null))
);

comment on column public.exercises.code is
  'Código estable del catálogo (ex_001...). Enlaza con public/exercise-images/<code>.jpg; nulo en ejercicios propios.';

create unique index exercises_catalog_name_idx
  on public.exercises (lower(name)) where user_id is null;
create unique index exercises_user_name_idx
  on public.exercises (user_id, lower(name)) where user_id is not null and deleted_at is null;

-- Rutinas ------------------------------------------------------------------

create table public.routines (
  routine_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (routine_id, user_id)
);

create index routines_user_idx on public.routines (user_id);

create table public.routine_exercises (
  routine_exercise_id uuid primary key default gen_random_uuid(),
  routine_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (exercise_id),
  sort_order smallint not null check (sort_order >= 1),
  target_sets smallint check (target_sets >= 1),
  target_reps_min smallint check (target_reps_min >= 1),
  target_reps_max smallint check (target_reps_max >= target_reps_min),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (routine_id, user_id) references public.routines (routine_id, user_id) on delete cascade
);

create index routine_exercises_routine_idx on public.routine_exercises (routine_id, user_id);
create index routine_exercises_exercise_idx on public.routine_exercises (exercise_id);
create index routine_exercises_user_idx on public.routine_exercises (user_id);
create unique index routine_exercises_sort_order_idx
  on public.routine_exercises (routine_id, sort_order) where deleted_at is null;

-- Entrenamiento: una sesión y una fila por serie ---------------------------

create table public.workouts (
  workout_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (workout_id, user_id),
  check (ended_at is null or ended_at >= started_at),
  foreign key (routine_id, user_id) references public.routines (routine_id, user_id)
    on delete set null (routine_id)
);

create index workouts_user_started_idx on public.workouts (user_id, started_at desc);
create index workouts_routine_idx on public.workouts (routine_id, user_id);

create table public.workout_sets (
  set_id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (exercise_id),
  set_number smallint not null check (set_number >= 1),
  reps smallint not null check (reps between 1 and 200),
  weight_kg numeric(6,2) not null check (weight_kg >= 0),
  rir smallint check (rir between 0 and 10),
  is_warmup boolean not null default false,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (workout_id, user_id) references public.workouts (workout_id, user_id) on delete cascade
);

comment on column public.workout_sets.rir is
  'Repeticiones que sobraron al terminar la serie (0 = hasta el límite).';

create index workout_sets_workout_idx on public.workout_sets (workout_id, user_id);
create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id, logged_at desc);
create index workout_sets_exercise_idx on public.workout_sets (exercise_id);

-- Actividades distintas al gimnasio ----------------------------------------

create table public.activities (
  activity_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('baile', 'natacion', 'defensa_personal', 'meditacion', 'otra')),
  done_at timestamptz not null default now(),
  minutes smallint not null check (minutes between 1 and 600),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index activities_user_done_idx on public.activities (user_id, done_at desc);

-- Alimentación -------------------------------------------------------------

create table public.meals (
  meal_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  eaten_at timestamptz not null default now(),
  moment text not null check (moment in ('desayuno', 'almuerzo', 'merienda', 'cena', 'otro')),
  description text not null check (length(trim(description)) > 0),
  kcal integer check (kcal between 0 and 10000),
  protein_g numeric(6,1) check (protein_g between 0 and 1000),
  is_estimated boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on column public.meals.kcal is 'Nulo si la estimación falló; la comida se guarda igual.';

create index meals_user_eaten_idx on public.meals (user_id, eaten_at desc);

create table public.food_preferences (
  preference_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  food text not null check (length(trim(food)) > 0),
  status text not null check (status in ('come', 'no_come', 'probando')),
  status_changed_at timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index food_preferences_user_food_idx
  on public.food_preferences (user_id, lower(food)) where deleted_at is null;

-- Contexto del día, saltos, avisos y bienestar ------------------------------

create table public.day_context (
  day_context_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  place text not null check (place in ('casa', 'oficina', 'otro')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

create table public.skips (
  skip_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('entrenamiento', 'comida', 'actividad')),
  planned_for timestamptz not null default now(),
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index skips_user_planned_idx on public.skips (user_id, planned_for desc);

create table public.prompts (
  prompt_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'recordatorio_comida', 'recordatorio_actividad', 'cierre_dia', 'pulso', 'experimento', 'sugerencia'
  )),
  status text not null default 'enviado'
    check (status in ('enviado', 'abierto', 'respondido', 'pospuesto', 'ignorado')),
  sent_at timestamptz not null default now(),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (prompt_id, user_id)
);

create index prompts_user_sent_idx on public.prompts (user_id, sent_at desc);

create table public.wellbeing_checks (
  check_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  prompt_id uuid,
  dimension text not null check (dimension in (
    'animo', 'energia', 'estres', 'sueno', 'apetito', 'dolor_muscular', 'motivacion'
  )),
  asked_at timestamptz not null default now(),
  answered_at timestamptz,
  value smallint check (value between 1 and 5),
  note text,
  created_at timestamptz not null default now(),
  check ((answered_at is null) = (value is null)),
  foreign key (prompt_id, user_id) references public.prompts (prompt_id, user_id)
    on delete set null (prompt_id)
);

comment on table public.wellbeing_checks is
  'No responder también es un dato: answered_at y value quedan nulos. Dato sensible, solo lo lee su dueño (RFC-017, 4.5).';

create index wellbeing_checks_user_asked_idx on public.wellbeing_checks (user_id, asked_at desc);
create index wellbeing_checks_prompt_idx on public.wellbeing_checks (prompt_id, user_id);

-- Experimentos, propuestas y resúmenes --------------------------------------

create table public.experiments (
  experiment_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  hypothesis text not null check (length(trim(hypothesis)) > 0),
  variable text not null,
  status text not null default 'propuesto'
    check (status in ('propuesto', 'pospuesto', 'rechazado', 'en_curso', 'cerrado')),
  proposed_at timestamptz not null default now(),
  started_on date,
  ends_on date,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or started_on is null or ends_on >= started_on)
);

create index experiments_user_proposed_idx on public.experiments (user_id, proposed_at desc);
create unique index experiments_one_running_idx
  on public.experiments (user_id) where status = 'en_curso';

create table public.suggestions (
  suggestion_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('alimentacion', 'alimento_nuevo', 'rutina')),
  content jsonb not null,
  status text not null default 'mostrada'
    check (status in ('mostrada', 'aceptada', 'pospuesta', 'rechazada')),
  shown_at timestamptz not null default now(),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

create index suggestions_user_shown_idx on public.suggestions (user_id, shown_at desc);

create table public.weekly_digests (
  digest_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  content jsonb not null,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table public.push_subscriptions (
  subscription_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Vistas derivadas: nunca fuente de verdad (RFC-017, 4.11) -------------------

create view public.workout_totals with (security_invoker = true) as
select
  w.workout_id,
  w.user_id,
  w.started_at,
  count(s.set_id) filter (where not s.is_warmup) as working_sets,
  coalesce(sum(s.reps * s.weight_kg) filter (where not s.is_warmup), 0) as volume_kg
from public.workouts w
left join public.workout_sets s
  on s.workout_id = w.workout_id and s.user_id = w.user_id and s.deleted_at is null
where w.deleted_at is null
group by w.workout_id, w.user_id, w.started_at;

create view public.set_strength with (security_invoker = true) as
select
  s.set_id,
  s.user_id,
  s.workout_id,
  s.exercise_id,
  s.logged_at,
  s.weight_kg,
  s.reps,
  round(s.weight_kg * (1 + s.reps / 30.0), 1) as estimated_1rm_kg
from public.workout_sets s
where s.deleted_at is null and not s.is_warmup and s.weight_kg > 0;

-- updated_at automático ------------------------------------------------------

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'measurements', 'exercises', 'routines', 'routine_exercises', 'workouts',
    'workout_sets', 'activities', 'meals', 'food_preferences', 'day_context', 'skips', 'experiments'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end
$$;

-- Seguridad: RLS en todas las tablas, solo el dueño --------------------------
-- Las tablas con borrado lógico no tienen política de DELETE: se marca deleted_at.
-- wellbeing_checks y push_subscriptions sí permiten borrar (RFC-017, 4.5).

do $$
declare
  spec record;
  operation text;
begin
  for spec in
    select * from (values
      ('profiles',          array['select', 'update']),
      ('measurements',      array['select', 'insert', 'update']),
      ('routines',          array['select', 'insert', 'update']),
      ('routine_exercises', array['select', 'insert', 'update']),
      ('workouts',          array['select', 'insert', 'update']),
      ('workout_sets',      array['select', 'insert', 'update']),
      ('activities',        array['select', 'insert', 'update']),
      ('meals',             array['select', 'insert', 'update']),
      ('food_preferences',  array['select', 'insert', 'update']),
      ('day_context',       array['select', 'insert', 'update']),
      ('skips',             array['select', 'insert', 'update']),
      ('prompts',           array['select', 'insert', 'update']),
      ('wellbeing_checks',  array['select', 'insert', 'update', 'delete']),
      ('experiments',       array['select', 'insert', 'update']),
      ('suggestions',       array['select', 'insert', 'update']),
      ('weekly_digests',    array['select']),
      ('push_subscriptions', array['select', 'insert', 'update', 'delete'])
    ) as t(table_name, operations)
  loop
    execute format('alter table public.%I enable row level security', spec.table_name);
    foreach operation in array spec.operations loop
      if operation = 'select' then
        execute format(
          'create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))',
          spec.table_name || '_select_own', spec.table_name);
      elsif operation = 'insert' then
        execute format(
          'create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))',
          spec.table_name || '_insert_own', spec.table_name);
      elsif operation = 'update' then
        execute format(
          'create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
          spec.table_name || '_update_own', spec.table_name);
      elsif operation = 'delete' then
        execute format(
          'create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))',
          spec.table_name || '_delete_own', spec.table_name);
      end if;
    end loop;
  end loop;
end
$$;

alter table public.exercises enable row level security;

create policy exercises_select on public.exercises
  for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy exercises_insert_own on public.exercises
  for insert to authenticated
  with check (user_id = (select auth.uid()) and is_custom);

create policy exercises_update_own on public.exercises
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and is_custom);

-- Sin sesión no se ve nada.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
