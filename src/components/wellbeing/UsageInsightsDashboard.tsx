"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Clock,
  Crown,
  Flame,
  Lock,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { formatDuration } from "@/lib/date";
import {
  computeWellbeingInsights,
  type InsightsRange,
} from "@/lib/wellbeing/insights";

export function UsageInsightsDashboard() {
  const {
    hasProAccess,
    focusSessions,
    usageLogs,
    appLimits,
    blockingRules,
    logUsageCheckIn,
    openPaywall,
  } = useWellbeing();

  const [range, setRange] = useState<InsightsRange>("weekly");

  const summary = useMemo(
    () =>
      computeWellbeingInsights({
        sessions: focusSessions,
        usageLogs,
        limits: appLimits,
        rules: blockingRules,
        range,
      }),
    [appLimits, blockingRules, focusSessions, range, usageLogs]
  );

  const chartMax = Math.max(
    30,
    ...summary.dailySeries.map((d) =>
      Math.max(d.focusMinutes + d.savedMinutes, d.distractionMinutes)
    )
  );

  return (
    <section className="surface-card space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Detailed Usage Insights
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                {!hasProAccess && <Lock className="h-2.5 w-2.5" />} Pro
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Track screen time, reclaimed hours, strict focus streaks, and
              most-used distracting apps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
            {(["daily", "weekly"] as InsightsRange[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                  range === opt
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {opt === "daily" ? "Today" : "7 Days"}
              </button>
            ))}
          </div>

          {!hasProAccess && (
            <button
              type="button"
              onClick={() => openPaywall("usage_insights")}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
            >
              <Crown className="h-3.5 w-3.5" /> Unlock
            </button>
          )}
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Time Reclaimed
          </p>
          <p className="tabular-time font-editorial mt-1 text-3xl text-[var(--accent-secondary)]">
            {formatDuration(summary.totalSavedMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            {summary.activeShieldCount} feed shield(s) active
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Deep Focus Logged
          </p>
          <p className="tabular-time font-editorial mt-1 text-3xl text-[var(--text-primary)]">
            {formatDuration(summary.totalFocusMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            {summary.completedSessions} completed sessions
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Screen Time Logged
          </p>
          <p className="tabular-time font-editorial mt-1 text-3xl text-[var(--text-primary)]">
            {formatDuration(summary.totalUsedMinutes)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Across distracting apps
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Strict Lock Holds
          </p>
          <p className="tabular-time font-editorial mt-1 text-3xl text-[var(--accent-primary)]">
            {summary.strictSessionsCompleted}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            {summary.bypassAttempts} urges blocked
          </p>
        </div>
      </div>

      {/* 7-Day Focus vs Distraction Trend + Most Used Apps */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/30 p-4 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              7-Day Focus &amp; Distraction Breakdown
            </span>
            <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />{" "}
                Focus
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#C44F44]/75" /> App
                Usage
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 items-end gap-2 pt-2">
            {summary.dailySeries.map((day) => {
              const focusHeight = Math.max(
                4,
                Math.round((day.focusMinutes / chartMax) * 110)
              );
              const useHeight = Math.max(
                4,
                Math.round((day.distractionMinutes / chartMax) * 110)
              );
              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-1.5"
                >
                  <div className="flex h-28 w-full items-end justify-center gap-1">
                    <div
                      title={`Focus: ${day.focusMinutes}m`}
                      className="w-2.5 rounded-t-md bg-[var(--accent-primary)] transition-all"
                      style={{ height: `${focusHeight}px` }}
                    />
                    <div
                      title={`App Usage: ${day.distractionMinutes}m`}
                      className="w-2.5 rounded-t-md bg-[#C44F44]/75 transition-all"
                      style={{ height: `${useHeight}px` }}
                    />
                  </div>
                  <span className="tabular-time text-[10px] text-[var(--text-muted)]">
                    {day.label.split(",")[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Most-Used Apps Breakdown */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/30 p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Most-Used Apps &amp; Saved Time
            </span>
            {hasProAccess && (
              <button
                type="button"
                onClick={() =>
                  void logUsageCheckIn({
                    app_key: "youtube",
                    app_name: "YouTube",
                    minutes_saved: 15,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--accent-primary)]"
                title="Log 15m distraction resisted"
              >
                <Plus className="h-3 w-3" /> Log +15m Saved
              </button>
            )}
          </div>

          {summary.mostUsedApps.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] p-5 text-center text-xs text-[var(--text-secondary)]">
              {hasProAccess
                ? "Log check-ins from App Limits or complete Focus sessions to see per-app usage insights."
                : "Unlock Aurelia Pro to track daily/weekly app time and reclaimed hours."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.mostUsedApps.slice(0, 5).map((app) => {
                const cap = Math.max(
                  app.dailyLimitMinutes ?? 60,
                  app.minutesUsed,
                  1
                );
                const pct = Math.min(
                  100,
                  Math.round((app.minutesUsed / cap) * 100)
                );
                return (
                  <div key={app.appKey} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--text-primary)]">
                        {app.appName}
                      </span>
                      <span className="tabular-time text-[var(--text-secondary)]">
                        {app.minutesUsed}m used · {app.minutesSaved}m saved
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-primary)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Focus Session History */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Recent Focus Session History
          </h3>
        </div>

        {focusSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] px-4 py-6 text-center text-xs text-[var(--text-secondary)]">
            No Pro Focus sessions recorded yet. Start a Pomodoro or Strict Mode
            session above to build your history.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {focusSessions.slice(0, 6).map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {session.strict_mode ? (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
                    )}
                    <span className="truncate font-semibold text-[var(--text-primary)]">
                      {session.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {session.mode === "pomodoro" ? "Pomodoro" : "Deep Timer"} ·{" "}
                    {session.elapsed_minutes || session.target_minutes}m
                    {session.bypass_attempts > 0
                      ? ` · ${session.bypass_attempts} urge(s) held`
                      : ""}
                  </p>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                    session.status === "completed"
                      ? "bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]"
                      : session.status === "active"
                      ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {session.strict_mode && (
                    <Flame className="h-2.5 w-2.5" />
                  )}
                  {session.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
