-- Backfill the core-table security that exists in production but was never
-- captured in these migrations (202612190002 only defined helper functions):
--   1. Trigger functions and triggers for users, auth.users, tasks,
--      not_to_do_items, app_settings and private.admin_config
--   2. RLS, policies and API grants for the six core tables
--   3. Realtime publication membership
-- Also fixes one bug: guard_super_admin_delete() blocked every self-service
-- account deletion made through public.delete_my_account().
--
-- Safe to run on a database that already has these objects: each one is replaced
-- with the same definition, or created only if missing, in one transaction.

begin;

-- ---------------------------------------------------------------------------
-- 1. Trigger functions
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_email text;
  v_default_theme text;
  v_feature_pro_themes boolean;
  v_is_admin boolean := false;
  v_full_name text;
  v_avatar text;
  v_assigned_theme text;
begin
  select super_admin_email into v_admin_email
  from private.admin_config
  where id = 1;

  select default_theme, feature_pro_themes
  into v_default_theme, v_feature_pro_themes
  from public.app_settings
  where id = 1;

  if new.email is not null
     and new.email_confirmed_at is not null
     and v_admin_email is not null
     and v_admin_email <> 'super_admin_not_configured@invalid.local'
     and lower(new.email) = lower(v_admin_email) then
    v_is_admin := true;
  end if;

  v_assigned_theme := coalesce(v_default_theme, 'warm-linen');
  if (not v_is_admin or coalesce(v_feature_pro_themes, true) = false)
     and v_assigned_theme in ('midnight-obsidian', 'botanical-mist') then
    v_assigned_theme := 'warm-linen';
  end if;

  v_full_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    split_part(coalesce(new.email, 'member'), '@', 1)
  );
  v_avatar := coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture'
  );

  insert into public.users (
    id, email, full_name, avatar_url, role, status, plan, theme_preference
  ) values (
    new.id,
    coalesce(new.email, ''),
    coalesce(v_full_name, ''),
    v_avatar,
    case when v_is_admin then 'SUPER_ADMIN' else 'USER' end,
    'active',
    case when v_is_admin then 'pro' else 'free' end,
    v_assigned_theme
  )
  on conflict (id) do update
  set email = excluded.email,
      avatar_url = coalesce(excluded.avatar_url, public.users.avatar_url),
      role = case when v_is_admin then 'SUPER_ADMIN' else public.users.role end,
      plan = case when v_is_admin then 'pro' else public.users.plan end;

  return new;
end;
$$;

create or replace function private.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_email text;
  v_is_admin boolean := false;
begin
  select super_admin_email into v_admin_email
  from private.admin_config
  where id = 1;

  if new.email is not null
     and new.email_confirmed_at is not null
     and v_admin_email is not null
     and v_admin_email <> 'super_admin_not_configured@invalid.local'
     and lower(new.email) = lower(v_admin_email) then
    v_is_admin := true;
  end if;

  update public.users
  set email = coalesce(new.email, email),
      avatar_url = coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', avatar_url),
      role = case when v_is_admin then 'SUPER_ADMIN' else role end,
      plan = case when v_is_admin then 'pro' else plan end
  where id = new.id;

  return new;
end;
$$;

create or replace function private.sync_admin_config_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.super_admin_email is not null
     and new.super_admin_email <> 'super_admin_not_configured@invalid.local' then
    update public.users
    set role = 'SUPER_ADMIN',
        plan = 'pro',
        status = 'active'
    where lower(email) = lower(new.super_admin_email);
  end if;
  return new;
end;
$$;

create or replace function private.cleanup_auth_user_on_profile_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() <= 1 then
    delete from auth.users where id = old.id;
  end if;
  return old;
end;
$$;

-- CHANGED from production: the "own account" check now applies only to the super
-- admin. It used to reject any user whose id matched auth.uid(), which made
-- public.delete_my_account() fail for everyone when the delete cascaded here.
-- Direct deletes on public.users are still limited to the super admin by RLS.
create or replace function private.guard_super_admin_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_email text;
begin
  select super_admin_email into v_admin_email
  from private.admin_config
  where id = 1;

  if v_admin_email is not null
     and v_admin_email <> 'super_admin_not_configured@invalid.local'
     and lower(old.email) = lower(v_admin_email) then
    raise exception 'Cannot delete the permanent SUPER_ADMIN account'
      using errcode = '42501';
  end if;

  if old.id = (select auth.uid()) and (select private.is_super_admin()) then
    raise exception 'Cannot delete your own active admin account'
      using errcode = '42501';
  end if;

  return old;
