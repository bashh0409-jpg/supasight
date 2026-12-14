create or replace function public.get_canvas_tab_lock_status()
returns table(active_tab_id uuid)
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

  return query
  select lock_row.tab_id
  from public.account_canvas_tab_locks as lock_row
  where lock_row.user_id = current_user_id
    and lock_row.lease_expires_at > pg_catalog.clock_timestamp();

  if not found then
    return query select null::uuid;
  end if;
end;
$$;

revoke all on function public.get_canvas_tab_lock_status()
  from public, anon, authenticated;
grant execute on function public.get_canvas_tab_lock_status()
  to authenticated;
