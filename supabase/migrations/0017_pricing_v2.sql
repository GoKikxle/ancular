-- Pricing v2 (December 2026).
--
-- Plans
--   Trial       every account's first event: 7 days, 200 photos, no card.
--   Event pass  £25 once: one event, 500 uploads, guests can search for 1 month from when
--               photos go live; +£10 per extra month.
--   Pro         £35/mo or £330/yr: 10 new events a month, 1,000 uploads each, 5,000 face scans a month.
--   Premium     £75/mo or £790/yr: 30 new events a month, 3,000 uploads each, 12,000 scans a month.
--   Enterprise  set by hand: unlimited events, 10,000 uploads each, 30,000 scans a month.
-- Keep the numbers in plan_limits() in step with lib/plans.ts.
--
-- events.plan
--   legacy  events made before this change: they keep working as they did in the beta.
--   trial   the account's trial event.
--   free    unpaid: no uploads, guests can't search, until a pass or subscription covers it.
--   pass    paid for with an Event pass.
--   sub     covered by the owner's subscription (counts towards that month's events).
--
-- Counts never go down when photos or events are deleted (uploads_total, host_usage), with a
-- 10% allowance per event for genuine mistakes. Only the server (service role) or these
-- functions change plans and counters; hosts' own updates to those columns are ignored.

begin;

select set_config('ancular.internal', 'on', true);

-- Host subscription ------------------------------------------------------------------------
alter table public.host_billing drop constraint if exists host_billing_plan_check;
alter table public.host_billing
  add constraint host_billing_plan_check check (plan in ('free', 'pro', 'premium', 'enterprise'));
alter table public.host_billing
  add column if not exists billing_interval text check (billing_interval in ('month', 'year')),
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_event_id uuid,
  add column if not exists subscription_ended_at timestamptz;

-- Payments now include extensions and scan packs, and subscription kinds.
alter table public.payments drop constraint if exists payments_kind_check;
alter table public.payments
  add constraint payments_kind_check check (kind in ('pass', 'pro', 'premium', 'extend', 'scans'));

-- Events -------------------------------------------------------------------------------------
drop trigger if exists protect_event_plan on public.events;
drop trigger if exists new_event_is_free on public.events;
drop trigger if exists enforce_free_live_event_limit on public.events;

alter table public.events drop constraint if exists events_plan_check;
alter table public.events
  add column if not exists uploads_total integer not null default 0,
  add column if not exists first_live_at timestamptz,
  add column if not exists extra_months integer not null default 0;

update public.events set plan = 'legacy';
alter table public.events
  add constraint events_plan_check check (plan in ('legacy', 'trial', 'free', 'pass', 'sub'));

update public.events e
   set uploads_total = (select count(*) from public.photos p where p.event_id = e.id),
       first_live_at = case when e.photos_live then coalesce(e.first_live_at, e.created_at) else e.first_live_at end;

-- Monthly usage, per host (calendar month, UTC) --------------------------------------------
create table if not exists public.host_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  scans integer not null default 0,
  extra_scans integer not null default 0,
  events_created integer not null default 0,
  primary key (user_id, month)
);
alter table public.host_usage enable row level security;
drop policy if exists "read own usage" on public.host_usage;
create policy "read own usage" on public.host_usage for select using (user_id = auth.uid());
grant select on public.host_usage to authenticated;
grant all on public.host_usage to service_role;

create or replace function public.usage_month() returns date
language sql stable as $$ select date_trunc('month', timezone('utc', now()))::date $$;

-- Limits -----------------------------------------------------------------------------------
create or replace function public.plan_limits(p_plan text)
returns table (events_per_month integer, uploads_per_event integer, scans_per_month integer)
language sql immutable as $$
  select v.e, v.u, v.s from (values
    ('pro', 10, 1000, 5000),
    ('premium', 30, 3000, 12000),
    ('enterprise', 1000000, 10000, 30000)
  ) as v(plan, e, u, s)
  where v.plan = p_plan;
$$;

-- The owner's paid plan right now ('free' when there's no active subscription).
create or replace function public.host_active_plan(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select b.plan from host_billing b
    where b.user_id = p_user and b.plan <> 'free'
      and coalesce(b.subscription_status, 'active') in ('active', 'trialing', 'past_due')
  ), 'free');
