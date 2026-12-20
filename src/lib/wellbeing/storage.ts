import type { StrictTimerLockState } from "@/types/wellbeing";

export const STRICT_LOCK_STORAGE_KEY = "aurelia_wellbeing_strict_lock_v1";

export function isStrictLockActive(
  lock: StrictTimerLockState | null,
  nowMs = Date.now()
): boolean {
  if (!lock || !lock.strictMode) return false;
  return nowMs < lock.endsAtMs;
}

export function readStrictLockState(): StrictTimerLockState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STRICT_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StrictTimerLockState>;
    if (
      typeof parsed.startedAtMs !== "number" ||
      typeof parsed.endsAtMs !== "number" ||
      typeof parsed.targetMinutes !== "number"
    ) {
      return null;
    }
    return {
      sessionId: typeof parsed.sessionId === "number" ? parsed.sessionId : null,
      label: String(parsed.label ?? "Deep Focus Block"),
      mode: parsed.mode === "pomodoro" ? "pomodoro" : "custom",
      targetMinutes: parsed.targetMinutes,
      strictMode: Boolean(parsed.strictMode),
      startedAtMs: parsed.startedAtMs,
      endsAtMs: parsed.endsAtMs,
      bypassAttempts: Number(parsed.bypassAttempts ?? 0),
    };
  } catch {
    return null;
  }
}

export function writeStrictLockState(lock: StrictTimerLockState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STRICT_LOCK_STORAGE_KEY, JSON.stringify(lock));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export function clearStrictLockState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STRICT_LOCK_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup failures
  }
}
