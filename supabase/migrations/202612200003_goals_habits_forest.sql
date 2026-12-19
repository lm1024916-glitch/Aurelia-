-- Goals (2027 North Star & milestone steps), Daily Habits & Forest Consistency Layer

alter table public.app_settings
  add column if not exists feature_goals_habits boolean not null default true;

create table if not exists public.goals (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  why_note text not null default '',
  target_year integer not null default 2027,
  target_date date,
  category text not null default 'Personal',
  color_label text not null default 'sage'
    check (color_label in ('terracotta', 'sage', 'cobalt', 'amber', 'plum', 'slate')),
  is_primary boolean not null default false,
  status text not null default 'active'
    check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists goals_user_status_idx
  on public.goals (user_id, status, is_primary desc, created_at desc);

create table if not exists public.goal_steps (
  id bigint generated always as identity primary key,
  goal_id bigint not null references public.goals(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  notes text not null default '',
  due_date date,
  position integer not null default 0,
  is_done boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists goal_steps_goal_pos_idx
  on public.goal_steps (goal_id, position, id);
create index if not exists goal_steps_user_done_idx
  on public.goal_steps (user_id, is_done);

alter table public.tasks
  add column if not exists goal_step_id bigint references public.goal_steps(id) on delete set null;

create index if not exists tasks_goal_step_id_idx
  on public.tasks (goal_step_id)
  where goal_step_id is not null;

create table if not exists public.habits (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  cue text not null default '',
  category text not null default 'Health',
  color_label text not null default 'sage'
    check (color_label in ('terracotta', 'sage', 'cobalt', 'amber', 'plum', 'slate')),
  target_per_week integer not null default 7 check (target_per_week between 1 and 7),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists habits_user_archived_idx
  on public.habits (user_id, is_archived, created_at desc);

create table if not exists public.habit_logs (
  id bigint generated always as identity primary key,
  habit_id bigint not null references public.habits(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  log_date date not null default current_date,
  completed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

create index if not exists habit_logs_user_date_idx
  on public.habit_logs (user_id, log_date desc);

alter table public.goals enable row level security;
alter table public.goal_steps enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;

create policy "Goals select own active or super admin"
  on public.goals for select
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "Goals insert own active"
  on public.goals for insert
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

create policy "Goals update own active"
  on public.goals for update
  using (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

create policy "Goals delete own active"
  on public.goals for delete
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "GoalSteps select own active or super admin"
  on public.goal_steps for select
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "GoalSteps insert own active"
  on public.goal_steps for insert
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
    )
  );

create policy "GoalSteps update own active"
  on public.goal_steps for update
  using (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
    )
  );

create policy "GoalSteps delete own active"
  on public.goal_steps for delete
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "Habits select own active or super admin"
  on public.habits for select
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "Habits insert own active"
  on public.habits for insert
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

create policy "Habits update own active"
  on public.habits for update
  using (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

create policy "Habits delete own active"
  on public.habits for delete
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "HabitLogs select own active or super admin"
  on public.habit_logs for select
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "HabitLogs insert own active"
  on public.habit_logs for insert
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = (select auth.uid())
    )
  );

create policy "HabitLogs update own active"
  on public.habit_logs for update
  using (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = (select auth.uid())
    )
  );

create policy "HabitLogs delete own active"
  on public.habit_logs for delete
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

drop trigger if exists trg_goals_updated_at on public.goals;
create trigger trg_goals_updated_at
  before update on public.goals
  for each row execute function private.set_updated_at();

drop trigger if exists trg_goal_steps_updated_at on public.goal_steps;
create trigger trg_goal_steps_updated_at
  before update on public.goal_steps
  for each row execute function private.set_updated_at();

drop trigger if exists trg_habits_updated_at on public.habits;
create trigger trg_habits_updated_at
  before update on public.habits
  for each row execute function private.set_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'goals'
  ) then
    alter publication supabase_realtime add table public.goals;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'goal_steps'
  ) then
    alter publication supabase_realtime add table public.goal_steps;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'habits'
  ) then
    alter publication supabase_realtime add table public.habits;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'habit_logs'
  ) then
    alter publication supabase_realtime add table public.habit_logs;
  end if;
end $$;
