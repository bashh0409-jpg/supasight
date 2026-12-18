create table if not exists public.feature_announcement_publishers (
  user_id uuid primary key references auth.users(id) on delete cascade
);

insert into public.feature_announcement_publishers (user_id)
values ('b9e30f88-907d-49d3-be04-3d32caf107a2')
on conflict (user_id) do nothing;

alter table public.feature_announcement_publishers enable row level security;
revoke all on table public.feature_announcement_publishers
  from anon, authenticated;

create or replace function public.is_feature_announcement_publisher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.feature_announcement_publishers
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_feature_announcement_publisher() from public;
grant execute on function public.is_feature_announcement_publisher()
  to authenticated;

create table if not exists public.feature_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  message text not null check (length(btrim(message)) between 1 and 2000),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists feature_announcements_created_at_idx
  on public.feature_announcements (created_at desc);

create table if not exists public.feature_announcement_dismissals (
  announcement_id uuid not null
    references public.feature_announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  dismissed_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

alter table public.feature_announcements enable row level security;
alter table public.feature_announcement_dismissals enable row level security;

grant select, insert on table public.feature_announcements to authenticated;
grant select, insert, delete
  on table public.feature_announcement_dismissals to authenticated;

drop policy if exists "Authenticated users can read feature announcements"
  on public.feature_announcements;
create policy "Authenticated users can read feature announcements"
  on public.feature_announcements for select to authenticated
  using (true);

drop policy if exists "Announcement publishers can create announcements"
  on public.feature_announcements;
create policy "Announcement publishers can create announcements"
  on public.feature_announcements for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.is_feature_announcement_publisher())
  );

drop policy if exists "Users can read their announcement dismissals"
  on public.feature_announcement_dismissals;
create policy "Users can read their announcement dismissals"
  on public.feature_announcement_dismissals for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can dismiss announcements for themselves"
  on public.feature_announcement_dismissals;
create policy "Users can dismiss announcements for themselves"
  on public.feature_announcement_dismissals for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can undo their announcement dismissals"
  on public.feature_announcement_dismissals;
create policy "Users can undo their announcement dismissals"
  on public.feature_announcement_dismissals for delete to authenticated
  using (user_id = (select auth.uid()));

notify pgrst, 'reload schema';
