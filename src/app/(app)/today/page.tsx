"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CloudFog,
  CloudRain,
  CloudSun,
  Compass,
  Flame,
  Headphones,
  Lock,
  Music2,
  ShieldCheck,
  Sun,
  Trees,
  VolumeX,
  Wand2,
  Wind,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { WellbeingCard } from "@/components/wellbeing/WellbeingCard";
import { petalShower } from "@/components/scenery/PetalBurst";
import { EveningLineCard } from "@/components/care/EveningLineCard";
import { MoveCard } from "@/components/care/MoveCard";
import { SleepCard } from "@/components/care/SleepCard";
import { StepsCard } from "@/components/care/StepsCard";
import { WaterCard } from "@/components/care/WaterCard";
import { WeekCard } from "@/components/care/WeekCard";
import { LivingPond } from "@/components/pond/LivingPond";
import { TaskCard } from "@/components/tasks/TaskCard";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { DayFlower } from "@/components/scenery/DayFlower";
import {
  LivingScene,
  type SceneWeather,
} from "@/components/scenery/LivingScene";
import {
  formatEditorialDate,
  formatShortDate,
  formatTime,
  getDurationMinutes,
  timeToMinutes,
} from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { isHabitDoneOnDate } from "@/lib/forest";
import { Edited } from "@/lib/instantEdits";
import { parseNaturalTaskInput } from "@/lib/naturalLanguage";
import { getReminderSongLabel } from "@/lib/reminderMelody";
import { resolveReminderSongId, type MoodPulse } from "@/types/aurelia";

const SHORTCUT_CLASS =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]";

/** Checking in with a mood also changes the weather over today's landscape. */
const MOOD_OPTIONS: {
  id: MoodPulse;
  label: string;
  hint: string;
  weather: SceneWeather;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}[] = [
  { id: "calm", label: "Calm", hint: "Move steadily through what matters.", weather: "calm", icon: CloudSun, color: "--leaf" },
  { id: "focused", label: "Focused", hint: "Protect your deep blocks fiercely.", weather: "clear", icon: Sun, color: "--bloom-2" },
  { id: "energized", label: "Energized", hint: "Great day to tackle a bold milestone.", weather: "breeze", icon: Wind, color: "--bloom-1" },
  { id: "tired", label: "Low energy", hint: "Protect 1 priority block and release the rest.", weather: "mist", icon: CloudFog, color: "--petal-3" },
  { id: "overwhelmed", label: "Overwhelmed", hint: "Shrink the day to one small next step.", weather: "rain", icon: CloudRain, color: "--bloom-4" },
];

