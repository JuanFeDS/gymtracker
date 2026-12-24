-- El cupo lo consume solo el servidor: así nadie puede gastarlo sin usar la app.
create function public.consume_ai_quota_for(target uuid, quota_kind text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  user_limit integer := case quota_kind when 'comida' then 30 when 'resumen' then 5 when 'meta' then 5 end;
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

revoke all on function public.consume_ai_quota_for(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_ai_quota_for(uuid, text) to service_role;

-- Solo servicios de avisos conocidos: la función envía peticiones a esta dirección.
alter table public.push_subscriptions
  add constraint push_subscriptions_known_service check (
    platform <> 'web'
    or endpoint ~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))/'
  );
