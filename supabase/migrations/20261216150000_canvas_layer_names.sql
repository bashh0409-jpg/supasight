alter table public.project_canvas_states
  add column if not exists folder_name text not null default 'Desktop',
  add column if not exists item_names jsonb not null default '{}'::jsonb;

alter table public.project_canvas_states
  drop constraint if exists project_canvas_states_folder_name_check,
  drop constraint if exists project_canvas_states_item_names_check;

alter table public.project_canvas_states
  add constraint project_canvas_states_folder_name_check
    check (char_length(btrim(folder_name)) between 1 and 80),
  add constraint project_canvas_states_item_names_check
    check (jsonb_typeof(item_names) = 'object');

drop function if exists public.save_project_canvas_state(
  uuid,
  bigint,
  jsonb,
  jsonb,
  double precision,
  double precision,
  double precision,
  boolean,
  integer,
  boolean
);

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
  next_snap_to_grid boolean,
  next_folder_name text,
  next_item_names jsonb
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

  if next_folder_name is null
    or char_length(btrim(next_folder_name)) not between 1 and 80
    or jsonb_typeof(next_item_names) is distinct from 'object'
    or exists (
      select 1
      from jsonb_each(
        case
          when jsonb_typeof(next_item_names) = 'object'
            then next_item_names
          else '{}'::jsonb
        end
      ) as item_name(key, value)
      where jsonb_typeof(item_name.value) <> 'string'
        or char_length(btrim(item_name.value #>> '{}')) not between 1 and 80
    )
  then
    raise exception 'The canvas layer names are invalid.'
      using errcode = '22023';
  end if;

  insert into public.project_canvas_states as canvas_state (
    project_id,
    shapes,
    item_order,
    folder_name,
    item_names,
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
    btrim(next_folder_name),
    next_item_names,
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
    folder_name = excluded.folder_name,
    item_names = excluded.item_names,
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

revoke all on function public.save_project_canvas_state(
  uuid,
  bigint,
  jsonb,
  jsonb,
  double precision,
  double precision,
  double precision,
  boolean,
  integer,
  boolean,
  text,
  jsonb
) from public, anon;
grant execute on function public.save_project_canvas_state(
  uuid,
  bigint,
  jsonb,
  jsonb,
  double precision,
  double precision,
  double precision,
  boolean,
  integer,
  boolean,
  text,
  jsonb
) to authenticated;

notify pgrst, 'reload schema';
