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

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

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
  onboarding_completed: boolean;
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
  feature_pro_themes: boolean;
  feature_signups_enabled: boolean;
  waitlist_mode: boolean;
  updated_at: string;
}

export interface WaitlistEntry {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
}
