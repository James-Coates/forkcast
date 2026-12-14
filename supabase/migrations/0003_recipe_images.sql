-- Meal photos live in the public recipe-images bucket.
-- Starter files: recipe-images/starter/<recipe-id>.webp
-- Generated files: recipe-images/<household-id>/<recipe-id>.webp
-- The service role bypasses storage RLS, so there is no write policy.

alter table public.recipes add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recipe-images',
  'recipe-images',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "recipe images are public" on storage.objects;
create policy "recipe images are public"
on storage.objects for select
to public
using (bucket_id = 'recipe-images');