$$;

-- Uploads allowed on one event.
create or replace function public.event_upload_limit(p_event uuid)
returns integer language plpgsql stable security definer set search_path = public as $$
declare
  e events;
  b host_billing;
  hp text;
begin
  select * into e from events where id = p_event;
  if not found then return 0; end if;
  if e.plan = 'legacy' then return 5000; end if;
  if e.plan = 'pass' then return 500; end if;
  if e.plan = 'trial' then
    select * into b from host_billing where user_id = e.owner_id;
    if coalesce(b.trial_started_at, e.created_at) + interval '7 days' > now() then return 200; end if;
    return 0;
  end if;
  if e.plan = 'sub' then
    hp := host_active_plan(e.owner_id);
    if hp = 'free' then return 0; end if;
    return (select uploads_per_event from plan_limits(hp));
  end if;
  return 0;
end;
$$;

-- Uploads counted against an event: deleted photos still count, beyond a 10% allowance.
create or replace function public.event_uploads_used(p_event uuid)
returns integer language sql stable security definer set search_path = public as $$
  select greatest(
    (select count(*)::int from photos p where p.event_id = e.id and p.status <> 'failed'),
    e.uploads_total - floor(coalesce(nullif(event_upload_limit(e.id), 0), 0) * 0.1)::int
  )
  from events e where e.id = p_event;
$$;

-- Whether guests can join, search and see photos.
create or replace function public.event_open_for_guests(p_event uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select case e.plan
      when 'legacy' then true
      when 'trial' then coalesce(b.trial_started_at, e.created_at) + interval '7 days' > now()
      when 'pass' then e.first_live_at is null
        or greatest(coalesce(e.paid_at, e.first_live_at), e.first_live_at)
           + make_interval(months => 1 + e.extra_months) > now()
      when 'sub' then host_active_plan(e.owner_id) <> 'free'
        or coalesce(b.subscription_ended_at, b.current_period_end) + interval '30 days' > now()
      else false
    end
    from events e left join host_billing b on b.user_id = e.owner_id
    where e.id = p_event
  ), false);
$$;

