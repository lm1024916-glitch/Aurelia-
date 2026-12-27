"use client";

import React from "react";
import Link from "next/link";
import { Crown, Lock, RefreshCw } from "lucide-react";
import { SceneHeader } from "@/components/scenery/SceneHeader";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { FocusTimerProPanel } from "@/components/wellbeing/FocusTimerProPanel";
import { TargetedBlockingPanel } from "@/components/wellbeing/TargetedBlockingPanel";
import { AppLimitsPanel } from "@/components/wellbeing/AppLimitsPanel";
import { WELLBEING_SECTIONS, WellbeingTiles } from "@/components/wellbeing/WellbeingCard";
import { UsageInsightsDashboard } from "@/components/wellbeing/UsageInsightsDashboard";

function WellbeingHubContent() {
  const { refreshProfile, pushToast } = useAurelia();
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
      <SceneHeader
        label="Digital Wellbeing, part of Pro"
        title="A quiet place for your attention"
        description="Block reels and shorts, lock in a focus session, and set daily limits for the apps that pull you away."
        prop="lantern"
      >
            {!hasProAccess && (
              <button
                type="button"
                onClick={() => openPaywall(null)}
                className="btn-bloom inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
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
              href="/settings?open=subscription"
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Plan settings
            </Link>
            <span className="inline-flex sm:ml-auto items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-4 py-2 text-sm font-bold text-[var(--accent-primary)]">
              {hasProAccess ? (
                <>
                  <Crown className="h-4 w-4" /> Pro is on
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" /> Preview
                </>
              )}
            </span>
      </SceneHeader>

      <WellbeingTiles inPage />

      {/* Pro Focus Timer + Strict Mode */}
      <div id={WELLBEING_SECTIONS.timer} className="scroll-mt-20 md:scroll-mt-6">
        <FocusTimerProPanel />
      </div>

      {/* Targeted Feed Blocking */}
      <div id={WELLBEING_SECTIONS.blocking} className="scroll-mt-20 md:scroll-mt-6">
        <TargetedBlockingPanel />
      </div>

      {/* Daily App Limits */}
      <div id={WELLBEING_SECTIONS.limits} className="scroll-mt-20 md:scroll-mt-6">
        <AppLimitsPanel />
      </div>

      {/* Detailed Usage Insights Dashboard */}
      <div id={WELLBEING_SECTIONS.insights} className="scroll-mt-20 md:scroll-mt-6">
        <UsageInsightsDashboard />
      </div>
    </div>
  );
}

export default function WellbeingPage() {
  return <WellbeingHubContent />;
}
