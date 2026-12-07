-- DRAFT, not applied. Photo library: shoots stored in Ancular, published to events.
-- Pro, Premium and Enterprise only. Originals live in R2 under library/<owner>/<photo>.jpg.

create table public.library_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid references public.library_folders (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  cover jsonb not null default '{"kind":"auto"}', -- albums: auto | preset index | photo/upload path
  shoot_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index library_folders_owner_idx on public.library_folders (owner_id, parent_id);

create table public.library_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  folder_id uuid references public.library_folders (id) on delete set null, -- null = unsorted
  original_name text,
  width int,
  height int,
  bytes bigint not null default 0,
  taken_at timestamptz,          -- from EXIF
  starred boolean not null default false,
  status text not null default 'uploading' check (status in ('uploading', 'ready', 'failed')),
  deleted_at timestamptz,        -- trash: purged after 30 days
  created_at timestamptz not null default now()
);
create index library_photos_folder_idx on public.library_photos (owner_id, folder_id, created_at);

-- Publishing: an event photo can point at a library photo, so the original is stored once.
-- Faces are found (Rekognition IndexFaces) only when the event photo is created.
alter table public.photos add column library_photo_id uuid references public.library_photos (id) on delete set null;
create unique index photos_event_library_uniq on public.photos (event_id, library_photo_id) where library_photo_id is not null;

-- Storage used per host, against the plan's allowance (500 GB Pro, 1 TB Premium, 3 TB Enterprise).
create or replace function public.library_usage(p_owner uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(bytes), 0) from library_photos where owner_id = p_owner and deleted_at is null;
$$;

alter table public.library_folders enable row level security;
alter table public.library_photos enable row level security;
create policy "owners manage their folders" on public.library_folders for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners manage their photos" on public.library_photos for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- Team seats (Premium/Enterprise) later widen these to members of the owner's team.
