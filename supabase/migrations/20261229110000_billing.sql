-- Personal billing accounts, credit ledger, and plan-limit enforcement.

create table if not exists public.billing_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free'
    check (plan in ('free', 'pro', 'studio')),
  polar_customer_id text,
  polar_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.billing_credit_balances (
  user_id uuid primary key references public.billing_accounts(user_id) on delete cascade,
  monthly_remaining integer not null check (monthly_remaining >= 0),
  extra_remaining integer not null default 0 check (extra_remaining >= 0),
  period_started_at timestamptz not null,
  period_ends_at timestamptz not null,
  check (period_ends_at > period_started_at)
);

create table if not exists public.billing_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null
    check (kind in ('agent', 'transcribe', 'background_removal')),
  model_id text,
  credits integer not null check (credits >= 0),
  reserved_monthly integer not null default 0 check (reserved_monthly >= 0),
  reserved_extra integer not null default 0 check (reserved_extra >= 0),
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  status text not null default 'reserved'
    check (status in ('reserved', 'settled', 'released')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create index if not exists billing_usage_events_user_created_at_idx
  on public.billing_usage_events (user_id, created_at desc);

create table if not exists public.billing_polar_events (
  event_id text primary key,
  event_type text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.billing_topup_orders (
  polar_order_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  credits integer not null check (credits > 0),
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.billing_accounts enable row level security;
alter table public.billing_credit_balances enable row level security;
alter table public.billing_usage_events enable row level security;
alter table public.billing_polar_events enable row level security;
alter table public.billing_topup_orders enable row level security;

revoke all on table public.billing_accounts from public, anon, authenticated;
revoke all on table public.billing_credit_balances from public, anon, authenticated;
revoke all on table public.billing_usage_events from public, anon, authenticated;
revoke all on table public.billing_polar_events from public, anon, authenticated;
revoke all on table public.billing_topup_orders from public, anon, authenticated;

grant select on table public.billing_accounts to authenticated;
grant select on table public.billing_credit_balances to authenticated;
grant select on table public.billing_usage_events to authenticated;

drop policy if exists "Users can view their billing account" on public.billing_accounts;
create policy "Users can view their billing account"
  on public.billing_accounts for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view their credit balance" on public.billing_credit_balances;
create policy "Users can view their credit balance"
  on public.billing_credit_balances for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view their billing usage" on public.billing_usage_events;
create policy "Users can view their billing usage"
  on public.billing_usage_events for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.billing_plan_project_limit(plan_name text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case plan_name
    when 'free' then 3
    when 'pro' then 50
    else null
  end;
$$;

create or replace function public.billing_plan_storage_limit(plan_name text)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select case plan_name
    when 'pro' then 53687091200
    when 'studio' then 214748364800
    else 2147483648
  end;
$$;

create or replace function public.billing_plan_monthly_credits(plan_name text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case plan_name
    when 'pro' then 800
    when 'studio' then 2500
    else 40
  end;
$$;

create or replace function public.billing_plan_rank(plan_name text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case plan_name
    when 'studio' then 2
    when 'pro' then 1
    else 0
  end;
$$;

create or replace function public.billing_month_start(at_time timestamptz default now())
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('month', timezone('utc', at_time)) at time zone 'utc';
$$;

create or replace function public.ensure_billing_account(target_user_id uuid default auth.uid())
returns public.billing_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  account public.billing_accounts;
  month_start timestamptz := public.billing_month_start();
  month_end timestamptz := public.billing_month_start() + interval '1 month';
begin
  if target_user_id is null then
    raise exception 'Sign in to use billing.';
  end if;
  if auth.uid() is not null and auth.uid() <> target_user_id then
    raise exception 'You can only load your own billing account.';
  end if;

  insert into public.billing_accounts (user_id)
  values (target_user_id)
  on conflict (user_id) do nothing;

  insert into public.billing_credit_balances (
    user_id,
    monthly_remaining,
    extra_remaining,
    period_started_at,
    period_ends_at
  )
  values (
    target_user_id,
    public.billing_plan_monthly_credits('free'),
    0,
    month_start,
    month_end
  )
  on conflict (user_id) do nothing;

  update public.billing_credit_balances as balance
  set
    monthly_remaining = public.billing_plan_monthly_credits(account_row.plan),
    period_started_at = month_start,
    period_ends_at = month_end
  from public.billing_accounts as account_row
  where balance.user_id = target_user_id
    and account_row.user_id = target_user_id
    and balance.period_ends_at <= now();

  select * into account
  from public.billing_accounts
  where user_id = target_user_id;

  return account;
end;
$$;

create or replace function public.billing_owned_storage_bytes(target_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(canvas_image.file_size), 0)::bigint
  from public.project_canvas_images as canvas_image
  join public.projects as project
    on project.id = canvas_image.project_id
  where project.user_id = target_user_id;
$$;

create or replace function public.get_billing_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  account public.billing_accounts;
  balance public.billing_credit_balances;
  project_count integer;
begin
  if current_user_id is null then
    raise exception 'Sign in to view billing.';
  end if;

  account := public.ensure_billing_account(current_user_id);

  select * into balance
  from public.billing_credit_balances
  where user_id = current_user_id;

  select count(*)::integer into project_count
  from public.projects
  where user_id = current_user_id;

  return jsonb_build_object(
    'plan', account.plan,
    'monthlyCredits', balance.monthly_remaining,
    'extraCredits', balance.extra_remaining,
    'remainingCredits', balance.monthly_remaining + balance.extra_remaining,
    'monthlyAllowance', public.billing_plan_monthly_credits(account.plan),
    'projectCount', project_count,
    'projectLimit', public.billing_plan_project_limit(account.plan),
    'storageBytes', public.billing_owned_storage_bytes(current_user_id),
    'storageLimitBytes', public.billing_plan_storage_limit(account.plan),
    'periodEndsAt', balance.period_ends_at,
    'allModels', account.plan <> 'free',
    'canBuyTopups', account.plan <> 'free'
  );
end;
$$;

create or replace function public.assert_billing_project_limit()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  account public.billing_accounts;
  project_limit integer;
  project_count integer;
begin
  if current_user_id is null then
    raise exception 'Sign in before creating a project.';
  end if;

  account := public.ensure_billing_account(current_user_id);
  project_limit := public.billing_plan_project_limit(account.plan);
  if project_limit is null then
    return;
  end if;

  select count(*)::integer into project_count
  from public.projects
  where user_id = current_user_id;

  if project_count >= project_limit then
    raise exception 'You have reached the project limit for the % plan.', account.plan;
  end if;
end;
$$;

create or replace function public.assert_billing_storage_limit(additional_bytes bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  account public.billing_accounts;
  storage_limit bigint;
  used_bytes bigint;
begin
  if current_user_id is null then
    raise exception 'Sign in before uploading media.';
  end if;
  if additional_bytes is null or additional_bytes < 0 then
    raise exception 'The upload size is invalid.';
  end if;

  account := public.ensure_billing_account(current_user_id);
  storage_limit := public.billing_plan_storage_limit(account.plan);
  used_bytes := public.billing_owned_storage_bytes(current_user_id);

  if used_bytes + additional_bytes > storage_limit then
    raise exception 'This upload would exceed the storage limit for the % plan.', account.plan;
  end if;
end;
$$;

create or replace function public.assert_billing_model_access(model_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  account public.billing_accounts;
begin
  if current_user_id is null then
    raise exception 'Sign in before using the canvas agent.';
  end if;

  account := public.ensure_billing_account(current_user_id);
  if account.plan = 'free' and model_id is distinct from 'qwen:qwen4-35b-a3b' then
    raise exception 'The free plan includes Qwen only. Upgrade to use this model.';
  end if;
end;
$$;

create or replace function public.reserve_billing_credits(
  credit_count integer,
  usage_kind text,
  usage_model_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  balance public.billing_credit_balances;
  monthly_take integer;
  extra_take integer;
  reservation_id uuid;
begin
  if current_user_id is null then
    raise exception 'Sign in before using credits.';
  end if;
  if credit_count is null or credit_count < 1 then
    raise exception 'The credit reservation is invalid.';
  end if;
  if usage_kind not in ('agent', 'transcribe', 'background_removal') then
    raise exception 'The billing usage kind is invalid.';
  end if;

  perform public.ensure_billing_account(current_user_id);

  select * into balance
  from public.billing_credit_balances
  where user_id = current_user_id
  for update;

  if balance.monthly_remaining + balance.extra_remaining < credit_count then
    raise exception 'You do not have enough AI credits for this request.';
  end if;

  monthly_take := least(balance.monthly_remaining, credit_count);
  extra_take := credit_count - monthly_take;

  update public.billing_credit_balances
  set
    monthly_remaining = monthly_remaining - monthly_take,
    extra_remaining = extra_remaining - extra_take
  where user_id = current_user_id;

  insert into public.billing_usage_events (
    user_id,
    kind,
    model_id,
    credits,
    reserved_monthly,
    reserved_extra,
    status
  )
  values (
    current_user_id,
    usage_kind,
    usage_model_id,
    credit_count,
    monthly_take,
    extra_take,
    'reserved'
  )
  returning id into reservation_id;

  return reservation_id;
end;
$$;

create or replace function public.settle_billing_credits(
  reservation_id uuid,
  actual_credits integer,
  usage_input_tokens integer default null,
  usage_output_tokens integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  event_row public.billing_usage_events;
  balance public.billing_credit_balances;
  refund_credits integer;
  extra_refund integer;
  monthly_refund integer;
  additional integer;
  monthly_take integer;
  extra_take integer;
begin
  if current_user_id is null then
    raise exception 'Sign in before using credits.';
  end if;
  if actual_credits is null or actual_credits < 1 then
    raise exception 'The settled credit amount is invalid.';
  end if;

  select * into event_row
  from public.billing_usage_events
  where id = reservation_id
    and user_id = current_user_id
  for update;

  if event_row.id is null then
    raise exception 'The credit reservation could not be found.';
  end if;
  if event_row.status <> 'reserved' then
    return;
  end if;

  select * into balance
  from public.billing_credit_balances
  where user_id = current_user_id
  for update;

  if actual_credits < event_row.credits then
    refund_credits := event_row.credits - actual_credits;
    extra_refund := least(event_row.reserved_extra, refund_credits);
    monthly_refund := refund_credits - extra_refund;
    update public.billing_credit_balances
    set
      monthly_remaining = monthly_remaining + monthly_refund,
      extra_remaining = extra_remaining + extra_refund
    where user_id = current_user_id;
  elsif actual_credits > event_row.credits then
    additional := actual_credits - event_row.credits;
    monthly_take := least(balance.monthly_remaining, additional);
    extra_take := least(balance.extra_remaining, additional - monthly_take);
    update public.billing_credit_balances
    set
      monthly_remaining = monthly_remaining - monthly_take,
      extra_remaining = extra_remaining - extra_take
    where user_id = current_user_id;
    actual_credits := event_row.credits + monthly_take + extra_take;
  end if;

  update public.billing_usage_events
  set
    credits = actual_credits,
    input_tokens = usage_input_tokens,
    output_tokens = usage_output_tokens,
    status = 'settled',
    settled_at = now()
  where id = reservation_id;
end;
$$;

create or replace function public.release_billing_credits(reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  event_row public.billing_usage_events;
begin
  if current_user_id is null then
    raise exception 'Sign in before using credits.';
  end if;

  select * into event_row
  from public.billing_usage_events
  where id = reservation_id
    and user_id = current_user_id
  for update;

  if event_row.id is null or event_row.status <> 'reserved' then
    return;
  end if;

  update public.billing_credit_balances
  set
    monthly_remaining = monthly_remaining + event_row.reserved_monthly,
    extra_remaining = extra_remaining + event_row.reserved_extra
  where user_id = current_user_id;

  update public.billing_usage_events
  set
    status = 'released',
    settled_at = now()
  where id = reservation_id;
end;
$$;

create or replace function public.enforce_billing_project_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  account public.billing_accounts;
  project_limit integer;
  project_count integer;
begin
  account := public.ensure_billing_account(new.user_id);
  project_limit := public.billing_plan_project_limit(account.plan);
  if project_limit is null then
    return new;
  end if;

  select count(*)::integer into project_count
  from public.projects
  where user_id = new.user_id;

  if project_count >= project_limit then
    raise exception 'You have reached the project limit for the % plan.', account.plan;
  end if;

  return new;
end;
$$;

create or replace function public.enforce_billing_storage_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  account public.billing_accounts;
  additional_bytes bigint;
  used_bytes bigint;
begin
  select user_id into owner_id
  from public.projects
  where id = new.project_id;

  if owner_id is null then
    return new;
  end if;

  additional_bytes := coalesce(new.file_size, 0);
  if tg_op = 'UPDATE' then
    additional_bytes := additional_bytes - coalesce(old.file_size, 0);
  end if;
  if additional_bytes <= 0 then
    return new;
  end if;

  account := public.ensure_billing_account(owner_id);
  used_bytes := public.billing_owned_storage_bytes(owner_id);
  if tg_op = 'UPDATE' then
    used_bytes := used_bytes - coalesce(old.file_size, 0);
  end if;

  if used_bytes + additional_bytes > public.billing_plan_storage_limit(account.plan) then
    raise exception 'This upload would exceed the storage limit for the % plan.', account.plan;
  end if;

  return new;
end;
$$;

drop trigger if exists projects_billing_limit on public.projects;
create trigger projects_billing_limit
  before insert on public.projects
  for each row
  execute function public.enforce_billing_project_limit();

drop trigger if exists project_canvas_images_billing_storage on public.project_canvas_images;
create trigger project_canvas_images_billing_storage
  before insert or update of file_size, project_id
  on public.project_canvas_images
  for each row
  execute function public.enforce_billing_storage_limit();

create or replace function public.record_billing_polar_event(
  polar_event_id text,
  polar_event_type text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if polar_event_id is null or length(btrim(polar_event_id)) = 0 then
    raise exception 'The Polar event id is invalid.';
  end if;

  insert into public.billing_polar_events (event_id, event_type)
  values (polar_event_id, coalesce(polar_event_type, 'unknown'))
  on conflict (event_id) do nothing;

  return found;
end;
$$;

create or replace function public.apply_billing_plan(
  target_user_id uuid,
  next_plan text,
  polar_customer text default null,
  polar_subscription text default null,
  next_period_start timestamptz default null,
  next_period_end timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account public.billing_accounts;
  balance public.billing_credit_balances;
  resolved_plan text := case
    when next_plan in ('free', 'pro', 'studio') then next_plan
    else 'free'
  end;
  month_start timestamptz := coalesce(next_period_start, public.billing_month_start());
  month_end timestamptz := coalesce(next_period_end, public.billing_month_start() + interval '1 month');
  should_reset boolean := false;
begin
  if target_user_id is null then
    raise exception 'The billing user is invalid.';
  end if;
  if month_end <= month_start then
    month_start := public.billing_month_start();
    month_end := month_start + interval '1 month';
  end if;

  account := public.ensure_billing_account(target_user_id);

  select * into balance
  from public.billing_credit_balances
  where user_id = target_user_id
  for update;

  should_reset :=
    public.billing_plan_rank(resolved_plan) <> public.billing_plan_rank(account.plan)
    or balance.period_ends_at is distinct from month_end;

  update public.billing_accounts
  set
    plan = resolved_plan,
    polar_customer_id = coalesce(polar_customer, polar_customer_id),
    polar_subscription_id = polar_subscription,
    updated_at = now()
  where user_id = target_user_id;

  if should_reset then
    update public.billing_credit_balances
    set
      monthly_remaining = public.billing_plan_monthly_credits(resolved_plan),
      period_started_at = month_start,
      period_ends_at = month_end
    where user_id = target_user_id;
  end if;
end;
$$;

create or replace function public.grant_billing_topup(
  target_user_id uuid,
  polar_order text,
  credit_count integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if target_user_id is null or polar_order is null or credit_count is null or credit_count < 1 then
    raise exception 'The top-up grant is invalid.';
  end if;

  perform public.ensure_billing_account(target_user_id);

  insert into public.billing_topup_orders (polar_order_id, user_id, credits)
  values (polar_order, target_user_id, credit_count)
  on conflict (polar_order_id) do nothing;

  if found then
    update public.billing_credit_balances
    set extra_remaining = extra_remaining + credit_count
    where user_id = target_user_id;
  end if;
end;
$$;

create or replace function public.refund_billing_topup(polar_order text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.billing_topup_orders;
begin
  select * into order_row
  from public.billing_topup_orders
  where polar_order_id = polar_order
  for update;

  if order_row.polar_order_id is null or order_row.refunded then
    return;
  end if;

  update public.billing_credit_balances
  set extra_remaining = greatest(extra_remaining - order_row.credits, 0)
  where user_id = order_row.user_id;

  update public.billing_topup_orders
  set refunded = true
  where polar_order_id = polar_order;
end;
$$;

revoke all on function public.billing_plan_project_limit(text) from public, anon, authenticated;
revoke all on function public.billing_plan_storage_limit(text) from public, anon, authenticated;
revoke all on function public.billing_plan_monthly_credits(text) from public, anon, authenticated;
revoke all on function public.billing_plan_rank(text) from public, anon, authenticated;
revoke all on function public.billing_month_start(timestamptz) from public, anon, authenticated;
revoke all on function public.ensure_billing_account(uuid) from public, anon;
revoke all on function public.billing_owned_storage_bytes(uuid) from public, anon, authenticated;
revoke all on function public.get_billing_status() from public, anon;
revoke all on function public.assert_billing_project_limit() from public, anon;
revoke all on function public.assert_billing_storage_limit(bigint) from public, anon;
revoke all on function public.assert_billing_model_access(text) from public, anon;
revoke all on function public.reserve_billing_credits(integer, text, text) from public, anon;
revoke all on function public.settle_billing_credits(uuid, integer, integer, integer) from public, anon;
revoke all on function public.release_billing_credits(uuid) from public, anon;
revoke all on function public.record_billing_polar_event(text, text) from public, anon, authenticated;
revoke all on function public.apply_billing_plan(uuid, text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.grant_billing_topup(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.refund_billing_topup(text) from public, anon, authenticated;

grant execute on function public.ensure_billing_account(uuid) to authenticated;
grant execute on function public.get_billing_status() to authenticated;
grant execute on function public.assert_billing_project_limit() to authenticated;
grant execute on function public.assert_billing_storage_limit(bigint) to authenticated;
grant execute on function public.assert_billing_model_access(text) to authenticated;
grant execute on function public.reserve_billing_credits(integer, text, text) to authenticated;
grant execute on function public.settle_billing_credits(uuid, integer, integer, integer) to authenticated;
grant execute on function public.release_billing_credits(uuid) to authenticated;

grant execute on function public.record_billing_polar_event(text, text) to service_role;
grant execute on function public.apply_billing_plan(uuid, text, text, text, timestamptz, timestamptz) to service_role;
grant execute on function public.grant_billing_topup(uuid, text, integer) to service_role;
grant execute on function public.refund_billing_topup(text) to service_role;
grant execute on function public.ensure_billing_account(uuid) to service_role;

notify pgrst, 'reload schema';
