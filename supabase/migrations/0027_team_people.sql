-- People on one event or one Library collection.
-- The owner adds or removes any team member. An event admin on that event (or collection) can remove
-- Viewers and Contributors from it, but not add people or remove other event admins.

-- Everyone on the owner's team, and whether they're on this event. For the owner and event admins on it.
create or replace function public.event_people(p_event uuid)
returns table (user_id uuid, email text, name text, role text, has_access boolean, created_it boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, u.raw_user_meta_data ->> 'full_name', m.role,
         exists (select 1 from team_event_access a where a.event_id = e.id and a.user_id = m.user_id) or e.created_by = m.user_id,
         e.created_by = m.user_id
  from events e
  join team_members m on m.owner_id = e.owner_id
  join auth.users u on u.id = m.user_id
  where e.id = p_event and event_team_role(p_event) in ('owner', 'event_admin')
  order by 6 desc, 5 desc, coalesce(u.raw_user_meta_data ->> 'full_name', u.email);
$$;

create or replace function public.collection_people(p_folder uuid)
returns table (user_id uuid, email text, name text, role text, has_access boolean, created_it boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, u.raw_user_meta_data ->> 'full_name', m.role,
         exists (select 1 from team_collection_access a where a.folder_id = f.id and a.user_id = m.user_id),
         false
  from library_folders f
  join team_members m on m.owner_id = f.owner_id
  join auth.users u on u.id = m.user_id
  where f.id = p_folder and f.parent_id is null and library_folder_role(p_folder) in ('owner', 'event_admin')
  order by 5 desc, coalesce(u.raw_user_meta_data ->> 'full_name', u.email);
$$;

-- Add (owner only) or remove (owner; or an event admin on it, for Viewers and Contributors).
create or replace function public.event_set_member(p_event uuid, p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  me text := event_team_role(p_event);
  owner uuid := (select owner_id from events where id = p_event);
  their text := (select role from team_members where owner_id = owner and user_id = p_user);
begin
  if their is null then raise exception 'Ancular: They''re not on this team.'; end if;
  if p_on then
    if me <> 'owner' or me is null then raise exception 'Ancular: Only the account owner can add people to an event.'; end if;
    insert into team_event_access (owner_id, user_id, event_id) values (owner, p_user, p_event) on conflict do nothing;
  else
    if me is null or me not in ('owner', 'event_admin') then raise exception 'Ancular: You can''t change who''s on this event.'; end if;
    if me = 'event_admin' and their = 'event_admin' then
      raise exception 'Ancular: Only the account owner can remove an event admin.';
    end if;
    delete from team_event_access where event_id = p_event and user_id = p_user;
  end if;
end;
$$;

create or replace function public.collection_set_member(p_folder uuid, p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  me text := library_folder_role(p_folder);
  owner uuid := (select owner_id from library_folders where id = p_folder and parent_id is null);
  their text := (select role from team_members where owner_id = owner and user_id = p_user);
begin
  if owner is null then raise exception 'Ancular: Share whole collections, not single albums.'; end if;
  if their is null then raise exception 'Ancular: They''re not on this team.'; end if;
  if p_on then
    if me is null or me <> 'owner' then raise exception 'Ancular: Only the account owner can add people to a collection.'; end if;
    insert into team_collection_access (owner_id, user_id, folder_id) values (owner, p_user, p_folder) on conflict do nothing;
  else
    if me is null or me not in ('owner', 'event_admin') then raise exception 'Ancular: You can''t change who''s on this collection.'; end if;
    if me = 'event_admin' and their = 'event_admin' then
      raise exception 'Ancular: Only the account owner can remove an event admin.';
    end if;
    delete from team_collection_access where folder_id = p_folder and user_id = p_user;
  end if;
end;
$$;

grant execute on function public.event_people(uuid), public.collection_people(uuid),
  public.event_set_member(uuid, uuid, boolean), public.collection_set_member(uuid, uuid, boolean) to authenticated;
