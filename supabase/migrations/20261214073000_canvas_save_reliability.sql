-- Canvas save reliability: match the app's zoom range, detect saves from stale
-- tabs, apply undo/redo image changes atomically, and find orphaned media.

alter table public.project_canvas_states
  drop constraint if exists project_canvas_states_zoom_check;

alter table public.project_canvas_states
  add constraint project_canvas_states_zoom_check
  check (zoom between 0.01 and 2);

alter table public.project_canvas_states
  add column if not exists revision bigint not null default 1;

create or replace function public.bump_project_canvas_state_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.revision := 1;
  else
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

drop trigger if exists bump_project_canvas_state_revision
  on public.project_canvas_states;
create trigger bump_project_canvas_state_revision
  before insert or update on public.project_canvas_states
  for each row execute function public.bump_project_canvas_state_revision();

-- Saves the whole canvas state only when the caller last saw expected_revision
-- (0 when the project has no saved state yet). Raises PT409 for a stale save.
create or replace function public.save_project_canvas_state(
  target_project_id uuid,
  expected_revision bigint,
  next_shapes jsonb,
  next_item_order jsonb,
  next_pan_x double precision,
  next_pan_y double precision,
  next_zoom double precision,
  next_grid_visible boolean,
  next_grid_opacity integer,
  next_snap_to_grid boolean
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_revision bigint;
begin
  if not exists (
    select 1
    from public.projects
    where id = target_project_id
      and user_id = (select auth.uid())
  ) then
    raise exception 'You do not have permission to change this project''s canvas.'
      using errcode = '42501';
  end if;

  insert into public.project_canvas_states as canvas_state (
    project_id,
    shapes,
    item_order,
    pan_x,
    pan_y,
    zoom,
    grid_visible,
    grid_opacity,
    snap_to_grid,
    updated_at
  )
  values (
    target_project_id,
    next_shapes,
    next_item_order,
    next_pan_x,
    next_pan_y,
    next_zoom,
    next_grid_visible,
    next_grid_opacity,
    next_snap_to_grid,
    now()
  )
  on conflict (project_id) do update
  set
    shapes = excluded.shapes,
    item_order = excluded.item_order,
    pan_x = excluded.pan_x,
    pan_y = excluded.pan_y,
    zoom = excluded.zoom,
    grid_visible = excluded.grid_visible,
    grid_opacity = excluded.grid_opacity,
    snap_to_grid = excluded.snap_to_grid,
    updated_at = now()
  where canvas_state.revision = expected_revision
  returning canvas_state.revision into saved_revision;

  if saved_revision is null then
    raise exception 'This canvas was changed in another tab or window.'
      using errcode = 'PT409';
  end if;

  return saved_revision;
end;
$$;

-- Applies an undo/redo step in one transaction: restores or updates the given
-- image rows and deletes the given ids. Either every change applies or none.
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
      coalesce(input.created_at, now())
    from input
    on conflict (id) do update
    set
      file_name = excluded.file_name,
      x = excluded.x,
      y = excluded.y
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

-- Returns the candidate storage paths that no canvas image row references,
-- so the media route can delete files left behind by interrupted uploads.
create or replace function public.find_unreferenced_canvas_media(
  target_project_id uuid,
  candidate_paths text[]
)
returns text[]
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.projects
    where id = target_project_id
      and user_id = (select auth.uid())
  ) then
    raise exception 'You do not have permission to manage media in this project.'
      using errcode = '42501';
  end if;

  return coalesce(
    (
      select array_agg(candidate)
      from unnest(coalesce(candidate_paths, array[]::text[])) as candidate
      where not exists (
        select 1
        from public.project_canvas_images
        where project_canvas_images.storage_path = candidate
      )
    ),
    array[]::text[]
  );
end;
$$;

revoke all on function public.save_project_canvas_state(
  uuid, bigint, jsonb, jsonb, double precision, double precision,
  double precision, boolean, integer, boolean
) from public, anon;
grant execute on function public.save_project_canvas_state(
  uuid, bigint, jsonb, jsonb, double precision, double precision,
  double precision, boolean, integer, boolean
) to authenticated;

revoke all on function public.apply_canvas_image_changes(uuid, jsonb, uuid[])
  from public, anon;
grant execute on function public.apply_canvas_image_changes(uuid, jsonb, uuid[])
  to authenticated;

revoke all on function public.find_unreferenced_canvas_media(uuid, text[])
  from public, anon;
grant execute on function public.find_unreferenced_canvas_media(uuid, text[])
  to authenticated;

notify pgrst, 'reload schema';
