insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'project-inspiration',
  'project-inspiration',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.project_canvas_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (length(btrim(file_name)) between 1 and 255),
  mime_type text not null check (
    mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif')
  ),
  x double precision not null default 0,
  y double precision not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists project_canvas_images_project_created_idx
  on public.project_canvas_images (project_id, created_at);

alter table public.project_canvas_images enable row level security;

grant select, insert, update, delete
  on table public.project_canvas_images to authenticated;

drop policy if exists "View inspiration images in visible projects"
  on public.project_canvas_images;
create policy "View inspiration images in visible projects"
  on public.project_canvas_images for select to authenticated
  using (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_images.project_id
    )
  );

drop policy if exists "Owners can add project inspiration images"
  on public.project_canvas_images;
create policy "Owners can add project inspiration images"
  on public.project_canvas_images for insert to authenticated
  with check (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_images.project_id
        and projects.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can move project inspiration images"
  on public.project_canvas_images;
create policy "Owners can move project inspiration images"
  on public.project_canvas_images for update to authenticated
  using (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_images.project_id
        and projects.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_images.project_id
        and projects.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can delete project inspiration images"
  on public.project_canvas_images;
create policy "Owners can delete project inspiration images"
  on public.project_canvas_images for delete to authenticated
  using (
    exists (
      select 1
      from public.projects
      where projects.id = project_canvas_images.project_id
        and projects.user_id = (select auth.uid())
    )
  );

drop policy if exists "View stored images in visible projects" on storage.objects;
create policy "View stored images in visible projects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'project-inspiration'
    and exists (
      select 1
      from public.projects
      where projects.id::text = split_part(storage.objects.name, '/', 1)
    )
  );

drop policy if exists "Owners can upload project inspiration images"
  on storage.objects;
create policy "Owners can upload project inspiration images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'project-inspiration'
    and exists (
      select 1
      from public.projects
      where projects.id::text = split_part(storage.objects.name, '/', 1)
        and projects.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can update project inspiration images"
  on storage.objects;
create policy "Owners can update project inspiration images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'project-inspiration'
    and exists (
      select 1
      from public.projects
      where projects.id::text = split_part(storage.objects.name, '/', 1)
        and projects.user_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'project-inspiration'
    and exists (
      select 1
      from public.projects
      where projects.id::text = split_part(storage.objects.name, '/', 1)
        and projects.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can delete project inspiration images"
  on storage.objects;
create policy "Owners can delete project inspiration images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'project-inspiration'
    and exists (
      select 1
      from public.projects
      where projects.id::text = split_part(storage.objects.name, '/', 1)
        and projects.user_id = (select auth.uid())
    )
  );
