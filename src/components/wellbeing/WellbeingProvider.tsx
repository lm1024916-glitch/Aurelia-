"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { getTodayKey } from "@/lib/date";
import { requestBrowserNotificationPermission } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/client";
import {
  buildCompanionExtensionPayload,
  mergeAppLimitsWithPresets,
  mergeBlockingRulesWithPresets,
  sanitizeBlockingPattern,
} from "@/lib/wellbeing/blockingRules";
import { hasWellbeingProAccess } from "@/lib/wellbeing/plans";
import {
  DEFAULT_NATIVE_PERMISSIONS,
  getNativeBridge,
  readNativePermissionStatus,
  readNativeSelectedApps,
  syncShieldToNativeBridge,
  type NativePermissionStatus,
  type NativeSelectedApp,
} from "@/lib/wellbeing/nativeBridge";
import {
  clearStrictLockState,
  isStrictLockActive,
  readStrictLockState,
  writeStrictLockState,
} from "@/lib/wellbeing/storage";
import { ProPaywallModal } from "@/components/wellbeing/ProPaywallModal";
import type {
  StrictTimerLockState,
  WellbeingAppLimit,
  WellbeingBlockingRule,
  WellbeingFocusMode,
  WellbeingFocusSession,
  WellbeingProFeatureKey,
  WellbeingUsageLog,
} from "@/types/wellbeing";

export type ShieldEnforcementMode =
  | "android_native_ready"
  | "android_native_needs_permission"
  | "extension_connected"
  | "dns_verified"
  | "unverified";

interface WellbeingContextValue {
  hasProAccess: boolean;
  loading: boolean;
  blockingRules: WellbeingBlockingRule[];
  appLimits: WellbeingAppLimit[];
  focusSessions: WellbeingFocusSession[];
  usageLogs: WellbeingUsageLog[];
  strictLock: StrictTimerLockState | null;
  isStrictLocked: boolean;
  extensionConnected: boolean;
  nativeAppDetected: boolean;
  nativePermissions: NativePermissionStatus;
  nativeSelectedApps: NativeSelectedApp[];
  dnsConfirmed: boolean;
  enforcementMode: ShieldEnforcementMode;
  isEnforcementVerified: boolean;
  notificationPermission: NotificationPermission | "unsupported";
  openPaywall: (feature?: WellbeingProFeatureKey | null) => void;
  pingExtension: () => void;
  refreshNativeStatus: () => void;
  requestNativeUsageAccess: () => void;
  requestNativeOverlay: () => void;
  requestNativeAccessibility: () => void;
  requestNativeNotifications: () => void;
  openNativePermissionWizard: () => void;
  openNativeAppPicker: () => void;
  confirmDnsConfigured: (value: boolean) => void;
  requestShieldNotifications: () => Promise<NotificationPermission | "unsupported">;
  toggleBlockingRule: (rule: WellbeingBlockingRule) => Promise<boolean>;
  toggleBlockingScope: (
    rule: WellbeingBlockingRule,
    blockFeedOnly: boolean
  ) => Promise<boolean>;
  updateBlockingSchedule: (
    rule: WellbeingBlockingRule,
    scheduleWindow: string,
    allowCoreFeatures: boolean
  ) => Promise<boolean>;
  addCustomBlockingRule: (input: {
    target_name: string;
    target_pattern: string;
    allowed_sections: string;
  }) => Promise<boolean>;
  saveAppLimit: (input: {
    app_key: string;
    app_name: string;
    daily_limit_minutes: number;
    schedule_window: string;
    is_enabled: boolean;
  }) => Promise<boolean>;
  logUsageCheckIn: (input: {
    app_key: string;
    app_name: string;
    minutes_used?: number;
    minutes_saved?: number;
  }) => Promise<boolean>;
  startFocusSession: (input: {
    label: string;
    mode: WellbeingFocusMode;
    targetMinutes: number;
    strictMode: boolean;
  }) => Promise<StrictTimerLockState | null>;
  startTimedShieldSession: (input: {
    durationMinutes: number;
    strictMode: boolean;
    targetNames: string[];
  }) => Promise<StrictTimerLockState | null>;
  completeFocusSession: (
    sessionId: number | null,
    elapsedMinutes: number
  ) => Promise<void>;
  cancelFocusSession: (
    sessionId: number | null,
    elapsedMinutes: number
  ) => Promise<boolean>;
  recordStrictBypassAttempt: () => Promise<void>;
  refreshWellbeing: () => Promise<void>;
}

