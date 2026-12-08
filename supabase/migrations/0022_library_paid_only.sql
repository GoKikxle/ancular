-- The photo library comes with Pro, Premium and Enterprise. Free accounts (including
-- Event pass hosts) can't create collections, albums or library photos. Anything already
-- there stays readable.

create or replace function public.library_quota()
returns bigint language sql stable security definer set search_path = public as $$
  select case host_active_plan(auth.uid())
    when 'enterprise' then 3000000000000
    when 'premium' then 1000000000000
    when 'pro' then 500000000000
    else 0
  end::bigint;
$$;

drop policy if exists "library needs a paid plan" on public.library_folders;
create policy "library needs a paid plan" on public.library_folders
  as restrictive for insert with check (public.host_active_plan(auth.uid()) <> 'free');

drop policy if exists "library needs a paid plan" on public.library_photos;
create policy "library needs a paid plan" on public.library_photos
  as restrictive for insert with check (public.host_active_plan(auth.uid()) <> 'free');
