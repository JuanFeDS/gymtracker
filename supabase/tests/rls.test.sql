-- Con dos cuentas sintéticas: ninguna puede leer, cambiar ni borrar lo de la otra. Todo se revierte.
begin;

do $$
declare
  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  ejercicio uuid;
  entreno uuid;
  tabla text;
  visibles bigint;
  afectadas bigint;
  tablas constant text[] := array['profiles','measurements','meals','exercises','workouts','workout_sets','sleep_logs','wellbeing_checks','daily_reports','prompts','push_subscriptions'];
begin
  insert into auth.users (id, email, created_at) values (ana, 'ana@example.test', now()), (beto, 'beto@example.test', now() - interval '2 days');
  insert into public.profiles (user_id) values (ana) on conflict (user_id) do nothing;
  insert into public.measurements (user_id, kind, value) values (ana, 'weight', 70);
  insert into public.meals (user_id, moment, description) values (ana, 'desayuno', 'arepa');
  insert into public.exercises (user_id, name, category, muscle_group, is_custom) values (ana, 'Remo de prueba', 'Fuerza', 'Espalda', true) returning exercise_id into ejercicio;
  insert into public.workouts (user_id) values (ana) returning workout_id into entreno;
  insert into public.workout_sets (user_id, workout_id, exercise_id, set_number, reps, weight_kg) values (ana, entreno, ejercicio, 1, 8, 60);
  insert into public.sleep_logs (user_id, day, hours) values (ana, current_date, 8);
  insert into public.wellbeing_checks (user_id, dimension, value, asked_at, answered_at) values (ana, 'animo', 4, now(), now());
  insert into public.daily_reports (user_id, day, tomorrow_gym_available, content) values (ana, current_date, true, '{}'::jsonb);
  insert into public.prompts (user_id, kind) values (ana, 'cierre_dia');
  insert into public.push_subscriptions (user_id, endpoint, platform) values (ana, 'token-de-ana', 'android');

  -- Ana ve lo suyo: sin esto las comprobaciones siguientes pasarían con tablas vacías.
  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach tabla in array tablas loop
    execute format('select count(*) from public.%I where user_id = $1', tabla) into visibles using ana;
    if visibles = 0 then raise exception 'La dueña no ve sus datos en %', tabla; end if;
  end loop;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
  set local role authenticated;

  foreach tabla in array tablas loop
    execute format('select count(*) from public.%I where user_id = $1', tabla) into visibles using ana;
    if visibles > 0 then raise exception 'Fuga de lectura en %', tabla; end if;

    begin
      execute format('update public.%I set user_id = user_id where user_id = $1', tabla) using ana;
      get diagnostics afectadas = row_count;
      if afectadas > 0 then raise exception 'Otra cuenta pudo cambiar datos en %', tabla; end if;
    exception when insufficient_privilege then null;
    end;

    begin
      execute format('delete from public.%I where user_id = $1', tabla) using ana;
      get diagnostics afectadas = row_count;
      if afectadas > 0 then raise exception 'Otra cuenta pudo borrar datos en %', tabla; end if;
    exception when insufficient_privilege then null;
    end;
  end loop;

  begin
    insert into public.measurements (user_id, kind, value) values (ana, 'weight', 1);
    raise exception 'Otra cuenta pudo escribir a nombre ajeno';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.consume_ai_quota_for(ana, 'comida');
    raise exception 'Una sesión pudo gastar cupo de otra cuenta';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.consume_ai_quota('comida');
    raise exception 'Una sesión pudo usar la función de cupo antigua';
  exception when insufficient_privilege then null;
  end;

  set local role service_role;
  if public.consume_ai_quota_for(ana, 'comida') <> 'ok' then raise exception 'El servidor no pudo consumir cupo'; end if;

  -- Una cuenta recién creada tiene 10 comidas al día: ya usó una.
  for intento in 2..10 loop
    if public.consume_ai_quota_for(ana, 'comida') <> 'ok' then raise exception 'Se agotó el cupo antes de tiempo'; end if;
  end loop;
  if public.consume_ai_quota_for(ana, 'comida') <> 'user' then raise exception 'La cuenta nueva pasó su cupo'; end if;

  set local role postgres;
  foreach tabla in array tablas loop
    if has_table_privilege('authenticated', 'public.' || tabla, 'TRUNCATE') then raise exception 'Una sesión puede vaciar %', tabla; end if;
  end loop;

  set local role anon;
  foreach tabla in array tablas loop
    begin
      execute format('select count(*) from public.%I', tabla) into visibles;
      if visibles > 0 then raise exception 'Sin sesión se lee %', tabla; end if;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;

-- Los textos tienen tope: justo en el límite entra, uno más no.
do $$
declare
  carla uuid := gen_random_uuid();
begin
  -- El bloque anterior termina sin sesión.
  reset role;
  insert into auth.users (id, email, created_at) values (carla, 'carla@example.test', now());
  perform set_config('request.jwt.claims', json_build_object('sub', carla, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.meals (user_id, moment, description) values (carla, 'cena', repeat('a', 1000));
  begin
    insert into public.meals (user_id, moment, description) values (carla, 'cena', repeat('a', 1001));
    raise exception 'Se acepta un texto sin tope';
  exception when check_violation then null;
  end;
  reset role;
end $$;

-- Una comida sin día toma el de su hora, contando que el día termina a las 4 a. m.
do $$
declare
  dora uuid := gen_random_uuid();
  dias date[];
begin
  reset role;
  insert into auth.users (id, email, created_at) values (dora, 'dora@example.test', now());
  perform set_config('request.jwt.claims', json_build_object('sub', dora, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.meals (user_id, moment, description, eaten_at) values
    (dora, 'cena', 'antes del corte', '2026-03-10 03:59-05'),
    (dora, 'desayuno', 'en el corte', '2026-03-10 04:00-05');
  insert into public.meals (user_id, moment, description, eaten_at, day) values
    (dora, 'cena', 'con dia elegido', '2026-03-10 00:30-05', '2026-03-10');
  select array_agg(day order by description) into dias from public.meals where user_id = dora;
  if dias <> array['2026-03-09', '2026-03-10', '2026-03-10']::date[] then
    raise exception 'El día de las comidas salió mal: %', dias;
  end if;
  reset role;
end $$;

-- Toda tabla pública, también las que aún no usa la app: con RLS, sin acceso anónimo y con políticas atadas a quien pide.
do $$
declare
  falta text;
begin
  select string_agg(tablename, ', ') into falta from pg_tables where schemaname = 'public' and not rowsecurity;
  if falta is not null then raise exception 'Sin RLS: %', falta; end if;

  -- Por oid: el nombre armado desde pg_tables se evalúa también para otros esquemas.
  select string_agg(relname, ', ') into falta from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and has_table_privilege('anon', oid, 'SELECT, INSERT, UPDATE, DELETE');
  if falta is not null then raise exception 'Con acceso anónimo: %', falta; end if;

  select string_agg(tablename || '.' || policyname, ', ') into falta from pg_policies
  where schemaname = 'public' and coalesce(qual, '') || coalesce(with_check, '') not like '%auth.uid%';
  if falta is not null then raise exception 'Políticas que no miran quién pide: %', falta; end if;
end $$;

rollback;
