-- Water and sleep on each day's check-in, and a private evening line.
-- Safe to run more than once. Keeps every existing check-in.

begin;

alter table public.daily_checkins
  add column if not exists water_glasses smallint not null default 0
    constraint daily_checkins_water_glasses_range check (water_glasses between 0 and 30),
  -- Empty until the person says how long they slept.
  add column if not exists sleep_minutes smallint
    constraint daily_checkins_sleep_minutes_range check (sleep_minutes between 0 and 1440);

-- Check-ins now hold sleep and a personal line, so the admin account no longer
-- reads other people's. No screen in the app used that access.
drop policy if exists "DailyCheckins select own active or super admin" on public.daily_checkins;
drop policy if exists "DailyCheckins select own active" on public.daily_checkins;
create policy "DailyCheckins select own active"
  on public.daily_checkins for select
  using (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

commit;
