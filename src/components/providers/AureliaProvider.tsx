"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, getTodayKey, normalizeTimeString } from "@/lib/date";
import { resolveThemeId, THEME_MAP } from "@/lib/themes";
import type { Database, Json } from "@/types/database";
import type {
  AppSettings,
  ChecklistItem,
  ColorLabel,
  NotToDoItem,
  NotToDoLog,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  ThemeId,
  UserProfile,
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
  completed_at?: string | null;
}

export interface QuickAddDefaults {
  scheduled_date?: string;
  start_time?: string | null;
  end_time?: string | null;
  editingTask?: TaskRecord | null;
}

interface ToastItem {
  id: string;
  message: string;
  tone: "success" | "error" | "info";
}

interface AureliaContextValue {
  profile: UserProfile;
  settings: AppSettings;
  isSuperAdmin: boolean;
  theme: ThemeId;
  tasks: TaskRecord[];
  boundaries: NotToDoItem[];
  boundaryLogs: NotToDoLog[];
  loadingData: boolean;
  quickAddOpen: boolean;
  quickAddDefaults: QuickAddDefaults;
  openQuickAdd: (defaults?: QuickAddDefaults) => void;
  closeQuickAdd: () => void;
  setTheme: (nextTheme: ThemeId) => Promise<void>;
  refreshAll: () => Promise<void>;
  createTask: (input: CreateTaskInput) => Promise<TaskRecord | null>;
  updateTask: (id: number, patch: UpdateTaskInput) => Promise<TaskRecord | null>;
  deleteTask: (id: number) => Promise<boolean>;
  toggleTaskCompleted: (task: TaskRecord) => Promise<void>;
  createBoundary: (input: {
    rule_text: string;
    category: string;
    is_recurring: boolean;
    date?: string;
  }) => Promise<NotToDoItem | null>;
  toggleBoundaryKept: (item: NotToDoItem, dateKey?: string) => Promise<void>;
  deleteBoundary: (id: number) => Promise<boolean>;
  updateProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        | "full_name"
        | "avatar_url"
        | "theme_preference"
        | "time_format"
        | "notifications_enabled"
        | "onboarding_completed"
      >
    >
  ) => Promise<boolean>;
  applySettingsUpdate: (next: AppSettings) => void;
  pushToast: (message: string, tone?: ToastItem["tone"]) => void;
}

const AureliaContext = createContext<AureliaContextValue | null>(null);

function parseChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === "object")
    .map((x) => {
      const obj = x as Record<string, unknown>;
      return {
        id: String(obj.id ?? crypto.randomUUID()),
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
    completed_at: row.completed_at ? String(row.completed_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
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
  let cursor = anchorDate;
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
  const [theme, setThemeState] = useState<ThemeId>(
    resolveThemeId(initialProfile.theme_preference)
  );
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [boundaries, setBoundaries] = useState<NotToDoItem[]>([]);
  const [boundaryLogs, setBoundaryLogs] = useState<NotToDoLog[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddDefaults, setQuickAddDefaults] = useState<QuickAddDefaults>(
    {}
  );

  const pushToast = useCallback(
    (message: string, tone: ToastItem["tone"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  // Sync HTML data-theme attribute whenever theme changes
  useEffect(() => {
    const allowedPro =
      settings.feature_pro_themes ||
      profile.plan === "pro" ||
      isSuperAdmin ||
      !THEME_MAP[theme].isPro;
    const effectiveTheme =
      !settings.feature_pro_themes && THEME_MAP[theme].isPro
        ? "warm-linen"
        : theme;
    if (allowedPro || effectiveTheme === "warm-linen") {
      document.documentElement.setAttribute("data-theme", effectiveTheme);
    }
  }, [theme, settings.feature_pro_themes, profile.plan, isSuperAdmin]);

  const refreshAll = useCallback(async () => {
    setLoadingData(true);
    const [tasksRes, boundariesRes, logsRes] = await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("user_id", profile.id)
        .order("scheduled_date", { ascending: true })
        .order("start_time", { ascending: true, nullsFirst: false }),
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
    ]);

    if (tasksRes.data) {
      setTasks(
        tasksRes.data.map((r) => mapTaskRow(r as unknown as Record<string, unknown>))
      );
    }
    if (boundariesRes.data) {
      setBoundaries(boundariesRes.data as NotToDoItem[]);
    }
    if (logsRes.data) {
      setBoundaryLogs(logsRes.data as NotToDoLog[]);
    }
    setLoadingData(false);
  }, [profile.id, supabase]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Realtime sync for app_settings and user suspension/plan changes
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
          const nextUser = payload.new as UserProfile;
          setProfile(nextUser);
          if (nextUser.status === "suspended") {
            router.replace("/suspended");
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile.id, router, supabase]);

  // Global Cmd/Ctrl + K Quick-Add shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickAddDefaults({});
        setQuickAddOpen((prev) => !prev);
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

  const setTheme = useCallback(
    async (nextTheme: ThemeId) => {
      if (THEME_MAP[nextTheme].isPro && !settings.feature_pro_themes) {
        pushToast("Pro themes are currently paused by the administrator.", "info");
        return;
      }
      setThemeState(nextTheme);
      document.documentElement.setAttribute("data-theme", nextTheme);

      const { error } = await supabase
        .from("users")
        .update({ theme_preference: nextTheme })
        .eq("id", profile.id);

      if (!error) {
        setProfile((prev) => ({ ...prev, theme_preference: nextTheme }));
        pushToast(`Theme switched to ${THEME_MAP[nextTheme].name}`, "info");
      }
    },
    [profile.id, pushToast, settings.feature_pro_themes, supabase]
  );

  const createTask = useCallback(
    async (input: CreateTaskInput): Promise<TaskRecord | null> => {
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
      setTasks((prev) => [...prev, mapped]);
      pushToast(`Scheduled "${mapped.title}"`);
      return mapped;
    },
    [profile.id, pushToast, supabase]
  );

  const updateTask = useCallback(
    async (id: number, patch: UpdateTaskInput): Promise<TaskRecord | null> => {
      const { checklist, ...restPatch } = patch;
      const dbPatch: Database["public"]["Tables"]["tasks"]["Update"] = {
        ...restPatch,
        ...(checklist !== undefined
          ? { checklist: checklist as unknown as NonNullable<Json> }
          : {}),
      };
      if (patch.status === "completed" && patch.completed_at === undefined) {
        dbPatch.completed_at = new Date().toISOString();
      } else if (
        patch.status &&
        patch.status !== "completed" &&
        patch.completed_at === undefined
      ) {
        dbPatch.completed_at = null;
      }

      const { data, error } = await supabase
        .from("tasks")
        .update(dbPatch)
        .eq("id", id)
        .eq("user_id", profile.id)
        .select("*")
        .single();

      if (error || !data) {
        pushToast(error?.message ?? "Could not update task", "error");
        return null;
      }

      const mapped = mapTaskRow(data as unknown as Record<string, unknown>);
      setTasks((prev) => prev.map((t) => (t.id === id ? mapped : t)));
      return mapped;
    },
    [profile.id, pushToast, supabase]
  );

  const deleteTask = useCallback(
    async (id: number): Promise<boolean> => {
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
      pushToast("Task removed", "info");
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const toggleTaskCompleted = useCallback(
    async (task: TaskRecord) => {
      const nextStatus: TaskStatus =
        task.status === "completed" ? "scheduled" : "completed";
      const updated = await updateTask(task.id, { status: nextStatus });
      if (updated) {
        pushToast(
          nextStatus === "completed"
            ? `Completed "${task.title}"`
            : `Reopened "${task.title}"`,
          nextStatus === "completed" ? "success" : "info"
        );
      }
    },
    [pushToast, updateTask]
  );

  const createBoundary = useCallback(
    async (input: {
      rule_text: string;
      category: string;
      is_recurring: boolean;
      date?: string;
    }): Promise<NotToDoItem | null> => {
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
      setBoundaries((prev) => [created, ...prev]);
      pushToast("Boundary added");
      return created;
    },
    [profile.id, pushToast, supabase]
  );

  const toggleBoundaryKept = useCallback(
    async (item: NotToDoItem, dateKey = getTodayKey()) => {
      const existing = boundaryLogs.find(
        (l) => l.item_id === item.id && l.log_date === dateKey
      );
      const currentlyKept = existing ? existing.kept : item.kept_status && item.date === dateKey;
      const nextKept = !currentlyKept;

      const { data: logRow, error: logErr } = await supabase
        .from("not_to_do_logs")
        .upsert(
          {
            item_id: item.id,
            user_id: profile.id,
            log_date: dateKey,
            kept: nextKept,
          },
          { onConflict: "item_id,log_date" }
        )
        .select("*")
        .single();

      if (logErr || !logRow) {
        pushToast(logErr?.message ?? "Could not update boundary", "error");
        return;
      }

      const nextLogs = [
        ...boundaryLogs.filter(
          (l) => !(l.item_id === item.id && l.log_date === dateKey)
        ),
        logRow as NotToDoLog,
      ];
      setBoundaryLogs(nextLogs);

      const newStreak = item.is_recurring
        ? computeBoundaryStreak(item.id, nextLogs, dateKey)
        : nextKept
        ? 1
        : 0;

      const { data: updatedItem } = await supabase
        .from("not_to_do_items")
        .update({
          kept_status: nextKept,
          streak_count: newStreak,
        })
        .eq("id", item.id)
        .eq("user_id", profile.id)
        .select("*")
        .single();

      if (updatedItem) {
        setBoundaries((prev) =>
          prev.map((b) => (b.id === item.id ? (updatedItem as NotToDoItem) : b))
        );
      }

      pushToast(
        nextKept ? "Discipline kept — boundary honored" : "Boundary unmarked",
        nextKept ? "success" : "info"
      );
    },
    [boundaryLogs, profile.id, pushToast, supabase]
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
          | "onboarding_completed"
        >
      >
    ): Promise<boolean> => {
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
      const next = data as UserProfile;
      setProfile(next);
      if (patch.theme_preference) {
        setThemeState(resolveThemeId(patch.theme_preference));
      }
      pushToast("Preferences saved");
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const applySettingsUpdate = useCallback((next: AppSettings) => {
    setSettings(next);
  }, []);

  const value = useMemo<AureliaContextValue>(
    () => ({
      profile,
      settings,
      isSuperAdmin,
      theme,
      tasks,
      boundaries,
      boundaryLogs,
      loadingData,
      quickAddOpen,
      quickAddDefaults,
      openQuickAdd,
      closeQuickAdd,
      setTheme,
      refreshAll,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskCompleted,
      createBoundary,
      toggleBoundaryKept,
      deleteBoundary,
      updateProfile,
      applySettingsUpdate,
      pushToast,
    }),
    [
      profile,
      settings,
      isSuperAdmin,
      theme,
      tasks,
      boundaries,
      boundaryLogs,
      loadingData,
      quickAddOpen,
      quickAddDefaults,
      openQuickAdd,
      closeQuickAdd,
      setTheme,
      refreshAll,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskCompleted,
      createBoundary,
      toggleBoundaryKept,
      deleteBoundary,
      updateProfile,
      applySettingsUpdate,
      pushToast,
    ]
  );

  return (
    <AureliaContext.Provider value={value}>
      {children}

      {/* Minimalist Floating Toast Notifications */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-[90] flex flex-col gap-2 md:bottom-6 md:right-6"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="surface-glass pointer-events-auto flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm shadow-lg"
            >
              {toast.tone === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
              )}
              {toast.tone === "error" && (
                <AlertCircle className="h-4 w-4 shrink-0 text-[#C44F44]" />
              )}
              {toast.tone === "info" && (
                <Info className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              )}
              <span className="font-medium text-[var(--text-primary)]">
                {toast.message}
              </span>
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
