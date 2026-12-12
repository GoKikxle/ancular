-- Plans given by hand (no Stripe subscription) end on their own at current_period_end.
-- Stripe plans are unchanged: Stripe's webhook keeps their status up to date.
create or replace function public.host_active_plan(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select b.plan from host_billing b
    where b.user_id = p_user and b.plan <> 'free'
      and coalesce(b.subscription_status, 'active') in ('active', 'trialing', 'past_due')
      and (b.stripe_subscription_id is not null or b.current_period_end is null or b.current_period_end > now())
  ), 'free');
$$;
