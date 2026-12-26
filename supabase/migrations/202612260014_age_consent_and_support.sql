-- Age question, parental consent, sign-up answers and customer support.
--
-- Safe to re-run. Apply it BEFORE deploying the matching app version: until an
-- account has answered the age question nothing changes for it in the database,
-- and the app asks on the next visit.

begin;

-- ---------------------------------------------------------------------------
-- 1. New profile columns
-- ---------------------------------------------------------------------------

alter table public.users
  add column if not exists age_group text,
  add column if not exists age_confirmed_at timestamptz,
  add column if not exists terms_version text,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists parent_consent_status text not null default 'not_needed',
  add column if not exists occupation text,
  add column if not exists study_focus text,
  add column if not exists heard_from text;

alter table public.users drop constraint if exists users_age_group_check;
alter table public.users add constraint users_age_group_check
  check (age_group in ('adult', 'teen', 'under_13'));

alter table public.users drop constraint if exists users_parent_consent_status_check;
alter table public.users add constraint users_parent_consent_status_check
  check (parent_consent_status in ('not_needed', 'pending', 'approved', 'declined', 'withdrawn'));

alter table public.users drop constraint if exists users_signup_answers_size_check;
alter table public.users add constraint users_signup_answers_size_check
  check (
    char_length(terms_version) <= 20
    and char_length(occupation) <= 60
    and char_length(study_focus) <= 120
    and char_length(heard_from) <= 60
  );

-- ---------------------------------------------------------------------------
-- 2. Parent requests. Only the server (service_role) can touch this table, so
--    an account can neither read its request nor approve itself.
-- ---------------------------------------------------------------------------

create table if not exists public.parental_consents (
  user_id uuid primary key references public.users(id) on delete cascade,
  parent_email text not null check (char_length(parent_email) between 3 and 254),
  parent_name text check (char_length(parent_name) <= 120),
  relationship text check (relationship in ('parent', 'guardian')),
  token_hash text unique,
  token_expires_at timestamptz,
  manage_token_hash text unique,
  sent_count integer not null default 0,
  last_sent_at timestamptz,
  policy_version text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.parental_consents enable row level security;
revoke all on table public.parental_consents from public, anon, authenticated;
grant select, insert, update, delete on table public.parental_consents to service_role;

-- ---------------------------------------------------------------------------
-- 3. Sign-up, protected columns and the age rule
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
  v_age_group text := new.raw_user_meta_data->>'age_group';
  v_terms text := new.raw_user_meta_data->>'terms_version';
  v_parent text := lower(trim(coalesce(new.raw_user_meta_data->>'parent_email', '')));
begin
  if v_age_group is null
     or v_age_group not in ('adult', 'teen', 'under_13')
     or v_terms is null
     or v_terms !~ '^\d{4}-\d{2}-\d{2}$' then
    v_age_group := null;
    v_terms := null;
  end if;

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
    id, email, full_name, avatar_url, role, status, plan, theme_preference,
    age_group, age_confirmed_at, terms_version, terms_accepted_at,
    parent_consent_status
  ) values (
    new.id,
    coalesce(new.email, ''),
    coalesce(v_full_name, ''),
    v_avatar,
    case when v_is_admin then 'SUPER_ADMIN' else 'USER' end,
    'active',
    case when v_is_admin then 'pro' else 'free' end,
    v_assigned_theme,
    v_age_group,
    case when v_age_group is not null then now() end,
    v_terms,
    case when v_terms is not null then now() end,
    case when v_age_group = 'teen' then 'pending' else 'not_needed' end
  )
  on conflict (id) do update
  set email = excluded.email,
      avatar_url = coalesce(excluded.avatar_url, public.users.avatar_url),
      role = case when v_is_admin then 'SUPER_ADMIN' else public.users.role end,
      plan = case when v_is_admin then 'pro' else public.users.plan end;

  if v_age_group = 'teen'
     and v_parent ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     and char_length(v_parent) <= 254
     and v_parent <> lower(coalesce(new.email, '')) then
    insert into public.parental_consents (user_id, parent_email)
    values (new.id, v_parent)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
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
     or new.plan is distinct from old.plan
     or new.stripe_customer_id is distinct from old.stripe_customer_id
     or new.stripe_subscription_id is distinct from old.stripe_subscription_id
     or new.stripe_price_id is distinct from old.stripe_price_id
     or new.stripe_subscription_status is distinct from old.stripe_subscription_status
     or new.stripe_current_period_end is distinct from old.stripe_current_period_end then
    raise exception 'Insufficient privilege to modify protected account fields'
      using errcode = '42501';
  end if;

  -- People answer the age question once. Changing the answer, or the parent's
  -- decision, is left to the server and the super admin.
  if new.age_group is distinct from old.age_group then
    if old.age_group is not null or new.age_group is null then
      raise exception 'The age answer cannot be changed'
        using errcode = '42501';
    end if;
    new.age_confirmed_at := now();
    new.parent_consent_status :=
      case when new.age_group = 'teen' then 'pending' else 'not_needed' end;
  else
    new.age_confirmed_at := old.age_confirmed_at;
    if new.parent_consent_status is distinct from old.parent_consent_status then
      raise exception 'Insufficient privilege to modify protected account fields'
        using errcode = '42501';
    end if;
  end if;

  if new.terms_version is distinct from old.terms_version then
    if new.terms_version is null then
      raise exception 'Accepted terms cannot be cleared'
        using errcode = '42501';
    end if;
    new.terms_accepted_at := now();
  else
    new.terms_accepted_at := old.terms_accepted_at;
  end if;

  return new;
