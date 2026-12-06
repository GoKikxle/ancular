-- Did guests keep their photos? One row each time someone saves or shares photos.
-- Like selfie_searches: no faces, no IP, user_id cleared if the account is deleted.
--   save       "Save full size" on one photo (logged by the server when the file is sent)
--   save_all   "Save all" / "Download all" finished
--   share      one photo sent through the phone's share sheet (WhatsApp etc.)
--   link       one photo sent as a WhatsApp link (computers)

create table if not exists public.photo_saves (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  event_id uuid not null references public.events (id) on delete cascade,
  photo_id uuid references public.photos (id) on delete set null,
  action text not null check (action in ('save', 'save_all', 'share', 'link')),
  photos int not null default 1 check (photos between 1 and 10000),
  by_host boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists photo_saves_event_idx on public.photo_saves (event_id);
create index if not exists photo_saves_created_idx on public.photo_saves (created_at);
alter table public.photo_saves enable row level security; -- no policies: service role only

-- Per event, how far guests got: searched -> found photos -> saved or shared any.
create or replace function public.admin_event_funnel(p_limit int default 12)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(t order by t.created_at desc), '[]') from (
    select e.id, e.name, e.created_at,
           (select count(distinct s.user_id) from selfie_searches s where s.event_id = e.id) as searched,
           (select count(distinct m.user_id) from photo_matches m
              where m.event_id = e.id and not m.rejected and m.user_id <> e.owner_id) as found,
           (select count(distinct v.user_id) from photo_saves v where v.event_id = e.id and not v.by_host) as saved,
           (select coalesce(sum(v.photos), 0) from photo_saves v where v.event_id = e.id and not v.by_host) as photos_saved,
           (select min(v.created_at) from photo_saves v where v.event_id = e.id) as tracking_since
    from events e order by e.created_at desc limit greatest(1, least(p_limit, 50))
  ) t;
$$;
revoke execute on function public.admin_event_funnel(int) from public, anon, authenticated;
grant execute on function public.admin_event_funnel(int) to service_role;
