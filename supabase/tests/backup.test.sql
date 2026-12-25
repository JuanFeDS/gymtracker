-- La copia diaria se puede restaurar, nadie de la app la lee y muere con la cuenta. Todo se revierte.
begin;

do $$
declare
  ana uuid := gen_random_uuid();
  ejercicio uuid;
  entreno uuid;
  copia timestamptz;
  antes jsonb;
  despues jsonb;
  rol text;
  falta text;
begin
  insert into auth.users (id, email, created_at) values (ana, 'ana-copia@example.test', now());
  insert into public.profiles (user_id) values (ana) on conflict (user_id) do nothing;
  insert into public.meals (user_id, moment, description) values (ana, 'desayuno', 'arepa');
  insert into public.exercises (user_id, name, category, muscle_group, is_custom) values (ana, 'Remo de copia', 'Fuerza', 'Espalda', true) returning exercise_id into ejercicio;
  insert into public.workouts (user_id) values (ana) returning workout_id into entreno;
  insert into public.workout_sets (user_id, workout_id, exercise_id, set_number, reps, weight_kg) values (ana, entreno, ejercicio, 1, 8, 60);

  insert into backup.rows values (now() - interval '8 days', 'meals', '{}'::jsonb);
  perform backup.take_snapshot();
  if exists (select 1 from backup.rows where taken_at < now() - interval '7 days') then raise exception 'No se borran las copias viejas'; end if;
  select ran_at into copia from public.job_runs where job = 'copia';

  select jsonb_agg(to_jsonb(s)) into antes from public.workout_sets s where user_id = ana;
  delete from public.workouts where user_id = ana;
  delete from public.exercises where user_id = ana;
  delete from public.meals where user_id = ana;
  if backup.restore_user(ana, copia) <> 4 then raise exception 'La restauración no devolvió lo borrado'; end if;
  select jsonb_agg(to_jsonb(s)) into despues from public.workout_sets s where user_id = ana;
  if antes is distinct from despues then raise exception 'La serie restaurada no es igual a la original'; end if;

  -- Solo tablas: las vistas también tienen user_id y no se restauran.
  select string_agg(c.table_name, ', ') into falta from information_schema.columns c
  join information_schema.tables t using (table_schema, table_name)
  where c.table_schema = 'public' and c.column_name = 'user_id' and t.table_type = 'BASE TABLE'
    and position(quote_literal(c.table_name) in pg_get_functiondef('backup.restore_user(uuid, timestamptz)'::regprocedure)) = 0;
  if falta is not null then raise exception 'La restauración no incluye: %', falta; end if;

  foreach rol in array array['anon', 'authenticated', 'service_role'] loop
    if has_schema_privilege(rol, 'backup', 'USAGE') then raise exception '% puede entrar al esquema de copias', rol; end if;
  end loop;

  delete from auth.users where id = ana;
  if exists (select 1 from backup.rows where data->>'user_id' = ana::text) then raise exception 'Quedan copias de una cuenta borrada'; end if;
end $$;

rollback;
