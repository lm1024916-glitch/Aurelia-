import type { TimeFormat } from "@/types/aurelia";

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function daysBetween(earlierKey: string, laterKey: string): number {
  const a = parseDateKey(earlierKey);
  const b = parseDateKey(laterKey);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function formatEditorialDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function formatShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function normalizeTimeString(value: string | null | undefined): string | null {
  if (!value) return null;
  const parts = value.split(":");
  if (parts.length < 2) return null;
  return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
}

export function timeToMinutes(value: string | null | undefined): number | null {
  const norm = normalizeTimeString(value);
  if (!norm) return null;
  const [h, m] = norm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 45, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getDefaultEndTime(
  startTime: string | null | undefined,
  durationMinutes = 60
): string {
  const startMins = timeToMinutes(startTime);
  if (startMins === null) return "10:00";
  const nextMins = Math.min(23 * 60 + 59, startMins + durationMinutes);
  const h = Math.floor(nextMins / 60);
  const m = nextMins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function resolveNextEndTime(
  nextStart: string,
  currentEnd: string
): string {
  const startMins = timeToMinutes(nextStart);
  const endMins = timeToMinutes(currentEnd);
  if (startMins !== null && (endMins === null || endMins <= startMins)) {
    return getDefaultEndTime(nextStart);
  }
  return currentEnd;
}

export function formatTime(
  value: string | null | undefined,
  format: TimeFormat = "12h"
): string {
  const norm = normalizeTimeString(value);
  if (!norm) return "Anytime";
  const [h, m] = norm.split(":").map(Number);
  if (format === "24h") {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function getDurationMinutes(
  start: string | null | undefined,
  end: string | null | undefined
): number | null {
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  if (s === null || e === null) return null;
  const diff = e - s;
  return diff > 0 ? diff : null;
}

export function formatDuration(minutes: number | null): string {
  if (!minutes || minutes <= 0) return "Flexible";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getTimeGreeting(hour = new Date().getHours()): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  const dayOfWeek = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = new Date(year, monthIndex, 1 + mondayOffset, 12, 0, 0);

  const cells: string[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push(toDateKey(d));
  }
  return cells;
}

export function getWeekDates(anchorDateKey: string): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const dow = anchor.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);

  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    days.push(toDateKey(d));
  }
  return days;
}

/**
 * Generates a unique ID safely even in non-HTTPS contexts or older Android WebViews
 * where `crypto.randomUUID` may not be exposed.
 */
export function generateSafeId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}
