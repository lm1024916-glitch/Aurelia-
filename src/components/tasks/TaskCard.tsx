"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Check,
  ChevronDown,
  Clock,
  Headphones,
  Pencil,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import {
  formatDuration,
  formatShortDate,
  formatTime,
  getDurationMinutes,
} from "@/lib/date";
import { formatReminderLeadLabel } from "@/lib/reminderMelody";
import { COLOR_LABELS, PRIORITY_META } from "@/lib/themes";
import type { TaskRecord } from "@/types/aurelia";

export function TaskCard({
  task,
  showDate = false,
  compact = false,
}: {
  task: TaskRecord;
  showDate?: boolean;
  compact?: boolean;
}) {
  const {
    profile,
    toggleTaskCompleted,
    updateTask,
    deleteTask,
    openQuickAdd,
    openFocusStudio,
    triggerTaskReminder,
    pushToast,
  } = useAurelia();

  const [expanded, setExpanded] = useState(false);

  const isCompleted = task.status === "completed";
  const isInProgress = task.status === "in_progress";
  const colorMeta = COLOR_LABELS[task.color_label] ?? COLOR_LABELS.terracotta;
  const priorityMeta = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
  const durationMins = getDurationMinutes(task.start_time, task.end_time);

  const hasRichDetails =
    task.content.trim().length > 0 || task.checklist.length > 0;
  const doneSubtasks = task.checklist.filter((c) => c.done).length;

  const handleToggleChecklistItem = async (itemId: string) => {
    const nextChecklist = task.checklist.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    await updateTask(task.id, { checklist: nextChecklist });
  };

  const handleToggleInProgress = async () => {
    const nextStatus = isInProgress ? "scheduled" : "in_progress";
    const updated = await updateTask(task.id, { status: nextStatus });
    if (updated && nextStatus === "scheduled") {
      pushToast(`Paused "${task.title}"`, "info");
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className={`surface-interactive group relative overflow-hidden rounded-[22px] border transition-colors ${
        isInProgress
          ? "accent-glow-ring border-[var(--accent-primary)]/45 bg-[var(--bg-surface)]"
          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
      } ${compact ? "p-3.5" : "p-4 sm:p-5"}`}
    >
      {/* Left accent strip */}
      <span
        className="absolute inset-y-3 left-0 w-1 rounded-r-full"
        style={{ backgroundColor: colorMeta.dot }}
      />

      <div className="flex items-start gap-3.5 pl-2">
        {/* Completion Toggle Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.86 }}
          onClick={() => void toggleTaskCompleted(task)}
          aria-label={
            isCompleted ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`
          }
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all ${
            isCompleted
              ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
              : "border-[var(--border-strong)] bg-transparent hover:border-[var(--accent-primary)]"
          }`}
        >
          <AnimatePresence mode="wait">
            {isCompleted && (
              <motion.span
                key="checked"
                initial={{ scale: 0, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
              >
                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-[15px] font-semibold leading-snug transition ${
                    isCompleted
                      ? "text-[var(--text-muted)] line-through"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {task.title}
                </h3>

                {task.is_milestone && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                    <Sparkles className="h-2.5 w-2.5" /> Milestone
                  </span>
                )}

                {isInProgress && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-primary)]" />
                    In Progress
                  </span>
                )}
              </div>

              {/* Metadata row */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                {showDate && (
                  <span className="tabular-time rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 font-medium">
                    {formatShortDate(task.scheduled_date)}
                  </span>
                )}

                <span className="tabular-time inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)]/80 px-2.5 py-0.5 font-medium text-[var(--text-primary)]">
                  <Clock className="h-3 w-3 text-[var(--text-muted)]" />
                  {task.start_time
                    ? `${formatTime(task.start_time, profile.time_format)}${
                        task.end_time
                          ? ` – ${formatTime(task.end_time, profile.time_format)}`
                          : ""
                      }`
                    : "Anytime"}
                  {durationMins ? (
                    <span className="text-[var(--text-muted)]">
                      · {formatDuration(durationMins)}
                    </span>
                  ) : null}
                </span>

                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: colorMeta.bg,
                    color: colorMeta.text,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: colorMeta.dot }}
                  />
                  {task.category}
                </span>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${priorityMeta.pillClass}`}
                >
                  {priorityMeta.label}
                </span>

                {task.checklist.length > 0 && (
                  <span className="tabular-time text-[11px] text-[var(--text-muted)]">
                    {doneSubtasks}/{task.checklist.length} steps
                  </span>
                )}

                {!isCompleted &&
                  task.status !== "archived" &&
                  task.start_time &&
                  task.reminder_minutes_before !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                      <Bell className="h-2.5 w-2.5" />
                      {formatReminderLeadLabel(task.reminder_minutes_before)}
                    </span>
                  )}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1">
              {!isCompleted && task.status !== "archived" && (
                <>
                  <button
                    type="button"
                    onClick={() => triggerTaskReminder(task, "Task reminder")}
                    title="Play 30s sweet reminder for this task"
                    aria-label={`Remind now for "${task.title}"`}
                    className="rounded-xl p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-primary)]"
                  >
                    <Bell className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openFocusStudio(task)}
                    title="Open in Ambient Focus Studio"
                    className="rounded-xl px-2 py-1.5 text-xs font-medium text-[var(--accent-secondary)] transition hover:bg-[var(--accent-secondary)]/12"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Headphones className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Focus</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleInProgress()}
                    title={isInProgress ? "Pause progress" : "Mark In Progress"}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                      isInProgress
                        ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Play className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        {isInProgress ? "Active" : "Start"}
                      </span>
                    </span>
                  </button>
                </>
              )}

              {hasRichDetails && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="rounded-xl p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
                  aria-label="Toggle notes"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() => openQuickAdd({ editingTask: task })}
                className="rounded-xl p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
                aria-label="Edit task"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void deleteTask(task.id)}
                className="rounded-xl p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[#C44F44]"
                aria-label="Delete task"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Preview snippet when collapsed */}
          {!expanded && task.content.trim().length > 0 && (
            <p
              onClick={() => setExpanded(true)}
              className="mt-2 line-clamp-1 cursor-pointer text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {task.content}
            </p>
          )}

          {/* Expanded rich content & interactive checklist */}
          <AnimatePresence initial={false}>
            {expanded && hasRichDetails && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="mt-3.5 space-y-3 border-t border-[var(--border-hairline)] pt-3.5">
                  {task.content.trim().length > 0 && (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
                      {task.content}
                    </p>
                  )}

                  {task.checklist.length > 0 && (
                    <ul className="space-y-1.5">
                      {task.checklist.map((item) => (
                        <li key={item.id}>
                          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1 text-sm transition hover:bg-[var(--bg-hover)]">
                            <input
                              type="checkbox"
                              checked={item.done}
                              onChange={() =>
                                void handleToggleChecklistItem(item.id)
                              }
                              className="h-4 w-4 rounded accent-[var(--accent-primary)]"
                            />
                            <span
                              className={
                                item.done
                                  ? "text-[var(--text-muted)] line-through"
                                  : "text-[var(--text-primary)]"
                              }
                            >
                              {item.text}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
