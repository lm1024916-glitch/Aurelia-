-- Harden database security:
-- 1. Revoke anon/authenticated execute on public.rls_auto_enable event trigger function.
-- 2. Prevent deleting active strict sessions or shrinking target_minutes/started_at before expiry.
-- 3. Prevent disabling or deleting enabled blocking rules or app limits while a Strict Lock session is running.
-- 4. Require HTTPS scheme for user avatar_url values.

-- Only exists where Supabase automatic RLS is turned on, so skip it on databases without it.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

create or replace function private.has_active_strict_session(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.wellbeing_focus_sessions s
    where s.user_id = p_user_id
      and s.strict_mode = true
      and s.status = 'active'
      and now() < (s.started_at + make_interval(mins => s.target_minutes))
  );
$$;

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
    if new.status = 'cancelled'
       or new.strict_mode = false
       or new.target_minutes < old.target_minutes
       or new.started_at is distinct from old.started_at
       or new.mode is distinct from old.mode then
      raise exception 'Strict Mode lock cannot be shortened, cancelled, or altered before timer ends'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.protect_strict_focus_session_delete()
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
    return old;
  end if;

  if old.strict_mode = true
     and old.status = 'active'
     and now() < (old.started_at + make_interval(mins => old.target_minutes)) then
    raise exception 'Cannot delete active Strict Mode lock before completion'
      using errcode = '42501';
  end if;

  return old;
end;
$$;

drop trigger if exists trg_protect_strict_focus_session_delete on public.wellbeing_focus_sessions;
create trigger trg_protect_strict_focus_session_delete
  before delete on public.wellbeing_focus_sessions
  for each row execute function private.protect_strict_focus_session_delete();

create or replace function private.protect_locked_wellbeing_rules()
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
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if (select private.has_active_strict_session(old.user_id)) then
    if tg_op = 'DELETE' and old.is_enabled = true then
      raise exception 'Cannot delete enabled shield rule while Strict Mode lock is active'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' and old.is_enabled = true then
      if new.is_enabled = false then
        raise exception 'Cannot disable shield rule while Strict Mode lock is active'
          using errcode = '42501';
      end if;
      if tg_table_name = 'wellbeing_blocking_rules'
         and old.allow_core_features = false
         and new.allow_core_features = true then
        raise exception 'Cannot weaken full app lock to feed-only while Strict Mode lock is active'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_locked_blocking_rules on public.wellbeing_blocking_rules;
create trigger trg_protect_locked_blocking_rules
  before update or delete on public.wellbeing_blocking_rules
  for each row execute function private.protect_locked_wellbeing_rules();

drop trigger if exists trg_protect_locked_app_limits on public.wellbeing_app_limits;
create trigger trg_protect_locked_app_limits
  before update or delete on public.wellbeing_app_limits
  for each row execute function private.protect_locked_wellbeing_rules();

update public.users
set avatar_url = null
where avatar_url is not null and avatar_url !~* '^https://';

alter table public.users
  drop constraint if exists users_avatar_url_https_check;
alter table public.users
  add constraint users_avatar_url_https_check
  check (avatar_url is null or avatar_url ~* '^https://');
