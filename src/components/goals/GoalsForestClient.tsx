"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarPlus,
  Check,
  Compass,
  Flame,
  Plus,
  Repeat,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  Trash2,
  Trees,
} from "lucide-react";
import { SceneHeader } from "@/components/scenery/SceneHeader";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { dayId, Edited } from "@/lib/instantEdits";
import { LivingScene } from "@/components/scenery/LivingScene";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { addDays, formatShortDate } from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import {
  computeHabitStreak,
  computeHabitWeeklyProgress,
  isHabitDoneOnDate,
  STAGE_LABELS,
  type DailyForestSummary,
} from "@/lib/forest";
import { COLOR_LABELS, DEFAULT_CATEGORIES } from "@/lib/themes";
import type { ColorLabel, GoalRecord, GoalStepRecord } from "@/types/aurelia";

const HABIT_SUGGESTIONS = [
  { title: "20m Morning Walk", cue: "After waking up", category: "Health" },
  { title: "Read 15 Pages", cue: "With afternoon tea", category: "Study" },
  { title: "90m Deep Focus Block", cue: "Before checking messages", category: "Deep Focus" },
  { title: "Evening Reset & Tomorrow Plan", cue: "At 8:30 PM", category: "Personal" },
];

const YEAR_OPTIONS = [2026, 2027, 2028];

