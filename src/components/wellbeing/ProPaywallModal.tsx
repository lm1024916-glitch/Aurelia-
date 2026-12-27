"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CreditCard,
  Crown,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { setMainAssistant } from "@/components/assistant/useMainAssistant";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";
import { WELLBEING_PRO_FEATURES } from "@/lib/wellbeing/plans";
import type { WellbeingProFeatureKey } from "@/types/wellbeing";

interface ProPaywallModalProps {
  open: boolean;
  onClose: () => void;
  highlightedFeature?: WellbeingProFeatureKey | null;
}

export function ProPaywallModal({
  open,
  onClose,
  highlightedFeature = null,
}: ProPaywallModalProps) {
  const router = useRouter();
  const { profile, settings, refreshProfile, pushToast } = useAurelia();
  const [billingCycle, setBillingCycle] = useState<"annual" | "monthly">(
    "annual"
  );
  const [restoring, setRestoring] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [parentAgrees, setParentAgrees] = useState(false);
  const needsParent = profile.age_group === "teen";
  const [showSupportFallback, setShowSupportFallback] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  useEffect(() => {
    setIsNativeApp(getNativeBridge() !== null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const forAssistant = highlightedFeature === "assistant";
  /** Pro is on, so what they wanted opens. */
  const openWhatTheyWanted = () => {
    onClose();
    if (forAssistant) setMainAssistant(true);
    else router.push("/wellbeing");
  };

  const handleStripeCheckout = async () => {
    setCheckingOut(true);
    setRestoreMessage(null);
    setShowSupportFallback(false);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billingCycle, parentAgrees }),
      });
      const data = (await res.json()) as {
        url?: string;
        configured?: boolean;
        alreadyPro?: boolean;
        error?: string;
      };

      if (data.alreadyPro) {
        await refreshProfile();
        pushToast("Your account already has Aurelia Pro active!");
        setCheckingOut(false);
        openWhatTheyWanted();
        return;
      }

      if (!res.ok || !data.url) {
        if (res.status === 503 && data.configured === false) {
          setShowSupportFallback(true);
        }
        setRestoreMessage(
          data.error ?? "Unable to start Stripe checkout right now."
        );
        setCheckingOut(false);
        return;
      }

      window.location.assign(data.url);
    } catch {
      setRestoreMessage(
        "Could not connect to Stripe checkout. Please check your connection and try again."
      );
      setCheckingOut(false);
    }
  };

  const handleRestorePurchases = async () => {
    setRestoring(true);
    setRestoreMessage(null);
    try {
      const res = await fetch("/api/billing/restore", { method: "POST" });
      const data = (await res.json()) as {
        restored?: boolean;
        isPro?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setRestoreMessage(
          data.error ?? "Unable to check subscription status right now."
        );
        return;
      }

      const refreshed = await refreshProfile();
      if (data.isPro || refreshed?.plan === "pro") {
        pushToast(
          `Aurelia Pro unlocked! Opening your ${forAssistant ? "assistant" : "Wellbeing Space"}.`
        );
        openWhatTheyWanted();
      } else {
        setRestoreMessage(
          "No active Pro subscription found for this account yet."
        );
      }
    } catch {
      setRestoreMessage(
        "Could not reach subscription verification service. Please retry."
      );
    } finally {
      setRestoring(false);
    }
  };

  const mailtoSubject = encodeURIComponent(
    `${settings.app_title} Pro Wellbeing Upgrade (${billingCycle === "annual" ? "$79/yr" : "$9/mo"}) — ${profile.email}`
  );
  const mailtoBody = encodeURIComponent(
    `Hello ${settings.app_title} team,\n\nI would like to activate ${settings.app_title} Pro (${billingCycle}) for my account:\nEmail: ${profile.email}\n\nThank you!`
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${settings.app_title} Pro`}
            className="surface-card max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[var(--accent-primary)]/35 p-6 shadow-2xl sm:rounded-[28px] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                  <Crown className="h-3.5 w-3.5" /> {settings.app_title} Pro
                </span>
                <h2 className="font-editorial text-3xl text-[var(--text-primary)]">
                  {forAssistant ? (
                    <>
                      Meet your <span className="italic">assistant</span>
                    </>
                  ) : (
                    <>
                      Digital Wellbeing &amp;{" "}
                      <span className="italic">Deep Protection</span>
                    </>
                  )}
                </h2>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {forAssistant
                    ? "It does the work for you: say it or write it. The calendar, tasks, goals, reminders and the support assistant stay free."
                    : "Unlock every distraction shield while keeping your core calendar, tasks, goals, and reminders 100% free forever."}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close upgrade modal"
                className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Billing Cycle Switch */}
            <div className="mt-5 flex rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-1">
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  billingCycle === "annual"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Annual · $79/yr{" "}
                <span className="ml-1 rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] text-[var(--accent-primary)]">
                  Save 27%
                </span>
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  billingCycle === "monthly"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Monthly · $9/mo
              </button>
            </div>

            {/* Feature Checklist */}
            <div className="mt-5 space-y-2.5">
              {WELLBEING_PRO_FEATURES.map((feat) => {
                const isFocused = highlightedFeature === feat.key;
                return (
                  <div
                    key={feat.key}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 transition ${
                      isFocused
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/70"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                    }`}
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                      {isFocused ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {feat.title}
                        </p>
                        <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                          {feat.highlight}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {restoreMessage && (
              <p className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-3.5 py-2 text-xs text-[var(--text-secondary)]">
                {restoreMessage}
              </p>
            )}

            {/* Upgrade & Restore Actions */}
            <div className="mt-5 space-y-2.5">
              {isNativeApp ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Pro can&apos;t be bought in the Android app
                  </p>
                  <p className="mt-1">
                    If your account already has Pro, tap{" "}
                    <span className="font-medium text-[var(--text-primary)]">
                      Restore Purchases
                    </span>{" "}
                    below.
                  </p>
                </div>
              ) : (
                <>
                  {needsParent && (
                    <label className="flex items-start gap-3 rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={parentAgrees}
                        onChange={(e) => setParentAgrees(e.target.checked)}
                        className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--accent-primary)]"
                      />
                      My parent or guardian agrees to this payment and is paying
                      for it.
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={checkingOut || (needsParent && !parentAgrees)}
                    onClick={() => void handleStripeCheckout()}
                    className="btn-bloom flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-semibold text-[var(--accent-primary-ink)] disabled:opacity-70"
                  >
                    {checkingOut ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Opening Secure Stripe Checkout...
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4" />
                        Pay &amp; Subscribe with Stripe (
                        {billingCycle === "annual" ? "$79/yr" : "$9/mo"})
                      </>
                    )}
                  </button>

                  <p className="text-center text-sm leading-relaxed text-[var(--text-secondary)]">
                    Renews automatically at{" "}
                    {billingCycle === "annual" ? "$79 a year" : "$9 a month"}, plus
                    any tax, until you cancel in Settings. Paid through Stripe. See
                    the{" "}
                    <Link
                      href="/terms#billing"
                      target="_blank"
                      className="font-semibold text-[var(--accent-primary)] underline"
                    >
                      Terms
                    </Link>
                    .
                  </p>

                  {showSupportFallback && (
                    <a
                      href={`mailto:${settings.support_email}?subject=${mailtoSubject}&body=${mailtoBody}`}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Need help setting up billing? Email {settings.support_email}
                    </a>
                  )}
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => void handleRestorePurchases()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${restoring ? "animate-spin" : ""}`}
                  />
                  {restoring ? "Verifying Plan..." : "Restore Purchases"}
                </button>

                <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                  <Shield className="h-3 w-3" /> Account: {profile.email}
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
