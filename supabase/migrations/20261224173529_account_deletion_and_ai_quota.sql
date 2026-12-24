alter table public.daily_reports
  drop constraint daily_reports_user_id_fkey,
  add constraint daily_reports_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (kind in ('comida', 'resumen', 'meta')),
  used integer not null default 0,
  primary key (user_id, day, kind)
);

-- Sin políticas ni GRANT: solo se escribe a través de consume_ai_quota.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create function public.consume_ai_quota(quota_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  user_limit integer := case quota_kind when 'comida' then 30 when 'resumen' then 5 when 'meta' then 5 end;
  global_limit constant integer := 500;
begin
  if caller is null or user_limit is null then
    return false;
  end if;
  if (select coalesce(sum(used), 0) from public.ai_usage where day = today) >= global_limit then
    return false;
  end if;
  insert into public.ai_usage as usage (user_id, day, kind, used)
  values (caller, today, quota_kind, 1)
  on conflict (user_id, day, kind) do update set used = usage.used + 1 where usage.used < user_limit;
  return found;
end;
$$;

revoke all on function public.consume_ai_quota(text) from public, anon;
grant execute on function public.consume_ai_quota(text) to authenticated;
