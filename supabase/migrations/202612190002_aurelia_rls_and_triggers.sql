-- Aurelia Triggers, RLS Policies & Realtime Publication (Mirror of remote migrations)

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users au
    join private.admin_config cfg on cfg.id = 1
    where au.id = (select auth.uid())
      and au.email is not null
      and au.email_confirmed_at is not null
      and cfg.super_admin_email <> 'super_admin_not_configured@invalid.local'
      and lower(au.email) = lower(cfg.super_admin_email)
  );
$$;

create or replace function private.is_active_user()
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
  );
$$;

create or replace function private.protect_user_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_email text;
  v_effective_role text;
begin
  v_effective_role := nullif(current_setting('role', true), 'none');
  if v_effective_role is null then
    v_effective_role := session_user;
  end if;

  select super_admin_email into v_admin_email
  from private.admin_config
  where id = 1;

  if v_admin_email is not null
     and v_admin_email <> 'super_admin_not_configured@invalid.local'
     and lower(old.email) = lower(v_admin_email) then
    new.role := 'SUPER_ADMIN';
    new.status := 'active';
  end if;

  if v_effective_role in ('postgres', 'service_role', 'supabase_admin', 'supabase_auth_admin')
     or (select private.is_super_admin()) then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.plan is distinct from old.plan then
    raise exception 'Insufficient privilege to modify protected account fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
