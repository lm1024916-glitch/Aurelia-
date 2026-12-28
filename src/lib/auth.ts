import { cache } from "react";
import { after } from "next/server";
import { checkSubscription, needsSubscriptionCheck } from "@/lib/razorpay";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { resolveThemeId } from "@/lib/themes";
import {
  resolveReminderSongId,
  type AgeGroup,
  type AnnouncementTone,
  type AppSettings,
  type ParentConsentStatus,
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

const AGE_GROUPS: AgeGroup[] = ["adult", "teen", "under_13"];
const CONSENT_STATUSES: ParentConsentStatus[] = [
  "not_needed",
  "pending",
  "approved",
  "declined",
  "withdrawn",
];

export function mapUserRow(row: Record<string, unknown>): UserProfile {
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
    age_check_ready: "age_group" in row,
    age_group: AGE_GROUPS.find((g) => g === row.age_group) ?? null,
    parent_consent_status:
      CONSENT_STATUSES.find((s) => s === row.parent_consent_status) ??
      "not_needed",
    terms_version: row.terms_version ? String(row.terms_version) : null,
    occupation: row.occupation ? String(row.occupation) : null,
    study_focus: row.study_focus ? String(row.study_focus) : null,
    heard_from: row.heard_from ? String(row.heard_from) : null,
    stripe_customer_id: row.stripe_customer_id ? String(row.stripe_customer_id) : null,
    stripe_subscription_id: row.stripe_subscription_id
      ? String(row.stripe_subscription_id)
      : null,
    stripe_price_id: row.stripe_price_id ? String(row.stripe_price_id) : null,
    stripe_subscription_status: row.stripe_subscription_status
      ? String(row.stripe_subscription_status)
      : null,
    stripe_current_period_end: row.stripe_current_period_end
      ? String(row.stripe_current_period_end)
      : null,
    last_active_at: String(row.last_active_at ?? new Date().toISOString()),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

export const getPublicSettings = cache(async (): Promise<AppSettings> => {
  if (!getSupabasePublicEnv()) {
    return DEFAULT_APP_SETTINGS;
  }
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("app_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    return mapSettingsRow(data as Record<string, unknown> | null);
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
});

export interface ServerAppContext {
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  settings: AppSettings;
  isSuperAdmin: boolean;
}

export function checkSuperAdminMatch(
  email: string | null | undefined,
  profile: UserProfile | null,
  emailVerified = true
): boolean {
  if (
    !profile ||
    profile.role !== "SUPER_ADMIN" ||
    profile.status !== "active" ||
    !emailVerified
  ) {
    return false;
  }
  const normalizedClaim = email?.trim().toLowerCase() ?? "";
  const normalizedProfile = profile.email.trim().toLowerCase();
  if (!normalizedClaim || normalizedClaim !== normalizedProfile) {
    return false;
  }
  const envAdmin = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (envAdmin && envAdmin.length > 0) {
    return normalizedClaim === envAdmin;
  }
  return true;
}

export const getServerAppContext = cache(async (): Promise<ServerAppContext> => {
  if (!getSupabasePublicEnv()) {
    return {
      userId: null,
      email: null,
      profile: null,
      settings: DEFAULT_APP_SETTINGS,
      isSuperAdmin: false,
    };
  }
  try {
    const supabase = await createClient();
    // The login is checked here on the server, so the two database reads can go together.
    const { data: claimsData } = await supabase.auth.getClaims();
    const claims = claimsData?.claims;

    if (!claims?.sub) {
      return {
        userId: null,
        email: null,
        profile: null,
        settings: await getPublicSettings(),
        isSuperAdmin: false,
      };
    }

    const [settings, { data: userRow }] = await Promise.all([
      getPublicSettings(),
      supabase.from("users").select("*").eq("id", claims.sub).maybeSingle(),
    ]);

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
    const emailVerified =
      typeof claims.email_verified === "boolean" ? claims.email_verified : true;

    // Non-blocking throttled last_active_at telemetry (every 3 minutes)
    const lastActiveMs = Date.parse(profile.last_active_at || "");
    if (
      profile.status === "active" &&
      (Number.isNaN(lastActiveMs) || Date.now() - lastActiveMs > 180_000)
    ) {
      after(async () => {
        try {
          const client = await createClient();
          await client
            .from("users")
            .update({ last_active_at: new Date().toISOString() })
            .eq("id", profile.id);
        } catch {
          // Non-fatal background activity update
        }
      });
    }

    if (needsSubscriptionCheck(profile)) after(() => checkSubscription(profile));

    const isSuperAdmin = checkSuperAdminMatch(claimEmail, profile, emailVerified);

    return {
      userId: claims.sub,
      email: claimEmail,
      profile,
      settings,
      isSuperAdmin,
    };
  } catch {
    const settings = await getPublicSettings();
    return {
      userId: null,
      email: null,
      profile: null,
      settings,
      isSuperAdmin: false,
    };
  }
});
