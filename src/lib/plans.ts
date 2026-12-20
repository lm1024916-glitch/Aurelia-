import { THEME_MAP } from "@/lib/themes";
import type { AppSettings, ThemeId, UserProfile } from "@/types/aurelia";

export const FREE_RECURRING_BOUNDARY_LIMIT = 2;

export function isProAccount(
  profile: Pick<UserProfile, "plan" | "role">,
  isSuperAdmin = false
): boolean {
  return (
    profile.plan === "pro" ||
    profile.role === "SUPER_ADMIN" ||
    isSuperAdmin
  );
}

export type ThemeAccessResult =
  | { allowed: true; reason: "ok" }
  | { allowed: false; reason: "admin_paused" | "pro_required" };

export function canUseTheme(
  themeId: ThemeId,
  profile: Pick<UserProfile, "plan" | "role">,
  settings: Pick<AppSettings, "feature_pro_themes">,
  isSuperAdmin = false
): ThemeAccessResult {
  const preset = THEME_MAP[themeId];
  if (!preset || !preset.isPro) {
    return { allowed: true, reason: "ok" };
  }
  if (!settings.feature_pro_themes) {
    return { allowed: false, reason: "admin_paused" };
  }
  if (!isProAccount(profile, isSuperAdmin)) {
    return { allowed: false, reason: "pro_required" };
  }
  return { allowed: true, reason: "ok" };
}

export function resolveAllowedTheme(
  preferred: ThemeId,
  profile: Pick<UserProfile, "plan" | "role">,
  settings: Pick<AppSettings, "feature_pro_themes" | "default_theme">,
  isSuperAdmin = false
): ThemeId {
  if (canUseTheme(preferred, profile, settings, isSuperAdmin).allowed) {
    return preferred;
  }
  if (
    canUseTheme(settings.default_theme, profile, settings, isSuperAdmin).allowed
  ) {
    return settings.default_theme;
  }
  return "warm-linen";
}
