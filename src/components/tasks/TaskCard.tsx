"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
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
import { useEdit } from "@/lib/instantEdits";
import { formatReminderLeadLabel } from "@/lib/reminderMelody";
import { COLOR_LABELS, PRIORITY_META } from "@/lib/themes";
import type { TaskRecord } from "@/types/aurelia";

/** A bud that opens into a flower when the task is done. */
function TaskBlossom({ done, color }: { done: boolean; color: string }) {
  return (
    <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
      <circle
        cx="20"
        cy="20"
        r="11"
        fill="var(--bg-surface)"
        stroke={color}
        strokeWidth="2.5"
      />
      <motion.g
        initial={false}
        animate={done ? { scale: 1, rotate: 0 } : { scale: 0, rotate: -50 }}
        transition={{ type: "spring", stiffness: 380, damping: 17 }}
        style={{ transformOrigin: "20px 20px" }}
      >
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <circle
            key={r}
            cx="20"
            cy="9"
            r="7.2"
            fill={color}
            transform={`rotate(${r} 20 20)`}
          />
        ))}
        <circle cx="20" cy="20" r="9.5" fill="#fff" />
        <path
          d="M15.5 20.4 18.7 23.6 24.8 17"
          fill="none"
          stroke="#241430"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>
    </svg>
  );
}

export function TaskCard({
  task: listed,
  showDate = false,
  compact = false,
}: {
  task: TaskRecord;
  showDate?: boolean;
  compact?: boolean;
}) {
  const {
    live,
    profile,
    toggleTaskCompleted,
    updateTask,
    deleteTask,
    openQuickAdd,
    openFocusStudio,
    triggerTaskReminder,
    pushToast,
  } = useAurelia();

  // A tap shows on this card at once. The rest of the page follows.
  const edit = useEdit(live.tasks, listed.id);
  const task: TaskRecord = edit ? { ...listed, ...edit } : listed;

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
    // Nothing here slides on a tick: the button has to stay under the finger for a quick undo.
    <div
      className={`surface-interactive group relative overflow-hidden rounded-[26px] border shadow-[var(--shadow-card)] transition-colors ${
        isInProgress
          ? "accent-glow-ring border-[var(--accent-primary)]/45 bg-[var(--bg-surface)]"
          : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
      } ${compact ? "p-3.5" : "p-4 sm:p-5"}`}
    >
      {/* A wash of the task's own colour */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(22rem 11rem at 0% 0%, ${colorMeta.dot}${isCompleted ? "14" : "2e"}, transparent 72%)`,
        }}
      />

      <div className="relative flex items-start gap-3 sm:gap-3.5">
        {/* Completion Toggle Button */}
        <button
          type="button"
          data-bloom={isCompleted ? undefined : ""}
          onClick={() => void toggleTaskCompleted(task)}
          aria-label={
            isCompleted ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`
          }
          aria-pressed={isCompleted}
          className="group/tick -m-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        >
          {/* Only the flower shrinks. A shrinking button would lose taps near its edge. */}
          <span className="transition-transform duration-150 group-active/tick:scale-[0.82]">
            <TaskBlossom done={isCompleted} color={colorMeta.dot} />
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 max-sm:basis-full">
              <h3
                className={`text-base font-bold leading-snug transition ${
                  isCompleted
                    ? "text-[var(--text-muted)] line-through decoration-2"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {task.title}
              </h3>

              {task.is_milestone && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-primary)]">
                  <Sparkles className="h-2.5 w-2.5" /> Milestone
                </span>
              )}

              {isInProgress && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-primary)]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-primary)]" />
                  In Progress
                </span>
              )}
            </div>

            {/* Metadata row, as wide as the card, so it stays put when buttons come and go */}
            <div className="flex w-full flex-wrap sm:order-last items-center gap-2 text-xs text-[var(--text-secondary)]">
              {showDate && (
                <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-medium">
                  {formatShortDate(task.scheduled_date)}
                </span>
              )}

              <span className="tabular-time inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-medium text-[var(--text-primary)]">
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
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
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
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityMeta.pillClass}`}
              >
                {priorityMeta.label}
              </span>

              {task.checklist.length > 0 && (
                <span className="tabular-time text-xs text-[var(--text-muted)]">
                  {doneSubtasks}/{task.checklist.length} steps
                </span>
              )}

              {!isCompleted &&
                task.status !== "archived" &&
                task.start_time &&
                task.reminder_minutes_before !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-primary)]">
                    <Bell className="h-2.5 w-2.5" />
                    {formatReminderLeadLabel(task.reminder_minutes_before)}
                  </span>
                )}
            </div>

            {/* Action buttons */}
            <div className="-my-1 -mr-1 flex items-center max-sm:-ml-11 max-sm:mt-1 max-sm:w-[calc(100%+2.75rem)] max-sm:justify-end">
              {!isCompleted && task.status !== "archived" && (
                <>
                  <button
                    type="button"
                    onClick={() => triggerTaskReminder(task, "Task reminder")}
                    title="Play 30s sweet reminder for this task"
                    aria-label={`Remind now for "${task.title}"`}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-primary)]"
                  >
                    <Bell className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openFocusStudio(task)}
                    title="Open in Ambient Focus Studio"
                    aria-label={`Focus on "${task.title}"`}
                    className="min-h-10 rounded-full px-3 text-xs font-medium text-[var(--accent-secondary)] transition hover:bg-[var(--accent-secondary)]/12"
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
                    aria-label={isInProgress ? "Pause progress" : "Mark in progress"}
                    className={`min-h-10 rounded-full px-3 text-xs font-medium transition ${
                      isInProgress
                        ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Play className="h-3.5 w-3.5" />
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
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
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
                className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
                aria-label="Edit task"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void deleteTask(task.id)}
                className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--danger)]"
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
    </div>
  );
}
