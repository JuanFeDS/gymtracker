alter table public.profiles
  add column gym_days_per_week smallint check (gym_days_per_week between 1 and 7);

comment on column public.profiles.gym_days_per_week is 'Meta de días de gimnasio por semana.';