end;
$$;

create or replace function private.enforce_boundary_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_role text;
  v_recurring_count integer;
begin
  if new.is_recurring is not true then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.is_recurring is true then
    return new;
  end if;

  select u.plan, u.role
  into v_plan, v_role
  from public.users u
  where u.id = new.user_id;

  if coalesce(v_plan, 'free') = 'pro' or coalesce(v_role, 'USER') = 'SUPER_ADMIN' then
    return new;
  end if;

  select count(*)
  into v_recurring_count
  from public.not_to_do_items n
  where n.user_id = new.user_id
    and n.is_recurring = true;

  if v_recurring_count >= 2 then
    raise exception 'Essential plan includes up to 2 recurring boundaries. Upgrade to Aurelia Pro for unlimited recurring guardrails.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- RLS helper functions are callable by signed-in users only.
revoke all on function private.is_super_admin() from public;
revoke all on function private.is_active_user() from public;
grant execute on function private.is_super_admin() to authenticated, service_role;
grant execute on function private.is_active_user() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Triggers
-- ---------------------------------------------------------------------------

drop trigger if exists trg_users_protect_columns on public.users;
create trigger trg_users_protect_columns
  before update on public.users
  for each row execute function private.protect_user_columns();

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function private.set_updated_at();

drop trigger if exists trg_users_guard_delete on public.users;
create trigger trg_users_guard_delete
  before delete on public.users
  for each row execute function private.guard_super_admin_delete();

drop trigger if exists trg_users_cleanup_auth on public.users;
create trigger trg_users_cleanup_auth
  after delete on public.users
  for each row execute function private.cleanup_auth_user_on_profile_delete();

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function private.set_updated_at();

drop trigger if exists trg_not_to_do_updated_at on public.not_to_do_items;
create trigger trg_not_to_do_updated_at
  before update on public.not_to_do_items
  for each row execute function private.set_updated_at();

drop trigger if exists trg_not_to_do_plan_limits on public.not_to_do_items;
create trigger trg_not_to_do_plan_limits
  before insert or update on public.not_to_do_items
  for each row execute function private.enforce_boundary_plan_limits();

drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function private.set_updated_at();

drop trigger if exists trg_admin_config_sync on private.admin_config;
create trigger trg_admin_config_sync
  after insert or update on private.admin_config
  for each row execute function private.sync_admin_config_change();

-- auth.users belongs to Supabase Auth, so existing triggers there are left alone.
do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created'
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function private.handle_new_user();
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_updated'
  ) then
    create trigger on_auth_user_updated
      after update on auth.users
      for each row execute function private.handle_auth_user_updated();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------------

alter table public.app_settings enable row level security;
alter table public.users enable row level security;
alter table public.tasks enable row level security;
alter table public.not_to_do_items enable row level security;
alter table public.not_to_do_logs enable row level security;
alter table public.waitlist_entries enable row level security;

-- app_settings: public read, super admin write
drop policy if exists "Public read app_settings" on public.app_settings;
create policy "Public read app_settings"
  on public.app_settings for select to anon, authenticated
  using (true);

drop policy if exists "Super admin insert app_settings" on public.app_settings;
create policy "Super admin insert app_settings"
  on public.app_settings for insert to authenticated
  with check ((select private.is_super_admin()));

drop policy if exists "Super admin update app_settings" on public.app_settings;
create policy "Super admin update app_settings"
  on public.app_settings for update to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

drop policy if exists "Super admin delete app_settings" on public.app_settings;
create policy "Super admin delete app_settings"
  on public.app_settings for delete to authenticated
  using ((select private.is_super_admin()));

-- users: profiles are created only by the auth trigger, so there is no insert policy
drop policy if exists "Users select own or super admin selects all" on public.users;
create policy "Users select own or super admin selects all"
  on public.users for select to authenticated
  using ((select auth.uid()) = id or (select private.is_super_admin()));

