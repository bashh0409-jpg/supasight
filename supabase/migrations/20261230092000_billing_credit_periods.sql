-- Refills credits every month, including on yearly plans, and returns credits
-- from reservations that never finished.

-- The date monthly credit periods are counted from. Null means calendar months.
alter table public.billing_accounts
  add column if not exists credit_anchor timestamptz;

-- Paid balances used the Polar billing period, which is a year on yearly plans.
update public.billing_accounts as account
set credit_anchor = balance.period_started_at
from public.billing_credit_balances as balance
where balance.user_id = account.user_id
  and account.plan <> 'free'
  and account.credit_anchor is null;

update public.billing_credit_balances as balance
set period_ends_at = least(
  balance.period_ends_at,
  balance.period_started_at + interval '1 month'
)
from public.billing_accounts as account
where account.user_id = balance.user_id
  and account.plan <> 'free';

-- Finds the monthly period that contains at_time. Periods are always counted
-- from the anchor so that one starting on the 31st doesn't drift.
create or replace function public.billing_credit_period(
  anchor timestamptz,
  at_time timestamptz,
  out period_start timestamptz,
  out period_end timestamptz
)
language plpgsql
stable
set search_path = ''
set timezone = 'UTC'
as $$
declare
  first_start timestamptz := coalesce(anchor, public.billing_month_start(at_time));
  months integer := 0;
begin
  while first_start + make_interval(months => months + 1) <= at_time loop
    months := months + 1;
  end loop;
  period_start := first_start + make_interval(months => months);
  period_end := first_start + make_interval(months => months + 1);
end;
$$;

create or replace function public.ensure_billing_account(target_user_id uuid default auth.uid())
returns public.billing_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  account public.billing_accounts;
  credit_period record;
  stale_monthly integer;
  stale_extra integer;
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

  select * into account
  from public.billing_accounts
  where user_id = target_user_id;

  select * into credit_period
  from public.billing_credit_period(account.credit_anchor, now());

  insert into public.billing_credit_balances (
    user_id,
    monthly_remaining,
    extra_remaining,
    period_started_at,
    period_ends_at
  )
  values (
    target_user_id,
    public.billing_plan_monthly_credits(account.plan),
    0,
    credit_period.period_start,
    credit_period.period_end
  )
  on conflict (user_id) do nothing;

  -- Requests stop within five minutes, so an older reservation was interrupted.
  -- This runs before the refill so old monthly credits don't carry over.
  with released as (
    update public.billing_usage_events
    set
      status = 'released',
      settled_at = now()
    where user_id = target_user_id
      and status = 'reserved'
      and created_at < now() - interval '15 minutes'
    returning reserved_monthly, reserved_extra
  )
  select
    coalesce(sum(reserved_monthly), 0)::integer,
    coalesce(sum(reserved_extra), 0)::integer
  into stale_monthly, stale_extra
  from released;

  if stale_monthly + stale_extra > 0 then
    update public.billing_credit_balances
    set
      monthly_remaining = monthly_remaining + stale_monthly,
      extra_remaining = extra_remaining + stale_extra
    where user_id = target_user_id;
  end if;

  update public.billing_credit_balances
  set
    monthly_remaining = public.billing_plan_monthly_credits(account.plan),
    period_started_at = credit_period.period_start,
    period_ends_at = credit_period.period_end
  where user_id = target_user_id
    and period_ends_at <= now();

  return account;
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
  credit_period record;
  resolved_plan text := case
    when next_plan in ('free', 'pro', 'studio') then next_plan
    else 'free'
  end;
  should_refill boolean;
begin
  if target_user_id is null then
    raise exception 'The billing user is invalid.';
  end if;

  -- Starts the next period first if the current one has ended.
  account := public.ensure_billing_account(target_user_id);

  select * into balance
  from public.billing_credit_balances
  where user_id = target_user_id
  for update;

  select * into credit_period
  from public.billing_credit_period(next_period_start, now());

  -- A repeated or renewal webhook must not refill a period that already started.
  should_refill :=
    resolved_plan <> account.plan
    or credit_period.period_start >= balance.period_ends_at;

  update public.billing_accounts
  set
    plan = resolved_plan,
    credit_anchor = next_period_start,
    polar_customer_id = coalesce(polar_customer, polar_customer_id),
    polar_subscription_id = polar_subscription,
    updated_at = now()
  where user_id = target_user_id;

  update public.billing_credit_balances
  set
    monthly_remaining = case
      when should_refill then public.billing_plan_monthly_credits(resolved_plan)
      else monthly_remaining
    end,
    period_started_at = credit_period.period_start,
    period_ends_at = credit_period.period_end
  where user_id = target_user_id;
end;
$$;

revoke all on function public.billing_credit_period(timestamptz, timestamptz) from public, anon, authenticated;

notify pgrst, 'reload schema';
