"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  X,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { TaskCard } from "@/components/tasks/TaskCard";
import {
  addDays,
  formatEditorialDate,
  formatTime,
  getDurationMinutes,
  getMonthGridDates,
  getTodayKey,
  getWeekDates,
  minutesToTime,
  parseDateKey,
  timeToMinutes,
} from "@/lib/date";
import { COLOR_LABELS } from "@/lib/themes";
import { useHydratedToday } from "@/lib/useHydratedDate";
import type { TaskRecord } from "@/types/aurelia";

type CalendarViewMode = "month" | "week" | "day";

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 64; // px per hour
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface PositionedCalendarTask {
  task: TaskRecord;
  startMins: number;
  endMins: number;
  colIdx: number;
  colCount: number;
}

function layoutOverlappingTasks(
  timedTasks: TaskRecord[],
  timelineStartHour: number
): PositionedCalendarTask[] {
  const sorted = [...timedTasks]
    .map((task) => {
      const startMins =
        timeToMinutes(task.start_time) ?? timelineStartHour * 60;
      const parsedEnd = timeToMinutes(task.end_time);
      const endMins =
        parsedEnd !== null && parsedEnd > startMins
          ? parsedEnd
          : startMins + 60;
      return { task, startMins, endMins };
    })
    .sort((a, b) => a.startMins - b.startMins || b.endMins - a.endMins);

  const clusters: { items: typeof sorted; maxEnd: number }[] = [];
  for (const item of sorted) {
    const activeCluster = clusters[clusters.length - 1];
    if (!activeCluster || item.startMins >= activeCluster.maxEnd) {
      clusters.push({ items: [item], maxEnd: item.endMins });
    } else {
      activeCluster.items.push(item);
      activeCluster.maxEnd = Math.max(activeCluster.maxEnd, item.endMins);
    }
  }

  const result: PositionedCalendarTask[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const placed: { item: (typeof sorted)[number]; colIdx: number }[] = [];

    for (const item of cluster.items) {
      let colIdx = colEnds.findIndex((colEnd) => colEnd <= item.startMins);
      if (colIdx === -1) {
        colIdx = colEnds.length;
        colEnds.push(item.endMins);
      } else {
        colEnds[colIdx] = item.endMins;
      }
      placed.push({ item, colIdx });
    }

    const colCount = Math.max(1, colEnds.length);
    for (const { item, colIdx } of placed) {
      result.push({
        task: item.task,
        startMins: item.startMins,
        endMins: item.endMins,
        colIdx,
        colCount,
      });
    }
  }
  return result;
}

