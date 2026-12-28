alter table public.project_canvas_images
  add column if not exists layer_transform jsonb not null default '{}'::jsonb
    check (jsonb_typeof(layer_transform) = 'object');

create or replace function public.apply_canvas_image_changes(
  target_project_id uuid,
  upsert_images jsonb,
  delete_image_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  images jsonb := coalesce(upsert_images, '[]'::jsonb);
  deletes uuid[] := coalesce(delete_image_ids, array[]::uuid[]);
  changed_count integer;
begin
  if not exists (
    select 1
    from public.projects
    where id = target_project_id
      and user_id = (select auth.uid())
  ) then
    raise exception 'You do not have permission to change images in this project.'
      using errcode = '42501';
  end if;

  if jsonb_typeof(images) <> 'array' then
    raise exception 'The image changes are invalid.'
      using errcode = '22023';
  end if;

  with input as (
    select *
    from jsonb_to_recordset(images) as image(
      id uuid,
      storage_path text,
      storage_provider text,
      source_url text,
      file_name text,
      mime_type text,
      file_size bigint,
      x double precision,
      y double precision,
      width double precision,
      height double precision,
      aspect_locked boolean,
      layer_transform jsonb,
      created_at timestamptz
    )
  ),
  saved as (
    insert into public.project_canvas_images as canvas_image (
      id,
      project_id,
      storage_path,
      storage_provider,
      source_url,
      file_name,
      mime_type,
      file_size,
      x,
      y,
      width,
      height,
      aspect_locked,
      layer_transform,
      created_at
    )
    select
      input.id,
      target_project_id,
      input.storage_path,
      coalesce(input.storage_provider, 'supabase'),
      input.source_url,
      input.file_name,
      input.mime_type,
      input.file_size,
      input.x,
      input.y,
      input.width,
      input.height,
      coalesce(input.aspect_locked, false),
      coalesce(input.layer_transform, '{}'::jsonb),
      coalesce(input.created_at, now())
    from input
    on conflict (id) do update
    set
      file_name = excluded.file_name,
      x = excluded.x,
      y = excluded.y,
      width = excluded.width,
      height = excluded.height,
      aspect_locked = excluded.aspect_locked,
      layer_transform = excluded.layer_transform
    where canvas_image.project_id = target_project_id
    returning 1
  )
  select count(*) into changed_count from saved;

  if changed_count <> jsonb_array_length(images) then
    raise exception 'One or more images could not be found in this project.'
      using errcode = '42501';
  end if;

  delete from public.project_canvas_images
  where project_id = target_project_id
    and id = any(deletes);
  get diagnostics changed_count = row_count;

  if changed_count <> cardinality(deletes) then
    raise exception 'One or more images could not be found in this project.'
      using errcode = '42501';
  end if;
end;
$$;

notify pgrst, 'reload schema';
