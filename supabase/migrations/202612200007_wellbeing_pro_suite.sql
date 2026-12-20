-- Strictly additive Regain-inspired Pro Digital Wellbeing tables
-- Zero changes to any existing tables, constraints, or user data.

create table if not exists public.wellbeing_blocking_rules (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  target_key text not null,
  target_name text not null,
  target_pattern text not null,
  allowed_sections text not null default 'Messages, Search, Standard Content',
  block_feed_only boolean not null default true,
  allow_core_features boolean not null default true,
  schedule_window text not null default 'All day',
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, target_key)
);

create index if not exists wellbeing_blocking_rules_user_idx
  on public.wellbeing_blocking_rules (user_id);

create table if not exists public.wellbeing_app_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  app_key text not null,
  app_name text not null,
  daily_limit_minutes integer not null default 30 check (daily_limit_minutes between 5 and 600),
  schedule_window text not null default '09:00 - 22:00',
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, app_key)
);

create index if not exists wellbeing_app_limits_user_idx
  on public.wellbeing_app_limits (user_id);

create table if not exists public.wellbeing_focus_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  label text not null default 'Deep Focus Block',
  mode text not null default 'custom' check (mode in ('pomodoro', 'custom')),
  target_minutes integer not null check (target_minutes between 1 and 240),
  elapsed_minutes integer not null default 0 check (elapsed_minutes between 0 and 240),
  strict_mode boolean not null default false,
  bypass_attempts integer not null default 0 check (bypass_attempts >= 0),
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wellbeing_focus_sessions_user_idx
  on public.wellbeing_focus_sessions (user_id, started_at desc);

create table if not exists public.wellbeing_usage_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  usage_date date not null default current_date,
  app_key text not null,
  app_name text not null,
  minutes_used integer not null default 0 check (minutes_used >= 0),
  minutes_saved integer not null default 0 check (minutes_saved >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, usage_date, app_key)
);

create index if not exists wellbeing_usage_logs_user_date_idx
  on public.wellbeing_usage_logs (user_id, usage_date desc);

-- Enable RLS across all new wellbeing tables
alter table public.wellbeing_blocking_rules enable row level security;
alter table public.wellbeing_app_limits enable row level security;
alter table public.wellbeing_focus_sessions enable row level security;
alter table public.wellbeing_usage_logs enable row level security;

-- Blocking Rules Policies
create policy "Wellbeing blocking select own active"
  on public.wellbeing_blocking_rules for select
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

create policy "Wellbeing blocking insert own active"
  on public.wellbeing_blocking_rules for insert
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing blocking update own active"
  on public.wellbeing_blocking_rules for update
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing blocking delete own active"
  on public.wellbeing_blocking_rules for delete
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

-- App Limits Policies
create policy "Wellbeing limits select own active"
  on public.wellbeing_app_limits for select
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

create policy "Wellbeing limits insert own active"
  on public.wellbeing_app_limits for insert
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing limits update own active"
  on public.wellbeing_app_limits for update
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing limits delete own active"
  on public.wellbeing_app_limits for delete
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

-- Focus Sessions Policies
create policy "Wellbeing sessions select own active"
  on public.wellbeing_focus_sessions for select
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

create policy "Wellbeing sessions insert own active"
  on public.wellbeing_focus_sessions for insert
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing sessions update own active"
  on public.wellbeing_focus_sessions for update
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing sessions delete own active"
  on public.wellbeing_focus_sessions for delete
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

-- Usage Logs Policies
create policy "Wellbeing usage select own active"
  on public.wellbeing_usage_logs for select
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

create policy "Wellbeing usage insert own active"
  on public.wellbeing_usage_logs for insert
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing usage update own active"
  on public.wellbeing_usage_logs for update
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

create policy "Wellbeing usage delete own active"
  on public.wellbeing_usage_logs for delete
  using (((select auth.uid()) = user_id and (select private.is_active_user())) or (select private.is_super_admin()));

-- updated_at triggers
drop trigger if exists trg_wellbeing_blocking_rules_updated_at on public.wellbeing_blocking_rules;
create trigger trg_wellbeing_blocking_rules_updated_at
  before update on public.wellbeing_blocking_rules
  for each row execute function private.set_updated_at();

drop trigger if exists trg_wellbeing_app_limits_updated_at on public.wellbeing_app_limits;
create trigger trg_wellbeing_app_limits_updated_at
  before update on public.wellbeing_app_limits
  for each row execute function private.set_updated_at();

drop trigger if exists trg_wellbeing_focus_sessions_updated_at on public.wellbeing_focus_sessions;
create trigger trg_wellbeing_focus_sessions_updated_at
  before update on public.wellbeing_focus_sessions
  for each row execute function private.set_updated_at();

drop trigger if exists trg_wellbeing_usage_logs_updated_at on public.wellbeing_usage_logs;
create trigger trg_wellbeing_usage_logs_updated_at
  before update on public.wellbeing_usage_logs
  for each row execute function private.set_updated_at();
