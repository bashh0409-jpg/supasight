create table if not exists public.canvas_image_action_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

alter table public.canvas_image_action_rate_limits enable row level security;

create or replace function public.consume_canvas_image_action_rate_limit(
  maximum_requests integer,
  window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_count integer;
begin
  if current_user_id is null or maximum_requests < 1 or window_seconds < 1 then
    return false;
  end if;

  insert into public.canvas_image_action_rate_limits as rate_limit (
    user_id,
    window_started_at,
    request_count
  )
  values (current_user_id, now(), 1)
  on conflict (user_id) do update
  set
    window_started_at = case
      when rate_limit.window_started_at <= now() - make_interval(secs => window_seconds)
        then now()
      else rate_limit.window_started_at
    end,
    request_count = case
      when rate_limit.window_started_at <= now() - make_interval(secs => window_seconds)
        then 1
      else rate_limit.request_count + 1
    end
  returning request_count into current_count;

  return current_count <= maximum_requests;
end;
$$;

revoke all on function public.consume_canvas_image_action_rate_limit(integer, integer)
  from public, anon;
grant execute on function public.consume_canvas_image_action_rate_limit(integer, integer)
  to authenticated;
