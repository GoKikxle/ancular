-- Team members only see what the owner adds them to: chosen events, and chosen Library collections
-- (with every album inside). A new member sees nothing until the owner adds them.
-- Event admins also see the events they create.

create table if not exists public.team_event_access (
  owner_id uuid not null,
  user_id uuid not null,
  event_id uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id),
  foreign key (owner_id, user_id) references public.team_members (owner_id, user_id) on delete cascade
);
create index if not exists team_event_access_event_idx on public.team_event_access (event_id);

create table if not exists public.team_collection_access (
  owner_id uuid not null,
  user_id uuid not null,
  folder_id uuid not null references public.library_folders (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, folder_id),
  foreign key (owner_id, user_id) references public.team_members (owner_id, user_id) on delete cascade
);

alter table public.team_event_access enable row level security;
alter table public.team_collection_access enable row level security;

drop policy if exists "see own access" on public.team_event_access;
create policy "see own access" on public.team_event_access
  for select using (user_id = auth.uid() or owner_id = auth.uid());
drop policy if exists "see own access" on public.team_collection_access;
create policy "see own access" on public.team_collection_access
  for select using (user_id = auth.uid() or owner_id = auth.uid());

-- The signed-in user's role on one event: 'owner', or their team role if they were added to it
-- (or created it), else null. Every event rule (photos, faces, guests, uploads) goes through this.
create or replace function public.event_team_role(p_event uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  e record;
  r text;
begin
  select owner_id, created_by into e from events where id = p_event;
  if not found or auth.uid() is null then return null; end if;
  if e.owner_id = auth.uid() then return 'owner'; end if;
  r := team_role(e.owner_id);
  if r is null then return null; end if;
  if e.created_by = auth.uid()
     or exists (select 1 from team_event_access a where a.event_id = p_event and a.user_id = auth.uid()) then
    return r;
  end if;
  return null;
end;
$$;

-- The signed-in user's role on a Library folder: 'owner', or their team role if they were added to
-- its collection (the folder itself, or its parent for an album), else null.
create or replace function public.library_folder_role(p_folder uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  f record;
  r text;
begin
  select owner_id, coalesce(parent_id, id) as collection into f from library_folders where id = p_folder;
  if not found or auth.uid() is null then return null; end if;
  if f.owner_id = auth.uid() then return 'owner'; end if;
  r := team_role(f.owner_id);
  if r is null then return null; end if;
  if exists (select 1 from team_collection_access a where a.folder_id = f.collection and a.user_id = auth.uid()) then
    return r;
  end if;
  return null;
end;
$$;
grant execute on function public.library_folder_role(uuid) to authenticated;

-- Events: members see and delete only the events they're on.
drop policy if exists "team members see team events" on public.events;
create policy "team members see team events" on public.events
  for select using (event_team_role(id) is not null);
drop policy if exists "event admins delete team events" on public.events;
create policy "event admins delete team events" on public.events
  for delete using (event_team_role(id) = 'event_admin');

-- Library folders: members see collections they were added to, and the albums inside. They can add
-- albums inside those collections; only the owner makes new collections.
drop policy if exists "team members see library folders" on public.library_folders;
create policy "team members see library folders" on public.library_folders
  for select using (library_folder_role(id) is not null);
drop policy if exists "team members add library folders" on public.library_folders;
create policy "team members add library folders" on public.library_folders
  for insert with check (
    parent_id is not null and created_by = auth.uid()
    and library_folder_role(parent_id) in ('contributor', 'event_admin')
  );
drop policy if exists "team members change library folders" on public.library_folders;
create policy "team members change library folders" on public.library_folders
  for update using (
    library_folder_role(id) = 'event_admin' or (library_folder_role(id) = 'contributor' and created_by = auth.uid())
  );
drop policy if exists "team members delete library folders" on public.library_folders;
create policy "team members delete library folders" on public.library_folders
  for delete using (
    library_folder_role(id) = 'event_admin' or (library_folder_role(id) = 'contributor' and created_by = auth.uid())
  );

-- Library photos follow their album's collection.
drop policy if exists "team members see library photos" on public.library_photos;
create policy "team members see library photos" on public.library_photos
  for select using (folder_id is not null and library_folder_role(folder_id) is not null);
drop policy if exists "team members add library photos" on public.library_photos;
create policy "team members add library photos" on public.library_photos
  for insert with check (
    uploaded_by = auth.uid() and folder_id is not null and library_folder_role(folder_id) in ('contributor', 'event_admin')
  );
drop policy if exists "team members change library photos" on public.library_photos;
create policy "team members change library photos" on public.library_photos
  for update using (
    folder_id is not null and (
      library_folder_role(folder_id) = 'event_admin'
      or (library_folder_role(folder_id) = 'contributor' and uploaded_by = auth.uid())
    )
  );
drop policy if exists "team members delete library photos" on public.library_photos;
create policy "team members delete library photos" on public.library_photos
  for delete using (
    folder_id is not null and (
      library_folder_role(folder_id) = 'event_admin'
      or (library_folder_role(folder_id) = 'contributor' and uploaded_by = auth.uid())
    )
  );

-- Owner sets what a member can see: replaces their events and collections with these lists.
create or replace function public.team_set_access(p_user uuid, p_events uuid[], p_collections uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from team_members where owner_id = auth.uid() and user_id = p_user) then
    raise exception 'Ancular: They''re not on your team.';
  end if;
  delete from team_event_access where owner_id = auth.uid() and user_id = p_user;
  insert into team_event_access (owner_id, user_id, event_id)
  select auth.uid(), p_user, e.id from events e
  where e.owner_id = auth.uid() and e.id = any (coalesce(p_events, '{}'));
  delete from team_collection_access where owner_id = auth.uid() and user_id = p_user;
  insert into team_collection_access (owner_id, user_id, folder_id)
  select auth.uid(), p_user, f.id from library_folders f
  where f.owner_id = auth.uid() and f.parent_id is null and f.id = any (coalesce(p_collections, '{}'));
end;
$$;
grant execute on function public.team_set_access(uuid, uuid[], uuid[]) to authenticated;
