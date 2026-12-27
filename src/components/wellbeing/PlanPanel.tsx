"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CreditCard, Crown, RefreshCw, Shield } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { FREE_RECURRING_BOUNDARY_LIMIT } from "@/lib/plans";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";

const BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold disabled:opacity-60";
const PLAIN =
  "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]";

/** Your plan, inside the Subscription window of Settings. */
export function PlanPanel({ onLeave }: { onLeave: () => void }) {
  const { profile, settings, isPro, refreshProfile, pushToast } = useAurelia();
  const { openPaywall } = useWellbeing();
  const [restoring, setRestoring] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [isNativeApp] = useState(() => getNativeBridge() !== null);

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
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
        <Crown className="h-5 w-5 text-[var(--accent-primary)]" />
        {isPro ? `${settings.app_title} Pro is on` : "You are on the free plan"}
      </p>
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
        {isPro
          ? `You have your own assistant, feed blocking, Strict Mode, app limits, usage insights, every theme and the tasks spreadsheet.${formattedRenewal ? ` This period ends on ${formattedRenewal}.` : ""}`
          : `Calendar, tasks, reminders and up to ${FREE_RECURRING_BOUNDARY_LIMIT} daily boundaries stay free forever. Pro adds an assistant that does things for you, feed blocking, Strict Mode, app limits, usage insights, every theme and a spreadsheet of your tasks.`}
      </p>

      {isPro ? (
        <Link href="/wellbeing" className={`btn-bloom ${BUTTON} bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]`}>
          <Shield className="h-4 w-4" /> Open Digital Wellbeing
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => {
            onLeave();
            openPaywall(null);
          }}
          className={`btn-bloom ${BUTTON} bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]`}
        >
          <Crown className="h-4 w-4" /> Upgrade to Pro
        </button>
      )}
      {isPro && profile.stripe_customer_id && !isNativeApp && (
        <button
          type="button"
          disabled={openingPortal}
          onClick={() => void handleManageBilling()}
          className={`${BUTTON} ${PLAIN}`}
        >
          <CreditCard className="h-4 w-4" />
          {openingPortal ? "Opening..." : "Manage Billing"}
        </button>
      )}
      <button
        type="button"
        disabled={restoring}
        onClick={() => void handleRestore()}
        className={`${BUTTON} ${PLAIN}`}
      >
        <RefreshCw className={`h-4 w-4 ${restoring ? "animate-spin" : ""}`} />
        {restoring ? "Checking..." : "Restore Purchases"}
      </button>
    </div>
  );
}
