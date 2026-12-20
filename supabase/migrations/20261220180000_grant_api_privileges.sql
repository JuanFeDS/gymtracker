-- Este proyecto no da permisos por defecto a authenticated ni a service_role sobre las tablas
-- nuevas (solo REFERENCES, TRIGGER y TRUNCATE), así que las políticas RLS no bastan: hacen
-- falta GRANT explícitos. Se dan solo las operaciones que cada tabla permite por RLS.
-- anon no recibe nada.

grant select, update on public.profiles to authenticated;

grant select, insert, update on
  public.measurements, public.exercises, public.routines, public.routine_exercises,
  public.workouts, public.workout_sets, public.activities, public.meals,
  public.food_preferences, public.day_context, public.skips, public.prompts,
  public.experiments, public.suggestions
to authenticated;

grant select, insert, update, delete on public.wellbeing_checks, public.push_subscriptions to authenticated;

grant select on public.weekly_digests, public.workout_totals, public.set_strength to authenticated;

grant all on all tables in schema public to service_role;
