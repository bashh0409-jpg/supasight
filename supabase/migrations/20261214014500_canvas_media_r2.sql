alter table public.project_canvas_images
  add column if not exists storage_provider text not null default 'supabase';

alter table public.project_canvas_images
  drop constraint if exists project_canvas_images_storage_provider_check;

alter table public.project_canvas_images
  add constraint project_canvas_images_storage_provider_check
  check (storage_provider in ('supabase', 'r2'));

notify pgrst, 'reload schema';
