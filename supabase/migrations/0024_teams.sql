-- Teams (Premium and Enterprise): an account owner invites people to work on their events and Library.
-- Everything a member does happens on the owner's account: the owner's plan, limits and storage.
--
-- Roles
--   viewer       sees the owner's events, photos, guests and Library. Changes nothing.
--   contributor  viewer, plus uploads to events and the Library, and removes only their own uploads.
--   event_admin  everything on events and the Library: create, rename, settings, guests, delete any photo,
--                delete events. Not billing, the organisation profile or the team.
--   owner        the account itself (not stored here).
--
-- Members lose access as soon as the owner's plan is no longer Premium or Enterprise.

-- Tables ------------------------------------------------------------------------------------------
create table if not exists public.team_members (
  owner_id uuid not null references auth.users (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('viewer', 'contributor', 'event_admin')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (owner_id, user_id),
  check (owner_id <> user_id)
);
create index if not exists team_members_user_idx on public.team_members (user_id);

create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320),
  role text not null check (role in ('viewer', 'contributor', 'event_admin')),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null
);
create unique index if not exists team_invites_open_email
  on public.team_invites (owner_id, lower(email)) where accepted_at is null;

alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;

-- Who made what, so contributors can remove their own work.
alter table public.events add column if not exists created_by uuid references auth.users (id) on delete set null default auth.uid();
alter table public.library_photos add column if not exists uploaded_by uuid references auth.users (id) on delete set null default auth.uid();
alter table public.library_folders add column if not exists created_by uuid references auth.users (id) on delete set null default auth.uid();

-- Rules -------------------------------------------------------------------------------------------
-- Members allowed on a plan.
create or replace function public.team_seats(p_plan text)
returns integer language sql immutable as $$
  select case p_plan when 'enterprise' then 10 when 'premium' then 5 else 0 end;
$$;

