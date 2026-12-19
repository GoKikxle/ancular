-- Beta ("legacy") events no longer get special treatment. They follow the owner's plan like any
-- other plan event: paid hosts keep their plan's limits; free hosts can only view and delete,
-- guests and the share link are off, the same as an ended trial. An Event pass or a plan unlocks them.
-- Stops an old beta event being renamed and reused as a free, unlimited new event.

select set_config('ancular.internal', 'on', false);
update public.events set plan = 'sub' where plan = 'legacy';
select set_config('ancular.internal', '', false);

alter table public.events drop constraint if exists events_plan_check;
alter table public.events add constraint events_plan_check check (plan in ('trial', 'free', 'pass', 'sub'));
