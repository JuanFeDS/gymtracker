-- Tope de tamaño a lo que una cuenta puede escribir: sin él, una sola sesión puede llenar la base.
-- Los topes quedan por encima de los de la interfaz.
do $$
declare
  limite record;
begin
  for limite in
    select * from (values
      ('activities', 'note', 1000),
      ('daily_reports', 'tomorrow_note', 1000),
      ('day_context', 'note', 1000),
      ('exercises', 'name', 120),
      ('exercises', 'code', 80),
      ('exercises', 'category', 80),
      ('exercises', 'muscle_group', 80),
      ('exercises', 'equipment', 80),
      ('exercises', 'description', 1000),
      ('experiments', 'hypothesis', 1000),
      ('experiments', 'variable', 120),
      ('food_preferences', 'food', 120),
      ('food_preferences', 'note', 1000),
      ('meals', 'description', 1000),
      ('measurements', 'note', 1000),
      ('profiles', 'display_name', 80),
      ('profiles', 'digest_email', 320),
      ('profiles', 'goals_rationale', 4000),
      ('profiles', 'terms_version', 40),
      ('profiles', 'timezone', 80),
      ('push_subscriptions', 'endpoint', 2048),
      ('push_subscriptions', 'p256dh', 200),
      ('push_subscriptions', 'auth', 100),
      ('push_subscriptions', 'user_agent', 1000),
      ('routines', 'name', 120),
      ('routines', 'notes', 1000),
      ('skips', 'reason', 1000),
      ('wellbeing_checks', 'note', 1000),
      ('workouts', 'notes', 1000),
      ('daily_reports', 'content', 50000),
      ('experiments', 'result', 20000),
      ('suggestions', 'content', 20000),
      ('profiles', 'prompt_windows', 4000),
      ('profiles', 'reference_exercise_ids', 2000)
    ) as topes (tabla, columna, maximo)
  loop
    -- ::text mide igual los textos, los jsonb y los arreglos.
    execute format('alter table public.%I add constraint %I check (char_length(%I::text) <= %s)',
      limite.tabla, limite.tabla || '_' || limite.columna || '_max', limite.columna, limite.maximo);
  end loop;
end $$;
