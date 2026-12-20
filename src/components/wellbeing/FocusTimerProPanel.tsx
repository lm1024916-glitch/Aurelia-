"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Timer,
} from "lucide-react";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import type { WellbeingFocusMode } from "@/types/wellbeing";

const POMODORO_PRESETS = [
  { label: "Pomodoro 25/5", work: 25, breakMins: 5, mode: "pomodoro" as WellbeingFocusMode },
  { label: "Deep 50/10", work: 50, breakMins: 10, mode: "pomodoro" as WellbeingFocusMode },
  { label: "Sprint 15m", work: 15, breakMins: 0, mode: "custom" as WellbeingFocusMode },
  { label: "Ultra 90m", work: 90, breakMins: 0, mode: "custom" as WellbeingFocusMode },
];

export function FocusTimerProPanel() {
  const {
    hasProAccess,
    strictLock,
    isStrictLocked,
    openPaywall,
    startFocusSession,
    completeFocusSession,
    cancelFocusSession,
    recordStrictBypassAttempt,
  } = useWellbeing();

  const [sessionLabel, setSessionLabel] = useState("Deep Focus Block");
  const [mode, setMode] = useState<WellbeingFocusMode>("pomodoro");
  const [targetMinutes, setTargetMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [strictEnabled, setStrictEnabled] = useState(false);

  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [inBreak, setInBreak] = useState(false);

  // Rehydrate active Strict Mode lock across page refresh
  useEffect(() => {
    if (!strictLock) return;
    const remMs = strictLock.endsAtMs - Date.now();
    if (remMs > 0) {
      setActiveSessionId(strictLock.sessionId);
      setSessionLabel(strictLock.label);
      setMode(strictLock.mode);
      setTargetMinutes(strictLock.targetMinutes);
      setStrictEnabled(true);
      setSecondsLeft(Math.max(1, Math.ceil(remMs / 1000)));
      setIsRunning(true);
    }
  }, [strictLock]);

  // Warn before unloading browser tab only while Strict Mode lock is active
  useEffect(() => {
    if (!isStrictLocked || !isRunning) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isRunning, isStrictLocked]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setIsRunning(false);
          if (inBreak) {
            setInBreak(false);
            return targetMinutes * 60;
          }
          void completeFocusSession(activeSessionId, targetMinutes);
          if (mode === "pomodoro" && breakMinutes > 0) {
            setInBreak(true);
            return breakMinutes * 60;
          }
          return targetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    activeSessionId,
    breakMinutes,
    completeFocusSession,
    inBreak,
    isRunning,
    mode,
    targetMinutes,
  ]);

  const totalSeconds = Math.max(
    60,
    (inBreak ? Math.max(1, breakMinutes) : targetMinutes) * 60
  );
  const progress = Math.min(
    1,
    Math.max(0, (totalSeconds - secondsLeft) / totalSeconds)
  );
  const minsText = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secsText = String(secondsLeft % 60).padStart(2, "0");

  const handleSelectPreset = (preset: (typeof POMODORO_PRESETS)[number]) => {
    if (isStrictLocked) {
      void recordStrictBypassAttempt();
      return;
    }
    setIsRunning(false);
    setInBreak(false);
    setMode(preset.mode);
    setTargetMinutes(preset.work);
    setBreakMinutes(preset.breakMins);
    setSecondsLeft(preset.work * 60);
  };

  const handleStartOrPause = async () => {
    if (!hasProAccess) {
      openPaywall(strictEnabled ? "strict_mode" : "pro_focus_timers");
      return;
    }

    if (isRunning) {
      if (isStrictLocked) {
        await recordStrictBypassAttempt();
        return;
      }
      setIsRunning(false);
      return;
    }

    if (inBreak) {
      setIsRunning(true);
      return;
    }

    if (activeSessionId !== null && secondsLeft < targetMinutes * 60) {
      setIsRunning(true);
      return;
    }

    const started = await startFocusSession({
      label: sessionLabel,
      mode,
      targetMinutes,
      strictMode: strictEnabled,
    });
    if (started) {
      setActiveSessionId(started.sessionId);
      setSecondsLeft(started.targetMinutes * 60);
      setIsRunning(true);
    }
  };

  const handleCancelOrReset = async () => {
    if (isStrictLocked) {
      await recordStrictBypassAttempt();
      return;
    }
    if (!hasProAccess) {
      openPaywall("pro_focus_timers");
      return;
    }
    const elapsedMins = Math.max(
      0,
      Math.round((targetMinutes * 60 - secondsLeft) / 60)
    );
    if (activeSessionId !== null || isRunning) {
      await cancelFocusSession(activeSessionId, elapsedMins);
    }
    setActiveSessionId(null);
    setIsRunning(false);
    setInBreak(false);
    setSecondsLeft(targetMinutes * 60);
  };

  return (
    <section className="surface-card space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Timer className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Focus Timer &amp; Strict Mode
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                {!hasProAccess && <Lock className="h-2.5 w-2.5" />} Pro
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Customizable Pomodoro or deep timers with optional tamper-proof
              Strict Mode lock.
            </p>
          </div>
        </div>

        {isStrictLocked && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C44F44]/40 bg-[#C44F44]/10 px-3 py-1 text-xs font-semibold text-[#C44F44]">
            <Lock className="h-3.5 w-3.5" /> Strict Lock Active ·{" "}
            {strictLock?.bypassAttempts ?? 0} attempts resisted
          </span>
        )}
      </div>

      {/* Timer Display & Ring */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <div className="flex flex-col items-center justify-center rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-6 lg:col-span-5">
          <div className="relative flex h-44 w-44 items-center justify-center">
            <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
              <circle
                cx="90"
                cy="90"
                r="78"
                stroke="var(--border-hairline)"
                strokeWidth="7"
                fill="none"
              />
              <circle
                cx="90"
                cy="90"
                r="78"
                stroke={isStrictLocked ? "#C44F44" : "var(--accent-primary)"}
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={2 * Math.PI * 78}
                strokeDashoffset={2 * Math.PI * 78 * (1 - progress)}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="tabular-time font-editorial text-4xl text-[var(--text-primary)]">
                {minsText}:{secsText}
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                {inBreak
                  ? "Rest Break"
                  : isStrictLocked
                  ? "Strict Locked"
                  : isRunning
                  ? "Deep Focus"
                  : "Ready"}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleStartOrPause()}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-xs transition ${
                isStrictLocked && isRunning
                  ? "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                  : "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-95"
              }`}
            >
              {!hasProAccess ? (
                <>
                  <Crown className="h-3.5 w-3.5" /> Unlock Pro Timer
                </>
              ) : isRunning ? (
                <>
                  {isStrictLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                  {isStrictLocked ? "Pause Locked" : "Pause"}
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  {strictEnabled ? "Start Strict Lock" : "Start Focus"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCancelOrReset()}
              className={`inline-flex items-center gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-medium transition ${
                isStrictLocked
                  ? "text-[var(--text-muted)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
              title={
                isStrictLocked
                  ? "Locked until Strict timer finishes"
                  : "Reset or cancel session"
              }
            >
              {isStrictLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              {isStrictLocked ? "Locked" : "Reset"}
            </button>
          </div>
        </div>

        {/* Configuration Controls */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Session Intention Label
            </label>
            <input
              type="text"
              disabled={isStrictLocked}
              value={sessionLabel}
              onChange={(e) => setSessionLabel(e.target.value)}
              placeholder="e.g. Ship product proposal without phone checks"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-55 focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {POMODORO_PRESETS.map((preset) => {
              const active =
                mode === preset.mode &&
                targetMinutes === preset.work &&
                breakMinutes === preset.breakMins;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 text-xs">
              <span className="flex items-center justify-between font-medium text-[var(--text-secondary)]">
                <span>Custom Focus Duration</span>
                <strong className="tabular-time text-[var(--text-primary)]">
                  {targetMinutes} min
                </strong>
              </span>
              <input
                type="range"
                min={5}
                max={180}
                step={5}
                disabled={isStrictLocked || isRunning}
                value={targetMinutes}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMode("custom");
                  setTargetMinutes(val);
                  setSecondsLeft(val * 60);
                }}
                className="mt-2.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--bg-subtle)] accent-[var(--accent-primary)] disabled:opacity-50"
              />
            </label>

            <label className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5 text-xs">
              <span className="flex items-center justify-between font-medium text-[var(--text-secondary)]">
                <span>Pomodoro Break</span>
                <strong className="tabular-time text-[var(--text-primary)]">
                  {breakMinutes} min
                </strong>
              </span>
              <input
                type="range"
                min={0}
                max={30}
                step={5}
                disabled={isStrictLocked || isRunning}
                value={breakMinutes}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMode(val > 0 ? "pomodoro" : "custom");
                  setBreakMinutes(val);
                }}
                className="mt-2.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--bg-subtle)] accent-[var(--accent-primary)] disabled:opacity-50"
              />
            </label>
          </div>

          {/* Strict Mode Toggle Card */}
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 transition ${
              strictEnabled
                ? "border-[#C44F44]/40 bg-[#C44F44]/8"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {strictEnabled ? (
                <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#C44F44]" />
              ) : (
                <Flame className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--accent-primary)]" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Strict Mode Lock
                  </p>
                  <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                    Pro
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {isStrictLocked
                    ? "Active lock engaged — early pause, cancel, and rule edits are blocked until 00:00."
                    : "Blocks pausing, early exit, and disabling limits or feed shields until the timer completes."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!hasProAccess) {
                  openPaywall("strict_mode");
                  return;
                }
                if (isStrictLocked) {
                  void recordStrictBypassAttempt();
                  return;
                }
                setStrictEnabled((v) => !v);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                strictEnabled
                  ? "bg-[#C44F44] text-white"
                  : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {isStrictLocked ? (
                <>
                  <Lock className="h-3.5 w-3.5" /> Locked On
                </>
              ) : strictEnabled ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Strict On
                </>
              ) : (
                "Enable Strict"
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
