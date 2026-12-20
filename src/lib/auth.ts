import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { resolveThemeId } from "@/lib/themes";
import {
  resolveReminderSongId,
  type AnnouncementTone,
  type AppSettings,
  type PlanTier,
  type TimeFormat,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from "@/types/aurelia";

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 1,
  app_title: "Aurelia",
  default_theme: "warm-linen",
  support_email: "hello@aurelia.app",
  announcement_enabled: false,
  announcement_text: "",
  announcement_tone: "warm",
  feature_not_to_do: true,
  feature_goals_habits: true,
  feature_pro_themes: true,
  feature_signups_enabled: true,
  waitlist_mode: false,
  updated_at: new Date().toISOString(),
};

function mapSettingsRow(row: Record<string, unknown> | null): AppSettings {
  if (!row) return DEFAULT_APP_SETTINGS;
  return {
    id: Number(row.id ?? 1),
    app_title: String(row.app_title ?? "Aurelia"),
    default_theme: resolveThemeId(String(row.default_theme ?? "warm-linen")),
    support_email: String(row.support_email ?? "hello@aurelia.app"),
    announcement_enabled: Boolean(row.announcement_enabled),
    announcement_text: String(row.announcement_text ?? ""),
    announcement_tone: (["warm", "info", "alert"].includes(
      String(row.announcement_tone)
    )
      ? row.announcement_tone
      : "warm") as AnnouncementTone,
    feature_not_to_do: row.feature_not_to_do !== false,
    feature_goals_habits: row.feature_goals_habits !== false,
    feature_pro_themes: row.feature_pro_themes !== false,
    feature_signups_enabled: row.feature_signups_enabled !== false,
    waitlist_mode: Boolean(row.waitlist_mode),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    full_name: String(row.full_name ?? ""),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    role: (row.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER") as UserRole,
    status: (row.status === "suspended" ? "suspended" : "active") as UserStatus,
    plan: (row.plan === "pro" ? "pro" : "free") as PlanTier,
    theme_preference: resolveThemeId(String(row.theme_preference ?? "warm-linen")),
    time_format: (row.time_format === "24h" ? "24h" : "12h") as TimeFormat,
    notifications_enabled: row.notifications_enabled !== false,
    reminder_song: resolveReminderSongId(
      row.reminder_song ? String(row.reminder_song) : null
    ),
    onboarding_completed: Boolean(row.onboarding_completed),
    last_active_at: String(row.last_active_at ?? new Date().toISOString()),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

export async function getPublicSettings(): Promise<AppSettings> {
  if (!getSupabasePublicEnv()) {
    return DEFAULT_APP_SETTINGS;
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return mapSettingsRow(data as Record<string, unknown> | null);
}

export interface ServerAppContext {
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  settings: AppSettings;
  isSuperAdmin: boolean;
}

export function checkSuperAdminMatch(
  email: string | null | undefined,
  profile: UserProfile | null
): boolean {
  if (!profile || profile.role !== "SUPER_ADMIN" || profile.status !== "active") {
    return false;
  }
  const envAdmin = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (envAdmin && envAdmin.length > 0) {
    return Boolean(email && email.trim().toLowerCase() === envAdmin);
  }
  return true;
}

export async function getServerAppContext(): Promise<ServerAppContext> {
  if (!getSupabasePublicEnv()) {
    return {
      userId: null,
      email: null,
      profile: null,
      settings: DEFAULT_APP_SETTINGS,
      isSuperAdmin: false,
    };
  }
  const supabase = await createClient();
  const [{ data: claimsData }, { data: settingsData }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("app_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  const settings = mapSettingsRow(settingsData as Record<string, unknown> | null);
  const claims = claimsData?.claims;

  if (!claims?.sub) {
    return {
      userId: null,
      email: null,
      profile: null,
      settings,
      isSuperAdmin: false,
    };
  }

  const { data: userRow } = await supabase
    .from("users")
    .select("*")
    .eq("id", claims.sub)
    .maybeSingle();

  if (!userRow) {
    return {
      userId: claims.sub,
      email: typeof claims.email === "string" ? claims.email : null,
      profile: null,
      settings,
      isSuperAdmin: false,
    };
  }

  const profile = mapUserRow(userRow as Record<string, unknown>);
  const claimEmail =
    typeof claims.email === "string" ? claims.email : profile.email;

  // Throttle last_active_at updates (every 3 minutes)
  const lastActiveMs = Date.parse(profile.last_active_at || "");
  if (
    profile.status === "active" &&
    (Number.isNaN(lastActiveMs) || Date.now() - lastActiveMs > 180_000)
  ) {
    await supabase
      .from("users")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", profile.id);
  }

  const isSuperAdmin = checkSuperAdminMatch(claimEmail, profile);

  return {
    userId: claims.sub,
    email: claimEmail,
    profile,
    settings,
    isSuperAdmin,
  };
}
