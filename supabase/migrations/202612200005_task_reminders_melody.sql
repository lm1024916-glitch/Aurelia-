-- Task reminders (lead minutes before start) & 30-second reminder song preference

alter table public.users
  add column if not exists reminder_song text not null default 'music-box'
  check (
    reminder_song in (
      'music-box',
      'dawn-piano',
      'celestial-harp',
      'sunlit-kalimba',
      'morning-flute',
      'golden-chimes',
      'custom'
    )
  );

alter table public.tasks
  add column if not exists reminder_minutes_before integer default 0
  check (
    reminder_minutes_before is null
    or (reminder_minutes_before >= 0 and reminder_minutes_before <= 120)
  );
