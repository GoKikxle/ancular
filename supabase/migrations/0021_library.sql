-- Photo library: Library › Collections › Albums.
-- Hosts store shoots here and add chosen photos to events. Files live in storage under
-- library/<owner>/<photo>/{original,preview,thumb,detect}.jpg; adding a photo to an event
-- copies the files across and finds faces there, like any other event photo.

create table if not exists public.library_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- null for a collection; the collection's id for an album.
  parent_id uuid references public.library_folders (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  -- Albums: {"kind":"auto"} | {"kind":"preset","index":n} | {"kind":"photo","src":"/api/..."}
  cover jsonb not null default '{"kind":"auto"}',
  shoot_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists library_folders_owner_idx on public.library_folders (owner_id, parent_id);

create table if not exists public.library_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The album it's in. Cleared when its album is deleted (the photo goes to Trash).
  folder_id uuid references public.library_folders (id) on delete set null,
  original_name text,
  width int,
  height int,
  bytes bigint not null default 0,
  starred boolean not null default false,
  status text not null default 'uploading' check (status in ('uploading', 'ready', 'failed')),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists library_photos_owner_idx on public.library_photos (owner_id, folder_id, created_at);

-- An event photo can come from the library. One copy per event.
alter table public.photos add column if not exists library_photo_id uuid references public.library_photos (id) on delete set null;
create unique index if not exists photos_event_library_uniq on public.photos (event_id, library_photo_id) where library_photo_id is not null;

alter table public.library_folders enable row level security;
alter table public.library_photos enable row level security;
drop policy if exists "owners manage their folders" on public.library_folders;
create policy "owners manage their folders" on public.library_folders
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "owners manage their library photos" on public.library_photos;
create policy "owners manage their library photos" on public.library_photos
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Storage used (Trash included until it's emptied) and the plan's allowance.
create or replace function public.library_usage()
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(bytes), 0)::bigint from library_photos where owner_id = auth.uid() and status <> 'failed';
$$;

create or replace function public.library_quota()
returns bigint language sql stable security definer set search_path = public as $$
  select case host_active_plan(auth.uid())
    when 'enterprise' then 3000000000000
    when 'premium' then 1000000000000
    when 'pro' then 500000000000
    else 10000000000
  end::bigint;
$$;

grant execute on function public.library_usage() to authenticated;
grant execute on function public.library_quota() to authenticated;
