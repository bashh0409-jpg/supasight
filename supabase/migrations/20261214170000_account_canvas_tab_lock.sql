create table if not exists public.account_canvas_tab_locks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tab_id uuid not null,
  lease_expires_at timestamptz not null
);

alter table public.account_canvas_tab_locks enable row level security;
revoke all on table public.account_canvas_tab_locks from anon, authenticated;

create or replace function public.claim_canvas_tab(
  p_tab_id uuid,
  p_takeover boolean default false
)
returns table(active_tab_id uuid, lease_expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'An authenticated account is required.'
      using errcode = '42501';
  end if;

  if p_tab_id is null then
    raise exception 'A canvas tab identifier is required.'
      using errcode = '22004';
  end if;

  insert into public.account_canvas_tab_locks as current_lock (
    user_id,
    tab_id,
    lease_expires_at
  )
  values (
    current_user_id,
    p_tab_id,
    pg_catalog.clock_timestamp() + interval '30 seconds'
  )
  on conflict (user_id) do update
  set
    tab_id = excluded.tab_id,
    lease_expires_at = excluded.lease_expires_at
  where current_lock.lease_expires_at <= pg_catalog.clock_timestamp()
    or current_lock.tab_id = p_tab_id
    or p_takeover;

  return query
  select lock_row.tab_id, lock_row.lease_expires_at
  from public.account_canvas_tab_locks as lock_row
  where lock_row.user_id = current_user_id;
end;
$$;

create or replace function public.release_canvas_tab(p_tab_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    return;
  end if;

  delete from public.account_canvas_tab_locks as lock_row
  where lock_row.user_id = current_user_id
    and lock_row.tab_id = p_tab_id;
end;
$$;

revoke all on function public.claim_canvas_tab(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.claim_canvas_tab(uuid, boolean)
  to authenticated;

revoke all on function public.release_canvas_tab(uuid)
  from public, anon, authenticated;
grant execute on function public.release_canvas_tab(uuid)
  to authenticated;
