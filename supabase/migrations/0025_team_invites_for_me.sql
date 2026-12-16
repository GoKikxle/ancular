-- Invites waiting for the signed-in user's email, so someone who signs in without the link still sees them.
create or replace function public.my_invites()
returns table (token text, owner_name text, role text)
language sql stable security definer set search_path = public as $$
  select i.token,
         coalesce(nullif(o.org_name, ''), u.raw_user_meta_data ->> 'full_name', u.email)::text,
         i.role
  from team_invites i
  join auth.users u on u.id = i.owner_id
  left join organisation_profiles o on o.user_id = i.owner_id
  where lower(i.email) = (select lower(email) from auth.users where id = auth.uid())
    and i.accepted_at is null and i.expires_at > now()
    and team_seats(host_active_plan(i.owner_id)) > 0
  order by i.created_at desc;
$$;
grant execute on function public.my_invites() to authenticated;

-- The invite page shows who it's from before sign-in. The token is a long random secret, so this
-- reveals nothing to someone without the link.
grant execute on function public.team_invite_info(text) to anon;
