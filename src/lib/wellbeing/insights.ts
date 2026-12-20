import { addDays, formatShortDate, getTodayKey } from "@/lib/date";
import type {
  WellbeingAppLimit,
  WellbeingBlockingRule,
  WellbeingFocusSession,
  WellbeingUsageLog,
} from "@/types/wellbeing";

export type InsightsRange = "daily" | "weekly";

export interface AppUsageSummaryItem {
  appKey: string;
  appName: string;
  minutesUsed: number;
  minutesSaved: number;
  dailyLimitMinutes: number | null;
}

export interface DailyInsightBucket {
  dateKey: string;
  label: string;
  focusMinutes: number;
  distractionMinutes: number;
  savedMinutes: number;
}

export interface WellbeingInsightsSummary {
  range: InsightsRange;
  totalUsedMinutes: number;
  totalSavedMinutes: number;
  totalFocusMinutes: number;
  completedSessions: number;
  strictSessionsCompleted: number;
  bypassAttempts: number;
  activeShieldCount: number;
  mostUsedApps: AppUsageSummaryItem[];
  dailySeries: DailyInsightBucket[];
}

export function computeWellbeingInsights({
  sessions,
  usageLogs,
  limits,
  rules,
  range,
  anchorDate = getTodayKey(),
}: {
  sessions: WellbeingFocusSession[];
  usageLogs: WellbeingUsageLog[];
  limits: WellbeingAppLimit[];
  rules: WellbeingBlockingRule[];
  range: InsightsRange;
  anchorDate?: string;
}): WellbeingInsightsSummary {
  const daysBack = range === "daily" ? 0 : 6;
  const startDate = addDays(anchorDate, -daysBack);
  const limitsByKey = new Map(limits.map((l) => [l.app_key, l]));

  const filteredLogs = usageLogs.filter(
    (log) => log.usage_date >= startDate && log.usage_date <= anchorDate
  );

  const filteredSessions = sessions.filter((s) => {
    const dayKey = (s.started_at || "").slice(0, 10);
    return dayKey >= startDate && dayKey <= anchorDate;
  });

  const totalUsedMinutes = filteredLogs.reduce(
    (sum, log) => sum + Math.max(0, log.minutes_used),
    0
  );
  const explicitSaved = filteredLogs.reduce(
    (sum, log) => sum + Math.max(0, log.minutes_saved),
    0
  );

  let totalFocusMinutes = 0;
  let completedSessions = 0;
  let strictSessionsCompleted = 0;
  let bypassAttempts = 0;

  for (const s of filteredSessions) {
    bypassAttempts += Math.max(0, s.bypass_attempts);
    if (s.status === "completed") {
      completedSessions += 1;
      if (s.strict_mode) strictSessionsCompleted += 1;
      totalFocusMinutes += Math.max(s.elapsed_minutes, s.target_minutes);
    } else if (s.elapsed_minutes > 0) {
      totalFocusMinutes += s.elapsed_minutes;
    }
  }

  const activeShieldCount = rules.filter((r) => r.is_enabled).length;
  // Each completed strict focus minute and explicit shield block counts toward time saved
  const totalSavedMinutes = explicitSaved + Math.round(totalFocusMinutes * 0.4);

  const appAgg = new Map<string, AppUsageSummaryItem>();
  for (const log of filteredLogs) {
    const existing = appAgg.get(log.app_key);
    const limitRow = limitsByKey.get(log.app_key);
    if (existing) {
      existing.minutesUsed += Math.max(0, log.minutes_used);
      existing.minutesSaved += Math.max(0, log.minutes_saved);
    } else {
      appAgg.set(log.app_key, {
        appKey: log.app_key,
        appName: log.app_name,
        minutesUsed: Math.max(0, log.minutes_used),
        minutesSaved: Math.max(0, log.minutes_saved),
        dailyLimitMinutes: limitRow?.is_enabled
          ? limitRow.daily_limit_minutes
          : null,
      });
    }
  }

  const mostUsedApps = [...appAgg.values()].sort(
    (a, b) => b.minutesUsed - a.minutesUsed || b.minutesSaved - a.minutesSaved
  );

  const dailySeries: DailyInsightBucket[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dKey = addDays(anchorDate, -offset);
    const dayLogs = usageLogs.filter((l) => l.usage_date === dKey);
    const daySessions = sessions.filter(
      (s) => (s.started_at || "").slice(0, 10) === dKey
    );

    const focusMinutes = daySessions.reduce((sum, s) => {
      if (s.status === "completed") {
        return sum + Math.max(s.elapsed_minutes, s.target_minutes);
      }
      return sum + Math.max(0, s.elapsed_minutes);
    }, 0);

    const distractionMinutes = dayLogs.reduce(
      (sum, l) => sum + Math.max(0, l.minutes_used),
      0
    );
    const savedMinutes =
      dayLogs.reduce((sum, l) => sum + Math.max(0, l.minutes_saved), 0) +
      Math.round(focusMinutes * 0.4);

    dailySeries.push({
      dateKey: dKey,
      label: formatShortDate(dKey),
      focusMinutes,
      distractionMinutes,
      savedMinutes,
    });
  }

  return {
    range,
    totalUsedMinutes,
    totalSavedMinutes,
    totalFocusMinutes,
    completedSessions,
    strictSessionsCompleted,
    bypassAttempts,
    activeShieldCount,
    mostUsedApps,
    dailySeries,
  };
}
