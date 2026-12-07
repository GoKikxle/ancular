-- Verification is a paid feature (Pro, Premium, Enterprise).
-- 1. Only hosts on a paid plan can ask to be verified.
-- 2. The Verified badge only shows on invites while the host is still on a paid plan.

create or replace function public.request_verification(p_name text, p_website text, p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(p_name);
  v_domain text := lower(regexp_replace(regexp_replace(trim(p_website), '^[a-z]+://', '', 'i'), '^www\.|[/?#].*$', '', 'gi'));
  v_email text := lower(trim(p_email));
  v_email_domain text := split_part(lower(trim(p_email)), '@', 2);
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if host_active_plan(auth.uid()) = 'free' then
    raise exception 'Verification comes with Pro, Premium and Enterprise. Choose a plan first.';
  end if;
  if char_length(v_name) < 2 then raise exception 'Enter your organisation''s name'; end if;
  if v_domain !~ '^[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'Enter your organisation''s website, for example ccimanchester.org'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+$' then raise exception 'Enter an email address'; end if;
  if v_email_domain in ('gmail.com','googlemail.com','yahoo.com','yahoo.co.uk','hotmail.com','hotmail.co.uk','outlook.com','live.com','icloud.com','me.com','aol.com','proton.me','protonmail.com') then
    raise exception 'Use an email address on your organisation''s own domain, not %', v_email_domain;
  end if;
  if not (v_email_domain = v_domain or v_email_domain like '%.' || v_domain) then
    raise exception 'The email must be on %, for example info@%', v_domain, v_domain;
  end if;
  if exists (
    select 1 from organiser_verifications
    where status = 'approved' and user_id <> auth.uid()
      and name_key = lower(regexp_replace(v_name, '[^[:alnum:]]', '', 'g'))
  ) then
    raise exception 'Another organisation is already verified with that name. Contact hello@ancular.com';
  end if;
  if exists (select 1 from organiser_verifications where user_id = auth.uid() and status = 'approved') then
    raise exception 'You''re already verified. To change your details, contact hello@ancular.com';
  end if;

  insert into organiser_verifications (user_id, org_name, website_domain, contact_email, status, requested_at, decided_at)
  values (auth.uid(), v_name, v_domain, v_email, 'pending', now(), null)
  on conflict (user_id) do update set
    org_name = excluded.org_name, website_domain = excluded.website_domain,
    contact_email = excluded.contact_email, status = 'pending', requested_at = now(), decided_at = null;
end;
$$;
revoke execute on function public.request_verification(text, text, text) from public, anon;
grant execute on function public.request_verification(text, text, text) to authenticated;

-- Invite: the Verified badge needs an approved request and a host on a paid plan.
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
    and host_active_plan(e.owner_id) <> 'free'
  where e.invite_code = upper(trim(p_code));
$$;
grant execute on function public.get_event_invite(text) to anon, authenticated;