export default function TodayPage() {
  const {
    live,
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
  // Hidden until the database has been updated to hold them.
  const countsSteps = dailyCheckins.length === 0 || dailyCheckins[0].steps !== undefined;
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

  const inProgressCount = todayTasks.filter((t) => t.status === "in_progress").length;

  // The last task of the day brings down a shower of petals.
  const openTasks = todayTasks.length - completedCount;
  const lastOpen = useRef<{ day: string; open: number } | null>(null);
  useEffect(() => {
    const before = lastOpen.current;
    if (before?.day === todayKey && before.open > 0 && openTasks === 0 && completedCount > 0) {
      petalShower();
    }
    lastOpen.current = { day: todayKey, open: openTasks };
  }, [completedCount, openTasks, todayKey]);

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

  const lastStepTap = useRef(-Infinity);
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
    <div className="space-y-5 sm:space-y-7">
      {/* The day as a landscape: the sun climbs and petals open as tasks finish */}
      <section className="world-head">
        <LivingScene
          className="world -z-10"
          height="19rem"
          rise={todayTasks.length === 0 ? 0.35 : 0.1 + (completionPct / 100) * 0.9}
          bloom={todayTasks.length === 0 ? 0.4 : 0.25 + (completionPct / 100) * 0.75}
          weather={activeMoodMeta.weather}
          orbX={775}
        />

        <div className="world-words relative px-2 pb-52 pt-2 sm:px-3 sm:pb-16 md:min-h-[440px] md:pr-72 md:max-[879px]:pb-56 md:max-[879px]:pr-8 lg:pr-80">
          <p className="text-[15px] font-bold text-[var(--text-primary)]">
            {formatEditorialDate(todayKey)}
          </p>
          <h1 className="font-editorial mt-1.5 text-[clamp(1.75rem,9.2vw,2.625rem)] leading-[1.04] text-[var(--text-primary)] sm:text-6xl md:max-[879px]:text-[2.625rem]">
            {/* Two lines on phones from the start, so nothing jumps when the greeting is known */}
            {greeting}, <br className="sm:hidden" />
            <span className="swash">{firstName}</span>
          </h1>
          <p className="tabular-time mt-6 min-h-[3.25em] max-w-md text-base font-medium sm:min-h-0 sm:max-md:max-w-[17.5rem] leading-relaxed text-[var(--text-primary)]">
            {todayTasks.length === 0
              ? "Your meadow is open. Plant one thing you want to do today."
              : completedCount === todayTasks.length
              ? "Everything is in full bloom. The rest of the day is yours."
              : `${todayTasks.length - completedCount} of ${todayTasks.length} ${
                  todayTasks.length === 1 ? "task" : "tasks"
                } still to bloom${
                  totalFocusMinutes > 0
                    ? `, with ${(totalFocusMinutes / 60).toFixed(1)} hours planned`
                    : ""
                }.`}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px] font-bold text-[var(--text-primary)] sm:max-md:max-w-[17.5rem]">
            {todayTasks.length > 0 && (
              <span className="tabular-time inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3">
                <CheckCircle2 className="h-4 w-4 text-[var(--accent-secondary)]" />
                {completionPct}% complete
              </span>
            )}
            {inProgressCount > 0 && (
              <span className="inline-flex min-h-8 items-center gap-2 rounded-full bg-[var(--bg-surface)] px-3">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent-primary)]" />
                {inProgressCount} active<span className="md:max-lg:hidden"> right now</span>
              </span>
            )}
            <Link
              href="/wellbeing"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 transition hover:-translate-y-0.5"
            >
              {isStrictLocked ? (
                <Lock className="h-4 w-4 text-[var(--accent-primary)]" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" />
              )}
              {isStrictLocked
                ? "Strict lock on"
                : hasProAccess && activeShieldRules.length === 0
                ? "Digital Wellbeing"
                : hasProAccess
                ? `${activeShieldRules.length} ${activeShieldRules.length === 1 ? "shield" : "shields"} on`
                : "Digital Wellbeing, Pro"}
            </Link>
          </div>

          {/* One line from tablets up, whatever comes next, so a tick further down moves nothing */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:max-md:max-w-[17.5rem] md:flex-nowrap">
            <button
              type="button"
              onClick={() => openQuickAdd({ scheduled_date: todayKey })}
              className="btn-bloom inline-flex min-h-12 shrink-0 items-center gap-2 bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]"
            >
              <CalendarPlus className="h-4 w-4" /> Add task
            </button>
            <button
              type="button"
              onClick={() => openFocusStudio(activeOrNextTask?.task ?? null)}
              title="Enter Ambient Focus Studio"
              className="inline-flex min-h-12 min-w-0 max-w-full items-center gap-2 rounded-full bg-[var(--bg-surface)] px-5 text-sm font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 active:scale-[0.97]"
            >
              <Headphones className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
              {activeOrNextTask ? (
                <span className="truncate sm:max-w-64">
                  {activeOrNextTask.mode === "now" ? "Now: " : "Next: "}
                  {activeOrNextTask.task.title}
                </span>
              ) : (
                "Focus"
              )}
            </button>
          </div>
        </div>

        <DayFlower
          total={todayTasks.length}
          done={completedCount}
          className="pointer-events-none absolute -bottom-7 right-4 h-56 w-auto sm:right-8 sm:h-72 md:right-6 md:h-[390px] md:max-[879px]:h-56 lg:right-10"
        />
      </section>

      {/* Habits as lily pads, with fish that follow your finger */}
      {settings.feature_goals_habits && (
        <LivingPond
          dateKey={todayKey}
          habits={habits}
          isDone={(habit) => isHabitDoneOnDate(habit.id, habitLogs, todayKey)}
          loading={loadingData}
          onToggle={(habit) => void toggleHabitDate(habit, todayKey)}
        />
      )}

      {/* Mood, intention and shortcuts */}
      <section className="surface-card card-sprig p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
              How is your weather today?
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {activeMoodMeta.hint}
            </p>
            <div
              role="group"
              aria-label="Mood"
              className="mt-3 grid grid-cols-5 gap-1"
            >
              <Edited edits={live.checkins} id={todayKey}>
                {(edit) =>
                  MOOD_OPTIONS.map((m) => {
                    const selected = (edit?.mood ?? activeMood) === m.id;
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          void upsertDailyCheckin({
                            checkin_date: todayKey,
                            mood: m.id,
                          })
                        }
                        className={`flex min-w-0 flex-col items-center gap-1.5 rounded-[20px] px-0.5 py-2 text-center text-xs leading-tight transition active:scale-95 ${
                          selected
                            ? "bg-[var(--bg-subtle)] font-bold text-[var(--text-primary)]"
                            : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <span
                          className="petal-badge flex h-12 w-12 items-center justify-center transition"
                          style={{
                            background: selected
                              ? `var(${m.color})`
                              : `color-mix(in srgb, var(${m.color}) 28%, transparent)`,
                            color: selected ? "#241430" : "var(--text-primary)",
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="max-w-full max-[400px]:text-[11px]">{m.label}</span>
                      </button>
                    );
                  })
                }
              </Edited>
            </div>
          </div>

          <form onSubmit={handleSaveIntention}>
            <label
              htmlFor="today-intention"
              className="font-editorial text-2xl text-[var(--text-primary)]"
            >
              Today&apos;s intention
            </label>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              One sentence to come back to.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <input
                id="today-intention"
                type="text"
                value={intentionDraft}
                maxLength={300}
                onChange={(e) => setIntentionDraft(e.target.value)}
                placeholder="Protect 2 calm hours before noon"
                className="min-h-12 w-full min-w-0 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingIntention}
                className="min-h-12 shrink-0 rounded-full bg-[var(--bg-subtle)] px-5 text-sm font-bold text-[var(--text-primary)] transition hover:brightness-95 active:scale-[0.97] disabled:opacity-50"
              >
                {savingIntention ? "Saving" : "Set"}
              </button>
            </div>
          </form>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          {leftOutCount > 0 && (
            <Link href="/left-out" className={SHORTCUT_CLASS}>
              <ArrowRight className="h-4 w-4 text-[var(--accent-primary)]" />
              {leftOutCount} from earlier days
            </Link>
          )}
          {settings.feature_not_to_do && todayBoundaries.length > 0 && (
            <Link href="/boundaries" className={SHORTCUT_CLASS}>
              <Ban className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="tabular-time">
                {keptTodayCount} of {todayBoundaries.length} boundaries kept
              </span>
            </Link>
          )}
          <Link href="/settings?open=reminder-song" className={SHORTCUT_CLASS}>
            {resolveReminderSongId(profile.reminder_song) === "off" ? (
              <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <Music2 className="h-4 w-4 text-[var(--accent-primary)]" />
            )}
            {getReminderSongLabel(
              resolveReminderSongId(profile.reminder_song),
              reminderPlayback.customSongName
            )}
          </Link>
        </div>
      </section>

      {/* Digital Wellbeing, the Pro space */}
      <WellbeingCard />

      {/* Natural Language Quick-Capture Bar */}
      <section className="surface-card p-4 sm:p-5">
        <form onSubmit={handleNaturalSubmit} className="space-y-3">
          <label
            htmlFor="today-quick-line"
            className="font-editorial block text-2xl text-[var(--text-primary)]"
          >
            Plant something new
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Wand2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent-primary)]" />
              <input
                id="today-quick-line"
                type="text"
                value={naturalText}
                maxLength={300}
                onChange={(e) => setNaturalText(e.target.value)}
                placeholder="Water the roses tomorrow at 9am for 30m"
                className="min-h-12 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-11 pr-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!parsedNatural || creatingNatural}
              className="btn-bloom inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-ink)] disabled:opacity-50"
            >
              {creatingNatural ? "Planting..." : "Schedule it"}
            </button>
          </div>

          {parsedNatural && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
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
        <div className="surface-card card-sprig flex flex-col items-center justify-center px-6 py-12 text-center">
          <ForestTreeArtwork stage={1} size={120} />
          <h2 className="font-editorial mt-2 text-3xl text-[var(--text-primary)]">
            Nothing planted yet
          </h2>
          <p className="mt-2 max-w-md text-[15px] text-[var(--text-secondary)]">
            Add your first task for today, with a time if you like. You can also
            press{" "}
            <kbd className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-semibold">
              ⌘K
            </kbd>{" "}
            from anywhere.
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd({ scheduled_date: todayKey })}
            className="btn-bloom mt-6 rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)]"
          >
            Plant today&apos;s first task
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {timedTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
                  <Clock className="h-5 w-5 text-[var(--accent-primary)]" /> On the clock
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
                <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
                  <CheckCircle2 className="h-5 w-5 text-[var(--accent-primary)]" /> Anytime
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

      {/* Looking after yourself. The key starts each card fresh at midnight. */}
      <div key={todayKey} className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <WaterCard
          glasses={todayCheckin?.water_glasses ?? 0}
          disabled={loadingData}
          onSave={(water_glasses) =>
            upsertDailyCheckin({ checkin_date: todayKey, water_glasses }, null)
          }
        />
        <SleepCard
          dateKey={todayKey}
          minutes={todayCheckin?.sleep_minutes ?? null}
          checkins={dailyCheckins}
          disabled={loadingData}
          onSave={(sleep_minutes) =>
            upsertDailyCheckin({ checkin_date: todayKey, sleep_minutes }, null)
          }
        />
        <div className="grid sm:col-span-2 xl:col-span-1">
          <EveningLineCard
            dateKey={todayKey}
            line={todayCheckin?.reflection ?? ""}
            checkins={dailyCheckins}
            disabled={loadingData}
            onSave={(reflection) =>
              upsertDailyCheckin({ checkin_date: todayKey, reflection }, "Your line is kept")
            }
          />
        </div>
        {countsSteps && (
          <>
            <div className="grid md:max-lg:col-span-2">
              <StepsCard
                steps={todayCheckin?.steps ?? 0}
                disabled={loadingData}
                onSave={(steps) => upsertDailyCheckin({ checkin_date: todayKey, steps }, null)}
              />
            </div>
            <div className="grid md:max-lg:col-span-2">
              <MoveCard
                dateKey={todayKey}
                today={todayCheckin}
                checkins={dailyCheckins}
                disabled={loadingData}
                onSave={(patch, message) =>
                  upsertDailyCheckin({ checkin_date: todayKey, ...patch }, message)
                }
              />
            </div>
          </>
        )}
        <div className="grid sm:col-span-2 xl:col-span-1">
          <WeekCard dateKey={todayKey} checkins={dailyCheckins} withSteps={countsSteps} />
        </div>
      </div>

      {/* The one big goal and the forest it grows */}
      {settings.feature_goals_habits && (
          <div className="surface-card flex flex-col justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
                <Trees className="h-5 w-5 text-[var(--accent-secondary)]" />
                Goal &amp; forest
              </h2>
              <Link
                href="/goals"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Open <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="relative isolate flex items-end justify-between gap-2 overflow-hidden rounded-[22px] p-3 pt-4 sm:p-4">
              <LivingScene simple height="9rem" className="-z-10" />
              <div className="mb-1 min-w-0 max-w-md flex-1 space-y-2 rounded-[18px] bg-[var(--bg-surface)] p-3.5">
                {primaryGoal ? (
                  <>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
                      <Compass className="h-3.5 w-3.5" />
                      {primaryGoal.target_year} North Star
                    </div>
                    <p className="truncate font-editorial text-2xl text-[var(--text-primary)]">
                      {primaryGoal.title}
                    </p>
                    {nextGoalStep ? (
                      <button
                        type="button"
                        data-bloom=""
                        onClick={(e) => {
                          // The next step takes this place at once, so a double tap must not tick it too.
                          if (e.timeStamp - lastStepTap.current < 700) return;
                          lastStepTap.current = e.timeStamp;
                          void toggleGoalStep(nextGoalStep);
                        }}
                        className="inline-flex max-w-full items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-left text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <Edited edits={live.steps} id={nextGoalStep.id}>
                          {(edit) => (
                            <span
                              className={`h-3.5 w-3.5 shrink-0 rounded-full border ${
                                edit?.is_done
                                  ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]"
                                  : "border-[var(--border-strong)]"
                              }`}
                            />
                          )}
                        </Edited>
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

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[var(--text-muted)]">
                  <span className="tabular-time inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 font-medium text-[var(--text-primary)]">
                    {forest.stageLabel}
                  </span>
                  <span className="tabular-time inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-[var(--accent-primary)]" />
                    {forest.activeStreak}d streak · {forest.treesGrown} trees
                  </span>
                </div>
              </div>

              <div className="-mr-2 shrink-0">
                <ForestTreeArtwork
                  stage={forest.todaySummary.stage}
                  species={forest.todaySummary.species}
                  size={118}
                />
              </div>
            </div>
          </div>
      )}
    </div>
  );
}
