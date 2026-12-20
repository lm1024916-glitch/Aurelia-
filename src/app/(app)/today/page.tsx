"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Headphones,
  HeartHandshake,
  Lock,
  Music2,
  Repeat,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
  VolumeX,
  Wand2,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { TaskCard } from "@/components/tasks/TaskCard";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import {
  formatEditorialDate,
  formatShortDate,
  formatTime,
  getDurationMinutes,
  timeToMinutes,
} from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { isHabitDoneOnDate } from "@/lib/forest";
import { parseNaturalTaskInput } from "@/lib/naturalLanguage";
import { getReminderSongLabel } from "@/lib/reminderMelody";
import { resolveReminderSongId, type MoodPulse } from "@/types/aurelia";

const MOOD_OPTIONS: { id: MoodPulse; label: string; hint: string }[] = [
  { id: "calm", label: "Calm", hint: "Move steadily through what matters." },
  { id: "focused", label: "Focused", hint: "Protect your deep blocks fiercely." },
  { id: "energized", label: "Energized", hint: "Great day to tackle a bold milestone." },
  { id: "tired", label: "Low Energy", hint: "Protect 1 priority block and release the rest." },
  { id: "overwhelmed", label: "Overwhelmed", hint: "Shrink the day to one small next step." },
];

