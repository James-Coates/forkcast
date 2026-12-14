-- Meal slot, favourite flag, and the timing notes that come with a seeded recipe.
-- Safe to run after 0001_init.sql, including when that file already created the columns.

alter table public.recipes add column if not exists hidden_veg jsonb not null default '[]'::jsonb;
alter table public.recipes add column if not exists meal_type text not null default 'dinner';
alter table public.recipes add column if not exists favourite boolean not null default true;
alter table public.recipes add column if not exists servings integer;
alter table public.recipes add column if not exists prep_minutes integer;
alter table public.recipes add column if not exists cook_minutes integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'recipes_meal_type_check') then
    alter table public.recipes
      add constraint recipes_meal_type_check check (meal_type in ('dinner', 'lunch'));
  end if;
end $$;
