-- Steps and movement on each day's check-in, and one private plan per year:
-- a word, a vision board and a savings jar.
-- Safe to run more than once. Keeps everything already saved.

begin;

alter table public.daily_checkins
  add column if not exists steps integer not null default 0
    constraint daily_checkins_steps_range check (steps between 0 and 100000),
  add column if not exists move_minutes smallint not null default 0
    constraint daily_checkins_move_minutes_range check (move_minutes between 0 and 1440),
  -- Empty until the person logs a workout.
  add column if not exists move_kind text
    constraint daily_checkins_move_kind_known check (
      move_kind in ('walk', 'run', 'strength', 'yoga', 'cycling', 'dance', 'swim', 'other')
    );

create table if not exists public.year_plans (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  year smallint not null check (year between 2024 and 2100),
  word text not null default '' check (char_length(word) <= 24),
  -- The size limit keeps one board from filling the database.
  vision jsonb not null default '[]'::jsonb check (
    case when jsonb_typeof(vision) = 'array'
      then jsonb_array_length(vision) <= 24 and octet_length(vision::text) <= 12000
      else false
    end
  ),
  saving_for text not null default '' check (char_length(saving_for) <= 60),
  saving_goal integer not null default 0 check (saving_goal between 0 and 1000000000),
  saving_now integer not null default 0 check (saving_now between 0 and 1000000000),
  saving_currency text not null default 'USD' check (saving_currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, year)
);

alter table public.year_plans enable row level security;

-- Dreams and savings are personal, so nobody else can read them, admins included.
drop policy if exists "YearPlans select own active" on public.year_plans;
create policy "YearPlans select own active"
  on public.year_plans for select to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "YearPlans insert own active" on public.year_plans;
create policy "YearPlans insert own active"
  on public.year_plans for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "YearPlans update own active" on public.year_plans;
create policy "YearPlans update own active"
  on public.year_plans for update to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()))
  with check ((select auth.uid()) = user_id and (select private.is_active_user()));

drop policy if exists "YearPlans delete own active" on public.year_plans;
create policy "YearPlans delete own active"
  on public.year_plans for delete to authenticated
  using ((select auth.uid()) = user_id and (select private.is_active_user()));

revoke all on table public.year_plans from public, anon, authenticated;
grant select, insert, update, delete on table public.year_plans to authenticated;

drop trigger if exists trg_year_plans_updated_at on public.year_plans;
create trigger trg_year_plans_updated_at
  before update on public.year_plans
  for each row execute function private.set_updated_at();

commit;
