import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createClient();
  const [
    usersRes,
    tasksRes,
    boundariesRes,
    goalsRes,
    habitsRes,
    settingsRes,
    waitlistRes,
  ] = await Promise.all([
      supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("tasks").select("id, user_id, status, created_at"),
      supabase.from("not_to_do_items").select("id, user_id"),
      supabase.from("goals").select("id, user_id, status"),
      supabase.from("habits").select("id, user_id"),
      supabase.from("app_settings").select("*").eq("id", 1).single(),
      supabase
        .from("waitlist_entries")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

  if (usersRes.error) {
    return NextResponse.json(
      { error: usersRes.error.message },
      { status: 500 }
    );
  }

  const users = usersRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const boundaries = boundariesRes.data ?? [];

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
  const sevenDaysAgo = now.getTime() - 7 * 86_400_000;

  let activeToday = 0;
  let newSignupsThisWeek = 0;
  let freeCount = 0;
  let proCount = 0;
  let suspendedCount = 0;

  for (const u of users) {
    if (Date.parse(u.last_active_at) >= startOfToday) activeToday += 1;
    if (Date.parse(u.created_at) >= sevenDaysAgo) newSignupsThisWeek += 1;
    if (u.plan === "pro") proCount += 1;
    else freeCount += 1;
    if (u.status === "suspended") suspendedCount += 1;
  }

  const taskCountByUser: Record<string, number> = {};
  let completedTasks = 0;
  for (const t of tasks) {
    taskCountByUser[t.user_id] = (taskCountByUser[t.user_id] ?? 0) + 1;
    if (t.status === "completed") completedTasks += 1;
  }

  const usersWithMetrics = users.map((u) => ({
    ...u,
    task_count: taskCountByUser[u.id] ?? 0,
  }));

  return NextResponse.json({
    analytics: {
      totalUsers: users.length,
      activeToday,
      newSignupsThisWeek,
      totalTasks: tasks.length,
      completedTasks,
      totalBoundaries: boundaries.length,
      totalGoals: (goalsRes.data ?? []).length,
      totalHabits: (habitsRes.data ?? []).length,
      suspendedUsers: suspendedCount,
      planDistribution: {
        free: freeCount,
        pro: proCount,
      },
    },
    users: usersWithMetrics,
    settings: settingsRes.data ?? ctx.settings,
    waitlist: waitlistRes.data ?? [],
  });
}
