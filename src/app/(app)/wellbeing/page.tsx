"use client";

import React from "react";
import Link from "next/link";
import { Crown, Lock, RefreshCw, Shield } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { FocusTimerProPanel } from "@/components/wellbeing/FocusTimerProPanel";
import { TargetedBlockingPanel } from "@/components/wellbeing/TargetedBlockingPanel";
import { AppLimitsPanel } from "@/components/wellbeing/AppLimitsPanel";
import { UsageInsightsDashboard } from "@/components/wellbeing/UsageInsightsDashboard";

function WellbeingHubContent() {
  const { settings, refreshProfile, pushToast } = useAurelia();
  const { hasProAccess, openPaywall } = useWellbeing();
  const [restoring, setRestoring] = React.useState(false);
  const handledSessionRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get("checkout");
    const sessionId = params.get("session_id");

    if (checkout !== "success" || !sessionId) return;
    if (handledSessionRef.current === sessionId) return;
    handledSessionRef.current = sessionId;

    const confirmSession = async () => {
      setRestoring(true);
      try {
        const res = await fetch("/api/billing/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const data = (await res.json()) as {
          isPro?: boolean;
          error?: string;
        };
        const refreshed = await refreshProfile();
        if (data.isPro || refreshed?.plan === "pro") {
          pushToast("Payment confirmed — Aurelia Pro unlocked!");
        } else {
          pushToast(
            data.error ?? "Checkout completed — verifying subscription status.",
            "info"
          );
        }
      } catch {
        pushToast(
          "Payment succeeded — tap Restore Purchases if Pro takes a moment to appear.",
          "info"
        );
      } finally {
        setRestoring(false);
        window.history.replaceState({}, "", "/wellbeing");
      }
    };

    void confirmSession();
  }, [pushToast, refreshProfile]);

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const res = await fetch("/api/billing/restore", { method: "POST" });
      const data = (await res.json()) as { isPro?: boolean; error?: string };
      const refreshed = await refreshProfile();
      if (data.isPro || refreshed?.plan === "pro") {
        pushToast("Aurelia Pro verified — Digital Wellbeing features unlocked!");
      } else {
        pushToast(
          data.error ?? "No active Pro subscription found on this account yet.",
          "info"
        );
      }
    } catch {
      pushToast("Unable to verify subscription status right now.", "error");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <section className="surface-card relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 88% 10%, var(--accent-soft), transparent 48%)",
          }}
        />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                <Shield className="h-3.5 w-3.5" /> Digital Wellbeing · Pro Suite
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                {hasProAccess ? (
                  <>
                    <Crown className="h-3 w-3 text-[var(--accent-primary)]" /> Pro
                    Active
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-[var(--text-muted)]" /> Preview
                    Mode (Free Plan)
                  </>
                )}
              </span>
            </div>

            <h1 className="font-editorial text-4xl text-[var(--text-primary)] sm:text-5xl">
              Attention <span className="italic">Sanctuary</span>
            </h1>
            <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
              Selective Reels/Shorts shielding, strict unbreakable focus locks,
              daily app budgets, and deep usage insights — modularly built atop{" "}
              {settings.app_title}. All your existing calendar, tasks, and
              reminders remain 100% free.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!hasProAccess && (
              <button
                type="button"
                onClick={() => openPaywall(null)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-sm transition hover:opacity-95"
              >
                <Crown className="h-4 w-4" /> Unlock Pro Wellbeing
              </button>
            )}
            <button
              type="button"
              disabled={restoring}
              onClick={() => void handleRestore()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${restoring ? "animate-spin" : ""}`}
              />
              Restore Purchases
            </button>
            <Link
              href="/settings"
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Plan Settings
            </Link>
          </div>
        </div>
      </section>

      {/* Pro Focus Timer + Strict Mode */}
      <FocusTimerProPanel />

      {/* Targeted Feed Blocking */}
      <TargetedBlockingPanel />

      {/* Daily App Limits */}
      <AppLimitsPanel />

      {/* Detailed Usage Insights Dashboard */}
      <UsageInsightsDashboard />
    </div>
  );
}

export default function WellbeingPage() {
  return <WellbeingHubContent />;
}
