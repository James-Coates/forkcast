-- Forkcast household schema.
-- Run this in the Supabase SQL editor (or `supabase db push` if you use the CLI).
-- The app server writes with the service role. Phones only read, through these policies,
-- so realtime can stream the shared list.

create extension if not exists pgcrypto;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  token_hash text not null unique,
  token_prefix text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_used_at timestamptz
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null,
  summary text not null default '',
  ingredients jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  hidden_veg_notes text not null default '',
  hidden_veg jsonb not null default '[]'::jsonb,
  is_batch_cook boolean not null default false,
  batch_multiplier numeric not null default 2,
  meal_type text not null default 'dinner' check (meal_type in ('dinner', 'lunch')),
  favourite boolean not null default true,
  servings integer,
  prep_minutes integer,
  cook_minutes integer,
  tags text[] not null default '{}',
  source text not null default 'manual' check (source in ('manual', 'suggestion')),
  created_by_label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_cooked_on timestamptz
);

create table public.recipe_feedback (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  sentiment text not null check (sentiment in ('loved', 'mixed', 'refused')),
  note text not null default '',
  created_by_label text not null,
  created_at timestamptz not null default now()
);

create table public.staples (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  section text not null,
  quantity numeric,
  unit text,
  mode text not null check (mode in ('always', 'ask', 'off'))
);

create table public.weeks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  starts_on date not null,
  status text not null check (status in ('active', 'done')),
  staple_decisions jsonb not null default '{}'::jsonb,
  dismissals jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create unique index weeks_one_active on public.weeks (household_id) where status = 'active';

create table public.week_meals (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  position integer not null default 0,
  created_by_label text not null,
  created_at timestamptz not null default now(),
  unique (week_id, recipe_id)
);

create table public.list_inputs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  week_id uuid not null references public.weeks (id) on delete cascade,
  name text not null,
  quantity numeric,
  unit text,
  section text,
  source text not null check (source in ('one_off', 'rollover')),
  recipe_id uuid references public.recipes (id) on delete set null,
  added_by_label text not null,
  created_at timestamptz not null default now()
);

create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  week_id uuid not null references public.weeks (id) on delete cascade,
  item_key text not null,
  name text not null,
  quantity numeric,
  unit text,
  base_quantity numeric,
  base_unit text,
  section text not null,
  sources jsonb not null default '[]'::jsonb,
  detail text not null default '',
  added_by_label text not null,
  checked boolean not null default false,
  checked_at timestamptz,
  checked_by_label text,
  created_at timestamptz not null default now()
);

create index profiles_household on public.profiles (household_id);
create index recipes_household on public.recipes (household_id);
create index list_items_household on public.list_items (household_id);
create index list_inputs_week on public.list_inputs (week_id);
create index api_tokens_hash on public.api_tokens (token_hash);

alter table public.households enable row level security;
alter table public.profiles enable row level security;
alter table public.api_tokens enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_feedback enable row level security;
alter table public.staples enable row level security;
alter table public.weeks enable row level security;
alter table public.week_meals enable row level security;
alter table public.list_inputs enable row level security;
alter table public.list_items enable row level security;

-- security definer so the policy on profiles does not recurse.
create or replace function public.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select household_id from public.profiles where id = auth.uid()
$$;

revoke all on function public.current_household_id() from public;
grant execute on function public.current_household_id() to authenticated;

create policy households_read on public.households
  for select to authenticated using (id = public.current_household_id());

create policy profiles_read on public.profiles
  for select to authenticated using (household_id = public.current_household_id());

create policy recipes_read on public.recipes
  for select to authenticated using (household_id = public.current_household_id());

create policy feedback_read on public.recipe_feedback
  for select to authenticated using (household_id = public.current_household_id());

create policy staples_read on public.staples
  for select to authenticated using (household_id = public.current_household_id());

create policy weeks_read on public.weeks
  for select to authenticated using (household_id = public.current_household_id());

create policy meals_read on public.week_meals
  for select to authenticated using (household_id = public.current_household_id());

create policy inputs_read on public.list_inputs
  for select to authenticated using (household_id = public.current_household_id());

create policy items_read on public.list_items
  for select to authenticated using (household_id = public.current_household_id());

-- No write policies. The server uses the service role, which bypasses RLS.
-- Tokens have no select policy, so the hash never reaches the browser.

grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;

alter table public.list_items replica identity full;
alter table public.list_inputs replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.list_items;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.list_inputs;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
