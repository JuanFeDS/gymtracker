alter table public.daily_reports drop column tomorrow_place;
alter table public.daily_reports add column tomorrow_gym_available boolean not null default true;
comment on column public.daily_reports.tomorrow_gym_available is 'Si la persona dijo que podrá ir al gimnasio al día siguiente; condiciona el plan de entrenamiento.';
