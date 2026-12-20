"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Ban,
  Check,
  Crown,
  Flame,
  Lock,
  Plus,
  Repeat,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { FREE_RECURRING_BOUNDARY_LIMIT } from "@/lib/plans";
import { useHydratedToday } from "@/lib/useHydratedDate";
import type { NotToDoItem } from "@/types/aurelia";

const BOUNDARY_CATEGORIES = ["Focus", "Digital", "Health", "Work", "Sleep"];

const STARTER_SUGGESTIONS = [
  "No doomscrolling before 10:00 AM",
  "Do not accept unscheduled meetings",
  "Skip caffeine after 2:00 PM",
  "No Slack or email during deep-work blocks",
];

export default function BoundariesPage() {
  const {
    settings,
    isPro,
    boundaries,
    boundaryLogs,
    createBoundary,
    toggleBoundaryKept,
    deleteBoundary,
  } = useAurelia();

  const { todayKey } = useHydratedToday();
  const [ruleText, setRuleText] = useState("");
  const [category, setCategory] = useState("Focus");
  const [isRecurring, setIsRecurring] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const dailyRules = useMemo(
    () => boundaries.filter((b) => !b.is_recurring && b.date === todayKey),
    [boundaries, todayKey]
  );

  const recurringRules = useMemo(
    () => boundaries.filter((b) => b.is_recurring),
    [boundaries]
  );

  const recurringLimitReached =
    !isPro && recurringRules.length >= FREE_RECURRING_BOUNDARY_LIMIT;

  const isKeptToday = (item: NotToDoItem): boolean => {
    const log = boundaryLogs.find(
      (l) => l.item_id === item.id && l.log_date === todayKey
    );
    if (log) return log.kept;
    return !item.is_recurring && item.date === todayKey && item.kept_status;
  };

  const activeTodayCount = dailyRules.length + recurringRules.length;
  const keptTodayCount = [...dailyRules, ...recurringRules].filter(
    isKeptToday
  ).length;
  const topStreak = boundaries.reduce(
    (max, b) => Math.max(max, b.streak_count),
    0
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleText.trim()) return;
    setSubmitting(true);
    const created = await createBoundary({
      rule_text: ruleText.trim(),
      category,
      is_recurring: isRecurring,
      date: todayKey,
    });
    setSubmitting(false);
    if (created) {
      setRuleText("");
    }
  };

  if (!settings.feature_not_to_do) {
    return (
      <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
        <ShieldAlert className="mb-3 h-8 w-8 text-[var(--text-muted)]" />
        <h1 className="font-editorial text-3xl text-[var(--text-primary)]">
          Not-To-Do Module Paused
        </h1>
        <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          This workspace module is currently turned off by the system
          administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Daily Boundaries
            </p>
            <h1 className="font-editorial mt-1 text-4xl text-[var(--text-primary)] sm:text-5xl">
              The <span className="italic">Not-To-Do</span> List
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--text-secondary)]">
              Clarity comes from what you refuse to let steal your energy. Check
              off the boundaries you honored at the end of the day to build
              lasting discipline streaks.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Honored Today
              </p>
              <p className="tabular-time font-editorial text-3xl text-[var(--text-primary)]">
                {keptTodayCount}/{activeTodayCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-4 py-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {isPro ? (
                  <Flame className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}{" "}
                Best Streak
              </p>
              {isPro ? (
                <p className="tabular-time font-editorial text-3xl text-[var(--accent-primary)]">
                  {topStreak}d
                </p>
              ) : (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  <Crown className="h-3 w-3" /> Pro Analytics
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Add New Boundary Form */}
      <section className="surface-card p-5 sm:p-6">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={ruleText}
              onChange={(e) => setRuleText(e.target.value)}
              placeholder="Define a boundary (e.g., No checking work email after 8 PM)"
              className="flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !ruleText.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95 disabled:opacity-55"
            >
              <Plus className="h-4 w-4" /> Add Boundary
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {BOUNDARY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    category === cat
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 text-xs">
              <button
                type="button"
                onClick={() => setIsRecurring(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-medium transition ${
                  isRecurring
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Repeat className="h-3 w-3" /> Recurring Boundary
                {!isPro && (
                  <span className="tabular-time opacity-85">
                    ({recurringRules.length}/{FREE_RECURRING_BOUNDARY_LIMIT})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsRecurring(false)}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  !isRecurring
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Today Only
              </button>
            </div>
          </div>

          {recurringLimitReached && isRecurring && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
              <span className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                Essential includes up to {FREE_RECURRING_BOUNDARY_LIMIT} recurring
                boundaries. Switch to Today Only for unlimited daily rules, or
                upgrade to Aurelia Pro.
              </span>
              <button
                type="button"
                onClick={() => setIsRecurring(false)}
                className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1 font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-hover)]"
              >
                Use Today Only
              </button>
            </div>
          )}

          {boundaries.length === 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-[var(--text-muted)]">
                Quick inspiration:
              </span>
              {STARTER_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRuleText(s)}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                >
                  + {s}
                </button>
              ))}
            </div>
          )}
        </form>
      </section>

      {/* Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recurring Boundaries */}
        <BoundarySection
          title="Recurring Guardrails"
          subtitle="Daily non-negotiables carried across every morning"
          items={recurringRules}
          isPro={isPro}
          isKeptToday={isKeptToday}
          onToggle={(item) => void toggleBoundaryKept(item, todayKey)}
          onDelete={(id) => void deleteBoundary(id)}
          emptyText="Add recurring guardrails you want to protect every single day."
        />

        {/* Today-Specific Rules */}
        <BoundarySection
          title="Today's Rules"
          subtitle="Intentional refusals specific to today"
          items={dailyRules}
          isPro={isPro}
          isKeptToday={isKeptToday}
          onToggle={(item) => void toggleBoundaryKept(item, todayKey)}
          onDelete={(id) => void deleteBoundary(id)}
          emptyText="No one-day boundaries set for today yet."
        />
      </div>
    </div>
  );
}

