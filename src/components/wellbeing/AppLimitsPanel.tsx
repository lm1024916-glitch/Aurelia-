"use client";

import React, { useMemo, useState } from "react";
import { Check, Gauge, Lock, Plus, ShieldAlert } from "lucide-react";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { getTodayKey } from "@/lib/date";

export function AppLimitsPanel() {
  const {
    hasProAccess,
    appLimits,
    usageLogs,
    isStrictLocked,
    openPaywall,
    saveAppLimit,
    logUsageCheckIn,
    recordStrictBypassAttempt,
  } = useWellbeing();

  const [addingApp, setAddingApp] = useState(false);
  const [newAppName, setNewAppName] = useState("");
  const [newAppLimit, setNewAppLimit] = useState(30);
  const [newAppSchedule, setNewAppSchedule] = useState("09:00 - 22:00");

  const todayKey = getTodayKey();

  const todayUsageByApp = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of usageLogs) {
      if (log.usage_date === todayKey) {
        map.set(
          log.app_key,
          (map.get(log.app_key) ?? 0) + Math.max(0, log.minutes_used)
        );
      }
    }
    return map;
  }, [todayKey, usageLogs]);

  const handleAddAppLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newAppName.trim();
    if (!cleanName) return;
    const key =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 36) || `app-${Date.now()}`;

    const ok = await saveAppLimit({
      app_key: key,
      app_name: cleanName,
      daily_limit_minutes: newAppLimit,
      schedule_window: newAppSchedule,
      is_enabled: true,
    });
    if (ok) {
      setNewAppName("");
      setNewAppLimit(30);
      setAddingApp(false);
    }
  };

  return (
    <section className="surface-card space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="petal-badge flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Gauge className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                App Limits &amp; Daily Budgets
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                {!hasProAccess && <Lock className="h-2.5 w-2.5" />} Pro
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Give each app a daily time budget and note the minutes you use. A
              limit does not close the app.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!hasProAccess) {
              openPaywall("app_limits");
              return;
            }
            setAddingApp((v) => !v);
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <Plus className="h-3.5 w-3.5" /> Add App Limit
        </button>
      </div>

      {addingApp && hasProAccess && (
        <form
          onSubmit={(e) => void handleAddAppLimit(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-subtle)]/40 p-4 sm:grid-cols-4"
        >
          <input
            type="text"
            value={newAppName}
            onChange={(e) => setNewAppName(e.target.value)}
            placeholder="App / site name (e.g. X)"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <input
            type="number"
            min={5}
            max={600}
            value={newAppLimit}
            onChange={(e) => setNewAppLimit(Number(e.target.value))}
            className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <input
            type="text"
            value={newAppSchedule}
            onChange={(e) => setNewAppSchedule(e.target.value)}
            placeholder="09:00 - 22:00"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="submit"
            className="btn-bloom rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
          >
            Save Limit
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {appLimits.map((limit) => {
          const used = todayUsageByApp.get(limit.app_key) ?? 0;
          const pct = Math.min(
            100,
            Math.round((used / Math.max(1, limit.daily_limit_minutes)) * 100)
          );
          const overLimit = limit.is_enabled && used >= limit.daily_limit_minutes;

          return (
            <div
              key={limit.app_key}
              className={`space-y-3 rounded-2xl border p-4 transition ${
                overLimit
                  ? "border-[var(--danger)]/45 bg-[var(--danger)]/8"
                  : limit.is_enabled
                  ? "border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {limit.app_name}
                    </p>
                    {overLimit && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--danger)]/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--danger)]">
                        <ShieldAlert className="h-3 w-3" /> Budget Reached
                      </span>
                    )}
                  </div>
                  <p className="tabular-time mt-0.5 text-xs text-[var(--text-secondary)]">
                    {used}m used today / {limit.daily_limit_minutes}m daily limit
                    {" · "}Window: {limit.schedule_window}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!hasProAccess) {
                      openPaywall("app_limits");
                      return;
                    }
                    if (limit.is_enabled && isStrictLocked) {
                      void recordStrictBypassAttempt();
                      return;
                    }
                    void saveAppLimit({
                      app_key: limit.app_key,
                      app_name: limit.app_name,
                      daily_limit_minutes: limit.daily_limit_minutes,
                      schedule_window: limit.schedule_window,
                      is_enabled: !limit.is_enabled,
                    });
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    !hasProAccess
                      ? "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      : limit.is_enabled
                      ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  }`}
                >
                  {!hasProAccess ? (
                    <>
                      <Lock className="h-3 w-3" /> Pro
                    </>
                  ) : limit.is_enabled ? (
                    <>
                      <Check className="h-3 w-3" /> Active
                    </>
                  ) : (
                    "Set Cap"
                  )}
                </button>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    overLimit
                      ? "bg-[var(--danger)]"
                      : pct >= 80
                      ? "bg-[#C9933B]"
                      : "bg-[var(--accent-secondary)]"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <span>Daily Cap:</span>
                  <select
                    aria-label={`Daily minute cap for ${limit.app_name}`}
                    value={limit.daily_limit_minutes}
                    disabled={hasProAccess && isStrictLocked}
                    onChange={(e) => {
                      if (!hasProAccess) {
                        openPaywall("app_limits");
                        return;
                      }
                      void saveAppLimit({
                        app_key: limit.app_key,
                        app_name: limit.app_name,
                        daily_limit_minutes: Number(e.target.value),
                        schedule_window: limit.schedule_window,
                        is_enabled: true,
                      });
                    }}
                    className="tabular-time rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {[10, 15, 20, 30, 45, 60, 90, 120].map((m) => (
                      <option key={m} value={m}>
                        {m} min/day
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void logUsageCheckIn({
                        app_key: limit.app_key,
                        app_name: limit.app_name,
                        minutes_used: 5,
                      })
                    }
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    +5m Used
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void logUsageCheckIn({
                        app_key: limit.app_key,
                        app_name: limit.app_name,
                        minutes_saved: 10,
                      })
                    }
                    className="rounded-lg bg-[var(--accent-soft)] px-2 py-1 font-semibold text-[var(--accent-primary)]"
                  >
                    +10m Resisted
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
