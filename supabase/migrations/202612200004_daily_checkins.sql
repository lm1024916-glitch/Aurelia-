-- Daily mood pulse, morning intention & evening reflection check-ins

create table if not exists public.daily_checkins (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  checkin_date date not null default current_date,
  mood text not null default 'calm'
    check (mood in ('calm', 'focused', 'energized', 'tired', 'overwhelmed')),
  intention text not null default '',
  reflection text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, checkin_date)
);

create index if not exists daily_checkins_user_date_idx
  on public.daily_checkins (user_id, checkin_date desc);

alter table public.daily_checkins enable row level security;

create policy "DailyCheckins select own active or super admin"
  on public.daily_checkins for select
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

create policy "DailyCheckins insert own active"
  on public.daily_checkins for insert
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

create policy "DailyCheckins update own active"
  on public.daily_checkins for update
  using (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  )
  with check (
    (select auth.uid()) = user_id
    and (select private.is_active_user())
  );

create policy "DailyCheckins delete own active"
  on public.daily_checkins for delete
  using (
    ((select auth.uid()) = user_id and (select private.is_active_user()))
    or (select private.is_super_admin())
  );

drop trigger if exists trg_daily_checkins_updated_at on public.daily_checkins;
create trigger trg_daily_checkins_updated_at
  before update on public.daily_checkins
  for each row execute function private.set_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'daily_checkins'
  ) then
    alter publication supabase_realtime add table public.daily_checkins;
  end if;
end $$;
