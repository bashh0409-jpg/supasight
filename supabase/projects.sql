create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Inspiration board'
    check (length(btrim(title)) > 0),
  is_pinned boolean not null default false,
  archived_at timestamptz,
  last_viewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.projects
  alter column title set default 'Inspiration board';

alter table public.projects
  add column if not exists is_pinned boolean not null default false,
  add column if not exists archived_at timestamptz;

create index if not exists projects_user_created_at_idx
  on public.projects (user_id, created_at desc);

alter table public.projects enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.projects to authenticated;

drop policy if exists "Users can view their own projects" on public.projects;
create policy "Users can view their own projects"
  on public.projects for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own projects" on public.projects;
create policy "Users can create their own projects"
  on public.projects for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own projects" on public.projects;
create policy "Users can update their own projects"
  on public.projects for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own projects" on public.projects;
create policy "Users can delete their own projects"
  on public.projects for delete to authenticated
  using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