export default function TodayPage() {
  const {
    profile,
    settings,
    tasks,
    boundaries,
    boundaryLogs,
    goals,
    goalSteps,
    habits,
    habitLogs,
    dailyCheckins,
    forest,
    loadingData,
    openQuickAdd,
    openFocusStudio,
    createTask,
    toggleHabitDate,
    toggleGoalStep,
    upsertDailyCheckin,
    reminderPlayback,
  } = useAurelia();

  const {
    hasProAccess,
    blockingRules,
    strictLock,
    isStrictLocked,
  } = useWellbeing();

  const activeShieldRules = useMemo(
    () => blockingRules.filter((r) => r.is_enabled),
    [blockingRules]
  );

  const [naturalText, setNaturalText] = useState("");
  const [creatingNatural, setCreatingNatural] = useState(false);

  const { todayKey, greeting, hydrated } = useHydratedToday();
  const todayCheckin = useMemo(
    () => dailyCheckins.find((c) => c.checkin_date === todayKey) ?? null,
    [dailyCheckins, todayKey]
  );
  const [intentionDraft, setIntentionDraft] = useState("");
  const [savingIntention, setSavingIntention] = useState(false);

  useEffect(() => {
    setIntentionDraft(todayCheckin?.intention ?? "");
  }, [todayCheckin?.intention]);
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

  const primaryGoal = useMemo(() => {
    const active = goals.filter((g) => g.status === "active");
    return active.find((g) => g.is_primary) ?? active[0] ?? null;
  }, [goals]);

  const primarySteps = useMemo(() => {
    if (!primaryGoal) return [];
    return goalSteps
      .filter((s) => s.goal_id === primaryGoal.id)
      .sort((a, b) => a.position - b.position || a.id - b.id);
  }, [goalSteps, primaryGoal]);

  const nextGoalStep = useMemo(
    () => primarySteps.find((s) => !s.is_done) ?? null,
    [primarySteps]
  );

  const parsedNatural = useMemo(() => {
    if (!naturalText.trim()) return null;
    return parseNaturalTaskInput(naturalText, todayKey);
  }, [naturalText, todayKey]);

  const activeOrNextTask = useMemo(() => {
    const active = todayTasks.find((t) => t.status === "in_progress");
    if (active) return { mode: "now" as const, task: active };
    if (!hydrated) return null;
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const upcoming = todayTasks.find((t) => {
      if (t.status === "completed") return false;
      const start = timeToMinutes(t.start_time);
      return start !== null && start + 30 >= nowMins;
    });
    if (upcoming) return { mode: "next" as const, task: upcoming };
    const anyPending = todayTasks.find((t) => t.status !== "completed");
    return anyPending ? { mode: "next" as const, task: anyPending } : null;
  }, [hydrated, todayTasks]);

  const activeMood = todayCheckin?.mood ?? "calm";
  const activeMoodMeta =
    MOOD_OPTIONS.find((m) => m.id === activeMood) ?? MOOD_OPTIONS[0];

  const handleSaveIntention = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIntention(true);
    await upsertDailyCheckin({
      checkin_date: todayKey,
      mood: activeMood,
      intention: intentionDraft.trim(),
    });
    setSavingIntention(false);
  };

  const handleNaturalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedNatural || !parsedNatural.title.trim()) return;
    setCreatingNatural(true);
    const created = await createTask({
      title: parsedNatural.title,
      scheduled_date: parsedNatural.scheduledDate,
      start_time: parsedNatural.startTime,
      end_time: parsedNatural.endTime,
      category: parsedNatural.category,
      color_label: parsedNatural.colorLabel,
      priority: parsedNatural.priority,
      is_milestone: parsedNatural.isMilestone,
      status: "scheduled",
    });
    setCreatingNatural(false);
    if (created) {
      setNaturalText("");
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Hero Header & Progress Ring */}
      <section className="surface-card relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 88% 12%, var(--accent-soft), transparent 46%)",
          }}
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                <Sun className="h-3 w-3" /> Today&apos;s Focus
              </span>
              {activeOrNextTask && (
                <button
                  type="button"
                  onClick={() => openFocusStudio(activeOrNextTask.task)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/85 px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-secondary)]"
                >
                  <Headphones className="h-3 w-3 text-[var(--accent-secondary)]" />
                  {activeOrNextTask.mode === "now" ? "In Flow:" : "Up Next:"}{" "}
                  <span className="max-w-[180px] truncate">
                    {activeOrNextTask.task.title}
                  </span>
                </button>
              )}
              <Link
                href="/settings#reminder-song"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/85 px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
              >
                {resolveReminderSongId(profile.reminder_song) === "off" ? (
                  <VolumeX className="h-3 w-3 text-[var(--text-muted)]" />
                ) : (
                  <Music2 className="h-3 w-3 text-[var(--accent-primary)]" />
                )}
                Reminder Song:{" "}
                <strong className="text-[var(--text-primary)]">
                  {getReminderSongLabel(
                    resolveReminderSongId(profile.reminder_song),
                    reminderPlayback.customSongName
                  )}
                </strong>
              </Link>
            </div>

            <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)] sm:text-5xl">
              {greeting}, <span className="editorial-gradient-text italic">{firstName}</span>.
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
            <div className="flex flex-wrap items-center gap-2 pt-1">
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

              <Link
                href="/wellbeing"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  hasProAccess
                    ? "border-[var(--accent-primary)]/40 bg-[var(--accent-soft)]/70 text-[var(--accent-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {hasProAccess ? (
                  <ShieldCheck className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                <span>
                  {isStrictLocked
                    ? "Strict Shield Lock Active"
                    : hasProAccess
                    ? `Wellbeing (${activeShieldRules.length} shields)`
                    : "Wellbeing & Shields · Pro"}
                </span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {/* Luminous Progress Ring + Actions */}
          <div className="flex items-center gap-5 self-start rounded-[24px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 px-5 py-4 shadow-sm lg:self-auto">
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
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => openQuickAdd({ scheduled_date: todayKey })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> Add Task
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openFocusStudio(activeOrNextTask?.task ?? null)
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-secondary)]"
                  title="Enter Ambient Focus Studio"
                >
                  <Headphones className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                  Focus
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Pulse & Morning Intention Bar */}
        <div className="relative mt-6 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-5 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                <HeartHandshake className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Daily Pulse:
              </span>
              <span className="text-[var(--text-muted)]">
                {activeMoodMeta.hint}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_OPTIONS.map((m) => {
                const selected = activeMood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      void upsertDailyCheckin({
                        checkin_date: todayKey,
                        mood: m.id,
                      })
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleSaveIntention}
            className="flex items-center gap-2 lg:col-span-6"
          >
            <input
              type="text"
              value={intentionDraft}
              onChange={(e) => setIntentionDraft(e.target.value)}
              placeholder="Today's anchor intention (e.g., Protect 2 calm hours before noon)..."
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingIntention}
              className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-primary)] disabled:opacity-50"
            >
              {savingIntention ? "..." : "Set Anchor"}
            </button>
          </form>
        </div>
      </section>

      {/* Dedicated Pro Wellbeing Launchpad (auto-surfaced for Pro & Admin) */}
      {hasProAccess && (
        <section className="surface-card flex flex-wrap items-center justify-between gap-4 border border-[var(--accent-primary)]/30 p-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              {isStrictLocked ? (
                <Lock className="h-5 w-5" />
              ) : (
                <Shield className="h-5 w-5" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Wellbeing &amp; Distraction Shield Space
                </p>
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                  {isStrictLocked ? "Strict Lock Running" : "Pro Active"}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {isStrictLocked && strictLock
                  ? `${strictLock.label} locked until ${new Date(
                      strictLock.endsAtMs
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}.`
                  : activeShieldRules.length > 0
                  ? `${activeShieldRules.length} feed/app shield${
                      activeShieldRules.length === 1 ? "" : "s"
                    } enabled (${activeShieldRules
                      .slice(0, 2)
                      .map((r) => r.target_name)
                      .join(", ")}).`
                  : "Manage Reels/Shorts blocking, Strict Focus Timers, App Limits, and Insights."}
              </p>
            </div>
          </div>

          <Link
            href="/wellbeing"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Open Wellbeing Space
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      )}

      {/* Natural Language Quick-Capture Bar */}
      <section className="surface-card p-4 sm:p-5">
        <form onSubmit={handleNaturalSubmit} className="space-y-2.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Wand2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent-primary)]" />
              <input
                type="text"
                value={naturalText}
                onChange={(e) => setNaturalText(e.target.value)}
                placeholder="Type naturally: 'Deep focus on 2027 plan tomorrow at 9am for 90m #DeepFocus !high'"
                className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!parsedNatural || creatingNatural}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95 disabled:opacity-50"
            >
              {creatingNatural ? "Scheduling..." : "Instant Schedule"}
            </button>
          </div>

          {parsedNatural && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">
                &ldquo;{parsedNatural.title}&rdquo;
              </span>
              <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">
                {parsedNatural.scheduledDate === todayKey
                  ? "Today"
                  : formatShortDate(parsedNatural.scheduledDate)}
              </span>
              <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">
                {parsedNatural.startTime
                  ? `${formatTime(parsedNatural.startTime, profile.time_format)}${
                      parsedNatural.endTime
                        ? ` – ${formatTime(parsedNatural.endTime, profile.time_format)}`
                        : ""
                    }`
                  : "Anytime"}
              </span>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5">
                {parsedNatural.category}
              </span>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 capitalize text-[var(--accent-primary)]">
                {parsedNatural.priority}
              </span>
            </div>
          )}
        </form>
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
                  {timedTasks.length}{" "}
                  {timedTasks.length === 1 ? "block" : "blocks"}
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
                  {anytimeTasks.length}{" "}
                  {anytimeTasks.length === 1 ? "item" : "items"}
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

      {/* Calm Companion Row: Daily Habits + 2027 North Star & Living Forest */}
      {settings.feature_goals_habits && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Daily Habits Check-In */}
          <div className="surface-card flex flex-col justify-between space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <Repeat className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Daily Habits
              </h2>
              <Link
                href="/goals"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Manage <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {habits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 p-4 text-xs text-[var(--text-secondary)]">
                No daily habits yet.{" "}
                <Link
                  href="/goals"
                  className="font-semibold text-[var(--accent-primary)] underline"
                >
                  Create your daily rituals
                </Link>{" "}
                to grow your Forest every day.
              </div>
            ) : (
              <div className="space-y-2">
                {habits.slice(0, 5).map((habit) => {
                  const doneToday = isHabitDoneOnDate(
                    habit.id,
                    habitLogs,
                    todayKey
                  );
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => void toggleHabitDate(habit, todayKey)}
                      className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5 text-left transition hover:border-[var(--accent-secondary)]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                            doneToday
                              ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
                              : "border-[var(--border-strong)]"
                          }`}
                        >
                          {doneToday && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className={`text-sm font-medium ${
                            doneToday
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {habit.title}
                        </span>
                      </div>
                      {habit.cue && (
                        <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                          {habit.cue}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2027 North Star Goal + Forest Growth */}
          <div className="surface-card flex flex-col justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <Trees className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                2027 Goal &amp; Forest
              </h2>
              <Link
                href="/goals"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Open Sanctuary <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
              <div className="min-w-0 flex-1 space-y-2">
                {primaryGoal ? (
                  <>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                      <Compass className="h-3.5 w-3.5" />
                      {primaryGoal.target_year} North Star
                    </div>
                    <p className="truncate font-editorial text-2xl text-[var(--text-primary)]">
                      {primaryGoal.title}
                    </p>
                    {nextGoalStep ? (
                      <button
                        type="button"
                        onClick={() => void toggleGoalStep(nextGoalStep)}
                        className="inline-flex max-w-full items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-left text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--border-strong)]" />
                        <span className="truncate">
                          Next step: {nextGoalStep.title}
                        </span>
                      </button>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)]">
                        {primarySteps.length === 0
                          ? "Break this goal into smaller steps in Goals & Forest."
                          : "All steps completed — celebrate this milestone!"}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="font-editorial text-2xl text-[var(--text-primary)]">
                      Your Living Forest
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {forest.stageLabel} · {forest.nextStageHint}
                    </p>
                    <Link
                      href="/goals"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      Pick your one big 2027 goal →
                    </Link>
                  </>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[var(--text-muted)]">
                  <span className="tabular-time inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-medium text-[var(--text-primary)]">
                    {forest.stageLabel}
                  </span>
                  <span className="tabular-time inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-[var(--accent-primary)]" />
                    {forest.activeStreak}d streak · {forest.treesGrown} trees
                  </span>
                </div>
              </div>

              <div className="shrink-0">
                <ForestTreeArtwork
                  stage={forest.todaySummary.stage}
                  species={forest.todaySummary.species}
                  size={84}
                />
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
