alter table public.prompts
  add column if not exists dimension text
  check (dimension in ('animo', 'energia', 'estres', 'apetito', 'dolor_muscular', 'motivacion'));

update public.prompts p
set dimension = c.dimension
from public.wellbeing_checks c
where c.prompt_id = p.prompt_id and p.dimension is null;

alter table public.push_subscriptions
  add column if not exists platform text not null default 'web' check (platform in ('web', 'android')),
  alter column p256dh drop not null,
  alter column auth drop not null,
  add constraint push_subscriptions_web_keys check (platform <> 'web' or (p256dh is not null and auth is not null));
