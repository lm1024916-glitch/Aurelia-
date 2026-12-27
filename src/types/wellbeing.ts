export type WellbeingProFeatureKey =
  | "assistant"
  | "targeted_blocking"
  | "strict_mode"
  | "app_limits"
  | "pro_focus_timers"
  | "usage_insights";

export type WellbeingFocusMode = "pomodoro" | "custom" | "shield";
export type WellbeingSessionStatus = "active" | "completed" | "cancelled";

export interface WellbeingBlockingRule {
  id: number;
  user_id: string;
  target_key: string;
  target_name: string;
  target_pattern: string;
  allowed_sections: string;
  block_feed_only: boolean;
  allow_core_features: boolean;
  schedule_window: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WellbeingAppLimit {
  id: number;
  user_id: string;
  app_key: string;
  app_name: string;
  daily_limit_minutes: number;
  schedule_window: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WellbeingFocusSession {
  id: number;
  user_id: string;
  label: string;
  mode: WellbeingFocusMode;
  target_minutes: number;
  elapsed_minutes: number;
  strict_mode: boolean;
  bypass_attempts: number;
  status: WellbeingSessionStatus;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WellbeingUsageLog {
  id: number;
  user_id: string;
  usage_date: string;
  app_key: string;
  app_name: string;
  minutes_used: number;
  minutes_saved: number;
  created_at: string;
  updated_at: string;
}

export interface StrictTimerLockState {
  sessionId: number | null;
  label: string;
  mode: WellbeingFocusMode;
  targetMinutes: number;
  strictMode: boolean;
  startedAtMs: number;
  endsAtMs: number;
  bypassAttempts: number;
}
