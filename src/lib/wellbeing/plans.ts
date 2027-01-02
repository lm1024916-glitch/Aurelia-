import { isProAccount } from "@/lib/plans";
import type { UserProfile } from "@/types/aurelia";
import type { WellbeingProFeatureKey } from "@/types/wellbeing";

export interface WellbeingProFeatureMeta {
  key: WellbeingProFeatureKey;
  title: string;
  description: string;
  highlight: string;
}

export const WELLBEING_PRO_FEATURES: WellbeingProFeatureMeta[] = [
  {
    key: "assistant",
    title: "Your Own Assistant",
    description:
      "Tell it what to do by talking or writing. It plans your day, adds and moves tasks, finds free time and makes study plans.",
    highlight: "Talk or type",
  },
  {
    key: "targeted_blocking",
    title: "Targeted Feed Blocking",
    description:
      "Block short-form feeds like Instagram Reels & YouTube Shorts while keeping DMs, Search, and standard videos usable. Needs the Android app or the computer add-on.",
    highlight: "Feed-only shielding",
  },
  {
    key: "strict_mode",
    title: "Strict Mode Lock",
    description:
      "Lock active focus sessions against early pausing, cancelling, or disabling restrictions until the countdown completes.",
    highlight: "Unbreakable focus",
  },
  {
    key: "app_limits",
    title: "App Limits",
    description:
      "Give each distracting app a daily time budget, note the minutes you use, and see how much is left.",
    highlight: "Smart daily caps",
  },
  {
    key: "pro_focus_timers",
    title: "Pro Pomodoro & Deep Timers",
    description:
      "Customizable Pomodoro cycles and extended focus timers integrated directly into your daily focus history.",
    highlight: "Custom cycles",
  },
  {
    key: "usage_insights",
    title: "Detailed Usage Insights",
    description:
      "Daily & weekly charts of your focus sessions, the minutes you note for each app, and the time you saved.",
    highlight: "Daily & weekly trends",
  },
];

export function hasWellbeingProAccess(
  profile: Pick<UserProfile, "plan" | "role">,
  isSuperAdmin = false
): boolean {
  return isProAccount(profile, isSuperAdmin);
}

export function canAccessWellbeingFeature(
  feature: WellbeingProFeatureKey,
  profile: Pick<UserProfile, "plan" | "role">,
  isSuperAdmin = false
): { allowed: boolean; feature: WellbeingProFeatureMeta } {
  const meta =
    WELLBEING_PRO_FEATURES.find((f) => f.key === feature) ??
    WELLBEING_PRO_FEATURES[0];
  return {
    allowed: hasWellbeingProAccess(profile, isSuperAdmin),
    feature: meta,
  };
}
