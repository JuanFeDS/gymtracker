-- Cada comida guarda a qué día pertenece: el día no termina a medianoche, sino al cerrarlo o a las 4 a. m.
alter table public.meals add column day date;

update public.meals as meal
set day = (meal.eaten_at at time zone coalesce(
  (select timezone from public.profiles where profiles.user_id = meal.user_id), 'America/Bogota'
))::date;

-- Cubre las versiones instaladas que aún no envían el día y las copias anteriores a esta columna.
create function public.set_meal_day()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  zone text;
begin
  if new.day is null then
    select timezone into zone from public.profiles where user_id = new.user_id;
    new.day := ((new.eaten_at at time zone coalesce(zone, 'America/Bogota')) - interval '4 hours')::date;
  end if;
  return new;
end;
$$;
revoke execute on function public.set_meal_day() from public, anon, authenticated;

create trigger meals_set_day before insert on public.meals for each row execute function public.set_meal_day();

alter table public.meals alter column day set not null;
create index meals_user_day_idx on public.meals (user_id, day);
