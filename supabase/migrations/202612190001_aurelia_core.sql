-- Aurelia Production Schema (Applied to project jguettksbtovsdhkdtol)

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

create table if not exists private.admin_config (
  id smallint primary key default 1 check (id = 1),
  super_admin_email text not null default 'super_admin_not_configured@invalid.local',
  updated_at timestamptz not null default now()
);

insert into private.admin_config (id, super_admin_email)
values (1, 'super_admin_not_configured@invalid.local')
on conflict (id) do nothing;

create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  app_title text not null default 'Aurelia',
  default_theme text not null default 'warm-linen'
    check (default_theme in ('warm-linen', 'midnight-obsidian', 'botanical-mist', 'minimalist-snow')),
  support_email text not null default 'hello@aurelia.app',
  announcement_enabled boolean not null default false,
  announcement_text text not null default '',
  announcement_tone text not null default 'warm'
    check (announcement_tone in ('warm', 'info', 'alert')),
  feature_not_to_do boolean not null default true,
  feature_pro_themes boolean not null default true,
  feature_signups_enabled boolean not null default true,
  waitlist_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  avatar_url text,
  role text not null default 'USER' check (role in ('USER', 'SUPER_ADMIN')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  theme_preference text not null default 'warm-linen'
    check (theme_preference in ('warm-linen', 'midnight-obsidian', 'botanical-mist', 'minimalist-snow')),
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  notifications_enabled boolean not null default true,
  onboarding_completed boolean not null default false,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_created_at_idx on public.users (created_at desc);
create index if not exists users_last_active_at_idx on public.users (last_active_at desc);

create table if not exists public.tasks (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  content text not null default '',
  checklist jsonb not null default '[]'::jsonb,
  scheduled_date date not null,
  start_time time,
  end_time time,
  category text not null default 'Work',
  color_label text not null default 'terracotta'
    check (color_label in ('terracotta', 'sage', 'cobalt', 'amber', 'plum', 'slate')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'archived')),
  is_milestone boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_date_idx on public.tasks (user_id, scheduled_date, start_time);
create index if not exists tasks_user_status_date_idx on public.tasks (user_id, status, scheduled_date);

create table if not exists public.not_to_do_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  rule_text text not null,
  category text not null default 'Focus',
  is_recurring boolean not null default false,
  date date not null default current_date,
  kept_status boolean not null default false,
  streak_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists not_to_do_user_date_idx on public.not_to_do_items (user_id, is_recurring, date);

create table if not exists public.not_to_do_logs (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.not_to_do_items(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null default current_date,
  kept boolean not null default true,
  created_at timestamptz not null default now(),
  unique (item_id, log_date)
);

create index if not exists not_to_do_logs_user_date_idx on public.not_to_do_logs (user_id, log_date);

create table if not exists public.waitlist_entries (
  id bigint generated always as identity primary key,
  email text not null unique,
  full_name text not null default '',
  created_at timestamptz not null default now()
);
