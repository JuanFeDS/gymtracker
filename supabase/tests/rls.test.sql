-- Con dos cuentas sintéticas: ninguna puede leer, cambiar ni borrar lo de la otra. Todo se revierte.
begin;

do $$
declare
  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  tabla text;
  visibles bigint;
  afectadas bigint;
begin
  insert into auth.users (id, email) values (ana, 'ana@example.test'), (beto, 'beto@example.test');
  insert into public.measurements (user_id, kind, value) values (ana, 'weight', 70);

  perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
  set local role authenticated;

  foreach tabla in array array['profiles','measurements','meals','workouts','workout_sets','sleep_logs','wellbeing_checks','daily_reports','prompts','push_subscriptions'] loop
    execute format('select count(*) from public.%I where user_id = $1', tabla) into visibles using ana;
    if visibles > 0 then raise exception 'Fuga de lectura en %', tabla; end if;
  end loop;

  update public.measurements set value = 1 where user_id = ana;
  get diagnostics afectadas = row_count;
  if afectadas > 0 then raise exception 'Otra cuenta pudo cambiar un registro ajeno'; end if;

  begin
    insert into public.measurements (user_id, kind, value) values (ana, 'weight', 1);
    raise exception 'Otra cuenta pudo escribir a nombre ajeno';
  exception when insufficient_privilege then null;
  end;

  set local role anon;
  begin
    select count(*) into visibles from public.measurements;
    if visibles > 0 then raise exception 'Sin sesión se leen registros'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
