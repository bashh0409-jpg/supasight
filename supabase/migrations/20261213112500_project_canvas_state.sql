create table if not exists public.project_canvas_states (
  project_id uuid primary key references public.projects(id) on delete cascade,
  shapes jsonb not null default '[]'::jsonb
    check (jsonb_typeof(shapes) = 'array'),
  pan_x double precision not null default 0,
  pan_y double precision not null default 0,
  zoom double precision not null default 1
    check (zoom between 0.25 and 2),
  grid_visible boolean not null default false,
  grid_opacity integer not null default 50
    check (grid_opacity between 0 and 100),
  snap_to_grid boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.project_canvas_states enable row level security;

grant select, insert, update
  on table public.project_canvas_states to authenticated;

drop policy if exists "View canvas state in visible projects"
  on public.project_canvas_states;
create policy "View canvas state in visible projects"
  on public.project_canvas_states for select to authenticated
  using (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_states.project_id
    )
  );

drop policy if exists "Owners can create canvas state"
  on public.project_canvas_states;
create policy "Owners can create canvas state"
  on public.project_canvas_states for insert to authenticated
  with check (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_states.project_id
        and projects.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can update canvas state"
  on public.project_canvas_states;
create policy "Owners can update canvas state"
  on public.project_canvas_states for update to authenticated
  using (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_states.project_id
        and projects.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_states.project_id
        and projects.user_id = (select auth.uid())
    )
  );
