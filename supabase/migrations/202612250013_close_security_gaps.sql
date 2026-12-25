-- Close gaps found in the December 2026 security review:
--   1. Strict Mode sessions could be ended early by marking them 'completed'
--   2. Boundary logs and tasks could reference another user's rows
--   3. The public waitlist form accepted text of any length
--   4. anon/authenticated held table privileges the app never uses
-- Safe to re-run.

begin;

-- 1. An active strict session cannot leave 'active' before its timer ends.
-- started_at comes from the user's device, so allow two minutes of clock drift
-- for sessions that finish normally.
create or replace function private.protect_strict_focus_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_effective_role text;
  v_ends_at timestamptz;
begin
  v_effective_role := nullif(current_setting('role', true), 'none');
  if v_effective_role in ('postgres', 'service_role', 'supabase_admin')
     or (select private.is_super_admin()) then
    return new;
  end if;

  if old.strict_mode = true and old.status = 'active' then
    v_ends_at := old.started_at + make_interval(mins => old.target_minutes);

    if now() < v_ends_at
       and (new.status not in ('active', 'completed')
         or new.strict_mode = false
         or new.target_minutes < old.target_minutes
         or new.started_at is distinct from old.started_at
         or new.mode is distinct from old.mode) then
      raise exception 'Strict Mode lock cannot be shortened, cancelled, or altered before timer ends'
        using errcode = '42501';
    end if;

    if now() < v_ends_at - interval '2 minutes'
       and new.status = 'completed' then
      raise exception 'Strict Mode lock cannot be completed before timer ends'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- 2. Rows may only point at a boundary or goal step owned by the same user.
drop policy if exists "NotToDo logs insert own active" on public.not_to_do_logs;
create policy "NotToDo logs insert own active"
  on public.not_to_do_logs for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and exists (
      select 1 from public.not_to_do_items i
      where i.id = not_to_do_logs.item_id
        and i.user_id = (select auth.uid())
    )
  );

drop policy if exists "NotToDo logs update own active" on public.not_to_do_logs;
create policy "NotToDo logs update own active"
  on public.not_to_do_logs for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and exists (
      select 1 from public.not_to_do_items i
      where i.id = not_to_do_logs.item_id
        and i.user_id = (select auth.uid())
    )
  );

drop policy if exists "Tasks insert own active" on public.tasks;
create policy "Tasks insert own active"
  on public.tasks for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and (
      goal_step_id is null
      or exists (
        select 1 from public.goal_steps gs
        where gs.id = tasks.goal_step_id
          and gs.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Tasks update own active" on public.tasks;
create policy "Tasks update own active"
  on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and (
      goal_step_id is null
      or exists (
        select 1 from public.goal_steps gs
        where gs.id = tasks.goal_step_id
          and gs.user_id = (select auth.uid())
      )
    )
  );

-- 3. The waitlist is writable without signing in, so cap what it accepts.
-- NOT VALID leaves existing rows alone and applies to every new row.
alter table public.waitlist_entries
  drop constraint if exists waitlist_entries_size_check;
alter table public.waitlist_entries
  add constraint waitlist_entries_size_check
  check (
    char_length(email) between 3 and 254
    and email like '%_@_%'
    and char_length(full_name) <= 120
  ) not valid;

-- 4. Least privilege: signed-out visitors never use these tables, and signed-in
-- users need only row operations (RLS does not cover TRUNCATE).
revoke all on table
  public.goals, public.goal_steps, public.habits, public.habit_logs,
  public.daily_checkins, public.wellbeing_blocking_rules,
  public.wellbeing_app_limits, public.wellbeing_focus_sessions,
  public.wellbeing_usage_logs
from public, anon, authenticated;

grant select, insert, update, delete on table
  public.goals, public.goal_steps, public.habits, public.habit_logs,
  public.daily_checkins, public.wellbeing_blocking_rules,
  public.wellbeing_app_limits, public.wellbeing_focus_sessions,
  public.wellbeing_usage_logs
to authenticated;

commit;
