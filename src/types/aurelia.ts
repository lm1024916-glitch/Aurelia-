export type ThemeId =
  | "warm-linen"
  | "midnight-obsidian"
  | "botanical-mist"
  | "minimalist-snow";

export type TimeFormat = "12h" | "24h";
export type UserRole = "USER" | "SUPER_ADMIN";
export type UserStatus = "active" | "suspended";
export type PlanTier = "free" | "pro";
export type TaskStatus = "scheduled" | "in_progress" | "completed" | "archived";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type ColorLabel =
  | "terracotta"
  | "sage"
  | "cobalt"
  | "amber"
  | "plum"
  | "slate";
export type AnnouncementTone = "warm" | "info" | "alert";
export type GoalStatus = "active" | "completed" | "archived";
export type MoodPulse = "calm" | "focused" | "energized" | "tired" | "overwhelmed";
export type ReminderSongId =
  | "off"
  | "music-box"
  | "dawn-piano"
  | "celestial-harp"
  | "sunlit-kalimba"
  | "morning-flute"
  | "golden-chimes"
  | "custom";

export const REMINDER_SONG_IDS: readonly ReminderSongId[] = [
  "off",
  "music-box",
  "dawn-piano",
  "celestial-harp",
  "sunlit-kalimba",
  "morning-flute",
  "golden-chimes",
  "custom",
] as const;

export function resolveReminderSongId(value: string | null | undefined): ReminderSongId {
  if (value && (REMINDER_SONG_IDS as readonly string[]).includes(value)) {
    return value as ReminderSongId;
  }
  return "music-box";
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type AgeGroup = "adult" | "teen" | "under_13";
export type ParentConsentStatus =
  | "not_needed"
  | "pending"
  | "approved"
  | "declined"
  | "withdrawn";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
  status: UserStatus;
  plan: PlanTier;
  theme_preference: ThemeId;
  time_format: TimeFormat;
  notifications_enabled: boolean;
  reminder_song: ReminderSongId;
  onboarding_completed: boolean;
  /** False only while the database update that adds the age question is missing. */
  age_check_ready: boolean;
  age_group: AgeGroup | null;
  parent_consent_status: ParentConsentStatus;
  terms_version: string | null;
  occupation: string | null;
  study_focus: string | null;
  heard_from: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  stripe_price_id?: string | null;
  stripe_subscription_status?: string | null;
  stripe_current_period_end?: string | null;
  last_active_at: string;
  created_at: string;
  updated_at: string;
}

export interface TaskRecord {
  id: number;
  user_id: string;
  title: string;
  content: string;
  checklist: ChecklistItem[];
  scheduled_date: string;
  start_time: string | null;
  end_time: string | null;
  category: string;
  color_label: ColorLabel;
  priority: TaskPriority;
  status: TaskStatus;
  is_milestone: boolean;
  goal_step_id: number | null;
  reminder_minutes_before: number | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotToDoItem {
  id: number;
  user_id: string;
  rule_text: string;
  category: string;
  is_recurring: boolean;
  date: string;
  kept_status: boolean;
  streak_count: number;
  created_at: string;
  updated_at: string;
}

export interface NotToDoLog {
  id: number;
  item_id: number;
  user_id: string;
  log_date: string;
  kept: boolean;
  created_at: string;
}

export interface AppSettings {
  id: number;
  app_title: string;
  default_theme: ThemeId;
  support_email: string;
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_tone: AnnouncementTone;
  feature_not_to_do: boolean;
  feature_goals_habits: boolean;
  feature_pro_themes: boolean;
  feature_signups_enabled: boolean;
  waitlist_mode: boolean;
  updated_at: string;
}

export interface GoalRecord {
  id: number;
  user_id: string;
  title: string;
  why_note: string;
  target_year: number;
  target_date: string | null;
  category: string;
  color_label: ColorLabel;
  is_primary: boolean;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface GoalStepRecord {
  id: number;
  goal_id: number;
  user_id: string;
  title: string;
  notes: string;
  due_date: string | null;
  position: number;
  is_done: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface HabitRecord {
  id: number;
  user_id: string;
  title: string;
  cue: string;
  category: string;
  color_label: ColorLabel;
  target_per_week: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLogRecord {
  id: number;
  habit_id: number;
  user_id: string;
  log_date: string;
  completed: boolean;
  created_at: string;
}

export interface WaitlistEntry {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
}

export interface DailyCheckinRecord {
  id: number;
  user_id: string;
  checkin_date: string;
  mood: MoodPulse;
  intention: string;
  /** The one line kept in the evening. */
  reflection: string;
  water_glasses: number;
  /** Null until the person says how long they slept. */
  sleep_minutes: number | null;
  /** Missing until the database has been updated for steps and movement. */
  steps?: number;
  move_minutes?: number;
  move_kind?: string | null;
  created_at: string;
  updated_at: string;
}
