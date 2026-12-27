-- One account could save endless text and fill the database for everybody.
-- This puts a generous ceiling on every text and on every person's tables.
-- Safe to run more than once. Nothing already saved is changed or removed.

begin;

-- 1. Longest texts. NOT VALID leaves existing rows alone.
do $$
declare
  v_limit record;
  v_name text;
begin
  for v_limit in
    select * from (values
      ('tasks', 'title', 300), ('tasks', 'content', 10000), ('tasks', 'category', 80),
      ('goals', 'title', 300), ('goals', 'why_note', 4000), ('goals', 'category', 80),
      ('goal_steps', 'title', 300), ('goal_steps', 'notes', 4000),
      ('habits', 'title', 300), ('habits', 'cue', 300), ('habits', 'category', 80),
      ('not_to_do_items', 'rule_text', 500), ('not_to_do_items', 'category', 80),
      ('daily_checkins', 'intention', 1000), ('daily_checkins', 'reflection', 4000),
      ('wellbeing_blocking_rules', 'target_key', 200), ('wellbeing_blocking_rules', 'target_name', 200),
      ('wellbeing_blocking_rules', 'target_pattern', 1000), ('wellbeing_blocking_rules', 'allowed_sections', 500),
      ('wellbeing_blocking_rules', 'schedule_window', 100),
      ('wellbeing_app_limits', 'app_key', 200), ('wellbeing_app_limits', 'app_name', 200),
      ('wellbeing_app_limits', 'schedule_window', 100),
      ('wellbeing_focus_sessions', 'label', 300),
      ('wellbeing_usage_logs', 'app_key', 200), ('wellbeing_usage_logs', 'app_name', 200),
      ('users', 'full_name', 200), ('users', 'avatar_url', 2048)
    ) as t(tab, col, most)
  loop
    v_name := v_limit.tab || '_' || v_limit.col || '_size';
    execute format('alter table public.%I drop constraint if exists %I', v_limit.tab, v_name);
    execute format(
      'alter table public.%I add constraint %I check (char_length(%I) <= %s) not valid',
      v_limit.tab, v_name, v_limit.col, v_limit.most
    );
  end loop;
end;
$$;

alter table public.tasks drop constraint if exists tasks_checklist_size;
alter table public.tasks add constraint tasks_checklist_size
  check (octet_length(checklist::text) <= 20000) not valid;

-- 2. Most rows, and most bytes, one person can keep in a table. It runs once for
-- each save, however many rows that save holds.
create or replace function private.limit_storage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_rows bigint;
  v_bytes bigint;
begin
  for v_user in select distinct user_id from saved_rows loop
    if tg_nargs > 1 then
      execute format('select count(*), sum(pg_column_size(t.*)) from public.%I t where t.user_id = $1', tg_table_name)
        into v_rows, v_bytes using v_user;
    else
      execute format('select count(*), 0 from public.%I t where t.user_id = $1', tg_table_name)
        into v_rows, v_bytes using v_user;
    end if;
    if v_rows > tg_argv[0]::bigint or (tg_nargs > 1 and v_bytes > tg_argv[1]::bigint) then
      raise exception 'Your account is full here. Delete some old items first.'
        using errcode = 'P0001';
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function private.limit_storage() from public, anon, authenticated;

do $$
declare
  v_limit record;
begin
  for v_limit in
    select * from (values
      ('tasks', 20000), ('goals', 1000), ('goal_steps', 5000), ('habits', 1000),
      ('habit_logs', 100000), ('not_to_do_items', 5000), ('not_to_do_logs', 100000),
      ('daily_checkins', 5000), ('wellbeing_blocking_rules', 500),
      ('wellbeing_app_limits', 500), ('wellbeing_focus_sessions', 20000),
      ('wellbeing_usage_logs', 50000)
    ) as t(tab, most)
  loop
    execute format('drop trigger if exists trg_limit_storage on public.%I', v_limit.tab);
    execute format(
      'create trigger trg_limit_storage after insert on public.%I referencing new table as saved_rows '
      'for each statement execute function private.limit_storage(%s)',
      v_limit.tab, case when v_limit.tab = 'tasks' then v_limit.most || ', 20000000' else v_limit.most::text end
    );
  end loop;
end;
$$;

-- Tasks hold the longest texts, so making old ones longer counts as well.
drop trigger if exists trg_limit_storage_change on public.tasks;
create trigger trg_limit_storage_change
  after update on public.tasks referencing new table as saved_rows
  for each statement execute function private.limit_storage(20000, 20000000);

-- 3. Joining the waitlist needs no account, so the whole list has a ceiling.
create or replace function private.limit_waitlist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.waitlist_entries) > 50000 then
    raise exception 'The waitlist is full' using errcode = 'P0001';
  end if;
  return null;
end;
$$;
revoke all on function private.limit_waitlist() from public, anon, authenticated;

drop trigger if exists trg_limit_waitlist on public.waitlist_entries;
create trigger trg_limit_waitlist
  after insert on public.waitlist_entries
  for each statement execute function private.limit_waitlist();

commit;