function BoundarySection({
  title,
  subtitle,
  items,
  isPro,
  isKeptToday,
  onToggle,
  onDelete,
  emptyText,
}: {
  title: string;
  subtitle: string;
  items: NotToDoItem[];
  isPro: boolean;
  isKeptToday: (item: NotToDoItem) => boolean;
  onToggle: (item: NotToDoItem) => void;
  onDelete: (id: number) => void;
  emptyText: string;
}) {
  return (
    <div className="surface-card flex flex-col p-5 sm:p-6">
      <div className="mb-4 border-b border-[var(--border-hairline)] pb-3">
        <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
          {title}
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-hairline)] p-8 text-center">
          <Sparkles className="mb-2 h-5 w-5 text-[var(--text-muted)]" />
          <p className="text-xs text-[var(--text-muted)]">{emptyText}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const kept = isKeptToday(item);
            return (
              <motion.div
                key={item.id}
                layout
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition ${
                  kept
                    ? "border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary)]/8"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggle(item)}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                      kept
                        ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
                        : "border-[var(--border-strong)] hover:border-[var(--accent-secondary)]"
                    }`}
                    aria-label="Toggle stayed disciplined"
                  >
                    {kept ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                    ) : (
                      <Ban className="h-3 w-3 text-[var(--text-muted)]" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        kept
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {item.rule_text}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--text-secondary)]">
                        {item.category}
                      </span>
                      {item.is_recurring &&
                        (isPro ? (
                          <span className="tabular-time inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)]">
                            <Flame className="h-3 w-3" />
                            {item.streak_count} day streak
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <Lock className="h-3 w-3" />
                            Streak analytics · Pro
                          </span>
                        ))}
                      {kept && (
                        <span className="font-semibold text-[var(--accent-secondary)]">
                          Avoided · Stayed Disciplined
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="rounded-xl p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[#C44F44]"
                  aria-label="Delete boundary"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
