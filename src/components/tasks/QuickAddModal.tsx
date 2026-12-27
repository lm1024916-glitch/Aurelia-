"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Calendar,
  Clock,
  Flag,
  Music2,
  Plus,
  Sparkles,
  Square,
  Tag,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
  CheckSquare,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import {
  generateSafeId,
  getDefaultEndTime,
  getTodayKey,
  normalizeTimeString,
  resolveNextEndTime,
  timeToMinutes,
} from "@/lib/date";
import { parseNaturalTaskInput } from "@/lib/naturalLanguage";
import {
  getLastActiveReminderSong,
  getReminderSongLabel,
  REMINDER_LEAD_OPTIONS,
  REMINDER_SONG_DURATION_SEC,
  REMINDER_SONG_OPTIONS,
} from "@/lib/reminderMelody";
import {
  COLOR_LABELS,
  DEFAULT_CATEGORIES,
  PRIORITY_META,
  STATUS_META,
} from "@/lib/themes";
import {
  resolveReminderSongId,
  type ChecklistItem,
  type ColorLabel,
  type ReminderSongId,
  type TaskPriority,
  type TaskStatus,
} from "@/types/aurelia";

export function QuickAddModal() {
  const {
    profile,
    quickAddOpen,
    quickAddDefaults,
    closeQuickAdd,
    createTask,
    updateTask,
    pushToast,
    reminderPlayback,
    previewReminderSong,
    stopReminderSong,
    setReminderSong,
    uploadCustomReminderSong,
  } = useAurelia();

  const editing = quickAddDefaults.editingTask ?? null;
  const activeReminderSong = resolveReminderSongId(profile.reminder_song);
  const customSongInputRef = React.useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [scheduledDate, setScheduledDate] = useState(getTodayKey());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [unscheduledTime, setUnscheduledTime] = useState(false);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<
    number | null
  >(0);
  const [category, setCategory] = useState("Work");
  const [customCategory, setCustomCategory] = useState("");
  const [colorLabel, setColorLabel] = useState<ColorLabel>("terracotta");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("scheduled");
  const [isMilestone, setIsMilestone] = useState(false);
  const [goalStepId, setGoalStepId] = useState<number | null>(null);
  const [naturalInput, setNaturalInput] = useState("");
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!quickAddOpen) return;
    if (editing) {
      setTitle(editing.title);
      setContent(editing.content);
      setScheduledDate(editing.scheduled_date);
      setUnscheduledTime(!editing.start_time);
      setStartTime(editing.start_time ?? "09:00");
      setEndTime(editing.end_time ?? "10:00");
      setReminderMinutesBefore(
        editing.start_time
          ? editing.reminder_minutes_before !== undefined
            ? editing.reminder_minutes_before
            : 0
          : null
      );
      setCategory(editing.category);
      setCustomCategory(
        (DEFAULT_CATEGORIES as readonly string[]).includes(editing.category)
          ? ""
          : editing.category
      );
      setColorLabel(editing.color_label);
      setPriority(editing.priority);
      setStatus(editing.status);
      setIsMilestone(editing.is_milestone);
      setGoalStepId(editing.goal_step_id);
      setNaturalInput("");
      setChecklist(editing.checklist);
    } else {
      setTitle(quickAddDefaults.title ?? "");
      setContent("");
      setScheduledDate(quickAddDefaults.scheduled_date ?? getTodayKey());
      const hasDefaultTime = Boolean(quickAddDefaults.start_time);
      const nextStart = hasDefaultTime
        ? (normalizeTimeString(quickAddDefaults.start_time) ?? "09:00")
        : "09:00";
      const nextEnd = quickAddDefaults.end_time
        ? (normalizeTimeString(quickAddDefaults.end_time) ??
          getDefaultEndTime(nextStart))
        : getDefaultEndTime(nextStart);
      setUnscheduledTime(false);
      setStartTime(nextStart);
      setEndTime(resolveNextEndTime(nextStart, nextEnd));
      setReminderMinutesBefore(0);
      setCategory(quickAddDefaults.category ?? "Work");
      setCustomCategory(
        quickAddDefaults.category &&
          !(DEFAULT_CATEGORIES as readonly string[]).includes(
            quickAddDefaults.category
          )
          ? quickAddDefaults.category
          : ""
      );
      setColorLabel(quickAddDefaults.color_label ?? "terracotta");
      setPriority("medium");
      setStatus("scheduled");
      setIsMilestone(false);
      setGoalStepId(quickAddDefaults.goal_step_id ?? null);
      setNaturalInput("");
      setChecklist([]);
    }
    setNewSubtask("");
  }, [quickAddOpen, editing, quickAddDefaults]);

  const parsedPreview = React.useMemo(() => {
    if (!naturalInput.trim()) return null;
    return parseNaturalTaskInput(
      naturalInput,
      quickAddDefaults.scheduled_date ?? getTodayKey()
    );
  }, [naturalInput, quickAddDefaults.scheduled_date]);

  const applyNaturalParse = (raw: string) => {
    setNaturalInput(raw);
    if (!raw.trim()) return;
    const parsed = parseNaturalTaskInput(
      raw,
      quickAddDefaults.scheduled_date ?? getTodayKey()
    );
    setTitle(parsed.title);
    setScheduledDate(parsed.scheduledDate);
    if (parsed.startTime) {
      setUnscheduledTime(false);
      setStartTime(parsed.startTime);
      setEndTime(
        resolveNextEndTime(
          parsed.startTime,
          parsed.endTime ?? getDefaultEndTime(parsed.startTime)
        )
      );
    } else if (/\b(anytime|flexible)\b/i.test(raw)) {
      setUnscheduledTime(true);
    }
    if ((DEFAULT_CATEGORIES as readonly string[]).includes(parsed.category)) {
      setCategory(parsed.category);
      setCustomCategory("");
    } else {
      setCategory(parsed.category);
      setCustomCategory(parsed.category);
    }
    setColorLabel(parsed.colorLabel);
    setPriority(parsed.priority);
    setIsMilestone(parsed.isMilestone);
  };

  const handleAddSubtask = () => {
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    setChecklist((prev) => [
      ...prev,
      { id: generateSafeId(), text: trimmed, done: false },
    ]);
    setNewSubtask("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast("Please enter a task title.", "error");
      return;
    }

    if (!unscheduledTime && startTime && endTime) {
      const startMins = timeToMinutes(startTime);
      const endMins = timeToMinutes(endTime);
      if (startMins !== null && endMins !== null && endMins <= startMins) {
        pushToast("End time must be after start time.", "error");
        return;
      }
    }

    setSaving(true);
    const resolvedCategory = customCategory.trim() || category;

    if (editing) {
      const updated = await updateTask(editing.id, {
        title: title.trim(),
        content: content.trim(),
        checklist,
        scheduled_date: scheduledDate,
        start_time: unscheduledTime ? null : startTime || null,
        end_time: unscheduledTime ? null : endTime || null,
        reminder_minutes_before: unscheduledTime
          ? null
          : reminderMinutesBefore,
        category: resolvedCategory,
        color_label: colorLabel,
        priority,
        status,
        is_milestone: isMilestone,
        goal_step_id: goalStepId,
      });
      setSaving(false);
      if (updated) {
        pushToast(`Updated "${updated.title}"`);
        closeQuickAdd();
      }
      return;
    }

    const created = await createTask({
      title: title.trim(),
      content: content.trim(),
      checklist,
      scheduled_date: scheduledDate,
      start_time: unscheduledTime ? null : startTime || null,
      end_time: unscheduledTime ? null : endTime || null,
      reminder_minutes_before: unscheduledTime ? null : reminderMinutesBefore,
      category: resolvedCategory,
      color_label: colorLabel,
      priority,
      status: "scheduled",
      is_milestone: isMilestone,
    });
    setSaving(false);
    if (created) {
      closeQuickAdd();
    }
  };

  return (
    <AnimatePresence>
      {quickAddOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={closeQuickAdd}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="surface-card max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-[24px] p-6 sm:rounded-[24px] sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-editorial text-2xl leading-none">
                    {editing ? "Refine Scheduled Block" : "Plant a task"}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Press Esc anytime to close · Cmd/Ctrl + K
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeQuickAdd}
                className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {!editing && (
                <div className="rounded-2xl border border-[var(--accent-primary)]/25 bg-[var(--accent-soft)]/50 p-3">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                    <Wand2 className="h-3.5 w-3.5" /> Say it in your own words
                  </label>
                  <input
                    autoFocus
                    type="text"
                    value={naturalInput}
                    maxLength={300}
                    onChange={(e) => applyNaturalParse(e.target.value)}
                    placeholder="Try: Deep work on 2027 plan tomorrow 9am for 90m #DeepFocus !high"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  {parsedPreview && parsedPreview.recognizedTokens.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {parsedPreview.recognizedTokens.map((tok, i) => (
                        <span
                          key={`${tok}-${i}`}
                          className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <input
                  autoFocus={Boolean(editing)}
                  type="text"
                  value={title}
                  maxLength={300}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title — what deserves your focus?"
                  className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-4 py-3 text-base font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {/* Date & Time Block */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" /> Date
                  </span>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Start Time
                  </span>
                  <input
                    type="time"
                    disabled={unscheduledTime}
                    value={startTime}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartTime(nextStart);
                      setEndTime((prev) => resolveNextEndTime(nextStart, prev));
                    }}
                    className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] disabled:opacity-45 focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" /> End Time
                    </span>
                    <button
                      type="button"
                      onClick={() => setUnscheduledTime((v) => !v)}
                      className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      {unscheduledTime ? "Set hours" : "Anytime"}
                    </button>
                  </span>
                  <input
                    type="time"
                    disabled={unscheduledTime}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] disabled:opacity-45 focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </label>
              </div>

              {/* Task Reminder & 30s Sweet Melody Selector */}
              <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Task Reminder (~30s Sweet Melody)
                  </span>
                  {unscheduledTime && (
                    <span className="text-xs text-[var(--text-muted)]">
                      Set a specific time above to schedule an alert
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {REMINDER_LEAD_OPTIONS.map((opt) => {
                    const active =
                      !unscheduledTime && reminderMinutesBefore === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        disabled={unscheduledTime}
                        onClick={() => setReminderMinutesBefore(opt.value)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-45 ${
                          active
                            ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                            : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Music2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    <select
                      aria-label="Reminder melody song"
                      value={activeReminderSong}
                      onChange={(e) => {
                        const nextSong = e.target.value as ReminderSongId;
                        if (
                          nextSong === "custom" &&
                          !reminderPlayback.customSongName
                        ) {
                          customSongInputRef.current?.click();
                          return;
                        }
                        void setReminderSong(nextSong);
                      }}
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    >
                      {REMINDER_SONG_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.id === "custom" && reminderPlayback.customSongName
                            ? `Custom: ${reminderPlayback.customSongName}`
                            : opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      ref={customSongInputRef}
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          void uploadCustomReminderSong(file);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => customSongInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                      title="Upload your own reminder song (MP3, WAV, M4A)"
                    >
                      <Upload className="h-3 w-3" /> Own Song
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeReminderSong === "off") {
                          void setReminderSong(getLastActiveReminderSong());
                          return;
                        }
                        if (reminderPlayback.isPlaying) {
                          stopReminderSong();
                        } else {
                          previewReminderSong(
                            activeReminderSong,
                            `Preview · ${getReminderSongLabel(
                              activeReminderSong,
                              reminderPlayback.customSongName
                            )}`
                          );
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition hover:opacity-90 ${
                        activeReminderSong === "off"
                          ? "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                          : "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                      }`}
                    >
                      {activeReminderSong === "off" ? (
                        <>
                          <VolumeX className="h-3 w-3" /> Song Off (Enable)
                        </>
                      ) : reminderPlayback.isPlaying ? (
                        <>
                          <Square className="h-3 w-3 fill-current" /> Stop (0:
                          {String(reminderPlayback.elapsedSeconds).padStart(
                            2,
                            "0"
                          )}
                          /{REMINDER_SONG_DURATION_SEC}s)
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" /> Preview 30s
                        </>
                      )}
                    </button>
                    {activeReminderSong !== "off" && (
                      <button
                        type="button"
                        onClick={() => void setReminderSong("off")}
                        title="Turn off reminder song"
                        aria-label="Turn off reminder song"
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--danger)]"
                      >
                        <VolumeX className="h-3 w-3" /> Off
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Categories & Color Labels */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                    <Tag className="h-3.5 w-3.5" /> Category
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_CATEGORIES.map((cat) => {
                      const active = !customCategory && category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCategory(cat);
                            setCustomCategory("");
                          }}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                            active
                              ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                              : "border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={customCategory}
                    maxLength={80}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Or type a custom category..."
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                      Color Marker
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {(Object.keys(COLOR_LABELS) as ColorLabel[]).map((key) => {
                        const meta = COLOR_LABELS[key];
                        const active = colorLabel === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setColorLabel(key)}
                            title={meta.label}
                            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                              active
                                ? "border-[var(--text-primary)] bg-[var(--bg-subtle)] font-semibold"
                                : "border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]"
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: meta.dot }}
                            />
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Flag className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                      {(["low", "medium", "high", "urgent"] as TaskPriority[]).map(
                        (p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setPriority(p)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition ${
                              priority === p
                                ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                                : "bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)]"
                            }`}
                          >
                            {PRIORITY_META[p].label}
                          </button>
                        )
                      )}
                    </div>

                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={isMilestone}
                        onChange={(e) => setIsMilestone(e.target.checked)}
                        className="accent-[var(--accent-primary)]"
                      />
                      Highlight on calendar
                    </label>
                  </div>
                </div>
              </div>

              {editing && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Status:
                  </span>
                  {(
                    ["scheduled", "in_progress", "completed", "archived"] as TaskStatus[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        status === st
                          ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              )}

              {/* Rich Content / Notes */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Context, Notes & Preparation
                </label>
                <textarea
                  rows={3}
                  value={content}
                  maxLength={10000}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write detailed agenda, links, thoughts, or intention for this block..."
                  className="w-full resize-none rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              {/* Subtasks / Checklist */}
              <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <CheckSquare className="h-3.5 w-3.5" /> Action Checklist
                </div>
                {checklist.length > 0 && (
                  <ul className="space-y-1.5">
                    {checklist.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-1.5 text-sm"
                      >
                        <label className="flex flex-1 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={item.done}
                            onChange={() =>
                              setChecklist((prev) =>
                                prev.map((c) =>
                                  c.id === item.id ? { ...c, done: !c.done } : c
                                )
                              )
                            }
                            className="accent-[var(--accent-primary)]"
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
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) =>
                              prev.filter((c) => c.id !== item.id)
                            )
                          }
                          className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubtask}
                    maxLength={300}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSubtask();
                      }
                    }}
                    placeholder="Add a checklist step..."
                    className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-bloom rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editing
                    ? "Save Changes"
                    : "Schedule Task"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
