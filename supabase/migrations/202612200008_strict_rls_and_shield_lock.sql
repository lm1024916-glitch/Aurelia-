-- Enforce Pro tier entitlement in Postgres RLS for Wellbeing Pro Suite
-- Enforce database-level Strict Mode lock so active strict sessions cannot be cancelled early
-- Support 'shield' mode in wellbeing_focus_sessions for timed app/feed locks

create or replace function private.is_pro_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = (select auth.uid())
      and u.status = 'active'
      and (
        u.plan = 'pro'
        or u.role = 'SUPER_ADMIN'
      )
  ) or (select private.is_super_admin());
$$;

-- Tighten wellbeing INSERT/UPDATE policies to require Pro entitlement at DB level
drop policy if exists "Wellbeing blocking insert own active" on public.wellbeing_blocking_rules;
create policy "Wellbeing blocking insert own active"
  on public.wellbeing_blocking_rules for insert
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing blocking update own active" on public.wellbeing_blocking_rules;
create policy "Wellbeing blocking update own active"
  on public.wellbeing_blocking_rules for update
  using ((select auth.uid()) = user_id and (select private.is_pro_user()))
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing limits insert own active" on public.wellbeing_app_limits;
create policy "Wellbeing limits insert own active"
  on public.wellbeing_app_limits for insert
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing limits update own active" on public.wellbeing_app_limits;
create policy "Wellbeing limits update own active"
  on public.wellbeing_app_limits for update
  using ((select auth.uid()) = user_id and (select private.is_pro_user()))
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing sessions insert own active" on public.wellbeing_focus_sessions;
create policy "Wellbeing sessions insert own active"
  on public.wellbeing_focus_sessions for insert
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing sessions update own active" on public.wellbeing_focus_sessions;
create policy "Wellbeing sessions update own active"
  on public.wellbeing_focus_sessions for update
  using ((select auth.uid()) = user_id and (select private.is_pro_user()))
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing usage insert own active" on public.wellbeing_usage_logs;
create policy "Wellbeing usage insert own active"
  on public.wellbeing_usage_logs for insert
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

drop policy if exists "Wellbeing usage update own active" on public.wellbeing_usage_logs;
create policy "Wellbeing usage update own active"
  on public.wellbeing_usage_logs for update
  using ((select auth.uid()) = user_id and (select private.is_pro_user()))
  with check ((select auth.uid()) = user_id and (select private.is_pro_user()));

-- Allow 'shield' mode for timed app/feed lockouts on wellbeing_focus_sessions
do $$
declare
  v_conname text;
begin
  for v_conname in
    select conname
    from pg_constraint
    where conrelid = 'public.wellbeing_focus_sessions'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%mode%'
  loop
    execute format('alter table public.wellbeing_focus_sessions drop constraint if exists %I', v_conname);
  end loop;
end $$;

alter table public.wellbeing_focus_sessions
  add constraint wellbeing_focus_sessions_mode_check
  check (mode in ('pomodoro', 'custom', 'shield'));

-- Prevent cancelling active Strict Mode focus/shield sessions in DB before timer ends
create or replace function private.protect_strict_focus_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_effective_role text;
begin
  v_effective_role := nullif(current_setting('role', true), 'none');
  if v_effective_role in ('postgres', 'service_role', 'supabase_admin')
     or (select private.is_super_admin()) then
    return new;
  end if;

  if old.strict_mode = true
     and old.status = 'active'
     and now() < (old.started_at + make_interval(mins => old.target_minutes)) then
    if new.status = 'cancelled' or new.strict_mode = false then
      raise exception 'Strict Mode lock is active until session completion'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_strict_focus_session on public.wellbeing_focus_sessions;
create trigger trg_protect_strict_focus_session
  before update on public.wellbeing_focus_sessions
  for each row execute function private.protect_strict_focus_session();
