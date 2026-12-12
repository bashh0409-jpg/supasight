alter table public.projects
  add column if not exists share_mode text not null default 'private';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_share_mode_check'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_share_mode_check
      check (share_mode in ('private', 'everyone', 'specific'));
  end if;
end
$$;

create unique index if not exists projects_id_user_id_share_fk_idx
  on public.projects (id, user_id);

create table if not exists public.project_shares (
  project_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null check (email = lower(btrim(email))),
  created_at timestamptz not null default now(),
  primary key (project_id, email),
  foreign key (project_id, owner_id)
    references public.projects(id, user_id) on delete cascade
);

alter table public.project_shares enable row level security;

grant select on table public.project_shares to authenticated;
revoke insert, update, delete on table public.project_shares from authenticated;

drop policy if exists "Users can view their own projects" on public.projects;
drop policy if exists "Users can view shared projects" on public.projects;
drop policy if exists "Users can view owned or shared projects" on public.projects;
create policy "Users can view owned or shared projects"
  on public.projects for select to authenticated
  using (
    (select auth.uid()) = user_id
    or share_mode = 'everyone'
    or exists (
      select 1
      from public.project_shares
      where project_shares.project_id = projects.id
        and project_shares.email = lower((select auth.jwt() ->> 'email'))
    )
  );

drop policy if exists "Owners and invited viewers can read project shares"
  on public.project_shares;
create policy "Owners and invited viewers can read project shares"
  on public.project_shares for select to authenticated
  using (
    owner_id = (select auth.uid())
    or email = lower((select auth.jwt() ->> 'email'))
  );

create or replace function public.set_project_sharing(
  target_project_id uuid,
  target_share_mode text,
  target_emails text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_emails text[] := array[]::text[];
begin
  if current_user_id is null then
    raise exception 'Please sign in to change project sharing.'
      using errcode = '42501';
  end if;

  if target_share_mode is null
    or target_share_mode not in ('private', 'everyone', 'specific') then
    raise exception 'The selected sharing option is invalid.'
      using errcode = '22023';
  end if;

  if target_share_mode = 'specific' then
    if exists (
      select 1
      from unnest(coalesce(target_emails, array[]::text[])) as supplied(email)
      where btrim(supplied.email) = ''
        or length(btrim(supplied.email)) > 254
        or btrim(supplied.email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    ) then
      raise exception 'One or more email addresses are invalid.'
        using errcode = '22023';
    end if;

    select coalesce(
      array_agg(distinct lower(btrim(supplied.email))),
      array[]::text[]
    )
    into normalized_emails
    from unnest(coalesce(target_emails, array[]::text[])) as supplied(email);

    if cardinality(normalized_emails) = 0 then
      raise exception 'Add at least one email address or choose private access.'
        using errcode = '22023';
    end if;
    if cardinality(normalized_emails) > 50 then
      raise exception 'A project can be shared with at most 50 email addresses.'
        using errcode = '22023';
    end if;
  end if;

  update public.projects
  set share_mode = target_share_mode
  where id = target_project_id
    and user_id = current_user_id;

  if not found then
    raise exception 'This project could not be found or you do not have permission to share it.'
      using errcode = '42501';
  end if;

  delete from public.project_shares
  where project_id = target_project_id
    and owner_id = current_user_id;

  if target_share_mode = 'specific' then
    insert into public.project_shares (project_id, owner_id, email)
    select target_project_id, current_user_id, email
    from unnest(normalized_emails) as normalized(email);
  end if;
end;
$$;

revoke all on function public.set_project_sharing(uuid, text, text[]) from public;
revoke all on function public.set_project_sharing(uuid, text, text[]) from anon;
grant execute on function public.set_project_sharing(uuid, text, text[])
  to authenticated;

notify pgrst, 'reload schema';
