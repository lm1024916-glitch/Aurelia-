-- Strictly additive Stripe billing columns on public.users & trigger protection

alter table public.users
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists stripe_price_id text,
  add column if not exists stripe_subscription_status text,
  add column if not exists stripe_current_period_end timestamptz;

create unique index if not exists users_stripe_customer_id_key
  on public.users (stripe_customer_id)
  where stripe_customer_id is not null;

create unique index if not exists users_stripe_subscription_id_key
  on public.users (stripe_subscription_id)
  where stripe_subscription_id is not null;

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
     or new.plan is distinct from old.plan
     or new.stripe_customer_id is distinct from old.stripe_customer_id
     or new.stripe_subscription_id is distinct from old.stripe_subscription_id
     or new.stripe_price_id is distinct from old.stripe_price_id
     or new.stripe_subscription_status is distinct from old.stripe_subscription_status
     or new.stripe_current_period_end is distinct from old.stripe_current_period_end then
    raise exception 'Insufficient privilege to modify protected account fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
