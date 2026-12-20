-- Play Store compliance: Self-service account deletion RPC & cascade-safe strict lock trigger refinement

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

  -- Allow ON DELETE CASCADE when the parent user account itself is being deleted
  if not exists (select 1 from public.users u where u.id = old.user_id) then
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

  -- Allow ON DELETE CASCADE when parent user account is deleted
  if tg_op = 'DELETE' and not exists (select 1 from public.users u where u.id = old.user_id) then
    return old;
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

create or replace function public.delete_my_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if (select private.is_super_admin()) then
    raise exception 'Permanent SUPER_ADMIN account cannot be self-deleted' using errcode = '42501';
  end if;

  delete from auth.users where id = v_uid;
  return true;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
