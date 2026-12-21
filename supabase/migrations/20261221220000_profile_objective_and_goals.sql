alter table public.profiles
  add column goal_type text check (goal_type in ('subir', 'mantener', 'bajar')),
  add column weekly_pace_kg numeric check (weekly_pace_kg >= 0 and weekly_pace_kg <= 1.5),
  add column height_cm smallint check (height_cm between 100 and 250),
  add column birth_year smallint check (birth_year between 1920 and 2020),
  add column sex text check (sex in ('hombre', 'mujer')),
  add column activity_level text check (activity_level in ('sedentario', 'ligero', 'moderado', 'alto')),
  add column goal_kcal integer check (goal_kcal between 800 and 8000),
  add column goal_protein_g integer check (goal_protein_g between 20 and 400),
  add column goals_rationale text,
  add column goals_updated_at timestamptz;

comment on column public.profiles.goal_type is 'Objetivo de peso de la persona: subir, mantener o bajar.';
comment on column public.profiles.weekly_pace_kg is 'Ritmo deseado de cambio de peso, en kg por semana.';
comment on column public.profiles.goal_kcal is 'Meta diaria de calorías. Sale de la sugerencia del modelo o se edita a mano.';
comment on column public.profiles.goal_protein_g is 'Meta diaria de proteína en gramos.';
comment on column public.profiles.goals_rationale is 'Explicación que dio el modelo al sugerir las metas.';
