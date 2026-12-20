"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import {
  buildCompanionExtensionConfig,
  buildContentBlockerFilterList,
} from "@/lib/wellbeing/blockingRules";

export function TargetedBlockingPanel() {
  const { pushToast } = useAurelia();
  const {
    hasProAccess,
    blockingRules,
    appLimits,
    strictLock,
    isStrictLocked,
    openPaywall,
    toggleBlockingRule,
    updateBlockingSchedule,
    addCustomBlockingRule,
  } = useWellbeing();

  const [setupOpen, setSetupOpen] = useState(false);
  const [addingCustom, setAddingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPattern, setCustomPattern] = useState("");
  const [customAllowed, setCustomAllowed] = useState(
    "Search, Direct Messages & Core Content"
  );
  const [copiedFilter, setCopiedFilter] = useState(false);

  const enabledCount = useMemo(
    () => blockingRules.filter((r) => r.is_enabled).length,
    [blockingRules]
  );

  const filterListText = useMemo(
    () => buildContentBlockerFilterList(blockingRules),
    [blockingRules]
  );

  const handleToggleRule = async (
    rule: (typeof blockingRules)[number]
  ) => {
    const ok = await toggleBlockingRule(rule);
    if (ok && !rule.is_enabled) {
      // Prompt opt-in browser/DNS enforcement kit ONLY when Pro user actively turns a shield ON
      setSetupOpen(true);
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
              Block addictive short-form feeds (Reels, Shorts, For You) while
              keeping Messages, Search, and standard videos open.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            Shield Setup ({enabledCount} active)
          </button>
        </div>
      </div>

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
        {blockingRules.map((rule) => (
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
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {rule.target_name}
                  </p>
                  <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                    {rule.target_pattern}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--accent-secondary)]">
                  Kept open: {rule.allowed_sections}
                </p>
              </div>

              <button
                type="button"
                disabled={hasProAccess && rule.is_enabled && isStrictLocked}
                onClick={() => void handleToggleRule(rule)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  !hasProAccess
                    ? "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    : rule.is_enabled
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                } disabled:opacity-55`}
              >
                {!hasProAccess ? (
                  <>
                    <Lock className="h-3 w-3" /> Unlock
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
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] focus:outline-none"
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
                    void updateBlockingSchedule(
                      rule,
                      rule.schedule_window,
                      e.target.checked
                    );
                  }}
                  className="accent-[var(--accent-primary)]"
                />
                Preserve core DMs/Search
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* On-Demand Browser / Mobile Enforcement Setup (Only shown when Pro user opens it) */}
      {setupOpen && hasProAccess && (
        <div className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-subtle)]/45 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Opt-In Browser &amp; Mobile Feed Enforcement Kit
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
            Web apps run safely inside a browser sandbox, so no OS permissions
            are forced. To actively redirect Reels &amp; Shorts feeds while
            keeping search &amp; messages open:
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                1. Desktop Browser (Chrome / Edge / Brave)
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Load the included{" "}
                <code className="rounded bg-[var(--bg-subtle)] px-1">
                  extensions/aurelia-shield
                </code>{" "}
                companion extension (needs optional site access only for YouTube
                &amp; Instagram feeds) and import your active rule JSON:
              </p>
              <button
                type="button"
                onClick={handleDownloadExtensionConfig}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
              >
                <Download className="h-3.5 w-3.5" /> Export Extension Rules JSON
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  2. Mobile Safari / Content Blocker Rules
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyFilter()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)]"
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
              <pre className="max-h-24 overflow-x-auto rounded-lg bg-[var(--bg-canvas)] p-2 text-[10px] text-[var(--text-secondary)]">
                {filterListText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
