-- Age and contact details from Settings, Profile. They live in their own table
-- so that only their owner can read them, and pages never load them by accident.
-- Safe to run more than once. Changes nothing already saved.

begin;

create table if not exists public.profile_details (
  user_id uuid primary key references public.users(id) on delete cascade,
  -- The age on the day it was given. The app adds the years since then, so
  -- nobody has to hand over a birth date.
  age smallint not null check (age between 13 and 120),
  age_on date not null default current_date,
  -- Empty means the login email. Not confirmed: confirm it before writing to it.
  email text check (char_length(email) <= 254 and email ~ '^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$'),
  -- With country code, such as +919876543210. Not confirmed either.
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  address text check (char_length(address) between 1 and 300),
  -- News by email, only for adults who said yes, and when they last chose.
  email_updates boolean not null default false,
  email_updates_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.check_profile_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group text;
  v_before boolean := false;
begin
  if tg_op = 'UPDATE' and new.age = old.age + extract(year from age(current_date, old.age_on)) then
    new.age := old.age;
    new.age_on := old.age_on;
  else
    -- A parent's permission depends on the answer given at sign-up, so the two
    -- may not contradict each other.
    select age_group into v_group from public.users where id = new.user_id;
    if (v_group = 'adult' and new.age < 18) or (v_group in ('teen', 'under_13') and new.age > 17) then
      raise exception 'This age does not match the answer given at sign-up'
        using errcode = '22023';
    end if;
    new.age_on := current_date;
  end if;

  if new.age + extract(year from age(current_date, new.age_on)) < 18 then
    new.email_updates := false;
  end if;
  if tg_op = 'UPDATE' then
    v_before := old.email_updates;
    new.email_updates_at := old.email_updates_at;
    new.created_at := old.created_at;
  else
    new.email_updates_at := null;
    new.created_at := now();
  end if;
  if new.email_updates is distinct from v_before then
    new.email_updates_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.check_profile_details() from public, anon, authenticated;

drop trigger if exists trg_check_profile_details on public.profile_details;
create trigger trg_check_profile_details
  before insert or update on public.profile_details
  for each row execute function private.check_profile_details();

alter table public.profile_details enable row level security;

drop policy if exists "ProfileDetails select own active" on public.profile_details;
create policy "ProfileDetails select own active"
  on public.profile_details for select to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "ProfileDetails insert own active" on public.profile_details;
create policy "ProfileDetails insert own active"
  on public.profile_details for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "ProfileDetails update own active" on public.profile_details;
create policy "ProfileDetails update own active"
  on public.profile_details for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

revoke all on table public.profile_details from public, anon, authenticated;
grant select, insert, update on table public.profile_details to authenticated;

commit;