drop policy if exists "Users update own or super admin updates any" on public.users;
create policy "Users update own or super admin updates any"
  on public.users for update to authenticated
  using ((select auth.uid()) = id or (select private.is_super_admin()))
  with check ((select auth.uid()) = id or (select private.is_super_admin()));

drop policy if exists "Super admin delete users" on public.users;
create policy "Super admin delete users"
  on public.users for delete to authenticated
  using ((select private.is_super_admin()));

-- tasks
drop policy if exists "Tasks select own active or super admin" on public.tasks;
create policy "Tasks select own active or super admin"
  on public.tasks for select to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

drop policy if exists "Tasks insert own active" on public.tasks;
create policy "Tasks insert own active"
  on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "Tasks update own active" on public.tasks;
create policy "Tasks update own active"
  on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "Tasks delete own active" on public.tasks;
create policy "Tasks delete own active"
  on public.tasks for delete to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

-- not_to_do_items
drop policy if exists "NotToDo select own active or super admin" on public.not_to_do_items;
create policy "NotToDo select own active or super admin"
  on public.not_to_do_items for select to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

drop policy if exists "NotToDo insert own active" on public.not_to_do_items;
create policy "NotToDo insert own active"
  on public.not_to_do_items for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "NotToDo update own active" on public.not_to_do_items;
create policy "NotToDo update own active"
  on public.not_to_do_items for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "NotToDo delete own active" on public.not_to_do_items;
create policy "NotToDo delete own active"
  on public.not_to_do_items for delete to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

-- not_to_do_logs
drop policy if exists "NotToDo logs select own active or super admin" on public.not_to_do_logs;
create policy "NotToDo logs select own active or super admin"
  on public.not_to_do_logs for select to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

drop policy if exists "NotToDo logs insert own active" on public.not_to_do_logs;
create policy "NotToDo logs insert own active"
  on public.not_to_do_logs for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "NotToDo logs update own active" on public.not_to_do_logs;
create policy "NotToDo logs update own active"
  on public.not_to_do_logs for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "NotToDo logs delete own active" on public.not_to_do_logs;
create policy "NotToDo logs delete own active"
  on public.not_to_do_logs for delete to authenticated
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

-- waitlist_entries: anyone can join while the waitlist is open, super admin manages
drop policy if exists "Anyone can join waitlist when enabled" on public.waitlist_entries;
create policy "Anyone can join waitlist when enabled"
  on public.waitlist_entries for insert to anon, authenticated
  with check (
    exists (
      select 1
      from public.app_settings s
      where s.id = 1
        and (s.waitlist_mode = true or s.feature_signups_enabled = false)
    )
  );

drop policy if exists "Super admin read waitlist" on public.waitlist_entries;
create policy "Super admin read waitlist"
  on public.waitlist_entries for select to authenticated
  using ((select private.is_super_admin()));

drop policy if exists "Super admin delete waitlist" on public.waitlist_entries;
create policy "Super admin delete waitlist"
  on public.waitlist_entries for delete to authenticated
  using ((select private.is_super_admin()));

-- ---------------------------------------------------------------------------
-- 4. API grants (narrower than Supabase's defaults)
-- ---------------------------------------------------------------------------

revoke all on table
  public.app_settings,
  public.users,
  public.tasks,
  public.not_to_do_items,
  public.not_to_do_logs,
  public.waitlist_entries
from public, anon, authenticated;

grant select on table public.app_settings to anon;
grant select, insert, update, delete on table public.app_settings to authenticated;
grant select, update, delete on table public.users to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;
grant select, insert, update, delete on table public.not_to_do_items to authenticated;
grant select, insert, update, delete on table public.not_to_do_logs to authenticated;
grant insert on table public.waitlist_entries to anon;
grant select, insert, delete on table public.waitlist_entries to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Realtime publication
-- ---------------------------------------------------------------------------

do $$
declare
  v_table text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'Publication supabase_realtime not found; skipping realtime setup';
    return;
  end if;

  foreach v_table in array array[
    'app_settings', 'users', 'tasks', 'not_to_do_items', 'not_to_do_logs',
    'goals', 'goal_steps', 'habits', 'habit_logs', 'daily_checkins'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end $$;

commit;
