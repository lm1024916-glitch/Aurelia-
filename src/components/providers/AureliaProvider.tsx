"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  AlertCircle,
  AlarmClock,
  BellRing,
  Info,
  Music2,
  Play,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  addDays,
  formatTime,
  generateSafeId,
  getTodayKey,
  normalizeTimeString,
} from "@/lib/date";
import {
  computeForestMetrics,
  isHabitDoneOnDate,
  type ForestMetrics,
} from "@/lib/forest";
import {
  dayId,
  keepRow,
  useCalmState,
  useInstantEdits,
  withEdits,
  type InstantEdits,
} from "@/lib/instantEdits";
import {
  findDueTaskNotifications,
  playNotificationChime,
  sendBrowserNotification,
  type NotificationChimeKind,
} from "@/lib/notifications";
import {
  clearCustomReminderAudioFile,
  getReminderSongLabel,
  REMINDER_SONG_DURATION_SEC,
  reminderMelodyEngine,
  saveCustomReminderAudioFile,
  saveLastActiveReminderSong,
  type ReminderPlaybackSnapshot,
} from "@/lib/reminderMelody";
import {
  canUseTheme,
  FREE_RECURRING_BOUNDARY_LIMIT,
  isProAccount,
  resolveAllowedTheme,
} from "@/lib/plans";
import { resolveThemeId, THEME_MAP } from "@/lib/themes";
import type { Database, Json } from "@/types/database";
import {
  resolveReminderSongId,
  type AppSettings,
  type ChecklistItem,
  type ColorLabel,
  type DailyCheckinRecord,
  type GoalRecord,
  type GoalStatus,
  type GoalStepRecord,
  type HabitLogRecord,
  type HabitRecord,
  type NotToDoItem,
  type NotToDoLog,
  type ReminderSongId,
  type TaskPriority,
  type TaskRecord,
  type TaskStatus,
  type ThemeId,
  type UserProfile,
} from "@/types/aurelia";

export interface CreateTaskInput {
  title: string;
  content?: string;
  checklist?: ChecklistItem[];
  scheduled_date: string;
  start_time?: string | null;
  end_time?: string | null;
  category?: string;
  color_label?: ColorLabel;
  priority?: TaskPriority;
  status?: TaskStatus;
  is_milestone?: boolean;
  goal_step_id?: number | null;
  reminder_minutes_before?: number | null;
}

export interface UpdateTaskInput {
  title?: string;
  content?: string;
  checklist?: ChecklistItem[];
  scheduled_date?: string;
  start_time?: string | null;
  end_time?: string | null;
  category?: string;
  color_label?: ColorLabel;
  priority?: TaskPriority;
  status?: TaskStatus;
  is_milestone?: boolean;
  goal_step_id?: number | null;
  reminder_minutes_before?: number | null;
  completed_at?: string | null;
}

export interface QuickAddDefaults {
  title?: string;
  category?: string;
  color_label?: ColorLabel;
  goal_step_id?: number | null;
  scheduled_date?: string;
  start_time?: string | null;
  end_time?: string | null;
  editingTask?: TaskRecord | null;
}

export interface CreateGoalInput {
  title: string;
  why_note?: string;
  target_year?: number;
  target_date?: string | null;
  category?: string;
  color_label?: ColorLabel;
  is_primary?: boolean;
  initialSteps?: string[];
}

export interface CreateHabitInput {
  title: string;
  cue?: string;
  category?: string;
  color_label?: ColorLabel;
  target_per_week?: number;
}

export interface TaskNotificationEvent {
  kind: NotificationChimeKind;
  title: string;
  message: string;
  tag?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface ActiveTaskReminder {
  id: string;
  taskId: number | null;
  title: string;
  subtitle: string;
  category?: string;
  timeLabel?: string;
  songId: ReminderSongId;
}

interface ToastItem {
  id: string;
  title?: string;
  message: string;
  tone: "success" | "error" | "info" | "start" | "complete" | "reminder";
  actionLabel?: string;
  onAction?: () => void;
  hasSound?: boolean;
}

/** The parts of a day's check-in to change. The rest stays as it is. */
export type DailyCheckinPatch = Partial<
  Pick<
    DailyCheckinRecord,
    | "checkin_date"
    | "mood"
    | "intention"
    | "reflection"
    | "water_glasses"
    | "sleep_minutes"
    | "steps"
    | "move_minutes"
    | "move_kind"
  >
>;

/** What was just tapped, before the lists below have caught up. */
interface LiveEdits {
  tasks: InstantEdits<number, TaskEdit, TaskRecord>;
  steps: InstantEdits<number, StepEdit, GoalStepRecord>;
  habits: InstantEdits<string, HabitEdit, HabitLogRecord>;
  boundaries: InstantEdits<string, BoundaryEdit, { log: NotToDoLog; item: NotToDoItem | null }>;
  checkins: InstantEdits<string, CheckinEdit, DailyCheckinRecord>;
}

interface AureliaContextValue {
  live: LiveEdits;
  profile: UserProfile;
  settings: AppSettings;
  isSuperAdmin: boolean;
  isPro: boolean;
  theme: ThemeId;
  tasks: TaskRecord[];
  boundaries: NotToDoItem[];
  boundaryLogs: NotToDoLog[];
  goals: GoalRecord[];
  goalSteps: GoalStepRecord[];
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  dailyCheckins: DailyCheckinRecord[];
  forest: ForestMetrics;
  loadingData: boolean;
  quickAddOpen: boolean;
  quickAddDefaults: QuickAddDefaults;
  openQuickAdd: (defaults?: QuickAddDefaults) => void;
  closeQuickAdd: () => void;
  focusStudioOpen: boolean;
  focusStudioTask: TaskRecord | null;
  openFocusStudio: (task?: TaskRecord | null) => void;
  closeFocusStudio: () => void;
  /** False when it could not be changed. */
  setTheme: (nextTheme: ThemeId) => Promise<boolean>;
  refreshAll: (silent?: boolean) => Promise<void>;
  /** With quiet, whoever called it tells the person that it worked. */
  createTask: (input: CreateTaskInput, quiet?: boolean) => Promise<TaskRecord | null>;
  updateTask: (id: number, patch: UpdateTaskInput, quiet?: boolean) => Promise<TaskRecord | null>;
  deleteTask: (id: number, quiet?: boolean) => Promise<boolean>;
  toggleTaskCompleted: (task: TaskRecord) => Promise<void>;
  createBoundary: (input: {
    rule_text: string;
    category: string;
    is_recurring: boolean;
    date?: string;
  }) => Promise<NotToDoItem | null>;
  toggleBoundaryKept: (item: NotToDoItem, dateKey?: string) => Promise<void>;
  deleteBoundary: (id: number) => Promise<boolean>;
  createGoal: (input: CreateGoalInput) => Promise<GoalRecord | null>;
  updateGoal: (
    id: number,
    patch: Partial<
      Pick<
        GoalRecord,
        | "title"
        | "why_note"
        | "target_year"
        | "target_date"
        | "category"
        | "color_label"
        | "is_primary"
        | "status"
      >
    >
  ) => Promise<GoalRecord | null>;
  setPrimaryGoal: (id: number) => Promise<void>;
  deleteGoal: (id: number) => Promise<boolean>;
  createGoalStep: (input: {
    goal_id: number;
    title: string;
    notes?: string;
    due_date?: string | null;
  }) => Promise<GoalStepRecord | null>;
  toggleGoalStep: (step: GoalStepRecord) => Promise<void>;
  deleteGoalStep: (id: number) => Promise<boolean>;
  createHabit: (input: CreateHabitInput) => Promise<HabitRecord | null>;
  /** False when it could not be saved. */
  toggleHabitDate: (habit: HabitRecord, dateKey?: string) => Promise<boolean>;
  deleteHabit: (id: number) => Promise<boolean>;
  upsertDailyCheckin: (
    input: DailyCheckinPatch,
    /** What to say once it is saved. Null says nothing. */
    message?: string | null
  ) => Promise<DailyCheckinRecord | null>;
  updateProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        | "full_name"
        | "avatar_url"
        | "theme_preference"
        | "time_format"
        | "notifications_enabled"
        | "reminder_song"
        | "onboarding_completed"
      >
    >
  ) => Promise<boolean>;
  applySettingsUpdate: (next: AppSettings) => void;
  refreshProfile: () => Promise<UserProfile | null>;
  pushToast: (message: string, tone?: ToastItem["tone"]) => void;
  notifyTaskEvent: (event: TaskNotificationEvent) => void;
  reminderPlayback: ReminderPlaybackSnapshot;
  activeReminder: ActiveTaskReminder | null;
  dismissActiveReminder: () => void;
  previewReminderSong: (songId?: ReminderSongId, label?: string) => void;
  stopReminderSong: () => void;
  triggerTaskReminder: (task: TaskRecord | null, subtitle?: string) => void;
  setReminderSong: (songId: ReminderSongId) => Promise<boolean>;
  uploadCustomReminderSong: (file: File) => Promise<boolean>;
  clearCustomReminderSong: () => Promise<void>;
}

