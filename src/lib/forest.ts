import { addDays, getTodayKey } from "@/lib/date";
import type {
  GoalStepRecord,
  HabitLogRecord,
  HabitRecord,
  NotToDoItem,
  NotToDoLog,
  TaskRecord,
} from "@/types/aurelia";

export type TreeStage = 0 | 1 | 2 | 3 | 4;
export type TreeSpecies = "pine" | "olive" | "cypress" | "cedar" | "sakura";

export interface DailyForestSummary {
  date: string;
  tasksCompleted: number;
  habitsCompleted: number;
  stepsCompleted: number;
  boundariesKept: number;
  points: number;
  stage: TreeStage;
  species: TreeSpecies;
}

export interface ForestMetrics {
  todaySummary: DailyForestSummary;
  days: DailyForestSummary[];
  treesGrown: number;
  activeStreak: number;
  bestStreak: number;
  totalPoints: number;
  stageLabel: string;
  nextStageHint: string;
}

export const STAGE_LABELS: Record<TreeStage, string> = {
  0: "Resting Seed",
  1: "First Sprout",
  2: "Steady Sapling",
  3: "Full Canopy",
  4: "Golden Bloom",
};

export function pointsToStage(points: number): TreeStage {
  if (points <= 0) return 0;
  if (points <= 2) return 1;
  if (points <= 4) return 2;
  if (points <= 6) return 3;
  return 4;
}

/**
 * Computes habit streak ending at anchorDate (inclusive if done today,
 * or ending yesterday so a morning streak isn't lost before check-in).
 */