-- Guests' window end, for pass and trial events (null when it isn't a fixed date).
create or replace function public.event_guest_until(p_event uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select case e.plan
    when 'trial' then coalesce(b.trial_started_at, e.created_at) + interval '7 days'
    when 'pass' then case when e.first_live_at is null then null
      else greatest(coalesce(e.paid_at, e.first_live_at), e.first_live_at) + make_interval(months => 1 + e.extra_months) end
    when 'sub' then case when host_active_plan(e.owner_id) <> 'free' then null
      else coalesce(b.subscription_ended_at, b.current_period_end) + interval '30 days' end
    else null
  end
  from events e left join host_billing b on b.user_id = e.owner_id
  where e.id = p_event;
$$;

-- Event triggers ---------------------------------------------------------------------------
-- New events: decide which plan covers them. Hosts can't choose.
create or replace function public.events_assign_plan()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  hp text;
  lim integer;
  made integer;
  b host_billing;
begin
  new.uploads_total := 0;
  new.extra_months := 0;
  new.first_live_at := case when new.photos_live then now() else null end;
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  new.paid_at := null;

  hp := host_active_plan(new.owner_id);
  if hp <> 'free' then
    select events_per_month into lim from plan_limits(hp);
    select coalesce(u.events_created, 0) into made
      from host_usage u where u.user_id = new.owner_id and u.month = usage_month();
    if coalesce(made, 0) < lim then
      new.plan := 'sub';
      insert into host_usage (user_id, month, events_created) values (new.owner_id, usage_month(), 1)
      on conflict (user_id, month) do update set events_created = host_usage.events_created + 1;
      return new;
    end if;
    new.plan := 'free';
    return new;
  end if;

  insert into host_billing (user_id, plan) values (new.owner_id, 'free') on conflict (user_id) do nothing;
  select * into b from host_billing where user_id = new.owner_id for update;
  if b.trial_started_at is null then
    new.plan := 'trial';
    update host_billing set trial_started_at = now(), trial_event_id = new.id, updated_at = now()
     where user_id = new.owner_id;
  else
    new.plan := 'free';
  end if;
  return new;
end;
$$;

drop trigger if exists events_assign_plan on public.events;
create trigger events_assign_plan before insert on public.events
  for each row execute function public.events_assign_plan();

-- Hosts can edit their event, but not its plan, payment or counters.
create or replace function public.events_guard()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and coalesce(current_setting('ancular.internal', true), '') <> 'on' then
    new.plan := old.plan;
    new.paid_at := old.paid_at;
    new.uploads_total := old.uploads_total;
    new.extra_months := old.extra_months;
    new.first_live_at := old.first_live_at;
  end if;
  if new.photos_live and new.first_live_at is null then
    new.first_live_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists events_guard on public.events;
create trigger events_guard before update on public.events
  for each row execute function public.events_guard();

-- Photo uploads: enforce the event's limit and count every upload.
create or replace function public.photos_count_upload()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lim integer;
  used integer;
begin
  perform 1 from events where id = new.event_id for update;
  lim := event_upload_limit(new.event_id);
  used := event_uploads_used(new.event_id);
  if used >= lim then
    if lim = 0 then
      raise exception 'Ancular: Unlock this event to add photos.';
    end if;
    raise exception 'Ancular: This event has used its % uploads.', to_char(lim, 'FM999,999');
  end if;
  perform set_config('ancular.internal', 'on', true);
  update events set uploads_total = uploads_total + 1 where id = new.event_id;
  perform set_config('ancular.internal', 'off', true);
  return new;
end;
$$;

drop trigger if exists photos_count_upload on public.photos;
create trigger photos_count_upload before insert on public.photos
  for each row execute function public.photos_count_upload();

-- Face scans (server only): count one scan for a subscription event; false when the month's
-- scans are used up. Pass, trial and legacy events are limited by their uploads instead.
create or replace function public.use_face_scan(p_event uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  e events;
  hp text;
  lim integer;
  u host_usage;
begin
  select * into e from events where id = p_event;
  if not found then return false; end if;
  if e.plan <> 'sub' then return true; end if;
  hp := host_active_plan(e.owner_id);
  if hp = 'free' then return false; end if;
  select scans_per_month into lim from plan_limits(hp);
  insert into host_usage (user_id, month) values (e.owner_id, usage_month()) on conflict do nothing;
  select * into u from host_usage where user_id = e.owner_id and month = usage_month() for update;
  if u.scans >= floor((lim + u.extra_scans) * 1.1) then return false; end if;
  update host_usage set scans = scans + 1 where user_id = e.owner_id and month = usage_month();
  return true;
end;
$$;
revoke execute on function public.use_face_scan(uuid) from public, anon, authenticated;
grant execute on function public.use_face_scan(uuid) to service_role;

-- When a host subscribes, their trial and unpaid events from the last 30 days move onto the
-- subscription (up to the month's event allowance). Server only.
create or replace function public.adopt_events_into_subscription(p_user uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  hp text := host_active_plan(p_user);
  lim integer;
  made integer;
  moved integer := 0;
  r record;
begin
  if hp = 'free' then return 0; end if;
  select events_per_month into lim from plan_limits(hp);
  insert into host_usage (user_id, month) values (p_user, usage_month()) on conflict do nothing;
  select events_created into made from host_usage where user_id = p_user and month = usage_month();
  perform set_config('ancular.internal', 'on', true);
  for r in
    select id from events
    where owner_id = p_user and plan in ('trial', 'free') and created_at > now() - interval '30 days'
    order by created_at desc
  loop
    exit when made >= lim;
    update events set plan = 'sub' where id = r.id;
    made := made + 1;
    moved := moved + 1;
  end loop;
  perform set_config('ancular.internal', 'off', true);
  update host_usage set events_created = made where user_id = p_user and month = usage_month();
  return moved;
end;
$$;
revoke execute on function public.adopt_events_into_subscription(uuid) from public, anon, authenticated;
grant execute on function public.adopt_events_into_subscription(uuid) to service_role;

-- Everything a host's screens need about one event's plan.
create or replace function public.event_plan_state(p_event uuid)
returns table (
  event_plan text, host_plan text, uploads_used integer, uploads_limit integer,
  guest_open boolean, guest_until timestamptz, trial_ends timestamptz,
  scans_used integer, scans_limit integer
)
language sql stable security definer set search_path = public as $$
  select e.plan,
         host_active_plan(e.owner_id),
         event_uploads_used(e.id),
         event_upload_limit(e.id),
         event_open_for_guests(e.id),
         event_guest_until(e.id),
         case when e.plan = 'trial' then coalesce(b.trial_started_at, e.created_at) + interval '7 days' end,
         coalesce(u.scans, 0),
         (select scans_per_month from plan_limits(host_active_plan(e.owner_id))) + coalesce(u.extra_scans, 0)
  from events e
  left join host_billing b on b.user_id = e.owner_id
  left join host_usage u on u.user_id = e.owner_id and u.month = usage_month()
  where e.id = p_event and is_event_host(p_event);
$$;
revoke execute on function public.event_plan_state(uuid) from public, anon;
grant execute on function public.event_plan_state(uuid) to authenticated;

-- A host's account-level state: plan, trial, this month's usage.
create or replace function public.host_plan_state()
returns table (
  plan text, billing_interval text, subscription_status text, current_period_end timestamptz,
  trial_started_at timestamptz, events_created integer, events_limit integer,
  scans_used integer, scans_limit integer
)
language sql stable security definer set search_path = public as $$
  select host_active_plan(auth.uid()),
         b.billing_interval, b.subscription_status, b.current_period_end,
         b.trial_started_at,
         coalesce(u.events_created, 0),
         (select events_per_month from plan_limits(host_active_plan(auth.uid()))),
         coalesce(u.scans, 0),
         (select scans_per_month from plan_limits(host_active_plan(auth.uid()))) + coalesce(u.extra_scans, 0)
  from (select auth.uid() as uid) me
  left join host_billing b on b.user_id = me.uid
  left join host_usage u on u.user_id = me.uid and u.month = usage_month();
$$;
revoke execute on function public.host_plan_state() from public, anon;
grant execute on function public.host_plan_state() to authenticated;

grant execute on function public.event_open_for_guests(uuid) to authenticated;
revoke execute on function public.event_open_for_guests(uuid) from anon;

-- Old helpers that no longer apply. (event_allowance and live_events_this_month stay until the
-- new code is live, then a later migration removes them.)
drop function if exists public.enforce_free_live_event_limit();
drop function if exists public.new_event_is_free();
drop function if exists public.protect_event_plan();

-- Guests only see their matched photos while the event is open to them.
drop policy if exists "guests view their matched photos" on public.photos;
create policy "guests view their matched photos" on public.photos
  for select using (
    exists (
      select 1 from photo_matches pm
      where pm.photo_id = photos.id and pm.user_id = auth.uid() and not pm.rejected
    )
    and event_open_for_guests(photos.event_id)
  );

-- Invite: add whether guests can use the event now ('open', 'not_open' or 'closed').
drop function if exists public.get_event_invite(text);
create function public.get_event_invite(p_code text)
returns table (
  id uuid, name text, host_name text, kind text, event_date date, join_mode text, status text,
  brand_logo_path text, brand_cover_path text, brand_color text, brand_message text,
  photos_ready boolean,
  verified_name text, verified_domain text, verified_at timestamptz,
  guest_state text
)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, e.host_name, e.kind, e.event_date, e.join_mode, e.status,
         coalesce(e.brand_logo_path, op.logo_path), e.brand_cover_path,
         coalesce(e.brand_color, op.brand_color), e.brand_message,
         e.photos_live and exists (select 1 from photos p where p.event_id = e.id and p.status = 'ready'),
         v.org_name, v.website_domain, v.decided_at,
         case when event_open_for_guests(e.id) then 'open'
              when e.plan = 'free' then 'not_open'
              else 'closed' end
  from events e
  left join organisation_profiles op on op.user_id = e.owner_id
  left join organiser_verifications v on v.user_id = e.owner_id and v.status = 'approved'
  where e.invite_code = upper(trim(p_code));
$$;
grant execute on function public.get_event_invite(text) to anon, authenticated;


commit;
