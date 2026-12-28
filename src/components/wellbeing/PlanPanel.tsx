"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Crown, RefreshCw, Shield } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { FREE_RECURRING_BOUNDARY_LIMIT } from "@/lib/plans";

const BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold disabled:opacity-60";
const PLAIN =
  "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]";

/** Your plan, inside the Subscription window of Settings. */
export function PlanPanel({ onLeave }: { onLeave: () => void }) {
  const { profile, settings, isPro, refreshProfile, pushToast } = useAurelia();
  const { openPaywall } = useWellbeing();
  const [restoring, setRestoring] = useState(false);
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const cancelPro = async () => {
    setCancelling(true);
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        pushToast(data.error ?? "Your renewal could not be cancelled.", "error");
        return;
      }
      await refreshProfile();
      setAsking(false);
      pushToast("Cancelled. You won't be charged again.");
    } catch {
      pushToast("There is no internet connection, so nothing was cancelled.", "error");
    } finally {
      setCancelling(false);
    }
  };

  const formattedRenewal = profile.stripe_current_period_end
    ? new Date(profile.stripe_current_period_end).toLocaleDateString(
        undefined,
        { month: "long", day: "numeric", year: "numeric" }
      )
    : null;
  const status = profile.stripe_subscription_status ?? "";
  const renews = ["active", "pending", "pausing"].includes(status);
  const period = !formattedRenewal
    ? null
    : status === "active"
      ? `It renews by itself on ${formattedRenewal}.`
      : status === "cancelling" || status === "cancelled"
        ? `You cancelled it. Pro stays on until ${formattedRenewal}, and you won't be charged again.`
        : status === "pausing"
          ? `You paused it in your UPI app. Pro stays on until ${formattedRenewal}. To keep it after that, start it again in your UPI app.`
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
          ? `You have your own assistant, feed blocking, Strict Mode, app limits, usage insights, every theme and the tasks spreadsheet.${period ? ` ${period}` : ""}`
          : `Calendar, tasks, reminders and up to ${FREE_RECURRING_BOUNDARY_LIMIT} daily boundaries stay free forever. Pro adds an assistant that does things for you, feed blocking, Strict Mode, app limits, usage insights, every theme and a spreadsheet of your tasks.`}
      </p>
      {status === "paused" && !isPro && (
        <p className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
          Your Pro payment is paused. Start it again in your UPI app, then press Restore
          Purchases.
        </p>
      )}
      {status === "pending" && (
        <p className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
          Your last payment didn&apos;t go through. Razorpay tries again over the next few
          days, and its email to you has a link for changing your card.
        </p>
      )}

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
      <button
        type="button"
        disabled={restoring}
        onClick={() => void handleRestore()}
        className={`${BUTTON} ${PLAIN}`}
      >
        <RefreshCw className={`h-4 w-4 ${restoring ? "animate-spin" : ""}`} />
        {restoring ? "Checking..." : "Restore Purchases"}
      </button>
      {renews &&
        (asking ? (
          <div className="space-y-3 rounded-2xl bg-[var(--bg-subtle)] p-4">
            <p className="text-sm leading-relaxed text-[var(--text-primary)]">
              {(status === "active" || status === "pausing") && formattedRenewal
                ? `Cancel Pro? It stays on until ${formattedRenewal}, and you won't be charged again.`
                : "Cancel Pro? It ends now, and you won't be charged again."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void cancelPro()}
                className="min-h-12 flex-1 rounded-full bg-[var(--danger)] px-5 text-sm font-bold text-[var(--bg-surface)] disabled:opacity-60"
              >
                {cancelling ? "Cancelling..." : "Yes, cancel Pro"}
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setAsking(false)}
                className={`min-h-12 flex-1 rounded-full px-5 text-sm font-bold ${PLAIN}`}
              >
                Keep Pro
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAsking(true)}
            className="min-h-12 w-full rounded-full px-5 text-sm font-bold text-[var(--text-secondary)] underline-offset-4 hover:underline"
          >
            Cancel Pro
          </button>
        ))}
    </div>
  );
}
