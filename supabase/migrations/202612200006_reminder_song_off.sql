-- Allow users to turn off reminder songs ('off') while keeping visual reminder alerts

do $$
declare
  v_conname text;
begin
  for v_conname in
    select conname
    from pg_constraint
    where conrelid = 'public.users'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%reminder_song%'
  loop
    execute format('alter table public.users drop constraint if exists %I', v_conname);
  end loop;
end $$;

alter table public.users
  add constraint users_reminder_song_check
  check (
    reminder_song in (
      'off',
      'music-box',
      'dawn-piano',
      'celestial-harp',
      'sunlit-kalimba',
      'morning-flute',
      'golden-chimes',
      'custom'
    )
  );