end;
$$;

-- Every table policy calls this, so an account that needs a parent's approval
-- cannot read or write workspace data, even outside the app.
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
      and (
        u.role = 'SUPER_ADMIN'
        or u.age_group is null
        or u.age_group = 'adult'
        or (u.age_group = 'teen' and u.parent_consent_status = 'approved')
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- 4. Customer support
-- ---------------------------------------------------------------------------

create table if not exists public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  source text not null default 'form' check (source in ('form', 'assistant')),
  category text not null default 'question'
    check (category in ('question', 'bug', 'billing', 'account', 'idea', 'safety', 'other')),
  subject text not null check (char_length(subject) between 1 and 120),
  summary text not null default '' check (char_length(summary) <= 2000),
  urgent boolean not null default false,
  -- 'chat' is an assistant conversation that has not become a report.
  status text not null default 'open'
    check (status in ('chat', 'open', 'answered', 'resolved')),
  -- What the assistant remembers about this chat.
  assistant_state jsonb not null default '{}'::jsonb
    check (octet_length(assistant_state::text) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.support_threads(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'team')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists support_threads_user_idx
  on public.support_threads (user_id, updated_at desc);
create index if not exists support_threads_status_idx
  on public.support_threads (status, updated_at desc);
create index if not exists support_messages_thread_idx
  on public.support_messages (thread_id, id);
create index if not exists support_messages_user_idx
  on public.support_messages (user_id, created_at desc);
create index if not exists support_messages_role_idx
  on public.support_messages (role, created_at desc);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

revoke all on table public.support_threads, public.support_messages
  from public, anon, authenticated;
grant select, insert, update on table public.support_threads to authenticated;
grant select, insert on table public.support_messages to authenticated;
grant select, insert, update, delete
  on table public.support_threads, public.support_messages to service_role;

drop policy if exists "Support threads select own or admin" on public.support_threads;
create policy "Support threads select own or admin"
  on public.support_threads for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_super_admin()));

drop policy if exists "Support threads insert own" on public.support_threads;
create policy "Support threads insert own"
  on public.support_threads for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and source = 'form'
    and status = 'open'
  );

drop policy if exists "Support threads update admin" on public.support_threads;
create policy "Support threads update admin"
  on public.support_threads for update to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

