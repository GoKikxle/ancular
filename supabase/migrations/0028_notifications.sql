-- In-app notifications. The database writes them as things happen (guest asks to join, team changes,
-- verification decided); a daily check adds plan and trial endings. The app shows them under the bell.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The account it's about (the user's own, or a team's), so the bell can say which.
  account_id uuid references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  href text,
  -- Stops the same thing being announced twice (e.g. one "plan ending" per period).
  dedupe text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create unique index if not exists notifications_dedupe on public.notifications (user_id, dedupe) where dedupe is not null;

alter table public.notifications enable row level security;
drop policy if exists "see own notifications" on public.notifications;
create policy "see own notifications" on public.notifications for select using (user_id = auth.uid());

-- Email preferences: on by default, for the few notifications that also email.
create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  emails boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
drop policy if exists "own notification settings" on public.notification_settings;
create policy "own notification settings" on public.notification_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.notify(p_user uuid, p_account uuid, p_kind text, p_title text, p_body text, p_href text, p_dedupe text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into notifications (user_id, account_id, kind, title, body, href, dedupe)
  values (p_user, p_account, p_kind, left(p_title, 200), left(p_body, 500), p_href, p_dedupe)
  on conflict (user_id, dedupe) where dedupe is not null do nothing;
end;
$$;
revoke execute on function public.notify(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.account_name(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(o.org_name, ''), u.raw_user_meta_data ->> 'full_name', u.email)::text
  from auth.users u left join organisation_profiles o on o.user_id = u.id
  where u.id = p_user;
$$;
revoke execute on function public.account_name(uuid) from public, anon;

-- The signed-in user: their notifications, and marking them read.
create or replace function public.my_notifications(p_limit integer default 30)
returns table (id uuid, kind text, title text, body text, href text, created_at timestamptz, read boolean, account_name text, own boolean, account_id uuid)
language sql stable security definer set search_path = public as $$
  select n.id, n.kind, n.title, n.body, n.href, n.created_at, n.read_at is not null,
         case when n.account_id is null or n.account_id = auth.uid() then null else account_name(n.account_id) end,
         n.account_id is null or n.account_id = auth.uid(),
         n.account_id
  from notifications n
  where n.user_id = auth.uid()
  order by n.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;

create or replace function public.my_unread_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from notifications where user_id = auth.uid() and read_at is null;
$$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void language sql security definer set search_path = public as $$
  update notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
$$;

grant execute on function public.my_notifications(integer), public.my_unread_count(),
  public.mark_notifications_read(uuid[]) to authenticated;

-- 1. A guest asks to join an approval-only event: the owner and event admins on it.
create or replace function public.notify_guest_request()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  e record;
  who text := coalesce(nullif(trim(new.display_name), ''), 'A guest');
  admin record;
begin
  if new.role <> 'guest' or new.status <> 'pending' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'pending' then return new; end if;
  select id, name, owner_id into e from events where id = new.event_id;
  perform notify(e.owner_id, e.owner_id, 'guest_request', who || ' asked to join ' || e.name,
    'Let them in or decline from the Guests tab.', '/events/' || e.id || '?tab=guests',
    'guest_request:' || e.id || ':' || new.user_id);
  for admin in
    select m.user_id from team_members m
    where m.owner_id = e.owner_id and m.role = 'event_admin'
      and team_seats(host_active_plan(e.owner_id)) > 0
      and exists (select 1 from team_event_access a where a.event_id = e.id and a.user_id = m.user_id)
  loop
    perform notify(admin.user_id, e.owner_id, 'guest_request', who || ' asked to join ' || e.name,
      'Let them in or decline from the Guests tab.', '/events/' || e.id || '?tab=guests',
      'guest_request:' || e.id || ':' || new.user_id);
  end loop;
  return new;
end;
$$;
drop trigger if exists event_members_notify_request on public.event_members;
create trigger event_members_notify_request after insert or update of status on public.event_members
  for each row execute function public.notify_guest_request();

-- 2. Team invites, joins, leaves, removals and role changes.
create or replace function public.notify_team_invite()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  invitee uuid := (select id from auth.users where lower(email) = lower(new.email) limit 1);
begin
  if invitee is not null then
    perform notify(invitee, new.owner_id, 'team_invite',
      account_name(new.owner_id) || ' invited you to their team',
      'You''d join as ' || case new.role when 'event_admin' then 'an Event admin' when 'viewer' then 'a Viewer' else 'a Contributor' end || '.',
      '/team/join?token=' || new.token, 'team_invite:' || new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists team_invites_notify on public.team_invites;
create trigger team_invites_notify after insert on public.team_invites
  for each row execute function public.notify_team_invite();

create or replace function public.notify_team_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  label text;
begin
  if tg_op = 'INSERT' then
    perform notify(new.owner_id, new.owner_id, 'team_joined', account_name(new.user_id) || ' joined your team',
      'Choose the events and collections they can see.', '/profile?tab=team', null);
    -- The invite notification has done its job.
    update notifications set read_at = coalesce(read_at, now())
    where user_id = new.user_id and kind = 'team_invite' and account_id = new.owner_id;
  elsif tg_op = 'UPDATE' and new.role <> old.role then
    label := case new.role when 'event_admin' then 'Event admin' when 'viewer' then 'Viewer' else 'Contributor' end;
    perform notify(new.user_id, new.owner_id, 'team_role', 'You''re now ' ||
      case new.role when 'event_admin' then 'an ' else 'a ' end || label || ' on ' || account_name(new.owner_id) || '''s team',
      null, '/dashboard', null);
  elsif tg_op = 'DELETE' then
    if auth.uid() = old.user_id then
      perform notify(old.owner_id, old.owner_id, 'team_left', account_name(old.user_id) || ' left your team', null, '/profile?tab=team', null);
    else
      perform notify(old.user_id, old.user_id, 'team_removed', 'You were removed from ' || account_name(old.owner_id) || '''s team',
        'You no longer see their events or Library.', '/dashboard', null);
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
drop trigger if exists team_members_notify on public.team_members;
create trigger team_members_notify after insert or update of role or delete on public.team_members
  for each row execute function public.notify_team_change();

-- 3. Verification decided.
create or replace function public.notify_verification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = old.status or new.status not in ('approved', 'declined') then return new; end if;
  if new.status = 'approved' then
    perform notify(new.user_id, new.user_id, 'verification', 'You''re verified',
      'Guests now see a Verified badge with your name on your invites.', '/profile#verification',
      'verification:' || new.user_id || ':' || coalesce(new.decided_at, now())::date);
  else
    perform notify(new.user_id, new.user_id, 'verification', 'Your verification wasn''t approved',
      coalesce(nullif(new.note, ''), 'Open Organisation to see why and send it again.'), '/profile#verification',
      'verification:' || new.user_id || ':' || coalesce(new.decided_at, now())::date);
  end if;
  return new;
end;
$$;
drop trigger if exists organiser_verifications_notify on public.organiser_verifications;
create trigger organiser_verifications_notify after update of status on public.organiser_verifications
  for each row execute function public.notify_verification();

-- 4. Daily: plans and free trials ending. Returns who was told, so the app can email them.
create or replace function public.notify_endings()
returns table (user_id uuid, kind text, title text, body text, href text)
language plpgsql security definer set search_path = public as $$
declare
  r record;
  t text;
  b text;
  k text;
begin
  -- Plans ending in the next 3 days, or today. Stripe plans that renew aren't ending.
  for r in
    select hb.user_id, hb.plan, hb.current_period_end as ends, hb.stripe_subscription_id
    from host_billing hb
    where hb.plan <> 'free' and hb.current_period_end is not null
      and hb.current_period_end > now() and hb.current_period_end <= now() + interval '3 days'
      and (hb.stripe_subscription_id is null or hb.subscription_status = 'canceled')
  loop
    k := case when r.ends <= now() + interval '1 day' then 'plan_ending_today' else 'plan_ending_soon' end;
    t := initcap(r.plan) || ' ends ' || case when k = 'plan_ending_today' then 'tomorrow' else 'in ' || greatest(1, extract(day from r.ends - now())::int) || ' days' end;
    b := 'After that, new uploads stop and guests can''t open your events. Choose a plan in Settings to keep going.';
    if (select count(*) from notifications n where n.user_id = r.user_id and n.dedupe = k || ':' || r.ends::date) = 0 then
      perform notify(r.user_id, r.user_id, 'plan_ending', t, b, '/settings#plan', k || ':' || r.ends::date);
      user_id := r.user_id; kind := 'plan_ending'; title := t; body := b; href := '/settings#plan';
      return next;
    end if;
  end loop;

  -- Free trials ending within a day.
  for r in
    select hb.user_id, hb.trial_started_at + interval '7 days' as ends, hb.trial_event_id
    from host_billing hb
    where hb.plan = 'free' and hb.trial_started_at is not null
      and hb.trial_started_at + interval '7 days' > now()
      and hb.trial_started_at + interval '7 days' <= now() + interval '1 day'
  loop
    t := 'Your free trial ends tomorrow';
    b := 'Guests can''t open your trial event after that. Unlock it with an Event pass or a plan.';
    if (select count(*) from notifications n where n.user_id = r.user_id and n.dedupe = 'trial_ending:' || r.ends::date) = 0 then
      perform notify(r.user_id, r.user_id, 'trial_ending', t, b, '/events/' || r.trial_event_id || '?tab=photos', 'trial_ending:' || r.ends::date);
      user_id := r.user_id; kind := 'trial_ending'; title := t; body := b; href := '/events/' || r.trial_event_id || '?tab=photos';
      return next;
    end if;
  end loop;
end;
$$;
revoke execute on function public.notify_endings() from public, anon, authenticated;

-- The app (server side) adds a few notifications itself, e.g. "photos are live and guests were emailed".
grant execute on function public.notify(uuid, uuid, text, text, text, text, text) to service_role;
grant execute on function public.notify_endings() to service_role;
grant execute on function public.account_name(uuid) to service_role;
