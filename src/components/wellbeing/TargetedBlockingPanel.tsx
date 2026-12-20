"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  Clock,
  Copy,
  Download,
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
    notificationPermission,
    openPaywall,
    pingExtension,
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
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Activation / Timed Shield Lock modal state
  const [promptRule, setPromptRule] = useState<WellbeingBlockingRule | null>(
    null
  );
  const [promptLockAllOnly, setPromptLockAllOnly] = useState(false);
  const [selectedFeedOnly, setSelectedFeedOnly] = useState(true);
  const [selectedDurationMinutes, setSelectedDurationMinutes] = useState(30);
  const [selectedStrictMode, setSelectedStrictMode] = useState(true);
  const [activatingShield, setActivatingShield] = useState(false);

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

  const androidDnsHostnames = useMemo(
    () => buildAndroidDnsHostnames(blockingRules),
    [blockingRules]
  );

  const strictRemaining = useMemo(() => {
    if (!strictLock || !isStrictLocked) return null;
    return formatRemainingCountdown(strictLock.endsAtMs, nowMs);
  }, [isStrictLocked, nowMs, strictLock]);

  const modalOpen = Boolean(promptRule || promptLockAllOnly);

  const openActivationModalForRule = (rule: WellbeingBlockingRule) => {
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

    // Enabling a new shield asks upfront for notifications, scope & lock duration
    openActivationModalForRule(rule);
  };

  const handleConfirmShieldActivation = async () => {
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

      setSetupOpen(true);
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
    if (androidDnsHostnames.length === 0) {
      pushToast("Enable at least one shield rule first.", "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(androidDnsHostnames.join("\n"));
      setCopiedDns(true);
      pushToast("Copied domains for Android Private DNS blocklist");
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

  return (
    <section className="surface-card space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Shield className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Targeted Feed Blocking
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                {!hasProAccess && <Lock className="h-2.5 w-2.5" />} Pro
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Block short-form feeds (Reels, Shorts, For You) or entire platforms
              with timed Strict Lock and live cross-browser sync.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            <Plus className="h-3.5 w-3.5" /> Add Feed Target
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition hover:opacity-90"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Enforcement ({enabledCount} active)
          </button>
        </div>
      </div>

      {/* Live Shield Lock Status Banner */}
      {hasProAccess && (isStrictLocked || enabledCount > 0) && (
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
                  ? `Rules stay locked against edits or disabling until ${new Date(
                      strictLock!.endsAtMs
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}.`
                  : "Lock shields for a set timer or pair with Extension / Android Private DNS below."}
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
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                extensionConnected
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              <Globe className="h-3 w-3" />
              {extensionConnected
                ? "Extension Synced"
                : "Browser Bridge Ready"}
            </span>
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
                      : "Full Site / App Shield · Entire domain blocked"}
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
                Real Device Enforcement &amp; Permissions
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

          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Browsers run websites inside a security sandbox, so a web tab alone
            cannot force-close another native app without OS-level setup. Connect
            the tools below for actual page and app blocking:
          </p>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {/* Desktop Chrome/Edge Companion */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    1. Desktop Browser Shield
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
                  in Chrome / Edge / Brave. It syncs directly with Aurelia,
                  blocks Reels/Shorts or entire sites, and respects your Strict
                  Lock timer.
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
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-ink)]"
                >
                  <Download className="h-3 w-3" /> Export JSON
                </button>
              </div>
            </div>

            {/* Android Native App Blocking */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Smartphone className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    2. Android Native App Block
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
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  To block the standalone Instagram/YouTube Android app OS-wide
                  outside the browser, paste these domains into{" "}
                  <strong>NextDNS / Control D</strong> and enable it under{" "}
                  <em>Settings → Network → Private DNS</em>:
                </p>
              </div>
              <pre className="max-h-20 overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-2 text-[10px] text-[var(--text-secondary)]">
                {androidDnsHostnames.length > 0
                  ? androidDnsHostnames.join("\n")
                  : "Enable a shield rule above to list domains."}
              </pre>
            </div>

            {/* Content Blocker Rules */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    3. Mobile Browser Filter List
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyFilter()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2 py-1 text-[10px] font-medium text-[var(--text-primary)]"
                  >
                    {copiedFilter ? (
                      <>
                        <Check className="h-3 w-3 text-[var(--accent-secondary)]" />{" "}
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy Rules
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  For AdGuard (Android/iOS), uBlock Origin, or Safari Content
                  Blockers:
                </p>
              </div>
              <pre className="max-h-20 overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-2 text-[10px] text-[var(--text-secondary)]">
                {filterListText}
              </pre>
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
                  <ShieldAlert className="h-3 w-3" /> Shield Permissions &amp; Lock
                </span>
                <h3 className="font-editorial mt-1.5 text-2xl text-[var(--text-primary)]">
                  {promptRule
                    ? `Activate ${promptRule.target_name}`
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

            {/* 1. Notification Permission Step */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[var(--accent-primary)]" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      1. Notification &amp; Alert Permission
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {notificationPermission === "granted" &&
                      profile.notifications_enabled
                        ? "Granted — Aurelia will chime & notify when lock completes."
                        : notificationPermission === "denied"
                        ? "Browser notifications blocked — enable in site settings if wanted."
                        : "Grant alert permission so Aurelia notifies when shield locks or unlocks."}
                    </p>
                  </div>
                </div>

                {notificationPermission !== "granted" ||
                !profile.notifications_enabled ? (
                  <button
                    type="button"
                    onClick={() => void requestShieldNotifications()}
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

            {/* 2. Feed-Only vs Full Platform Scope */}
            {promptRule && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  2. What should be blocked?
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
                      Blocks {promptRule.target_pattern} while keeping DMs and
                      search open.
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
                      Full Site / App Domain
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      Blocks the entire platform during this lock session.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* 3. Timed Lock Duration */}
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                {promptRule ? "3. Lock Duration" : "2. Lock Duration"}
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
                      Cannot turn off, pause, or reduce shields inside Aurelia
                      or the Chrome extension until the timer hits zero.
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
                disabled={activatingShield}
                onClick={() => void handleConfirmShieldActivation()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {activatingShield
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