export default function CalendarPage() {
  const { profile, tasks, updateTask, openQuickAdd, pushToast } = useAurelia();
  const { todayKey, hydrated } = useHydratedToday();

  const [view, setView] = useState<CalendarViewMode>("month");
  const [cursorDate, setCursorDate] = useState<string>(todayKey);
  const [drawerDate, setDrawerDate] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dropHighlight, setDropHighlight] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated) {
      setCursorDate(getTodayKey());
    }
  }, [hydrated]);

  useEffect(() => {
    if (!drawerDate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerDate(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerDate]);

  const cursorObj = useMemo(() => parseDateKey(cursorDate), [cursorDate]);

  const monthDates = useMemo(
    () => getMonthGridDates(cursorObj.getFullYear(), cursorObj.getMonth()),
    [cursorObj]
  );

  const weekDates = useMemo(() => getWeekDates(cursorDate), [cursorDate]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, TaskRecord[]> = {};
    for (const t of tasks) {
      if (t.status === "archived") continue;
      if (!map[t.scheduled_date]) map[t.scheduled_date] = [];
      map[t.scheduled_date].push(t);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => {
        if (a.start_time && b.start_time) {
          return a.start_time.localeCompare(b.start_time);
        }
        return a.start_time ? -1 : 1;
      });
    }
    return map;
  }, [tasks]);

  const navigate = (direction: -1 | 1) => {
    if (view === "month") {
      const d = new Date(
        cursorObj.getFullYear(),
        cursorObj.getMonth() + direction,
        1,
        12,
        0,
        0
      );
      setCursorDate(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`
      );
    } else if (view === "week") {
      setCursorDate(addDays(cursorDate, direction * 7));
    } else {
      setCursorDate(addDays(cursorDate, direction));
    }
  };

  const headerTitle = useMemo(() => {
    if (view === "month") {
      return new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(cursorObj);
    }
    if (view === "week") {
      const start = parseDateKey(weekDates[0]);
      const end = parseDateKey(weekDates[6]);
      return `${new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(start)} – ${new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(end)}`;
    }
    return formatEditorialDate(cursorDate);
  }, [cursorDate, cursorObj, view, weekDates]);

  const handleDropOnHour = async (
    targetDate: string,
    hour: number,
    minuteSnap = 0
  ) => {
    setDropHighlight(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task) return;

    const existingDuration =
      getDurationMinutes(task.start_time, task.end_time) ?? 60;
    const newStartMins = hour * 60 + minuteSnap;
    const newEndMins = Math.min(23 * 60 + 45, newStartMins + existingDuration);
    const newStart = minutesToTime(newStartMins);
    const newEnd = minutesToTime(newEndMins);

    const updated = await updateTask(task.id, {
      scheduled_date: targetDate,
      start_time: newStart,
      end_time: newEnd,
    });

    if (updated) {
      pushToast(
        `Moved "${task.title}" to ${formatTime(newStart, profile.time_format)}`
      );
    }
  };

  const visibleColumns = useMemo(
    () => (view === "week" ? weekDates : [cursorDate]),
    [view, weekDates, cursorDate]
  );

  const effectiveStartHour = useMemo(() => {
    let earliest = START_HOUR;
    for (const colDate of visibleColumns) {
      for (const task of tasksByDate[colDate] ?? []) {
        const mins = timeToMinutes(task.start_time);
        if (mins !== null) {
          earliest = Math.min(earliest, Math.floor(mins / 60));
        }
      }
    }
    return Math.max(0, earliest);
  }, [tasksByDate, visibleColumns]);

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = effectiveStartHour; h <= END_HOUR; h++) list.push(h);
    return list;
  }, [effectiveStartHour]);

  const drawerTasks = drawerDate ? tasksByDate[drawerDate] ?? [] : [];

  return (
    <div className="space-y-6">
      {/* Calendar Header & Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Mark & Plan
          </p>
          <h1 className="font-editorial mt-1 text-3xl text-[var(--text-primary)] sm:text-4xl">
            {headerTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Prev / Today / Next */}
          <div className="flex items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(todayKey)}
              className="rounded-xl px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Month / Week / Day Segmented Toggle */}
          <div className="flex items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
            {(["month", "week", "day"] as CalendarViewMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setView(m)}
                className={`relative rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  view === m
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd({ scheduled_date: cursorDate })}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
          >
            <CalendarPlus className="h-3.5 w-3.5" /> Add Event
          </button>
        </div>
      </div>

      {/* Views */}
      <AnimatePresence mode="wait">
        {view === "month" ? (
          <motion.div
            key="month-view"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="surface-card overflow-hidden"
          >
            {/* Weekday headers */}
            <div className="grid grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* 6-week date grid */}
            <div className="grid grid-cols-7">
              {monthDates.map((dateKey, idx) => {
                const dateObj = parseDateKey(dateKey);
                const inMonth = dateObj.getMonth() === cursorObj.getMonth();
                const isToday = dateKey === todayKey;
                const dayTasks = tasksByDate[dateKey] ?? [];
                const hasMilestone = dayTasks.some((t) => t.is_milestone);

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setDrawerDate(dateKey)}
                    className={`group relative flex min-h-[92px] flex-col items-start justify-between border-b border-r border-[var(--border-hairline)] p-2 text-left transition hover:bg-[var(--bg-hover)] sm:min-h-[116px] sm:p-2.5 ${
                      (idx + 1) % 7 === 0 ? "border-r-0" : ""
                    } ${!inMonth ? "opacity-40" : ""}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`tabular-time flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition ${
                          isToday
                            ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-xs"
                            : "text-[var(--text-primary)] group-hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        {dateObj.getDate()}
                      </span>

                      {hasMilestone && (
                        <span
                          title="Milestone scheduled"
                          className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>

                    {/* Visual pill badges & dots */}
                    <div className="mt-1.5 w-full space-y-1">
                      {dayTasks.slice(0, 2).map((t) => {
                        const c =
                          COLOR_LABELS[t.color_label] ??
                          COLOR_LABELS.terracotta;
                        return (
                          <div
                            key={t.id}
                            className="flex items-center gap-1.5 truncate rounded-lg px-1.5 py-0.5 text-[10px] font-medium sm:text-[11px]"
                            style={{
                              backgroundColor: c.bg,
                              color: c.text,
                            }}
                          >
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: c.dot }}
                            />
                            <span
                              className={`truncate ${
                                t.status === "completed" ? "line-through opacity-60" : ""
                              }`}
                            >
                              {t.title}
                            </span>
                          </div>
                        );
                      })}

                      {dayTasks.length > 2 && (
                        <div className="flex items-center gap-1 px-1">
                          {dayTasks.slice(2, 5).map((t) => {
                            const c =
                              COLOR_LABELS[t.color_label] ??
                              COLOR_LABELS.terracotta;
                            return (
                              <span
                                key={t.id}
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: c.dot }}
                              />
                            );
                          })}
                          <span className="tabular-time text-[10px] font-medium text-[var(--text-muted)]">
                            +{dayTasks.length - 2}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="timeline-view"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="surface-card overflow-hidden"
          >
            <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45 px-4 py-2 text-xs text-[var(--text-secondary)]">
              Tip: Drag any scheduled block to reschedule across hours or days,
              or click an empty time slot to schedule.
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                {/* Column Headers */}
                <div
                  className="grid border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40"
                  style={{
                    gridTemplateColumns: `72px repeat(${visibleColumns.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="p-3 text-[11px] font-medium text-[var(--text-muted)]">
                    Time
                  </div>
                  {visibleColumns.map((colDate) => {
                    const d = parseDateKey(colDate);
                    const isToday = colDate === todayKey;
                    const anytimeList = (tasksByDate[colDate] ?? []).filter(
                      (t) => !t.start_time
                    );
                    return (
                      <div
                        key={colDate}
                        className="border-l border-[var(--border-hairline)] p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => setDrawerDate(colDate)}
                          className="flex items-center gap-2 text-left"
                        >
                          <span
                            className={`tabular-time flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                              isToday
                                ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                                : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                            }`}
                          >
                            {d.getDate()}
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-[var(--text-primary)]">
                              {new Intl.DateTimeFormat("en-US", {
                                weekday: "short",
                              }).format(d)}
                            </p>
                          </div>
                        </button>

                        {/* Anytime draggable chips */}
                        {anytimeList.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {anytimeList.map((t) => {
                              const c =
                                COLOR_LABELS[t.color_label] ??
                                COLOR_LABELS.terracotta;
                              return (
                                <div
                                  key={t.id}
                                  draggable
                                  onDragStart={() => setDraggedTaskId(t.id)}
                                  onClick={() => setDrawerDate(colDate)}
                                  title="Drag onto timeline to assign hours"
                                  className="cursor-grab truncate rounded-lg px-2 py-0.5 text-[10px] font-medium active:cursor-grabbing"
                                  style={{
                                    backgroundColor: c.bg,
                                    color: c.text,
                                    border: `1px solid ${c.border}`,
                                  }}
                                >
                                  {t.title}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Hourly Grid */}
                <div
                  className="relative grid"
                  style={{
                    gridTemplateColumns: `72px repeat(${visibleColumns.length}, minmax(0, 1fr))`,
                  }}
                >
                  {/* Hour Labels */}
                  <div>
                    {hours.map((h) => (
                      <div
                        key={h}
                        style={{ height: HOUR_HEIGHT }}
                        className="tabular-time flex items-start justify-end border-b border-[var(--border-hairline)] pr-3 pt-1 text-[11px] font-medium text-[var(--text-muted)]"
                      >
                        {formatTime(`${String(h).padStart(2, "0")}:00`, profile.time_format)}
                      </div>
                    ))}
                  </div>

                  {/* Day Columns */}
                  {visibleColumns.map((colDate) => {
                    const timedTasks = (tasksByDate[colDate] ?? []).filter((t) =>
                      Boolean(t.start_time)
                    );

                    return (
                      <div
                        key={colDate}
                        className="relative border-l border-[var(--border-hairline)]"
                      >
                        {hours.map((h) => {
                          const slotKey = `${colDate}-${h}`;
                          const highlighted = dropHighlight === slotKey;
                          return (
                            <div
                              key={h}
                              style={{ height: HOUR_HEIGHT }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setDropHighlight(slotKey);
                              }}
                              onDragLeave={() => {
                                if (dropHighlight === slotKey) {
                                  setDropHighlight(null);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const rect =
                                  e.currentTarget.getBoundingClientRect();
                                const offsetY = e.clientY - rect.top;
                                const snap = offsetY > HOUR_HEIGHT / 2 ? 30 : 0;
                                void handleDropOnHour(colDate, h, snap);
                              }}
                              onClick={() => {
                                const startStr = `${String(h).padStart(
                                  2,
                                  "0"
                                )}:00`;
                                const endStr =
                                  h >= 23
                                    ? "23:45"
                                    : `${String(h + 1).padStart(2, "0")}:00`;
                                openQuickAdd({
                                  scheduled_date: colDate,
                                  start_time: startStr,
                                  end_time: endStr,
                                });
                              }}
                              className={`cursor-pointer border-b border-[var(--border-hairline)] transition ${
                                highlighted
                                  ? "bg-[var(--accent-soft)]"
                                  : "hover:bg-[var(--bg-hover)]"
                              }`}
                            />
                          );
                        })}

                        {/* Positioned Task Blocks */}
                        {layoutOverlappingTasks(
                          timedTasks,
                          effectiveStartHour
                        ).map(({ task, startMins, endMins, colIdx, colCount }) => {
                          const timelineOriginMins = effectiveStartHour * 60;
                          const clampedStart = Math.max(
                            timelineOriginMins,
                            startMins
                          );
                          const duration = Math.max(30, endMins - clampedStart);
                          const topPx =
                            ((clampedStart - timelineOriginMins) / 60) *
                            HOUR_HEIGHT;
                          const heightPx = Math.max(
                            28,
                            (duration / 60) * HOUR_HEIGHT - 2
                          );
                          const c =
                            COLOR_LABELS[task.color_label] ??
                            COLOR_LABELS.terracotta;

                          return (
                            <div
                              key={task.id}
                              draggable
                              onDragStart={() => setDraggedTaskId(task.id)}
                              onClick={(e) => {
                                e.stopPropagation();
                                openQuickAdd({ editingTask: task });
                              }}
                              style={{
                                top: topPx,
                                height: heightPx,
                                left: `calc(${(colIdx / colCount) * 100}% + 4px)`,
                                width: `calc(${100 / colCount}% - 8px)`,
                                backgroundColor: c.bg,
                                borderColor: c.border,
                                color: c.text,
                              }}
                              className={`absolute z-10 cursor-grab overflow-hidden rounded-xl border px-2.5 py-1.5 shadow-xs backdrop-blur-sm transition hover:z-20 hover:shadow-md active:cursor-grabbing ${
                                task.status === "completed" ? "opacity-60" : ""
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`truncate text-xs font-semibold ${
                                    task.status === "completed"
                                      ? "line-through"
                                      : ""
                                  }`}
                                >
                                  {task.title}
                                </span>
                                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.dot }} />
                              </div>
                              {heightPx >= 44 && (
                                <p className="tabular-time mt-0.5 flex items-center gap-1 text-[10px] opacity-85">
                                  <Clock className="h-2.5 w-2.5" />
                                  {formatTime(
                                    task.start_time,
                                    profile.time_format
                                  )}
                                  {task.end_time
                                    ? ` – ${formatTime(
                                        task.end_time,
                                        profile.time_format
                                      )}`
                                    : ""}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-over Day Schedule Drawer */}
      <AnimatePresence>
        {drawerDate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex justify-end bg-black/30 backdrop-blur-[2px]"
            onClick={() => setDrawerDate(null)}
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                    Day Blueprint
                  </p>
                  <h2 className="font-editorial mt-1 text-3xl text-[var(--text-primary)]">
                    {formatEditorialDate(drawerDate)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerDate(null)}
                  className="rounded-xl p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-4 flex items-center justify-between">
                <span className="tabular-time text-xs font-medium text-[var(--text-secondary)]">
                  {drawerTasks.length} scheduled{" "}
                  {drawerTasks.length === 1 ? "item" : "items"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    openQuickAdd({ scheduled_date: drawerDate })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> Add to This Date
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                {drawerTasks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center">
                    <p className="font-editorial text-2xl text-[var(--text-primary)]">
                      Nothing scheduled yet
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Add a focus block, deadline, or milestone to mark this
                      date.
                    </p>
                  </div>
                ) : (
                  drawerTasks.map((task) => (
                    <TaskCard key={task.id} task={task} compact />
                  ))
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
