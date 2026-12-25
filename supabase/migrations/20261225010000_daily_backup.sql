-- Copia diaria dentro de la base: protege de borrados y cambios por error, no de perder el proyecto.
-- El esquema no se expone en la API y ningún rol de la app puede leerlo.
create schema backup;
revoke all on schema backup from public, anon, authenticated, service_role;

create table backup.rows (
  taken_at timestamptz not null,
  table_name text not null,
  data jsonb not null
);
create index rows_taken_at_table_name_idx on backup.rows (taken_at, table_name);
alter table backup.rows enable row level security;
revoke all on backup.rows from public, anon, authenticated, service_role;

create function backup.take_snapshot()
returns void
language plpgsql
set search_path = ''
as $$
declare
  moment timestamptz := clock_timestamp();
  target text;
  copied bigint;
  total bigint := 0;
begin
  for target in select tablename from pg_catalog.pg_tables where schemaname = 'public' and tablename <> 'job_runs' loop
    execute format('insert into backup.rows select $1, %L, to_jsonb(source) from public.%I as source', target, target) using moment;
    get diagnostics copied = row_count;
    total := total + copied;
  end loop;
  -- Seis días y medio: con una corrida diaria ninguna copia llega a cumplir siete.
  delete from backup.rows where taken_at < moment - interval '6 days 12 hours';
  insert into public.job_runs (job, ran_at, sent) values ('copia', moment, total)
  on conflict (job) do update set ran_at = excluded.ran_at, sent = excluded.sent;
end;
$$;
revoke execute on function backup.take_snapshot() from public;

-- Devuelve lo que falte de una persona; nunca sobrescribe filas que siguen en la base.
create function backup.restore_user(person uuid, moment timestamptz)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  target text;
  restored bigint;
  total bigint := 0;
begin
  -- En orden de dependencias: primero las tablas a las que otras apuntan.
  foreach target in array array[
    'profiles', 'activities', 'ai_usage', 'daily_reports', 'day_context', 'exercises', 'experiments', 'food_preferences',
    'meals', 'measurements', 'prompts', 'push_subscriptions', 'routines', 'skips', 'sleep_logs', 'suggestions',
    'weekly_digests', 'routine_exercises', 'workouts', 'wellbeing_checks', 'workout_sets'
  ] loop
    execute format(
      'insert into public.%I select (jsonb_populate_record(null::public.%I, data)).* from backup.rows '
      'where taken_at = $1 and table_name = %L and data->>''user_id'' = $2 on conflict do nothing',
      target, target, target
    ) using moment, person::text;
    get diagnostics restored = row_count;
    total := total + restored;
  end loop;
  return total;
end;
$$;
revoke execute on function backup.restore_user(uuid, timestamptz) from public;

-- Eliminar la cuenta borra también sus copias.
create function backup.forget_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from backup.rows where data->>'user_id' = old.id::text;
  return old;
end;
$$;
revoke execute on function backup.forget_user() from public;

create trigger forget_backups after delete on auth.users for each row execute function backup.forget_user();

select cron.schedule('copia-diaria', '0 8 * * *', 'select backup.take_snapshot()');
select backup.take_snapshot();
