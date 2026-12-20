"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Sparkles,
  Sun,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import {
  addDays,
  daysBetween,
  formatEditorialDate,
  formatTime,
  getDefaultEndTime,
  getTodayKey,
  normalizeTimeString,
  resolveNextEndTime,
  timeToMinutes,
} from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { COLOR_LABELS, PRIORITY_META } from "@/lib/themes";
import type { TaskRecord } from "@/types/aurelia";

type ActiveActionPopover =
  | { taskId: number; mode: "today" | "reschedule" }
  | null;

export default function LeftOutPage() {
  const { profile, tasks, updateTask, toggleTaskCompleted, pushToast } =
    useAurelia();
  const { todayKey, hydrated } = useHydratedToday();

  const [popover, setPopover] = useState<ActiveActionPopover>(null);
  const [pickDate, setPickDate] = useState(addDays(todayKey, 1));
  const [pickStart, setPickStart] = useState("09:00");
  const [pickEnd, setPickEnd] = useState("10:00");
  const [pickAnytime, setPickAnytime] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  React.useEffect(() => {
    if (hydrated) {
      setPickDate(addDays(getTodayKey(), 1));
    }
  }, [hydrated]);

  const leftOutTasks = useMemo(() => {
    return tasks
      .filter(
        (t) =>
          t.scheduled_date < todayKey &&
          (t.status === "scheduled" || t.status === "in_progress")
      )
      .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date));
  }, [tasks, todayKey]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, TaskRecord[]> = {};
    for (const t of leftOutTasks) {
      if (!groups[t.scheduled_date]) groups[t.scheduled_date] = [];
      groups[t.scheduled_date].push(t);
    }
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [leftOutTasks]);

  const openPopover = (task: TaskRecord, mode: "today" | "reschedule") => {
    const isAnytime = !task.start_time && !task.end_time;
    const defaultStart = task.start_time
      ? (normalizeTimeString(task.start_time) ?? "09:00")
      : "09:00";
    const defaultEnd = task.end_time
      ? (normalizeTimeString(task.end_time) ?? getDefaultEndTime(defaultStart))
      : getDefaultEndTime(defaultStart);
    setPickDate(mode === "today" ? todayKey : addDays(todayKey, 1));
    setPickAnytime(isAnytime);
    setPickStart(defaultStart);
    setPickEnd(resolveNextEndTime(defaultStart, defaultEnd));
    setPickError(null);
    setPopover({ taskId: task.id, mode });
  };

  const handleConfirmMove = async (task: TaskRecord, targetDate: string) => {
    if (!pickAnytime && pickStart && pickEnd) {
      const startMins = timeToMinutes(pickStart);
      const endMins = timeToMinutes(pickEnd);
      if (startMins !== null && endMins !== null && endMins <= startMins) {
        setPickError("End time must be after start time.");
        return;
      }
    }
    setPickError(null);
    const updated = await updateTask(task.id, {
      scheduled_date: targetDate,
      start_time: pickAnytime ? null : pickStart || null,
      end_time: pickAnytime ? null : pickEnd || null,
      status: "scheduled",
    });
    if (updated) {
      pushToast(
        targetDate === todayKey
          ? `Moved "${task.title}" to Today`
          : `Rescheduled "${task.title}" to ${targetDate}`
      );
      setPopover(null);
    }
  };

  const handleDropArchive = async (task: TaskRecord) => {
    const updated = await updateTask(task.id, { status: "archived" });
    if (updated) {
      pushToast(`Archived "${task.title}" — consciously let go`, "info");
    }
  };

  return (
    <div className="space-y-8">
      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Missed & Rolled Over
            </p>
            <h1 className="font-editorial mt-1 text-4xl text-[var(--text-primary)] sm:text-5xl">
              Left-Out <span className="italic">Intentions</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--text-secondary)]">
              Every unfinished item from past days lands here without guilt.
              Reclaim it for today, choose a fresh slot, mark it complete, or
              consciously let it go.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-3 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pending Rollover
            </p>
            <p className="tabular-time font-editorial text-3xl text-[var(--text-primary)]">
              {leftOutTasks.length}
            </p>
          </div>
        </div>
      </section>

      {leftOutTasks.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-secondary)]">
            <Sparkles className="h-6 w-6" />
          </span>
          <h2 className="font-editorial text-3xl text-[var(--text-primary)]">
            Zero carried-over weight
          </h2>
          <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
            You have zero overdue items from past dates. Enjoy the clarity of a
            clean horizon.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([dateKey, items]) => {
            const overdueDays = daysBetween(dateKey, todayKey);
            return (
              <div key={dateKey} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2.5">
                    <History className="h-4 w-4 text-[var(--accent-primary)]" />
                    <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                      {formatEditorialDate(dateKey)}
                    </h2>
                  </div>
                  <span className="tabular-time rounded-full bg-[rgba(196,79,68,0.12)] px-3 py-1 text-xs font-semibold text-[#C44F44]">
                    {overdueDays} {overdueDays === 1 ? "day" : "days"} overdue
                  </span>
                </div>

                <div className="space-y-3">
                  <AnimatePresence>
                    {items.map((task) => {
                      const c =
                        COLOR_LABELS[task.color_label] ??
                        COLOR_LABELS.terracotta;
                      const p =
                        PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                      const activePopover =
                        popover?.taskId === task.id ? popover : null;

                      return (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -16 }}
                          className="surface-card p-4 sm:p-5"
                        >
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: c.dot }}
                                />
                                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                                  {task.title}
                                </h3>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${p.pillClass}`}
                                >
                                  {p.label}
                                </span>
                                <span
                                  className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                                  style={{
                                    backgroundColor: c.bg,
                                    color: c.text,
                                  }}
                                >
                                  {task.category}
                                </span>
                              </div>

                              {task.content && (
                                <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                                  {task.content}
                                </p>
                              )}

                              <p className="tabular-time flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                                <Clock className="h-3 w-3" />
                                Originally{" "}
                                {task.start_time
                                  ? formatTime(
                                      task.start_time,
                                      profile.time_format
                                    )
                                  : "Anytime"}
                              </p>
                            </div>

                            {/* One-click Action Row */}
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openPopover(task, "today")}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
                              >
                                <Sun className="h-3.5 w-3.5" /> Move to Today
                              </button>

                              <button
                                type="button"
                                onClick={() => openPopover(task, "reschedule")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                              >
                                <CalendarClock className="h-3.5 w-3.5" />{" "}
                                Reschedule
                              </button>

                              <button
                                type="button"
                                onClick={() => void toggleTaskCompleted(task)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--accent-secondary)] transition hover:bg-[var(--bg-hover)]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Mark
                                Done
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleDropArchive(task)}
                                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[#C44F44]"
                              >
                                <Archive className="h-3.5 w-3.5" /> Drop /
                                Archive
                              </button>
                            </div>
                          </div>

                          {/* Inline Quick Time / Date Picker Popover */}
                          <AnimatePresence>
                            {activePopover && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-3.5">
                                  {activePopover.mode === "reschedule" && (
                                    <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                                      New Date
                                      <input
                                        type="date"
                                        min={todayKey}
                                        value={pickDate}
                                        onChange={(e) =>
                                          setPickDate(e.target.value)
                                        }
                                        className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                                      />
                                    </label>
                                  )}

                                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                                    Start Time
                                    <input
                                      type="time"
                                      disabled={pickAnytime}
                                      value={pickStart}
                                      onChange={(e) => {
                                        const nextStart = e.target.value;
                                        setPickStart(nextStart);
                                        setPickEnd((prev) =>
                                          resolveNextEndTime(nextStart, prev)
                                        );
                                        setPickError(null);
                                      }}
                                      className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] disabled:opacity-45"
                                    />
                                  </label>

                                  <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                                    <span className="flex items-center justify-between gap-2">
                                      <span>End Time</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPickAnytime((v) => !v);
                                          setPickError(null);
                                        }}
                                        className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                                      >
                                        {pickAnytime ? "Set hours" : "Anytime"}
                                      </button>
                                    </span>
                                    <input
                                      type="time"
                                      disabled={pickAnytime}
                                      value={pickEnd}
                                      onChange={(e) => {
                                        setPickEnd(e.target.value);
                                        setPickError(null);
                                      }}
                                      className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] disabled:opacity-45"
                                    />
                                  </label>
                                  {pickError && (
                                    <p className="col-span-full w-full basis-full text-[11px] text-rose-500">
                                      {pickError}
                                    </p>
                                  )}

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleConfirmMove(
                                          task,
                                          activePopover.mode === "today"
                                            ? todayKey
                                            : pickDate
                                        )
                                      }
                                      className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)]"
                                    >
                                      {activePopover.mode === "today"
                                        ? "Confirm Today"
                                        : "Save New Slot"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPopover(null)}
                                      className="rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