const AureliaContext = createContext<AureliaContextValue | null>(null);

/** The database returns at most 1,000 rows at a time, so ask until none are left. */
async function everyRow<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null }>
): Promise<{ data: T[] | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await page(from, from + 999);
    if (!data) return { data: null };
    rows.push(...data);
    if (data.length < 1000) return { data: rows };
  }
}

function parseChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === "object")
    .map((x) => {
      const obj = x as Record<string, unknown>;
      return {
        id: String(obj.id ?? generateSafeId()),
        text: String(obj.text ?? ""),
        done: Boolean(obj.done),
      };
    });
}

function mapTaskRow(row: Record<string, unknown>): TaskRecord {
  return {
    id: Number(row.id),
    user_id: String(row.user_id),
    title: String(row.title ?? ""),
    content: String(row.content ?? ""),
    checklist: parseChecklist(row.checklist),
    scheduled_date: String(row.scheduled_date),
    start_time: normalizeTimeString(
      row.start_time ? String(row.start_time) : null
    ),
    end_time: normalizeTimeString(row.end_time ? String(row.end_time) : null),
    category: String(row.category ?? "Work"),
    color_label: (row.color_label ?? "terracotta") as ColorLabel,
    priority: (row.priority ?? "medium") as TaskPriority,
    status: (row.status ?? "scheduled") as TaskStatus,
    is_milestone: Boolean(row.is_milestone),
    goal_step_id:
      row.goal_step_id != null ? Number(row.goal_step_id) : null,
    reminder_minutes_before:
      row.reminder_minutes_before === null
        ? null
        : row.reminder_minutes_before !== undefined
        ? Number(row.reminder_minutes_before)
        : 0,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function upsertById<T extends { id: number }>(
  prev: T[],
  incoming: T,
  prepend = false
): T[] {
  const old = prev.find((item) => item.id === incoming.id);
  if (!old) return prepend ? [incoming, ...prev] : [...prev, incoming];
  const row = keepRow(old, incoming);
  return row === old ? prev : prev.map((item) => (item === old ? row : item));
}

/** The browser's own words for "no internet" help nobody. */
function saveProblem(message: string | undefined, fallback: string): string {
  if (!navigator.onLine || /^TypeError|Failed to fetch|Load failed|NetworkError/i.test(message ?? "")) {
    return "No internet, so that was not saved. Please try again.";
  }
  return message || fallback;
}

type TaskEdit = UpdateTaskInput & Partial<Pick<TaskRecord, "completed_at">>;
type StepEdit = Pick<GoalStepRecord, "is_done" | "completed_at">;
type HabitEdit = Pick<HabitLogRecord, "habit_id" | "log_date" | "completed">;
type CheckinEdit = DailyCheckinPatch & Pick<DailyCheckinRecord, "checkin_date">;
type BoundaryEdit = Pick<NotToDoLog, "item_id" | "log_date" | "kept"> &
  Pick<NotToDoItem, "streak_count">;

function upsertManyById<T extends { id: number }>(prev: T[], items: T[]): T[] {
  return items.reduce((acc, item) => upsertById(acc, item), prev);
}

function computeBoundaryStreak(
  itemId: number,
  logs: NotToDoLog[],
  anchorDate: string
): number {
  const keptDates = new Set(
    logs.filter((l) => l.item_id === itemId && l.kept).map((l) => l.log_date)
  );
  let streak = 0;
  let cursor = keptDates.has(anchorDate) ? anchorDate : addDays(anchorDate, -1);
  while (keptDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function AureliaProvider({
  children,
  initialProfile,
  initialSettings,
  isSuperAdmin,
}: {
  children: React.ReactNode;
  initialProfile: UserProfile;
  initialSettings: AppSettings;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const settingsRef = useRef<AppSettings>(initialSettings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const profileRef = useRef<UserProfile>(initialProfile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  const isPro = useMemo(
    () => isProAccount(profile, isSuperAdmin),
    [profile, isSuperAdmin]
  );
  const [theme, setThemeState] = useState<ThemeId>(() =>
    resolveAllowedTheme(
      resolveThemeId(initialProfile.theme_preference),
      initialProfile,
      initialSettings,
      isSuperAdmin
    )
  );
  // What the database has. The lists the pages see are these with the newest taps on top.
  const [savedTasks, setTasks] = useCalmState<TaskRecord[]>([]);
  const [shownTaskEdits, taskEdits] = useInstantEdits<number, TaskEdit, TaskRecord>();
  const tasks = useMemo(
    () => withEdits(savedTasks, shownTaskEdits, (t) => t.id),
    [savedTasks, shownTaskEdits]
  );
  const tasksRef = useRef<TaskRecord[]>([]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  const firedAlertsRef = useRef<Set<string>>(new Set());
  const snoozedRemindersRef = useRef<
    { key: string; taskId: number; triggerAtMs: number }[]
  >([]);
  const [reminderPlayback, setReminderPlayback] =
    useState<ReminderPlaybackSnapshot>(() => reminderMelodyEngine.getSnapshot());
  const [activeReminder, setActiveReminder] =
    useState<ActiveTaskReminder | null>(null);
  const activeReminderRef = useRef<ActiveTaskReminder | null>(null);
  useEffect(() => {
    activeReminderRef.current = activeReminder;
  }, [activeReminder]);
  const [savedBoundaries, setBoundaries] = useCalmState<NotToDoItem[]>([]);
  const [savedBoundaryLogs, setBoundaryLogs] = useCalmState<NotToDoLog[]>([]);
  const [shownBoundaryEdits, boundaryEdits] = useInstantEdits<
    string,
    BoundaryEdit,
    { log: NotToDoLog; item: NotToDoItem | null }
  >();
  const boundaryLogs = useMemo(
    () =>
      withEdits(
        savedBoundaryLogs,
        new Map(
          [...shownBoundaryEdits].map(([key, { item_id, log_date, kept }]) => [
            key,
            { item_id, log_date, kept },
          ])
        ),
        (l) => dayId(l.item_id, l.log_date),
        (edit, i) => ({ ...edit, id: -1 - i, user_id: initialProfile.id, created_at: "" })
      ),
    [initialProfile.id, savedBoundaryLogs, shownBoundaryEdits]
  );
  const boundaries = useMemo(
    () =>
      withEdits(
        savedBoundaries,
        new Map(
          [...shownBoundaryEdits.values()].map((edit) => [
            edit.item_id,
            { kept_status: edit.kept, streak_count: edit.streak_count },
          ])
        ),
        (b) => b.id
      ),
    [savedBoundaries, shownBoundaryEdits]
  );
  const [goals, setGoals] = useCalmState<GoalRecord[]>([]);
  const [savedGoalSteps, setGoalSteps] = useCalmState<GoalStepRecord[]>([]);
  const [shownStepEdits, stepEdits] = useInstantEdits<number, StepEdit, GoalStepRecord>();
  const goalSteps = useMemo(
    () => withEdits(savedGoalSteps, shownStepEdits, (s) => s.id),
    [savedGoalSteps, shownStepEdits]
  );
  const [habits, setHabits] = useCalmState<HabitRecord[]>([]);
  const [savedHabitLogs, setHabitLogs] = useCalmState<HabitLogRecord[]>([]);
  const [shownHabitEdits, habitEdits] = useInstantEdits<string, HabitEdit, HabitLogRecord>();
  const habitLogs = useMemo(
    () =>
      withEdits(
        savedHabitLogs,
        shownHabitEdits,
        (l) => dayId(l.habit_id, l.log_date),
        (edit, i) => ({ ...edit, id: -1 - i, user_id: initialProfile.id, created_at: "" })
      ),
    [initialProfile.id, savedHabitLogs, shownHabitEdits]
  );
  const [savedCheckins, setDailyCheckins] = useCalmState<DailyCheckinRecord[]>([]);
  const [shownCheckinEdits, checkinEdits] = useInstantEdits<string, CheckinEdit, DailyCheckinRecord>();
  const dailyCheckins = useMemo(
    () =>
      withEdits(savedCheckins, shownCheckinEdits, (c) => c.checkin_date, (edit, i) => ({
        id: -1 - i,
        user_id: initialProfile.id,
        mood: "calm" as const,
        intention: "",
        reflection: "",
        water_glasses: 0,
        sleep_minutes: null,
        // Left out while the database cannot hold them yet, like in the saved rows.
        ...(savedCheckins.length > 0 && savedCheckins[0].steps === undefined
          ? {}
          : { steps: 0, move_minutes: 0, move_kind: null }),
        created_at: "",
        updated_at: "",
        ...edit,
      })),
    [initialProfile.id, savedCheckins, shownCheckinEdits]
  );
  const [loadingData, setLoadingData] = useCalmState(true);
  const live = useMemo<LiveEdits>(
    () => ({
      tasks: taskEdits,
      steps: stepEdits,
      habits: habitEdits,
      boundaries: boundaryEdits,
      checkins: checkinEdits,
    }),
    [boundaryEdits, checkinEdits, habitEdits, stepEdits, taskEdits]
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddDefaults, setQuickAddDefaults] = useState<QuickAddDefaults>(
    {}
  );
  const [focusStudioOpen, setFocusStudioOpen] = useState(false);
  const [focusStudioTask, setFocusStudioTask] = useState<TaskRecord | null>(
    null
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const enqueueToast = useCallback(
    (item: Omit<ToastItem, "id">, durationMs = 3400) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...item, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    []
  );

  const pushToast = useCallback(
    (message: string, tone: ToastItem["tone"] = "success") => {
      enqueueToast({ message, tone }, 3200);
    },
    [enqueueToast]
  );

  const notifyTaskEvent = useCallback(
    (event: TaskNotificationEvent) => {
      const alertsEnabled = profileRef.current.notifications_enabled;
      let playedSound = false;
      if (alertsEnabled) {
        playedSound = playNotificationChime(event.kind);
        void sendBrowserNotification(event.title, event.message, event.tag);
      }

      enqueueToast(
        {
          title: event.title,
          message: event.message,
          tone: event.kind,
          actionLabel: event.actionLabel,
          onAction: event.onAction,
          hasSound: playedSound,
        },
        event.actionLabel ? 6500 : 4500
      );
    },
    [enqueueToast]
  );

  useEffect(() => {
    const unsubscribe = reminderMelodyEngine.subscribe(setReminderPlayback);
    void reminderMelodyEngine.preloadCustomAudio();

    const handleUnlock = () => {
      reminderMelodyEngine.unlockAudio();
    };
    window.addEventListener("pointerdown", handleUnlock, { once: true });
    window.addEventListener("keydown", handleUnlock, { once: true });

    return () => {
      unsubscribe();
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, []);

  const stopReminderSong = useCallback(() => {
    reminderMelodyEngine.stop();
  }, []);

  const dismissActiveReminder = useCallback(() => {
    reminderMelodyEngine.stop();
    setActiveReminder(null);
  }, []);

  const previewReminderSong = useCallback(
    (songId?: ReminderSongId, label?: string) => {
      const target = songId ?? resolveReminderSongId(profileRef.current.reminder_song);
      if (target === "off") {
        reminderMelodyEngine.stop();
        return;
      }
      reminderMelodyEngine.unlockAudio();
      reminderMelodyEngine.play(
        target,
        label ?? `Preview · ${getReminderSongLabel(target)}`
      );
    },
    []
  );

  const triggerTaskReminder = useCallback(
    (task: TaskRecord | null, subtitle?: string) => {
      const songId = resolveReminderSongId(profileRef.current.reminder_song);
      const taskTitle = task?.title ?? "Scheduled Focus Reminder";
      const timeLabel =
        task?.start_time
          ? `${formatTime(task.start_time, profileRef.current.time_format)}${
              task.end_time
                ? ` – ${formatTime(task.end_time, profileRef.current.time_format)}`
                : ""
            }`
          : undefined;
      const reason =
        subtitle ??
        (task
          ? task.reminder_minutes_before && task.reminder_minutes_before > 0
            ? `Starts in ${task.reminder_minutes_before} min`
            : "Scheduled task reminder"
          : songId === "off"
          ? "Visual reminder test (song off)"
          : "30-second sweet melody test");

      setActiveReminder({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        taskId: task?.id ?? null,
        title: taskTitle,
        subtitle: reason,
        category: task?.category,
        timeLabel,
        songId,
      });

      if (profileRef.current.notifications_enabled || !task) {
        if (songId === "off") {
          reminderMelodyEngine.stop();
        } else {
          reminderMelodyEngine.unlockAudio();
          reminderMelodyEngine.play(songId, taskTitle);
        }
        if (profileRef.current.notifications_enabled) {
          void sendBrowserNotification(
            `Task Reminder: ${taskTitle}`,
            timeLabel ? `${reason} · ${timeLabel}` : reason,
            task ? `task-reminder-${task.id}` : "task-reminder-test"
          );
        }
      }
    },
    []
  );

  // Sync HTML data-theme attribute whenever theme, plan, or global settings change
  useEffect(() => {
    const effectiveTheme = resolveAllowedTheme(
      theme,
      profile,
      settings,
      isSuperAdmin
    );
    if (effectiveTheme !== theme) {
      setThemeState(effectiveTheme);
    }
    document.documentElement.setAttribute("data-theme", effectiveTheme);
  }, [theme, settings, profile, isSuperAdmin]);

  const refreshAll = useCallback(async (silent = false) => {
    if (!silent) {
      setLoadingData(true);
    }
    // What is saved from here on may be missing in the lists that are on their way.
    const asked = performance.now();
    try {
      const [
        tasksRes,
        boundariesRes,
        logsRes,
        goalsRes,
        stepsRes,
        habitsRes,
        habitLogsRes,
        checkinsRes,
      ] = await Promise.all([
        everyRow((from, to) =>
          supabase
            .from("tasks")
            .select("*")
            .eq("user_id", profile.id)
            .order("scheduled_date", { ascending: true })
            .order("start_time", { ascending: true, nullsFirst: false })
            .order("id")
            .range(from, to)
        ),
        supabase
          .from("not_to_do_items")
          .select("*")
          .eq("user_id", profile.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("not_to_do_logs")
          .select("*")
          .eq("user_id", profile.id)
          .order("log_date", { ascending: false })
          .limit(400),
        supabase
          .from("goals")
          .select("*")
          .eq("user_id", profile.id)
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: false }),
        everyRow((from, to) =>
          supabase
            .from("goal_steps")
            .select("*")
            .eq("user_id", profile.id)
            .order("position", { ascending: true })
            .order("id", { ascending: true })
            .range(from, to)
        ),
        supabase
          .from("habits")
          .select("*")
          .eq("user_id", profile.id)
          .eq("is_archived", false)
          .order("created_at", { ascending: true }),
        supabase
          .from("habit_logs")
          .select("*")
          .eq("user_id", profile.id)
          .order("log_date", { ascending: false })
          .limit(600),
        supabase
          .from("daily_checkins")
          .select("*")
          .eq("user_id", profile.id)
          .order("checkin_date", { ascending: false })
          .limit(60),
      ]);

      if (tasksRes.data) {
        const known = new Set(tasksRes.data.map((r) => r.id));
        setTasks(
          upsertManyById(
            tasksRes.data.map((r) => mapTaskRow(r as unknown as Record<string, unknown>)),
            taskEdits.confirmedSince(asked).filter((t) => known.has(t.id))
          )
        );
      }
      if (boundariesRes.data) {
        const known = new Set(boundariesRes.data.map((b) => b.id));
        setBoundaries(
          upsertManyById(
            boundariesRes.data as NotToDoItem[],
            boundaryEdits
              .confirmedSince(asked)
              .flatMap(({ item }) => (item && known.has(item.id) ? [item] : []))
          )
        );
      }
      if (logsRes.data) {
        setBoundaryLogs(
          upsertManyById(
            logsRes.data as NotToDoLog[],
            boundaryEdits.confirmedSince(asked).map(({ log }) => log)
          )
        );
      }
      if (goalsRes.data) {
        setGoals(goalsRes.data as GoalRecord[]);
      }
      if (stepsRes.data) {
        const known = new Set(stepsRes.data.map((s) => s.id));
        setGoalSteps(
          upsertManyById(
            stepsRes.data as GoalStepRecord[],
            stepEdits.confirmedSince(asked).filter((s) => known.has(s.id))
          )
        );
      }
      if (habitsRes.data) {
        setHabits(habitsRes.data as HabitRecord[]);
      }
      if (habitLogsRes.data) {
        setHabitLogs(
          upsertManyById(
            habitLogsRes.data as HabitLogRecord[],
            habitEdits.confirmedSince(asked)
          )
        );
      }
      if (checkinsRes.data) {
        setDailyCheckins(
          upsertManyById(
            checkinsRes.data as DailyCheckinRecord[],
            checkinEdits.confirmedSince(asked)
          )
        );
      }
    } catch {
      pushToast("Unable to sync workspace data. Check your connection.", "error");
    } finally {
      setLoadingData(false);
    }
  }, [boundaryEdits, checkinEdits, habitEdits, profile.id, pushToast, stepEdits, supabase, taskEdits]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Realtime sync for app_settings, user account, tasks, and boundaries across devices
  useEffect(() => {
    const channel = supabase
      .channel(`aurelia-realtime-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "app_settings",
          filter: "id=eq.1",
        },
        (payload) => {
          const next = payload.new as AppSettings;
          setSettings(next);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "users",
          filter: `id=eq.${profile.id}`,
        },
        (payload) => {
          const raw = payload.new as Record<string, unknown>;
          const nextUser: UserProfile = {
            ...(raw as unknown as UserProfile),
            reminder_song: resolveReminderSongId(
              raw.reminder_song ? String(raw.reminder_song) : null
            ),
          };
          const previousPlan = profileRef.current.plan;
          profileRef.current = nextUser;
          setProfile(nextUser);
          if (previousPlan !== "pro" && nextUser.plan === "pro") {
            enqueueToast(
              {
                title: "Aurelia Pro Unlocked",
                message: "Your Wellbeing Sanctuary & Timed Shields are now ready.",
                tone: "success",
                actionLabel: "Open Wellbeing",
                onAction: () => router.push("/wellbeing"),
              },
              6500
            );
          }
          const nextTheme = resolveAllowedTheme(
            resolveThemeId(nextUser.theme_preference),
            nextUser,
            settingsRef.current,
            isSuperAdmin
          );
          setThemeState(nextTheme);
          if (nextUser.status === "suspended") {
            router.replace("/suspended");
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setTasks((prev) => prev.filter((t) => t.id !== deletedId));
            return;
          }
          const mapped = mapTaskRow(payload.new as Record<string, unknown>);
          setTasks((prev) => upsertById(prev, mapped));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "not_to_do_items",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setBoundaries((prev) => prev.filter((b) => b.id !== deletedId));
            return;
          }
          const item = payload.new as NotToDoItem;
          setBoundaries((prev) => upsertById(prev, item, true));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "not_to_do_logs",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setBoundaryLogs((prev) => prev.filter((l) => l.id !== deletedId));
            return;
          }
          const log = payload.new as NotToDoLog;
          setBoundaryLogs((prev) => upsertById(prev, log, true));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "goals",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setGoals((prev) => prev.filter((g) => g.id !== deletedId));
            return;
          }
          const goal = payload.new as GoalRecord;
          setGoals((prev) => upsertById(prev, goal, true));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "goal_steps",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setGoalSteps((prev) => prev.filter((s) => s.id !== deletedId));
            return;
          }
          const step = payload.new as GoalStepRecord;
          setGoalSteps((prev) => upsertById(prev, step));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "habits",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setHabits((prev) => prev.filter((h) => h.id !== deletedId));
            return;
          }
          const habit = payload.new as HabitRecord;
          setHabits((prev) => {
            if (habit.is_archived) return prev.filter((h) => h.id !== habit.id);
            const exists = prev.some((h) => h.id === habit.id);
            return exists
              ? prev.map((h) => (h.id === habit.id ? habit : h))
              : [...prev, habit];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "habit_logs",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setHabitLogs((prev) => prev.filter((l) => l.id !== deletedId));
            return;
          }
          const log = payload.new as HabitLogRecord;
          setHabitLogs((prev) => upsertById(prev, log, true));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "daily_checkins",
          filter: `user_id=eq.${profile.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedId = Number((payload.old as { id?: number }).id);
            setDailyCheckins((prev) => prev.filter((c) => c.id !== deletedId));
            return;
          }
          const checkin = payload.new as DailyCheckinRecord;
          setDailyCheckins((prev) => upsertById(prev, checkin, true));
        }
      )
      .subscribe();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshAll(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      void supabase.removeChannel(channel);
    };
  }, [isSuperAdmin, profile.id, refreshAll, router, supabase]);

  // Global Cmd/Ctrl + K Quick-Add shortcut & Esc close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickAddDefaults({});
        setQuickAddOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setQuickAddOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openQuickAdd = useCallback((defaults: QuickAddDefaults = {}) => {
    setQuickAddDefaults(defaults);
    setQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setQuickAddOpen(false);
    setQuickAddDefaults({});
  }, []);

  const openFocusStudio = useCallback((task: TaskRecord | null = null) => {
    setFocusStudioTask(task);
    setFocusStudioOpen(true);
  }, []);

  const closeFocusStudio = useCallback(() => {
    setFocusStudioOpen(false);
    setFocusStudioTask(null);
  }, []);

  const setTheme = useCallback(
    async (nextTheme: ThemeId): Promise<boolean> => {
      const check = canUseTheme(nextTheme, profile, settings, isSuperAdmin);
      if (!check.allowed) {
        pushToast(
          check.reason === "admin_paused"
            ? "Pro themes are currently paused by the administrator."
            : "Midnight Obsidian & Botanical Mist require Aurelia Pro.",
          "info"
        );
        return false;
      }
      setThemeState(nextTheme);
      document.documentElement.setAttribute("data-theme", nextTheme);

      const { error } = await supabase
        .from("users")
        .update({ theme_preference: nextTheme })
        .eq("id", profile.id);

      if (error) {
        const reverted = resolveAllowedTheme(
          profile.theme_preference,
          profile,
          settings,
          isSuperAdmin
        );
        setThemeState(reverted);
        document.documentElement.setAttribute("data-theme", reverted);
        pushToast(error.message, "error");
        return false;
      }

      setProfile((prev) => ({ ...prev, theme_preference: nextTheme }));
      pushToast(`Theme switched to ${THEME_MAP[nextTheme].name}`, "info");
      return true;
    },
    [isSuperAdmin, profile, pushToast, settings, supabase]
  );

  const createTask = useCallback(
    async (input: CreateTaskInput, quiet = false): Promise<TaskRecord | null> => {
      const payload: Database["public"]["Tables"]["tasks"]["Insert"] = {
        user_id: profile.id,
        title: input.title.trim(),
        content: input.content?.trim() ?? "",
        checklist: (input.checklist ?? []) as unknown as NonNullable<Json>,
        scheduled_date: input.scheduled_date,
        start_time: input.start_time || null,
        end_time: input.end_time || null,
        category: input.category?.trim() || "Work",
        color_label: input.color_label ?? "terracotta",
        priority: input.priority ?? "medium",
        status: input.status ?? "scheduled",
        is_milestone: Boolean(input.is_milestone),
        goal_step_id: input.goal_step_id ?? null,
        reminder_minutes_before:
          input.reminder_minutes_before !== undefined
            ? input.reminder_minutes_before
            : input.start_time
            ? 0
            : null,
        completed_at:
          input.status === "completed" ? new Date().toISOString() : null,
      };

      const { data, error } = await supabase
        .from("tasks")
        .insert(payload)
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not save task", "error");
        return null;
      }

      const mapped = mapTaskRow(data as unknown as Record<string, unknown>);
      setTasks((prev) => upsertById(prev, mapped));
      if (!quiet) pushToast(`Scheduled "${mapped.title}"`);
      return mapped;
    },
    [profile.id, pushToast, supabase]
  );

  const updateTask = useCallback(
    async (id: number, patch: UpdateTaskInput, quiet = false): Promise<TaskRecord | null> => {
      const before = taskEdits.get(id)?.status ?? tasksRef.current.find((t) => t.id === id)?.status;
      const edit: TaskEdit = { ...patch };
      if (patch.status && edit.completed_at === undefined) {
        edit.completed_at = patch.status === "completed" ? new Date().toISOString() : null;
      }

      const started = patch.status === "in_progress" && before !== "in_progress";
      const finished = patch.status === "completed" && before !== "completed";
      if ((started || finished) && activeReminderRef.current?.taskId === id) {
        reminderMelodyEngine.stop();
        setActiveReminder(null);
      }

      const saving = taskEdits.save(id, edit, async (all) => {
        const { data, error } = await supabase
          .from("tasks")
          .update(all as unknown as Database["public"]["Tables"]["tasks"]["Update"])
          .eq("id", id)
          .eq("user_id", profile.id)
          .select("*")
          .single();
        if (error || !data) {
          pushToast(saveProblem(error?.message, "Could not update task"), "error");
          return null;
        }
        const row = mapTaskRow(data as unknown as Record<string, unknown>);
        setTasks((prev) => prev.map((t) => (t.id === id ? row : t)));
        return row;
      });
      const turn = taskEdits.turn(id);
      const mapped = await saving;
      // After quick taps only the last one is worth a message.
      if (!mapped || turn !== taskEdits.turn(id)) return mapped;

      if (started) {
        notifyTaskEvent({
          kind: "start",
          title: "Task Started",
          message: mapped.title,
          tag: `task-start-${mapped.id}`,
        });
      } else if (finished && !quiet) {
        notifyTaskEvent({
          kind: "complete",
          title: "Task Completed",
          message: mapped.title,
          tag: `task-complete-${mapped.id}`,
        });
      }

      return mapped;
    },
    [notifyTaskEvent, profile.id, pushToast, supabase, taskEdits]
  );

  const deleteTask = useCallback(
    async (id: number, quiet = false): Promise<boolean> => {
      const { error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", id)
        .eq("user_id", profile.id);

      if (error) {
        pushToast(error.message, "error");
        return false;
      }
      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (!quiet) pushToast("Task removed", "info");
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const toggleTaskCompleted = useCallback(
    async (task: TaskRecord) => {
      const status = taskEdits.get(task.id)?.status ?? task.status;
      const nextStatus: TaskStatus = status === "completed" ? "scheduled" : "completed";
      const saving = updateTask(task.id, { status: nextStatus });
      const turn = taskEdits.turn(task.id);
      const updated = await saving;
      if (updated && nextStatus !== "completed" && turn === taskEdits.turn(task.id)) {
        pushToast(`Reopened "${task.title}"`, "info");
      }
    },
    [pushToast, taskEdits, updateTask]
  );

  // Automatic scheduled 30s sweet melody task reminders & time-block checks
  useEffect(() => {
    if (!profile.notifications_enabled) return;

    const markAlertFired = (key: string): boolean => {
      if (firedAlertsRef.current.has(key)) return false;
      const storageKey = `aurelia_alert_${key}`;
      try {
        if (window.sessionStorage.getItem(storageKey)) {
          firedAlertsRef.current.add(key);
          return false;
        }
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // Ignore storage restrictions
      }
      firedAlertsRef.current.add(key);
      return true;
    };

    const hasAlertFired = (key: string): boolean => {
      if (firedAlertsRef.current.has(key)) return true;
      try {
        return Boolean(window.sessionStorage.getItem(`aurelia_alert_${key}`));
      } catch {
        return false;
      }
    };

    const checkSchedule = () => {
      const nowMs = Date.now();
      const now = new Date(nowMs);
      const todayKey = getTodayKey();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      // 1. Check snoozed task reminders
      const remainingSnoozed: typeof snoozedRemindersRef.current = [];
      for (const snooze of snoozedRemindersRef.current) {
        if (nowMs >= snooze.triggerAtMs) {
          const targetTask = tasksRef.current.find(
            (t) =>
              t.id === snooze.taskId &&
              t.status !== "completed" &&
              t.status !== "archived"
          );
          if (targetTask) {
            triggerTaskReminder(targetTask, "Snoozed reminder");
          }
        } else {
          remainingSnoozed.push(snooze);
        }
      }
      snoozedRemindersRef.current = remainingSnoozed;

      // 2. Check scheduled reminder lead windows + block starts/ends
      const dueAlerts = findDueTaskNotifications(
        tasksRef.current,
        todayKey,
        nowMinutes
      );

      for (const alert of dueAlerts) {
        if (!markAlertFired(alert.dedupeKey)) continue;

        if (alert.phase === "reminder") {
          const subtitle =
            alert.leadMinutes > 0
              ? `Upcoming in ${alert.leadMinutes} min`
              : "Starting now";
          triggerTaskReminder(alert.task, subtitle);
        } else if (alert.phase === "start") {
          const lead = alert.task.reminder_minutes_before ?? 0;
          const priorRemindKey = `remind:${alert.task.id}:${todayKey}:${alert.task.start_time}:${lead}`;
          if (lead > 0 && !hasAlertFired(priorRemindKey)) {
            triggerTaskReminder(alert.task, "Starting now");
          } else {
            const timeLabel = formatTime(
              alert.task.start_time,
              profileRef.current.time_format
            );
            notifyTaskEvent({
              kind: "start",
              title: "Starting Now",
              message: `${alert.task.title} · ${timeLabel}`,
              tag: alert.dedupeKey,
              actionLabel: "Start Task",
              onAction: () => {
                void updateTask(alert.task.id, { status: "in_progress" });
              },
            });
          }
        } else {
          notifyTaskEvent({
            kind: "reminder",
            title: "Time Block Ending",
            message: alert.task.title,
            tag: alert.dedupeKey,
            actionLabel: "Mark Done",
            onAction: () => {
              void updateTask(alert.task.id, { status: "completed" });
            },
          });
        }
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 5_000);
    window.addEventListener("visibilitychange", checkSchedule);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("visibilitychange", checkSchedule);
    };
  }, [notifyTaskEvent, profile.notifications_enabled, triggerTaskReminder, updateTask]);

  const createBoundary = useCallback(
    async (input: {
      rule_text: string;
      category: string;
      is_recurring: boolean;
      date?: string;
    }): Promise<NotToDoItem | null> => {
      if (input.is_recurring && !isPro) {
        const recurringCount = boundaries.filter((b) => b.is_recurring).length;
        if (recurringCount >= FREE_RECURRING_BOUNDARY_LIMIT) {
          pushToast(
            `Essential includes up to ${FREE_RECURRING_BOUNDARY_LIMIT} recurring boundaries. Upgrade to Aurelia Pro for unlimited guardrails.`,
            "info"
          );
          return null;
        }
      }
      const { data, error } = await supabase
        .from("not_to_do_items")
        .insert({
          user_id: profile.id,
          rule_text: input.rule_text.trim(),
          category: input.category.trim() || "Focus",
          is_recurring: input.is_recurring,
          date: input.date ?? getTodayKey(),
          kept_status: false,
          streak_count: 0,
        })
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not create boundary", "error");
        return null;
      }
      const created = data as NotToDoItem;
      setBoundaries((prev) => upsertById(prev, created, true));
      pushToast("Boundary added");
      return created;
    },
    [boundaries, isPro, profile.id, pushToast, supabase]
  );

  const toggleBoundaryKept = useCallback(
    async (item: NotToDoItem, dateKey = getTodayKey()) => {
      const key = dayId(item.id, dateKey);
      const others = boundaryLogs.filter(
        (l) => !(l.item_id === item.id && l.log_date === dateKey)
      );
      const existing = boundaryLogs.find(
        (l) => l.item_id === item.id && l.log_date === dateKey
      );
      const currentlyKept =
        boundaryEdits.get(key)?.kept ??
        (existing ? existing.kept : item.kept_status && item.date === dateKey);
      const nextKept = !currentlyKept;
      const day = { item_id: item.id, log_date: dateKey, kept: nextKept };
      const streak = item.is_recurring
        ? computeBoundaryStreak(
            item.id,
            [...others, { ...day, id: -1, user_id: profile.id, created_at: "" }],
            dateKey
          )
        : nextKept
        ? 1
        : 0;

      const saving = boundaryEdits.save(
        key,
        { ...day, streak_count: streak },
        async ({ streak_count, ...entry }) => {
          const { data: logRow, error: logErr } = await supabase
            .from("not_to_do_logs")
            .upsert({ ...entry, user_id: profile.id }, { onConflict: "item_id,log_date" })
            .select("*")
            .single();
          if (logErr || !logRow) {
            pushToast(saveProblem(logErr?.message, "Could not update boundary"), "error");
            return null;
          }
          const log = logRow as NotToDoLog;

          const { data: updatedItem } = await supabase
            .from("not_to_do_items")
            .update({ kept_status: entry.kept, streak_count })
            .eq("id", item.id)
            .eq("user_id", profile.id)
            .select("*")
            .single();

          setBoundaryLogs((prev) =>
            upsertById(
              prev.filter((l) => !(l.item_id === item.id && l.log_date === dateKey)),
              log,
              true
            )
          );
          if (updatedItem) {
            setBoundaries((prev) =>
              prev.map((b) => (b.id === item.id ? (updatedItem as NotToDoItem) : b))
            );
          }
          return { log, item: (updatedItem as NotToDoItem | null) ?? null };
        }
      );
      const turn = boundaryEdits.turn(key);
      if (!(await saving) || turn !== boundaryEdits.turn(key)) return;

      pushToast(
        nextKept ? "Discipline kept — boundary honored" : "Boundary unmarked",
        nextKept ? "success" : "info"
      );
    },
    [boundaryEdits, boundaryLogs, profile.id, pushToast, supabase]
  );

  const deleteBoundary = useCallback(
    async (id: number): Promise<boolean> => {
      const { error } = await supabase
        .from("not_to_do_items")
        .delete()
        .eq("id", id)
        .eq("user_id", profile.id);

      if (error) {
        pushToast(error.message, "error");
        return false;
      }
      setBoundaries((prev) => prev.filter((b) => b.id !== id));
      setBoundaryLogs((prev) => prev.filter((l) => l.item_id !== id));
      pushToast("Boundary removed", "info");
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const createGoal = useCallback(
    async (input: CreateGoalInput): Promise<GoalRecord | null> => {
      const shouldBePrimary =
        input.is_primary ?? goals.filter((g) => g.status === "active").length === 0;

      if (shouldBePrimary) {
        await supabase
          .from("goals")
          .update({ is_primary: false })
          .eq("user_id", profile.id)
          .eq("is_primary", true);
      }

      const { data, error } = await supabase
        .from("goals")
        .insert({
          user_id: profile.id,
          title: input.title.trim(),
          why_note: input.why_note?.trim() ?? "",
          target_year: input.target_year ?? 2027,
          target_date: input.target_date || null,
          category: input.category?.trim() || "Personal",
          color_label: input.color_label ?? "sage",
          is_primary: shouldBePrimary,
          status: "active" as GoalStatus,
        })
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not create goal", "error");
        return null;
      }

      const createdGoal = data as GoalRecord;
      const cleanSteps = (input.initialSteps ?? [])
        .map((s) => s.trim())
        .filter(Boolean);

      if (cleanSteps.length > 0) {
        const { data: insertedSteps } = await supabase
          .from("goal_steps")
          .insert(
            cleanSteps.map((stepTitle, idx) => ({
              goal_id: createdGoal.id,
              user_id: profile.id,
              title: stepTitle,
              position: idx,
            }))
          )
          .select("*");
        if (insertedSteps) {
          setGoalSteps((prev) =>
            upsertManyById(prev, insertedSteps as GoalStepRecord[])
          );
        }
      }

      setGoals((prev) => {
        const mappedPrev = prev.map((g) =>
          shouldBePrimary ? { ...g, is_primary: false } : g
        );
        return upsertById(mappedPrev, createdGoal, true);
      });
      pushToast(`Goal planted: "${createdGoal.title}"`);
      return createdGoal;
    },
    [goals, profile.id, pushToast, supabase]
  );

  const updateGoal = useCallback(
    async (
      id: number,
      patch: Partial<
        Pick<
          GoalRecord,
          | "title"
          | "why_note"
          | "target_year"
          | "target_date"
          | "category"
          | "color_label"
          | "is_primary"
          | "status"
        >
      >
    ): Promise<GoalRecord | null> => {
      const { data, error } = await supabase
        .from("goals")
        .update(patch)
        .eq("id", id)
        .eq("user_id", profile.id)
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not update goal", "error");
        return null;
      }
      const updated = data as GoalRecord;
      setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
      return updated;
    },
    [profile.id, pushToast, supabase]
  );

  const setPrimaryGoal = useCallback(
    async (id: number) => {
      await supabase
        .from("goals")
        .update({ is_primary: false })
        .eq("user_id", profile.id)
        .neq("id", id);

      const { data, error } = await supabase
        .from("goals")
        .update({ is_primary: true, status: "active" })
        .eq("id", id)
        .eq("user_id", profile.id)
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not set primary goal", "error");
        return;
      }

      const updated = data as GoalRecord;
      setGoals((prev) =>
        prev.map((g) =>
          g.id === id ? updated : { ...g, is_primary: false }
        )
      );
      pushToast(`"${updated.title}" is now your North Star goal`);
    },
    [profile.id, pushToast, supabase]
  );

  const deleteGoal = useCallback(
    async (id: number): Promise<boolean> => {
      const { error } = await supabase
        .from("goals")
        .delete()
        .eq("id", id)
        .eq("user_id", profile.id);

      if (error) {
        pushToast(error.message, "error");
        return false;
      }
      setGoals((prev) => prev.filter((g) => g.id !== id));
      setGoalSteps((prev) => prev.filter((s) => s.goal_id !== id));
      pushToast("Goal removed", "info");
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const createGoalStep = useCallback(
    async (input: {
      goal_id: number;
      title: string;
      notes?: string;
      due_date?: string | null;
    }): Promise<GoalStepRecord | null> => {
      const nextPos =
        goalSteps.filter((s) => s.goal_id === input.goal_id).length;
      const { data, error } = await supabase
        .from("goal_steps")
        .insert({
          goal_id: input.goal_id,
          user_id: profile.id,
          title: input.title.trim(),
          notes: input.notes?.trim() ?? "",
          due_date: input.due_date || null,
          position: nextPos,
        })
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not add step", "error");
        return null;
      }
      const created = data as GoalStepRecord;
      setGoalSteps((prev) => upsertById(prev, created));
      pushToast("Milestone step added");
      return created;
    },
    [goalSteps, profile.id, pushToast, supabase]
  );

  const toggleGoalStep = useCallback(
    async (step: GoalStepRecord) => {
      const nextDone = !(stepEdits.get(step.id)?.is_done ?? step.is_done);
      const saving = stepEdits.save(
        step.id,
        { is_done: nextDone, completed_at: nextDone ? new Date().toISOString() : null },
        async (edit) => {
          const { data, error } = await supabase
            .from("goal_steps")
            .update(edit)
            .eq("id", step.id)
            .eq("user_id", profile.id)
            .select("*")
            .single();
          if (error || !data) {
            pushToast(saveProblem(error?.message, "Could not update step"), "error");
            return null;
          }
          const updated = data as GoalStepRecord;
          setGoalSteps((prev) => prev.map((s) => (s.id === step.id ? updated : s)));
          return updated;
        }
      );
      const turn = stepEdits.turn(step.id);
      if (!(await saving) || turn !== stepEdits.turn(step.id)) return;
      pushToast(
        nextDone
          ? `Step completed — Forest nourished`
          : `Step reopened`,
        nextDone ? "success" : "info"
      );
    },
    [profile.id, pushToast, stepEdits, supabase]
  );

  const deleteGoalStep = useCallback(
    async (id: number): Promise<boolean> => {
      const { error } = await supabase
        .from("goal_steps")
        .delete()
        .eq("id", id)
        .eq("user_id", profile.id);

      if (error) {
        pushToast(error.message, "error");
        return false;
      }
      setGoalSteps((prev) => prev.filter((s) => s.id !== id));
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const createHabit = useCallback(
    async (input: CreateHabitInput): Promise<HabitRecord | null> => {
      const { data, error } = await supabase
        .from("habits")
        .insert({
          user_id: profile.id,
          title: input.title.trim(),
          cue: input.cue?.trim() ?? "",
          category: input.category?.trim() || "Health",
          color_label: input.color_label ?? "sage",
          target_per_week: Math.min(7, Math.max(1, input.target_per_week ?? 7)),
        })
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not create habit", "error");
        return null;
      }
      const created = data as HabitRecord;
      setHabits((prev) => upsertById(prev, created));
      pushToast(`Daily habit added: "${created.title}"`);
      return created;
    },
    [profile.id, pushToast, supabase]
  );

  const toggleHabitDate = useCallback(
    async (habit: HabitRecord, dateKey = getTodayKey()): Promise<boolean> => {
      const key = dayId(habit.id, dateKey);
      const nextCompleted = !(
        habitEdits.get(key)?.completed ?? isHabitDoneOnDate(habit.id, habitLogs, dateKey)
      );

      const saving = habitEdits.save(
        key,
        { habit_id: habit.id, log_date: dateKey, completed: nextCompleted },
        async (edit) => {
          const { data, error } = await supabase
            .from("habit_logs")
            .upsert({ ...edit, user_id: profile.id }, { onConflict: "habit_id,log_date" })
            .select("*")
            .single();
          if (error || !data) {
            pushToast(saveProblem(error?.message, "Could not log habit"), "error");
            return null;
          }
          const saved = data as HabitLogRecord;
          setHabitLogs((prev) => [
            saved,
            ...prev.filter(
              (l) => !(l.habit_id === habit.id && l.log_date === dateKey)
            ),
          ]);
          return saved;
        }
      );
      const turn = habitEdits.turn(key);
      if (!(await saving)) return false;
      if (turn === habitEdits.turn(key)) {
        pushToast(
          nextCompleted
            ? `"${habit.title}" checked in — Forest nourished`
            : `"${habit.title}" unchecked`,
          nextCompleted ? "success" : "info"
        );
      }
      return true;
    },
    [habitEdits, habitLogs, profile.id, pushToast, supabase]
  );

  const deleteHabit = useCallback(
    async (id: number): Promise<boolean> => {
      const { error } = await supabase
        .from("habits")
        .delete()
        .eq("id", id)
        .eq("user_id", profile.id);

      if (error) {
        pushToast(error.message, "error");
        return false;
      }
      setHabits((prev) => prev.filter((h) => h.id !== id));
      setHabitLogs((prev) => prev.filter((l) => l.habit_id !== id));
      pushToast("Habit removed", "info");
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const forest = useMemo(
    () =>
      computeForestMetrics({
        tasks,
        habitLogs,
        goalSteps,
        boundaries,
        boundaryLogs,
      }),
    [tasks, habitLogs, goalSteps, boundaries, boundaryLogs]
  );

  const upsertDailyCheckin = useCallback(
    async (
      { checkin_date: dateKey = getTodayKey(), ...changes }: DailyCheckinPatch,
      message: string | null = "Daily intention saved"
    ): Promise<DailyCheckinRecord | null> => {
      const saving = checkinEdits.save(
        dateKey,
        { ...changes, checkin_date: dateKey },
        async (edit) => {
          // Only what changed is sent, so saving one part never undoes another.
          const { data, error } = await supabase
            .from("daily_checkins")
            .upsert({ ...edit, user_id: profile.id }, { onConflict: "user_id,checkin_date" })
            .select("*")
            .single();
          if (error || !data) {
            pushToast("That could not be saved. Please try again.", "error");
            return null;
          }
          const saved = data as DailyCheckinRecord;
          setDailyCheckins((prev) => [
            saved,
            ...prev.filter((c) => c.checkin_date !== dateKey),
          ]);
          return saved;
        }
      );
      const turn = checkinEdits.turn(dateKey);
      const saved = await saving;
      if (saved && message && turn === checkinEdits.turn(dateKey)) pushToast(message, "success");
      return saved;
    },
    [checkinEdits, profile.id, pushToast, supabase]
  );

  const updateProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          | "full_name"
          | "avatar_url"
          | "theme_preference"
          | "time_format"
          | "notifications_enabled"
          | "reminder_song"
          | "onboarding_completed"
        >
      >
    ): Promise<boolean> => {
      if (
        patch.avatar_url !== undefined &&
        patch.avatar_url !== null &&
        patch.avatar_url.trim().length > 0 &&
        !/^https:\/\//i.test(patch.avatar_url.trim())
      ) {
        pushToast("Avatar URL must start with https://", "error");
        return false;
      }
      if (patch.theme_preference) {
        const check = canUseTheme(
          patch.theme_preference,
          profile,
          settings,
          isSuperAdmin
        );
        if (!check.allowed) {
          pushToast(
            check.reason === "admin_paused"
              ? "Pro themes are currently paused by the administrator."
              : "Midnight Obsidian & Botanical Mist require Aurelia Pro.",
            "info"
          );
          return false;
        }
      }
      const { data, error } = await supabase
        .from("users")
        .update(patch)
        .eq("id", profile.id)
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Failed to update settings", "error");
        return false;
      }
      const next: UserProfile = {
        ...profileRef.current,
        ...(data as unknown as UserProfile),
      };
      profileRef.current = next;
      setProfile(next);
      if (patch.theme_preference) {
        setThemeState(resolveThemeId(patch.theme_preference));
      }
      pushToast("Preferences saved");
      return true;
    },
    [isSuperAdmin, profile, pushToast, settings, supabase]
  );

  const applySettingsUpdate = useCallback((next: AppSettings) => {
    setSettings(next);
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const { data, error } = await supabase
        .from("users")
        .select("*")
        .eq("id", profileRef.current.id)
        .maybeSingle();
      if (error || !data) return null;
      const next = {
        ...(data as unknown as UserProfile),
        reminder_song: resolveReminderSongId(
          (data as Record<string, unknown>).reminder_song as string | null
        ),
      };
      setProfile(next);
      setThemeState(
        resolveAllowedTheme(
          resolveThemeId(next.theme_preference),
          next,
          settingsRef.current,
          isSuperAdmin
        )
      );
      return next;
    } catch {
      return null;
    }
  }, [isSuperAdmin, supabase]);

  const setReminderSong = useCallback(
    async (songId: ReminderSongId): Promise<boolean> => {
      if (songId === "off") {
        reminderMelodyEngine.stop();
      } else {
        saveLastActiveReminderSong(songId);
      }
      const ok = await updateProfile({ reminder_song: songId });
      return ok;
    },
    [updateProfile]
  );

  const uploadCustomReminderSong = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const meta = await saveCustomReminderAudioFile(file);
        const ok = await updateProfile({ reminder_song: "custom" });
        if (ok) {
          pushToast(`Reminder song set to "${meta.name}" (~30s)`);
        }
        return ok;
      } catch (err) {
        pushToast(
          err instanceof Error
            ? err.message
            : "Could not load custom audio file.",
          "error"
        );
        return false;
      }
    },
    [pushToast, updateProfile]
  );

  const clearCustomReminderSong = useCallback(async () => {
    await clearCustomReminderAudioFile();
    if (profileRef.current.reminder_song === "custom") {
      await updateProfile({ reminder_song: "music-box" });
    }
    pushToast("Custom song removed — restored Sweet Music Box.", "info");
  }, [pushToast, updateProfile]);

  const value = useMemo<AureliaContextValue>(
    () => ({
      live,
      profile,
      settings,
      isSuperAdmin,
      isPro,
      theme,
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
      quickAddOpen,
      quickAddDefaults,
      openQuickAdd,
      closeQuickAdd,
      focusStudioOpen,
      focusStudioTask,
      openFocusStudio,
      closeFocusStudio,
      setTheme,
      refreshAll,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskCompleted,
      createBoundary,
      toggleBoundaryKept,
      deleteBoundary,
      createGoal,
      updateGoal,
      setPrimaryGoal,
      deleteGoal,
      createGoalStep,
      toggleGoalStep,
      deleteGoalStep,
      createHabit,
      toggleHabitDate,
      deleteHabit,
      upsertDailyCheckin,
      updateProfile,
      applySettingsUpdate,
      refreshProfile,
      pushToast,
      notifyTaskEvent,
      reminderPlayback,
      activeReminder,
      dismissActiveReminder,
      previewReminderSong,
      stopReminderSong,
      triggerTaskReminder,
      setReminderSong,
      uploadCustomReminderSong,
      clearCustomReminderSong,
    }),
    [
      live,
      profile,
      settings,
      isSuperAdmin,
      isPro,
      theme,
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
      quickAddOpen,
      quickAddDefaults,
      openQuickAdd,
      closeQuickAdd,
      focusStudioOpen,
      focusStudioTask,
      openFocusStudio,
      closeFocusStudio,
      setTheme,
      refreshAll,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskCompleted,
      createBoundary,
      toggleBoundaryKept,
      deleteBoundary,
      createGoal,
      updateGoal,
      setPrimaryGoal,
      deleteGoal,
      createGoalStep,
      toggleGoalStep,
      deleteGoalStep,
      createHabit,
      toggleHabitDate,
      deleteHabit,
      upsertDailyCheckin,
      updateProfile,
      applySettingsUpdate,
      refreshProfile,
      pushToast,
      notifyTaskEvent,
      reminderPlayback,
      activeReminder,
      dismissActiveReminder,
      previewReminderSong,
      stopReminderSong,
      triggerTaskReminder,
      setReminderSong,
      uploadCustomReminderSong,
      clearCustomReminderSong,
    ]
  );

  return (
    <AureliaContext.Provider value={value}>
      {children}

      {/* Floating Active 30s Task Reminder Pop-Up */}
      <AnimatePresence>
        {activeReminder && (
          <motion.div
            key={activeReminder.id}
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="fixed inset-x-3 top-4 z-[96] mx-auto max-w-md overflow-hidden rounded-3xl border border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] p-4 shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:right-6 sm:top-5 sm:w-[400px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="petal-badge mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                  <BellRing className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--accent-primary)]">
                    Task Reminder · {activeReminder.subtitle}
                  </p>
                  <h4 className="mt-0.5 truncate font-editorial text-xl text-[var(--text-primary)]">
                    {activeReminder.title}
                  </h4>
                  {(activeReminder.timeLabel || activeReminder.category) && (
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {[activeReminder.timeLabel, activeReminder.category]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={dismissActiveReminder}
                aria-label="Dismiss reminder"
                className="rounded-xl p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 30-second Sweet Melody Progress / Muted State */}
            {profile.reminder_song === "off" || activeReminder.songId === "off" ? (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-3 py-2 text-xs text-[var(--text-secondary)]">
                <span className="flex items-center gap-1.5 font-medium">
                  <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Reminder song is turned off (silent alert)
                </span>
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <Music2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    <span className="truncate">
                      {getReminderSongLabel(
                        reminderPlayback.songId,
                        reminderPlayback.customSongName
                      )}
                    </span>
                  </span>
                  <span className="tabular-time shrink-0 text-xs font-semibold text-[var(--text-secondary)]">
                    {reminderPlayback.isPlaying
                      ? `0:${String(reminderPlayback.elapsedSeconds).padStart(2, "0")} / 0:${REMINDER_SONG_DURATION_SEC}`
                      : "0:30 melody finished"}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500"
                    style={{
                      width: `${
                        reminderPlayback.isPlaying
                          ? Math.min(
                              100,
                              Math.max(
                                4,
                                (reminderPlayback.elapsedSeconds /
                                  REMINDER_SONG_DURATION_SEC) *
                                  100
                              )
                            )
                          : 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeReminder.taskId !== null && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const tId = activeReminder.taskId!;
                        dismissActiveReminder();
                        void updateTask(tId, { status: "in_progress" });
                      }}
                      className="btn-bloom inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)]"
                    >
                      <Play className="h-3 w-3" /> Start Task
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tId = activeReminder.taskId!;
                        snoozedRemindersRef.current.push({
                          key: `snooze-${tId}-${Date.now()}`,
                          taskId: tId,
                          triggerAtMs: Date.now() + 5 * 60 * 1000,
                        });
                        dismissActiveReminder();
                        pushToast("Snoozed reminder for 5 minutes", "info");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                    >
                      <AlarmClock className="h-3.5 w-3.5 text-[var(--text-secondary)]" />{" "}
                      Snooze 5m
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const tId = activeReminder.taskId!;
                        dismissActiveReminder();
                        void updateTask(tId, { status: "completed" });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-secondary)] transition hover:bg-[var(--bg-hover)]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Done
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {reminderPlayback.isPlaying && (
                  <button
                    type="button"
                    onClick={stopReminderSong}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                  >
                    <Square className="h-3 w-3 fill-current" /> Stop
                  </button>
                )}
                {profile.reminder_song !== "off" && (
                  <button
                    type="button"
                    onClick={() => {
                      stopReminderSong();
                      void setReminderSong("off");
                    }}
                    title="Turn off reminder song for future reminders"
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--danger)]"
                  >
                    <VolumeX className="h-3.5 w-3.5" /> Turn Off Song
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Pop-Up Notifications & Chimes */}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-3 z-[95] flex flex-col gap-2.5 sm:inset-x-auto sm:right-6 sm:w-96 ${
          activeReminder ? "top-52" : "toasts"
        }`}
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm shadow-2xl backdrop-blur-xl"
            >
              <div className="flex min-w-0 items-start gap-3">
                {toast.tone === "start" && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <Play className="h-3.5 w-3.5" />
                  </span>
                )}
                {(toast.tone === "complete" || toast.tone === "success") && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                )}
                {toast.tone === "reminder" && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[rgba(201,147,59,0.16)] text-[#C9933B]">
                    <BellRing className="h-4 w-4" />
                  </span>
                )}
                {toast.tone === "error" && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--danger)]/15 text-[var(--danger)]">
                    <AlertCircle className="h-4 w-4" />
                  </span>
                )}
                {toast.tone === "info" && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <Info className="h-4 w-4" />
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  {toast.title && (
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-[var(--accent-primary)]">
                        {toast.title}
                      </p>
                      {toast.hasSound && (
                        <Volume2
                          className="h-3 w-3 text-[var(--text-muted)]"
                          aria-label="Notification chime played"
                        />
                      )}
                    </div>
                  )}
                  <p className="line-clamp-3 break-words font-medium text-[var(--text-primary)]">
                    {toast.message}
                  </p>
                  {toast.actionLabel && toast.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        toast.onAction?.();
                        dismissToast(toast.id);
                      }}
                      className="btn-bloom mt-1.5 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary-ink)]"
                    >
                      {toast.actionLabel}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AureliaContext.Provider>
  );
}

export function useAurelia() {
  const ctx = useContext(AureliaContext);
  if (!ctx) {
    throw new Error("useAurelia must be used inside AureliaProvider");
  }
  return ctx;
}