drop policy if exists "Support messages select own or admin" on public.support_messages;
create policy "Support messages select own or admin"
  on public.support_messages for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_super_admin()));

-- Only the server writes 'assistant' messages, and only the super admin 'team'.
drop policy if exists "Support messages insert own or team" on public.support_messages;
create policy "Support messages insert own or team"
  on public.support_messages for insert to authenticated
  with check (
    (
      role = 'user'
      and (select auth.uid()) = user_id
      and (select private.is_active_user())
      and exists (
        select 1 from public.support_threads t
        where t.id = support_messages.thread_id
          and t.user_id = (select auth.uid())
          and t.status <> 'chat'
      )
    )
    or (
      role = 'team'
      and (select private.is_super_admin())
      and exists (
        select 1 from public.support_threads t
        where t.id = support_messages.thread_id
          and t.user_id = support_messages.user_id
      )
    )
  );

-- Daily limits, so one account cannot flood the inbox.
create or replace function private.limit_support_writes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if nullif(current_setting('role', true), 'none') is distinct from 'authenticated'
     or (select private.is_super_admin()) then
    return new;
  end if;

  if tg_table_name = 'support_threads' then
    select count(*) into v_count from public.support_threads
    where user_id = new.user_id and source = 'form'
      and created_at > now() - interval '1 day';
    if v_count >= 10 then
      raise exception 'Daily support limit reached' using errcode = 'P0001';
    end if;
  else
    select count(*) into v_count from public.support_messages
    where user_id = new.user_id and role = 'user'
      and created_at > now() - interval '1 day';
    if v_count >= 100 then
      raise exception 'Daily support limit reached' using errcode = 'P0001';
    end if;
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trg_support_threads_limit on public.support_threads;
create trigger trg_support_threads_limit
  before insert on public.support_threads
  for each row execute function private.limit_support_writes();

drop trigger if exists trg_support_messages_limit on public.support_messages;
create trigger trg_support_messages_limit
  before insert on public.support_messages
  for each row execute function private.limit_support_writes();

-- A team reply marks the thread answered; a new message from the user reopens it.
create or replace function private.touch_support_thread()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_threads
  set updated_at = now(),
      status = case
        when status = 'chat' then status
        when new.role = 'team' then 'answered'
        when new.role = 'user' then 'open'
        else status
      end
  where id = new.thread_id;
  return new;
end;
$$;

drop trigger if exists trg_support_messages_touch on public.support_messages;
create trigger trg_support_messages_touch
  after insert on public.support_messages
  for each row execute function private.touch_support_thread();

-- The assistant belongs to the super admin, who can rename it, switch it off, and
-- teach it answers. Only the server reads these for everyone else.
create table if not exists public.support_assistant (
  id integer primary key default 1 check (id = 1),
  enabled boolean not null default true,
  name text not null check (char_length(name) between 1 and 40),
  welcome text not null check (char_length(welcome) between 1 and 400),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_answers (
  id uuid primary key default gen_random_uuid(),
  -- Set when this replaces one of the answers that come with the app.
  topic_id text unique check (char_length(topic_id) between 1 and 60),
  question text not null check (char_length(question) between 3 and 120),
  examples text not null default '' check (char_length(examples) <= 2000),
  answer text not null check (char_length(answer) between 2 and 1500),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.support_assistant enable row level security;
alter table public.support_answers enable row level security;
revoke all on table public.support_assistant, public.support_answers
  from public, anon, authenticated;
grant select, insert, update, delete
  on table public.support_assistant, public.support_answers
  to authenticated, service_role;

drop policy if exists "Assistant settings admin only" on public.support_assistant;
create policy "Assistant settings admin only"
  on public.support_assistant for all to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

drop policy if exists "Assistant answers admin only" on public.support_answers;
create policy "Assistant answers admin only"
  on public.support_answers for all to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

revoke all on function private.limit_support_writes() from public;
revoke all on function private.touch_support_thread() from public;

commit;
