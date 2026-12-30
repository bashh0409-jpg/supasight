-- Stops signed-in users from settling or releasing their own credit
-- reservations. Apply this only after the app settles credits with the service
-- role, or AI requests will fail to settle.

revoke all on function public.settle_billing_credits(uuid, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.release_billing_credits(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
