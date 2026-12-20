import {
  buildCompanionExtensionPayload,
  resolveEffectiveBlockingPattern,
} from "@/lib/wellbeing/blockingRules";
import type {
  StrictTimerLockState,
  WellbeingAppLimit,
  WellbeingBlockingRule,
} from "@/types/wellbeing";

export const ANDROID_APK_DOWNLOAD_URL =
  "https://github.com/lm1024916-glitch/Aurelia-/releases/latest/download/Aurelia-Android.apk";

export const ANDROID_RELEASES_URL =
  "https://github.com/lm1024916-glitch/Aurelia-/releases";

export interface NativePermissionStatus {
  usageAccess: boolean;
  overlay: boolean;
  accessibility: boolean;
  notifications: boolean;
  allGranted: boolean;
}

export interface NativeSelectedApp {
  packageName: string;
  label: string;
  feedOnly: boolean;
}

export interface AureliaNativeBridgeInterface {
  isNativeAndroidApp: () => boolean;
  getPermissionStatusJson: () => string;
  requestUsageAccess: () => void;
  requestOverlayPermission: () => void;
  requestAccessibilityPermission: () => void;
  requestNotificationPermission: () => void;
  openPermissionWizard: () => void;
  openAppPicker: () => void;
  getSelectedAppsJson: () => string;
  syncShieldRulesJson: (payloadJson: string) => void;
  isShieldEnforced: () => boolean;
  getAppVersion?: () => string;
}

declare global {
  interface Window {
    AureliaNativeBridge?: AureliaNativeBridgeInterface;
  }
}

export const DEFAULT_NATIVE_PERMISSIONS: NativePermissionStatus = {
  usageAccess: false,
  overlay: false,
  accessibility: false,
  notifications: false,
  allGranted: false,
};

export function getNativeBridge(): AureliaNativeBridgeInterface | null {
  if (typeof window === "undefined") return null;
  const bridge = window.AureliaNativeBridge;
  if (!bridge || typeof bridge.isNativeAndroidApp !== "function") {
    return null;
  }
  try {
    return bridge.isNativeAndroidApp() ? bridge : null;
  } catch {
    return null;
  }
}

export function isMobileClientUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}

export function isAndroidClientUserAgent(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent || "");
}

export function readNativePermissionStatus(): NativePermissionStatus {
  const bridge = getNativeBridge();
  if (!bridge) return DEFAULT_NATIVE_PERMISSIONS;
  try {
    const raw = bridge.getPermissionStatusJson();
    const parsed = JSON.parse(raw) as Partial<NativePermissionStatus>;
    const usageAccess = Boolean(parsed.usageAccess);
    const overlay = Boolean(parsed.overlay);
    const accessibility = Boolean(parsed.accessibility);
    const notifications = Boolean(parsed.notifications);
    return {
      usageAccess,
      overlay,
      accessibility,
      notifications,
      allGranted: usageAccess && overlay && accessibility,
    };
  } catch {
    return DEFAULT_NATIVE_PERMISSIONS;
  }
}

export function readNativeSelectedApps(): NativeSelectedApp[] {
  const bridge = getNativeBridge();
  if (!bridge) return [];
  try {
    const raw = bridge.getSelectedAppsJson();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is NativeSelectedApp =>
          Boolean(item) &&
          typeof (item as NativeSelectedApp).packageName === "string"
      )
      .map((item) => ({
        packageName: item.packageName,
        label: item.label || item.packageName,
        feedOnly: Boolean(item.feedOnly),
      }));
  } catch {
    return [];
  }
}

/**
 * Maps web rule keys to native Android app package names so toggling Instagram or YouTube
 * inside Aurelia automatically enforces on the native phone app too.
 */
export function resolvePackagesForRuleKey(targetKey: string, pattern: string): string[] {
  const lower = `${targetKey} ${pattern}`.toLowerCase();
  if (lower.includes("instagram")) {
    return ["com.instagram.android"];
  }
  if (lower.includes("youtube")) {
    return ["com.google.android.youtube"];
  }
  if (lower.includes("tiktok")) {
    return ["com.zhiliaoapp.musically", "com.ss.android.ugc.trill"];
  }
  if (lower.includes("facebook")) {
    return ["com.facebook.katana", "com.facebook.lite"];
  }
  if (lower.includes("snapchat")) {
    return ["com.snapchat.android"];
  }
  if (lower.includes("twitter") || lower.includes("x.com")) {
    return ["com.twitter.android"];
  }
  if (lower.includes("reddit")) {
    return ["com.reddit.frontpage"];
  }
  return [];
}

export function syncShieldToNativeBridge(
  hasProAccess: boolean,
  rules: WellbeingBlockingRule[],
  limits: WellbeingAppLimit[],
  strictLock: StrictTimerLockState | null
): boolean {
  const bridge = getNativeBridge();
  if (!bridge) return false;

  const base = hasProAccess
    ? buildCompanionExtensionPayload(rules, limits, strictLock)
    : {
        version: 2,
        exportedAt: new Date().toISOString(),
        strictModeActive: false,
        strictEndsAtMs: null,
        blockingRules: [],
        appLimits: [],
      };

  const nativeRules = hasProAccess
    ? rules
        .filter((r) => r.is_enabled)
        .map((r) => {
          const pattern = resolveEffectiveBlockingPattern(r);
          return {
            key: r.target_key,
            label: r.target_name,
            pattern,
            allowCoreFeatures: r.allow_core_features,
            scheduleWindow: r.schedule_window,
            packages: resolvePackagesForRuleKey(r.target_key, pattern),
          };
        })
    : [];

  try {
    bridge.syncShieldRulesJson(
      JSON.stringify({
        ...base,
        nativeRules,
      })
    );
    return true;
  } catch {
    return false;
  }
}
