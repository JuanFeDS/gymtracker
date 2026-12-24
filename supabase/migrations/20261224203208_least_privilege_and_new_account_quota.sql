-- TRUNCATE no pasa por las políticas de fila: las cuentas no necesitan ese permiso ni los otros dos.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- Las cuentas de menos de un día tienen menos cupo: así unas pocas recién creadas no agotan el de todos.
create or replace function public.consume_ai_quota_for(target uuid, quota_kind text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  newcomer boolean := exists (select 1 from auth.users where id = target and created_at > now() - interval '1 day');
  user_limit integer := case quota_kind
    when 'comida' then case when newcomer then 10 else 30 end
    when 'resumen' then case when newcomer then 2 else 5 end
    when 'meta' then case when newcomer then 2 else 5 end
  end;
  global_limit constant integer := 500;
  total integer;
begin
  if target is null or user_limit is null then
    return 'user';
  end if;
  select coalesce(sum(used), 0) into total from public.ai_usage where day = today;
  if total >= global_limit then
    return 'full';
  end if;
  insert into public.ai_usage as usage (user_id, day, kind, used)
  values (target, today, quota_kind, 1)
  on conflict (user_id, day, kind) do update set used = usage.used + 1 where usage.used < user_limit;
  if not found then
    return 'user';
  end if;
  return case when total + 1 = global_limit * 8 / 10 then 'near' else 'ok' end;
end;
$$;