-- The signed-in user's role on an owner's account: 'owner', a member role, or null.
create or replace function public.team_role(p_owner uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null or p_owner is null then null
    when p_owner = auth.uid() then 'owner'
    else (
      select m.role from team_members m
      where m.owner_id = p_owner and m.user_id = auth.uid()
        and team_seats(host_active_plan(p_owner)) > 0
    )
  end;
$$;

-- The signed-in user's team role on an event's owner account.
create or replace function public.event_team_role(p_event uuid)
returns text language sql stable security definer set search_path = public as $$
  select team_role(e.owner_id) from events e where e.id = p_event;
$$;

-- Hosts are now the owner (and legacy co-hosts) plus the owner's event admins. Every existing
-- host rule (event settings, guests, faces, deleting photos, branding) follows from this.
-- plpgsql so the common case, the owner, returns before any team lookup.
create or replace function public.is_event_host(p_event uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if exists (select 1 from event_members
             where event_id = p_event and user_id = auth.uid() and role = 'host' and status = 'approved') then
    return true;
  end if;
  return coalesce(event_team_role(p_event) = 'event_admin', false);
end;
$$;

-- Can see the event's photos and guests: hosts and every team member.
create or replace function public.can_view_event(p_event uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if exists (select 1 from event_members
             where event_id = p_event and user_id = auth.uid() and role = 'host' and status = 'approved') then
    return true;
  end if;
  return event_team_role(p_event) is not null;
end;
$$;

-- Can add photos to the event: hosts and contributors.
create or replace function public.can_upload_to_event(p_event uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if is_event_host(p_event) then return true; end if;
  return coalesce(event_team_role(p_event) = 'contributor', false);
end;
$$;

-- Library storage, counted on the owner.
create or replace function public.library_quota_for(p_owner uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select case host_active_plan(p_owner)
    when 'enterprise' then 3000000000000
    when 'premium' then 1000000000000
    when 'pro' then 500000000000
    else 0
  end::bigint;
$$;
create or replace function public.library_usage_for(p_owner uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(bytes), 0)::bigint from library_photos where owner_id = p_owner and status <> 'failed';
$$;

grant execute on function public.team_role(uuid), public.event_team_role(uuid), public.can_upload_to_event(uuid), public.can_view_event(uuid),
  public.library_quota_for(uuid), public.library_usage_for(uuid), public.team_seats(text) to authenticated;

-- Plan state for an event: every team member needs it (uploads left, whether guests can open it).
create or replace function public.event_plan_state(p_event uuid)
returns table (event_plan text, host_plan text, uploads_used integer, uploads_limit integer, guest_open boolean,
               guest_until timestamptz, trial_ends timestamptz, scans_used integer, scans_limit integer)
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
  where e.id = p_event and can_view_event(p_event);
$$;

-- An owner's plan, for event admins creating events on the owner's account.
create or replace function public.team_owner_plan(p_owner uuid)
returns table (plan text, events_created integer, events_limit integer)
language sql stable security definer set search_path = public as $$
  select host_active_plan(p_owner),
         coalesce((select events_created from host_usage where user_id = p_owner and month = usage_month()), 0),
         (select events_per_month from plan_limits(host_active_plan(p_owner)))
  where team_role(p_owner) in ('owner', 'event_admin');
$$;
grant execute on function public.team_owner_plan(uuid) to authenticated;

-- Events ------------------------------------------------------------------------------------------
drop policy if exists "team members see team events" on public.events;
create policy "team members see team events" on public.events
  for select using (team_role(owner_id) is not null);

drop policy if exists "event admins create team events" on public.events;
create policy "event admins create team events" on public.events
  for insert with check (team_role(owner_id) = 'event_admin' and created_by = auth.uid());

drop policy if exists "event admins delete team events" on public.events;
create policy "event admins delete team events" on public.events
  for delete using (team_role(owner_id) = 'event_admin');

-- Photos ------------------------------------------------------------------------------------------
-- One rule for hosts and members, so owners' photo lists don't run a team lookup per photo.
drop policy if exists "hosts view photos" on public.photos;
drop policy if exists "team members view photos" on public.photos;
drop policy if exists "hosts and team view photos" on public.photos;
create policy "hosts and team view photos" on public.photos
  for select using (can_view_event(event_id));

drop policy if exists "contributors add photos" on public.photos;
create policy "contributors add photos" on public.photos
  for insert with check (event_team_role(event_id) = 'contributor' and uploaded_by = auth.uid());

drop policy if exists "contributors update own photos" on public.photos;
create policy "contributors update own photos" on public.photos
  for update using (event_team_role(event_id) = 'contributor' and uploaded_by = auth.uid());

drop policy if exists "contributors delete own photos" on public.photos;
create policy "contributors delete own photos" on public.photos
  for delete using (event_team_role(event_id) = 'contributor' and uploaded_by = auth.uid());

-- Faces of a contributor's own photos (written when their upload is scanned).
drop policy if exists "contributors manage faces of own photos" on public.faces;
create policy "contributors manage faces of own photos" on public.faces
  for all using (
    event_team_role(event_id) = 'contributor'
    and exists (select 1 from photos p where p.id = faces.photo_id and p.uploaded_by = auth.uid())
  ) with check (
    event_team_role(event_id) = 'contributor'
    and exists (select 1 from photos p where p.id = faces.photo_id and p.uploaded_by = auth.uid())
  );

-- Guests: every member can see who joined; approving and removing stays with hosts.
drop policy if exists "see own membership or as host" on public.event_members;
drop policy if exists "team members see guests" on public.event_members;
drop policy if exists "see own membership, as host or team" on public.event_members;
create policy "see own membership, as host or team" on public.event_members
  for select using (user_id = auth.uid() or can_view_event(event_id));

drop policy if exists "see own consents" on public.consents;
drop policy if exists "team members see consents" on public.consents;
drop policy if exists "see own consents, as host or team" on public.consents;
create policy "see own consents, as host or team" on public.consents
  for select using (user_id = auth.uid() or can_view_event(event_id));

-- Library -----------------------------------------------------------------------------------------
-- Owners keep their existing rules. Members: everyone sees; contributors and event admins add;
-- contributors change or remove only their own; event admins change anything.
drop policy if exists "team members see library folders" on public.library_folders;
create policy "team members see library folders" on public.library_folders
  for select using (team_role(owner_id) is not null);

drop policy if exists "team members add library folders" on public.library_folders;
create policy "team members add library folders" on public.library_folders
  for insert with check (team_role(owner_id) in ('contributor', 'event_admin') and created_by = auth.uid());

drop policy if exists "team members change library folders" on public.library_folders;
create policy "team members change library folders" on public.library_folders
  for update using (team_role(owner_id) = 'event_admin' or (team_role(owner_id) = 'contributor' and created_by = auth.uid()));

drop policy if exists "team members delete library folders" on public.library_folders;
create policy "team members delete library folders" on public.library_folders
  for delete using (team_role(owner_id) = 'event_admin' or (team_role(owner_id) = 'contributor' and created_by = auth.uid()));

drop policy if exists "team members see library photos" on public.library_photos;
create policy "team members see library photos" on public.library_photos
  for select using (team_role(owner_id) is not null);

drop policy if exists "team members add library photos" on public.library_photos;
create policy "team members add library photos" on public.library_photos
  for insert with check (team_role(owner_id) in ('contributor', 'event_admin') and uploaded_by = auth.uid());

drop policy if exists "team members change library photos" on public.library_photos;
create policy "team members change library photos" on public.library_photos
  for update using (team_role(owner_id) = 'event_admin' or (team_role(owner_id) = 'contributor' and uploaded_by = auth.uid()));

drop policy if exists "team members delete library photos" on public.library_photos;
create policy "team members delete library photos" on public.library_photos
  for delete using (team_role(owner_id) = 'event_admin' or (team_role(owner_id) = 'contributor' and uploaded_by = auth.uid()));

-- The paid-plan check on library inserts looked at the uploader's own plan; it now looks at the owner's.
drop policy if exists "library needs a paid plan" on public.library_folders;
create policy "library needs a paid plan" on public.library_folders
  as restrictive for insert with check (host_active_plan(owner_id) <> 'free');
drop policy if exists "library needs a paid plan" on public.library_photos;
create policy "library needs a paid plan" on public.library_photos
  as restrictive for insert with check (host_active_plan(owner_id) <> 'free');

-- Team tables -------------------------------------------------------------------------------------
-- Owners and members see the team list. Changes go through the functions below.
drop policy if exists "see own team" on public.team_members;
create policy "see own team" on public.team_members
  for select using (owner_id = auth.uid() or user_id = auth.uid() or team_role(owner_id) is not null);

drop policy if exists "owners see invites" on public.team_invites;
create policy "owners see invites" on public.team_invites
  for select using (owner_id = auth.uid());

-- Owner invites someone. Returns the invite token (for the email link).
create or replace function public.team_invite(p_email text, p_role text)
returns text language plpgsql security definer set search_path = public as $$
declare
  seats integer := team_seats(host_active_plan(auth.uid()));
  used integer;
  em text := lower(trim(p_email));
  tok text;
begin
  if auth.uid() is null then raise exception 'Ancular: Sign in again.'; end if;
  if seats = 0 then raise exception 'Ancular: Teams come with Premium and Enterprise.'; end if;
  if p_role not in ('viewer', 'contributor', 'event_admin') then raise exception 'Ancular: Choose a role.'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Ancular: Enter a valid email address.'; end if;
  if em = (select lower(email) from auth.users where id = auth.uid()) then
    raise exception 'Ancular: That''s your own email.';
  end if;
  if exists (select 1 from team_members m join auth.users u on u.id = m.user_id
             where m.owner_id = auth.uid() and lower(u.email) = em) then
    raise exception 'Ancular: They''re already on your team.';
  end if;
  select (select count(*) from team_members where owner_id = auth.uid())
       + (select count(*) from team_invites where owner_id = auth.uid() and accepted_at is null and expires_at > now()
          and lower(email) <> em)
    into used;
  if used >= seats then
    raise exception 'Ancular: Your plan has % team seats, and they''re all used.', seats;
  end if;
  -- A new invite to the same email replaces the old one.
  delete from team_invites where owner_id = auth.uid() and lower(email) = em and accepted_at is null;
  insert into team_invites (owner_id, email, role, invited_by)
  values (auth.uid(), em, p_role, auth.uid())
  returning token into tok;
  return tok;
end;
$$;

-- What an invite is for, before accepting it (shown on the invite page).
create or replace function public.team_invite_info(p_token text)
returns table (owner_name text, role text, email text, expired boolean, accepted boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(o.org_name, ''), u.raw_user_meta_data ->> 'full_name', u.email),
         i.role, i.email, i.expires_at <= now(), i.accepted_at is not null
  from team_invites i
  join auth.users u on u.id = i.owner_id
  left join organisation_profiles o on o.user_id = i.owner_id
  where i.token = p_token;
$$;

-- The signed-in user accepts. The invite must be for their email.
create or replace function public.team_accept(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  i team_invites;
  me text := (select lower(email) from auth.users where id = auth.uid());
begin
  if auth.uid() is null then raise exception 'Ancular: Sign in to accept the invite.'; end if;
  select * into i from team_invites where token = p_token for update;
  if not found then raise exception 'Ancular: This invite link isn''t valid.'; end if;
  if i.accepted_at is not null then
    if i.accepted_by = auth.uid() then return i.owner_id; end if;
    raise exception 'Ancular: This invite has already been used.';
  end if;
  if i.expires_at <= now() then raise exception 'Ancular: This invite has expired. Ask for a new one.'; end if;
  if lower(i.email) <> me then
    raise exception 'Ancular: This invite is for %. Sign in with that email.', i.email;
  end if;
  if i.owner_id = auth.uid() then raise exception 'Ancular: You can''t join your own team.'; end if;
  if team_seats(host_active_plan(i.owner_id)) = 0 then
    raise exception 'Ancular: This team isn''t available on their current plan.';
  end if;
  insert into team_members (owner_id, user_id, role, invited_by)
  values (i.owner_id, auth.uid(), i.role, i.invited_by)
  on conflict (owner_id, user_id) do update set role = excluded.role;
  update team_invites set accepted_at = now(), accepted_by = auth.uid() where id = i.id;
  return i.owner_id;
end;
$$;

-- Owner changes a member's role, or removes them. Members can also leave.
create or replace function public.team_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_role not in ('viewer', 'contributor', 'event_admin') then raise exception 'Ancular: Choose a role.'; end if;
  update team_members set role = p_role where owner_id = auth.uid() and user_id = p_user;
  if not found then raise exception 'Ancular: They''re not on your team.'; end if;
end;
$$;

create or replace function public.team_remove(p_owner uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from p_owner and auth.uid() is distinct from p_user then
    raise exception 'Ancular: Only the account owner can remove people.';
  end if;
  delete from team_members where owner_id = p_owner and user_id = p_user;
end;
$$;

create or replace function public.team_cancel_invite(p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from team_invites where id = p_id and owner_id = auth.uid() and accepted_at is null;
$$;

-- Owner's view of the team, with emails (auth.users isn't readable from the app).
create or replace function public.team_list()
returns table (user_id uuid, email text, name text, role text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, u.raw_user_meta_data ->> 'full_name', m.role, m.created_at
  from team_members m join auth.users u on u.id = m.user_id
  where m.owner_id = auth.uid()
  order by m.created_at;
$$;

-- Teams the signed-in user belongs to.
create or replace function public.my_teams()
returns table (owner_id uuid, owner_name text, role text)
language sql stable security definer set search_path = public as $$
  select m.owner_id, coalesce(nullif(o.org_name, ''), u.raw_user_meta_data ->> 'full_name', u.email), m.role
  from team_members m
  join auth.users u on u.id = m.owner_id
  left join organisation_profiles o on o.user_id = m.owner_id
  where m.user_id = auth.uid() and team_seats(host_active_plan(m.owner_id)) > 0
  order by 2;
$$;

grant execute on function public.team_invite(text, text), public.team_invite_info(text), public.team_accept(text),
  public.team_set_role(uuid, text), public.team_remove(uuid, uuid), public.team_cancel_invite(uuid),
  public.team_list(), public.my_teams() to authenticated;
revoke execute on function public.team_invite_info(text) from anon;
