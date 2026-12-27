"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Crown, RefreshCw, Shield } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { FREE_RECURRING_BOUNDARY_LIMIT } from "@/lib/plans";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";
import { onDemand } from "@/lib/onDemand";

const ProPaywallModal = onDemand(
  async () => (await import("@/components/wellbeing/ProPaywallModal")).ProPaywallModal
);

export function PlanStatusCard() {
  const { profile, settings, isPro, refreshProfile, pushToast } = useAurelia();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);

  useEffect(() => {
    setIsNativeApp(getNativeBridge() !== null);
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "cancelled") {
      pushToast("Stripe checkout cancelled. No charge was made.", "info");
      window.history.replaceState({}, "", "/settings");
    }
  }, [pushToast]);

  const handleManageBilling = async () => {
    setOpeningPortal(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        pushToast(
          data.error ?? "Unable to open Stripe billing portal right now.",
          "error"
        );
        setOpeningPortal(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      pushToast("Unable to connect to Stripe billing portal.", "error");
      setOpeningPortal(false);
    }
  };

  const formattedRenewal = profile.stripe_current_period_end
    ? new Date(profile.stripe_current_period_end).toLocaleDateString(
        undefined,
        { month: "short", day: "numeric", year: "numeric" }
      )
    : null;

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const res = await fetch("/api/billing/restore", { method: "POST" });
      const data = (await res.json()) as { isPro?: boolean; error?: string };
      if (!res.ok) {
        pushToast(data.error ?? "Unable to check subscription.", "error");
        return;
      }
      const next = await refreshProfile();
      if (data.isPro || next?.plan === "pro") {
        pushToast("Subscription verified — Aurelia Pro is active.");
      } else {
        pushToast("Currently on Essential (Free) plan.", "info");
      }
    } catch {
      pushToast("Unable to verify subscription status right now.", "error");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <>
      <section className="surface-card accent-glow-ring flex flex-col justify-between gap-4 border-[var(--accent-primary)]/40 p-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
              <Crown className="h-3 w-3" />{" "}
              {isPro ? "Aurelia Pro Active" : "Essential (Free)"}
            </span>
            {isPro && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-secondary)]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-secondary)]">
                <CheckCircle2 className="h-3 w-3" /> Wellbeing Unlocked
              </span>
            )}
          </div>

          <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
            {isPro
              ? `${settings.app_title} Pro Subscription`
              : `Unlock ${settings.app_title} Pro & Digital Wellbeing`}
          </h2>

          <p className="max-w-xl text-xs leading-relaxed text-[var(--text-secondary)]">
            {isPro
              ? `Signed in as ${profile.email}. You have full access to Targeted Feed Blocking, Strict Mode focus sessions, App Limits, Usage Insights, Pro Themes, and Tasks CSV export.${formattedRenewal ? ` Current billing period ends ${formattedRenewal}.` : ""}`
              : `All core calendar, task, boundary (up to ${FREE_RECURRING_BOUNDARY_LIMIT} recurring), and reminder tools remain free forever. Upgrade to unlock Targeted Feed Blocking, Strict Mode, App Limits, Detailed Usage Insights, Pro Themes, and Tasks CSV export.`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={restoring}
            onClick={() => void handleRestore()}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${restoring ? "animate-spin" : ""}`}
            />
            {restoring ? "Checking..." : "Restore Purchases"}
          </button>

          {isPro && profile.stripe_customer_id && !isNativeApp && (
            <button
              type="button"
              disabled={openingPortal}
              onClick={() => void handleManageBilling()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60"
            >
              <CreditCard
                className={`h-3.5 w-3.5 ${openingPortal ? "animate-pulse" : ""}`}
              />
              {openingPortal ? "Opening Portal..." : "Manage Billing"}
            </button>
          )}

          {isPro ? (
            <Link
              href="/wellbeing"
              className="btn-bloom inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
            >
              <Shield className="h-3.5 w-3.5" /> Open Wellbeing Hub
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setPaywallOpen(true)}
              className="btn-bloom inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
            >
              <Crown className="h-3.5 w-3.5" /> Upgrade to Pro
            </button>
          )}
        </div>
      </section>

      <ProPaywallModal
        when={paywallOpen}
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
      />
    </>
  );
}
