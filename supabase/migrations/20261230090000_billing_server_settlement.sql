-- Lets the server settle and release credit reservations with the service role.
-- Apply this before deploying the matching app code. The next migration removes
-- access for signed-in users once that code is live.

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
  event_row public.billing_usage_events;
  balance public.billing_credit_balances;
  refund_credits integer;
  extra_refund integer;
  monthly_refund integer;
  additional integer;
  monthly_take integer;
  extra_take integer;
begin
  if actual_credits is null or actual_credits < 1 then
    raise exception 'The settled credit amount is invalid.';
  end if;

  select * into event_row
  from public.billing_usage_events
  where id = reservation_id
    and (auth.uid() is null or user_id = auth.uid())
  for update;

  if event_row.id is null then
    raise exception 'The credit reservation could not be found.';
  end if;
  if event_row.status <> 'reserved' then
    return;
  end if;

  select * into balance
  from public.billing_credit_balances
  where user_id = event_row.user_id
  for update;

  if actual_credits < event_row.credits then
    refund_credits := event_row.credits - actual_credits;
    extra_refund := least(event_row.reserved_extra, refund_credits);
    monthly_refund := refund_credits - extra_refund;
    update public.billing_credit_balances
    set
      monthly_remaining = monthly_remaining + monthly_refund,
      extra_remaining = extra_remaining + extra_refund
    where user_id = event_row.user_id;
  elsif actual_credits > event_row.credits then
    additional := actual_credits - event_row.credits;
    monthly_take := least(balance.monthly_remaining, additional);
    extra_take := least(balance.extra_remaining, additional - monthly_take);
    update public.billing_credit_balances
    set
      monthly_remaining = monthly_remaining - monthly_take,
      extra_remaining = extra_remaining - extra_take
    where user_id = event_row.user_id;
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
  event_row public.billing_usage_events;
begin
  select * into event_row
  from public.billing_usage_events
  where id = reservation_id
    and (auth.uid() is null or user_id = auth.uid())
  for update;

  if event_row.id is null or event_row.status <> 'reserved' then
    return;
  end if;

  update public.billing_credit_balances
  set
    monthly_remaining = monthly_remaining + event_row.reserved_monthly,
    extra_remaining = extra_remaining + event_row.reserved_extra
  where user_id = event_row.user_id;

  update public.billing_usage_events
  set
    status = 'released',
    settled_at = now()
  where id = reservation_id;
end;
$$;

grant execute on function public.settle_billing_credits(uuid, integer, integer, integer) to service_role;
grant execute on function public.release_billing_credits(uuid) to service_role;

notify pgrst, 'reload schema';
