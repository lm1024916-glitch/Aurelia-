"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { TaskCard } from "@/components/tasks/TaskCard";
import {
  formatEditorialDate,
  getDurationMinutes,
  getTimeGreeting,
  getTodayKey,
} from "@/lib/date";

export default function TodayPage() {
  const {
    profile,
    settings,
    tasks,
    boundaries,
    boundaryLogs,
    loadingData,
    openQuickAdd,
  } = useAurelia();

  const todayKey = getTodayKey();
  const firstName =
    profile.full_name?.trim().split(" ")[0] ||
    profile.email.split("@")[0] ||
    "Friend";

  const todayTasks = useMemo(() => {
    const list = tasks.filter(
      (t) => t.scheduled_date === todayKey && t.status !== "archived"
    );
    return [...list].sort((a, b) => {
      if (a.start_time && b.start_time) {
        return a.start_time.localeCompare(b.start_time);
      }
      if (a.start_time) return -1;
      if (b.start_time) return 1;
      return a.created_at.localeCompare(b.created_at);
    });
  }, [tasks, todayKey]);

  const completedCount = useMemo(
    () => todayTasks.filter((t) => t.status === "completed").length,
    [todayTasks]
  );
  const inProgressCount = useMemo(
    () => todayTasks.filter((t) => t.status === "in_progress").length,
    [todayTasks]
  );
  const leftOutCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.scheduled_date < todayKey &&
          (t.status === "scheduled" || t.status === "in_progress")
      ).length,
    [tasks, todayKey]
  );

  const totalFocusMinutes = useMemo(
    () =>
      todayTasks.reduce((sum, t) => {
        const mins = getDurationMinutes(t.start_time, t.end_time);
        return sum + (mins ?? 0);
      }, 0),
    [todayTasks]
  );

  const todayBoundaries = useMemo(
    () => boundaries.filter((b) => b.is_recurring || b.date === todayKey),
    [boundaries, todayKey]
  );

  const keptTodayCount = useMemo(() => {
    return todayBoundaries.filter((b) => {
      const log = boundaryLogs.find(
        (l) => l.item_id === b.id && l.log_date === todayKey
      );
      return log ? log.kept : b.kept_status && b.date === todayKey;
    }).length;
  }, [boundaryLogs, todayBoundaries, todayKey]);

  const completionPct =
    todayTasks.length === 0
      ? 0
      : Math.round((completedCount / todayTasks.length) * 100);

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (completionPct / 100) * ringCircumference;

  const timedTasks = todayTasks.filter((t) => Boolean(t.start_time));
  const anytimeTasks = todayTasks.filter((t) => !t.start_time);

  return (
    <div className="space-y-8">
      {/* Editorial Hero Header & Progress Ring */}
      <section className="surface-card relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Today&apos;s Focus
            </p>
            <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)] sm:text-5xl">
              {getTimeGreeting()}, <span className="italic">{firstName}</span>.
            </h1>
            <p className="text-sm text-[var(--text-secondary)] sm:text-base">
              {formatEditorialDate(todayKey)} ·{" "}
              <span className="tabular-time font-medium text-[var(--text-primary)]">
                {todayTasks.length} scheduled
              </span>{" "}
              {totalFocusMinutes > 0 && (
                <>
                  ·{" "}
                  <span className="tabular-time">
                    {(totalFocusMinutes / 60).toFixed(1)}h time-blocked
                  </span>
                </>
              )}
            </p>

            {/* Quick Contextual Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {inProgressCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-primary)]" />
                  {inProgressCount} active right now
                </span>
              )}

              {leftOutCount > 0 && (
                <Link
                  href="/left-out"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                >
                  {leftOutCount} rolled over from earlier
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}

              {settings.feature_not_to_do && todayBoundaries.length > 0 && (
                <Link
                  href="/boundaries"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                >
                  <Ban className="h-3 w-3 text-[var(--accent-secondary)]" />
                  <span className="tabular-time">
                    {keptTodayCount}/{todayBoundaries.length} boundaries kept
                  </span>
                </Link>
              )}
            </div>
          </div>

          {/* Progress Ring + Action */}
          <div className="flex items-center gap-5 self-start rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-5 py-4 lg:self-auto">
            <div className="relative h-24 w-24 shrink-0">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="7"
                />
                <motion.circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="tabular-time text-xl font-bold text-[var(--text-primary)]">
                  {completionPct}%
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Daily Completion
              </p>
              <p className="tabular-time text-sm font-semibold text-[var(--text-primary)]">
                {completedCount} of {todayTasks.length} complete
              </p>
              <button
                type="button"
                onClick={() => openQuickAdd({ scheduled_date: todayKey })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
              >
                <CalendarPlus className="h-3.5 w-3.5" /> Add Task
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Chronological Schedule */}
      {loadingData ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70"
            />
          ))}
        </div>
      ) : todayTasks.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Sparkles className="h-6 w-6" />
          </span>
          <h2 className="font-editorial text-3xl text-[var(--text-primary)]">
            A calm, open canvas
          </h2>
          <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
            Nothing is scheduled for today yet. Add your primary intention with
            exact time blocks or press{" "}
            <kbd className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-semibold">
              ⌘K
            </kbd>{" "}
            from anywhere.
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd({ scheduled_date: todayKey })}
            className="mt-6 rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)] transition hover:opacity-95"
          >
            Plan Today&apos;s First Block
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {timedTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  <Clock className="h-3.5 w-3.5" /> Chronological Timeline
                </h2>
                <span className="tabular-time text-xs text-[var(--text-muted)]">
                  {timedTasks.length} blocks
                </span>
              </div>
              <div className="space-y-3">
                {timedTasks.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}

          {anytimeTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Flexible & Anytime
                </h2>
                <span className="tabular-time text-xs text-[var(--text-muted)]">
                  {anytimeTasks.length} items
                </span>
              </div>
              <div className="space-y-3">
                {anytimeTasks.map((task) => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