export function GoalsForestClient() {
  const {
    settings,
    goals,
    goalSteps,
    habits,
    habitLogs,
    forest,
    openQuickAdd,
    createGoal,
    updateGoal,
    setPrimaryGoal,
    deleteGoal,
    createGoalStep,
    live,
    toggleGoalStep,
    deleteGoalStep,
    createHabit,
    toggleHabitDate,
    deleteHabit,
  } = useAurelia();

  const { todayKey } = useHydratedToday();
  const rolling7Days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(todayKey, i - 6)),
    [todayKey]
  );

  // New Goal composer state
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalWhy, setGoalWhy] = useState("");
  const [goalYear, setGoalYear] = useState(2027);
  const [goalTargetDate, setGoalTargetDate] = useState("2027-06-30");
  const [goalCategory, setGoalCategory] = useState("Personal");
  const [goalColor, setGoalColor] = useState<ColorLabel>("sage");
  const [goalIsPrimary, setGoalIsPrimary] = useState(true);
  const [stepDrafts, setStepDrafts] = useState<string[]>(["", "", ""]);
  const [savingGoal, setSavingGoal] = useState(false);

  // Per-goal quick step add inputs
  const [newStepByGoal, setNewStepByGoal] = useState<Record<number, string>>({});

  // New Habit state
  const [habitTitle, setHabitTitle] = useState("");
  const [habitCue, setHabitCue] = useState("");
  const [habitCategory, setHabitCategory] = useState("Health");
  const [habitTargetWeek, setHabitTargetWeek] = useState(7);
  const [savingHabit, setSavingHabit] = useState(false);

  // Selected woodland day tooltip/inspector
  const [selectedDay, setSelectedDay] = useState<DailyForestSummary | null>(
    null
  );

  const primaryGoal = useMemo(() => {
    const active = goals.filter((g) => g.status !== "archived");
    return active.find((g) => g.is_primary) ?? active[0] ?? null;
  }, [goals]);

  const secondaryGoals = useMemo(
    () =>
      goals.filter(
        (g) => g.status !== "archived" && g.id !== primaryGoal?.id
      ),
    [goals, primaryGoal]
  );

  const stepsForGoal = (goalId: number): GoalStepRecord[] =>
    goalSteps
      .filter((s) => s.goal_id === goalId)
      .sort((a, b) => a.position - b.position || a.id - b.id);

  const completedHabitsToday = useMemo(
    () => habits.filter((h) => isHabitDoneOnDate(h.id, habitLogs, todayKey)).length,
    [habits, habitLogs, todayKey]
  );

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    setSavingGoal(true);
    const created = await createGoal({
      title: goalTitle.trim(),
      why_note: goalWhy.trim(),
      target_year: goalYear,
      target_date: goalTargetDate || null,
      category: goalCategory,
      color_label: goalColor,
      is_primary: goalIsPrimary,
      initialSteps: stepDrafts,
    });
    setSavingGoal(false);
    if (created) {
      setGoalTitle("");
      setGoalWhy("");
      setStepDrafts(["", "", ""]);
      setGoalFormOpen(false);
    }
  };

  const handleAddStep = async (goal: GoalRecord) => {
    const title = (newStepByGoal[goal.id] ?? "").trim();
    if (!title) return;
    const created = await createGoalStep({ goal_id: goal.id, title });
    if (created) {
      setNewStepByGoal((prev) => ({ ...prev, [goal.id]: "" }));
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    setSavingHabit(true);
    const created = await createHabit({
      title: habitTitle.trim(),
      cue: habitCue.trim(),
      category: habitCategory,
      color_label: habitCategory === "Work" ? "terracotta" : "sage",
      target_per_week: habitTargetWeek,
    });
    setSavingHabit(false);
    if (created) {
      setHabitTitle("");
      setHabitCue("");
    }
  };

  if (!settings.feature_goals_habits) {
    return (
      <div className="surface-card flex flex-col items-center justify-center px-6 py-16 text-center">
        <ShieldAlert className="mb-3 h-8 w-8 text-[var(--text-muted)]" />
        <h1 className="font-editorial text-3xl text-[var(--text-primary)]">
          Goals, Habits &amp; Forest Paused
        </h1>
        <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          This workspace module is currently turned off by the system
          administrator.
        </p>
      </div>
    );
  }

  const renderStepList = (goal: GoalRecord) => {
    const steps = stepsForGoal(goal.id);
    const doneCount = steps.filter((s) => s.is_done).length;
    const pct =
      steps.length === 0 ? 0 : Math.round((doneCount / steps.length) * 100);

    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Milestone Progress
            </span>
            <span className="tabular-time font-semibold text-[var(--text-primary)]">
              {doneCount} of {steps.length} steps · {pct}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ type: "spring", stiffness: 160, damping: 24 }}
              className="h-full rounded-full bg-[var(--accent-secondary)]"
            />
          </div>
        </div>

        {steps.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 px-4 py-4 text-xs text-[var(--text-muted)]">
            Break this goal into small, calm weekly or monthly steps below so it
            never feels overwhelming.
          </p>
        ) : (
          <div className="space-y-2">
            {steps.map((step, index) => (
              <div
                key={step.id}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-3.5 py-2.5 transition hover:border-[var(--border-strong)]"
              >
                <Edited edits={live.steps} id={step.id}>
                  {(edit) => {
                    const done = edit?.is_done ?? step.is_done;
                    return (
                      <button
                        type="button"
                        data-bloom={done ? undefined : ""}
                        onClick={() => void toggleGoalStep(step)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          data-bloom-from
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                            done
                              ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
                              : "border-[var(--border-strong)] group-hover:border-[var(--accent-primary)]"
                          }`}
                        >
                          {done && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              done
                                ? "text-[var(--text-muted)] line-through"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            <span className="tabular-time mr-1.5 text-xs text-[var(--text-muted)]">
                              {String(index + 1).padStart(2, "0")}.
                            </span>
                            {step.title}
                          </p>
                          {step.due_date && (
                            <p className="tabular-time text-xs text-[var(--text-muted)]">
                              Target {formatShortDate(step.due_date)}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  }}
                </Edited>

                <div className="flex shrink-0 items-center gap-1">
                  {!step.is_done && (
                    <button
                      type="button"
                      onClick={() =>
                        openQuickAdd({
                          title: step.title,
                          category: goal.category,
                          color_label: goal.color_label,
                          goal_step_id: step.id,
                          scheduled_date: todayKey,
                        })
                      }
                      title="Schedule this step onto Today's Focus"
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                    >
                      <CalendarPlus className="h-3 w-3 text-[var(--accent-primary)]" />
                      <span className="hidden sm:inline">Today</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteGoalStep(step.id)}
                    aria-label="Remove step"
                    className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={newStepByGoal[goal.id] ?? ""}
            maxLength={300}
            onChange={(e) =>
              setNewStepByGoal((prev) => ({
                ...prev,
                [goal.id]: e.target.value,
              }))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleAddStep(goal);
              }
            }}
            placeholder="Add the next small, concrete step..."
            className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleAddStep(goal)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Step
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <SceneHeader
        label="Goals & forest"
        title="One big goal, small daily steps"
        description="Pick your goal for 2027, break it into steps, and watch your forest grow with every steady day."
        prop="flag"
      >
        <p className="flex items-center gap-2.5 text-sm font-semibold text-[var(--text-primary)]">
          <span className="tabular-time font-editorial text-3xl leading-none text-[var(--accent-secondary)]">
            {forest.treesGrown}
          </span>
          trees grown
        </p>
        <p className="flex items-center gap-2.5 text-sm font-semibold text-[var(--text-primary)]">
          <span className="tabular-time font-editorial flex items-center gap-1 text-3xl leading-none text-[var(--accent-primary)]">
            <Flame className="h-6 w-6" />
            {forest.activeStreak}
          </span>
          day streak
        </p>
            <button
              type="button"
              onClick={() => setGoalFormOpen((v) => !v)}
              className="btn-bloom inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-5 py-3 text-sm sm:ml-auto font-semibold text-[var(--accent-primary-ink)]"
            >
              <Plus className="h-4 w-4" />
              {goalFormOpen ? "Close goal form" : "New 2027 goal"}
            </button>
      </SceneHeader>

      {/* New Goal Composer */}
      <AnimatePresence>
        {goalFormOpen && (
          <motion.section
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="surface-card p-6"
          >
            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                  Pick One Big Goal &amp; Break It Down
                </h2>
                <span className="text-xs text-[var(--text-muted)]">
                  Small steps make 2027 calm
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <input
                  required
                  type="text"
                  value={goalTitle}
                  maxLength={300}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="e.g., Launch Aurelia calmly and reach 1,000 happy members"
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none sm:col-span-2"
                />
                <select
                  value={goalYear}
                  onChange={(e) => setGoalYear(Number(e.target.value))}
                  className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  {YEAR_OPTIONS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} Horizon
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={goalTargetDate}
                  onChange={(e) => setGoalTargetDate(e.target.value)}
                  className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={goalWhy}
                maxLength={4000}
                onChange={(e) => setGoalWhy(e.target.value)}
                placeholder="Why this matters to you (calm personal anchor)..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    First Smaller Steps (optional)
                  </p>
                  {stepDrafts.map((draft, i) => (
                    <input
                      key={i}
                      type="text"
                      value={draft}
                      maxLength={300}
                      onChange={(e) =>
                        setStepDrafts((prev) =>
                          prev.map((v, idx) => (idx === i ? e.target.value : v))
                        )
                      }
                      placeholder={`Step ${i + 1} (e.g., ${
                        i === 0
                          ? "Define Q1 milestone & weekly cadence"
                          : i === 1
                          ? "Block 2 deep sessions every Tuesday"
                          : "Ship first calm version to 10 testers"
                      })`}
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setStepDrafts((prev) => [...prev, ""])}
                    className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    + Add another step line
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                      Category &amp; Color
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {DEFAULT_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setGoalCategory(cat)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                            goalCategory === cat
                              ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                              : "border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-[var(--text-secondary)]"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(Object.keys(COLOR_LABELS) as ColorLabel[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGoalColor(key)}
                        className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                          goalColor === key
                            ? "border-[var(--text-primary)] bg-[var(--bg-subtle)] font-semibold"
                            : "border-[var(--border-hairline)]"
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: COLOR_LABELS[key].dot }}
                        />
                        {COLOR_LABELS[key].label}
                      </button>
                    ))}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={goalIsPrimary}
                      onChange={(e) => setGoalIsPrimary(e.target.checked)}
                      className="accent-[var(--accent-primary)]"
                    />
                    Feature as my North Star goal on Today&apos;s Focus
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGoalFormOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="btn-bloom rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60"
                >
                  {savingGoal ? "Saving..." : "Save 2027 Goal"}
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* SECTION 1: North Star 2027 Goal + Steps */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
            <Compass className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            2027 North Star Goal
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            One clear direction, small daily steps
          </span>
        </div>

        {!primaryGoal ? (
          <div className="surface-card flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="petal-badge mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Target className="h-5 w-5" />
            </span>
            <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
              Pick one meaningful goal for 2027
            </h3>
            <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)]">
              Instead of ten competing resolutions, choose one anchor goal and
              break it into calm, doable steps.
            </p>
            <button
              type="button"
              onClick={() => setGoalFormOpen(true)}
              className="btn-bloom mt-5 inline-flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
            >
              <Plus className="h-4 w-4" /> Set My 2027 Goal
            </button>
          </div>
        ) : (
          <div className="surface-card p-6 sm:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-primary)]">
                    <Star className="h-3 w-3" /> {primaryGoal.target_year} North Star
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          COLOR_LABELS[primaryGoal.color_label]?.dot ?? "#5F856D",
                      }}
                    />
                    {primaryGoal.category}
                  </span>
                  {primaryGoal.target_date && (
                    <span className="tabular-time text-xs text-[var(--text-muted)]">
                      Target {formatShortDate(primaryGoal.target_date)}
                    </span>
                  )}
                </div>

                <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                  {primaryGoal.title}
                </h3>
                {primaryGoal.why_note && (
                  <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                    {primaryGoal.why_note}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void updateGoal(primaryGoal.id, {
                      status:
                        primaryGoal.status === "completed"
                          ? "active"
                          : "completed",
                    })
                  }
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    primaryGoal.status === "completed"
                      ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]"
                      : "border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {primaryGoal.status === "completed"
                    ? "Goal Achieved"
                    : "Mark Achieved"}
                </button>
                <button
                  type="button"
                  onClick={() => void deleteGoal(primaryGoal.id)}
                  aria-label="Delete goal"
                  className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {renderStepList(primaryGoal)}
          </div>
        )}

        {secondaryGoals.length > 0 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {secondaryGoals.map((goal) => (
              <div key={goal.id} className="surface-card space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="tabular-time font-semibold">
                        {goal.target_year}
                      </span>
                      <span>·</span>
                      <span>{goal.category}</span>
                    </div>
                    <h4 className="font-editorial mt-0.5 text-2xl text-[var(--text-primary)]">
                      {goal.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void setPrimaryGoal(goal.id)}
                      className="rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                    >
                      Make North Star
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteGoal(goal.id)}
                      aria-label="Delete goal"
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {renderStepList(goal)}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: Daily Habit Tracking Dashboard */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
            <Repeat className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
            Daily Habit Tracking
          </h2>
          <span className="tabular-time text-xs font-medium text-[var(--text-secondary)]">
            {completedHabitsToday}/{habits.length} kept today
          </span>
        </div>

        <div className="surface-card space-y-4 p-5 sm:p-6">
          <form
            onSubmit={handleCreateHabit}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={habitTitle}
              maxLength={300}
              onChange={(e) => setHabitTitle(e.target.value)}
              placeholder="New daily habit (e.g., 20m morning walk)"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:col-span-5"
            />
            <input
              type="text"
              value={habitCue}
              maxLength={300}
              onChange={(e) => setHabitCue(e.target.value)}
              placeholder="Cue (e.g., After coffee)"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none sm:col-span-3"
            />
            <select
              value={habitCategory}
              onChange={(e) => setHabitCategory(e.target.value)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] sm:col-span-2"
            >
              {DEFAULT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={savingHabit}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--accent-secondary)] px-4 py-2 text-xs font-semibold text-[var(--accent-secondary-ink)] transition hover:opacity-95 disabled:opacity-60 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" /> Add Habit
            </button>
          </form>

          {habits.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35 p-5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Start gently — click a calm ritual to add it to your daily habit
                dashboard:
              </p>
              <div className="flex flex-wrap gap-2">
                {HABIT_SUGGESTIONS.map((s) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() =>
                      void createHabit({
                        title: s.title,
                        cue: s.cue,
                        category: s.category,
                        color_label: "sage",
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-secondary)]"
                  >
                    <Plus className="h-3 w-3 text-[var(--accent-secondary)]" />
                    {s.title}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {habits.map((habit) => {
                const doneToday = isHabitDoneOnDate(
                  habit.id,
                  habitLogs,
                  todayKey
                );
                const streak = computeHabitStreak(habit.id, habitLogs, todayKey);
                const weekDone = computeHabitWeeklyProgress(
                  habit.id,
                  habitLogs,
                  todayKey
                );

                return (
                  <div
                    key={habit.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <Edited edits={live.habits} id={dayId(habit.id, todayKey)}>
                        {(edit) => {
                          const done = edit?.completed ?? doneToday;
                          return (
                            <button
                              type="button"
                              data-bloom={done ? undefined : ""}
                              onClick={() => void toggleHabitDate(habit, todayKey)}
                              className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition after:absolute after:-inset-2 ${
                                done
                                  ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
                                  : "border-[var(--border-strong)] hover:border-[var(--accent-secondary)]"
                              }`}
                              aria-label={`Toggle ${habit.title} for today`}
                            >
                              {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </button>
                          );
                        }}
                      </Edited>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              doneToday
                                ? "text-[var(--text-primary)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {habit.title}
                          </span>
                          {streak > 0 && (
                            <span className="tabular-time inline-flex items-center gap-0.5 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary)]">
                              <Flame className="h-3 w-3" /> {streak}d
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {habit.cue ? `${habit.cue} · ` : ""}
                          <span className="tabular-time">
                            {weekDone}/{habit.target_per_week} this week
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      {/* 7-day interactive habit check matrix */}
                      <div className="flex items-center gap-1.5">
                        {rolling7Days.map((dayKey) => {
                          const kept = isHabitDoneOnDate(
                            habit.id,
                            habitLogs,
                            dayKey
                          );
                          const isToday = dayKey === todayKey;
                          const label = new Date(
                            `${dayKey}T12:00:00`
                          ).toLocaleDateString("en-US", { weekday: "narrow" });
                          return (
                            <Edited key={dayKey} edits={live.habits} id={dayId(habit.id, dayKey)}>
                              {(edit) => {
                                const done = edit?.completed ?? kept;
                                return (
                                  <button
                                    type="button"
                                    data-bloom={done ? undefined : ""}
                                    onClick={() => void toggleHabitDate(habit, dayKey)}
                                    title={`${dayKey} — click to toggle`}
                                    className={`relative flex h-7 w-7 after:absolute after:-inset-x-px after:-inset-y-2 flex-col items-center justify-center rounded-lg border text-[11px] font-semibold transition ${
                                      done
                                        ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
                                        : isToday
                                        ? "border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--accent-primary)]"
                                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              }}
                            </Edited>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => void deleteHabit(habit.id)}
                        aria-label={`Delete ${habit.title}`}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3: Motivation Layer — Calm Forest */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
            <Trees className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
            Your forest
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Every completed task, habit, step &amp; boundary grows your grove
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Today's Living Tree Card */}
          <div className="surface-card relative isolate flex min-h-[460px] flex-col items-center justify-between overflow-hidden p-6 text-center lg:col-span-5">
            <LivingScene className="-z-10" height="13.5rem" />
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--accent-secondary)]">
                <Sparkles className="h-3 w-3" /> Today&apos;s Tree
              </span>
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                {forest.stageLabel}
              </h3>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {forest.nextStageHint}
              </p>
            </div>

            <motion.div
              key={`${forest.todaySummary.stage}-${forest.todaySummary.species}`}
              initial={{ scale: 0.9, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 20 }}
              className="mt-auto flex items-center justify-center pb-3"
            >
              <ForestTreeArtwork
                stage={forest.todaySummary.stage}
                species={forest.todaySummary.species}
                size={220}
              />
            </motion.div>

            <div className="grid w-full grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[var(--bg-surface)] px-2 py-2.5">
                <p className="tabular-time text-sm font-bold text-[var(--text-primary)]">
                  {forest.todaySummary.points}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Today pts</p>
              </div>
              <div className="rounded-2xl bg-[var(--bg-surface)] px-2 py-2.5">
                <p className="tabular-time text-sm font-bold text-[var(--text-primary)]">
                  {forest.bestStreak}d
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Best streak</p>
              </div>
              <div className="rounded-2xl bg-[var(--bg-surface)] px-2 py-2.5">
                <p className="tabular-time text-sm font-bold text-[var(--text-primary)]">
                  {forest.totalPoints}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Lifetime pts</p>
              </div>
            </div>
          </div>

          {/* 35-Day Woodland Canopy Grid */}
          <div className="surface-card flex flex-col justify-between space-y-4 p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                  The last 35 days
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Click any day to inspect what grew that tree.
                </p>
              </div>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                +1 task · +2 habit · +2 step · +1 boundary
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {forest.days.map((day) => {
                const isSelected = selectedDay?.date === day.date;
                const isToday = day.date === todayKey;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    title={`${day.date}: ${STAGE_LABELS[day.stage]} (${day.points} pts)`}
                    className={`flex flex-col items-center justify-center rounded-2xl border p-1.5 transition ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                        : isToday
                        ? "border-[var(--accent-secondary)]/55 bg-[var(--bg-canvas)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <ForestTreeArtwork
                      stage={day.stage}
                      species={day.species}
                      size={46}
                    />
                    <span className="tabular-time text-[11px] font-medium text-[var(--text-muted)]">
                      {day.date.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Inspector */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45 px-4 py-3 text-xs">
              {(() => {
                const info = selectedDay ?? forest.todaySummary;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatShortDate(info.date)} · {STAGE_LABELS[info.stage]}
                    </span>
                    <span className="tabular-time text-[var(--text-secondary)]">
                      {info.tasksCompleted} tasks · {info.habitsCompleted} habits ·{" "}
                      {info.stepsCompleted} steps · {info.boundariesKept} boundaries
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
