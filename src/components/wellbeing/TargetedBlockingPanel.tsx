"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import {
  buildAndroidDnsHostnames,
  buildCompanionExtensionConfig,
  buildContentBlockerFilterList,
  resolveEffectiveBlockingPattern,
} from "@/lib/wellbeing/blockingRules";
import {
  ANDROID_APK_DOWNLOAD_URL,
  ANDROID_RELEASES_URL,
  isMobileClientUserAgent,
} from "@/lib/wellbeing/nativeBridge";
import type { WellbeingBlockingRule } from "@/types/wellbeing";

const SHIELD_DURATION_OPTIONS = [
  { minutes: 15, label: "15m" },
  { minutes: 30, label: "30m" },
  { minutes: 60, label: "1h" },
  { minutes: 120, label: "2h" },
  { minutes: 240, label: "4h" },
  { minutes: 0, label: "Manual" },
];

function formatRemainingCountdown(endsAtMs: number, nowMs: number): string {
  const totalSec = Math.max(0, Math.floor((endsAtMs - nowMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function TargetedBlockingPanel() {
  const { profile, pushToast, notifyTaskEvent } = useAurelia();
  const {
    hasProAccess,
    blockingRules,
    appLimits,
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
    startTimedShieldSession,
  } = useWellbeing();

  const [setupOpen, setSetupOpen] = useState(false);
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPattern, setCustomPattern] = useState("");
  const [customAllowed, setCustomAllowed] = useState(
    "Search, Direct Messages & Core Content"
  );
  const [copiedFilter, setCopiedFilter] = useState(false);
  const [copiedDns, setCopiedDns] = useState(false);
  const [isMobileClient, setIsMobileClient] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [promptRule, setPromptRule] = useState<WellbeingBlockingRule | null>(
    null
  );
  const [promptLockAllOnly, setPromptLockAllOnly] = useState(false);
  const [selectedFeedOnly, setSelectedFeedOnly] = useState(true);
  const [selectedDurationMinutes, setSelectedDurationMinutes] = useState(30);
  const [selectedStrictMode, setSelectedStrictMode] = useState(true);
  const [activatingShield, setActivatingShield] = useState(false);

  useEffect(() => {
    setIsMobileClient(isMobileClientUserAgent());
  }, []);

  useEffect(() => {
    if (!isStrictLocked) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isStrictLocked]);

  const enabledRules = useMemo(
    () => blockingRules.filter((r) => r.is_enabled),
    [blockingRules]
  );
  const enabledCount = enabledRules.length;

  const filterListText = useMemo(
    () => buildContentBlockerFilterList(blockingRules),
    [blockingRules]
  );

  const androidDnsHostnames = useMemo(() => {
    const enabled = buildAndroidDnsHostnames(blockingRules);
    if (enabled.length > 0) return enabled;
    return ["instagram.com", "youtube.com", "tiktok.com"];
  }, [blockingRules]);

  const strictRemaining = useMemo(() => {
    if (!strictLock || !isStrictLocked) return null;
    return formatRemainingCountdown(strictLock.endsAtMs, nowMs);
  }, [isStrictLocked, nowMs, strictLock]);

  const modalOpen = Boolean(promptRule || promptLockAllOnly);

  const openActivationModalForRule = (rule: WellbeingBlockingRule) => {
    refreshNativeStatus();
    if (!nativeAppDetected) {
      pingExtension();
    }
    setPromptRule(rule);
    setPromptLockAllOnly(false);
    setSelectedFeedOnly(rule.allow_core_features);
    setSelectedDurationMinutes(30);
    setSelectedStrictMode(true);
  };

  const openTimedLockModalForActive = () => {
    if (!hasProAccess) {
      openPaywall("strict_mode");
      return;
    }
    refreshNativeStatus();
    if (!nativeAppDetected) {
      pingExtension();
    }
    setPromptRule(null);
    setPromptLockAllOnly(true);
    setSelectedDurationMinutes(30);
    setSelectedStrictMode(true);
  };

  const closePromptModal = () => {
    if (activatingShield) return;
    setPromptRule(null);
    setPromptLockAllOnly(false);
  };

  const handleRuleButtonClick = async (rule: WellbeingBlockingRule) => {
    if (!hasProAccess) {
      openPaywall("targeted_blocking");
      return;
    }

    if (rule.is_enabled) {
      if (isStrictLocked) {
        pushToast(
          `Shield Lock active (${strictRemaining ?? "running"}) — cannot unlock until session finishes.`,
          "error"
        );
        return;
      }
      const ok = await toggleBlockingRule(rule);
      if (ok) {
        notifyTaskEvent({
          kind: "complete",
          title: `Shield Paused · ${rule.target_name}`,
          message: "You manually unlocked this distraction shield.",
          tag: `aurelia-shield-off-${rule.target_key}`,
        });
      }
      return;
    }

    openActivationModalForRule(rule);
  };

  const handleConfirmShieldActivation = async () => {
    if (!isEnforcementVerified) {
      pushToast(
        nativeAppDetected
          ? "Grant all required Android permissions below first so your phone actually locks the app."
          : "Verify your Android App, Desktop Extension, or Private DNS first before starting a lock.",
        "error"
      );
      return;
    }

    setActivatingShield(true);
    try {
      const targetNames = enabledRules.map((r) => r.target_name);

      if (promptRule) {
        const enabledOk = promptRule.is_enabled
          ? true
          : await toggleBlockingRule(promptRule);
        if (!enabledOk) return;

        if (selectedFeedOnly !== promptRule.allow_core_features) {
          await toggleBlockingScope(
            { ...promptRule, is_enabled: true },
            selectedFeedOnly
          );
        }

        if (!targetNames.includes(promptRule.target_name)) {
          targetNames.push(promptRule.target_name);
        }
      }

      if (selectedDurationMinutes > 0 && !isStrictLocked) {
        await startTimedShieldSession({
          durationMinutes: selectedDurationMinutes,
          strictMode: selectedStrictMode,
          targetNames,
        });
      } else {
        notifyTaskEvent({
          kind: "start",
          title: promptRule
            ? `Shield Active · ${promptRule.target_name}`
            : "Distraction Shields Active",
          message:
            selectedDurationMinutes > 0
              ? `Protected with active shield session (${selectedDurationMinutes}m).`
              : "Shield remains active until you return to Aurelia and unlock it.",
          tag: "aurelia-shield-active",
        });
      }

      setPromptRule(null);
      setPromptLockAllOnly(false);
    } finally {
      setActivatingShield(false);
    }
  };

  const handleCopyFilter = async () => {
    try {
      await navigator.clipboard.writeText(filterListText);
      setCopiedFilter(true);
      pushToast("Copied content-blocker filter rules");
      setTimeout(() => setCopiedFilter(false), 2000);
    } catch {
      pushToast("Select and copy the rules below manually.", "info");
    }
  };

  const handleCopyDnsHostnames = async () => {
    try {
      await navigator.clipboard.writeText(androidDnsHostnames.join("\n"));
      setCopiedDns(true);
      pushToast("Copied blocked domains for Private DNS");
      setTimeout(() => setCopiedDns(false), 2000);
    } catch {
      pushToast("Copy the domains manually from below.", "info");
    }
  };

  const handleDownloadExtensionConfig = () => {
    const json = buildCompanionExtensionConfig(
      blockingRules,
      appLimits,
      strictLock
    );
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aurelia-shield-rules.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast("Exported Aurelia Companion Shield JSON");
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await addCustomBlockingRule({
      target_name: customName,
      target_pattern: customPattern,
      allowed_sections: customAllowed,
    });
    if (ok) {
      setCustomName("");
      setCustomPattern("");
      setAddingCustom(false);
    }
  };

  const enforcementBadgeLabel =
    enforcementMode === "android_native_ready"
      ? "Phone Shield Armed"
      : enforcementMode === "android_native_needs_permission"
      ? "Grant Phone Permissions"
      : enforcementMode === "extension_connected"
      ? "Browser Extension Linked"
      : enforcementMode === "dns_verified"
      ? "Private DNS Verified"
      : "Device Setup Needed";

  return (
    <section className="surface-card space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Shield className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Targeted Feed &amp; App Blocking
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                {!hasProAccess && <Lock className="h-2.5 w-2.5" />} Pro
              </span>
              {hasProAccess && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    isEnforcementVerified
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {enforcementBadgeLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Pause Instagram, Reels, Shorts, or any selected phone app with OS
              permission verification and unbreakable timed locks.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasProAccess && nativeAppDetected && (
            <button
              type="button"
              onClick={openNativeAppPicker}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition hover:opacity-90"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Pick Phone Apps ({nativeSelectedApps.length})
            </button>
          )}

          {hasProAccess && enabledCount > 0 && !isStrictLocked && (
            <button
              type="button"
              onClick={openTimedLockModalForActive}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)] transition hover:opacity-95"
            >
              <Lock className="h-3.5 w-3.5" /> Lock Active ({enabledCount})
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!hasProAccess) {
                openPaywall("targeted_blocking");
                return;
              }
              setAddingCustom((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Target
          </button>

          <button
            type="button"
            onClick={() => {
              if (!hasProAccess) {
                openPaywall("targeted_blocking");
                return;
              }
              setSetupOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Permissions &amp; Setup
          </button>
        </div>
      </div>

      {/* Real Device Enforcement Banner (Never shows a fake "Active" lock when unverified!) */}
      {hasProAccess && !isEnforcementVerified && (
        <div className="space-y-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-semibold text-[var(--text-primary)]">
                  {nativeAppDetected
                    ? "Android Phone Permissions Needed Before App Locking Works"
                    : "Browser Sandbox Notice: Install Aurelia Android App to Actually Pause Instagram"}
                </p>
                <p className="leading-relaxed text-[var(--text-secondary)]">
                  {nativeAppDetected
                    ? "To pause Instagram or Reels on your phone and prevent bypassing your timer, grant Usage Access, Display Over Other Apps, and Aurelia Shield Accessibility Service."
                    : "Web browsers cannot pause standalone native apps like Instagram on your phone. To truly block Instagram until the timer finishes, install the Aurelia Android App (.apk), configure Android Private DNS, or link the Desktop Chrome Extension."}
                </p>
              </div>
            </div>

            {nativeAppDetected ? (
              <button
                type="button"
                onClick={openNativePermissionWizard}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Grant Phone Permissions
              </button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <a
                  href={ANDROID_APK_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
                >
                  <Smartphone className="h-3.5 w-3.5" /> Download Android APK
                </a>
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <Globe className="h-3.5 w-3.5" /> Setup Extension / DNS
                </button>
              </div>
            )}
          </div>

          {nativeAppDetected && (
            <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
              <button
                type="button"
                onClick={requestNativeUsageAccess}
                className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[11px]"
              >
                <span className="font-medium text-[var(--text-primary)]">
                  Usage Access
                </span>
                <span
                  className={
                    nativePermissions.usageAccess
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-[var(--accent-primary)]"
                  }
                >
                  {nativePermissions.usageAccess ? "On" : "Allow"}
                </span>
              </button>

              <button
                type="button"
                onClick={requestNativeOverlay}
                className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[11px]"
              >
                <span className="font-medium text-[var(--text-primary)]">
                  Overlay
                </span>
                <span
                  className={
                    nativePermissions.overlay
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-[var(--accent-primary)]"
                  }
                >
                  {nativePermissions.overlay ? "On" : "Allow"}
                </span>
              </button>

              <button
                type="button"
                onClick={requestNativeAccessibility}
                className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[11px]"
              >
                <span className="font-medium text-[var(--text-primary)]">
                  Accessibility
                </span>
                <span
                  className={
                    nativePermissions.accessibility
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-[var(--accent-primary)]"
                  }
                >
                  {nativePermissions.accessibility ? "On" : "Enable"}
                </span>
              </button>

              <button
                type="button"
                onClick={requestNativeNotifications}
                className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[11px]"
              >
                <span className="font-medium text-[var(--text-primary)]">
                  Notifications
                </span>
                <span
                  className={
                    nativePermissions.notifications
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-[var(--accent-primary)]"
                  }
                >
                  {nativePermissions.notifications ? "On" : "Allow"}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selected Native Phone Apps Strip */}
      {hasProAccess && nativeAppDetected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Smartphone className="h-4 w-4 text-[var(--accent-primary)]" />
            <span className="font-semibold text-[var(--text-primary)]">
              Selected Phone Apps:
            </span>
            {nativeSelectedApps.length > 0 ? (
              nativeSelectedApps.map((app) => (
                <span
                  key={app.packageName}
                  className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]"
                >
                  {app.label} ({app.feedOnly ? "Reels/Shorts" : "Full Pause"})
                </span>
              ))
            ) : (
              <span className="text-[var(--text-secondary)]">
                None chosen yet — tap &ldquo;Pick Phone Apps&rdquo; to select
                Instagram or any installed app.
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={isStrictLocked}
            onClick={openNativeAppPicker}
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
          >
            Choose Installed Apps
          </button>
        </div>
      )}

      {/* Live Shield Lock Status Banner */}
      {hasProAccess && isEnforcementVerified && (isStrictLocked || enabledCount > 0) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
            isStrictLocked
              ? "border-[var(--accent-primary)]/45 bg-[var(--accent-soft)]/70"
              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isStrictLocked ? (
              <Lock className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            ) : (
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
            )}
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                {isStrictLocked
                  ? `Timed Shield Lock Active · ${strictRemaining} remaining`
                  : `${enabledCount} Shield${enabledCount === 1 ? "" : "s"} Active Until You Unlock`}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isStrictLocked
                  ? `Enforced via ${enforcementBadgeLabel} until ${new Date(
                      strictLock!.endsAtMs
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}.`
                  : `Protected via ${enforcementBadgeLabel}. Tap Lock Active to enforce a fixed timer.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission !== "granted" && (
              <button
                type="button"
                onClick={() => void requestShieldNotifications()}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <Bell className="h-3 w-3 text-[var(--accent-primary)]" />
                Allow Notifications
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add Custom Rule Drawer */}
      {addingCustom && hasProAccess && (
        <form
          onSubmit={(e) => void handleCreateCustom(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-subtle)]/40 p-4 sm:grid-cols-3"
        >
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Feed name (e.g. Facebook Reels)"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <input
            type="text"
            value={customPattern}
            onChange={(e) => setCustomPattern(e.target.value)}
            placeholder="URL path (e.g. facebook.com/reel/*)"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={customAllowed}
              onChange={(e) => setCustomAllowed(e.target.value)}
              placeholder="Kept accessible..."
              className="min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Targeted Feed Rules Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {blockingRules.map((rule) => {
          const effectivePattern = resolveEffectiveBlockingPattern(rule);
          const lockedEnabled = hasProAccess && rule.is_enabled && isStrictLocked;
          return (
            <div
              key={rule.target_key}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                rule.is_enabled
                  ? "border-[var(--accent-primary)]/45 bg-[var(--accent-soft)]/45"
                  : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {rule.target_name}
                    </p>
                    <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                      {effectivePattern}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--accent-secondary)]">
                    {rule.allow_core_features
                      ? `Feed-Only · Kept open: ${rule.allowed_sections}`
                      : "Full App / Site Pause · Entire app locked"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleRuleButtonClick(rule)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    !hasProAccess
                      ? "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      : lockedEnabled
                      ? "bg-[var(--accent-primary)]/85 text-[var(--accent-primary-ink)]"
                      : rule.is_enabled
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {!hasProAccess ? (
                    <>
                      <Lock className="h-3 w-3" /> Unlock
                    </>
                  ) : lockedEnabled ? (
                    <>
                      <Lock className="h-3 w-3" /> Locked
                    </>
                  ) : rule.is_enabled ? (
                    <>
                      <Check className="h-3 w-3" /> Shield On
                    </>
                  ) : (
                    "Enable Shield"
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5 text-[11px] text-[var(--text-secondary)]">
                <label className="flex items-center gap-1.5">
                  <span>Schedule:</span>
                  <select
                    aria-label={`Schedule for ${rule.target_name}`}
                    value={rule.schedule_window}
                    disabled={hasProAccess && isStrictLocked}
                    onChange={(e) => {
                      if (!hasProAccess) {
                        openPaywall("targeted_blocking");
                        return;
                      }
                      void updateBlockingSchedule(
                        rule,
                        e.target.value,
                        rule.allow_core_features
                      );
                    }}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] focus:outline-none disabled:opacity-60"
                  >
                    <option value="All day">All day</option>
                    <option value="09:00 - 18:00">Work hours (9–6)</option>
                    <option value="09:00 - 22:00">Waking day (9–10)</option>
                    <option value="21:00 - 08:00">Evening wind-down</option>
                  </select>
                </label>

                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={rule.allow_core_features}
                    disabled={hasProAccess && isStrictLocked}
                    onChange={(e) => {
                      if (!hasProAccess) {
                        openPaywall("targeted_blocking");
                        return;
                      }
                      void toggleBlockingScope(rule, e.target.checked);
                    }}
                    className="accent-[var(--accent-primary)]"
                  />
                  Feed-only (keep DMs/Search)
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {/* Real Cross-Device Enforcement Setup */}
      {setupOpen && hasProAccess && (
        <div className="space-y-4 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-subtle)]/45 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Device Permissions &amp; Blocker Connections
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSetupOpen(false)}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Close enforcement setup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {/* 1. Aurelia Native Android App */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Smartphone className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    1. Android App (Real App Lock)
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      nativePermissions.allGranted
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {nativePermissions.allGranted
                      ? "Permissions On"
                      : nativeAppDetected
                      ? "Grant Perms"
                      : "Install APK"}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  Install the official Aurelia Android APK to grant Usage Access,
                  Display Over Apps &amp; Accessibility Service and actually pause
                  Instagram or any phone app.
                </p>
              </div>
              {nativeAppDetected ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openNativePermissionWizard}
                    className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-ink)]"
                  >
                    Permission Wizard
                  </button>
                  <button
                    type="button"
                    onClick={openNativeAppPicker}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    Pick Apps
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <a
                    href={ANDROID_APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-ink)]"
                  >
                    <Download className="h-3 w-3" /> Download APK
                  </a>
                  <a
                    href={ANDROID_RELEASES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <ExternalLink className="h-3 w-3" /> Releases
                  </a>
                </div>
              )}
            </div>

            {/* 2. Desktop Chrome/Edge Companion */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    2. Desktop Browser Extension
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      extensionConnected
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {extensionConnected ? "Live Synced" : "Not Detected"}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  Load{" "}
                  <code className="rounded bg-[var(--bg-subtle)] px-1">
                    extensions/aurelia-shield
                  </code>{" "}
                  in Chrome / Edge to enforce blocking on desktop web tabs.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={pingExtension}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <RefreshCw className="h-3 w-3" /> Check Extension
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExtensionConfig}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)]"
                >
                  <Download className="h-3 w-3" /> Export JSON
                </button>
              </div>
            </div>

            {/* 3. Android Private DNS / Content Blocker */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    3. Private DNS / AdGuard Fallback
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyDnsHostnames()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2 py-1 text-[10px] font-medium text-[var(--text-primary)]"
                  >
                    {copiedDns ? (
                      <>
                        <Check className="h-3 w-3 text-[var(--accent-secondary)]" />{" "}
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy Domains
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-16 overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-2 text-[10px] text-[var(--text-secondary)]">
                  {androidDnsHostnames.join("\n")}
                </pre>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={dnsConfirmed}
                    onChange={(e) => confirmDnsConfigured(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  Private DNS / Blocker Active
                </label>
                <button
                  type="button"
                  onClick={() => void handleCopyFilter()}
                  className="text-[10px] font-semibold text-[var(--accent-primary)] underline"
                >
                  {copiedFilter ? "Copied!" : "Filter List"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Permission & Timed Shield Activation Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={closePromptModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="surface-card max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-[28px] border border-[var(--accent-primary)]/35 p-6 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  <ShieldAlert className="h-3 w-3" /> Permissions &amp; Real Lock Gate
                </span>
                <h3 className="font-editorial mt-1.5 text-2xl text-[var(--text-primary)]">
                  {promptRule
                    ? `Pause ${promptRule.target_name}`
                    : `Lock ${enabledCount} Active Shields`}
                </h3>
              </div>
              <button
                type="button"
                onClick={closePromptModal}
                aria-label="Close shield setup"
                className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Step 1: Verified Blocker & Phone Permission Check */}
            <div
              className={`space-y-2.5 rounded-2xl border p-3.5 text-xs ${
                isEnforcementVerified
                  ? "border-emerald-500/35 bg-emerald-500/10"
                  : "border-amber-500/40 bg-amber-500/10"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[var(--text-primary)]">
                  1. Real Device Access &amp; Permission Verification
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    isEnforcementVerified
                      ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                  }`}
                >
                  {isEnforcementVerified ? "Verified Ready" : "Action Needed"}
                </span>
              </div>

              {nativeAppDetected ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Grant Android permissions so Aurelia can detect and pause
                    Instagram or selected phone apps:
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={requestNativeUsageAccess}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px]"
                    >
                      <span>Usage Access</span>
                      <strong
                        className={
                          nativePermissions.usageAccess
                            ? "text-emerald-600"
                            : "text-[var(--accent-primary)]"
                        }
                      >
                        {nativePermissions.usageAccess ? "Granted" : "Grant"}
                      </strong>
                    </button>
                    <button
                      type="button"
                      onClick={requestNativeOverlay}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px]"
                    >
                      <span>Overlay</span>
                      <strong
                        className={
                          nativePermissions.overlay
                            ? "text-emerald-600"
                            : "text-[var(--accent-primary)]"
                        }
                      >
                        {nativePermissions.overlay ? "Granted" : "Grant"}
                      </strong>
                    </button>
                    <button
                      type="button"
                      onClick={requestNativeAccessibility}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-[11px]"
                    >
                      <span>Shield Service</span>
                      <strong
                        className={
                          nativePermissions.accessibility
                            ? "text-emerald-600"
                            : "text-[var(--accent-primary)]"
                        }
                      >
                        {nativePermissions.accessibility ? "On" : "Enable"}
                      </strong>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={openNativeAppPicker}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)]"
                    >
                      <Smartphone className="h-3 w-3 text-[var(--accent-primary)]" />
                      Pick Installed Phone Apps ({nativeSelectedApps.length})
                    </button>
                    <button
                      type="button"
                      onClick={refreshNativeStatus}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      <RefreshCw className="h-3 w-3" /> Recheck
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-[11px]">
                  <p className="leading-relaxed text-[var(--text-secondary)]">
                    Aurelia locks apps for real—never just for show. Connect one
                    real blocker on this device to unlock activation:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={ANDROID_APK_DOWNLOAD_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 font-semibold text-[var(--accent-primary-ink)]"
                    >
                      <Download className="h-3 w-3" />
                      {isMobileClient ? "Install Aurelia Android APK" : "Get Android APK"}
                    </a>
                    <button
                      type="button"
                      onClick={pingExtension}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      {extensionConnected ? "Extension Connected" : "Check Extension"}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={dnsConfirmed}
                        onChange={(e) => confirmDnsConfigured(e.target.checked)}
                        className="accent-[var(--accent-primary)]"
                      />
                      I applied Private DNS / Mobile Blocker domains
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleCopyDnsHostnames()}
                      className="font-semibold text-[var(--accent-primary)] underline"
                    >
                      {copiedDns ? "Copied Domains" : "Copy Domains"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Notification Permission */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[var(--accent-primary)]" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      2. Notification &amp; Timer Chimes
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {notificationPermission === "granted" &&
                      profile.notifications_enabled
                        ? "Granted — Aurelia notifies when shield locks or unlocks."
                        : "Allow alerts so timer completion sounds play."}
                    </p>
                  </div>
                </div>

                {notificationPermission !== "granted" ||
                !profile.notifications_enabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (nativeAppDetected) {
                        requestNativeNotifications();
                      }
                      void requestShieldNotifications();
                    }}
                    className="rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
                  >
                    Allow Alerts
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <Check className="h-3 w-3" /> Enabled
                  </span>
                )}
              </div>
            </div>

            {/* Step 3: Blocking Scope */}
            {promptRule && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  3. Pause Scope
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedFeedOnly(true)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      selectedFeedOnly
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/70"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Feed-Only (Reels / Shorts)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Blocks short-form feed while keeping DMs and Search open.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedFeedOnly(false)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      !selectedFeedOnly
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/70"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Full App Pause
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Locks opening the entire app until timer ends.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Timed Lock Duration */}
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {promptRule ? "4. Lock Duration" : "3. Lock Duration"}
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {SHIELD_DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSelectedDurationMinutes(opt.minutes)}
                    className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                      selectedDurationMinutes === opt.minutes
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {selectedDurationMinutes > 0 && (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={selectedStrictMode}
                    onChange={(e) => setSelectedStrictMode(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-primary)]"
                  />
                  <span>
                    <strong className="text-[var(--text-primary)]">
                      Strict Shield Lock
                    </strong>
                    <span className="block text-[11px] text-[var(--text-secondary)]">
                      Prevents pausing or unlocking inside Aurelia or the paused
                      phone app until countdown reaches 00:00.
                    </span>
                  </span>
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={closePromptModal}
                className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={activatingShield || !isEnforcementVerified}
                onClick={() => void handleConfirmShieldActivation()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {!isEnforcementVerified
                  ? "Verify Device Above First"
                  : activatingShield
                  ? "Activating..."
                  : selectedDurationMinutes > 0
                  ? `Activate & Lock (${selectedDurationMinutes}m)`
                  : "Activate Until Unlocked"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