export function computeHabitStreak(
  habitId: number,
  habitLogs: HabitLogRecord[],
  anchorDate = getTodayKey()
): number {
  const completedDates = new Set(
    habitLogs
      .filter((l) => l.habit_id === habitId && l.completed)
      .map((l) => l.log_date)
  );

  let streak = 0;
  let cursor = completedDates.has(anchorDate)
    ? anchorDate
    : addDays(anchorDate, -1);

  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Counts how many days within the 7-day window ending at anchorDate the habit was completed. */
export function computeHabitWeeklyProgress(
  habitId: number,
  habitLogs: HabitLogRecord[],
  anchorDate = getTodayKey()
): number {
  const start = addDays(anchorDate, -6);
  const dates = new Set(
    habitLogs
      .filter(
        (l) =>
          l.habit_id === habitId &&
          l.completed &&
          l.log_date >= start &&
          l.log_date <= anchorDate
      )
      .map((l) => l.log_date)
  );
  return dates.size;
}

function chooseSpecies(
  dateKey: string,
  tasksCompleted: number,
  habitsCompleted: number,
  stepsCompleted: number,
  boundariesKept: number
): TreeSpecies {
  if (stepsCompleted > 0) return "sakura";
  if (boundariesKept > tasksCompleted && boundariesKept >= habitsCompleted) {
    return "cedar";
  }
  if (habitsCompleted > tasksCompleted) return "olive";
  if (tasksCompleted >= 3) return "pine";
  const hash = dateKey
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return (["pine", "olive", "cypress"] as TreeSpecies[])[hash % 3];
}

/**
 * Deterministically aggregates real persisted tasks, habits, goal steps, and boundaries
 * into daily Forest growth stages and consistency metrics.
 */
export function computeForestMetrics(params: {
  tasks: TaskRecord[];
  habitLogs: HabitLogRecord[];
  goalSteps: GoalStepRecord[];
  boundaries: NotToDoItem[];
  boundaryLogs: NotToDoLog[];
  anchorDate?: string;
  windowDays?: number;
}): ForestMetrics {
  const anchorDate = params.anchorDate ?? getTodayKey();
  const windowDays = params.windowDays ?? 35;

  const taskByDate = new Map<string, number>();
  for (const t of params.tasks) {
    if (t.status !== "completed") continue;
    const day = t.completed_at
      ? t.completed_at.slice(0, 10)
      : t.scheduled_date;
    taskByDate.set(day, (taskByDate.get(day) ?? 0) + 1);
  }

  const habitByDate = new Map<string, number>();
  for (const l of params.habitLogs) {
    if (!l.completed) continue;
    habitByDate.set(l.log_date, (habitByDate.get(l.log_date) ?? 0) + 1);
  }

  const stepByDate = new Map<string, number>();
  for (const s of params.goalSteps) {
    if (!s.is_done || !s.completed_at) continue;
    const day = s.completed_at.slice(0, 10);
    stepByDate.set(day, (stepByDate.get(day) ?? 0) + 1);
  }

  const boundaryByDate = new Map<string, number>();
  const seenBoundaryDay = new Set<string>();
  for (const l of params.boundaryLogs) {
    if (!l.kept) continue;
    const key = `${l.item_id}:${l.log_date}`;
    if (seenBoundaryDay.has(key)) continue;
    seenBoundaryDay.add(key);
    boundaryByDate.set(l.log_date, (boundaryByDate.get(l.log_date) ?? 0) + 1);
  }
  for (const b of params.boundaries) {
    if (!b.kept_status || b.is_recurring) continue;
    const key = `${b.id}:${b.date}`;
    if (seenBoundaryDay.has(key)) continue;
    seenBoundaryDay.add(key);
    boundaryByDate.set(b.date, (boundaryByDate.get(b.date) ?? 0) + 1);
  }

  const buildDaySummary = (date: string): DailyForestSummary => {
    const tasksCompleted = taskByDate.get(date) ?? 0;
    const habitsCompleted = habitByDate.get(date) ?? 0;
    const stepsCompleted = stepByDate.get(date) ?? 0;
    const boundariesKept = boundaryByDate.get(date) ?? 0;
    const points =
      tasksCompleted +
      habitsCompleted * 2 +
      stepsCompleted * 2 +
      boundariesKept;
    const stage = pointsToStage(points);
    const species = chooseSpecies(
      date,
      tasksCompleted,
      habitsCompleted,
      stepsCompleted,
      boundariesKept
    );
    return {
      date,
      tasksCompleted,
      habitsCompleted,
      stepsCompleted,
      boundariesKept,
      points,
      stage,
      species,
    };
  };

  const days: DailyForestSummary[] = [];
  for (let offset = -(windowDays - 1); offset <= 0; offset += 1) {
    days.push(buildDaySummary(addDays(anchorDate, offset)));
  }

  const todaySummary = buildDaySummary(anchorDate);

  // Collect all active dates across history for accurate streak & lifetime totals
  const allDates = new Set<string>([
    ...taskByDate.keys(),
    ...habitByDate.keys(),
    ...stepByDate.keys(),
    ...boundaryByDate.keys(),
  ]);

  let treesGrown = 0;
  let totalPoints = 0;
  const activeDates: string[] = [];

  for (const d of allDates) {
    if (d > anchorDate) continue;
    const summary = buildDaySummary(d);
    if (summary.points > 0) {
      treesGrown += 1;
      totalPoints += summary.points;
      activeDates.push(d);
    }
  }

  const activeSet = new Set(activeDates);
  let activeStreak = 0;
  let cursor = activeSet.has(anchorDate) ? anchorDate : addDays(anchorDate, -1);
  while (activeSet.has(cursor)) {
    activeStreak += 1;
    cursor = addDays(cursor, -1);
  }

  activeDates.sort();
  let bestStreak = 0;
  let running = 0;
  let prev: string | null = null;
  for (const d of activeDates) {
    if (prev && addDays(prev, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prev = d;
  }

  const pts = todaySummary.points;
  let nextStageHint = "Complete 1 task, habit, step, or boundary to sprout today's tree.";
  if (pts >= 7) {
    nextStageHint = "Golden Bloom reached — your forest thrives today.";
  } else if (pts >= 5) {
    nextStageHint = `${7 - pts} more growth pts to reach Golden Bloom.`;
  } else if (pts >= 3) {
    nextStageHint = `${5 - pts} more growth pts for Full Canopy.`;
  } else if (pts >= 1) {
    nextStageHint = `${3 - pts} more growth pts for Steady Sapling.`;
  }

  return {
    todaySummary,
    days,
    treesGrown,
    activeStreak,
    bestStreak,
    totalPoints,
    stageLabel: STAGE_LABELS[todaySummary.stage],
    nextStageHint,
  };
}

/** Check if a habit has already been logged today. */
export function isHabitDoneOnDate(
  habitId: number,
  habitLogs: HabitLogRecord[],
  dateKey = getTodayKey()
): boolean {
  return habitLogs.some(
    (l) => l.habit_id === habitId && l.log_date === dateKey && l.completed
  );
}

export type { HabitRecord };