const WellbeingContext = createContext<WellbeingContextValue | null>(null);

export function WellbeingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, isSuperAdmin, pushToast, notifyTaskEvent, updateProfile } =
    useAurelia();
  const supabase = useMemo(() => createClient(), []);
  const hasProAccess = useMemo(
    () => hasWellbeingProAccess(profile, isSuperAdmin),
    [profile, isSuperAdmin]
  );

  const [loading, setLoading] = useState(true);
  const [savedRules, setSavedRules] = useState<WellbeingBlockingRule[]>([]);
  const [savedLimits, setSavedLimits] = useState<WellbeingAppLimit[]>([]);
  const [focusSessions, setFocusSessions] = useState<WellbeingFocusSession[]>(
    []
  );
  const [usageLogs, setUsageLogs] = useState<WellbeingUsageLog[]>([]);
  const [strictLock, setStrictLock] = useState<StrictTimerLockState | null>(null);
  const [extensionConnected, setExtensionConnected] = useState(false);
  const [nativeAppDetected, setNativeAppDetected] = useState(false);
  const [nativePermissions, setNativePermissions] =
    useState<NativePermissionStatus>(DEFAULT_NATIVE_PERMISSIONS);
  const [nativeSelectedApps, setNativeSelectedApps] = useState<
    NativeSelectedApp[]
  >([]);
  const [dnsConfirmed, setDnsConfirmed] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const strictLockRef = useRef<StrictTimerLockState | null>(strictLock);
  useEffect(() => {
    strictLockRef.current = strictLock;
  }, [strictLock]);

  const refreshNativeStatus = useCallback(() => {
    const bridge = getNativeBridge();
    if (!bridge) {
      setNativeAppDetected(false);
      setNativePermissions(DEFAULT_NATIVE_PERMISSIONS);
      setNativeSelectedApps([]);
      return;
    }
    setNativeAppDetected(true);
    const perms = readNativePermissionStatus();
    setNativePermissions(perms);
    setNativeSelectedApps(readNativeSelectedApps());
    if (perms.notifications) {
      setNotificationPermission("granted");
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        setDnsConfirmed(
          window.localStorage.getItem("aurelia_dns_blocker_confirmed_v1") ===
            "true"
        );
      } catch {
        // Ignore storage restrictions
      }
    }
    refreshNativeStatus();

    const handleNativeEvent = () => refreshNativeStatus();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshNativeStatus();
      }
    };
    window.addEventListener("aureliaNativeUpdated", handleNativeEvent);
    window.addEventListener("focus", handleNativeEvent);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("aureliaNativeUpdated", handleNativeEvent);
      window.removeEventListener("focus", handleNativeEvent);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshNativeStatus]);

  useEffect(() => {
    if (typeof Notification === "undefined") {
      setNotificationPermission("unsupported");
      return;
    }
    setNotificationPermission(Notification.permission);
  }, []);

  const enforcementMode = useMemo<ShieldEnforcementMode>(() => {
    if (nativeAppDetected) {
      return nativePermissions.allGranted
        ? "android_native_ready"
        : "android_native_needs_permission";
    }
    if (extensionConnected) return "extension_connected";
    if (dnsConfirmed) return "dns_verified";
    return "unverified";
  }, [
    dnsConfirmed,
    extensionConnected,
    nativeAppDetected,
    nativePermissions.allGranted,
  ]);

  const isEnforcementVerified = useMemo(
    () =>
      enforcementMode === "android_native_ready" ||
      enforcementMode === "extension_connected" ||
      enforcementMode === "dns_verified",
    [enforcementMode]
  );

  const requestNativeUsageAccess = useCallback(() => {
    getNativeBridge()?.requestUsageAccess();
  }, []);

  const requestNativeOverlay = useCallback(() => {
    getNativeBridge()?.requestOverlayPermission();
  }, []);

  const requestNativeAccessibility = useCallback(() => {
    getNativeBridge()?.requestAccessibilityPermission();
  }, []);

  const requestNativeNotifications = useCallback(() => {
    getNativeBridge()?.requestNotificationPermission();
  }, []);

  const openNativePermissionWizard = useCallback(() => {
    getNativeBridge()?.openPermissionWizard();
  }, []);

  const openNativeAppPicker = useCallback(() => {
    getNativeBridge()?.openAppPicker();
  }, []);

  const confirmDnsConfigured = useCallback((value: boolean) => {
    setDnsConfirmed(value);
    if (typeof window !== "undefined") {
      try {
        if (value) {
          window.localStorage.setItem(
            "aurelia_dns_blocker_confirmed_v1",
            "true"
          );
        } else {
          window.localStorage.removeItem("aurelia_dns_blocker_confirmed_v1");
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    const existing = readStrictLockState();
    if (!existing) return;
    if (isStrictLockActive(existing)) {
      setStrictLock(existing);
      return;
    }
    clearStrictLockState();
    if (existing.sessionId !== null) {
      void supabase
        .from("wellbeing_focus_sessions")
        .update({
          status: "completed",
          elapsed_minutes: existing.targetMinutes,
          ended_at: new Date(existing.endsAtMs).toISOString(),
        })
        .eq("id", existing.sessionId)
        .eq("user_id", profile.id)
        .eq("status", "active");
    }
  }, [profile.id, supabase]);

  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallFeature, setPaywallFeature] =
    useState<WellbeingProFeatureKey | null>(null);

  const openPaywall = useCallback(
    (feature: WellbeingProFeatureKey | null = null) => {
      setPaywallFeature(feature);
      setPaywallOpen(true);
    },
    []
  );

  const requestShieldNotifications = useCallback(async (): Promise<
    NotificationPermission | "unsupported"
  > => {
    const perm = await requestBrowserNotificationPermission();
    setNotificationPermission(perm);
    if (perm === "granted") {
      if (!profile.notifications_enabled) {
        await updateProfile({ notifications_enabled: true });
      }
      notifyTaskEvent({
        kind: "reminder",
        title: "Shield Notifications Enabled",
        message: "You will hear alerts when distraction shields lock or unlock.",
        tag: "aurelia-shield-perm",
      });
    } else if (perm === "denied") {
      pushToast(
        "Notifications blocked in browser settings — allow notifications for shield alerts.",
        "info"
      );
    }
    return perm;
  }, [notifyTaskEvent, profile.notifications_enabled, pushToast, updateProfile]);

  const requirePro = useCallback(
    (feature: WellbeingProFeatureKey): boolean => {
      if (hasProAccess) return true;
      openPaywall(feature);
      return false;
    },
    [hasProAccess, openPaywall]
  );

  const refreshWellbeing = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, limitsRes, sessionsRes, usageRes] = await Promise.all([
        supabase
          .from("wellbeing_blocking_rules")
          .select("*")
          .eq("user_id", profile.id)
          .order("id", { ascending: true }),
        supabase
          .from("wellbeing_app_limits")
          .select("*")
          .eq("user_id", profile.id)
          .order("id", { ascending: true }),
        supabase
          .from("wellbeing_focus_sessions")
          .select("*")
          .eq("user_id", profile.id)
          .order("started_at", { ascending: false })
          .limit(60),
        supabase
          .from("wellbeing_usage_logs")
          .select("*")
          .eq("user_id", profile.id)
          .order("usage_date", { ascending: false })
          .limit(120),
      ]);

      if (rulesRes.data) {
        setSavedRules(rulesRes.data as WellbeingBlockingRule[]);
      }
      if (limitsRes.data) {
        setSavedLimits(limitsRes.data as WellbeingAppLimit[]);
      }
      if (sessionsRes.data) {
        setFocusSessions(sessionsRes.data as WellbeingFocusSession[]);
      }
      if (usageRes.data) {
        setUsageLogs(usageRes.data as WellbeingUsageLog[]);
      }
    } catch {
      // Fail gracefully without affecting any existing Aurelia workflows
    } finally {
      setLoading(false);
    }
  }, [profile.id, supabase]);

  useEffect(() => {
    void refreshWellbeing();
  }, [refreshWellbeing]);

  const blockingRules = useMemo(
    () => mergeBlockingRulesWithPresets(savedRules, profile.id),
    [savedRules, profile.id]
  );
  const appLimits = useMemo(
    () => mergeAppLimitsWithPresets(savedLimits, profile.id),
    [savedLimits, profile.id]
  );

  const isStrictLocked = useMemo(
    () => isStrictLockActive(strictLock),
    [strictLock]
  );

  const broadcastShieldPayload = useCallback(() => {
    if (typeof window === "undefined") return;
    const payload = hasProAccess
      ? buildCompanionExtensionPayload(blockingRules, appLimits, strictLock)
      : {
          version: 2,
          exportedAt: new Date().toISOString(),
          strictModeActive: false,
          strictEndsAtMs: null,
          blockingRules: [],
          appLimits: [],
        };
    window.postMessage(
      {
        source: "aurelia-web-app",
        type: "AURELIA_SHIELD_SYNC",
        payload,
      },
      window.location.origin
    );
    syncShieldToNativeBridge(
      hasProAccess,
      blockingRules,
      appLimits,
      strictLock
    );
  }, [appLimits, blockingRules, hasProAccess, strictLock]);

  const pingExtension = useCallback(() => {
    if (typeof window === "undefined") return;
    window.postMessage(
      { source: "aurelia-web-app", type: "AURELIA_SHIELD_PING" },
      window.location.origin
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) {
        return;
      }
      const data = event.data as
        | { source?: string; type?: string }
        | null
        | undefined;
      if (!data || data.source !== "aurelia-shield-extension") return;
      if (data.type === "AURELIA_SHIELD_PONG" || data.type === "AURELIA_SHIELD_READY") {
        setExtensionConnected(true);
        broadcastShieldPayload();
      }
    };
    window.addEventListener("message", handleMessage);
    pingExtension();
    return () => window.removeEventListener("message", handleMessage);
  }, [broadcastShieldPayload, pingExtension]);

  useEffect(() => {
    if (!loading) {
      broadcastShieldPayload();
    }
  }, [broadcastShieldPayload, loading]);

  const toggleBlockingRule = useCallback(
    async (rule: WellbeingBlockingRule): Promise<boolean> => {
      if (!requirePro("targeted_blocking")) return false;
      if (!rule.is_enabled && !isEnforcementVerified) {
        pushToast(
          nativeAppDetected
            ? "Grant Usage Access, Display Over Apps & Accessibility permissions first so your phone can pause this app."
            : "Verify Aurelia Android App, Desktop Extension, or Private DNS first before enabling a shield.",
          "error"
        );
        return false;
      }
      if (rule.is_enabled && isStrictLockActive(strictLockRef.current)) {
        pushToast(
          "Strict Mode lock active — cannot disable feed shields until session finishes.",
          "error"
        );
        return false;
      }

      try {
        const nextEnabled = !rule.is_enabled;
        const { data, error } = await supabase
          .from("wellbeing_blocking_rules")
          .upsert(
            {
              user_id: profile.id,
              target_key: rule.target_key,
              target_name: rule.target_name,
              target_pattern: rule.target_pattern,
              allowed_sections: rule.allowed_sections,
              block_feed_only: rule.block_feed_only,
              allow_core_features: rule.allow_core_features,
              schedule_window: rule.schedule_window,
              is_enabled: nextEnabled,
            },
            { onConflict: "user_id,target_key" }
          )
          .select("*")
          .single();

        if (error || !data) {
          pushToast(error?.message ?? "Unable to update shield rule.", "error");
          return false;
        }
        const updated = data as WellbeingBlockingRule;
        setSavedRules((prev) => [
          ...prev.filter((r) => r.target_key !== updated.target_key),
          updated,
        ]);
        pushToast(
          nextEnabled
            ? `Shield enabled for ${updated.target_name}`
            : `Shield paused for ${updated.target_name}`,
          nextEnabled ? "success" : "info"
        );
        return true;
      } catch {
        pushToast("Unable to update shield right now.", "error");
        return false;
      }
    },
    [
      isEnforcementVerified,
      nativeAppDetected,
      profile.id,
      pushToast,
      requirePro,
      supabase,
    ]
  );

  const updateBlockingSchedule = useCallback(
    async (
      rule: WellbeingBlockingRule,
      scheduleWindow: string,
      allowCoreFeatures: boolean
    ): Promise<boolean> => {
      if (!requirePro("targeted_blocking")) return false;
      if (isStrictLockActive(strictLockRef.current)) {
        pushToast(
          "Strict Mode lock active — feed shield rules are locked until timer completes.",
          "error"
        );
        return false;
      }

      try {
        const { data, error } = await supabase
          .from("wellbeing_blocking_rules")
          .upsert(
            {
              user_id: profile.id,
              target_key: rule.target_key,
              target_name: rule.target_name,
              target_pattern: rule.target_pattern,
              allowed_sections: rule.allowed_sections,
              block_feed_only: allowCoreFeatures,
              allow_core_features: allowCoreFeatures,
              schedule_window: scheduleWindow.trim() || "All day",
              is_enabled: rule.is_enabled,
            },
            { onConflict: "user_id,target_key" }
          )
          .select("*")
          .single();

        if (error || !data) {
          pushToast(error?.message ?? "Unable to save rule config.", "error");
          return false;
        }
        const updated = data as WellbeingBlockingRule;
        setSavedRules((prev) => [
          ...prev.filter((r) => r.target_key !== updated.target_key),
          updated,
        ]);
        pushToast(`Updated ${updated.target_name} configuration`);
        return true;
      } catch {
        pushToast("Unable to save rule configuration.", "error");
        return false;
      }
    },
    [
      isEnforcementVerified,
      nativeAppDetected,
      profile.id,
      pushToast,
      requirePro,
      supabase,
    ]
  );

  const toggleBlockingScope = useCallback(
    async (
      rule: WellbeingBlockingRule,
      blockFeedOnly: boolean
    ): Promise<boolean> => {
      if (!requirePro("targeted_blocking")) return false;
      if (isStrictLockActive(strictLockRef.current)) {
        pushToast(
          "Strict Mode lock active — blocking scope is locked until session finishes.",
          "error"
        );
        return false;
      }
      return updateBlockingSchedule(rule, rule.schedule_window, blockFeedOnly);
    },
    [pushToast, requirePro, updateBlockingSchedule]
  );

  const addCustomBlockingRule = useCallback(
    async (input: {
      target_name: string;
      target_pattern: string;
      allowed_sections: string;
    }): Promise<boolean> => {
      if (!requirePro("targeted_blocking")) return false;
      const cleanName = input.target_name.trim();
      const cleanPattern = sanitizeBlockingPattern(input.target_pattern);
      if (!cleanName || !cleanPattern) {
        pushToast(
          "Enter a valid feed name and safe domain/path (e.g. instagram.com/reels/*).",
          "error"
        );
        return false;
      }
      const key =
        cleanName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || `custom-${Date.now()}`;

      try {
        const { data, error } = await supabase
          .from("wellbeing_blocking_rules")
          .upsert(
            {
              user_id: profile.id,
              target_key: key,
              target_name: cleanName,
              target_pattern: cleanPattern,
              allowed_sections:
                input.allowed_sections.trim() || "Search & Direct Messages",
              block_feed_only: true,
              allow_core_features: true,
              schedule_window: "All day",
              is_enabled: true,
            },
            { onConflict: "user_id,target_key" }
          )
          .select("*")
          .single();

        if (error || !data) {
          pushToast(error?.message ?? "Could not add feed target.", "error");
          return false;
        }
        const added = data as WellbeingBlockingRule;
        setSavedRules((prev) => [
          ...prev.filter((r) => r.target_key !== added.target_key),
          added,
        ]);
        pushToast(`Added targeted shield for ${added.target_name}`);
        return true;
      } catch {
        pushToast("Could not add feed target right now.", "error");
        return false;
      }
    },
    [
      isEnforcementVerified,
      nativeAppDetected,
      profile.id,
      pushToast,
      requirePro,
      supabase,
    ]
  );

  const saveAppLimit = useCallback(
    async (input: {
      app_key: string;
      app_name: string;
      daily_limit_minutes: number;
      schedule_window: string;
      is_enabled: boolean;
    }): Promise<boolean> => {
      if (!requirePro("app_limits")) return false;
      if (!input.is_enabled && isStrictLockActive(strictLockRef.current)) {
        pushToast(
          "Strict Mode lock active — app limits stay locked until timer finishes.",
          "error"
        );
        return false;
      }

      const clampedMinutes = Math.min(
        600,
        Math.max(5, Math.round(input.daily_limit_minutes))
      );

      try {
        const { data, error } = await supabase
          .from("wellbeing_app_limits")
          .upsert(
            {
              user_id: profile.id,
              app_key: input.app_key.trim().toLowerCase(),
              app_name: input.app_name.trim(),
              daily_limit_minutes: clampedMinutes,
              schedule_window: input.schedule_window.trim() || "09:00 - 22:00",
              is_enabled: input.is_enabled,
            },
            { onConflict: "user_id,app_key" }
          )
          .select("*")
          .single();

        if (error || !data) {
          pushToast(error?.message ?? "Unable to update app limit.", "error");
          return false;
        }
        const saved = data as WellbeingAppLimit;
        setSavedLimits((prev) => [
          ...prev.filter((l) => l.app_key !== saved.app_key),
          saved,
        ]);
        pushToast(
          saved.is_enabled
            ? `${saved.app_name} limit set to ${saved.daily_limit_minutes}m/day`
            : `${saved.app_name} daily limit paused`,
          saved.is_enabled ? "success" : "info"
        );
        return true;
      } catch {
        pushToast("Unable to update app limit.", "error");
        return false;
      }
    },
    [
      isEnforcementVerified,
      nativeAppDetected,
      profile.id,
      pushToast,
      requirePro,
      supabase,
    ]
  );

  const logUsageCheckIn = useCallback(
    async (input: {
      app_key: string;
      app_name: string;
      minutes_used?: number;
      minutes_saved?: number;
    }): Promise<boolean> => {
      if (!requirePro("usage_insights")) return false;
      const todayKey = getTodayKey();
      const existing = usageLogs.find(
        (l) => l.usage_date === todayKey && l.app_key === input.app_key
      );
      const nextUsed = Math.max(
        0,
        (existing?.minutes_used ?? 0) + Math.max(0, input.minutes_used ?? 0)
      );
      const nextSaved = Math.max(
        0,
        (existing?.minutes_saved ?? 0) + Math.max(0, input.minutes_saved ?? 0)
      );

      try {
        const { data, error } = await supabase
          .from("wellbeing_usage_logs")
          .upsert(
            {
              user_id: profile.id,
              usage_date: todayKey,
              app_key: input.app_key,
              app_name: input.app_name,
              minutes_used: nextUsed,
              minutes_saved: nextSaved,
            },
            { onConflict: "user_id,usage_date,app_key" }
          )
          .select("*")
          .single();

        if (error || !data) {
          pushToast(error?.message ?? "Unable to log usage.", "error");
          return false;
        }
        const saved = data as WellbeingUsageLog;
        setUsageLogs((prev) => [
          saved,
          ...prev.filter(
            (l) =>
              !(l.usage_date === saved.usage_date && l.app_key === saved.app_key)
          ),
        ]);
        return true;
      } catch {
        pushToast("Unable to update usage metrics.", "error");
        return false;
      }
    },
    [profile.id, pushToast, requirePro, supabase, usageLogs]
  );

  const startFocusSession = useCallback(
    async (input: {
      label: string;
      mode: WellbeingFocusMode;
      targetMinutes: number;
      strictMode: boolean;
    }): Promise<StrictTimerLockState | null> => {
      const feature: WellbeingProFeatureKey = input.strictMode
        ? "strict_mode"
        : input.mode === "shield"
        ? "targeted_blocking"
        : "pro_focus_timers";
      if (!requirePro(feature)) return null;

      const mins = Math.min(240, Math.max(1, Math.round(input.targetMinutes)));
      const startedAtMs = Date.now();
      const endsAtMs = startedAtMs + mins * 60 * 1000;

      let createdSession: WellbeingFocusSession | null = null;
      try {
        const { data } = await supabase
          .from("wellbeing_focus_sessions")
          .insert({
            user_id: profile.id,
            label: input.label.trim() || "Deep Focus Block",
            mode: input.mode,
            target_minutes: mins,
            elapsed_minutes: 0,
            strict_mode: input.strictMode,
            bypass_attempts: 0,
            status: "active",
            started_at: new Date(startedAtMs).toISOString(),
          })
          .select("*")
          .single();
        if (data) {
          createdSession = data as WellbeingFocusSession;
          setFocusSessions((prev) => [createdSession!, ...prev]);
        }
      } catch {
        // Proceed smoothly even if network insert failed; state remains consistent locally
      }

      const lockState: StrictTimerLockState = {
        sessionId: createdSession?.id ?? null,
        label: input.label.trim() || "Deep Focus Block",
        mode: input.mode,
        targetMinutes: mins,
        strictMode: input.strictMode,
        startedAtMs,
        endsAtMs,
        bypassAttempts: 0,
      };

      if (input.strictMode) {
        writeStrictLockState(lockState);
        setStrictLock(lockState);
      }

      notifyTaskEvent({
        kind: "start",
        title: input.strictMode ? "Strict Focus Lock Engaged" : "Pro Focus Started",
        message: `${lockState.label} · ${mins} min`,
      });
      return lockState;
    },
    [notifyTaskEvent, profile.id, requirePro, supabase]
  );

  const startTimedShieldSession = useCallback(
    async (input: {
      durationMinutes: number;
      strictMode: boolean;
      targetNames: string[];
    }): Promise<StrictTimerLockState | null> => {
      if (!requirePro(input.strictMode ? "strict_mode" : "targeted_blocking")) {
        return null;
      }
      if (!isEnforcementVerified) {
        pushToast(
          nativeAppDetected
            ? "Grant required Android phone permissions first before locking shields."
            : "Connect Aurelia Android App, Desktop Extension, or Private DNS first.",
          "error"
        );
        return null;
      }
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted" &&
        !profile.notifications_enabled
      ) {
        await updateProfile({ notifications_enabled: true });
      }
      const namesLabel =
        input.targetNames.length > 0
          ? `Shield Lock: ${input.targetNames.slice(0, 2).join(", ")}${
              input.targetNames.length > 2
                ? ` +${input.targetNames.length - 2}`
                : ""
            }`
          : "Distraction Shield Lock";
      return startFocusSession({
        label: namesLabel,
        mode: "shield",
        targetMinutes: input.durationMinutes,
        strictMode: input.strictMode,
      });
    },
    [
      isEnforcementVerified,
      nativeAppDetected,
      profile.notifications_enabled,
      pushToast,
      requirePro,
      startFocusSession,
      updateProfile,
    ]
  );

  const recordStrictBypassAttempt = useCallback(async () => {
    const current = strictLockRef.current;
    if (!current) return;
    const nextLock: StrictTimerLockState = {
      ...current,
      bypassAttempts: current.bypassAttempts + 1,
    };
    writeStrictLockState(nextLock);
    setStrictLock(nextLock);

    pushToast(
      "Strict Mode Lock Active — session cannot be paused, cancelled, or bypassed until completion.",
      "error"
    );

    if (current.sessionId !== null) {
      try {
        const { data } = await supabase
          .from("wellbeing_focus_sessions")
          .update({ bypass_attempts: nextLock.bypassAttempts })
          .eq("id", current.sessionId)
          .eq("user_id", profile.id)
          .select("*")
          .single();
        if (data) {
          const updated = data as WellbeingFocusSession;
          setFocusSessions((prev) =>
            prev.map((s) => (s.id === updated.id ? updated : s))
          );
        }
      } catch {
        // Ignore network errors during bypass telemetry
      }
    }
  }, [profile.id, pushToast, supabase]);

  const completeFocusSession = useCallback(
    async (sessionId: number | null, elapsedMinutes: number) => {
      clearStrictLockState();
      setStrictLock(null);
      const safeElapsed = Math.max(1, Math.round(elapsedMinutes));

      if (sessionId !== null) {
        try {
          const { data } = await supabase
            .from("wellbeing_focus_sessions")
            .update({
              status: "completed",
              elapsed_minutes: safeElapsed,
              ended_at: new Date().toISOString(),
            })
            .eq("id", sessionId)
            .eq("user_id", profile.id)
            .select("*")
            .single();
          if (data) {
            const updated = data as WellbeingFocusSession;
            setFocusSessions((prev) =>
              prev.map((s) => (s.id === updated.id ? updated : s))
            );
          }
        } catch {
          // Ignore DB sync issues cleanly
        }
      }

      notifyTaskEvent({
        kind: "complete",
        title: "Wellbeing Focus Complete",
        message: `${safeElapsed} min deep focus saved to your Insights`,
      });
    },
    [notifyTaskEvent, profile.id, supabase]
  );

  useEffect(() => {
    if (!strictLock) return;
    const interval = setInterval(() => {
      const current = strictLockRef.current;
      if (current && Date.now() >= current.endsAtMs) {
        void completeFocusSession(current.sessionId, current.targetMinutes);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [completeFocusSession, strictLock]);

  const cancelFocusSession = useCallback(
    async (
      sessionId: number | null,
      elapsedMinutes: number
    ): Promise<boolean> => {
      if (isStrictLockActive(strictLockRef.current)) {
        await recordStrictBypassAttempt();
        return false;
      }

      clearStrictLockState();
      setStrictLock(null);

      if (sessionId !== null) {
        try {
          const { data } = await supabase
            .from("wellbeing_focus_sessions")
            .update({
              status: "cancelled",
              elapsed_minutes: Math.max(0, Math.round(elapsedMinutes)),
              ended_at: new Date().toISOString(),
            })
            .eq("id", sessionId)
            .eq("user_id", profile.id)
            .select("*")
            .single();
          if (data) {
            const updated = data as WellbeingFocusSession;
            setFocusSessions((prev) =>
              prev.map((s) => (s.id === updated.id ? updated : s))
            );
          }
        } catch {
          // Ignore DB cleanup errors
        }
      }

      pushToast("Focus session ended.", "info");
      return true;
    },
    [profile.id, pushToast, recordStrictBypassAttempt, supabase]
  );

  const value = useMemo<WellbeingContextValue>(
    () => ({
      hasProAccess,
      loading,
      blockingRules,
      appLimits,
      focusSessions,
      usageLogs,
      strictLock,
      isStrictLocked,
      extensionConnected,
      nativeAppDetected,
      nativePermissions,
      nativeSelectedApps,
      dnsConfirmed,
      enforcementMode,
      isEnforcementVerified,
      notificationPermission,
      openPaywall,
      pingExtension,
      refreshNativeStatus,
      requestNativeUsageAccess,
      requestNativeOverlay,
      requestNativeAccessibility,
      requestNativeNotifications,
      openNativePermissionWizard,
      openNativeAppPicker,
      confirmDnsConfigured,
      requestShieldNotifications,
      toggleBlockingRule,
      toggleBlockingScope,
      updateBlockingSchedule,
      addCustomBlockingRule,
      saveAppLimit,
      logUsageCheckIn,
      startFocusSession,
      startTimedShieldSession,
      completeFocusSession,
      cancelFocusSession,
      recordStrictBypassAttempt,
      refreshWellbeing,
    }),
    [
      hasProAccess,
      loading,
      blockingRules,
      appLimits,
      focusSessions,
      usageLogs,
      strictLock,
      isStrictLocked,
      extensionConnected,
      nativeAppDetected,
      nativePermissions,
      nativeSelectedApps,
      dnsConfirmed,
      enforcementMode,
      isEnforcementVerified,
      notificationPermission,
      openPaywall,
      pingExtension,
      refreshNativeStatus,
      requestNativeUsageAccess,
      requestNativeOverlay,
      requestNativeAccessibility,
      requestNativeNotifications,
      openNativePermissionWizard,
      openNativeAppPicker,
      confirmDnsConfigured,
      requestShieldNotifications,
      toggleBlockingRule,
      toggleBlockingScope,
      updateBlockingSchedule,
      addCustomBlockingRule,
      saveAppLimit,
      logUsageCheckIn,
      startFocusSession,
      startTimedShieldSession,
      completeFocusSession,
      cancelFocusSession,
      recordStrictBypassAttempt,
      refreshWellbeing,
    ]
  );

  return (
    <WellbeingContext.Provider value={value}>
      {children}
      <ProPaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        highlightedFeature={paywallFeature}
      />
    </WellbeingContext.Provider>
  );
}

export function useWellbeing() {
  const ctx = useContext(WellbeingContext);
  if (!ctx) {
    throw new Error("useWellbeing must be used inside WellbeingProvider");
  }
  return ctx;
}
