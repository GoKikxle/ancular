-- Big events: how many guests the host expects, a festival / large-gathering event type,
-- and a coverage summary for the host's event page.

alter table public.events add column if not exists expected_guests text
  check (expected_guests in ('under_100', '100_500', '500_2000', '2000_10000', '10000_plus'));

alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check
  check (kind in ('wedding', 'church', 'party', 'birthday', 'corporate', 'festival', 'other'));

-- Photos, faces found and guests joined, for the host's coverage gauge. Runs as the
-- caller, so row level security limits it to hosts of the event.
create or replace function public.event_coverage(p_event uuid)
returns table (photos bigint, faces bigint, guests bigint)
language sql stable security invoker set search_path = public as $$
  select
    (select count(*) from photos p where p.event_id = p_event and p.status = 'ready'),
    (select coalesce(sum(p.face_count), 0) from photos p where p.event_id = p_event and p.status = 'ready'),
    (select count(*) from event_members m where m.event_id = p_event and m.role = 'guest' and m.status = 'approved');
$$;
grant execute on function public.event_coverage(uuid) to authenticated;

-- Invite: also return expected_guests, so big events can set guests' expectations.
drop function if exists public.get_event_invite(text);
create function public.get_event_invite(p_code text)
returns table (
  id uuid, name text, host_name text, kind text, event_date date, join_mode text, status text,
  brand_logo_path text, brand_cover_path text, brand_color text, brand_message text,
  photos_ready boolean,
  verified_name text, verified_domain text, verified_at timestamptz,
  guest_state text,
  expected_guests text
)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, e.host_name, e.kind, e.event_date, e.join_mode, e.status,
         coalesce(e.brand_logo_path, op.logo_path), e.brand_cover_path,
         coalesce(e.brand_color, op.brand_color), e.brand_message,
         e.photos_live and exists (select 1 from photos p where p.event_id = e.id and p.status = 'ready'),
         v.org_name, v.website_domain, v.decided_at,
         case when event_open_for_guests(e.id) then 'open'
              when e.plan = 'free' then 'not_open'
              else 'closed' end,
         e.expected_guests
  from events e
  left join organisation_profiles op on op.user_id = e.owner_id
  left join organiser_verifications v on v.user_id = e.owner_id and v.status = 'approved'
  where e.invite_code = upper(trim(p_code));
$$;
grant execute on function public.get_event_invite(text) to anon, authenticated;
